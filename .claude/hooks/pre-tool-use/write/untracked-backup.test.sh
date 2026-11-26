#!/bin/bash
# Test for .claude/hooks/pre-tool-use/write/untracked-backup.sh. Feeds the hook the JSON Claude Code
# sends a PreToolUse hook for Write, Edit and MultiEdit, and asserts on the decision: "refused" is a
# deny decision (or exit 2), "allowed" is no deny. Each case runs in a temp repo and also checks the
# copy the hook leaves, or does not leave.
# Run: bash .claude/hooks/pre-tool-use/write/untracked-backup.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/untracked-backup.sh"
ROOT="$(cd "$HERE/../../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
unset GIT_DIR GIT_INDEX_FILE GIT_WORK_TREE
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/untracked-backup-test.XXXX"); TMP=$(cd "$TMP" && pwd)
trap 'chmod -R u+w "$TMP" 2>/dev/null; rm -rf "$TMP"' EXIT
export TMPDIR="$TMP/tmpdir"; mkdir -p "$TMPDIR"
REPO="$TMP/repo"; mkdir -p "$REPO/scratch" "$REPO/src"
git -C "$REPO" init -q
printf 'scratch/\n' > "$REPO/.gitignore"
GITDIR=$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)
export CLAUDE_PROJECT_DIR="$REPO"   # the project repo: only its own git dir takes copies
OUTSIDE="$TMP/outside"; mkdir -p "$OUTSIDE"
lines() { local i; for ((i = 1; i <= $1; i++)); do echo "line $i of the file"; done; }

# call <file_path> <tool_use_id>: the stdin Claude Code sends for a Write to that path
call() { jq -n --arg p "$1" --arg id "$2" '{tool_name:"Write",tool_use_id:$id,tool_input:{file_path:$p,content:"x"}}'; }

# expect <refused|allowed> <label> <raw stdin> [extra PATH dir]
expect() {
  local want=$1 label=$2 stdin=$3 shim=$4 out got status=0
  out=$(printf '%s' "$stdin" | PATH="${ONLYPATH:-${shim:+$shim:}$PATH}" bash "$HOOK" 2>/dev/null) || status=$?
  if [ "$status" -eq 2 ] || [ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null)" = deny ]; then got=refused; else got=allowed; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
}
# check <label> <command...>: the command must succeed
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok    $label"; else echo "FAIL  $label"; fails=$((fails + 1)); fi; }
absent() { [ ! -e "$1" ]; }

# unknown shape: input the hook cannot read is refused, never let through
expect refused 'unknown shape: stdin that is not JSON' 'not json'
expect refused 'unknown shape: empty stdin' ''
expect refused 'unknown shape: file_path is a number' "$(jq -n '{tool_name:"Write",tool_use_id:"u1",tool_input:{file_path:7}}')"
expect refused 'unknown shape: tool_input is a string' "$(jq -n '{tool_name:"Write",tool_use_id:"u1",tool_input:"x"}')"
expect refused 'unknown shape: no file_path' "$(jq -n '{tool_name:"Write",tool_use_id:"u1",tool_input:{}}')"
printf 'keep me\n' > "$REPO/scratch/noid.txt"
expect refused 'unknown shape: an untracked file and no tool_use_id' "$(jq -n --arg p "$REPO/scratch/noid.txt" '{tool_name:"Write",tool_input:{file_path:$p}}')"
expect refused 'unknown shape: a tool_use_id that climbs out of the backup folder' "$(call "$REPO/scratch/noid.txt" '../evil')"

