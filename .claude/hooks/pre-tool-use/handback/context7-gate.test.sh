#!/bin/bash
# Test for .claude/hooks/pre-tool-use/handback/context7-gate.mjs (LLS-65). The hook is a PreToolUse hook matched on
# SubagentHandback or StructuredOutput. For a builder (lls-implementer, lls-ui-builder, lls-story-drafter) it measures the run the way
# library-facts.mjs does and denies the first hand back when the run edited files that import packages and shows no
# context7 call or installed source read. "refused" here means stdout holds a PreToolUse deny decision naming the
# packages; "allowed" means no output and exit 0. Every case also asserts exit 0 and one log line in
# $CLAUDE_PROJECT_DIR/scratch/hooks/context7-gate.jsonl.
# The edits are made for real in a temporary git repo with a linked worktree, after the SubagentStart hook
# (.claude/hooks/subagent-start/edit-baseline.mjs) wrote its baseline, as library-facts.test.sh does.
# Run: bash .claude/hooks/pre-tool-use/handback/context7-gate.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/context7-gate.mjs"
START="$HERE/../../subagent-start/edit-baseline.mjs"
ROOT="$(cd "$HERE/../../../.." && pwd)"
for t in jq node git; do command -v $t >/dev/null || { echo "FAIL  $t is not installed, the hook cannot be tested"; exit 1; }; done
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/context7-gate-test.XXXX"); TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
PROJ="$TMP/proj"; LOG="$PROJ/scratch/hooks/context7-gate.jsonl"; mkdir -p "$PROJ"
N=0

