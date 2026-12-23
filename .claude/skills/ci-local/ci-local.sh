#!/bin/bash
# Run every run step of .github/workflows/ci.yml locally, in CI order, and
# print a pass or fail table. Exit 0 only when every step passed; 1 when a
# step failed; 2 when the services or the pinned tools are not ready; 3 when
# the lane lock is held by a live holder.
# Usage: bash .claude/skills/ci-local/ci-local.sh
#        --list | --list-skipped | --list-skipped-reasons | --list-env  (for the test)
#        --full   run every step, whatever the change; so does CI_LOCAL_FULL=1
#        --plan   print run or skip for each step and run none
# Scope (LLS-22): only the steps a change can affect run. ci-scope.sh maps the
# changed files, everything since the merge base with origin/main, to groups of
# steps; a skipped step is printed with its reason. A path it does not know,
# or a base it cannot find, runs everything. The merge train full run is the
# backstop. Test: ci-scope.test.sh.
# The preflight also needs the Rust toolchain of rust-toolchain.toml installed.
# A real run takes the lane lock in this worktree's own git dir and releases
# it on exit, including a failed step and Ctrl+C (LLS-90). --list and --plan
# do not take it. lane-lock.sh is the lock.
# Test: bash .claude/skills/ci-local/ci-local.test.sh fails when STEPS
# differ from ci.yml's run steps or their order, when a CI env name is not
# in ENV, or when ci.yml uses a setting this runner cannot mirror. It does
# not compare env values, services or runner images; those still differ.
set -uo pipefail

STEPS=(
  "cargo fmt --check"
  "cargo clippy --all-targets -- -D warnings"
  "cargo test"
  "bash deploy/preview.test.sh"
  "pnpm install --frozen-lockfile"
  "pnpm --filter @lelastslice/web test"
  "pnpm --filter @lelastslice/web typecheck"
  "pnpm --filter @lelastslice/web build"
  "pnpm --filter @lelastslice/course-format test"
  "pnpm --filter @lelastslice/course-format typecheck"
  "pnpm --filter @lelastslice/course-format validate examples/minimal"
  "node packages/course-format/src/cli.ts validate courses"
  "bash .github/scripts/only-check.test.sh"
  "bash .github/scripts/only-check.sh"
  "pnpm --filter @lelastslice/web test:e2e"
  "bash .github/scripts/board-check.test.sh"
  "node .github/scripts/board-check.mjs"
  "bash .github/scripts/board-scope.test.sh"
  "bash .github/scripts/board-scope.sh"
  "bash .github/scripts/campus-guard.test.sh"
  'base=${CAMPUS_GUARD_BASE:-${GITHUB_BASE_REF:+origin/$GITHUB_BASE_REF}}; base=${base:-origin/main}; head=${CAMPUS_GUARD_HEAD:-${GITHUB_SHA:-WORKTREE}}; branch=${CAMPUS_GUARD_BRANCH:-${GITHUB_HEAD_REF:-${GITHUB_REF_NAME:-$(git rev-parse --abbrev-ref HEAD)}}}; node .github/scripts/campus-guard.mjs "$base" "$head" "$branch"'
  "bash .github/scripts/pin-check.test.sh"
  "bash .github/scripts/pin-check.sh"
  "bash .github/scripts/rust-pin-check.test.sh"
  "bash .github/scripts/rust-pin-check.sh"
  "bash .githooks/hooks.test.sh"
  "bash .githooks/pre-commit.test.sh"
  "bash .claude/hooks/pre-tool-use/bash/docker-guard.test.sh"
  "bash .claude/hooks/pre-tool-use/bash/lane-guard.test.sh"
  "bash .claude/hooks/post-tool-use/write/shrink-note.test.sh"
  "bash .claude/hooks/pre-tool-use/write/untracked-backup.test.sh"
  "bash .claude/hooks/pre-tool-use/write/lane-lock.test.sh"
  "bash .claude/hooks/subagent-start/edit-baseline.test.sh"
  "bash .claude/hooks/subagent-stop/library-facts.test.sh"
  "bash .claude/hooks/pre-tool-use/handback/context7-gate.test.sh"
  "bash .github/scripts/guard-tests.test.sh"
  "bash .github/scripts/guard-tests.sh"
  "bash .github/scripts/agent-rules.test.sh"
  "bash .github/scripts/agent-rules.sh"
  "bash .github/scripts/rule-control.test.sh"
  "node .github/scripts/rule-control.mjs lint"
  "bash .claude/skills/ci-local/ci-local.test.sh"
  "bash .claude/skills/ci-local/ci-scope.test.sh"
  "bash .claude/skills/ci-local/ci-hosted.test.sh"
  "bash .claude/skills/lls-ticket/ff-main.test.sh"
  "bash .claude/skills/lls-learning-log/lane.test.sh"
  "bash .claude/skills/lls-learning-log/counts.test.sh"
  "node --test .claude/workflows/test/lane-continue.test.mjs"
  "node --test .claude/workflows/test/lane-record.test.mjs"
  "bash .claude/workflows/test/snapshot.test.sh"
  "bash .claude/bin/sweep.test.sh"
  "bash .claude/bin/lane-lock.test.sh"
  "bash .claude/bin/cursor-models.test.sh"
  "bash .claude/bin/run-agent.test.sh"
  "bash deploy/compose.test.sh"
  "bash deploy/cd-gate.test.sh"
  "bash deploy/cd-workflow.test.sh"
  "bash deploy/tag-free.test.sh"
  "bash deploy/smoke.test.sh"
  "bash deploy/deploy-local.test.sh"
  "bash deploy/demo-link.test.sh"
  "bash deploy/secret-check.test.sh"
  "bash .github/scripts/lint-markdown.test.sh"
  "set -o pipefail; n=\$(git ls-files -z --cached --others --exclude-standard '*.md' | tr -cd '\\0' | wc -c | tr -d ' '); [ \"\$n\" -gt 0 ] || { echo \"lint-markdown: markdownlint-cli2 was given no files\" >&2; exit 1; }; git ls-files -z --cached --others --exclude-standard '*.md' | xargs -0 bash .github/scripts/lint-markdown.sh markdownlint-cli2"
  "uv run --locked --project packages/video pytest packages/video"
)