# permit: the file is untracked, so it is copied byte for byte first
lines 40 > "$REPO/scratch/notes.md"
expect allowed 'an ignored file under scratch/ is allowed' "$(call "$REPO/scratch/notes.md" toolu_a)"
check 'an ignored file under scratch/ is copied to the git common dir, byte identical' cmp -s "$REPO/scratch/notes.md" "$GITDIR/lls-backups/toolu_a/scratch/notes.md"
lines 40 > "$REPO/src/draft.ts"
expect allowed 'an untracked 40 line file is allowed' "$(call "$REPO/src/draft.ts" toolu_b)"
check 'an untracked 40 line file is copied byte identical below its repo path' cmp -s "$REPO/src/draft.ts" "$GITDIR/lls-backups/toolu_b/src/draft.ts"
# a path through a symlinked folder lands on the same copy
ln -s "$REPO/src" "$TMP/link"
expect allowed 'an untracked file reached through a symlinked folder is allowed' "$(call "$TMP/link/draft.ts" toolu_c)"
check 'a file reached through a symlinked folder is copied below its real repo path' cmp -s "$REPO/src/draft.ts" "$GITDIR/lls-backups/toolu_c/src/draft.ts"
# relative path, resolved against the cwd the hook input names
expect allowed 'a relative file_path is read against the input cwd' "$(jq -n --arg d "$REPO" '{tool_name:"Edit",tool_use_id:"toolu_d",cwd:$d,tool_input:{file_path:"src/draft.ts"}}')"
check 'a relative file_path is copied below its repo path' cmp -s "$REPO/src/draft.ts" "$GITDIR/lls-backups/toolu_d/src/draft.ts"

# permit: nothing to back up
lines 40 > "$REPO/src/tracked.ts"; git -C "$REPO" add src/tracked.ts
git -C "$REPO" -c user.email=t@e -c user.name=t commit -q -m tracked
expect allowed 'a committed, unchanged tracked file is allowed' "$(call "$REPO/src/tracked.ts" toolu_e)"
check 'a committed, unchanged tracked file gets no copy, git holds it' absent "$GITDIR/lls-backups/toolu_e"
# a tracked file with uncommitted edits: git holds only the committed text, so the working copy is saved
lines 60 > "$REPO/src/tracked.ts"
expect allowed 'a tracked file with unstaged edits is allowed' "$(call "$REPO/src/tracked.ts" toolu_t1)"
check 'a tracked file with unstaged edits is copied, byte identical' cmp -s "$REPO/src/tracked.ts" "$GITDIR/lls-backups/toolu_t1/src/tracked.ts" # rule: uncommitted edits of a tracked file are copied
git -C "$REPO" add src/tracked.ts; lines 70 > "$REPO/src/tracked.ts"; git -C "$REPO" add src/tracked.ts
expect allowed 'a tracked file with only staged edits is allowed' "$(call "$REPO/src/tracked.ts" toolu_t2)"
check 'a tracked file with only staged edits is copied' cmp -s "$REPO/src/tracked.ts" "$GITDIR/lls-backups/toolu_t2/src/tracked.ts"
git -C "$REPO" -c user.email=t@e -c user.name=t commit -q -m tracked2
expect allowed 'a new file is allowed' "$(call "$REPO/src/brand-new.ts" toolu_f)"
check 'a new file gets no copy' absent "$GITDIR/lls-backups/toolu_f"
expect allowed 'a folder path is allowed' "$(call "$REPO/src" toolu_g)"
check 'a folder path gets no copy' absent "$GITDIR/lls-backups/toolu_g"

# permit: outside any repo the copy goes under TMPDIR, below the absolute path
lines 40 > "$OUTSIDE/memo.txt"
expect allowed 'a file outside any repo is allowed' "$(call "$OUTSIDE/memo.txt" toolu_h)"
check 'a file outside any repo is copied under TMPDIR below its absolute path' cmp -s "$OUTSIDE/memo.txt" "$TMPDIR/lls-backups/toolu_h$OUTSIDE/memo.txt"

