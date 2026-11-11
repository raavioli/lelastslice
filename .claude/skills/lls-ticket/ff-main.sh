#!/bin/bash
# Fast forward the main checkout to origin/main after a merge (LLS-33).
# Usage: bash .claude/skills/lls-ticket/ff-main.sh   (from any worktree of the clone)
#
# The main checkout is the clone's primary worktree, the first entry of
# `git worktree list`. Sessions load CLAUDE.md and the project skills from
# it, so it must not lag. Refuses, changing nothing and exiting 1, when it is
# not on main or holds any uncommitted or untracked file. Exit 2 when the
# fetch or the fast forward cannot be done. Test: bash .claude/skills/lls-ticket/ff-main.test.sh
set -uo pipefail

main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
if [ -z "$main" ] || [ ! -d "$main" ]; then
  echo "ff-main: cannot find the main checkout" >&2
  exit 2
fi

branch=$(git -C "$main" branch --show-current)
if [ "$branch" != main ]; then
  echo "ff-main: refused, the main checkout $main is on '${branch:-a detached HEAD}', not main" >&2
  exit 1
fi

dirty=$(git -C "$main" status --porcelain)
if [ -n "$dirty" ]; then
  echo "ff-main: refused, the main checkout $main has uncommitted changes:" >&2
  printf '%s\n' "$dirty" | sed 's/^/  /' >&2
  exit 1
fi

git -C "$main" fetch origin || { echo "ff-main: git fetch origin failed" >&2; exit 2; }
git -C "$main" merge --ff-only origin/main || { echo "ff-main: the fast forward failed" >&2; exit 2; }
echo "ff-main: $main is at $(git -C "$main" rev-parse --short HEAD), origin/main"