# step|reason
SKIPPED=(
  "pnpm --filter @lelastslice/web exec playwright install --with-deps chromium|installs system packages as root; the local Chromium is installed once by hand"
  "sudo apt-get update && sudo apt-get install -y --no-install-recommends lsof|macOS has lsof, so the hosted image install is skipped"
  "sudo apt-get update && sudo apt-get install -y --no-install-recommends libgl1 libegl1 libexpat1|system packages as root; the macOS skia-python wheel needs none"
  "npm install --global backlog.md@1.57.4 markdownlint-cli2@0.24.0|installed on this machine; the pinned versions are checked before the run"
  "bash deploy/image-check.test.sh|needs a docker daemon, which this Mac reaches only through a Colima context; the CI images job runs it (LLS-99)"
  "bash deploy/image-check.sh lls-server:ci|checks the server image that only the CI images job builds (LLS-99)"
  "SECRET_CHECK_REQUIRE_DOCKER=1 bash deploy/secret-check.test.sh|needs a docker daemon, which this Mac reaches only through a Colima context; the tooling job runs the same test with its docker half skipped when no daemon answers (LLS-74.1)"
  "bash deploy/secret-check.sh lls-server:ci|scans the server image that only the CI images job builds (LLS-74.1)"
  "bash deploy/secret-check.sh lls-web:ci|scans the web image that only the CI images job builds (LLS-74.1)"
)

# The CI service values, pointed at the local test containers. Always set,
# never inherited, so a shell pointing at another database cannot leak in.
db=postgres://lelastslice:lelastslice@localhost:55432/lelastslice
ENV=(
  "DATABASE_URL=$db"
  "PREVIEW_TEST_DATABASE_URL=$db"
  "MAILPIT_SMTP=localhost:1025"
  "MAILPIT_API=http://localhost:8025"
)