G() { git -c user.name=t -c user.email=t@t -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
tuse() { jq -nc --arg id "$1" --arg n "$2" --argjson i "$3" '{type:"assistant",message:{content:[{type:"tool_use",id:$id,name:$n,input:$i}]}}'; }
tres() { jq -nc --arg id "$1" --argjson e "$2" --arg t "$3" '{type:"user",message:{content:[{type:"tool_result",tool_use_id:$id,is_error:$e,content:$t}]}}'; }
bash_line() { jq -nc --arg c "$1" '{type:"assistant",message:{content:[{type:"tool_use",id:"b1",name:"Bash",input:{command:$c}}]}}'; }
newrepo() {
  N=$((N + 1)); MAIN="$TMP/r$N"; mkdir -p "$MAIN/web/src"; MAIN=$(cd "$MAIN" && pwd -P)
  printf '.claude/worktrees/\nscratch/\n' > "$MAIN/.gitignore"
  printf '{"name":"web","devDependencies":{"vitest":"^5.0.5"}}\n' > "$MAIN/web/package.json"
  printf "import { it } from 'vitest'\nit('x', () => {})\n" > "$MAIN/web/src/a.test.ts"
  printf "export const b = 1\n" > "$MAIN/web/src/b.ts"
  G -C "$MAIN" init -q -b main && G -C "$MAIN" add -A && G -C "$MAIN" commit -q -m base || echo "FAIL  fixture repo could not be made"
  G -C "$MAIN" worktree add -q -b lane "$MAIN/.claude/worktrees/lane" || echo "FAIL  fixture worktree could not be made"
  WT=$(cd "$MAIN/.claude/worktrees/lane" && pwd -P)
  BASE="$MAIN/.git/lls-edit-baseline/a1.json"
}
start_hook() { jq -nc --arg c "$MAIN" --arg a "${1-a1}" '{session_id:"s1",hook_event_name:"SubagentStart",agent_id:$a,agent_type:"lls-implementer",cwd:$c}' | node "$START" >/dev/null 2>&1; }
# brief <text>: the first user message of a subagent transcript, which is the brief the parent gave it
brief() { jq -nc --arg t "$1" '{type:"user",message:{role:"user",content:$t}}'; }
# step <command>: runs a builder command in the worktree; $T is a transcript holding it
T=""
step() { (cd "$WT" && eval "$1") || echo "FAIL  fixture step failed: $1"; T="$TMP/t$N.jsonl"; bash_line "cd $WT && $1" > "$T"; }
# input <agent transcript path> [agent_type] [tool name]: the PreToolUse stdin for a SubagentHandback call (or the named
# tool, StructuredOutput), with agent_transcript_path
input() { jq -nc --arg t "$1" --arg a "${2-lls-implementer}" --arg n "${3-SubagentHandback}" --arg c "${MAIN-$PROJ}" '{session_id:"s1",transcript_path:"/nonexistent/main.jsonl",cwd:$c,hook_event_name:"PreToolUse",tool_name:$n,tool_input:{message:"done"},tool_use_id:"u1",agent_id:"a1",agent_type:$a,agent_transcript_path:$t}'; }
# run_hook <stdin>: leaves stdout in $OUT, exit in $STATUS
run_hook() {
  STATUS=0
  OUT=$(printf '%s' "$1" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" 2>/dev/null) || STATUS=$?
}
loglines() { if [ -s "$LOG" ]; then wc -l < "$LOG" | tr -d ' '; else echo 0; fi; }
# expect <refused|allowed> <label> <stdin>: one fresh log, one call
expect() {
  local want=$1 label=$2 stdin=$3 got
  rm -f "$LOG"; run_hook "$stdin"
  if printf '%s' "$OUT" | jq -e '.hookSpecificOutput.hookEventName == "PreToolUse" and .hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | length > 0)' >/dev/null 2>&1; then got=refused
  elif [ -z "$OUT" ]; then got=allowed; else got="garbled($OUT)"; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
  if [ "$STATUS" -ne 0 ]; then echo "FAIL  the hook must exit 0, got $STATUS: $label"; fails=$((fails + 1)); fi
  if [ "$(loglines)" != 1 ]; then echo "FAIL  the hook must log exactly one line, got $(loglines): $label"; fails=$((fails + 1)); fi
}
# expectf: expect with no earlier denial of this agent in the repo, so each case is a first hand back
expectf() { rm -rf "$MAIN/.git/lls-context7-gate"; expect "$@"; }
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok    $label"; else echo "FAIL  $label"; fails=$((fails + 1)); fi; }
logq() { tail -n 1 "$LOG" | jq -e "$1"; }

# AC1: a flagged run is denied, the reason names the packages and the way out
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'edited file imports vitest, no evidence: the hand back is denied' "$(input "$T")"
check 'the reason names the package vitest' bash -c "printf '%s' '$OUT' | jq -e '.hookSpecificOutput.permissionDecisionReason | test(\"vitest\")'"
check 'the reason names resolve-library-id and query-docs' bash -c "printf '%s' '$OUT' | jq -e '.hookSpecificOutput.permissionDecisionReason | test(\"resolve-library-id\") and test(\"query-docs\")'"
check 'the reason says no successful context7 query-docs call and no installed source read (L1), not "no context7 call"' bash -c "printf '%s' '$OUT' | jq -e '.hookSpecificOutput.permissionDecisionReason | test(\"no successful context7 query-docs call and no installed source read\") and (test(\"no context7 call\") | not)'"
check 'the reason asks for labelled facts and a second hand back' bash -c "printf '%s' '$OUT' | jq -e '.hookSpecificOutput.permissionDecisionReason | test(\"label\") and test(\"hand back again\")'"
check 'the log says deny, verdict flag, package vitest' logq '.decision == "deny" and .verdict == "flag" and (.packages | index("vitest") != null) and .overridden == false'
check 'the gate left the baseline in place for the SubagentStop observer' bash -c "[ -e '$BASE' ]"
DENIED_T="$T"

# AC2: the second hand back after one denial is allowed and logged as overridden
expect allowed 'a second hand back after one denial is allowed' "$(input "$DENIED_T")"
check 'that line is logged overridden' logq '.overridden == true and .decision == "allow"'
check 'the overridden line still carries the measured verdict flag and package vitest' logq '.verdict == "flag" and (.packages | index("vitest") != null)'
expect allowed 'a third hand back stays allowed' "$(input "$DENIED_T")"

# the other builders are gated too
for ty in lls-ui-builder lls-story-drafter; do
  newrepo; start_hook
  step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
  expect refused "agent type $ty is gated" "$(input "$T" $ty)"
done

# AC2: allowed on evidence
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/vitest/x","query":"it"}'; tres c1 false "docs"; } > "$TMP/ev1.jsonl"
expect allowed 'a context7 query-docs call in the transcript allows the hand back' "$(input "$TMP/ev1.jsonl")"
check 'that line is clean with context7 evidence' logq '.verdict == "clean" and .evidence.context7 == 1 and .overridden == false'
mkdir -p "$MAIN/scratch/nm/node_modules/vitest"; echo x > "$MAIN/scratch/nm/node_modules/vitest/index.js"
{ cat "$T"; tuse r1 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; tres r1 false "x"; } > "$TMP/ev2.jsonl"
expect allowed 'a Read of an installed package file allows the hand back' "$(input "$TMP/ev2.jsonl")"
check 'that line counts one node_modules read' logq '.evidence.node_modules == 1'

# evidence quality: an errored context7 call, and a lone resolve-library-id, are not evidence (Opus M2)
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/vitest/x","query":"it"}'; tres c1 true "MCP error -32000: Connection closed"; } > "$TMP/q1.jsonl"
expectf refused 'a query-docs call whose result is an error (is_error true) is not evidence' "$(input "$TMP/q1.jsonl")"
check 'that line counts no context7 evidence' logq '.evidence.context7 == 0 and .verdict == "flag"'
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/vitest/x","query":"it"}'; tres c1 false "MCP error -32000: Connection closed"; } > "$TMP/q2.jsonl"
expectf refused 'a query-docs result that says MCP error is not evidence even without is_error' "$(input "$TMP/q2.jsonl")"
{ cat "$T"; tuse c1 mcp__context7__resolve-library-id '{"libraryName":"vitest"}'; tres c1 false "Library: /vitest/x"; } > "$TMP/q3.jsonl"
expectf refused 'a resolve-library-id alone is not evidence' "$(input "$TMP/q3.jsonl")"
{ cat "$T"; tuse c1 mcp__context7__resolve-library-id '{"libraryName":"vitest"}'; tres c1 false "Library: /vitest/x"; tuse c2 mcp__context7__query-docs '{"libraryId":"/vitest/x","query":"it"}'; tres c2 false "docs"; } > "$TMP/q4.jsonl"
expectf allowed 'a resolve-library-id then a successful query-docs is evidence' "$(input "$TMP/q4.jsonl")"
check 'that line counts one context7 call' logq '.evidence.context7 == 1'

# L2: evidence needs a result. A query-docs call with no result yet (issued in the same message as the hand back) is not
# evidence, nor is a Grep that matched nothing, nor a node_modules folder outside every checkout
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/vitest/x","query":"it"}'; } > "$TMP/n1.jsonl"
expectf refused 'a query-docs call with no result yet is not evidence' "$(input "$TMP/n1.jsonl")"
check 'that line counts no context7 evidence' logq '.evidence.context7 == 0 and .verdict == "flag"'
mkdir -p "$MAIN/scratch/nm/node_modules/vitest" "$TMP/out/node_modules/vitest"; echo x > "$MAIN/scratch/nm/node_modules/vitest/index.js"; echo x > "$TMP/out/node_modules/vitest/index.js"
{ cat "$T"; tuse r9 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; } > "$TMP/n5.jsonl"
expectf refused 'a Read of installed source with no result yet is not evidence (read-needs-content)' "$(input "$TMP/n5.jsonl")"
{ cat "$T"; tuse r9 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; tres r9 false "Warning: the file exists but is shorter than the provided offset (570)."; } > "$TMP/n6.jsonl"
expectf refused 'a Read whose result is the offset past the end warning is not evidence (read-needs-content)' "$(input "$TMP/n6.jsonl")"
# unknown shape: a Read result of a shape the gate cannot read as content (no text block, blank, an unknown notice) is no
# evidence, so the flagged run is refused, never let through
{ cat "$T"; tuse r9 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; jq -nc '{type:"user",message:{content:[{type:"tool_result",tool_use_id:"r9",is_error:false,content:[{type:"image",source:{type:"base64",media_type:"image/png",data:"AAAA"}}]}]}}'; } > "$TMP/u1.jsonl"
rm -rf "$MAIN/.git/lls-context7-gate"
expect refused 'unknown shape: a Read whose result has no text block (an image) is not evidence' "$(input "$TMP/u1.jsonl")"
{ cat "$T"; tuse r9 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; tres r9 false "   "; } > "$TMP/u2.jsonl"
rm -rf "$MAIN/.git/lls-context7-gate"
expect refused 'unknown shape: a Read whose result is blank is not evidence' "$(input "$TMP/u2.jsonl")"
{ cat "$T"; tuse r9 Read "{\"file_path\":\"$MAIN/scratch/nm/node_modules/vitest/index.js\"}"; tres r9 false "<system-reminder>Warning: the file exists but the contents are empty.</system-reminder>"; } > "$TMP/u3.jsonl"
rm -rf "$MAIN/.git/lls-context7-gate"
expect refused 'unknown shape: a Read whose result is the empty file notice inside a system-reminder is not evidence' "$(input "$TMP/u3.jsonl")"
{ cat "$T"; tuse g1 Grep "{\"pattern\":\"x\",\"path\":\"$MAIN/scratch/nm/node_modules/vitest\"}"; tres g1 false "index.js:1:x"; } > "$TMP/n3.jsonl"
expectf refused 'a Grep with real hits in installed source inside a checkout is NOT evidence' "$(input "$TMP/n3.jsonl")"
{ cat "$T"; tuse r1 Read "{\"file_path\":\"$TMP/out/node_modules/vitest/index.js\"}"; tres r1 false "x"; } > "$TMP/n4.jsonl"
expectf refused 'a Read of a node_modules package outside every checkout is not evidence' "$(input "$TMP/n4.jsonl")"

# decision-31 (proposed): a context7 id cited in the brief, or in a file the brief names, is NOT evidence; only the builder's
# own successful query-docs call or its read of installed source is
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ brief 'Fix the test. Library facts: context7 /vitest-dev/vitest says it() takes a name and a function.'; cat "$T"; } > "$TMP/b1.jsonl"
expectf refused 'a brief that cites context7 /vitest-dev/vitest, a real id of the edited package, is NOT evidence' "$(input "$TMP/b1.jsonl")"
check 'that denial names vitest, and the log has no brief evidence and no uncovered list' logq '.verdict == "flag" and .packages == ["vitest"] and (.evidence | has("brief") | not) and (has("uncovered") | not)'
printf 'Facts for the builder\ncontext7 /vitest-dev/vitest: it() takes a name and a function.\n' > "$TMP/facts.md"
{ brief "Read $TMP/facts.md first."; cat "$T"; tuse r1 Read "{\"file_path\":\"$TMP/facts.md\"}"; tres r1 false "$(cat "$TMP/facts.md")"; } > "$TMP/b4.jsonl"
expectf refused 'a brief naming a facts file the builder Read, whose text cites a context7 id, is NOT evidence' "$(input "$TMP/b4.jsonl")"
{ brief 'Facts: context7 /vitest-dev/vitest says x.'; cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/vitest-dev/vitest","query":"it"}'; tres c1 false "docs"; } > "$TMP/b5.jsonl"
expectf allowed 'a brief id plus the builder own successful query-docs call is clean' "$(input "$TMP/b5.jsonl")"


# StructuredOutput is gated like SubagentHandback (Opus M1: 83 of 111 workflow builder transcripts end with a successful
# StructuredOutput call, which delivers the result before the stop). The reason names the step of that tool.
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a StructuredOutput call of a flagged run is denied' "$(input "$T" lls-implementer StructuredOutput)"
check 'the reason names the packages and says to call StructuredOutput again, not to hand back' bash -c "printf '%s' '$OUT' | jq -e '.hookSpecificOutput.permissionDecisionReason | test(\"vitest\") and test(\"call StructuredOutput again\") and (test(\"hand back\") | not)'"
check 'the log names the tool' logq '.tool_name == "StructuredOutput" and .decision == "deny"'
expect allowed 'a SubagentHandback after that denial is allowed: one refusal in total, shared state' "$(input "$T")"
check 'that line is logged overridden' logq '.overridden == true'
check 'the second call reason names the tool of that call, SubagentHandback, not StructuredOutput' logq '.reason | test("a second SubagentHandback call") and (test("StructuredOutput") | not)'
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a SubagentHandback is denied first' "$(input "$T")"
expect allowed 'a StructuredOutput after that denial is allowed' "$(input "$T" lls-implementer StructuredOutput)"
check 'the second call reason names StructuredOutput and never says hand back' logq '.overridden == true and (.reason | test("a second StructuredOutput call") and (test("hand back") | not))'
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect allowed 'a tool that is neither SubagentHandback nor StructuredOutput is allowed' "$(input "$T" lls-implementer Bash)"
check 'that line says not a gated tool and wrote no state' bash -c "tail -n 1 '$LOG' | jq -e '.reason == \"not a gated tool\"' && [ ! -e '$MAIN/.git/lls-context7-gate/a1.json' ]"

# the gate marks the delivery of every builder call it sees, allowed or denied, so the stop hook never blocks a run that
# already delivered (Cursor 2); a mark is not a refusal, so a later flagged call is still denied
newrepo; start_hook
step "cp web/src/b.ts web/src/copy.ts"
CLEAN_T="$T"
expect allowed 'a clean hand back is allowed' "$(input "$CLEAN_T")"
check 'the allowed call wrote the state file of the run' bash -c "[ -s '$MAIN/.git/lls-context7-gate/a1.json' ]"
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a later flagged hand back of that run is still denied: the mark of an allow is not a refusal' "$(input "$T")"
check 'that line is the first denial, not overridden' logq '.decision == "deny" and .overridden == false'
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect allowed 'a hand back whose transcript is missing is allowed' "$(input "$TMP/missing.jsonl")"
check 'that allowed call still wrote the state file (marked before it measures)' bash -c "[ -s '$MAIN/.git/lls-context7-gate/a1.json' ]"

# AC2: no package import in the edits
newrepo; start_hook
step "cp web/src/b.ts web/src/copy.ts"
expect allowed 'edits that import no package are allowed' "$(input "$T")"
check 'that line is clean with no package' logq '.verdict == "clean" and (.packages | length) == 0'

# AC2: an agent type that is not a builder, even with a flagged run
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect allowed 'an agent type that is not a builder is allowed' "$(input "$T" Explore)"
check 'that line says not a builder' logq '.reason | test("not a builder")'
expect allowed 'an empty agent type (the main session) is allowed' "$(input "$T" "")"

# AC3: the gate never blocks on its own failure
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect allowed 'a transcript path that does not exist is allowed' "$(input "$TMP/missing.jsonl")"
check 'that line says why' logq '.reason | test("does not exist")'
expect allowed 'stdin that is not JSON is allowed' 'not json'
check 'that line says stdin is not JSON' logq '.reason | test("not a JSON object")'
expect allowed 'an empty transcript is allowed' "$(: > "$TMP/empty.jsonl"; input "$TMP/empty.jsonl")"
check 'that line says no line of the transcript parses' logq '.verdict == "unreadable" and (.reason | test("no line of the transcript parses"))'
mkdir -p "$TMP/nogit"
GIT_CEILING_DIRECTORIES="$TMP" expect allowed 'a cwd that is no git repo (the gate throws inside) is allowed' "$(input "$T" | jq -c --arg c "$TMP/nogit" '.cwd = $c')"
check 'that line says the gate failed' logq '.decision == "allow" and (.reason | test("the gate failed"))'
rm -f "$BASE"
expect allowed 'a missing baseline is allowed' "$(input "$T")"
check 'that line says the edit list is unknown' logq '.verdict == "unreadable" and (.reason | test("edit list unknown"))'
expect allowed 'a hand back with no agent_id is allowed' "$(input "$T" | jq -c 'del(.agent_id)')"
check 'that line says no usable agent_id, from the gate itself (not the measurement)' logq '.reason == "no usable agent_id" and .verdict == ""'
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
printf 'x' > "$MAIN/.git/lls-context7-gate"
expect allowed 'a state folder that is a file (the state cannot be recorded) allows, never traps' "$(input "$T")"
check 'that line is the measured flag, not a second hand back, and says it could not be recorded' logq '.verdict == "flag" and .overridden == false and .decision == "allow" and (.reason | test("could not be recorded"))'
rm -f "$MAIN/.git/lls-context7-gate"
printf 'x' > "$MAIN/.git/lls-context7-gate"
expect allowed 'a StructuredOutput call whose denial cannot be recorded is allowed' "$(input "$T" lls-implementer StructuredOutput)"
check 'that log line names StructuredOutput, not hand back' logq '.tool_name == "StructuredOutput" and (.reason | test("could not be recorded") and test("StructuredOutput call") and (test("hand back") | not))'
rm -f "$MAIN/.git/lls-context7-gate"
chmod 500 "$MAIN/.git"
expect allowed 'a state file that cannot be written allows instead of denying' "$(input "$T")"
chmod 700 "$MAIN/.git"
check 'that line is the measured flag and says it could not be recorded' logq '.verdict == "flag" and .overridden == false and (.reason | test("could not be recorded"))'
# the log cannot be written (scratch is a file): the decision was made, and any failure allows
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
rm -rf "$PROJ/scratch"; printf 'x' > "$PROJ/scratch"
run_hook "$(input "$T")"
check 'an unwritable log lets a flagged hand back through (fail open on any error)' bash -c "[ -z '$OUT' ] && [ '$STATUS' = 0 ]"
rm -f "$PROJ/scratch"
# per agent state: a denial for a1 does not make a2 a second hand back
newrepo; start_hook a1; start_hook a2
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'agent a1 first hand back is denied' "$(input "$T")"
expect refused 'agent a2 first hand back is denied too, its state is its own' "$(input "$T" | jq -c '.agent_id = "a2"')"
check 'that line is not overridden' logq '.agent_id == "a2" and .overridden == false and .decision == "deny"'
expect allowed 'agent a2 second hand back is allowed' "$(input "$T" | jq -c '.agent_id = "a2"')"

# the agent transcript path is derived when the input has none: <transcript_path minus .jsonl>/subagents/agent-<agent_id>.jsonl
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
mkdir -p "$TMP/sess/subagents"; cp "$T" "$TMP/sess/subagents/agent-a1.jsonl"
tuse m1 mcp__context7__query-docs '{"libraryId":"/x/y","query":"q"}' > "$TMP/sess.jsonl"
derived=$(input "$T" | jq -c --arg p "$TMP/sess.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')
expect refused 'without agent_transcript_path it reads the subagent transcript, not the main one (which holds context7 evidence)' "$derived"
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
cp "$T" "$TMP/sess/subagents/agent-a1.jsonl"
expect allowed 'without agent_transcript_path and with no derived file it allows and says why' "$(input "$T" | jq -c --arg p "$TMP/other.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')"
check 'that line says the transcript file does not exist' logq '.reason | test("does not exist")'
expect allowed 'without agent_transcript_path and without a derivable transcript_path it allows' "$(input "$T" | jq -c 'del(.agent_transcript_path) | del(.transcript_path)')"
check 'that line says there is no agent_transcript_path' logq '.reason | test("no agent_transcript_path")'
# transcript_path that already is the subagent transcript is used as is, never extended again
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
mkdir -p "$TMP/sess9/subagents"; cp "$T" "$TMP/sess9/subagents/agent-a1.jsonl"
expect refused 'a transcript_path that already ends in /subagents/agent-<id>.jsonl is read as is' "$(input "$T" | jq -c --arg p "$TMP/sess9/subagents/agent-a1.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')"

# a workflow builder's transcript lives under <transcript_path minus .jsonl>/subagents/workflows/<wf id>/agent-<agent_id>.jsonl
# (measured live 2026-11-30); its first line is the harness brief, and it ends with a StructuredOutput call. The fixture
# keeps that shape: the harness brief line, the builder's step, a StructuredOutput tool_use.
so_line() { jq -nc '{type:"assistant",isSidechain:true,agentId:"a1",message:{role:"assistant",content:[{type:"tool_use",id:"so1",name:"StructuredOutput",input:{summary:"done"},caller:{type:"direct"}}]}}'; }
wf_fixture() { # <dest file>: harness brief, the step in $T, the StructuredOutput call
  mkdir -p "$(dirname "$1")"
  { jq -nc '{type:"user",isSidechain:true,agentId:"a1",message:{role:"user",content:"[Workflow harness - computed task] The task text below was computed at runtime by a workflow script.\n  Hook test, no ticket. Create apps/web/src/probe.test.ts that imports vitest."}}'; cat "$T"; so_line; } > "$1"
}
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
WFD="$TMP/sessW/subagents/workflows/wf_6d6c58c8-71f"; wf_fixture "$WFD/agent-a1.jsonl"
wfin=$(input "$T" lls-implementer StructuredOutput | jq -c --arg p "$TMP/sessW.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')
expect refused 'a workflow builder StructuredOutput with a flag verdict is denied (transcript under subagents/workflows/*/)' "$wfin"
check 'that line is the measured flag, not unreadable' logq '.verdict == "flag" and .decision == "deny" and (.transcript | test("/subagents/workflows/wf_6d6c58c8-71f/agent-a1.jsonl$"))'
expect allowed 'the second StructuredOutput of that workflow builder is allowed' "$wfin"
check 'that line is logged overridden with the measured flag' logq '.overridden == true and .verdict == "flag"'
# zero matches: unreadable, allowed, and the log says the gate could not measure
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect allowed 'no transcript at any candidate path is allowed' "$(input "$T" lls-implementer StructuredOutput | jq -c --arg p "$TMP/sessNone.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')"
check 'that line says the gate could not measure' logq '.verdict == "unreadable" and (.reason | test("^the gate could not measure"))'
check 'that allowed call still marked the delivery' bash -c "[ -s '$MAIN/.git/lls-context7-gate/a1.json' ]"
# several matches: ambiguous, unreadable, allowed, never guessed
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
wf_fixture "$TMP/sessM/subagents/workflows/wf_one/agent-a1.jsonl"; wf_fixture "$TMP/sessM/subagents/workflows/wf_two/agent-a1.jsonl"
expect allowed 'two workflow transcripts for one agent id are ambiguous and allowed' "$(input "$T" lls-implementer StructuredOutput | jq -c --arg p "$TMP/sessM.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')"
check 'that line says the gate could not measure and why' logq '.verdict == "unreadable" and (.reason | test("^the gate could not measure")) and (.reason | test("2 workflow transcripts"))'
# the direct derived path wins over a workflow one
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
mkdir -p "$TMP/sessD/subagents"; cp "$T" "$TMP/sessD/subagents/agent-a1.jsonl"
{ cat "$T"; tuse c1 mcp__context7__query-docs '{"libraryId":"/x/y","query":"q"}'; tres c1 false "docs"; } > "$TMP/wfev.jsonl"; mkdir -p "$TMP/sessD/subagents/workflows/wf_z"; cp "$TMP/wfev.jsonl" "$TMP/sessD/subagents/workflows/wf_z/agent-a1.jsonl"
expect refused 'the direct derived transcript is preferred over a workflow one' "$(input "$T" | jq -c --arg p "$TMP/sessD.jsonl" 'del(.agent_transcript_path) | .transcript_path = $p')"

# library-facts.mjs, run as the SubagentStop hook, still deletes the baseline and logs
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
printf '%s' "$(input "$T" | jq -c '.hook_event_name = "SubagentStop" | .stop_hook_active = true')" | CLAUDE_PROJECT_DIR="$PROJ" node "$HERE/../../subagent-stop/library-facts.mjs" >/dev/null 2>&1
check 'library-facts.mjs still deletes the baseline when run as the hook' bash -c "[ ! -e '$BASE' ]"
check 'library-facts.mjs still logs one flag line' bash -c "tail -n 1 '$PROJ/scratch/hooks/library-facts.jsonl' | jq -e '.verdict == \"flag\"'"

# the measurement module fails to load (a syntax error, or the file is gone): logged and allowed, never a crash
for how in broken missing; do
  BC="$TMP/bc-$how"; mkdir -p "$BC/handback" "$BC/subagent-stop"
  cp "$HOOK" "$BC/handback/context7-gate.mjs"
  [ "$how" = broken ] && printf 'export function evaluate( {\n' > "$BC/subagent-stop/library-facts.mjs"
  rm -f "$LOG"; STATUS=0
  OUT=$(printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$BC/handback/context7-gate.mjs" 2>/dev/null) || STATUS=$?
  check "a $how library-facts.mjs: exit 0, no output, one log line saying the gate could not load it" bash -c "[ '$STATUS' = 0 ] && [ -z '$OUT' ] && [ \"\$(wc -l < '$LOG' | tr -d ' ')\" = 1 ] && tail -n 1 '$LOG' | jq -e '.decision == \"allow\" and (.reason | test(\"the gate failed\"))'"
done

# AC4: wiring
reg=$(jq -r '.hooks.PreToolUse[]? | select(.matcher == "SubagentHandback|StructuredOutput") | .hooks[] | select(.command == "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-use/handback/context7-gate.mjs\"") | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the gate as a PreToolUse entry matched on SubagentHandback|StructuredOutput" || { echo "FAIL  settings.json does not register context7-gate.mjs on SubagentHandback|StructuredOutput"; fails=$((fails + 1)); }
for ev in SubagentStart SubagentStop; do
  m=$(jq -r --arg e "$ev" '.hooks[$e][]? | select(.hooks[]?.command | test("edit-baseline|library-facts")) | .matcher' "$ROOT/.claude/settings.json" 2>/dev/null)
  [ "$m" = 'lls-implementer|lls-ui-builder|lls-story-drafter' ] && echo "ok    $ev matcher covers all three builders" || { echo "FAIL  $ev matcher is '$m', wanted all three builders"; fails=$((fails + 1)); }
done
grep -qF 'bash .claude/hooks/pre-tool-use/handback/context7-gate.test.sh' "$ROOT/.github/workflows/ci.yml" && echo "ok    ci.yml runs this test" || { echo "FAIL  ci.yml does not run this test"; fails=$((fails + 1)); }
grep -qF 'bash .claude/hooks/pre-tool-use/handback/context7-gate.test.sh' "$ROOT/.claude/skills/ci-local/ci-local.sh" && echo "ok    ci-local.sh runs this test" || { echo "FAIL  ci-local.sh does not run this test"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
