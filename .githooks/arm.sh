#!/bin/bash
# Arm the git hooks that guard main, once per clone, and again whenever they
# change (ci-local warns when the armed copies are stale). They are copied
# into git's default hooks folder in the clone's shared git folder, and a
# local core.hooksPath is removed, so removing a worktree or moving the clone
# cannot disarm them. The markdown lint wrapper
# .github/scripts/lint-markdown.sh is copied beside those hooks. # // rule: arm-header-names-wrapper
# This script fails when that wrapper is missing.
# A hook of the same name that is not ours is kept as
# <name>.pre-lls; a second one is refused, never overwritten. arm.sh fails
# if any core.hooksPath, even an empty one, would stop the hooks running in
# any worktree of the clone.
# Usage: bash .githooks/arm.sh [repo]   (default: the repo this script is in)
# Test: bash .githooks/hooks.test.sh
set -eu
hooks="$(cd "$(dirname "$0")" && pwd)"
# The Markdown gate calls this wrapper, the armed copy beside the hooks.
wrapper="$hooks/../.github/scripts/lint-markdown.sh"
if [ ! -f "$wrapper" ]; then # // rule: arm-fails-without-wrapper
  echo "arm.sh: the markdown lint wrapper is missing: $wrapper" >&2
  exit 1
fi
repo="${1:-$hooks/..}"
common=$(git -C "$repo" rev-parse --path-format=absolute --git-common-dir)
mkdir -p "$common/hooks"
for hook in pre-commit pre-merge-commit pre-push reference-transaction; do
  target="$common/hooks/$hook"
  if [ -f "$target" ] && ! grep -q 'Armed by .githooks/arm.sh' "$target"; then
    if [ -e "$target.pre-lls" ]; then
      echo "arm.sh: $target is not ours and $hook.pre-lls is taken; move one aside, then arm again." >&2
      exit 1
    fi
    mv "$target" "$target.pre-lls"
    echo "arm.sh: kept the existing $hook as $hook.pre-lls; it no longer runs." >&2
  fi
  cp "$hooks/$hook" "$target"
  chmod +x "$target"
done
cp "$wrapper" "$common/hooks/lint-markdown.sh"
chmod +x "$common/hooks/lint-markdown.sh"
git -C "$repo" config --local --unset core.hooksPath || true
git -C "$repo" config --worktree --unset core.hooksPath 2>/dev/null || true
# every worktree of the clone must run the hooks: none may set core.hooksPath
disarmed=0
while IFS= read -r line; do
  [ "${line#worktree }" != "$line" ] || continue
  wt=${line#worktree }
  if git -C "$wt" config --get core.hooksPath >/dev/null 2>&1; then
    echo "arm.sh: core.hooksPath is set ('$(git -C "$wt" config --get core.hooksPath)') for $wt, so the hooks will not run there." >&2
    disarmed=1
  fi
done < <(git -C "$repo" worktree list --porcelain)
[ "$disarmed" -eq 0 ] || exit 1
echo "armed: $common/hooks/pre-commit, pre-merge-commit, pre-push, reference-transaction and lint-markdown.sh" # // rule: armed-line-names-wrapper