# The scope group of a step: server, web, e2e, board, tooling, rules, campus, video, md, or always
# for a step that must run on every change (the board branch check). A step
# with no group always runs, so a new CI step is never skipped by accident.
step_group() {
  case $1 in
    cargo* | "bash deploy/preview.test.sh") echo server ;;
    *test:e2e*) echo e2e ;;
    pnpm* | "node packages/course-format/"* | "bash .github/scripts/only-check"*) echo web ;;
    *campus-guard.*) echo campus ;;
    "bash .github/scripts/board-scope"*) echo always ;;
    "bash .github/scripts/board-check"* | "node .github/scripts/board-check.mjs") echo board ;;
    "bash .githooks/"* | "bash .claude/"* | "node --test .claude/"* | "bash .github/scripts/guard-tests"* | "bash .github/scripts/agent-rules"* | "bash .github/scripts/rule-control"* | "bash .github/scripts/pin-check"* | "bash .github/scripts/rust-pin-check"* | "bash .github/scripts/lint-markdown.test.sh" | "bash deploy/compose.test.sh" | "bash deploy/cd-gate.test.sh" | "bash deploy/cd-workflow.test.sh" | "bash deploy/tag-free.test.sh" | "bash deploy/smoke.test.sh" | "bash deploy/deploy-local.test.sh" | "bash deploy/demo-link.test.sh" | "bash deploy/secret-check.test.sh") echo tooling ;;
    # the lint reads every rule line under apps, packages and server, so it runs when they change
    "node .github/scripts/rule-control.mjs lint") echo rules ;; # // rule: rule-lint-step-in-rules-group
    "uv run --locked --project packages/video "*) echo video ;;
    *markdownlint-cli2*) echo md ;;
  esac
}

case "${1:-}" in
  --list-ungrouped) for s in "${STEPS[@]}"; do [ -n "$(step_group "$s")" ] || printf '%s\n' "$s"; done; exit 0 ;;
  --list) printf '%s\n' "${STEPS[@]}"; exit 0 ;;
  --list-skipped) for s in "${SKIPPED[@]}"; do printf '%s\n' "${s%%|*}"; done; exit 0 ;;
  --list-skipped-reasons) printf '%s\n' "${SKIPPED[@]}"; exit 0 ;;
  --list-env) for e in "${ENV[@]}"; do printf '%s\n' "${e%%=*}"; done; exit 0 ;;
esac

full=${CI_LOCAL_FULL:-}
plan=no
for arg in "$@"; do
  case $arg in
    --full) full=1 ;;
    --plan) plan=yes ;;
    *) echo "ci-local: unknown option $arg" >&2; exit 2 ;;
  esac
done

# the repo this runner lives in, whatever directory it was called from
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel) || exit 2
cd "$root" || exit 2
# Lane lock (LLS-90): one ci-local or one writer per worktree. The lock is
# this worktree's own git dir (git rev-parse --git-dir), taken by lane-lock.sh.
# The script path is the repo's own copy. dirname of $0 is wrong after the cd
# above when this runner was started by a relative path.
lane_sh="$root/.claude/bin/lane-lock.sh"  # // rule: lane-sh-from-root
export PATH="/opt/homebrew/opt/rustup/bin:$PATH"


# The groups the change touches. Everything when forced, when the scope map is
# missing or fails, or when it prints no answer.
all_groups="server web e2e board tooling rules campus video md"
on=" $all_groups "
scope_note="every step"
if [ -z "$full" ] && [ -f "$(dirname "$0")/ci-scope.sh" ]; then
  if scope=$(bash "$(dirname "$0")/ci-scope.sh" 2>/dev/null) && [ -n "$scope" ]; then
    on=" $(printf '%s\n' "$scope" | sed -n 's/=true$//p' | tr '\n' ' ')"
    scope_note="groups:${on% }"
  fi
elif [ -n "$full" ]; then
  scope_note="every step (forced)"
