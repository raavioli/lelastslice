#!/bin/bash
# Test for .claude/hooks/pre-tool-use/write/lane-lock.sh. Feeds the hook the JSON
# Claude Code sends a PreToolUse hook, and asserts on the decision: "refused"
# is a deny decision (or exit 2), "allowed" is no deny. An Edit or a Write
# inside a worktree whose lane lock is held by ci-local is refused, and the
# reason names the holder (kind, pid, start time, worktree). No lock, a dead
# pid, a lock held by a writer, and a lock in another worktree are allowed.
# Run: bash .claude/hooks/pre-tool-use/write/lane-lock.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/lane-lock.sh"
LOCK="$HERE/../../../bin/lane-lock.sh"
ROOT="$(cd "$HERE/../../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
[ -f "$HOOK" ] || { echo "FAIL  lane-lock.sh hook is not there yet"; exit 1; }
unset GIT_DIR GIT_INDEX_FILE GIT_WORK_TREE
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lane-lock-hook.XXXX"); TMP=$(cd "$TMP" && pwd -P)
sleepers=""
cleanup() {
  # shellcheck disable=SC2086
  kill $sleepers 2>/dev/null || true
  # shellcheck disable=SC2086
  wait $sleepers 2>/dev/null || true
  chmod -R u+w "$TMP" 2>/dev/null
  rm -rf "$TMP"
}
trap cleanup EXIT
start_sleeper() { sleep 180 & sp=$!; sleepers="$sleepers $sp"; }
git_() { git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }

REPO="$TMP/repo"; mkdir -p "$REPO/src"
git_ -C "$REPO" init -q -b main
printf 'keep\n' > "$REPO/src/tracked.ts"
git_ -C "$REPO" add src/tracked.ts
git_ -C "$REPO" commit -q -m tracked
git_ -C "$REPO" worktree add -q -b side "$TMP/wt"
printf 'note\n' > "$TMP/wt/note.txt"
printf 'out\n' > "$TMP/outside.txt"

# call <tool> <file_path>: the stdin Claude Code sends
call() { jq -n --arg tool "$1" --arg p "$2" '{tool_name:$tool,tool_use_id:"toolu_lane",tool_input:{file_path:$p}}'; }

expect() {
  local want=$1 label=$2 stdin=$3 out got status=0
  out=$(printf '%s' "$stdin" | bash "$HOOK" 2>/dev/null) || status=$?
  if [ "$status" -eq 2 ] || [ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null)" = deny ]; then got=refused; else got=allowed; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label" >&2; else echo "FAIL  wanted $want, got $got:  $label" >&2; echo "$out" | sed 's/^/      /' >&2; fails=$((fails + 1)); fi
  printf '%s' "$out"
}

expect refused 'unknown shape: stdin that is not JSON' 'not json' >/dev/null
expect refused 'unknown shape: empty stdin' '' >/dev/null
expect refused 'unknown shape: file_path is a number' "$(jq -n '{tool_name:"Write",tool_use_id:"u1",tool_input:{file_path:7}}')" >/dev/null
expect refused 'unknown shape: no file_path' "$(jq -n '{tool_name:"Edit",tool_use_id:"u1",tool_input:{}}')" >/dev/null

expect allowed 'an Edit with no lane lock is allowed' "$(call Edit "$REPO/src/tracked.ts")" >/dev/null
expect allowed 'a Write with no lane lock is allowed' "$(call Write "$REPO/src/new.ts")" >/dev/null
expect allowed 'a file outside any repo is allowed' "$(call Write "$TMP/outside.txt")" >/dev/null

start_sleeper
bash "$LOCK" take --kind writer --pid "$sp" --worktree "$REPO" >/dev/null
expect allowed 'an Edit is allowed while a writer holds the lane lock' "$(call Edit "$REPO/src/tracked.ts")" >/dev/null
expect allowed 'a Write is allowed while a writer holds the lane lock' "$(call Write "$REPO/src/tracked.ts")" >/dev/null
bash "$LOCK" release --pid "$sp" --worktree "$REPO" || true

start_sleeper
bash "$LOCK" take --kind ci-local --pid "$sp" --worktree "$REPO" >/dev/null
repo_git=$(git -C "$REPO" rev-parse --path-format=absolute --git-dir)
since=$(cat "$repo_git/lls-lane.lock/started")
repo_top=$(CDPATH= cd -- "$REPO" && pwd -P)
out=$(expect refused 'an Edit is refused while ci-local holds the lane lock' "$(call Edit "$REPO/src/tracked.ts")")
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')
if printf '%s' "$reason" | grep -q "ci-local" && printf '%s' "$reason" | grep -q "pid $sp" \
  && printf '%s' "$reason" | grep -q "$since" && printf '%s' "$reason" | grep -q "$repo_top"; then
  echo "ok    the refusal names kind, pid, start time and worktree"
else
  echo "FAIL  the refusal names kind, pid, start time and worktree: $reason"; fails=$((fails + 1))
