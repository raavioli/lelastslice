#!/bin/bash
# Test for ci-scope.sh (the scope map) and for the runner's use of it (LLS-22).
# Every case that must skip a group sits beside a case that must run it, so a
# map that always says true, or always false, fails here.
# Run: bash .claude/skills/ci-local/ci-scope.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
scope="$here/ci-scope.sh"
runner="$here/ci-local.sh"
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

# classify PATH... -> the groups that run, on one line, in a fixed order
classify() {
  printf '%s\n' "$@" | bash "$scope" classify 2>&1 | grep '=true$' | sed 's/=true//' | paste -sd' ' -
}
expect() {  # <name> <want groups> <path>...
  local name=$1 want=$2 got
  shift 2
  got=$(classify "$@")
  if [ "$got" = "$want" ]; then pass "$name"; else fail "$name: want [$want], got [$got]"; fi
}
all='server web e2e board tooling rules campus video md'

expect "a backlog only diff runs only the board steps" "board md" 'backlog/tasks/lls-22 - x.md'
expect "a backlog doc change runs board, tooling and md (pre-commit.test.sh reads doc-1)" "board tooling md" 'backlog/docs/doc-1 - x.md'
expect "a docs only diff skips cargo and e2e" "md" docs/architecture.md README.md
expect "docs plus backlog skip cargo and e2e" "board md" docs/architecture.md 'backlog/tasks/lls-22 - x.md'
expect "a server change runs cargo and not e2e" "server rules md" server/src/main.rs
expect "a Cargo lock change runs cargo, and not the rule line lint (it holds no rule line)" "server md" Cargo.lock
expect "a web change runs web and e2e, not cargo" "web e2e rules md" apps/web/src/roadmap.ts
expect "a course format change runs web and e2e" "web e2e rules md" packages/course-format/src/validate.ts
expect "a course change runs server, web and e2e" "server web e2e md" courses/essential-maths/course.json
expect "a course.json change does not run the video tests (control)" "server web e2e md" courses/math-101/course.json
expect "a lecture change runs the video tests, they read lecture.json" "server web e2e video md" courses/math-101/episodes/matrices/lecture.json
expect "a tracked caption file runs the video tests" "server web e2e video md" courses/math-101/episodes/matrices/video/captions.vtt
expect "campus.json runs the campus guard and the course checks" "server web e2e campus md" courses/campus.json
expect "the campus guard script runs the campus guard" "board tooling rules campus md" .github/scripts/campus-guard.mjs
expect "a video builder change runs the video tests and the rule and Markdown lints, not the web suite" "rules video md" packages/video/lls_video/build.py
expect "a video lockfile change runs the video tests" "rules video md" packages/video/uv.lock
expect "an episode scene file runs the video tests" "rules video md" packages/video/episodes/math-101/matrices/scenes.py
expect "a course format change does not run the video tests" "web e2e rules md" packages/course-format/src/validate.ts
expect "a golden fixture runs server and web" "server web e2e rules md" server/tests/fixtures/episode-sample-2.golden.json
expect "a deploy change runs server, tooling and Markdown" "server tooling md" deploy/preview.sh
expect "a git hook change runs the tooling steps only" "tooling md" .githooks/pre-commit
expect "a board check script runs board and tooling" "board tooling rules md" .github/scripts/board-check.mjs
expect "the vitest only check runs web, tooling and md" "web tooling md" .github/scripts/only-check.sh
expect "a brand kit SVG runs web, the course format suite reads it" "web md" brand/illustrations/kit/basil.svg
expect "other brand files run only the Markdown lint" "md" brand/README.md
expect "a workflow change runs everything" "$all" .github/workflows/ci.yml
expect "a ci-local change runs everything" "$all" .claude/skills/ci-local/ci-local.sh
expect "a scope map change runs everything" "$all" .claude/skills/ci-local/ci-scope.sh
expect "an unknown top level path runs everything (fail safe)" "$all" a-new-folder/thing.txt
expect "an unknown root file runs everything (fail safe)" "$all" Makefile
expect "a new app beside the web app runs everything" "$all" apps/shell/src/main.rs
expect "an empty change list runs everything" "$all"
expect "one server file among docs files still runs cargo" "server rules md" docs/a.md server/src/lib.rs

