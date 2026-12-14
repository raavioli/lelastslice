#!/bin/bash
# Test for .claude/hooks/pre-tool-use/bash/lane-guard.sh (LLS-112). Feeds the hook the JSON Claude Code
# sends a PreToolUse hook and asserts on ask or silence.
# Run: bash .claude/hooks/pre-tool-use/bash/lane-guard.test.sh
set -uo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY  # a set GIT_DIR would send git to another repository
HOOKS="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HOOKS/../../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed"; exit 1; }
fails=0
git_() { git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }

count_linked_repo() {
  local top=$1 n=0 p
  while IFS= read -r p; do
    case "$p" in *.git) continue ;; esac
    n=$((n + 1))
  done < <(git -C "$top" worktree list --porcelain 2>/dev/null | awk '/^worktree /{print $2}')
  [ "$n" -gt 0 ] || return 1
  printf "%s" "$((n - 1))"
}

run_hook() { # <main-cwd> <command>
  jq -n --arg c "$2" --arg d "$1" '{cwd:$d,tool_name:"Bash",tool_input:{command:$c}}' \
    | env CLAUDE_PROJECT_DIR="$3" bash "$HOOKS/lane-guard.sh" 2>/dev/null
}

decision() { printf '%s' "$1" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null; }

expect() { # <refused|allowed> <label> <main-cwd> <proj> <command>
  local want=$1 label=$2 cwd=$3 proj=$4 cmd=$5 out got
  out=$(run_hook "$cwd" "$cmd" "$proj")
  got=$(decision "$out")
  case $want in
    refused) [ "$got" = ask ] && echo "ok    refused $label" || { echo "FAIL  wanted refused, got '${got:-silent}': $label"; fails=$((fails + 1)); } ;;
    allowed) [ -z "$got" ] && echo "ok    allowed $label" || { echo "FAIL  wanted allowed, got '$got': $label"; fails=$((fails + 1)); } ;;
  esac
}

# The scratch repository lives outside every real repository, and git may not
# search above it: if git init fails, a later git command must fail too, never
# fall through to an enclosing repository (a sandboxed run once committed into
# a real lane that way, 2026-12-12).
run_base=$(cd "${TMPDIR:-/tmp}" && pwd -P)
tmp=$(mktemp -d "$run_base/lane-guard-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
export GIT_CEILING_DIRECTORIES="$run_base"
cleanup_tmp() { case $tmp in "$run_base"/lane-guard-test.*) rm -rf "$tmp" ;; esac; }
trap cleanup_tmp EXIT

