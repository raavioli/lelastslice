#!/bin/bash
# Run every run step of .github/workflows/ci.yml locally, in CI order, and
# print a pass or fail table. Exit 0 only when every step passed; 1 when a
# step failed; 2 when the services or the pinned tools are not ready.
# Usage: bash .claude/skills/ci-local/ci-local.sh
#        --list | --list-skipped | --list-skipped-reasons | --list-env  (for the test)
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
  "pnpm --filter @lelastslice/web test:e2e"
  "bash .github/scripts/board-check.test.sh"
  "node .github/scripts/board-check.mjs"
  "bash .githooks/hooks.test.sh"
  "bash .githooks/pre-commit.test.sh"
  "bash .claude/hooks/docker-guard.test.sh"
  "bash .github/scripts/guard-tests.test.sh"
  "bash .github/scripts/guard-tests.sh"
  "bash .claude/skills/ci-local/ci-local.test.sh"
  "bash .claude/skills/lls-learning-log/lane.test.sh"
  "bash .claude/skills/lls-learning-log/counts.test.sh"
  "bash deploy/compose.test.sh"
  "git ls-files -z --cached --others --exclude-standard '*.md' | xargs -0 markdownlint-cli2"
)

# step|reason
SKIPPED=(
  "pnpm --filter @lelastslice/web exec playwright install --with-deps chromium|installs system packages as root; the local Chromium is installed once by hand"
  "npm install --global backlog.md@1.50.1 markdownlint-cli2@0.24.0|installed on this machine; the pinned versions are checked before the run"
  "npm install --global markdownlint-cli2@0.24.0|installed on this machine; the pinned version is checked before the run"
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

case "${1:-}" in
  --list) printf '%s\n' "${STEPS[@]}"; exit 0 ;;
  --list-skipped) for s in "${SKIPPED[@]}"; do printf '%s\n' "${s%%|*}"; done; exit 0 ;;
  --list-skipped-reasons) printf '%s\n' "${SKIPPED[@]}"; exit 0 ;;
  --list-env) for e in "${ENV[@]}"; do printf '%s\n' "${e%%=*}"; done; exit 0 ;;
esac

# the repo this runner lives in, whatever directory it was called from
root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel) || exit 2
cd "$root" || exit 2
export PATH="/opt/homebrew/opt/rustup/bin:$PATH"

# The CI env, exported for every step.
for e in "${ENV[@]}"; do export "${e?}"; done

# Checks before any step runs: the git hooks, the pinned tool versions, the
# services, and uncommitted changes. Exits 2 when something is not ready.
preflight() {
  # The git hooks that guard main run only once armed in this clone, from the
  # copies arm.sh keeps in git's default hooks folder. They are armed from the
  # main checkout, so they are compared with its copies: an older branch in a
  # worktree never asks to re-arm. Warn when they are missing, when any
  # core.hooksPath stops them, or when the main checkout's copies are newer.
  armed_dir="$(git rev-parse --path-format=absolute --git-common-dir)/hooks"
  main_checkout=$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd)
  stale=no
  for hook in pre-commit pre-merge-commit pre-push reference-transaction; do
    [ -x "$armed_dir/$hook" ] || stale=yes
    [ -f "$main_checkout/.githooks/$hook" ] && ! cmp -s "$main_checkout/.githooks/$hook" "$armed_dir/$hook" && stale=yes
  done
  # any core.hooksPath, even an empty one, stops git running the armed hooks
  git config --get core.hooksPath >/dev/null && stale=yes
  if [ "$stale" = yes ]; then
    echo "ci-local: the git hooks that guard main are not armed, or are stale; run: bash $main_checkout/.githooks/arm.sh"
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
    echo "Start them: colima start --profile testdb" >&2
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
for step in "${STEPS[@]}"; do
  n=$((n + 1))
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
  echo "ci-local: $failed of ${#STEPS[@]} steps failed; logs in $logs"
  exit 1
fi
rm -rf "$logs"
echo "ci-local: all ${#STEPS[@]} steps passed"
