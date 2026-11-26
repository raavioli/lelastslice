#!/bin/bash
# Test for .claude/hooks/post-tool-use/write/shrink-note.sh. Feeds the hook the JSON Claude Code sends
# a PostToolUse hook for Write, Edit and MultiEdit. This hook blocks nothing, so here "refused" means
# the note was emitted (additionalContext, naming the copy) and "allowed" means it stayed silent.
# Run: bash .claude/hooks/post-tool-use/write/shrink-note.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/shrink-note.sh"
PRE="$HERE/../../pre-tool-use/write/untracked-backup.sh"
ROOT="$(cd "$HERE/../../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
unset GIT_DIR GIT_INDEX_FILE GIT_WORK_TREE
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/shrink-note-test.XXXX"); TMP=$(cd "$TMP" && pwd)
trap 'rm -rf "$TMP"' EXIT
export TMPDIR="$TMP/tmpdir"; mkdir -p "$TMPDIR"
REPO="$TMP/repo"; mkdir -p "$REPO/scratch" "$REPO/src"
git -C "$REPO" init -q
GITDIR=$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)
export CLAUDE_PROJECT_DIR="$REPO"   # the project repo, as in a session
OUTSIDE="$TMP/outside"; mkdir -p "$OUTSIDE"
lines() { local i; for ((i = 1; i <= $1; i++)); do echo "line $i of the file"; done; }

# call <file_path> <tool_use_id>: the stdin Claude Code sends after an Edit of that path
call() { jq -n --arg p "$1" --arg id "$2" '{tool_name:"Edit",tool_use_id:$id,tool_input:{file_path:$p,old_string:"a",new_string:"b"},tool_response:{}}'; }
# backup <id> <path below the repo root> <lines>: the copy the PreToolUse hook would have left
backup() { mkdir -p "$(dirname "$GITDIR/lls-backups/$1/$2")"; lines "$3" > "$GITDIR/lls-backups/$1/$2"; }

# expect <refused|allowed> <label> <raw stdin>: refused is a note naming a copy, allowed is silence
expect() {
  local want=$1 label=$2 stdin=$3 out got status=0
  out=$(printf '%s' "$stdin" | PATH="${ONLYPATH:-$PATH}" bash "$HOOK" 2>/dev/null) || status=$?
  if [ -n "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.additionalContext // empty' 2>/dev/null)" ]; then got=refused; else got=allowed; fi
  if [ "$got" = "$want" ] && [ "$status" -eq 0 ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want with exit 0, got $got with exit $status:  $label"; fails=$((fails + 1)); fi
}
# note <stdin>: the additionalContext the hook emits
note() { printf '%s' "$1" | bash "$HOOK" 2>/dev/null | jq -r '.hookSpecificOutput.additionalContext // empty' 2>/dev/null; }
# check <label> <command...>: the command must succeed
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok    $label"; else echo "FAIL  $label"; fails=$((fails + 1)); fi; }
contains() { case $1 in *"$2"*) return 0 ;; *) return 1 ;; esac; }

# unknown shape: input the hook cannot read gets a note, never silence
expect refused 'unknown shape: stdin that is not JSON' 'not json'
expect refused 'unknown shape: empty stdin' ''
expect refused 'unknown shape: file_path is a number' "$(jq -n '{tool_name:"Edit",tool_use_id:"u1",tool_input:{file_path:7}}')"
expect refused 'unknown shape: no tool_use_id' "$(jq -n --arg p "$REPO/src/a.ts" '{tool_name:"Edit",tool_input:{file_path:$p}}')"
expect refused 'unknown shape: a tool_use_id that climbs out of the backup folder' "$(call "$REPO/src/a.ts" '../evil')"

# a machine with no jq: the hook still speaks, with a fixed note (PATH holds only the tools it needs)
NOJQ="$TMP/nojq"; mkdir -p "$NOJQ"
for t in bash cat dirname basename git wc tr; do ln -s "$(command -v $t)" "$NOJQ/$t"; done
ONLYPATH=$NOJQ expect refused 'unknown shape: jq is not installed' "$(call "$REPO/src/a.ts" toolu_n)"