fi
expect refused 'a Write is refused while ci-local holds the lane lock' "$(call Write "$REPO/src/tracked.ts")" >/dev/null
# A path git check-ignore reports as ignored stays writable. A tracked path
# does not. scratch/ is ignored; src/tracked.ts is tracked.
printf 'scratch/\n' > "$REPO/.gitignore"
expect allowed 'a Write to a gitignored path is allowed while ci-local holds the lane lock' "$(call Write "$REPO/scratch/notes.md")" >/dev/null
expect refused 'a Write to a tracked path is still refused while ci-local holds the lane lock' "$(call Write "$REPO/src/tracked.ts")" >/dev/null
# The file's parent does not exist yet. The hook walks up to the repo.
out=$(expect refused 'a Write to a new nested folder is refused while ci-local holds the lane lock' "$(call Write "$REPO/fresh/nested/file.ts")")
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')
if printf '%s' "$reason" | grep -q "ci-local" && printf '%s' "$reason" | grep -q "pid $sp"; then
  echo "ok    a new nested folder is refused because ci-local holds the lane"
else
  echo "FAIL  a new nested folder is refused because ci-local holds the lane: $reason"; fails=$((fails + 1))
fi
# A relative path is the same file.
out=$(expect refused 'a relative Edit is refused while ci-local holds the lane lock' \
  "$(jq -n --arg d "$REPO" '{tool_name:"Edit",tool_use_id:"toolu_rel",cwd:$d,tool_input:{file_path:"src/tracked.ts"}}')")
printf '%s' "$out" | grep -q "pid $sp" && echo "ok    a relative refusal names the holder" \
  || { echo "FAIL  a relative refusal names the holder"; fails=$((fails + 1)); }
# The other worktree is not this lock.
expect allowed 'an Edit in another worktree is allowed' "$(call Edit "$TMP/wt/note.txt")" >/dev/null
bash "$LOCK" release --pid "$sp" --worktree "$REPO" || true

# A dead ci-local pid is not a holder.
dead_sleep() { sleep 0 & dead=$!; wait "$dead"; }
dead_sleep
bash "$LOCK" take --kind ci-local --pid "$dead" --worktree "$REPO" >/dev/null || true
# take of a dead pid would succeed with our live pid if we passed $dead and it is dead,
# so plant the files directly.
rm -rf "$repo_git/lls-lane.lock"
mkdir -p "$repo_git/lls-lane.lock"
printf '%s\n' ci-local >"$repo_git/lls-lane.lock/kind"
printf '%s\n' "$dead" >"$repo_git/lls-lane.lock/pid"
printf '%s\n' 2020-01-01T00:00:00Z >"$repo_git/lls-lane.lock/started"
printf '%s\n' "$repo_top" >"$repo_git/lls-lane.lock/worktree"
expect allowed 'an Edit is allowed when the ci-local pid is dead' "$(call Edit "$REPO/src/tracked.ts")" >/dev/null
rm -rf "$repo_git/lls-lane.lock"

# A lane-lock.sh failure that is not "not a git worktree" is refused and named.
# show-toplevel succeeds and --git-dir fails, so this is not exit 4.
bindir="$TMP/bin"
mkdir -p "$bindir"
cat >"$bindir/git" << 'EOF'
#!/bin/bash
if [ "$1" = "-C" ]; then shift 2; fi
if [ "$1" = "rev-parse" ]; then
  shift
  for a in "$@"; do
    case $a in
      --show-toplevel) printf '%s\n' "$FAKE_TOP"; exit 0 ;;
    esac
  done
fi
echo "git: rev-parse failed" >&2
exit 1
EOF
chmod +x "$bindir/git"
status=0
out=$(PATH="$bindir:$PATH" FAKE_TOP="$REPO" bash "$HOOK" 2>/dev/null << EOF
$(call Edit "$REPO/src/tracked.ts")
EOF
) || status=$?
if [ "$status" -eq 2 ] || [ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null)" = deny ]; then got=refused; else got=allowed; fi
reason=$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty' 2>/dev/null)
if [ "$got" = refused ] && printf '%s' "$reason" | grep -q "exit 2" && printf '%s' "$reason" | grep -q "no git dir"; then
  echo "ok    a lane-lock failure other than not a worktree is refused and named"
else
  echo "FAIL  a lane-lock failure other than not a worktree is refused and named (got $got): $reason"; fails=$((fails + 1))
fi

# the decision shape Claude Code reads, and the settings that register the hook
out=$(printf 'not json' | bash "$HOOK" 2>/dev/null)
[ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.hookEventName')" = PreToolUse ] \
  && [ -n "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')" ] \
  && echo "ok    a denial names PreToolUse and gives a reason" \
  || { echo "FAIL  a denial lacks hookEventName PreToolUse or a reason"; fails=$((fails + 1)); }
reg=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "Write|Edit|MultiEdit") | .hooks[] | select(.command == "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-use/write/lane-lock.sh\"" and .timeout == 10) | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook for Write|Edit|MultiEdit with timeout 10" \
  || { echo "FAIL  settings.json does not register lane-lock.sh as a Write|Edit|MultiEdit PreToolUse hook with timeout 10"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
