#!/bin/bash
# Print this session's learning log lane: a worktree of this repo at
# <repo root>/.claude/worktrees/learning-log-<id> on branch
# docs/learning-log-<id>, or reattach it when it exists. It never resets or
# deletes a branch and never prunes other worktrees.
# Usage: bash <repo root>/.claude/skills/lls-learning-log/lane.sh [session id first 8]
#   The id is the argument, or else the first 8 characters of
#   $CLAUDE_CODE_SESSION_ID. Call it by its absolute path, with the repo root
#   from `git rev-parse --path-format=absolute --git-common-dir`, so it works
#   from any worktree or subfolder.
# New branch: from the branch on origin when origin has it (so earlier shards
#   come back), else from a freshly fetched origin/main.
# Last line on success: "lane: <absolute path>". Errors go to stderr, each
#   starting "lane.sh:", and exit 1 for: an id that is not 8 hex characters, a
#   lane that would be the main checkout, a lane path holding another repo, a
#   branch already checked out in another worktree, and a repo root or working
#   directory under .claude/isogridz-wiki (the old clone, removed by founder
#   ruling).
# Test: bash .claude/skills/lls-learning-log/lane.test.sh
set -uo pipefail

fail() { echo "lane.sh: $*" >&2; exit 1; }

if [ -n "${1-}" ]; then S="$1"; else S="${CLAUDE_CODE_SESSION_ID-}"; S="${S:0:8}"; fi
[[ "$S" =~ ^[0-9a-fA-F]{8}$ ]] || fail "the session id must be 8 hex characters (the first 8 of the session id), got '$S'"

C="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" || fail "not inside a git repo; no lane made"
[ "$(basename "$C")" = .git ] || fail "the git common dir '$C' is not a .git folder; cannot find the main checkout"
R="$(cd "$(dirname "$C")" && pwd -P)"
HERE="$(pwd -P)"

under_wiki() {  # <path> -> 0 when it is the old isogridz-wiki clone or inside it
  case "$1" in */.claude/isogridz-wiki|*/.claude/isogridz-wiki/*) return 0 ;; esac
  return 1
}
# The lane sits under the repo root, so a root under the clone covers the lane.
under_wiki "$R" && fail "the repo root $R is under .claude/isogridz-wiki, the old clone removed by founder ruling; no lane made"
under_wiki "$HERE" && fail "the working directory $HERE is under .claude/isogridz-wiki, the old clone removed by founder ruling; no lane made"

B="docs/learning-log-$S"
L="$R/.claude/worktrees/learning-log-$S"

[ "$(git -C "$R" branch --show-current 2>/dev/null)" != "$B" ] ||
  fail "$B is checked out in the main checkout $R; the lane would be the main checkout. Switch it away first; no lane made"

if [ -e "$L/.git" ]; then      # the lane path is itself a checkout (a symlink to one counts)
  [ "$(git -C "$L" rev-parse --path-format=absolute --git-dir 2>/dev/null)" != "$C" ] ||
    fail "$L is the main checkout; no lane made"
  LC="$(git -C "$L" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)"
  [ -n "$LC" ] && [ "$(cd "$LC" 2>/dev/null && pwd -P)" = "$(cd "$C" && pwd -P)" ] ||
    fail "$L belongs to another repo (common dir '$LC', not '$C'); no lane made"
elif [ -e "$L" ]; then          # not a checkout: git would search upward from here, so do not ask it
  [ -d "$L" ] && [ -z "$(ls -A "$L" 2>/dev/null)" ] ||
    fail "$L exists and is not a worktree; remove or move it. Nothing touched"
fi                              # an empty folder is left for git worktree add, which accepts it

if [ "$(git -C "$L" branch --show-current 2>/dev/null)" != "$B" ]; then
  ok=; for _ in 1 2 3; do git -C "$R" fetch -q origin && ok=1 && break; sleep 1; done
  [ -n "$ok" ] || fail "fetch failed three times; no lane made"
  # Branch $B must not be checked out in any OTHER worktree; add -f would allow it.
  # The lane's own stale registration (folder gone or recreated empty) is repaired with add -f, and only when
  # its entry names $B and no other worktree has $B.
  wt="$(git -C "$R" worktree list --porcelain)"
  elsewhere="$(printf '%s\n' "$wt" | awk -v L="$L" -v B="refs/heads/$B" '
    /^worktree / { path = substr($0, 10) }
    /^branch / { if (substr($0, 8) == B && path != L) { print path; exit } }')"
  [ -z "$elsewhere" ] || fail "$B is already checked out at $elsewhere; no lane made"
  force=()
  if printf '%s\n' "$wt" | awk -v L="$L" -v B="refs/heads/$B" '
      /^worktree / { path = substr($0, 10) }
      /^branch / { if (substr($0, 8) == B && path == L) found = 1 }
      END { exit found ? 0 : 1 }'; then force=(-f); fi
  for _ in 1 2 3; do          # concurrent sessions can contend for the config lock
    { if git -C "$R" show-ref -q --verify "refs/heads/$B"; then
        git -C "$R" worktree add -q ${force[@]+"${force[@]}"} "$L" "$B"                          # attach, never reset
      elif git -C "$R" show-ref -q --verify "refs/remotes/origin/$B"; then
        git -C "$R" worktree add -q ${force[@]+"${force[@]}"} --no-track "$L" -b "$B" "origin/$B" # earlier shards come back
      else git -C "$R" worktree add -q ${force[@]+"${force[@]}"} --no-track "$L" -b "$B" origin/main; fi; } && break
    sleep 1
  done
  [ "$(git -C "$L" branch --show-current 2>/dev/null)" = "$B" ] || fail "worktree add failed for $L"
fi
echo "lane: $L"
