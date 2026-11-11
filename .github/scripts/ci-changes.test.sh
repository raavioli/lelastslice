#!/usr/bin/env bash
# Tests for .github/scripts/ci-changes.sh, the gate that decides which ci
# jobs a push needs (LLS-16), and for the parts of ci.yml that use it.
# Every case that must skip a job sits beside a case that must run it, so a
# gate that always says true, or always false, fails here.
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
gate="$here/ci-changes.sh"
ci="$root/.github/workflows/ci.yml"
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
# A tool the hosted runner lacks (actionlint is not on ubuntu-latest) fails
# the test locally, where it runs before every push, and is skipped out loud in CI,
# where failing would skip every test job.
missing() {
  if [ "${CI:-}" = true ]; then echo "skip  $1 is not installed on this runner; the local run checks it"; else fail "$1 is not installed"; fi
}

# classify EVENT PATH... prints the gate's answer on one line.
classify() {
  local event=$1
  shift
  printf '%s\n' "$@" | bash "$gate" classify "$event" 2>&1 | tr '\n' ' ' | sed 's/ $//'
}

expect() {
  local name=$1 want=$2 event=$3
  shift 3
  local got
  got=$(classify "$event" "$@")
  if [ "$got" = "$want" ]; then pass "$name"; else fail "$name: want [$want], got [$got]"; fi
}

none='server=false web=false images=false'
all='server=true web=true images=true'
tests='server=true web=true images=false'

# Changes no job reads.
expect "a backlog only change runs no test job" "$none" pr \
  'backlog/tasks/lls-16 - CI-minutes.md'
expect "docs, brand, .claude and root Markdown run no test job" "$none" pr \
  docs/architecture.md brand/README.md .claude/hooks/md-commit-gate.sh README.md CLAUDE.md
expect "a backlog only merge to main runs no test job and no image build" "$none" main \
  'backlog/tasks/lls-16 - CI-minutes.md'
expect "a board check change runs no test job, board runs anyway" "$none" pr \
  .github/scripts/board-check.mjs
expect "a minutes count change runs no test job, the changes job tests it" "$none" pr \
  .github/scripts/ci-minutes.mjs .github/scripts/ci-minutes.test.sh
expect "repo config no job reads runs no test job" "$none" pr \
  .gitignore .markdownlint.jsonc deploy/compose.yaml brand/illustrations/kit-gen/build.mjs
expect "the git hooks and the gate test run no test job, tooling and changes run anyway" "$none" pr \
  .githooks/pre-push .github/scripts/ci-changes.test.sh

# Each area runs its own jobs, and only them.
expect "a server change runs server only" 'server=true web=false images=false' pr \
  server/src/main.rs
expect "a Cargo lock change runs server only" 'server=true web=false images=false' pr \
  Cargo.lock
expect "a concepts change runs server only, the server seeds it" 'server=true web=false images=false' pr \
  concepts/vocabulary.yaml
expect "the preview script runs server only, its test lives there" 'server=true web=false images=false' pr \
  deploy/preview.sh
expect "a web change runs web only" 'server=false web=true images=false' pr \
  apps/web/src/roadmap.ts
expect "a pnpm lock change runs web only" 'server=false web=true images=false' pr \
  pnpm-lock.yaml
expect "a course format change runs web only" 'server=false web=true images=false' pr \
  packages/course-format/src/validate.ts
expect "a course change runs server and web, both read courses" "$tests" pr \
  courses/essential-maths/course.json
expect "a golden fixture runs server and web, both check it" "$tests" pr \
  server/tests/fixtures/episode-sample-2.golden.json
expect "a brand kit SVG runs web only, the course format suite checks it" 'server=false web=true images=false' pr \
  brand/illustrations/kit/basil.svg
expect "Markdown inside a course runs server and web, both read it" "$tests" pr \
  courses/essential-maths/docs/concepts.md
expect "Markdown inside the web app runs web" 'server=false web=true images=false' pr \
  apps/web/README.md
expect "Cargo.toml runs server only" 'server=true web=false images=false' pr Cargo.toml
expect "package.json and the pnpm workspace run web only" 'server=false web=true images=false' pr \
  package.json pnpm-workspace.yaml