# The changed files: the merge base with origin/main, committed, staged,
# modified and untracked alike. A scratch clone stands in for the repo.
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ci-scope-test.XXXX")
trap 'rm -rf "$scratch"' EXIT
(
  cd "$scratch" || exit 1
  git init -q --bare -b main origin.git
  git clone -q origin.git work
  cd work || exit 1
  git config user.email t@example.com; git config user.name t
  mkdir -p docs server/src backlog/tasks .claude/skills/ci-local
  echo a >docs/a.md; echo b >server/src/lib.rs
  cp "$runner" "$scope" .claude/skills/ci-local/
  git add -A; git commit -q -m base; git push -q origin main
  git checkout -q -b topic
) >/dev/null 2>&1
W="$scratch/work"
scoped() { (cd "$W" && bash .claude/skills/ci-local/ci-scope.sh "$@" 2>&1 | grep '=true$' | sed 's/=true//' | paste -sd' ' -); }
plan_run() { (cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan "$@" 2>&1 | grep '^run ' | wc -l | tr -d ' '); }
plan_skip() { (cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan "$@" 2>&1 | grep '^skip' | wc -l | tr -d ' '); }
total=$(bash "$runner" --list | wc -l | tr -d ' ')

# runner and scope are committed on main already, so an untouched topic is an empty diff
got=$(scoped); [ "$got" = "$all" ] && pass "an empty diff against the merge base runs everything" || fail "empty diff: got [$got]"
echo x >"$W/docs/new.md"
got=$(scoped); [ "$got" = "md" ] && pass "an untracked docs file counts, docs only" || fail "untracked docs: got [$got]"
(cd "$W" && git add docs/new.md && git commit -q -m docs)
got=$(scoped); [ "$got" = "md" ] && pass "a committed docs file counts against the merge base" || fail "committed docs: got [$got]"
echo more >>"$W/server/src/lib.rs"
got=$(scoped); [ "$got" = "server rules md" ] && pass "a modified server file adds cargo" || fail "modified server: got [$got]"
(cd "$W" && git commit -q -am server && git checkout -q -b later)
got=$(scoped); [ "$got" = "server rules md" ] && pass "the base is the merge base, not the parent branch tip" || fail "merge base: got [$got]"
# main moves on with a server change: the merge base keeps the branch's own diff
(cd "$W" && git checkout -q main && echo m >>server/src/lib.rs && git commit -q -am mainmove && git push -q origin main && git checkout -q topic && git fetch -q origin)
got=$(scoped); [ "$got" = "server rules md" ] && pass "a change that landed on origin/main is not counted for the branch" || fail "moved main: got [$got]"
# negative control, no origin/main: the diff base is unknown, so everything runs
(cd "$W" && git update-ref -d refs/remotes/origin/main)
got=$(scoped); [ "$got" = "$all" ] && pass "no origin/main runs everything (fail safe)" || fail "no origin/main: got [$got]"
(cd "$W" && git fetch -q origin)

# The runner: --plan lists run or skip per step without running any.
(cd "$W" && git checkout -q -b docsonly origin/main && echo d >docs/only.md && git add docs/only.md && git commit -q -m d)
r=$(plan_run); s=$(plan_skip)
if [ "$s" -gt 0 ] && [ $((r + s)) -eq "$total" ]; then pass "a docs only diff skips steps and accounts for every step ($r run, $s skipped of $total)"; else fail "docs plan: $r run $s skip of $total"; fi
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
for step in 'cargo clippy' 'cargo test' 'test:e2e' 'web test  ('; do
  printf '%s\n' "$plan" | grep -q "^skip.*$step" && pass "docs only skips $step" || fail "docs only does not skip $step"
