#!/bin/bash
# untracked-backup: PreToolUse hook for Write, Edit and MultiEdit. Before an edit lands on a file that
# git does not track (untracked, or ignored such as scratch/), copy that file aside and compare the
# copy, so an edit that wipes it can be undone. A file that does not exist yet, a folder, and a file
# git tracks and has no uncommitted change in (git already holds it) pass with no copy; a tracked file with
# staged or unstaged edits is copied like an untracked one, because git holds only its committed text.
# Reads tool_input.file_path and tool_use_id (also sent to the PostToolUse shrink-note hook, which finds the copy by that id). The copy goes to
# <git common dir>/lls-backups/<tool_use_id>/<path below the repo root> when the file lives in the
# project repo (the repo of $CLAUDE_PROJECT_DIR, else of the input cwd; its worktrees share the git
# dir), or to $TMPDIR/lls-backups/<tool_use_id>/<absolute path> for a file outside a repo or in any
# other repo (the global ~/.claude repo, say): another repo's git dir is never written to or pruned.
# On each copy, entries of the project git dir's and the TMPDIR lls-backups folders older than 7 days are removed.
# Refuses (deny, with a reason that says to copy the file by hand and retry) only when it cannot read
# its input, or the copy cannot be made or does not match the file. Anything else is allowed.
# Registered in .claude/settings.json: matcher Write|Edit|MultiEdit, timeout 10.
# Test: bash .claude/hooks/pre-tool-use/write/untracked-backup.test.sh
deny() {
  if command -v jq >/dev/null; then
    jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  else
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"untracked-backup could not run (jq is missing). Copy the file by hand and retry."}}'
  fi
  exit 0
}
umask 077
input=$(cat)
# rule: unknown input is refused, a hook that cannot read its input must not wave the edit through
fp=$(printf '%s' "$input" | jq -er 'if (.tool_input.file_path | type) == "string" and (.tool_input.file_path | length) > 0 then .tool_input.file_path else empty end' 2>/dev/null)
[ -n "$fp" ] || deny "untracked-backup could not read tool_input.file_path from its input, so it cannot tell whether the file needs a copy. Copy the file by hand and retry."
case $fp in
  /*) ;;
  *) cwd=$(printf '%s' "$input" | jq -r 'if (.cwd | type) == "string" then .cwd else empty end' 2>/dev/null); fp="${cwd:-$PWD}/$fp" ;;
esac
[ -f "$fp" ] || exit 0   # a new file, or a folder: nothing to copy
dir=$(dirname "$fp"); base=$(basename "$fp")
# rule: uncommitted edits of a tracked file are copied, git holds only the committed text
if git -C "$dir" ls-files --error-unmatch -- "$base" >/dev/null 2>&1 \
  && git -C "$dir" diff --quiet -- "$base" 2>/dev/null && git -C "$dir" diff --cached --quiet -- "$base" 2>/dev/null; then exit 0; fi   # tracked and unchanged: git holds it
id=$(printf '%s' "$input" | jq -r 'if (.tool_use_id | type) == "string" then .tool_use_id else empty end' 2>/dev/null)
case $id in
  ''|*[!A-Za-z0-9_-]*) deny "untracked-backup found no usable tool_use_id in its input, so it cannot name a copy of $fp. Copy the file by hand and retry." ;;
esac
top=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null)
dest=""
proj=${CLAUDE_PROJECT_DIR:-$(printf '%s' "$input" | jq -r 'if (.cwd | type) == "string" then .cwd else empty end' 2>/dev/null)}
projgit=$(git -C "${proj:-$PWD}" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
if [ -n "$top" ]; then
  gitdir=$(git -C "$dir" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
  # rule: another repo is never written to, copies go into the project repo's git dir only
  if [ -n "$projgit" ] && [ "$gitdir" = "$projgit" ]; then
    real=$(cd "$dir" && pwd -P)
    if [ "$real" = "$top" ]; then rel=$base; else rel="${real#"$top"/}/$base"; fi
    dest="$gitdir/lls-backups/$id/$rel"
  fi
fi
[ -n "$dest" ] || dest="${TMPDIR:-/tmp}/lls-backups/$id$fp"
# rule: old backups are pruned, a copy older than 7 days is removed from the project git dir and TMPDIR on each run, never from another repo
for root in "${projgit:+$projgit/lls-backups}" "${TMPDIR:-/tmp}/lls-backups"; do
  [ -n "$root" ] && [ -d "$root" ] && find "$root" -mindepth 1 -maxdepth 1 -mtime +7 -exec rm -rf {} + 2>/dev/null
done
# rule: untracked files are copied before the edit
mkdir -p "$(dirname "$dest")" 2>/dev/null && cp -p "$fp" "$dest" 2>/dev/null || deny "untracked-backup could not copy $fp to $dest. Copy the file by hand and retry."
# rule: backup verified before the edit, a copy that differs from the file is no backup
cmp -s "$fp" "$dest" || deny "untracked-backup copied $fp to $dest but the copy does not match the file. Copy the file by hand and retry."
exit 0