expect "one web file among backlog files still runs web" 'server=false web=true images=false' pr \
  'backlog/tasks/lls-16 - CI-minutes.md' apps/web/src/roadmap.ts

# Unknown paths fail open.
expect "an unknown path runs every test job" "$tests" pr \
  a-new-top-level-folder/thing.txt
expect "a new app beside the web app runs every test job, it may join the cargo workspace" "$tests" pr \
  apps/shell/src/main.rs
expect "an empty change list runs everything" "$all" pr
expect "an unknown event runs everything" "$all" something-else \
  'backlog/tasks/lls-16 - CI-minutes.md'

# The gate itself and the workflow run everything.
expect "a ci.yml change runs everything, images too" "$all" pr .github/workflows/ci.yml
expect "a gate change runs everything, images too" "$all" pr .github/scripts/ci-changes.sh

# Images: on a pull request only for the Docker files, on main for anything
# the Dockerfiles copy, on a tag always.
expect "a Dockerfile change builds images on a pull request" 'server=false web=false images=true' pr \
  deploy/web.Dockerfile
expect "a .dockerignore change builds images on a pull request" 'server=false web=false images=true' pr \
  .dockerignore
expect "an nginx.conf change builds images on a pull request" 'server=false web=false images=true' pr \
  deploy/nginx.conf
expect "a web change builds no image on a pull request" 'server=false web=true images=false' pr \
  apps/web/src/roadmap.ts
expect "a web change builds images on main" 'server=false web=true images=true' main \
  apps/web/src/roadmap.ts
expect "a server change builds images on main" 'server=true web=false images=true' main \
  server/src/main.rs
expect "a docs change builds no image on main" "$none" main docs/architecture.md
expect "the preview script builds no image on main, no Dockerfile copies it" 'server=true web=false images=false' main \
  deploy/preview.sh
expect "a tag runs everything" "$all" tag docs/architecture.md

