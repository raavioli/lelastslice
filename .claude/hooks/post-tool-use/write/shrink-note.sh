#!/bin/bash
# shrink-note: PostToolUse hook for Write, Edit and MultiEdit, the partner of the PreToolUse hook
# .claude/hooks/pre-tool-use/write/untracked-backup.sh. That hook leaves a copy of an untracked file
# under lls-backups/<tool_use_id>/ (in the project repo's git common dir, or in $TMPDIR for a file outside the project repo); this one
# finds the copy by the same tool_use_id and, when the file is now gone or under half the copy's
# bytes, adds a note to Claude's context (hookSpecificOutput.additionalContext) naming the copy. It
# blocks nothing and always exits 0: PostToolUse cannot block, the tool already ran. A file with no
# copy for its id (tracked, new, or edited with the hook off) is silent. Input it cannot read also
# gets a note, never silence.
# Registered in .claude/settings.json: matcher Write|Edit|MultiEdit, timeout 10.
# Test: bash .claude/hooks/post-tool-use/write/shrink-note.test.sh
note() {
  if command -v jq >/dev/null; then
    jq -n --arg m "$1" '{hookSpecificOutput:{hookEventName:"PostToolUse",additionalContext:$m}}'
  else
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"shrink-note could not run (jq is missing), so a shrunk file would go unnoticed. Check the file you just edited."}}'
  fi
  exit 0
}
input=$(cat)
# rule: unknown input is never silent, a note hook that cannot read its input says so
fp=$(printf '%s' "$input" | jq -er 'if (.tool_input.file_path | type) == "string" and (.tool_input.file_path | length) > 0 then .tool_input.file_path else empty end' 2>/dev/null)
id=$(printf '%s' "$input" | jq -r 'if (.tool_use_id | type) == "string" then .tool_use_id else empty end' 2>/dev/null)
case $id in ''|*[!A-Za-z0-9_-]*) id="" ;; esac
if [ -z "$fp" ] || [ -z "$id" ]; then
  note "shrink-note could not read tool_input.file_path and a usable tool_use_id from its input, so it cannot tell whether the file you just edited shrank. Check that file."
fi
case $fp in
  /*) ;;
  *) cwd=$(printf '%s' "$input" | jq -r 'if (.cwd | type) == "string" then .cwd else empty end' 2>/dev/null); fp="${cwd:-$PWD}/$fp" ;;
esac
dir=$(dirname "$fp"); base=$(basename "$fp")
anc=$dir; while [ ! -d "$anc" ] && [ "$anc" != / ]; do anc=$(dirname "$anc"); done   # the folder may be gone too
top=$(git -C "$anc" rev-parse --show-toplevel 2>/dev/null)
if [ -n "$top" ]; then
  gitdir=$(git -C "$anc" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
  real="$(cd "$anc" && pwd -P)${dir#"$anc"}"
  if [ "$real" = "$top" ]; then rel=$base; else rel="${real#"$top"/}/$base"; fi
  backup="$gitdir/lls-backups/$id/$rel"
  [ -f "$backup" ] || backup="${TMPDIR:-/tmp}/lls-backups/$id$fp"   # a file in another repo is copied under TMPDIR
else
  backup="${TMPDIR:-/tmp}/lls-backups/$id$fp"
fi
[ -f "$backup" ] || exit 0   # no copy for this id: nothing was backed up, nothing to compare
old=$(wc -c < "$backup" | tr -d ' ')
if [ ! -f "$fp" ]; then
  note "The file $fp is gone after this edit. A copy of what it held before is at $backup. Restore it from there if the deletion was not intended."
fi
new=$(wc -c < "$fp" | tr -d ' ')
# rule: shrink under half is noted
if [ $((new * 2)) -lt "$old" ]; then
  note "The file $fp is now $new bytes, down from $old, less than half. A copy of what it held before this edit is at $backup. Restore it from there if the shrink was not intended."
fi
exit 0