bare="$tmp/repo.git"
main="$tmp/main"
mkdir -p "$tmp/lanes"
git_ init --bare -b main "$bare"
git_ --git-dir="$bare" worktree add -b main "$main"
gd=$(git_ -C "$main" rev-parse --absolute-git-dir 2>/dev/null || true)
case $gd in "$tmp"/*) ;; *) echo "FAIL  test setup: the git dir of $main is '$gd', not under $tmp; refusing to write"; exit 1 ;; esac  # // rule: test-repo-is-its-own
printf 'base\n' > "$main/README.md"
git_ -C "$main" add README.md
git_ -C "$main" commit -q -m base

add_lane() {
  local lane=$1
  local path="$tmp/lanes/$lane"
  local br="lane/$lane"
  git_ --git-dir="$bare" worktree add -b "$br" "$path"
}

i=1
while [ "$i" -le 5 ]; do
  add_lane "lls-9${i}-lane-${i}"
  i=$((i + 1))
done
linked=$(count_linked_repo "$main")
[ "$linked" = 5 ] || { echo "FAIL  test setup: wanted 5 linked worktrees, got $linked"; exit 1; }

expect allowed "a good lane name under the cap" "$main" "$main" "git worktree add $tmp/lanes/lls-200-good-name -b lane/lls-200-good-name"
expect refused "a bad lane folder name" "$main" "$main" "git worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect allowed "learning-log lane name" "$main" "$main" "git worktree add $tmp/lanes/learning-log-deadbeef -b lane/learning-log-deadbeef"
expect allowed "board lane name" "$main" "$main" "git worktree add $tmp/lanes/board-83-docs -b lane/board-83-docs"
# Under the cap: good names behind a prefix, after --orphan, and with a trailing slash stay silent.
expect allowed "a good name behind timeout" "$main" "$main" "timeout 30 git worktree add $tmp/lanes/lls-210-good -b lane/lls-210-good"
expect allowed "--orphan then a good path" "$main" "$main" "git worktree add --orphan $tmp/lanes/lls-211-orphan"
expect allowed "a good name with a trailing slash" "$main" "$main" "git worktree add $tmp/lanes/lls-212-slash/ -b lane/lls-212-slash"

expect allowed "one add at five linked worktrees" "$main" "$main" "git worktree add $tmp/lanes/lls-203-six -b lane/lls-203-six"
expect refused "two adds with && at five linked: the second is the seventh" "$main" "$main" "git worktree add $tmp/lanes/lls-204-six -b lane/a && git worktree add $tmp/lanes/lls-205-seven -b lane/b"
expect refused "two adds with ; at five linked: the second is the seventh" "$main" "$main" "git worktree add $tmp/lanes/lls-204-six -b lane/a; git -C $main worktree add $tmp/lanes/lls-205-seven -b lane/b"
add_lane "lls-96-lane-6"
linked=$(count_linked_repo "$main")
[ "$linked" = 6 ] || { echo "FAIL  cap setup: wanted 6 linked worktrees, got $linked"; exit 1; }
expect refused "a seventh linked worktree" "$main" "$main" "git worktree add $tmp/lanes/lls-201-seven -b lane/lls-201-seven"

expect refused "git -C dir worktree add, bad name" "$main" "$main" "git -C $main worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git -c k=v worktree add, bad name" "$main" "$main" "git -c core.x=1 worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git --git-dir dir worktree add, bad name" "$main" "$main" "git --git-dir $bare worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git --git-dir=dir worktree add, bad name" "$main" "$main" "git --git-dir=$bare worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git --work-tree dir worktree add, bad name" "$main" "$main" "git --work-tree $main worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git -C dir -c k=v worktree add, bad name" "$main" "$main" "git -C $main -c core.x=1 worktree add $tmp/lanes/bad_lane_name -b lane/bad"
expect refused "git -C counts the -C repository, not the cwd (seventh lane)" "$tmp" "" "git -C $main worktree add $tmp/lanes/lls-202-seven -b lane/lls-202-seven"
# Command prefixes that run the next word: the guard looks through them.
bad="$tmp/lanes/bad_lane_name"
expect refused "timeout DURATION before git" "$main" "$main" "timeout 30 git worktree add $bad -b lane/bad"
expect refused "timeout -s SIG DURATION before git" "$main" "$main" "timeout -s KILL 30 git worktree add $bad -b lane/bad"
expect refused "nice -n N before git" "$main" "$main" "nice -n 5 git worktree add $bad -b lane/bad"
expect refused "nice with no option before git" "$main" "$main" "nice git worktree add $bad -b lane/bad"
expect refused "env NAME=VALUE before git" "$main" "$main" "env A=1 B=2 git worktree add $bad -b lane/bad"
expect refused "env -u NAME before git" "$main" "$main" "env -u FOO git worktree add $bad -b lane/bad"
expect refused "env -u NAME NAME=VALUE before git" "$main" "$main" "env -u FOO A=1 git worktree add $bad -b lane/bad"
expect refused "time before git" "$main" "$main" "time git worktree add $bad -b lane/bad"
expect refused "exec before git" "$main" "$main" "exec git worktree add $bad -b lane/bad"
expect refused "command before git" "$main" "$main" "command git worktree add $bad -b lane/bad"
expect refused "prefixes chained before git" "$main" "$main" "time nice -n 1 env A=1 timeout 9 git worktree add $bad -b lane/bad"
expect allowed "timeout DURATION before a command that is not git" "$main" "$main" "timeout 30 docker ps"
# --orphan is a plain flag (git worktree add -h): the next word is the path.
expect refused "--orphan then a bad path" "$main" "$main" "git worktree add --orphan $bad"
# A trailing slash on the path does not give an empty name.
expect refused "a bad name with a trailing slash" "$main" "$main" "git worktree add $bad/ -b lane/bad"
# A worktree add whose lane name or repository cannot be worked out is asked about, not passed (refused here means ask).
expect refused 'unknown shape: no repository to count (cwd outside any repo)' "$tmp" "" "git worktree add $tmp/lanes/lls-300-nowhere -b lane/x"
expect refused 'unknown shape: worktree add with no path' "$main" "$main" "git worktree add"
expect refused 'unknown shape: worktree add with only flags' "$main" "$main" "git worktree add --detach"
# No jq: warn on stderr and let the call through (exit 0, no output), never block every Bash call.
mkdir -p "$tmp/nojq"
out=$(printf '%s' '{"tool_input":{"command":"ls"}}' | env PATH="$tmp/nojq" /bin/bash "$HOOKS/lane-guard.sh" 2>"$tmp/nojq.err"); st=$?
if [ "$st" = 0 ] && [ -z "$out" ] && grep -q jq "$tmp/nojq.err"
then echo "ok    no jq: warns on stderr and exits 0"
else echo "FAIL  no jq: status $st, stdout '$out', stderr $(cat "$tmp/nojq.err")"; fails=$((fails + 1)); fi
out=$(printf '%s' 'not json' | bash "$HOOKS/lane-guard.sh" 2>"$tmp/badjson.err"); st=$?
if [ "$st" = 0 ] && [ -z "$out" ] && [ -s "$tmp/badjson.err" ]
then echo "ok    unparseable input: warns on stderr and exits 0"
else echo "FAIL  unparseable input: status $st, stdout '$out', stderr $(cat "$tmp/badjson.err")"; fails=$((fails + 1)); fi
expect allowed "git -C dir worktree list is not an add" "$main" "$main" "git -C $main -c core.x=1 worktree list"
expect allowed "a command that is not worktree add" "$main" "$main" 'docker ps'
expect allowed "git worktree list" "$main" "$main" "git -C $main worktree list"
expect allowed "quoted words only" "$main" "$main" 'echo "git worktree add somewhere"'

out=$(run_hook "$main" "git worktree add $tmp/lanes/bad_lane_name -b lane/bad" "$main")
[ "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.hookEventName')" = PreToolUse ] \
  && [ -n "$(printf '%s' "$out" | jq -r '.hookSpecificOutput.permissionDecisionReason // empty')" ] \
  && echo "ok    an ask names PreToolUse and gives a reason" \
  || { echo "FAIL  an ask lacks hookEventName PreToolUse or a reason"; fails=$((fails + 1)); }

reg=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "Bash") | .hooks[] | select(.command == "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-use/bash/lane-guard.sh\"" and .timeout == 10) | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers lane-guard.sh for Bash with timeout 10" \
  || { echo "FAIL  settings.json does not register lane-guard.sh"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
