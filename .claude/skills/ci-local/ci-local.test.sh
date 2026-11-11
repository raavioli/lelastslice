#!/bin/bash
# Test for ci-local.sh: the steps it runs must be exactly the run steps of
# .github/workflows/ci.yml, apart from the ones it lists as skipped with a
# reason. A step added to CI and not mirrored here fails this test.
# Run: bash .claude/skills/ci-local/ci-local.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../.." && pwd)
runner="$here/ci-local.sh"
fails=0

# Every run step of a workflow file, one per line, deduplicated.
ci_steps() {
  yq '.jobs[].steps[] | select(has("run")) | .run' "$1" | sort -u
}

# The steps the runner covers: those it runs plus those it skips.
covered() {
  { bash "$runner" --list; bash "$runner" --list-skipped; } | sort -u
}

# Lines in one list and not the other, labelled.
drift() {  # <workflow file>
  comm -3 <(ci_steps "$1") <(covered) | sed -E 's/^\t/  runner only: /; s/^([^ ])/  CI only: \1/'
}

check() {  # <label> <want: same|differs> <workflow file>
  local out got
  out=$(drift "$3")
  if [ -z "$out" ]; then got=same; else got=differs; fi
  if [ "$got" = "$2" ]; then echo "ok    $1"; else echo "FAIL  $1 (wanted $2)"; echo "$out"; fails=$((fails + 1)); fi
}

command -v yq >/dev/null || { echo "FAIL  yq is not installed, the test cannot read ci.yml"; exit 1; }

check "the runner mirrors every run step in ci.yml" same "$root/.github/workflows/ci.yml"

# Negative control: a copy of ci.yml with one extra step must be caught.
copy=$(mktemp "${TMPDIR:-/tmp}/ci-local-test.XXXX")
# runner copies write their logs here, removed with the copy at exit
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ci-local-scratch.XXXX")
trap 'rm -rf "$copy" "$scratch"' EXIT
yq '.jobs.web.steps += [{"run": "echo a step the runner does not know"}]' \
  "$root/.github/workflows/ci.yml" >"$copy"
check "a step added to ci.yml and not mirrored is caught" differs "$copy"

# The runner runs the steps in CI order: CI's run steps, first occurrence
# only, skipped ones removed, must equal the runner's list line for line.
in_order() {  # <workflow file>
  yq '.jobs[].steps[] | select(has("run")) | .run' "$1" | awk '!seen[$0]++' \
    | grep -vxF -f <(bash "$runner" --list-skipped)
}
order() {  # <label> <want: same|differs> <workflow file>
  local got=differs
  diff -q <(in_order "$3") <(bash "$runner" --list) >/dev/null && got=same
  if [ "$got" = "$2" ]; then echo "ok    $1"; else echo "FAIL  $1 (wanted $2)"; fails=$((fails + 1)); fi
}
order "the runner keeps CI order" same "$root/.github/workflows/ci.yml"
yq '.jobs.web.steps |= ([.[0], .[1], .[2], .[4], .[3]] + .[5:])' \
  "$root/.github/workflows/ci.yml" >"$copy"
order "two CI steps swapped is caught" differs "$copy"

# Settings the runner cannot mirror: a top level env or defaults, job
# defaults, and a run step's working-directory, shell or if. A job condition
# is not one of them: the runner runs every step, so a condition can only
# make CI run less than this does (the LLS-16 gate).
unmirrored() {  # <workflow file> -> how many such settings it has
  yq '[.env, .defaults, .jobs[].defaults,
      (.jobs[].steps[] | select(has("run")) | (.["working-directory"], .shell, .if))]
      | map(select(. != null)) | length' "$1"
}
n=$(unmirrored "$root/.github/workflows/ci.yml")
if [ "$n" = 0 ]; then echo "ok    no settings the runner cannot mirror"; else echo "FAIL  ci.yml has $n settings the runner cannot mirror (working-directory, shell, if, defaults, top level env)"; fails=$((fails + 1)); fi
yq '(.jobs.web.steps[] | select(.run == "pnpm --filter @lelastslice/web test"))["working-directory"] = "apps/web"' \
  "$root/.github/workflows/ci.yml" >"$copy"
n=$(unmirrored "$copy")
if [ "$n" != 0 ]; then echo "ok    a working-directory added to a step is caught"; else echo "FAIL  a working-directory added to a step was not caught"; fails=$((fails + 1)); fi

# A multi-line run step cannot be mirrored as one bash -c line.
multi=$(yq '.jobs[].steps[] | select(has("run")) | .run | select(test("\n"))' "$root/.github/workflows/ci.yml")
if [ -z "$multi" ]; then echo "ok    no multi-line run steps"; else echo "FAIL  multi-line run step, mirror it by hand: $multi"; fails=$((fails + 1)); fi