done
printf '%s\n' "$plan" | grep -q '^run .*markdownlint-cli2' && pass "docs only still runs the Markdown lint" || fail "docs only skipped the Markdown lint"
r=$(plan_run --full); s=$(plan_skip --full)
[ "$s" -eq 0 ] && [ "$r" -eq "$total" ] && pass "--full runs every step" || fail "--full: $r run $s skip"
out=$(cd / && CI_LOCAL_FULL=1 bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
r=$(printf '%s\n' "$out" | grep -c '^run '); s=$(printf '%s\n' "$out" | grep -c '^skip')
[ "$s" -eq 0 ] && [ "$r" -eq "$total" ] && pass "CI_LOCAL_FULL=1 runs every step" || fail "CI_LOCAL_FULL=1: $r run, $s skipped"
(cd "$W" && git checkout -q -b serverchange origin/main && echo s >>server/src/lib.rs && git commit -q -am s)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q '^run .*cargo clippy' && printf '%s\n' "$plan" | grep -q '^skip.*test:e2e' \
  && pass "a server change runs cargo and skips e2e" || fail "server plan wrong"
# the board branch scope check exists to catch a board branch that changes
# files outside backlog/, so a change with no backlog file must still run it
printf '%s\n' "$plan" | grep -q '^run .*board-scope.sh$' && printf '%s\n' "$plan" | grep -q '^run .*board-scope.test.sh$' \
  && pass "a server change still runs the board branch scope check" || fail "a server change skipped the board branch scope check"
# the rule line lint reads apps, packages and server, so a change there runs it (LLS-45);
# the docs only plan above is its pair, and must skip it
lint_step='node .github/scripts/rule-control.mjs lint'
printf '%s\n' "$plan" | grep -q "^run .*$lint_step" && pass "a server only change runs the rule line lint" || fail "a server only change skipped the rule line lint"
printf '%s\n' "$plan" | grep -q '^skip.*rule-control.test.sh' && pass "a server only change skips the test of the rule control tool" || fail "a server only change ran rule-control.test.sh"
(cd "$W" && git checkout -q -b webchange origin/main && mkdir -p apps/web/src/iso && echo w >apps/web/src/iso/world.ts && git add apps && git commit -q -m w)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q "^run .*$lint_step" && printf '%s\n' "$plan" | grep -q '^skip.*hooks.test.sh' \
  && pass "an apps/web only change runs the rule line lint, and skips the hook tests" || fail "an apps/web only change must run the rule line lint and skip the hook tests"
(cd "$W" && git checkout -q docsonly)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q "^skip.*$lint_step" && pass "a docs only change skips the rule line lint" || fail "a docs only change ran the rule line lint"
(cd "$W" && git checkout -q -b deploychange origin/main && mkdir -p deploy && echo d >>deploy/preview.sh && git add deploy && git commit -q -am d)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q '^run .*deploy/preview.test.sh' && printf '%s\n' "$plan" | grep -q '^run .*deploy/compose.test.sh' \
  && pass "a deploy change runs both preview.test.sh and compose.test.sh" || fail "a deploy change must run preview.test.sh and compose.test.sh"
(cd "$W" && git checkout -q -b boardonly origin/main && echo b >backlog/tasks/t.md && git add backlog && git commit -q -m b)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q '^run .*board-check.mjs' && ! printf '%s\n' "$plan" | grep '^run ' | grep -qE 'cargo|pnpm|hooks.test|compose' \
  && pass "a backlog only diff runs only the board and lint steps" || fail "board plan wrong"
(cd "$W" && git checkout -q -b campusjson origin/main && mkdir -p courses && printf '{}\n' > courses/campus.json && git add courses/campus.json && git commit -q -m campus)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q '^run .*campus-guard.mjs' \
  && pass "a campus.json change runs the campus guard" \
  || fail "a campus.json change did not run the campus guard"
(cd "$W" && git checkout -q -b coursejson origin/main && mkdir -p courses/sample && printf '{}\n' > courses/sample/course.json && git add courses/sample/course.json && git commit -q -m course)
plan=$(cd / && bash "$W/.claude/skills/ci-local/ci-local.sh" --plan 2>&1)
printf '%s\n' "$plan" | grep -q '^skip.*campus-guard.mjs' \
  && pass "a course.json change skips the campus guard" \
  || fail "a course.json change ran the campus guard"
# a step with no group always runs, so a new CI step cannot be skipped by accident;
# the runner says which steps have none, and this test wants none
if ungrouped=$(bash "$runner" --list-ungrouped 2>&1); then
  [ -z "$ungrouped" ] && pass "every step of the runner has a scope group" || fail "steps with no scope group: $ungrouped"
else fail "--list-ungrouped failed: $ungrouped"; fi

# no shared Rust target folder: with one folder for every worktree, cargo
# reused test binaries built in another worktree, whose compiled in paths
# then read that worktree's files (LLS-22, 2026-11-11). Each worktree keeps
# its own target/, and preview.test.sh finds the server binary there.
if grep -qE '^[^#]*CARGO_TARGET_DIR' "$W/.claude/skills/ci-local/ci-local.sh"; then
  fail "ci-local sets CARGO_TARGET_DIR, so worktrees would share test binaries"
else pass "ci-local leaves CARGO_TARGET_DIR alone, one target folder per worktree"; fi

if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
