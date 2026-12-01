#!/bin/bash
# Test for .claude/hooks/subagent-start/edit-baseline.mjs. The hook records, at SubagentStart, the sha256 of every
# dirty or untracked file in every checkout of the repo plus each HEAD and branch, and every ref with its sha, into <git common dir>/lls-edit-baseline/
# <agent_id>.json. It never fails the spawn: on any error it writes nothing, prints nothing and exits 0. So here
# "allowed" means a baseline file was written, "refused" means none was, and every case also asserts exit 0 and
# empty stdout. A refused case would pass for a hook that does nothing, so the helper first runs a control (a good
# input must write a baseline) and fails the case when the control did not.
# Run: bash .claude/hooks/subagent-start/edit-baseline.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/edit-baseline.mjs"
ROOT="$(cd "$HERE/../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
command -v node >/dev/null || { echo "FAIL  node is not installed, the hook cannot be tested"; exit 1; }
command -v git >/dev/null || { echo "FAIL  git is not installed, the hook cannot be tested"; exit 1; }
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/edit-baseline-test.XXXX"); TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
G() { git -c user.name=t -c user.email=t@t -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
MAIN="$TMP/main"; mkdir -p "$MAIN"
printf '.claude/worktrees/\nignored.txt\n' > "$MAIN/.gitignore"
printf 'one\n' > "$MAIN/clean.txt"; printf 'two\n' > "$MAIN/dirty.txt"; printf 'three\n' > "$MAIN/old.txt"
G -C "$MAIN" init -q -b main && G -C "$MAIN" add -A && G -C "$MAIN" commit -q -m base
G -C "$MAIN" worktree add -q -b lane "$MAIN/.claude/worktrees/lane"
WT="$MAIN/.claude/worktrees/lane"; WT=$(cd "$WT" && pwd -P)
printf 'two edited\n' > "$MAIN/dirty.txt"; printf 'new\n' > "$MAIN/sp ace.txt"; printf 'ign\n' > "$MAIN/ignored.txt"
G -C "$MAIN" mv old.txt renamed.txt
printf 'lane dirty\n' > "$WT/clean.txt"
BASE="$MAIN/.git/lls-edit-baseline/ag1.json"
good() { jq -nc --arg c "${1-$MAIN}" --arg a "${2-ag1}" '{session_id:"s1",hook_event_name:"SubagentStart",agent_id:$a,agent_type:"lls-implementer",cwd:$c}'; }
# run_hook <stdin> <agent id>: leaves exit in $STATUS, stdout in $OUT; the baseline of that agent id in $BASE
run_hook() { rm -rf "$MAIN/.git/lls-edit-baseline"; STATUS=0; OUT=$(printf '%s' "$1" | node "$HOOK" 2>/dev/null) || STATUS=$?; }
# expect <refused|allowed> <label> <raw stdin>
expect() {
  local want=$1 label=$2 stdin=$3 got
  run_hook "$stdin"
  if [ -s "$BASE" ] && jq -e . "$BASE" >/dev/null 2>&1; then got=allowed; else got=refused; fi
  if [ "$want" = refused ]; then
    local s=$STATUS o=$OUT; run_hook "$(good)"
    if [ ! -s "$BASE" ]; then echo "FAIL  control: the hook wrote no baseline for a good input, so a refusal proves nothing: $label"; fails=$((fails + 1)); fi
    STATUS=$s; OUT=$o
  fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
  # rule: the hook never fails the spawn, never prints
  if [ "$STATUS" -ne 0 ] || [ -n "$OUT" ]; then echo "FAIL  the hook must exit 0 with no output, got exit $STATUS and output: $label"; fails=$((fails + 1)); fi
}
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok    $label"; else echo "FAIL  $label"; fails=$((fails + 1)); fi; }
rec() { jq -e "$@" "$BASE"; }

# unknown shape: input the hook cannot use writes nothing and still exits 0
expect refused 'unknown shape: stdin that is not JSON' 'not json'
expect refused 'unknown shape: a broken cwd (a path that does not exist)' "$(good "$TMP/nope")"
expect refused 'unknown shape: a cwd that is no git repo' "$(good "$TMP")"
expect refused 'unknown shape: no agent_id in the input' "$(jq -nc --arg c "$MAIN" '{hook_event_name:"SubagentStart",cwd:$c}')"
expect refused 'unknown shape: an agent_id that is a path' "$(good "$MAIN" '../escape')"
check 'that path agent_id wrote no file outside the baseline folder' bash -c "[ ! -e '$MAIN/.git/lls-edit-baseline/../escape.json' ] && [ ! -e '$MAIN/.git/escape.json' ]"
expect refused 'unknown shape: no cwd in the input' "$(jq -nc '{hook_event_name:"SubagentStart",agent_id:"ag1"}')"

# the record, from the primary checkout
expect allowed 'a good input from the primary checkout writes the baseline' "$(good)"
check 'it lists both checkouts of the repo' rec --arg a "$MAIN" --arg b "$WT" '(.checkouts | map(.root) | sort) == ([$a, $b] | sort)'
check 'each checkout carries its HEAD' bash -c "jq -e --arg h \"\$(git -C '$MAIN' rev-parse HEAD)\" '.checkouts | map(.head == \$h) | all' '$BASE'"
want=$(shasum -a 256 "$MAIN/dirty.txt" | cut -d' ' -f1)
check 'a dirty file is recorded with its sha256' rec --arg a "$MAIN" --arg h "$want" '.checkouts[] | select(.root == $a) | .files["dirty.txt"] == $h'
check 'an untracked file with a space in its name is recorded' rec --arg a "$MAIN" '.checkouts[] | select(.root == $a) | .files | has("sp ace.txt")'
check 'a clean tracked file is not recorded' rec --arg a "$MAIN" '.checkouts[] | select(.root == $a) | .files | has("clean.txt") | not'
check 'an ignored file is not recorded' rec --arg a "$MAIN" '.checkouts[] | select(.root == $a) | .files | has("ignored.txt") | not'
check 'a staged rename records the new and the old name' rec --arg a "$MAIN" '.checkouts[] | select(.root == $a) | .files | has("renamed.txt") and has("old.txt")'
check 'the worktree dirty file is recorded under the worktree' rec --arg b "$WT" '.checkouts[] | select(.root == $b) | .files | has("clean.txt")'
check 'the baseline file name is the agent id, in the git common dir' bash -c "[ -s '$MAIN/.git/lls-edit-baseline/ag1.json' ]"
check 'a file whose index differs from HEAD is recorded with its index blob (the staged rename target)' bash -c "jq -e --arg a '$MAIN' --arg h \"\$(git -C '$MAIN' ls-files -s renamed.txt | cut -d' ' -f2)\" '.checkouts[] | select(.root == \$a) | .index[\"renamed.txt\"] == \$h' '$BASE'"
check 'a tracked file whose index equals HEAD is not in the index record' rec --arg a "$MAIN" '.checkouts[] | select(.root == $a) | .index | has("clean.txt") | not'
check 'the worktree checkout has an empty index record' rec --arg b "$WT" '.checkouts[] | select(.root == $b) | .index == {}'

# the record, from a linked worktree cwd (the common dir is then absolute)
expect allowed 'a good input from a linked worktree cwd writes the baseline in the common dir' "$(good "$WT")"

# refs: every ref and its sha, including refs/stash, one list per repo
check 'the baseline records every ref with its sha (main and lane)' bash -c "jq -e --arg h \"\$(git -C '$MAIN' rev-parse refs/heads/main)\" --arg l \"\$(git -C '$MAIN' rev-parse refs/heads/lane)\" '.refs[\"refs/heads/main\"] == \$h and .refs[\"refs/heads/lane\"] == \$l' '$BASE'"
check 'each checkout carries the ref it has checked out' rec --arg a "$MAIN" --arg b "$WT" '(.checkouts[] | select(.root == $a) | .branch) == "refs/heads/main" and (.checkouts[] | select(.root == $b) | .branch) == "refs/heads/lane"'
S="$TMP/stashrepo"; mkdir -p "$S"; printf 'a\n' > "$S/f.txt"; G -C "$S" init -q -b main && G -C "$S" add -A && G -C "$S" commit -q -m base
printf 'b\n' >> "$S/f.txt"; printf 'u\n' > "$S/u.txt"; G -C "$S" stash push -q -u -m s
SB="$S/.git/lls-edit-baseline/ag1.json"
printf '%s' "$(good "$S")" | node "$HOOK" >/dev/null 2>&1
check 'refs/stash is recorded with the stash sha' bash -c "jq -e --arg h \"\$(git -C '$S' rev-parse refs/stash)\" '.refs[\"refs/stash\"] == \$h' '$SB'"

check 'the stash reflog is recorded: one entry, the stash sha' bash -c "jq -e --arg h \"\$(git -C '$S' rev-parse refs/stash)\" '.stashes == [\$h]' '$SB'"
printf 'c\n' >> "$S/f.txt"; G -C "$S" stash push -q -m s2
printf '%s' "$(good "$S")" | node "$HOOK" >/dev/null 2>&1
check 'with two stashes the reflog lists both, newest first' bash -c "jq -e --arg a \"\$(git -C '$S' rev-parse 'stash@{0}')\" --arg b \"\$(git -C '$S' rev-parse 'stash@{1}')\" '.stashes == [\$a, \$b]' '$SB'"
check 'with no stash the record has an empty stashes list' rec '.stashes == []'

# a checkout whose directory is missing (prunable) is recorded as missing and skipped
M="$TMP/missrepo"; mkdir -p "$M"; printf 'a\n' > "$M/f.txt"; G -C "$M" init -q -b main && G -C "$M" add -A && G -C "$M" commit -q -m base
G -C "$M" worktree add -q -b gone "$TMP/gonewt"; rm -rf "$TMP/gonewt"
printf '%s' "$(good "$M")" | node "$HOOK" >/dev/null 2>&1; MB="$M/.git/lls-edit-baseline/ag1.json"
check 'a missing checkout does not stop the baseline from being written' bash -c "[ -s '$MB' ]"
check 'the missing checkout is recorded as missing' bash -c "jq -e --arg g '$TMP/gonewt' '.checkouts[] | select(.root == \$g) | .missing == true' '$MB'"
check 'the present checkout is still recorded in full' bash -c "jq -e --arg m '$M' '.checkouts[] | select(.root == \$m) | .missing == null and (.head | length) == 40' '$MB'"

# an unborn HEAD is recorded as null
U="$TMP/unborn"; mkdir -p "$U"; G -C "$U" init -q -b main; printf 'n\n' > "$U/n.txt"
printf '%s' "$(good "$U")" | node "$HOOK" >/dev/null 2>&1; UB="$U/.git/lls-edit-baseline/ag1.json"
check 'an unborn HEAD is recorded as null, with its files and no refs' bash -c "jq -e --arg u '$U' '(.checkouts[] | select(.root == \$u) | .head == null and (.files | has(\"n.txt\"))) and (.refs | length) == 0' '$UB'"

# every git command runs with --no-optional-locks: a git shim on PATH records the arguments
SH="$TMP/shim"; mkdir -p "$SH"; REAL_GIT=$(command -v git)
printf '#!/bin/bash\nprintf "%%s\\n" "$1" >> "%s/calls"\nexec "%s" "$@"\n' "$SH" "$REAL_GIT" > "$SH/git"; chmod +x "$SH/git"
printf '%s' "$(good)" | PATH="$SH:$PATH" node "$HOOK" >/dev/null 2>&1
check 'the hook ran git commands under the shim' bash -c "[ \"\$(wc -l < '$SH/calls' | tr -d ' ')\" -ge 4 ]"
check 'every git command the hook ran starts with --no-optional-locks' bash -c "[ -z \"\$(grep -vx -e '--no-optional-locks' '$SH/calls')\" ]"

# a start is a new run: the gate state of this agent id (a stale denial from an earlier run that reused the id) is deleted
GS="$MAIN/.git/lls-context7-gate"; mkdir -p "$GS"; printf '{"denied":true}\n' > "$GS/ag1.json"; printf '{"denied":true}\n' > "$GS/other.json"
printf '%s' "$(good)" | node "$HOOK" >/dev/null 2>&1
check 'a start deletes the stale gate state file of its agent id' bash -c "[ ! -e '$GS/ag1.json' ]"
check 'a start leaves the gate state file of another agent alone' bash -c "[ -e '$GS/other.json' ]"
check 'a start still writes the baseline' bash -c "[ -s '$BASE' ]"
rm -rf "$GS"
printf '%s' "$(good)" | node "$HOOK" >/dev/null 2>&1
check 'a start with no gate state folder still writes the baseline' bash -c "[ -s '$BASE' ]"

# a gate state folder that cannot be cleared (it is a file) never loses the baseline: the clear is after the write, in its own try
rm -rf "$GS" "$MAIN/.git/lls-edit-baseline"; printf 'x' > "$GS"
printf '%s' "$(good)" | node "$HOOK" >/dev/null 2>&1
check 'a start whose gate state folder is a file still writes the baseline (Opus L1)' bash -c "[ -s '$BASE' ]"
rm -f "$GS"

# settings
m1=$(jq -r '.hooks.SubagentStop[0].matcher' "$ROOT/.claude/settings.json" 2>/dev/null)
reg=$(jq -r --arg m "$m1" '.hooks.SubagentStart[]? | select(.matcher == $m) | .hooks[] | select(.command == "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/subagent-start/edit-baseline.mjs\"") | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && [ "$m1" = 'lls-implementer|lls-ui-builder|lls-story-drafter' ] && echo "ok    settings.json registers the hook as a SubagentStart entry with the SubagentStop matcher" || { echo "FAIL  settings.json does not register edit-baseline.mjs under SubagentStart with the SubagentStop matcher"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