# Every environment variable a CI job or step sets is exported by the runner.
ci_env=$(yq '(.jobs[] | select(has("env")) | .env | keys | .[]), (.jobs[].steps[] | select(has("env")) | .env | keys | .[])' \
  "$root/.github/workflows/ci.yml" | sort -u)
missing=$(comm -23 <(printf '%s\n' "$ci_env") <(bash "$runner" --list-env | sort -u))
if [ -n "$ci_env" ] && [ -z "$missing" ]; then echo "ok    the runner exports every CI env variable"; else echo "FAIL  CI env not exported by the runner: ${missing:-none found in ci.yml}"; fails=$((fails + 1)); fi

# CI env the runner does not export: each entry gives its reason, and names
# a variable ci.yml still sets, so the list cannot become a silent hatch.
bad_only=""
while IFS= read -r entry; do
  [ -n "$entry" ] || continue
  name=${entry%%|*}
  reason=${entry#*|}
  if [ "$reason" = "$entry" ] || [ -z "$reason" ]; then bad_only="$bad_only $name(no reason)"; fi
  printf '%s\n' "$ci_env" | grep -qx "$name" || bad_only="$bad_only $name(not in ci.yml)"
done < <(bash "$runner" --list-ci-only-env)
if [ -z "$bad_only" ]; then echo "ok    every CI only env entry has a reason and is set in ci.yml"; else echo "FAIL  CI only env entries:$bad_only"; fails=$((fails + 1)); fi

# The runner itself. Each copy is placed inside a scratch repo at the path
# the real runner has, and run from /, so the runner must find its own repo
# and the answer never depends on the clone running this test. Stand-in
# tools on PATH play the services and the pinned versions.
stubs=$(mktemp -d "${TMPDIR:-/tmp}/ci-local-stubs.XXXX")
make_stubs() {  # <db up 0|1> <mail up 0|1> <backlog version> <markdownlint-cli2 version>
  printf '#!/bin/sh\nfor a; do port=$a; done\ncase $port in 55432) exit %s ;; 1025) exit %s ;; esac\nexit 1\n' "$1" "$2" >"$stubs/nc"
  printf '#!/bin/sh\necho %s\n' "$3" >"$stubs/backlog"
  printf '#!/bin/sh\necho "markdownlint-cli2 v%s (markdownlint v0.42.0)"\n' "$4" >"$stubs/markdownlint-cli2"
  chmod +x "$stubs/nc" "$stubs/backlog" "$stubs/markdownlint-cli2"
}
ready() { make_stubs 0 0 1.50.1 0.24.0; }
new_repo() {  # <dir>: a scratch repo holding this branch's hooks
  git init -q "$1"
  mkdir -p "$1/.githooks"
  cp "$root/.githooks/pre-push" "$root/.githooks/reference-transaction" "$root/.githooks/arm.sh" "$1/.githooks/"
}
place_runner() {  # <repo> <preflight on|off> <step>...: a runner copy at the real path
  local repo=$1 pre=$2 steps_file st
  shift 2
  steps_file=$(mktemp "$scratch/steps.XXXX")
  for st in "$@"; do printf '  %q\n' "$st" >>"$steps_file"; done
  mkdir -p "$repo/.claude/skills/ci-local"
  awk -v steps_file="$steps_file" -v pre="$pre" '
    /^STEPS=\(/ { print "STEPS=("; while ((getline line < steps_file) > 0) print line; skip = 1; next }
    skip && /^\)/ { print ")"; skip = 0; next }
    skip { next }
    pre == "off" && /^preflight$/ { print ":"; next }
    { print }' "$runner" >"$repo/.claude/skills/ci-local/ci-local.sh"
  # the copy must hold the stand-in steps, and no preflight call when off
  grep -qxF "$(head -1 "$steps_file")" "$repo/.claude/skills/ci-local/ci-local.sh" || return 99
  [ "$pre" = off ] && grep -qx 'preflight' "$repo/.claude/skills/ci-local/ci-local.sh" && return 99
  return 0
}
run_copy() {  # <repo> [env...] -> the copy's output, then exit=<status>
  local repo=$1 out status
  shift
  out=$(cd / && env TMPDIR="$scratch" PATH="$stubs:$PATH" "$@" bash "$repo/.claude/skills/ci-local/ci-local.sh" 2>&1); status=$?
  printf '%s\nexit=%s\n' "$out" "$status"
}
expect_out() {  # <label> <text the output must hold> <repo> [env...]
  local label=$1 text=$2 out
  shift 2
  out=$(run_copy "$@")
  if printf '%s' "$out" | grep -qF -- "$text"; then echo "ok    $label"; else echo "FAIL  $label"; printf '%s\n' "$out" | sed 's/^/      /' | tail -4; fails=$((fails + 1)); fi
}
expect_no() {  # <label> <text the output must not hold> <repo> [env...]
  local label=$1 text=$2 out
  shift 2
  out=$(run_copy "$@")
  if printf '%s' "$out" | grep -qF -- "$text"; then echo "FAIL  $label"; fails=$((fails + 1)); else echo "ok    $label"; fi
}
ready

# The verdict, preflight off: exit 1 when a step fails, 0 when all pass; a
# failing first command of a pipe fails; the CI env is exported, never
# inherited; steps run in the runner's own repo, whatever the caller's cwd.
V="$scratch/verdict-repo"; new_repo "$V"
V_top=$(git -C "$V" rev-parse --show-toplevel)
verdict() {  # <label> <want exit> <step>...
  local label=$1 want=$2
  shift 2
  if ! place_runner "$V" off "$@"; then echo "FAIL  $label (the runner copy was not built)"; fails=$((fails + 1)); return; fi
  expect_out "$label" "exit=$want" "$V" DATABASE_URL=postgres://someone-else/db
}
verdict "a failing step makes the runner exit 1" 1 true false
verdict "all steps passing makes the runner exit 0" 0 true true
verdict "a pipe whose first command fails is a failure" 1 "false | true"
verdict "steps get the CI env, not an inherited DATABASE_URL" 0 \
  'test "$DATABASE_URL" = postgres://lelastslice:lelastslice@localhost:55432/lelastslice && test -n "$MAILPIT_API"'
verdict "steps run in the runner's own repo, called from elsewhere" 0 "test \"\$(pwd -P)\" = \"$V_top\""

# The preflight, on: a wrong pinned version or a service that is down stops
# the run with exit 2 before any step.
P="$scratch/preflight-repo"; new_repo "$P"
place_runner "$P" on true
make_stubs 0 0 9.9.9 0.24.0
expect_out "a wrong backlog.md version stops the run" "backlog.md is 9.9.9 here; CI pins 1.50.1." "$P"
expect_out "a wrong backlog.md version exits 2" "exit=2" "$P"
make_stubs 0 0 1.50.1 9.9.9
expect_out "a wrong markdownlint-cli2 version stops the run" "markdownlint-cli2 is 9.9.9 here; CI pins 0.24.0." "$P"
make_stubs 0 1 1.50.1 0.24.0
expect_out "the database up and Mailpit down stops the run" "is not running" "$P"
expect_out "the database up and Mailpit down exits 2" "exit=2" "$P"
make_stubs 1 0 1.50.1 0.24.0
expect_out "the database down and Mailpit up exits 2" "exit=2" "$P"
ready
expect_out "with tools and services ready, the steps run" "exit=0" "$P"

# The armed check: the armed copies are compared with the main checkout's
# hooks, so an older branch in a worktree never asks to re-arm with its
# older copies; the warning names the main checkout's arm.sh.
warn="are not armed, or are stale"
P_top=$(git -C "$P" rev-parse --show-toplevel)
expect_out "a clone that is not armed brings the warning" "$warn" "$P"
expect_out "the warning names the main checkout's arm.sh" "run: bash $P_top/.githooks/arm.sh" "$P"
bash "$P/.githooks/arm.sh" "$P" >/dev/null
expect_no "an armed, current clone brings no warning" "$warn" "$P"
expect_out "a core.hooksPath set anywhere brings the warning" "$warn" "$P" \
  GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/elsewhere
git -C "$P" add -A && git -C "$P" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m hooks
git -C "$P" -c core.hooksPath=/dev/null worktree add -q -b older "$P-older"
place_runner "$P-older" on true
printf '#!/bin/bash\n# an older pre-push\nexit 0\n' >"$P-older/.githooks/pre-push"
expect_no "an older branch in a worktree brings no warning" "$warn" "$P-older"
echo '# newer' >>"$P/.githooks/pre-push"
expect_out "newer hooks in the main checkout bring the warning" "$warn" "$P"
bash "$P/.githooks/arm.sh" "$P" >/dev/null
rm "$(git -C "$P" rev-parse --path-format=absolute --git-common-dir)/hooks/reference-transaction"
expect_out "a missing armed hook brings the warning" "$warn" "$P"
rm -rf "$stubs"

# Every skipped step carries a reason.
while IFS= read -r line; do
  case "$line" in
    *'|'?*) ;;
    *) echo "FAIL  skipped step without a reason: $line"; fails=$((fails + 1)) ;;
  esac
done < <(bash "$runner" --list-skipped-reasons)
[ "$fails" -eq 0 ] && echo "ok    every skipped step has a reason"

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
