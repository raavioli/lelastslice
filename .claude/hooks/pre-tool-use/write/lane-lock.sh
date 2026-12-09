#!/bin/bash
# lane-lock: a Claude Code PreToolUse hook for Write, Edit and MultiEdit. It
# refuses an edit of a file inside a worktree whose lane lock is held by
# ci-local, and names the holder (kind, pid, start time, worktree). No lock,
# a dead pid, and a lock held by a writer are allowed: the writer is the
# editor. A lock in another worktree is not this file's lock. The holder is
# read with lane-lock.sh show, so a dead pid is judged in one place.
# A path that is not inside a git worktree is allowed (lane-lock.sh exits 4).
# A path that git check-ignore reports as ignored is allowed, so a scratch
# note can be written while ci-local holds the lane. A tracked path is not
# ignored, and is still refused.
# Any other failure of lane-lock.sh is refused and named. Reads
# tool_input.file_path. Unknown input is refused.
# Registered in .claude/settings.json: matcher Write|Edit|MultiEdit, timeout 10.
# Test: bash .claude/hooks/pre-tool-use/write/lane-lock.test.sh
deny() {  # <reason>
  if command -v jq >/dev/null; then
    jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  else
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"lane-lock could not run (jq is missing). Copy the file by hand and retry."}}'
  fi
  exit 0
}
lock_sh="$(CDPATH= cd -- "$(dirname "$0")/../../../bin" && pwd)/lane-lock.sh"
input=$(cat)
# rule: unknown input is refused, a hook that cannot read its input must not wave the edit through
fp=$(printf '%s' "$input" | jq -er 'if (.tool_input.file_path | type) == "string" and (.tool_input.file_path | length) > 0 then .tool_input.file_path else empty end' 2>/dev/null)  # // rule: hook-reads-file-path
[ -n "$fp" ] || deny "lane-lock could not read tool_input.file_path from its input, so it cannot tell whether ci-local holds the lane lock. Copy the file by hand and retry."
case $fp in
  /*) ;;
  *) cwd=$(printf '%s' "$input" | jq -r 'if (.cwd | type) == "string" then .cwd else empty end' 2>/dev/null); fp="${cwd:-$PWD}/$fp" ;;
esac
dir=$(dirname "$fp")
while [ ! -d "$dir" ] && [ "$dir" != / ]; do dir=$(dirname "$dir"); done  # // rule: hook-walks-to-existing-dir
# Ignored paths stay writable during a ci-local run. check-ignore exits 0
# when the path is ignored, and 1 when it is not.
if git -C "$dir" check-ignore -q -- "$fp" 2>/dev/null; then
  exit 0  # // rule: hook-allows-gitignored
fi
status=0
err=$(mktemp "${TMPDIR:-/tmp}/lane-lock-hook.XXXXXX")
show=$(bash "$lock_sh" show --worktree "$dir" 2>"$err") || status=$?
if [ "$status" -ne 0 ]; then
  msg=$(tr '\n' ' ' <"$err" 2>/dev/null | sed 's/  */ /g;s/^ //;s/ $//')
  rm -f "$err"
  [ "$status" -eq 4 ] && exit 0  # // rule: hook-allows-not-a-worktree
  deny "lane-lock failed (exit $status): ${msg:-unknown error}"  # // rule: hook-refuses-lane-lock-error
fi
rm -f "$err"
[ -n "$show" ] || exit 0
kind=$(printf '%s\n' "$show" | sed -n '1p')
[ "$kind" = ci-local ] || exit 0  # // rule: hook-refuses-ci-local-only
pid=$(printf '%s\n' "$show" | sed -n '2p')
started=$(printf '%s\n' "$show" | sed -n '3p')
wt=$(printf '%s\n' "$show" | sed -n '4p')
deny "refused: the lane lock is held by $kind, pid $pid, since $started, worktree $wt"