# Drift guard: every source a Dockerfile copies builds images on main, so a
# new COPY line cannot slip past the gate. Every word of a COPY line but the
# last is a source; a --from stage copy reads no repo file.
copies=$(awk 'toupper($1) == "COPY" && $2 !~ /^--from/ { for (i = 2; i < NF; i++) print $i }' "$root"/deploy/*.Dockerfile | sort -u)
if [ -z "$copies" ]; then
  fail "no COPY sources read from deploy/*.Dockerfile"
else
  missed=""
  while IFS= read -r src; do
    # A folder source copies every file in it; probe one.
    probe=$src
    [ -d "$root/$src" ] && probe="$src/any-file"
    case $(classify main "$probe") in *images=true*) ;; *) missed="$missed $src" ;; esac
  done <<<"$copies"
  if [ -z "$missed" ]; then pass "every Dockerfile COPY source builds images on main"; else fail "COPY sources that build no image on main:$missed"; fi
fi

# CI mode: the gate finds the changed files itself, in a scratch repository.
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
(
  cd "$scratch" || exit 1
  git init -q -b main
  git config user.email t@example.com
  git config user.name t
  mkdir -p backlog/tasks apps/web
  echo a >README.md
  git add README.md && git commit -q -m base
  git rev-parse HEAD >base.sha
  git checkout -q -b topic
  echo b >'backlog/tasks/lls-1 - x.md'
  git add backlog && git commit -q -m board
  git rev-parse HEAD >board.sha
  echo c >apps/web/a.ts
  git add apps && git commit -q -m web
  git rev-parse HEAD >web.sha
  git checkout -q main
  git merge -q --no-ff --no-edit "$(cat board.sha)"
) >/dev/null 2>&1

# A fake gh stands in for GitHub: it prints FAKE_GREEN as the last green
# main commit, or fails when FAKE_GH_FAIL=1, and records how it was asked.
mkdir -p "$scratch/bin"
cat >"$scratch/bin/gh" <<'GH'
#!/bin/sh
printf '%s\n' "$*" >"$FAKE_GH_ARGS"
[ "${FAKE_GH_FAIL:-}" = 1 ] && exit 1
printf '%s\n' "${FAKE_GREEN:-}"
GH
chmod +x "$scratch/bin/gh"
ci_mode() {
  local out=$scratch/output
  rm -f "$out" "$scratch/gh.args"
  (cd "$scratch" && env -i PATH="$scratch/bin:$PATH" HOME="$HOME" GITHUB_OUTPUT="$out" FAKE_GH_ARGS="$scratch/gh.args" "$@" bash "$gate" >/dev/null 2>&1)
  tr '\n' ' ' <"$out" 2>/dev/null | sed 's/ $//'
}
check_ci() {
  local name=$1 want=$2 got
  shift 2
  got=$(ci_mode "$@")
  if [ "$got" = "$want" ]; then pass "$name"; else fail "$name: want [$want], got [$got]"; fi
}
base=$(cat "$scratch/base.sha")
board=$(cat "$scratch/board.sha")
main_push='GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main'
check_ci "pull request: the merge commit's changes, a board only one runs nothing" "$none" \
  GITHUB_EVENT_NAME=pull_request GITHUB_REF=refs/pull/1/merge
check_ci "push to main: changes since the last green main run, a board only one runs nothing" "$none" \
  $main_push FAKE_GREEN="$base"
asked=$(cat "$scratch/gh.args" 2>/dev/null)
missing_flags=""
for want in 'run list' '--workflow ci.yml' '--branch main' '--event push' '--status success' \
  '--limit 1' '--json headSha' '--jq .[0].headSha'; do
  case " $asked " in *" $want "*) ;; *) missing_flags="$missing_flags [$want]" ;; esac
done
if [ -z "$missing_flags" ]; then pass "the gate asks GitHub for the last successful ci push run on main"; else fail "the gate asked gh [$asked], missing$missing_flags"; fi
(cd "$scratch" && git merge -q --no-ff --no-edit topic) >/dev/null 2>&1
check_ci "pull request: a web change runs web and builds no image" 'server=false web=true images=false' \
  GITHUB_EVENT_NAME=pull_request GITHUB_REF=refs/pull/1/merge
(cd "$scratch" && git checkout -q topic) >/dev/null 2>&1
check_ci "push to main: a web change since the last green run runs web and images" 'server=false web=true images=true' \
  $main_push FAKE_GREEN="$board"
check_ci "push to main: a web change merged under a skipped or failed run is still run" 'server=false web=true images=true' \
  $main_push FAKE_GREEN="$base"
check_ci "push to main with no green run on record runs everything" "$all" \
  $main_push FAKE_GREEN=
check_ci "push to main when GitHub cannot be asked runs everything" "$all" \
  $main_push FAKE_GH_FAIL=1 FAKE_GREEN="$board"
check_ci "push to main with a green commit not in history runs everything" "$all" \
  $main_push FAKE_GREEN=1111111111111111111111111111111111111111
(
  cd "$scratch" || exit 1
  git checkout -q -b side "$base"
  mkdir -p docs
  echo s >docs/side.md
  git add docs/side.md && git commit -q -m side
  git rev-parse HEAD >side.sha
  git checkout -q topic
) >/dev/null 2>&1
check_ci "push to main with a green commit that is not an ancestor runs everything" "$all" \
  $main_push FAKE_GREEN="$(cat "$scratch/side.sha")"
(
  cd "$scratch" || exit 1
  git rev-parse HEAD >web.sha
  mkdir -p server docs
  echo r >server/lib.rs
  git add server/lib.rs && git commit -q -m server
  echo d >docs/later.md
  git add docs/later.md && git commit -q -m docs
) >/dev/null 2>&1
check_ci "push to main: a server change before a docs only tip still runs server" 'server=true web=false images=true' \
  $main_push FAKE_GREEN="$(cat "$scratch/web.sha")"
# From the server commit, the tip changes only docs: as main that runs
# nothing, so only the tag rule can make it run everything.
server_commit=$(cd "$scratch" && git rev-parse HEAD^1)
check_ci "push to main: a docs only change since the last green run runs nothing" "$none" \
  $main_push FAKE_GREEN="$server_commit"
check_ci "a tag push runs everything" "$all" \
  GITHUB_EVENT_NAME=push GITHUB_REF=refs/tags/v1.0.0 FAKE_GREEN="$server_commit"
if [ -e "$scratch/gh.args" ]; then fail "a tag push asked GitHub for a green run"; else pass "a tag push runs everything without asking GitHub"; fi
check_ci "no event at all, as when run locally, runs everything" "$all"
if [ -e "$scratch/gh.args" ]; then fail "a run with no CI event asked GitHub for a green run"; else pass "a run with no CI event runs everything without asking GitHub"; fi

# A main push moving a server file into docs still runs server.
(
  cd "$scratch" || exit 1
  mkdir -p server docs
  printf 'pub fn moved() -> &str { "long enough to be seen as a rename" }\n' >server/moved.rs
  git add server/moved.rs && git commit -q -m add
  git rev-parse HEAD >before-move.sha
  git mv server/moved.rs docs/moved.rs && git commit -q -m move
) >/dev/null 2>&1
check_ci "push to main: moving a server file into docs still runs server" 'server=true web=false images=true' \
  $main_push FAKE_GREEN="$(cat "$scratch/before-move.sha")"

# A move out of a job's area still runs that job: both sides are listed.
(
  cd "$scratch" || exit 1
  git checkout -q main
  mkdir -p apps/web
  printf 'export const moved = "a file long enough to be seen as a rename"\n' >apps/web/moved.ts
  git add apps/web/moved.ts && git commit -q -m add
  git checkout -q -b move
  mkdir -p docs
  git mv apps/web/moved.ts docs/moved.ts && git commit -q -m move
  git checkout -q main
  git merge -q --no-ff --no-edit move
) >/dev/null 2>&1
check_ci "a pull request moving a web file into docs still runs web" 'server=false web=true images=false' \
  GITHUB_EVENT_NAME=pull_request GITHUB_REF=refs/pull/1/merge

# Drift guard for nothing_reads: a test or source that names one of the
# folders the gate calls unread, as a quoted path or path segment, bare or
# behind ./ or ../, must be the listed reader below, and that reader's job
# must run for the folder. This is how packages/course-format/test/kit.test.ts
# reading brand/ was missed once. It sees literal names only, not a path
# built another way.
reader=packages/course-format/test/kit.test.ts
reader_reads=brand/illustrations/kit/basil.svg
reader_job=web
hits=$(cd "$root" && grep -rEn --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=target \
  --include='*.ts' --include='*.tsx' --include='*.mjs' --include='*.js' --include='*.rs' --include='*.sh' \
  --include='*.json' --include='*.toml' --include='*.yaml' --include='*.yml' --include='*.html' --include='*.css' \
  -e "[\"'](\\.\\.?/)*(brand|docs|backlog|\\.claude|\\.githooks)(/[^\"']*)?[\"']" \
  -e "[\"'](\\.\\.?/)*(\\.gitignore|\\.markdownlint\\.jsonc|compose\\.yaml|README\\.md|CLAUDE\\.md|AGENTS\\.md)[\"']" \
  apps packages server deploy)
status=$?
# Lines that name no top level path: the kit README inside the kit folder,
# a docs folder the validator's tests make inside a scratch course, and a
# .markdownlint.jsonc the bundle tests write into a temporary folder.
unlisted=$(printf '%s\n' "$hits" | awk -F: -v ok="$reader" '
  { line = $0; sub(/^[^:]*:[^:]*:/, "", line) }
  line ~ /^[[:space:]]*(\/\/|\*|#)/ { next }
  $1 == ok && line ~ /.brand., .illustrations., .kit./ { next }
  $1 == ok && line ~ /join\(KIT, .README\.md.\)/ { next }
  $1 == "packages/course-format/test/validate.test.ts" && line ~ /COURSE, .docs./ { next }
  $1 == "server/src/concepts/bundle.rs" && line ~ /write\(dir\.path\(\), "\.markdownlint\.jsonc"/ { next }
  NF { print $1 }' | sort -u | tr '\n' ' ')
if [ "$status" -gt 1 ]; then
  fail "the unread folder search could not run (grep exit $status)"
elif ! printf '%s\n' "$hits" | grep -q "^$reader:"; then
  fail "the unread folder search did not find the known reader $reader, so it cannot be trusted"
elif [ -n "$unlisted" ]; then
  fail "these name a folder the gate calls unread; make the gate run their job, then list them: $unlisted"
else
  pass "no test or source names an unread folder, but the listed reader"
fi
case $(classify pr "$reader_reads") in
  *"$reader_job=true"*) pass "the listed reader's job runs for the folder it reads" ;;
  *) fail "$reader reads $reader_reads but the $reader_job job does not run for it" ;;
esac

# The COPY guard above reads one line COPY instructions. Fail on the forms it
# cannot see, so a new one is noticed: ADD, a bind mount, a continued COPY.
odd=$(grep -inE '^[[:space:]]*ADD |--mount=type=bind|^[[:space:]]*COPY .*\\$' "$root"/deploy/*.Dockerfile)
if [ -z "$odd" ]; then pass "the Dockerfiles use only forms the COPY guard reads"; else fail "a Dockerfile form the COPY guard cannot read: $odd"; fi

# ci.yml uses the gate the way these cases assume.
if command -v yq >/dev/null; then
  y() { yq "$1" "$ci"; }
  [ "$(y '.concurrency.group')" = 'ci-${{ github.event.pull_request.number || github.run_id }}' ] &&
    [ "$(y '.concurrency["cancel-in-progress"]')" = true ] &&
    pass "a newer push to a pull request cancels its older run; main runs never share a group" ||
    fail "ci.yml concurrency is not grouped by pull request number with cancel-in-progress"
  [ "$(y '.on.push.branches | join(",")')" = main ] && [ "$(y '.on.push.tags | join(",")')" = 'v*' ] &&
    pass "ci runs on pushes to main and on v tags" || fail "ci.yml push triggers are not main and v* tags"
  [ "$(y '.jobs.changes.steps[] | select(.uses | test("^actions/checkout")) | .with["fetch-depth"]')" = 0 ] &&
    [ "$(y '.jobs.changes.env.GH_TOKEN')" = '${{ github.token }}' ] &&
    [ "$(y '.jobs.changes.permissions.actions')" = read ] &&
    [ "$(y '.jobs.changes.permissions.contents')" = read ] &&
    [ "$(y '.jobs.changes.steps[] | select(.run == "bash .github/scripts/ci-changes.sh") | .id')" = gate ] &&
    [ "$(y '.jobs.changes.steps[] | select(.run == "bash .github/scripts/ci-changes.test.sh") | .run')" != "" ] &&
    [ "$(y '.jobs.changes.steps[] | select(.run == "bash .github/scripts/ci-minutes.test.sh") | .run')" != "" ] &&
    pass "the changes job tests the gate and the minutes count, then runs the gate on full history" ||
    fail "ci.yml changes job does not test and run the gate with full history, a token and read access to runs"
  for key in server web images; do
    [ "$(y ".jobs.changes.outputs.$key")" = "\${{ steps.gate.outputs.$key }}" ] ||
      fail "ci.yml changes job does not export the $key output"
  done
  # Every job but the gate and the two one minute checks (board, tooling)
  # is gated, so a new job cannot be added that runs on every push by
  # accident. A gate that fails or crashes sets no outputs, so each gated job
  # also runs when the gate did not succeed: unknown means everything.
  gated=$(y '.jobs | to_entries | .[] | select(.key != "changes" and .key != "board" and .key != "tooling") | .key + " " + (.value.needs // "") + " " + (.value.if // "")')
  cond() { printf '%s' "\${{ !cancelled() && (needs.changes.result != 'success' || needs.changes.outputs.$1 == 'true') }}"; }
  want_gated="server changes $(cond server)
web changes $(cond web)
e2e changes $(cond web)
images changes $(cond images)"
  [ "$gated" = "$want_gated" ] && pass "every job but changes, board and tooling runs when the gate says so, or when the gate failed" ||
    fail "ci.yml jobs are not gated as expected, got:
$gated"
  for job in board tooling; do
    [ "$(y ".jobs.$job | has(\"needs\") or has(\"if\")")" = false ] &&
      pass "the $job job runs on every push, ungated" || fail "the $job job is gated"
  done
else
  missing yq
fi
if command -v actionlint >/dev/null; then
  actionlint "$ci" && pass "actionlint finds nothing in ci.yml" || fail "actionlint reports ci.yml"
else
  missing actionlint
fi

if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