fi
in_scope() {  # <step> -> 0 when it runs; sets skip_reason when not
  local g
  g=$(step_group "$1")
  if [ -z "$g" ] || [ "$g" = always ]; then return 0; fi
  case $on in *" $g "*) return 0 ;; esac
  skip_reason="the change touches no $g file"
  return 1
}
if [ "$plan" = yes ]; then
  for step in "${STEPS[@]}"; do
    if in_scope "$step"; then printf 'run   %s\n' "$step"; else printf 'skip  %s  (%s)\n' "$step" "$skip_reason"; fi
  done
  exit 0
fi

# Hold the lane lock for the whole run, and release it on every exit: a
# failed step, a service that is not ready, and Ctrl+C. --list and --plan
# have already returned. A live holder is named and the run does not start.
release_lane() {
  bash "$lane_sh" release --pid $$ --worktree "$root" || true
}
trap release_lane EXIT  # // rule: ci-local-releases-lane-lock
trap 'exit 130' INT TERM  # // rule: ci-local-releases-on-interrupt
lane_status=0
bash "$lane_sh" take --kind ci-local --pid $$ --worktree "$root" || lane_status=$?  # // rule: ci-local-takes-lane-lock
[ "$lane_status" -ne 1 ] || exit 3  # // rule: lane-refusal-exits-3
[ "$lane_status" -eq 0 ] || exit 2

# The CI env, exported for every step.
for e in "${ENV[@]}"; do export "${e?}"; done

# Checks before any step runs: the git hooks, the pinned tool versions, the
# services, and uncommitted changes. Exits 2 when something is not ready.
preflight() {
  # The git hooks that guard main run only once armed in this clone, from the
  # copies arm.sh keeps in git's default hooks folder. The markdown lint
  # wrapper lint-markdown.sh is armed beside them, and pre-commit runs that
  # copy. They are armed from the main checkout, so they are compared with
  # its copies: an older branch in a worktree never asks to re-arm. Warn
  # when a hook is missing or not executable, when any core.hooksPath stops
  # them, or when the main checkout's copies are newer. The wrapper is
  # checked only when the main checkout has
  # .github/scripts/lint-markdown.sh, and compared with that copy. A checkout
  # that predates the wrapper is not warned: arm.sh cannot copy a file it
  # does not have, so the advice could not clear the warning.
  armed_dir="$(git rev-parse --path-format=absolute --git-common-dir)/hooks"
  main_checkout=$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd)
  stale=no
  for hook in pre-commit pre-merge-commit pre-push reference-transaction; do
    [ -x "$armed_dir/$hook" ] || stale=yes
    [ -f "$main_checkout/.githooks/$hook" ] && ! cmp -s "$main_checkout/.githooks/$hook" "$armed_dir/$hook" && stale=yes
  done
  if [ -f "$main_checkout/.github/scripts/lint-markdown.sh" ]; then
    [ -x "$armed_dir/lint-markdown.sh" ] || stale=yes # // rule: armed-wrapper-present
  fi
  [ -f "$main_checkout/.github/scripts/lint-markdown.sh" ] && [ -f "$armed_dir/lint-markdown.sh" ] && ! cmp -s "$main_checkout/.github/scripts/lint-markdown.sh" "$armed_dir/lint-markdown.sh" && stale=yes # // rule: armed-wrapper-matches
  # any core.hooksPath, even an empty one, stops git running the armed hooks
  git config --get core.hooksPath >/dev/null && stale=yes
  if [ "$stale" = yes ]; then
    echo "ci-local: the git hooks that guard main are not armed, or are stale; run: bash $main_checkout/.githooks/arm.sh"
  fi

  # The Rust toolchain rust-toolchain.toml pins must be installed, or cargo
  # would try to download it mid run. CI_LOCAL_RUSTUP names the rustup to ask
  # (the test's stand-in); a repo with no such file is not asked.
  if [ -f "$root/rust-toolchain.toml" ]; then
    rust_pin=$(sed -n 's/^[[:space:]]*channel[[:space:]]*=[[:space:]]*"\([^"]*\)".*/\1/p' "$root/rust-toolchain.toml" | head -n1)
    if [ -n "$rust_pin" ]; then
      if ! rust_have=$("${CI_LOCAL_RUSTUP:-rustup}" toolchain list 2>&1); then
        echo "ci-local: rustup toolchain list failed; install rustup (it pins Rust in rust-toolchain.toml): $rust_have" >&2
        exit 2
      fi
      if ! printf '%s\n' "$rust_have" | grep -qE "^${rust_pin//./\\.}(-| |\$)"; then
        echo "ci-local: the Rust toolchain $rust_pin pinned in rust-toolchain.toml is not installed; run: rustup toolchain install $rust_pin --profile minimal -c rustfmt -c clippy" >&2
        exit 2
      fi
    fi
  fi

  # The pinned tool versions in the skipped installs must match this machine.
  installed() {  # <npm package> -> the version this machine runs
    case "$1" in
      backlog.md) backlog --version 2>/dev/null ;;
      markdownlint-cli2) markdownlint-cli2 --help 2>/dev/null | head -1 | sed -E 's/^markdownlint-cli2 v([0-9.]+).*/\1/' ;;
    esac
  }
  for s in "${SKIPPED[@]}"; do
    for pin in $(printf '%s\n' "${s%%|*}" | grep -oE '[a-z][a-z0-9.-]*@[0-9][0-9.]*'); do
      have=$(installed "${pin%@*}")
      if [ "$have" != "${pin#*@}" ]; then
        echo "ci-local: ${pin%@*} is ${have:-not installed} here; CI pins ${pin#*@}." >&2
        exit 2
      fi
    done
  done

  reachable() { nc -z localhost "$1" >/dev/null 2>&1; }
  if ! reachable 55432 || ! reachable 1025; then
    echo "ci-local: the test database (55432) or Mailpit (1025) is not running." >&2
    echo "Start them: colima start --profile testdb --activate=false" >&2
    echo "  then: docker --context colima-testdb start lls-testdb lelastslice-mail-1" >&2
    echo "Once, to create them (both bound to 127.0.0.1 only):" >&2
    echo "  docker --context colima-testdb run -d --name lls-testdb -p 127.0.0.1:55432:5432 -e POSTGRES_USER=lelastslice -e POSTGRES_PASSWORD=lelastslice -e POSTGRES_DB=lelastslice postgres:18" >&2
    echo "  docker --context colima-testdb run -d --name lelastslice-mail-1 -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 docker.io/axllent/mailpit:v1.33.0" >&2
    exit 2
  fi

  # CI checks out only committed files. Every uncommitted change, new or
  # modified, passes here but reaches CI only if it is committed with the work.
  if [ -n "$(git status --porcelain)" ]; then
    echo "ci-local: uncommitted changes, which CI sees only if they are committed:"
    git status --short --untracked-files=all | sed 's/^/  /'
  fi
}
preflight