# a file in ANOTHER repo (the global ~/.claude repo, say) is copied under TMPDIR, never into that repo's git dir
OTHER="$TMP/other"; mkdir -p "$OTHER/memory"; git -C "$OTHER" init -q
printf '/*\n' > "$OTHER/.gitignore"
OTHERGIT=$(git -C "$OTHER" rev-parse --path-format=absolute --git-common-dir)
lines 40 > "$OTHER/memory/MEMORY.md"
expect allowed 'an ignored file in another repo is allowed' "$(call "$OTHER/memory/MEMORY.md" toolu_o)"
check 'a file in another repo is copied under TMPDIR below its absolute path' cmp -s "$OTHER/memory/MEMORY.md" "$TMPDIR/lls-backups/toolu_o$OTHER/memory/MEMORY.md" # rule: another repo is never written to
check 'a file in another repo leaves its git dir untouched' absent "$OTHERGIT/lls-backups"
# an old entry already inside another repo's backup folder survives: only the project git dir and TMPDIR are pruned
mkdir -p "$OTHERGIT/lls-backups/old_other"; touch -t 202001010000 "$OTHERGIT/lls-backups/old_other"
expect allowed 'a second file in another repo is allowed' "$(call "$OTHER/memory/MEMORY.md" toolu_o2)"
check 'an old entry in another repo git dir is not pruned' test -d "$OTHERGIT/lls-backups/old_other" # rule: another repo is never written to
# a linked worktree of the project repo shares the project git dir
git -C "$REPO" -c user.email=t@e -c user.name=t commit -q --allow-empty -m base
git -C "$REPO" worktree add -q "$TMP/wt" -b side
lines 40 > "$TMP/wt/note.txt"
expect allowed 'an untracked file in a worktree of the project repo is allowed' "$(call "$TMP/wt/note.txt" toolu_w)"
check 'a worktree file is copied into the project git dir' cmp -s "$TMP/wt/note.txt" "$GITDIR/lls-backups/toolu_w/note.txt"

# old copies are pruned on each run, fresh ones are kept
mkdir -p "$GITDIR/lls-backups/old_id" "$GITDIR/lls-backups/fresh_id" "$TMPDIR/lls-backups/old_tmp"
touch -t 202001010000 "$GITDIR/lls-backups/old_id" "$TMPDIR/lls-backups/old_tmp"
expect allowed 'a run that prunes still allows' "$(call "$REPO/src/draft.ts" toolu_p)"
check 'a copy older than 7 days is pruned from the git dir' absent "$GITDIR/lls-backups/old_id" # rule: old backups are pruned
check 'a copy older than 7 days is pruned from TMPDIR' absent "$TMPDIR/lls-backups/old_tmp"
check 'a fresh copy is kept' test -d "$GITDIR/lls-backups/fresh_id"
check 'the copy just made is kept' test -f "$GITDIR/lls-backups/toolu_p/src/draft.ts"

# a machine with no jq: the hook still refuses, with a fixed decision (PATH holds only the tools it needs)
NOJQ="$TMP/nojq"; mkdir -p "$NOJQ"
for t in bash cat dirname basename git cp cmp mkdir head wc tr find rm; do ln -s "$(command -v $t)" "$NOJQ/$t"; done
ONLYPATH=$NOJQ expect refused 'unknown shape: jq is not installed' "$(call "$REPO/src/draft.ts" toolu_n)"

# refuse: a copy that cannot be written, and a copy that does not match
lines 40 > "$REPO/src/ro.ts"
mkdir -p "$GITDIR/lls-backups"; chmod 555 "$GITDIR/lls-backups"
if [ "$(id -u)" -ne 0 ]; then
  expect refused 'a backup folder that cannot be written is refused' "$(call "$REPO/src/ro.ts" toolu_i)"
else
  echo "skip  a root user ignores a read only folder"
fi
chmod 755 "$GITDIR/lls-backups"
SHIM="$TMP/shim"; mkdir -p "$SHIM"
printf '#!/bin/bash\nfor a; do src=$dst; dst=$a; done\nhead -c 5 "$src" > "$dst"\n' > "$SHIM/cp"; chmod +x "$SHIM/cp"
expect refused 'a copy that does not match the file is refused' "$(call "$REPO/src/ro.ts" toolu_j)" "$SHIM"
expect allowed 'the same file with a sound copy is allowed' "$(call "$REPO/src/ro.ts" toolu_k)"

# the decision shape Claude Code reads, and the settings that register the hook
out=$(printf 'not json' | bash "$HOOK" 2>/dev/null)
[ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.hookEventName')" = PreToolUse ] && [ -n "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')" ] \
  && echo "ok    a denial names PreToolUse and gives a reason" || { echo "FAIL  a denial lacks hookEventName PreToolUse or a reason"; fails=$((fails + 1)); }
reg=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "Write|Edit|MultiEdit") | .hooks[] | select(.command == "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-use/write/untracked-backup.sh\"" and .timeout == 10) | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook, under pre-tool-use/write, for Write|Edit|MultiEdit with timeout 10" || { echo "FAIL  settings.json does not register untracked-backup.sh as a Write|Edit|MultiEdit PreToolUse hook with timeout 10"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