# a file that shrank below half of its copy, or is gone, gets a note naming the copy
backup toolu_a scratch/notes.md 40; lines 7 > "$REPO/scratch/notes.md"
expect refused 'a 40 line copy and a 7 line file give a note' "$(call "$REPO/scratch/notes.md" toolu_a)"
check 'the note names the copy path' contains "$(note "$(call "$REPO/scratch/notes.md" toolu_a)")" "$GITDIR/lls-backups/toolu_a/scratch/notes.md"
backup toolu_b src/gone.ts 40; rm -f "$REPO/src/gone.ts"
expect refused 'a deleted file gives a note' "$(call "$REPO/src/gone.ts" toolu_b)"
check 'the deleted file note says the file is gone and names the copy' contains "$(note "$(call "$REPO/src/gone.ts" toolu_b)")" "is gone after this edit. A copy of what it held before is at $GITDIR/lls-backups/toolu_b/src/gone.ts"
mkdir -p "$TMPDIR/lls-backups/toolu_c$OUTSIDE"; lines 40 > "$TMPDIR/lls-backups/toolu_c$OUTSIDE/memo.txt"; lines 3 > "$OUTSIDE/memo.txt"
expect refused 'a shrunk file outside any repo gives a note' "$(call "$OUTSIDE/memo.txt" toolu_c)"
check 'the outside note names the TMPDIR copy' contains "$(note "$(call "$OUTSIDE/memo.txt" toolu_c)")" "$TMPDIR/lls-backups/toolu_c$OUTSIDE/memo.txt"

# silence when nothing shrank, or there is no copy for that id
backup toolu_d src/mild.ts 40; lines 30 > "$REPO/src/mild.ts"
expect allowed 'a 40 to 30 line edit is silent' "$(call "$REPO/src/mild.ts" toolu_d)"
mkdir -p "$GITDIR/lls-backups/toolu_e/src"; head -c 100 /dev/zero | tr '\0' a > "$GITDIR/lls-backups/toolu_e/src/exact.ts"; head -c 50 /dev/zero | tr '\0' a > "$REPO/src/exact.ts"
expect allowed 'a 100 byte copy and a 50 byte file, exactly half, is silent' "$(call "$REPO/src/exact.ts" toolu_e)"
head -c 49 /dev/zero | tr '\0' a > "$REPO/src/exact.ts"
expect refused 'a 100 byte copy and a 49 byte file, one byte under half, gives a note' "$(call "$REPO/src/exact.ts" toolu_e)"
backup toolu_f src/grew.ts 10; lines 60 > "$REPO/src/grew.ts"
expect allowed 'a file that grew is silent' "$(call "$REPO/src/grew.ts" toolu_f)"
lines 3 > "$REPO/src/nocopy.ts"
expect allowed 'a small file with no copy for its id is silent' "$(call "$REPO/src/nocopy.ts" toolu_zz)"
expect allowed 'a tracked or new file with no copy is silent' "$(call "$REPO/src/never-existed.ts" toolu_yy)"
backup toolu_g src/empty.ts 0; : > "$REPO/src/empty.ts"
expect allowed 'an empty copy and an empty file is silent' "$(call "$REPO/src/empty.ts" toolu_g)"

# the two hooks agree on where a copy lives: pre copies, an edit wipes the file, post names the copy
lines 40 > "$REPO/scratch/pair.md"
printf '%s' "$(call "$REPO/scratch/pair.md" toolu_h)" | bash "$PRE" >/dev/null 2>&1
lines 2 > "$REPO/scratch/pair.md"
expect refused 'a file copied by untracked-backup and then cut down gives a note' "$(call "$REPO/scratch/pair.md" toolu_h)"
check 'the pair note names the copy untracked-backup made' contains "$(note "$(call "$REPO/scratch/pair.md" toolu_h)")" "$GITDIR/lls-backups/toolu_h/scratch/pair.md"
# a file in another repo: pre copies it under TMPDIR, post finds that copy and names it
OTHER="$TMP/other"; mkdir -p "$OTHER"; git -C "$OTHER" init -q
lines 40 > "$OTHER/mem.md"
printf '%s' "$(call "$OTHER/mem.md" toolu_x)" | bash "$PRE" >/dev/null 2>&1
lines 2 > "$OTHER/mem.md"
expect refused 'a file of another repo, copied and then cut down, gives a note' "$(call "$OTHER/mem.md" toolu_x)"
check 'the note names the TMPDIR copy' contains "$(note "$(call "$OTHER/mem.md" toolu_x)")" "$TMPDIR/lls-backups/toolu_x$OTHER/mem.md"

# the output shape Claude Code reads, and the settings that register the hook
out=$(call "$REPO/scratch/notes.md" toolu_a | bash "$HOOK" 2>/dev/null)
[ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.hookEventName')" = PostToolUse ] \
  && echo "ok    a note names PostToolUse" || { echo "FAIL  a note lacks hookEventName PostToolUse"; fails=$((fails + 1)); }
reg=$(jq -r '.hooks.PostToolUse[]? | select(.matcher == "Write|Edit|MultiEdit") | .hooks[] | select(.command == "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/post-tool-use/write/shrink-note.sh\"" and .timeout == 10) | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook, under post-tool-use/write, for Write|Edit|MultiEdit with timeout 10" || { echo "FAIL  settings.json does not register shrink-note.sh as a Write|Edit|MultiEdit PostToolUse hook with timeout 10"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