logs=$(mktemp -d "${TMPDIR:-/tmp}/ci-local.XXXX")
failed=0
rows=()
n=0
skipped_here=0
echo "ci-local: scope, $scope_note"
for step in "${STEPS[@]}"; do
  n=$((n + 1))
  if ! in_scope "$step"; then
    rows+=("skip  -  $step  ($skip_reason)")
    skipped_here=$((skipped_here + 1))
    continue
  fi
  log="$logs/$n.log"
  start=$SECONDS
  bash -c "set -o pipefail; $step" >"$log" 2>&1
  status=$?
  took=$((SECONDS - start))
  if [ "$status" -eq 0 ]; then
    rows+=("pass  ${took}s  $step")
  else
    rows+=("FAIL  ${took}s  $step  (exit $status, log $log)")
    failed=$((failed + 1))
  fi
done

printf '%s\n' "${rows[@]}"
for s in "${SKIPPED[@]}"; do printf 'skip  %s  (%s)\n' "${s%%|*}" "${s#*|}"; done
if [ "$failed" -ne 0 ]; then
  echo "ci-local: $failed of $((${#STEPS[@]} - skipped_here)) steps failed ($skipped_here out of scope); logs in $logs"
  exit 1
fi
rm -rf "$logs"
echo "ci-local: all $((${#STEPS[@]} - skipped_here)) steps passed ($skipped_here out of scope)"
