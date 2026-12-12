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

# Every hook test under .claude/hooks must be a run step of ci.yml (LLS-65): a hook
# test that CI never runs guards nothing. Prints the *.test.sh files with no step.
unrun_hook_tests() {  # <workflow file>
  local f rel
  while IFS= read -r f; do
    rel=${f#"$root/"}
    ci_steps "$1" | grep -qxF "bash $rel" || echo "  not in CI: $rel"
  done < <(find "$root/.claude/hooks" -name '*.test.sh' | sort)
}
out=$(unrun_hook_tests "$root/.github/workflows/ci.yml")
if [ -z "$out" ]; then echo "ok    every .claude/hooks test is a run step of ci.yml"; else echo "FAIL  hook tests missing from ci.yml"; echo "$out"; fails=$((fails + 1)); fi
# Negative control: a copy of ci.yml without the library-facts step must be caught.
nohook=$(mktemp "${TMPDIR:-/tmp}/ci-local-nohook.XXXX")
yq 'del(.jobs[].steps[] | select(.run == "bash .claude/hooks/subagent-stop/library-facts.test.sh"))' \
  "$root/.github/workflows/ci.yml" >"$nohook"
out=$(unrun_hook_tests "$nohook"); rm -f "$nohook"
if printf '%s' "$out" | grep -q 'library-facts.test.sh'; then echo "ok    a hook test missing from ci.yml is caught"; else echo "FAIL  a hook test missing from ci.yml was not caught"; fails=$((fails + 1)); fi

# CI starts only when a person starts it (LLS-18.1). Threat model: an
# automatic trigger added by accident to a git tracked workflow file in a
# pull request. Covered: every regular file or symlink directly in the
# workflows dir whose name ends in .yml or .yaml in any letter case, dot files
# included; each must have workflow_dispatch as its only trigger, whether `on`
# is a map, a list or a single name, and a file yq cannot parse counts as
# bad. So a file with `on: workflow_call` is refused too: workflow_call counts
# as a trigger other than workflow_dispatch. Not covered: other directories,
# what a trigger's filters or types say, and FIFOs, device files and symlinks
# pointing at them (git cannot track them, so a reviewed PR cannot add one).
wf_dir="$root/.github/workflows"
triggers() {  # <workflow file>: the trigger names, sorted, comma joined
  # pipefail in a subshell, so a yq parse error fails the function
  ( set -o pipefail
    yq '.on | ((select(tag == "!!map") | keys | .[]), (select(tag == "!!seq") | .[]), (select(tag == "!!str")))' "$1" | sort | paste -sd, - )
}
# Prints the files in a workflows dir whose triggers are not exactly
# workflow_dispatch, and the dir itself when it holds no workflow at all.
bad_triggers() {  # <workflows dir>
  local f t n=0
  while IFS= read -r -d '' f; do
    n=$((n + 1))
    if t=$(triggers "$f") && [ "$t" = "workflow_dispatch" ]; then :; else
      printf '%s: triggers: %s\n' "${f##*/}" "${t:-unreadable}"
    fi
  done < <(find "$1" -maxdepth 1 \( -type f -o -type l \) \( -iname '*.yml' -o -iname '*.yaml' \) -print0 | sort -z)
  [ "$n" -gt 0 ] || echo "$1: no workflow files"
}
trigger_check() {  # <label> <want: manual|other> <workflows dir>
  local out got=manual
  out=$(bad_triggers "$3")
  [ -z "$out" ] || got=other
  if [ "$got" = "$2" ]; then echo "ok    $1"; else echo "FAIL  $1 (wanted $2)"; echo "$out"; fails=$((fails + 1)); fi
}
# Fails the test when a control's yq edit did not put the key in the copy,
# since an empty copy would read as "other" and pass without testing anything.
made() {  # <label> <file> <yq boolean expression>
  if [ "$(yq "$3" "$2" 2>/dev/null)" = true ]; then return 0; fi
  echo "FAIL  $1 (the control copy does not hold the edit, nothing was tested)"; fails=$((fails + 1)); return 1
}
trigger_check "every workflow starts only on workflow_dispatch" manual "$wf_dir"

ctl=$(mktemp -d "${TMPDIR:-/tmp}/ci-local-wf.XXXX")
trap 'if [ -n "${scratch:-}" ] && [ -f "$scratch/sleepers" ]; then while read -r p; do kill "$p" 2>/dev/null || true; done <"$scratch/sleepers"; fi; rm -rf "$copy" "$scratch" "$ctl"' EXIT
cp "$wf_dir/ci.yml" "$ctl/ci.yml"
trigger_check "the control dir with only ci.yml is clean" manual "$ctl"
# .on.pull_request = null does not land when on is a plain string.
# Promote a string to a one key map, then set pull_request, so a map
# and a string both gain the trigger. made fails the run when the edit
# did not land, so a no-op assignment cannot pass as a caught trigger.
add_pull_request() { # <src> <dst>
  yq 'with(select(.on | tag == "!!str"); .on = {(.on): null}) | .on.pull_request = null' "$1" >"$2"
}
add_pull_request "$wf_dir/ci.yml" "$ctl/ci.yml"
made "a pull_request trigger on a map on: is caught" "$ctl/ci.yml" '(.on | tag == "!!map") and (.on | has("pull_request")) and (.on | has("workflow_dispatch"))' \
  && trigger_check "a pull_request trigger on a map on: is caught" other "$ctl"
yq '.on = "workflow_dispatch"' "$wf_dir/ci.yml" >"$scratch/string-on.yml"
made "the string form control starts as a plain string on:" "$scratch/string-on.yml" '.on == "workflow_dispatch" and (.on | tag == "!!str")'
add_pull_request "$scratch/string-on.yml" "$ctl/ci.yml"
made "a pull_request trigger on a plain string on: is caught" "$ctl/ci.yml" '(.on | tag == "!!map") and (.on | has("pull_request")) and (.on | has("workflow_dispatch"))' \
  && trigger_check "a pull_request trigger on a plain string on: is caught" other "$ctl"
yq '.on.push.branches = ["main"]' "$wf_dir/ci.yml" >"$ctl/ci.yml"
made "a push trigger in ci.yml is caught" "$ctl/ci.yml" '.on | has("push")' \
  && trigger_check "a push trigger in ci.yml is caught" other "$ctl"
cp "$wf_dir/ci.yml" "$ctl/ci.yml"
printf 'name: auto\non: [push, pull_request]\njobs: {}\n' >"$ctl/auto.yml"
made "a second workflow with a push trigger is caught" "$ctl/auto.yml" '.on | contains(["push"])' \
  && trigger_check "a second workflow with a push trigger is caught" other "$ctl"
rm "$ctl/auto.yml"
printf 'name: auto\non: push\njobs: {}\n' >"$ctl/auto.yaml"
made "a .yaml workflow with a push trigger is caught" "$ctl/auto.yaml" '.on == "push"' \
  && trigger_check "a .yaml workflow with a push trigger is caught" other "$ctl"
rm "$ctl/auto.yaml"
printf 'name: auto\non: push\njobs: {}\n' >"$ctl/auto.YML"
made "an upper case .YML workflow with a push trigger is caught" "$ctl/auto.YML" '.on == "push"' \
  && trigger_check "an upper case .YML workflow with a push trigger is caught" other "$ctl"
rm "$ctl/auto.YML"
printf 'name: auto\non: push\njobs: {}\n' >"$ctl/.hidden.yml"
made "a dot file workflow with a push trigger is caught" "$ctl/.hidden.yml" '.on == "push"' \
  && trigger_check "a dot file workflow with a push trigger is caught" other "$ctl"
rm "$ctl/.hidden.yml"
# A file yq cannot parse to the end is bad, even when what it printed first
# looks fine. The guard checks the file really holds the second document.
printf 'on: workflow_dispatch\n...\non: push\n' >"$ctl/broken.yml"
if grep -qx 'on: push' "$ctl/broken.yml"; then trigger_check "a workflow yq cannot parse is caught" other "$ctl"
else echo "FAIL  a workflow yq cannot parse is caught (the control file does not hold the edit)"; fails=$((fails + 1)); fi
rm "$ctl/broken.yml"
# A symlinked workflow file counts. The target sits outside the dir.
printf 'name: auto\non: push\njobs: {}\n' >"$scratch/target.yml"
ln -s "$scratch/target.yml" "$ctl/auto.yml"
made "a symlinked workflow with a push trigger is caught" "$ctl/auto.yml" '.on == "push"' \
  && trigger_check "a symlinked workflow with a push trigger is caught" other "$ctl"
rm "$ctl/auto.yml"
# A workflows dir holding no workflow at all is flagged, not read as clean.
empty=$(mktemp -d "${TMPDIR:-/tmp}/ci-local-empty.XXXX")
trigger_check "an empty workflows dir is caught" other "$empty"
rmdir "$empty"
# A newline in a file name must not split it into two names. Run from /.
nl=$'a\nb.yml'
printf 'name: auto\non: push\njobs: {}\n' >"$ctl/$nl"
made "a workflow with a newline in its name and a push trigger is caught" "$ctl/$nl" '.on == "push"' \
  && { here_dir=$PWD; cd /; trigger_check "a workflow with a newline in its name and a push trigger is caught" other "$ctl"; cd "$here_dir"; }
rm "$ctl/$nl"
# And a clean one with a newline in its name is not flagged: a split name
# would leave two names that are not files.
printf 'name: ok\non: workflow_dispatch\njobs: {}\n' >"$ctl/$nl"
made "a clean workflow with a newline in its name is read whole" "$ctl/$nl" '.on == "workflow_dispatch"' \
  && { here_dir=$PWD; cd /; trigger_check "a clean workflow with a newline in its name is read whole" manual "$ctl"; cd "$here_dir"; }
rm "$ctl/$nl"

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
# defaults or conditions, and a run step's working-directory, shell or if.
unmirrored() {  # <workflow file> -> how many such settings it has
  yq '[.env, .defaults, .jobs[].defaults, .jobs[].if,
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
ready() { make_stubs 0 0 1.57.4 0.24.0; }
new_repo() {  # <dir>: a scratch repo holding this branch's hooks and the markdown lint wrapper
  git init -q "$1"
  mkdir -p "$1/.githooks" "$1/.github/scripts"
  cp "$root/.githooks/pre-commit" "$root/.githooks/pre-merge-commit" "$root/.githooks/pre-push" "$root/.githooks/reference-transaction" "$root/.githooks/arm.sh" "$1/.githooks/"
  cp "$root/.github/scripts/lint-markdown.sh" "$1/.github/scripts/lint-markdown.sh"
}
place_runner() {  # <repo> <preflight on|off> <step>...: a runner copy at the real path
  local repo=$1 pre=$2 steps_file st
  shift 2
  steps_file=$(mktemp "$scratch/steps.XXXX")
  for st in "$@"; do printf '  %q\n' "$st" >>"$steps_file"; done
  mkdir -p "$repo/.claude/skills/ci-local" "$repo/.claude/bin"
  cp "$root/.claude/bin/lane-lock.sh" "$repo/.claude/bin/lane-lock.sh"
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
expect_out "a wrong backlog.md version stops the run" "backlog.md is 9.9.9 here; CI pins 1.57.4." "$P"
expect_out "a wrong backlog.md version exits 2" "exit=2" "$P"
make_stubs 0 0 1.57.4 9.9.9
expect_out "a wrong markdownlint-cli2 version stops the run" "markdownlint-cli2 is 9.9.9 here; CI pins 0.24.0." "$P"
# The Rust toolchain rust-toolchain.toml pins must be installed (rustup toolchain list,
# here a stand-in named by CI_LOCAL_RUSTUP); a repo with no such file is not asked.
make_stubs 0 0 1.57.4 0.24.0
printf '#!/bin/sh\nprintf "%%s\\n" "stable-aarch64-apple-darwin (default)" "$STUB_TOOLCHAINS"\n' >"$stubs/rustup"
chmod +x "$stubs/rustup"
printf '[toolchain]\nchannel = "1.99.1"\n' >"$P/rust-toolchain.toml"
expect_out "a pinned Rust toolchain that is not installed stops the run" "Rust toolchain 1.99.1 pinned in rust-toolchain.toml is not installed" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS=1.98.0-aarch64-apple-darwin
expect_out "a missing Rust toolchain exits 2" "exit=2" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS=1.98.0-aarch64-apple-darwin
expect_out "the hint installs the pinned toolchain" "rustup toolchain install 1.99.1" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS=1.98.0-aarch64-apple-darwin
expect_no "an installed pinned Rust toolchain is accepted" "is not installed" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS="1.99.1-aarch64-apple-darwin (active)"
expect_no "a toolchain named with its host triple is accepted" "is not installed" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS=1.99.1-aarch64-apple-darwin
expect_out "1.99.10 does not satisfy a 1.99.1 pin" "is not installed" "$P" CI_LOCAL_RUSTUP="$stubs/rustup" STUB_TOOLCHAINS=1.99.10-aarch64-apple-darwin
expect_out "a rustup that cannot run stops the run" "rustup toolchain list failed" "$P" CI_LOCAL_RUSTUP="$stubs/no-such-rustup"
rm "$P/rust-toolchain.toml"
make_stubs 0 1 1.57.4 0.24.0
expect_out "the database up and Mailpit down stops the run" "is not running" "$P"
expect_out "the database up and Mailpit down exits 2" "exit=2" "$P"
expect_out "the hint starts the Colima profile" "colima start --profile testdb" "$P"
expect_out "the hint starts the profile without making it the active docker context" "colima start --profile testdb --activate=false" "$P"
expect_out "the hint starts both containers through the colima-testdb context" "docker --context colima-testdb start lls-testdb lelastslice-mail-1" "$P"
expect_out "the hint gives the one time run lines, bound to 127.0.0.1" "-p 127.0.0.1:55432:5432" "$P"
expect_out "the hint binds Mailpit SMTP to 127.0.0.1" "127.0.0.1:1025:1025" "$P"
expect_out "the hint binds the Mailpit UI to 127.0.0.1" "127.0.0.1:8025:8025" "$P"
expect_no "the hint names no podman" "podman" "$P"
expect_no "the hint names no isogridz" "isogridz" "$P"
# Threat model, as in deploy/compose.test.sh: this guards against ACCIDENTAL
# exposure in a hint reviewed by PR, not against deliberately obscured text.
# The hint is normalised (whitespace squeezed), then every publish form is read
# (-p X, -pX, -p=X, --publish X, --publish=X, and short flags combined before p or P, as in -dp X and -itP); -P, --publish-all and a host
# network (--network or --net, with a space or =) are flagged.
hint_findings() {  # <text>: one line per problem; none means loopback only
  local t ports
  t=$(printf '%s' "$1" | tr -s '[:space:]' ' ')
  printf '%s\n' "$t" | grep -oE '(^| )(-[a-zA-Z]*P|--publish-all)( |=|$)' | sed 's/^/flag:/' || true
  printf '%s\n' "$t" | grep -oiE '(^| )(--network|--net)(=| +)host( |$)' | sed 's/^/host network:/' || true
  ports=$(printf '%s\n' "$t" | grep -oE '(^| )(-[a-zA-Z]*p|--publish)(=| *)[^ ]*' | sed -E 's/^ ?(-[a-zA-Z]*p|--publish)=? *//')
  [ -n "$ports" ] || echo 'no published port found'
  printf '%s\n' "$ports" | grep -v '^$' | grep -v '^127\.0\.0\.1:' | sed 's/^/open port: /' || true
}
good_hint='docker run -d --name a -p 127.0.0.1:1025:1025 --publish=127.0.0.1:8025:8025 -p127.0.0.1:55432:5432 img'
out=$(hint_findings "$good_hint")
if [ -z "$out" ]; then echo "ok    control: a loopback hint in every publish form is clean"; else echo "FAIL  control: the good hint is flagged: $out"; fails=$((fails + 1)); fi
# Each bad form names the message that proves its OWN rule fired (after |),
# so a neighbouring rule cannot carry the control.
while IFS='|' read -r bad needle; do
  text="$good_hint $bad"
  [ -n "$needle" ] || { echo "FAIL  control row has no needle, so it would pass vacuously: '$bad'"; fails=$((fails + 1)); continue; }
  out=$(hint_findings "$(printf '%b' "$text")")
  if [[ "$out" == *"$needle"* ]]; then echo "ok    control: $bad is caught ($needle)"; else echo "FAIL  control: $bad not caught as '$needle': $out"; fails=$((fails + 1)); fi
done <<'BADS'
-p 1025:1025|open port: 1025:1025
-p 12700:1025|open port: 12700:1025
-p1025:1025|open port: 1025:1025
-p=1025:1025|open port: 1025:1025
--publish 1025:1025|open port: 1025:1025
--publish=1025:1025|open port: 1025:1025
-p\t1025:1025|open port: 1025:1025
-p\n1025:1025|open port: 1025:1025
\t-p 1025:1025|open port: 1025:1025
-dp 1025:1025|open port: 1025:1025
-dp1025:1025|open port: 1025:1025
-itp 1025:1025|open port: 1025:1025
-dP|flag: -dP
-itP|flag: -itP
-P|flag: -P
--publish-all|flag: --publish-all
--network host|host network:
--network=host|host network:
--net host|host network:
--net=host|host network:
BADS
# Normalisation: a tab between -p and a loopback value must read as clean.
out=$(hint_findings "$(printf 'docker run -p\t127.0.0.1:1:1 img')")
if [ -z "$out" ]; then echo "ok    control: a tab between -p and a loopback value is clean"; else echo "FAIL  control: a tab before a loopback value is flagged: $out"; fails=$((fails + 1)); fi
# The no-port guard: a hint with no publish at all is flagged.
out=$(hint_findings 'docker run -d --name a img')
if [[ "$out" == *"no published port found"* ]]; then echo "ok    control: a hint with no -p is flagged"; else echo "FAIL  control: a hint with no -p passes: $out"; fails=$((fails + 1)); fi
hint=$(run_copy "$P")
out=$(hint_findings "$hint")
if [ -z "$out" ]; then echo "ok    the hint publishes only on 127.0.0.1 and joins no host network ($(printf '%s\n' "$hint" | grep -oE -- '-p [^ ]+' | wc -l | tr -d ' ') -p arguments)"; else echo "FAIL  the hint is open: $out"; fails=$((fails + 1)); fi
make_stubs 1 0 1.57.4 0.24.0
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
armed="$(git -C "$P" rev-parse --path-format=absolute --git-common-dir)/hooks"
rm -f "$armed/lint-markdown.sh"
expect_out "a missing armed markdown lint wrapper brings the warning" "$warn" "$P"
bash "$P/.githooks/arm.sh" "$P" >/dev/null
expect_no "control: a present armed markdown lint wrapper brings no warning" "$warn" "$P"
chmod -x "$armed/lint-markdown.sh"
expect_out "an armed markdown lint wrapper that is not executable brings the warning" "$warn" "$P"
chmod +x "$armed/lint-markdown.sh"
expect_no "control: an executable armed markdown lint wrapper brings no warning" "$warn" "$P"
printf '\n# drifted\n' >> "$P/.github/scripts/lint-markdown.sh"
expect_out "a stale armed markdown lint wrapper brings the warning" "$warn" "$P"
bash "$P/.githooks/arm.sh" "$P" >/dev/null
expect_no "control: an armed wrapper matching the main checkout brings no warning" "$warn" "$P"
# A main checkout that predates the wrapper has no lint-markdown.sh, and the
# armed copy is absent too. arm.sh cannot copy a file the checkout does not
# have, so the warning must not fire.
wrapper_src="$P/.github/scripts/lint-markdown.sh"
wrapper_saved="$scratch/lint-markdown.saved"
cp "$wrapper_src" "$wrapper_saved"
rm -f "$armed/lint-markdown.sh" "$wrapper_src"
expect_no "a main checkout without lint-markdown.sh does not warn about a missing armed wrapper" "$warn" "$P"
cp "$wrapper_saved" "$wrapper_src"
expect_out "control: a missing armed wrapper warns when the main checkout has lint-markdown.sh" "$warn" "$P"
bash "$P/.githooks/arm.sh" "$P" >/dev/null
rm -f "$wrapper_saved"
rm "$(git -C "$P" rev-parse --path-format=absolute --git-common-dir)/hooks/reference-transaction"
expect_out "a missing armed hook brings the warning" "$warn" "$P"
rm -rf "$stubs"

# Lane lock (LLS-90): a real run holds the lock in this repo's own git dir and
# releases it on exit, including a failed step and Ctrl+C. A live holder is
# named and the run does not start. Another worktree is not blocked. --list
# and --plan do not take the lock.
L="$scratch/lock-repo"
new_repo "$L"
git -C "$L" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q --allow-empty -m base
L_git=$(git -C "$L" rev-parse --path-format=absolute --git-dir)
lane_sleeper() {
  sleep 180 &
  lane_sp=$!
  echo "$lane_sp" >>"$scratch/sleepers"
}
lock_gone() {  # <repo> <label>
  local g
  g=$(git -C "$1" rev-parse --path-format=absolute --git-dir)
  if [ ! -e "$g/lls-lane.lock" ]; then echo "ok    $2"; else echo "FAIL  $2"; fails=$((fails + 1)); fi
}
# The step leaves a marker when it saw the lock held by this run
# (kind ci-local, pid the runner). What follows the check is the rest of the step.
saw_step() {  # <marker> <then>
  # The runner runs the step as bash -c "set -o pipefail; $step". The step
  # text is one argument of that bash -c, so its dollars and quotes are read
  # by the step shell: $PPID is the runner, and $gd is the repo it is in.
  printf '%s\n' \
    'gd=$(git rev-parse --path-format=absolute --git-dir); k=$(cat "$gd/lls-lane.lock/kind" 2>/dev/null || true); p=$(cat "$gd/lls-lane.lock/pid" 2>/dev/null || true); if [ "$k" = ci-local ] && [ "$p" = "$PPID" ]; then echo yes > '"$1"'; fi; '"$2"
}
if ! place_runner "$L" off true; then echo "FAIL  lane lock runner copy was not built"; fails=$((fails + 1)); fi
bash "$L/.claude/skills/ci-local/ci-local.sh" --list >/dev/null
lock_gone "$L" "--list takes no lane lock"
bash "$L/.claude/skills/ci-local/ci-local.sh" --plan >/dev/null
lock_gone "$L" "--plan takes no lane lock"
rm -f "$scratch/saw-pass"
if ! place_runner "$L" off "$(saw_step "$scratch/saw-pass" '[ "$k" = ci-local ] && [ "$p" = "$PPID" ]')"; then echo "FAIL  hold copy was not built"; fails=$((fails + 1)); fi
expect_out "the run holds the lane lock while a step runs" "exit=0" "$L"
if [ -f "$scratch/saw-pass" ]; then echo "ok    the step saw the lane lock held by ci-local"; else echo "FAIL  the step saw the lane lock held by ci-local"; fails=$((fails + 1)); fi
lock_gone "$L" "the lane lock is gone after a passing run"
rm -f "$scratch/saw-fail"
if ! place_runner "$L" off "$(saw_step "$scratch/saw-fail" 'if [ "$k" = ci-local ] && [ "$p" = "$PPID" ]; then exit 1; else exit 0; fi')"; then echo "FAIL  fail copy was not built"; fails=$((fails + 1)); fi
expect_out "a failed step still held the lane lock" "exit=1" "$L"
if [ -f "$scratch/saw-fail" ]; then echo "ok    a failed step saw the lane lock held by ci-local"; else echo "FAIL  a failed step saw the lane lock held by ci-local"; fails=$((fails + 1)); fi
lock_gone "$L" "the lane lock is gone after a failed step"
# Ctrl+C: the step checks the lock, then signals the runner. The runner's
# trap must release the lock. sleep gives the signal a moment to land.
rm -f "$scratch/saw-int"
if ! place_runner "$L" off "$(saw_step "$scratch/saw-int" 'kill -INT $PPID; sleep 1; exit 0')"; then echo "FAIL  interrupt copy was not built"; fails=$((fails + 1)); fi
expect_out "Ctrl+C stops the run" "exit=130" "$L"
if [ -f "$scratch/saw-int" ]; then echo "ok    the run held the lane lock until Ctrl+C"; else echo "FAIL  the run held the lane lock until Ctrl+C"; fails=$((fails + 1)); fi
lock_gone "$L" "the lane lock is gone after Ctrl+C"
# A live holder: the run refuses and names kind, pid, start time, worktree.
lane_sleeper
bash "$root/.claude/bin/lane-lock.sh" take --kind writer --pid "$lane_sp" --worktree "$L" >/dev/null
held_since=$(cat "$L_git/lls-lane.lock/started")
L_top=$(CDPATH= cd -- "$L" && pwd -P)
if ! place_runner "$L" off true; then echo "FAIL  refusal copy was not built"; fails=$((fails + 1)); fi
expect_out "ci-local names the live holder and does not start" "held by writer, pid $lane_sp, since $held_since, worktree $L_top" "$L"
expect_out "ci-local exits 3 while the lane lock is held" "exit=3" "$L"
if [ "$(cat "$L_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$lane_sp" ]; then echo "ok    a refusal leaves the holder's lock in place"; else echo "FAIL  a refusal leaves the holder's lock in place"; fails=$((fails + 1)); fi
bash "$root/.claude/bin/lane-lock.sh" release --pid "$lane_sp" --worktree "$L" || true
# A lock in another worktree is not this run's lock.
git -C "$L" -c core.hooksPath=/dev/null worktree add -q -b other "$L-other"
rm -f "$scratch/saw-other"
if ! place_runner "$L-other" off "$(saw_step "$scratch/saw-other" 'exit 0')"; then echo "FAIL  other worktree copy was not built"; fails=$((fails + 1)); fi
lane_sleeper
bash "$root/.claude/bin/lane-lock.sh" take --kind ci-local --pid "$lane_sp" --worktree "$L" >/dev/null
expect_out "a lane lock in another worktree does not block this run" "exit=0" "$L-other"
if [ -f "$scratch/saw-other" ]; then echo "ok    the other worktree held its own lane lock"; else echo "FAIL  the other worktree held its own lane lock"; fails=$((fails + 1)); fi
if [ "$(cat "$L_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$lane_sp" ]; then echo "ok    the other worktree left this worktree's holder in place"; else echo "FAIL  the other worktree left this worktree's holder in place"; fails=$((fails + 1)); fi
bash "$root/.claude/bin/lane-lock.sh" release --pid "$lane_sp" --worktree "$L" || true
lock_gone "$L-other" "the other worktree released its own lane lock"
# Called by a relative path from a subfolder, as
# bash ../../.claude/skills/ci-local/ci-local.sh from apps/web. The lane
# lock script is beside the repo root, not beside that relative path.
rm -f "$scratch/saw-rel"
mkdir -p "$L/apps/web"
if ! place_runner "$L" off "$(saw_step "$scratch/saw-rel" 'exit 0')"; then echo "FAIL  relative path copy was not built"; fails=$((fails + 1)); fi
rel_status=0
rel_out=$(cd "$L/apps/web" && bash ../../.claude/skills/ci-local/ci-local.sh 2>&1) || rel_status=$?
if [ "$rel_status" = 0 ] && [ -f "$scratch/saw-rel" ]; then
  echo "ok    a relative path from a subfolder runs and holds the lane lock"
else
  echo "FAIL  a relative path from a subfolder runs and holds the lane lock (exit $rel_status)"
  printf '%s\n' "$rel_out" | tail -8 | sed 's/^/      /'
  fails=$((fails + 1))
fi
lock_gone "$L" "a relative path from a subfolder releases the lane lock"

# Every skipped step carries a reason.
while IFS= read -r line; do
  case "$line" in
    *'|'?*) ;;
    *) echo "FAIL  skipped step without a reason: $line"; fails=$((fails + 1)) ;;
  esac
done < <(bash "$runner" --list-skipped-reasons)
[ "$fails" -eq 0 ] && echo "ok    every skipped step has a reason"

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
