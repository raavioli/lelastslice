#!/bin/bash
# Test for .claude/hooks/subagent-stop/library-facts.mjs. The hook is OBSERVE ONLY: it reads a builder's
# transcript when the builder stops, logs one JSON line to $CLAUDE_PROJECT_DIR/scratch/hooks/library-facts.jsonl,
# prints nothing and exits 0. So here "refused" means the logged verdict is flag or unreadable, "allowed"
# means clean, and every case also asserts exit 0 and empty stdout (the hook blocks nothing).
# The edited files are MEASURED, not parsed from commands: the SubagentStart hook
# (.claude/hooks/subagent-start/edit-baseline.mjs) records a baseline, the builder's edits are made for real in a
# temporary git repo with a linked worktree (the layout of a real lane: the worktree under the primary
# checkout), and the stop hook compares. The hook input names the PRIMARY checkout as cwd, as Claude Code does.
# Real transcripts (.claude/hooks/subagent-stop/fixtures/transcripts/) are projections of three real subagent
# transcripts under ~/.claude/projects/-Users-luceferin-dev-lelastslice/, made by one jq command that keeps only
# assistant lines and, in each, only tool_use blocks with their name and input:
#   jq -c 'select(.type=="assistant") | {type:"assistant", message:{content:[.message.content[]? | select(.type=="tool_use") | {type,name,input}]}} | select(.message.content|length>0)' <source>
#   flag-lls-5.3.jsonl      <- 8a704750-0661-4b0c-af3c-2215165da378/subagents/agent-a47d79453abe86a82.jsonl
#   clean-context7.jsonl    <- 5d1c8dde-4e8a-4d01-ac4d-86a67c7c0c10/subagents/agent-a345c8ef4d43e496a.jsonl
#   clean-markdown.jsonl    <- 5d1c8dde-4e8a-4d01-ac4d-86a67c7c0c10/subagents/agent-ad694317e61cfb9d1.jsonl
# fixtures/trees/ holds the files those runs edited as git held them (lls-5.3 at 9c68f74, iso-spike at a3b93f5);
# a case commits one into the temporary repo and edits the files there. A line is appended to each real transcript
# that names the worktree, because the hook only attributes a checkout the transcript names.
# Run: bash .claude/hooks/subagent-stop/library-facts.test.sh
HERE="$(cd "$(dirname "$0")" && pwd)"
HOOK="$HERE/library-facts.mjs"
START="$HERE/../subagent-start/edit-baseline.mjs"
FX="$HERE/fixtures"
ROOT="$(cd "$HERE/../../.." && pwd)"
command -v jq >/dev/null || { echo "FAIL  jq is not installed, the hook cannot be tested"; exit 1; }
command -v node >/dev/null || { echo "FAIL  node is not installed, the hook cannot be tested"; exit 1; }
command -v git >/dev/null || { echo "FAIL  git is not installed, the hook cannot be tested"; exit 1; }
fails=0
TMP=$(mktemp -d "${TMPDIR:-/tmp}/library-facts-test.XXXX"); TMP=$(cd "$TMP" && pwd -P)
trap 'rm -rf "$TMP"' EXIT
PROJ="$TMP/proj"; LOG="$PROJ/scratch/hooks/library-facts.jsonl"; mkdir -p "$PROJ"
N=0

G() { git -c user.name=t -c user.email=t@t -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
# tline <tool name> <input JSON>: one assistant transcript line holding one tool_use block
tline() { jq -nc --arg n "$1" --argjson i "$2" '{type:"assistant",message:{content:[{type:"tool_use",name:$n,input:$i}]}}'; }
# tuse <id> <tool name> <input JSON>, tres <id> <is_error> <text>: a tool call with an id, and its result line
tuse() { jq -nc --arg id "$1" --arg n "$2" --argjson i "$3" '{type:"assistant",message:{content:[{type:"tool_use",id:$id,name:$n,input:$i}]}}'; }
tres() { jq -nc --arg id "$1" --argjson e "$2" --arg t "$3" '{type:"user",message:{content:[{type:"tool_result",tool_use_id:$id,is_error:$e,content:$t}]}}'; }
bash_line() { tline Bash "$(jq -nc --arg c "$1" '{command:$c}')"; }
# newrepo [tree dir]: a fresh repo in $MAIN with a linked worktree in $WT (under it, as a real lane is), both clean
newrepo() {
  N=$((N + 1)); MAIN="$TMP/r$N"; mkdir -p "$MAIN/web/src" "$MAIN/ws/crate/src"; MAIN=$(cd "$MAIN" && pwd -P)
  printf '.claude/worktrees/\nscratch/\n' > "$MAIN/.gitignore"
  printf '{"name":"web","devDependencies":{"vitest":"^5.0.5","@lelastslice/course-format":"workspace:*"}}\n' > "$MAIN/web/package.json"
  printf "import { it } from 'vitest'\nit('x', () => {})\n" > "$MAIN/web/src/a.test.ts"
  printf "export const a = 1\n" > "$MAIN/web/src/plain.ts"
  printf "export const b = 1\n" > "$MAIN/web/src/b.ts"
  printf '[workspace]\nmembers=["crate"]\n[workspace.dependencies]\nlocal-lib = { path = "../local-lib" }\n' > "$MAIN/ws/Cargo.toml"
  printf '[package]\nname="crate"\n[dependencies]\nsea-orm = "2"\nlocal-lib.workspace = true\n[dev-dependencies]\nserde_json = "1"\n' > "$MAIN/ws/crate/Cargo.toml"
  printf 'use std::fmt;\n' > "$MAIN/ws/crate/src/lib.rs"
  [ -n "$1" ] && cp -R "$1/." "$MAIN/"
  G -C "$MAIN" init -q -b main && G -C "$MAIN" add -A && G -C "$MAIN" commit -q -m base || echo "FAIL  fixture repo could not be made"
  G -C "$MAIN" worktree add -q -b lane "$MAIN/.claude/worktrees/lane" || echo "FAIL  fixture worktree could not be made"
  WT=$(cd "$MAIN/.claude/worktrees/lane" && pwd -P)
  BASE="$MAIN/.git/lls-edit-baseline/a1.json"
}
# start_hook [agent id]: the SubagentStart input, cwd the primary checkout
start_hook() { jq -nc --arg c "$MAIN" --arg a "${1-a1}" '{session_id:"s1",hook_event_name:"SubagentStart",agent_id:$a,agent_type:"lls-implementer",cwd:$c}' | node "$START" >/dev/null 2>&1; }
# input <transcript path> [agent_type]: the stdin Claude Code sends a SubagentStop hook, cwd the primary checkout
input() { jq -nc --arg t "$1" --arg a "${2-lls-implementer}" --arg c "${MAIN-$PROJ}" '{session_id:"s1",cwd:$c,hook_event_name:"SubagentStop",stop_hook_active:false,agent_id:"a1",agent_type:$a,agent_transcript_path:$t,last_assistant_message:"done"}'; }
# run_hook <stdin>: runs the hook, leaves its stdout in $OUT, its exit in $STATUS and the logged verdict in $VERDICT
run_hook() {
  rm -f "$LOG"; STATUS=0
  OUT=$(printf '%s' "$1" | HOME="${FAKEHOME-$HOME}" CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" 2>/dev/null) || STATUS=$?
  VERDICT=none
  if [ -s "$LOG" ]; then VERDICT=$(tail -n 1 "$LOG" | jq -r '.verdict // "none"' 2>/dev/null); fi
}
# expect <refused|allowed> <label> <raw stdin>
expect() {
  local want=$1 label=$2 stdin=$3 got
  run_hook "$stdin"
  case $VERDICT in flag|unreadable) got=refused ;; clean) got=allowed ;; *) got=none ;; esac
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got ($VERDICT):  $label"; fails=$((fails + 1)); fi
  # rule: observe only, the hook never prints a decision and always exits 0
  if [ "$STATUS" -ne 0 ] || [ -n "$OUT" ]; then echo "FAIL  the hook must exit 0 with no output, got exit $STATUS and output: $label"; fails=$((fails + 1)); fi
}
# logged <jq filter>: the filter applied to the last log line
logged() { tail -n 1 "$LOG" | jq -r "$1" 2>/dev/null; }
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok    $label"; else echo "FAIL  $label"; fails=$((fails + 1)); fi; }
edited_has() { tail -n 1 "$LOG" | jq -e --arg f "$1" '.edited | map(.file) | index($f) != null'; }
edited_lacks() { tail -n 1 "$LOG" | jq -e --arg f "$1" '.edited | map(.file) | index($f) == null'; }
# in_wt <command>: runs a builder command in the worktree and returns the transcript line that holds it
T=""
step() { (cd "$WT" && eval "$1") || echo "FAIL  fixture step failed: $1"; T="$TMP/t$N.jsonl"; bash_line "cd $WT && $1" > "$T"; }
# named <transcript>: a copy of a real transcript plus one line that names the worktree
named() { cp "$1" "$TMP/named$N.jsonl"; bash_line "cd $WT && true" >> "$TMP/named$N.jsonl"; echo "$TMP/named$N.jsonl"; }

# unknown shape: input the hook cannot read is logged unreadable, never clean
unset MAIN
expect refused 'unknown shape: stdin that is not JSON' 'not json'
printf 'this line is not json\n' > "$TMP/garbage.jsonl"
expect refused 'unknown shape: a transcript whose only line is not JSON' "$(input "$TMP/garbage.jsonl")"
expect refused 'unknown shape: a transcript path that does not exist' "$(input "$TMP/missing.jsonl")"
check 'that line says the transcript file does not exist' bash -c "tail -n 1 '$LOG' | jq -e '.reason | test(\"does not exist\")'"
expect refused 'unknown shape: no agent_transcript_path in the input' "$(jq -nc '{agent_id:"a1",agent_type:"lls-implementer"}')"
: > "$TMP/empty.jsonl"
expect refused 'unknown shape: an empty transcript' "$(input "$TMP/empty.jsonl")"

# the measured edited set
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a sed -i edit to a .ts file importing vitest with no evidence is flagged' "$(input "$T")"
check 'the sed -i file is in the edited set' edited_has "$WT/web/src/a.test.ts"
check 'the sed -i run left no baseline file behind' bash -c "[ ! -e '$BASE' ]"

newrepo; start_hook
step "cp web/src/b.ts web/src/copy.ts"
expect allowed 'a cp that creates an untracked file imports nothing, so it is clean' "$(input "$T")"
check 'the cp target is in the edited set' edited_has "$WT/web/src/copy.ts"

newrepo; start_hook
step "bash <<'EOS'
echo '// more' >> web/src/a.test.ts
EOS"
expect refused 'a heredoc fed to bash that appends to a vitest importing file is flagged' "$(input "$T")"
check 'the heredoc target is in the edited set' edited_has "$WT/web/src/a.test.ts"

newrepo; start_hook
step "mv web/src/plain.ts web/src/moved.ts"
expect allowed 'an mv is clean when the files import nothing' "$(input "$T")"
check 'the mv destination is in the edited set' edited_has "$WT/web/src/moved.ts"
check 'the mv source (now deleted) is in the edited set, not existing' bash -c "tail -n 1 '$LOG' | jq -e --arg f '$WT/web/src/plain.ts' '.edited | map(select(.file == \$f and .exists == false)) | length == 1'"

newrepo; echo '// dirty before' >> "$WT/web/src/a.test.ts"; start_hook
step "echo '// c' >> web/src/b.ts"
expect allowed 'a file already dirty at start and unchanged does not count' "$(input "$T")"
check 'the dirty and unchanged file is not in the edited set' edited_lacks "$WT/web/src/a.test.ts"
check 'the file the builder did change is in the set' edited_has "$WT/web/src/b.ts"

newrepo; echo '// dirty before' >> "$WT/web/src/a.test.ts"; start_hook
step "echo '// again' >> web/src/a.test.ts"
expect refused 'a file already dirty at start and changed again counts' "$(input "$T")"
check 'the dirty and changed file is in the edited set' edited_has "$WT/web/src/a.test.ts"

newrepo; echo '// dirty before' >> "$WT/web/src/a.test.ts"; start_hook
step "git checkout -q -- web/src/a.test.ts"
expect refused 'a file dirty at start and reverted to clean counts' "$(input "$T")"
check 'the reverted file is in the edited set' edited_has "$WT/web/src/a.test.ts"

newrepo; start_hook
step "printf 'export const n = 1\n' > web/src/new.ts"
expect allowed 'a new untracked file with no imports is clean' "$(input "$T")"
check 'the new untracked file is in the edited set' edited_has "$WT/web/src/new.ts"

newrepo; start_hook
step "echo '// c' >> web/src/a.test.ts && printf 'export const q = 1\n' > web/src/new2.ts && git add web/src/new2.ts && git -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m run"
expect refused 'a commit made during the run still reports its files' "$(input "$T")"
check 'the committed edit is in the edited set' edited_has "$WT/web/src/a.test.ts"
check 'the file added and committed in the run is in the edited set' edited_has "$WT/web/src/new2.ts"

newrepo; start_hook
step "git mv web/src/plain.ts web/src/renamed.ts && git -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -m mv"
expect allowed 'a rename committed during the run reports the old and the new name' "$(input "$T")"
check 'the new name of the committed rename is in the edited set' edited_has "$WT/web/src/renamed.ts"
check 'the old name of the committed rename is in the edited set' edited_has "$WT/web/src/plain.ts"

# attribution: only a checkout the transcript names
newrepo; start_hook
echo '// c' >> "$MAIN/web/src/b.ts"
T="$TMP/t$N.jsonl"; bash_line "cd $WT && true" > "$T"
expect allowed 'a change in the primary checkout, which the transcript never names (it names the worktree under it), is ignored' "$(input "$T")"
check 'that run lists no edited file' bash -c "tail -n 1 '$LOG' | jq -e '(.edited | length) == 0 and .unknown_targets == 0'"
newrepo; start_hook
echo '// c' >> "$WT/web/src/b.ts"
T="$TMP/t$N.jsonl"; bash_line "cd $MAIN && true" > "$T"
expect allowed 'a change in the worktree, which the transcript never names, is ignored' "$(input "$T")"
check 'that run lists no edited file either' bash -c "tail -n 1 '$LOG' | jq -e '(.edited | length) == 0'"
newrepo; start_hook
echo '// c' >> "$MAIN/web/src/b.ts"
T="$TMP/t$N.jsonl"; bash_line "cd ${MAIN}-old && true" > "$T"
expect allowed 'a path that only starts with the checkout root (root-old) does not name it' "$(input "$T")"
check 'that run lists no edited file too' bash -c "tail -n 1 '$LOG' | jq -e '(.edited | length) == 0'"
newrepo; start_hook
echo '// c' >> "$MAIN/web/src/b.ts"
T="$TMP/t$N.jsonl"; bash_line "cd $MAIN && true" > "$T"
expect allowed 'a change in the primary checkout the transcript does name is the builder edit' "$(input "$T")"
check 'that primary change is in the edited set' edited_has "$MAIN/web/src/b.ts"

# fail closed: no readable baseline means the edit list is unknown, never clean
newrepo
T="$TMP/t$N.jsonl"; bash_line "cd $WT && echo hi" > "$T"
expect refused 'unknown shape: a missing baseline file means the edit list is unknown, never clean' "$(input "$T")"
check 'that line counts one unknown edit target and says so' bash -c "tail -n 1 '$LOG' | jq -e '.unknown_targets == 1 and (.reason | test(\"unknown\"))'"
newrepo; mkdir -p "$MAIN/.git/lls-edit-baseline"; printf 'not json' > "$BASE"
expect refused 'a baseline file that is not JSON means the edit list is unknown' "$(input "$T")"
check 'the unreadable baseline file is deleted too' bash -c "[ ! -e '$BASE' ]"
newrepo; start_hook
check 'the start hook wrote the baseline file' bash -c "[ -s '$BASE' ]"
step "echo hi"
run_hook "$(input "$T")"
check 'the baseline file is deleted after the stop' bash -c "[ ! -e '$BASE' ]"
newrepo; start_hook; step "echo hi"
expect refused 'a stop with a cwd that is no git repo means the edit list is unknown' "$(jq -nc --arg t "$T" --arg c "$TMP" '{agent_id:"a1",agent_type:"lls-implementer",cwd:$c,agent_transcript_path:$t}')"

# the real transcripts, with the edits made for real
newrepo "$FX/trees/lls-5.3"; start_hook
echo '// c' >> "$WT/server/src/auth/mod.rs"; echo '// c' >> "$WT/apps/web/src/auth/webauthn.ts"
R53=$(named "$FX/transcripts/flag-lls-5.3.jsonl"); cp "$MAIN/.git/lls-edit-baseline/a1.json" "$TMP/base53.json"
expect refused 'the real LLS-5.3 builder run is flagged' "$(input "$R53")"
check 'the flag line names the agent type, id and the two edited files' bash -c "
  tail -n 1 '$LOG' | jq -e '.agent_type == \"lls-implementer\" and .agent_id == \"a1\" and .lines_read == 49
    and ([.edited[] | .file] | sort) == [\"$WT/apps/web/src/auth/webauthn.ts\", \"$WT/server/src/auth/mod.rs\"]'"
check 'the flag line lists axum from Cargo.toml and @simplewebauthn/browser from package.json' bash -c "
  tail -n 1 '$LOG' | jq -e '([.packages[].name] | index(\"axum\")) != null and ([.packages[].name] | index(\"@simplewebauthn/browser\")) != null'"
check 'the flag line carries a date and zero evidence counts' bash -c "
  tail -n 1 '$LOG' | jq -e '(.date | test(\"^20[0-9][0-9]-\")) and .evidence.context7 == 0 and .evidence.node_modules == 0 and .evidence.cargo_registry == 0 and (.evidence | has(\"bash_read\") | not)'"
# evidence: the flag run plus one line of evidence of each kind (the baseline is restored for each run)
ev() { local label=$1 want=$2; shift 2; cp "$R53" "$TMP/plus.jsonl"; "$@" >> "$TMP/plus.jsonl"; mkdir -p "$MAIN/.git/lls-edit-baseline"; cp "$TMP/base53.json" "$BASE"; expect "$want" "$label" "$(input "$TMP/plus.jsonl")"; }
NMF="$TMP/nm/node_modules/vitest/dist/index.d.ts"; mkdir -p "$(dirname "$NMF")"; echo 'export {}' > "$NMF"
ev 'the flag run plus a Read of an existing file under node_modules/vitest/ is clean' allowed tline Read "$(jq -nc --arg p "$NMF" '{file_path:$p}')"
check 'that line counts one node_modules read' bash -c "tail -n 1 '$LOG' | jq -e '.evidence.node_modules == 1 and (.packages | length) > 0'"
FH="$TMP/fh"; FAKEHOME="$FH"; mkdir -p "$FH"
CR="$FH/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"
ev 'the flag run plus a Read in the cargo registry source under the real HOME is clean' allowed tline Read "$(jq -nc --arg p "$CR" '{file_path:$p}')"
ev 'the flag run plus a Read of ~/.cargo/registry/src is clean (a leading ~ is HOME)' allowed tline Read '{"file_path":"~/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"}'
ev 'the flag run plus a Grep with a path under node_modules/@simplewebauthn/browser is clean' allowed tline Grep '{"pattern":"startAuthentication","path":"/w/node_modules/@simplewebauthn/browser"}'
ev 'the flag run plus a Grep with a path inside a pnpm store package is clean' allowed tline Grep '{"pattern":"x","path":"/w/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist"}'
ev 'the flag run plus a Read of a relative node_modules/vitest path is clean' allowed tline Read '{"file_path":"node_modules/vitest/package.json"}'
ev 'the flag run plus a Grep over the cargo registry source is clean' allowed tline Grep "$(jq -nc --arg p "$FH/.cargo/registry/src/index.crates.io-1/axum-0.8.9" '{pattern:"fn route",path:$p}')"
ev 'a Grep whose glob names node_modules/vitest/ is not evidence (glob is ignored)' refused tline Grep '{"pattern":"x","path":"/w/web","glob":"**/node_modules/vitest/**/*.d.ts"}'
ev 'a Grep whose negated glob excludes node_modules is not evidence' refused tline Grep '{"pattern":"useState","path":"/w/web/src","glob":"!**/node_modules/react/**"}'
ev 'a Grep whose regex mentions node_modules is not evidence' refused tline Grep '{"pattern":"node_modules/react/","path":"/w/web/src"}'
ev 'a Glob of node_modules/vitest/ is never evidence' refused tline Glob '{"pattern":"/w/node_modules/vitest/**/*.d.ts"}'
ev 'a Glob with a path inside node_modules/vitest/ is never evidence' refused tline Glob '{"pattern":"*.ts","path":"/w/node_modules/vitest"}'
ev 'a Glob of the cargo registry is never evidence' refused tline Glob "$(jq -nc --arg p "$FH/.cargo/registry/src/*/axum-*/src/*.rs" '{pattern:$p}')"
ev 'a Grep with a wildcard where the package name goes is not evidence' refused tline Grep '{"pattern":"x","path":"/w/node_modules/*/dist"}'
ev 'a Read of node_modules/.modules.yaml (directly under node_modules) is not evidence' refused tline Read '{"file_path":"/w/node_modules/.modules.yaml"}'
ev 'a Read of node_modules/.package-lock.json is not evidence' refused tline Read '{"file_path":"/w/node_modules/.package-lock.json"}'
ev 'a Grep of node_modules/.cache is not evidence' refused tline Grep '{"pattern":"x","path":"/w/node_modules/.cache"}'
ev 'a Read under node_modules/.vite is not evidence' refused tline Read '{"file_path":"/w/node_modules/.vite/deps/vitest.js"}'
ev 'a Read of a bare node_modules/@scope (no package) is not evidence' refused tline Read '{"file_path":"/w/node_modules/@simplewebauthn"}'
ev 'a Read of my_node_modules/vitest is not evidence' refused tline Read '{"file_path":"/w/my_node_modules/vitest/index.js"}'
ev 'a Read that climbs out of the package with .. is not evidence' refused tline Read '{"file_path":"/w/node_modules/vitest/../../src/a.ts"}'
ev 'a Read under a path that merely contains my.cargo/registry is not evidence' refused tline Read "$(jq -nc --arg p "$FH/my.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs" '{file_path:$p}')"
ev 'a Read of a cargo registry under another HOME is not evidence' refused tline Read '{"file_path":"/Users/other/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"}'
ev 'a Read of the registry index folder with no crate is not evidence' refused tline Read "$(jq -nc --arg p "$FH/.cargo/registry/src/index.crates.io-1" '{file_path:$p}')"
ev 'a Read of the cargo registry cache (not src) is not evidence' refused tline Read "$(jq -nc --arg p "$FH/.cargo/registry/cache/index.crates.io-1/axum-0.8.9.crate" '{file_path:$p}')"
ev 'a Bash sed -n over node_modules is not evidence' refused bash_line 'sed -n 1,40p node_modules/@simplewebauthn/browser/dist/index.d.ts'
ev 'a Bash rg over node_modules is not evidence' refused bash_line 'rg -n "startAuthentication" /w/node_modules/@simplewebauthn/browser/'
ev 'a Bash cat of installed source is not evidence' refused bash_line 'cat node_modules/react/README.md'
ev 'false evidence: grep over web/package.json that mentions node_modules/react/' refused bash_line 'grep -n "node_modules/react/" web/package.json'
ev 'false evidence: rg whose negated glob excludes node_modules/react/' refused bash_line 'rg -n useState web/src --glob "!**/node_modules/react/**"'
ev 'false evidence: a pipe into grep that mentions node_modules/react/' refused bash_line 'cat web/src/a.ts | grep node_modules/react/'
ev 'false evidence: a comment word then a cat of node_modules/react' refused bash_line 'pnpm test # then; cat node_modules/react/README.md'
ev 'false evidence: a malformed heredoc holding grep x node_modules/react/index.js' refused bash_line "cat <<EOF>out
grep x node_modules/react/index.js
EOF"
ev 'the flag run plus one query-docs call is clean' allowed tline mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'
ev 'the flag run plus one resolve-library-id call is clean' allowed tline mcp__context7__resolve-library-id '{"libraryName":"axum","query":"x"}'
ev 'a Read of node_modules/.bin is not evidence' refused tline Read '{"file_path":"/work/web/node_modules/.bin/vitest"}'
ev 'an ls of node_modules is not evidence' refused bash_line 'ls node_modules/vitest/'
# a Read that failed is not evidence: its tool_result is an error, or says the file does not exist
rd_ok() { tuse r1 Read '{"file_path":"/work/web/node_modules/vitest/dist/index.d.ts"}'; tres r1 false 'export {}'; }
rd_err() { tuse r1 Read '{"file_path":"/work/web/node_modules/vitest/dist/index.d.ts"}'; tres r1 true 'EISDIR: illegal operation on a directory, read'; }
rd_missing() { tuse r1 Read '{"file_path":"/work/web/node_modules/vitest/dist/index.d.ts"}'; tres r1 false 'File does not exist. Note: your current working directory is /w.'; }
rd_other() { tuse r1 Read '{"file_path":"/work/web/node_modules/vitest/dist/index.d.ts"}'; tuse r2 Read '{"file_path":"/work/web/node_modules/vitest/package.json"}'; tres r1 true 'File does not exist.'; tres r2 false '{}'; }
ev 'control: a Read whose result succeeded is clean' allowed rd_ok
ev 'a Read whose result is an error (is_error true) is not evidence' refused rd_err
ev 'a Read whose result says the file does not exist is not evidence' refused rd_missing
ev 'a failed Read does not cancel a successful Read of another call' allowed rd_other
# a Read under node_modules counts only when its realpath is also inside an installed package. SY mimics pnpm:
# a first party package linked into a node_modules, and an external package linked to the .pnpm store
SY="$TMP/sy"
mkdir -p "$SY/packages/course-format/src" "$SY/apps/web/node_modules/@lelastslice" "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist"
echo 'export {}' > "$SY/packages/course-format/src/index.ts"; echo 'export {}' > "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js"
ln -s ../../../../packages/course-format "$SY/apps/web/node_modules/@lelastslice/course-format"
ln -s ../../../node_modules/.pnpm/vitest@5.0.5/node_modules/vitest "$SY/apps/web/node_modules/vitest"
ev 'a Read through a node_modules symlink to first party source is not evidence' refused tline Read "$(jq -nc --arg p "$SY/apps/web/node_modules/@lelastslice/course-format/src/index.ts" '{file_path:$p}')"
ev 'a Grep whose path is a node_modules symlink to first party source is not evidence' refused tline Grep "$(jq -nc --arg p "$SY/apps/web/node_modules/@lelastslice/course-format" '{pattern:"x",path:$p}')"
ev 'a Read through a node_modules symlink to an external pnpm store package is clean' allowed tline Read "$(jq -nc --arg p "$SY/apps/web/node_modules/vitest/dist/index.js" '{file_path:$p}')"
ev 'a Read of the pnpm store path node_modules/.pnpm/<x>/node_modules/<name> is clean' allowed tline Read "$(jq -nc --arg p "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js" '{file_path:$p}')"
# a Grep whose result is an error is not evidence either (the same rule as Read)
gr_ok() { tuse g1 Grep '{"pattern":"x","path":"/work/web/node_modules/vitest"}'; tres g1 false 'dist/index.js:1:x'; }
gr_err() { tuse g1 Grep '{"pattern":"x","path":"/work/web/node_modules/vitest"}'; tres g1 true 'ripgrep: No such file or directory (os error 2)'; }
ev 'control: a Grep whose result succeeded is clean' allowed gr_ok
ev 'a Grep whose result is an error (is_error true) is not evidence' refused gr_err
# a relative path is resolved against the hook input cwd, then the same normalised and realpath rule applies
RS="$MAIN/scratch/sy"; mkdir -p "$RS/apps/web/node_modules/@lelastslice" "$RS/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist" "$RS/packages/course-format"
echo 'export {}' > "$RS/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js"
ln -s ../../../../packages/course-format "$RS/apps/web/node_modules/@lelastslice/course-format"
ln -s ../../../node_modules/.pnpm/vitest@5.0.5/node_modules/vitest "$RS/apps/web/node_modules/vitest"
ev 'a relative Grep path through a workspace link to first party source is not evidence' refused tline Grep '{"pattern":"x","path":"scratch/sy/apps/web/node_modules/@lelastslice/course-format"}'
ev 'a relative Read path through a workspace link to first party source is not evidence' refused tline Read '{"file_path":"scratch/sy/apps/web/node_modules/@lelastslice/course-format/package.json"}'
ev 'a relative Grep path into a real (pnpm store) package is clean' allowed tline Grep '{"pattern":"x","path":"scratch/sy/apps/web/node_modules/vitest/dist"}'
ev 'a relative path that climbs out of the package with .. is not evidence' refused tline Grep '{"pattern":"x","path":"scratch/sy/apps/web/node_modules/vitest/../../src"}'
unset FAKEHOME

newrepo "$FX/trees/iso-spike"; start_hook
echo '// c' >> "$WT/apps/web/src/iso/IsoCampus.tsx"
expect allowed 'the real run with mcp__context7__ calls is clean' "$(input "$(named "$FX/transcripts/clean-context7.jsonl")" general-purpose)"
check 'that clean line counts the context7 calls and still lists react' bash -c "
  tail -n 1 '$LOG' | jq -e '.evidence.context7 >= 1 and ([.packages[].name] | index(\"react\")) != null'"

newrepo; start_hook
mkdir -p "$WT/docs"; printf '# erd\n' > "$WT/docs/erd.md"
expect allowed 'the real Markdown only run is clean' "$(input "$(named "$FX/transcripts/clean-markdown.jsonl")" general-purpose)"
check 'the Markdown run lists docs/erd.md and no packages' bash -c "
  tail -n 1 '$LOG' | jq -e '(.edited | map(.file) | index(\"$WT/docs/erd.md\")) != null and (.packages | length) == 0'"

# refs, not only HEAD: edits that leave no working tree change
newrepo; G -C "$MAIN" branch side; start_hook
step "git checkout -q side && echo '// c' >> web/src/a.test.ts && git -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m x && git checkout -q lane"
expect refused 'a commit on a branch that is not checked out at stop is measured' "$(input "$T")"
check 'the file committed on that branch is in the edited set, under the primary (no checkout holds the branch)' edited_has "$MAIN/web/src/a.test.ts"

newrepo; start_hook
step "echo '// c' >> web/src/a.test.ts && git stash -q"
expect refused 'an edit that was stashed is measured' "$(input "$T")"
check 'the stashed file is in the edited set, under the primary (no checkout holds refs/stash)' edited_has "$MAIN/web/src/a.test.ts"

newrepo; printf '// other\n' >> "$MAIN/web/src/b.ts"; G -C "$MAIN" stash push -q -m other; start_hook
step "echo '// c' >> web/src/a.test.ts && git stash -q"
expect refused 'a stash made when another stash already existed (refs/stash moved) is measured' "$(input "$T")"
check 'the file of the moved stash is in the edited set' edited_has "$MAIN/web/src/a.test.ts"

newrepo; start_hook
step "printf \"import { it } from 'vitest'\n\" > web/src/zz.ts && git stash -u -q"
expect refused 'an untracked file that was stashed (the stash untracked parent) is measured' "$(input "$T")"
check 'the stashed untracked file is in the edited set' edited_has "$MAIN/web/src/zz.ts"

newrepo; start_hook
step "git worktree add -q -b newlane $TMP/nl$N && echo '// c' >> $TMP/nl$N/web/src/a.test.ts && git -C $TMP/nl$N -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m c"
expect refused 'a worktree added during the run, with a commit on its new branch, is measured' "$(input "$T")"
check 'the committed file is in the edited set, under the new worktree' edited_has "$TMP/nl$N/web/src/a.test.ts"

newrepo; start_hook
step "git worktree add -q -b newlane2 $TMP/nm$N && echo '// c' >> $TMP/nm$N/web/src/a.test.ts"
expect refused 'a worktree added during the run, with an uncommitted edit in it, is measured' "$(input "$T")"
check 'the uncommitted file is in the edited set, under the new worktree' edited_has "$TMP/nm$N/web/src/a.test.ts"

newrepo; G -C "$MAIN" worktree add -q -b lane2 "$TMP/l2$N"; start_hook
step "git worktree add -q -b gone $TMP/gw$N && echo '// c' >> $TMP/gw$N/web/src/a.test.ts && git -C $TMP/gw$N -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m c && git worktree remove --force $TMP/gw$N"
expect refused 'a worktree added and removed during the run, its commit kept on its branch, is measured' "$(input "$T")"
check 'the file is in the edited set, under the primary (no checkout holds the branch gone)' edited_has "$MAIN/web/src/a.test.ts"
newrepo; G -C "$MAIN" worktree add -q -b lane2 "$TMP/l2$N"; start_hook
T="$TMP/t$N.jsonl"; bash_line "cd $TMP/l2$N && true" > "$T"
(cd "$TMP/l2$N" && echo '// c' >> web/src/a.test.ts && G commit -q -a -m c && cd "$MAIN" && G worktree remove --force "$TMP/l2$N")
expect refused 'a checkout present only in the baseline, removed after a commit on its branch, is measured' "$(input "$T")"
check 'that committed file is in the edited set, under the removed checkout' edited_has "$TMP/l2$N/web/src/a.test.ts"
check 'it is no longer on disk and was read from the ref' bash -c "tail -n 1 '$LOG' | jq -e --arg f '$TMP/l2$N/web/src/a.test.ts' '.edited | map(select(.file == \$f and .exists == false and .read_from_ref == true)) | length == 1'"
check 'the package manifest of that file is reported under the removed checkout' bash -c "tail -n 1 '$LOG' | jq -e --arg m '$TMP/l2$N/web/package.json' '.packages | map(.manifest) | index(\$m) != null'"
check 'no temporary folder of the hook is left behind' bash -c "[ -z \"\$(ls -d '${TMPDIR:-/tmp}'/lls-library-facts-* 2>/dev/null)\" ]"

# a file found through a ref change is read from that ref's commit, never from the disk. web/src/b.ts starts WITHOUT
# an import, so a read of the disk after the edit has been undone finds nothing.
IMPV="echo \"import { it } from 'vitest'\" >> web/src/b.ts"
CM="git -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m x"
no_import_on_disk() { ! grep -q vitest "$1"; }
newrepo; start_hook
step "$IMPV && git stash -q"
expect refused 'an import added then stashed is flagged (read from the stash commit)' "$(input "$T")"
check 'the stashed file is in the edited set' edited_has "$MAIN/web/src/b.ts"
check 'control: the file on disk has no import, so a disk read would miss it' no_import_on_disk "$MAIN/web/src/b.ts"
check 'the line says it was read from the ref' bash -c "tail -n 1 '$LOG' | jq -e --arg f '$MAIN/web/src/b.ts' '.edited | map(select(.file == \$f and .read_from_ref == true)) | length == 1'"

newrepo; G -C "$MAIN" branch side; start_hook
step "git checkout -q side && $IMPV && $CM && git checkout -q lane"
expect refused 'an import added on another branch, then switched back, is flagged' "$(input "$T")"
check 'control: the file on disk has no import (branch lane)' no_import_on_disk "$WT/web/src/b.ts"
check 'the file committed on side is in the edited set' edited_has "$MAIN/web/src/b.ts"

newrepo; start_hook
step "$IMPV && $CM && printf 'export const b = 1\n' > web/src/b.ts"
expect refused 'an import committed, then overwritten on disk without it, is flagged' "$(input "$T")"
check 'control: the file on disk has no import (overwritten)' no_import_on_disk "$WT/web/src/b.ts"
check 'the overwritten file is in the edited set' edited_has "$WT/web/src/b.ts"

newrepo; start_hook
step "echo '// c' >> web/src/b.ts && $CM && $IMPV"
expect refused 'a file committed in the run and changed on disk since is read from the disk too' "$(input "$T")"

newrepo; start_hook
step "$IMPV && git stash -q && echo '// c' >> web/src/plain.ts && git stash -q"
expect refused 'two stashes in one run, the import in the older one, is flagged' "$(input "$T")"
check 'the file of the older stash is in the edited set' edited_has "$MAIN/web/src/b.ts"
check 'the file of the newer stash is in the edited set' edited_has "$MAIN/web/src/plain.ts"

newrepo; echo '// o' >> "$MAIN/web/src/plain.ts"; G -C "$MAIN" stash push -q -m before; start_hook
step "$IMPV && git stash -q"
expect refused 'a stash already there at the start is not measured, a new one on top of it is' "$(input "$T")"
check 'the pre-existing stash file is not in the edited set' edited_lacks "$MAIN/web/src/plain.ts"

newrepo; start_hook
step "git worktree add -q --detach $TMP/dw$N && echo \"import { it } from 'vitest'\" >> $TMP/dw$N/web/src/b.ts && git -C $TMP/dw$N -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m c"
expect refused 'a detached worktree added during the run, with the import committed there, is flagged' "$(input "$T")"
check 'the file committed in the detached checkout is in the edited set' edited_has "$TMP/dw$N/web/src/b.ts"

newrepo; start_hook
step "git checkout -q --orphan orph && $IMPV && $CM"
expect refused 'a new orphan branch (no merge base) is diffed from the primary baseline HEAD' "$(input "$T")"
check 'the orphan file is in the edited set' edited_has "$WT/web/src/b.ts"
check 'a file the orphan shares with the baseline HEAD is not in the edited set (no diff from the empty tree)' edited_lacks "$WT/web/src/plain.ts"

# a checkout recorded missing (prunable) at the start and re-added detached at the same path has its HEAD measured
newrepo; G -C "$MAIN" worktree add -q -b pw2 "$TMP/pr$N"; rm -rf "$TMP/pr$N"; start_hook
step "git worktree prune && git worktree add -q --detach $TMP/pr$N && echo \"import { it } from 'vitest'\" >> $TMP/pr$N/web/src/b.ts && git -C $TMP/pr$N -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m c"
expect refused 'a prunable checkout at the start, re-added detached at the same path, with the import committed there, is flagged' "$(input "$T")"
check 'the file committed in the re-added checkout is in the edited set' edited_has "$TMP/pr$N/web/src/b.ts"

# the index is read: a staged import that is no longer on disk, and a stash whose index commit holds it
newrepo; start_hook
step "$IMPV && git add web/src/b.ts && printf 'export const b = 1\n' > web/src/b.ts"
expect refused 'an import staged then overwritten on disk without it (status MM) is flagged' "$(input "$T")"
check 'control: the file on disk has no import (MM)' no_import_on_disk "$WT/web/src/b.ts"
check 'the MM file is in the edited set' edited_has "$WT/web/src/b.ts"
newrepo; start_hook
step "$IMPV && git add web/src/b.ts && rm web/src/b.ts"
expect refused 'an import staged then removed from disk is flagged' "$(input "$T")"
check 'the removed file is in the edited set, not existing' bash -c "tail -n 1 '$LOG' | jq -e --arg f '$WT/web/src/b.ts' '.edited | map(select(.file == \$f and .exists == false)) | length == 1'"
newrepo; start_hook
step "$IMPV && git add web/src/b.ts && printf 'export const b = 1\n' > web/src/b.ts && git stash -q"
expect refused 'a stash whose index commit holds the import (the stash tree does not) is flagged' "$(input "$T")"
check 'the stashed file is in the edited set' edited_has "$MAIN/web/src/b.ts"
newrepo; start_hook
step "$IMPV && git add web/src/b.ts && git stash push --staged -q"
expect refused 'control: git stash push --staged, the import in the stash tree, is flagged' "$(input "$T")"
newrepo; echo '// dirty' >> "$WT/web/src/b.ts"; G -C "$WT" add web/src/b.ts; start_hook
step "echo '// c' >> web/src/plain.ts"
expect allowed 'a file staged before the start and untouched since does not count' "$(input "$T")"
check 'the pre-staged file is not in the edited set' edited_lacks "$WT/web/src/b.ts"
# a file dirty at start can hide a staged import when the builder restores the disk copy byte for byte
newrepo; echo '// dirty' >> "$WT/web/src/b.ts"; start_hook
step "cp web/src/b.ts $TMP/keep$N && $IMPV && git add web/src/b.ts && cp $TMP/keep$N web/src/b.ts"
expect refused 'a file dirty at start, an import staged and the disk copy restored byte for byte (MM) is flagged' "$(input "$T")"
check 'control: the file on disk has no import (dirty at start, MM)' no_import_on_disk "$WT/web/src/b.ts"
check 'the dirty at start MM file is in the edited set' edited_has "$WT/web/src/b.ts"
newrepo; echo '// dirty' >> "$WT/web/src/b.ts"; G -C "$WT" add web/src/b.ts; start_hook
step "cp web/src/b.ts $TMP/keep$N && $IMPV && git add web/src/b.ts && cp $TMP/keep$N web/src/b.ts"
expect refused 'a file staged at start, a different import staged and the disk copy restored is flagged (index blob changed)' "$(input "$T")"

# the Cargo workspace = true search stops at the commit copy root: a Cargo.toml above the temp root is never taken
newrepo; start_hook
step "mkdir -p solo/src && printf '[package]\nname=\"solo\"\n[dependencies]\nlocal-lib.workspace = true\n' > solo/Cargo.toml && printf 'use local_lib::q;\n' > solo/src/lib.rs && git add solo && $CM"
TD="$TMP/tmps$N"; mkdir -p "$TD"; printf '[workspace.dependencies]\nlocal-lib = { path = "../local-lib" }\n' > "$TD/Cargo.toml"
rm -f "$LOG"; printf '%s' "$(input "$T")" | TMPDIR="$TD" CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'a stray Cargo.toml above the temp root with [workspace.dependencies] is not taken: local-lib is listed, verdict flag' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"flag\" and ([.packages[].name] | index(\"local-lib\")) != null'"

# the manifest tables the header names
newrepo; start_hook
step "printf '[package]\nname=\"crate\"\n[target.x86_64-pc-windows-gnu.dependencies]\nnix = \"1\"\n' > ws/crate/Cargo.toml && printf 'use nix::x;\n' > ws/crate/src/lib.rs"
expect refused 'a crate named in a [target.<cfg>.dependencies] table is listed and flagged' "$(input "$T")"
check 'that package is nix' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name]) == [\"nix\"]'"
newrepo; start_hook
step "printf '[package]\nname=\"crate\"\n[dependencies.tokio]\nversion = \"1\"\n' > ws/crate/Cargo.toml && printf 'use tokio::x;\n' > ws/crate/src/lib.rs"
expect refused 'a crate named in a [dependencies.<name>] sub table is listed and flagged' "$(input "$T")"
check 'that package is tokio' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name]) == [\"tokio\"]'"
newrepo; start_hook
step "printf '{\"peerDependencies\":{\"react\":\"1\"}}\n' > web/package.json && printf \"import r from 'react'\n\" > web/src/plain.ts"
expect refused 'a package named in peerDependencies is listed and flagged' "$(input "$T")"
check 'that package is react' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name]) == [\"react\"]'"
newrepo; start_hook
step "printf '{\"optionalDependencies\":{\"fsevents\":\"2\"}}\n' > web/package.json && printf \"import f from 'fsevents'\n\" > web/src/plain.ts"
expect refused 'a package named in optionalDependencies is listed and flagged' "$(input "$T")"
check 'that package is fsevents' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name]) == [\"fsevents\"]'"

# a manifest is searched only inside the commit: a package.json above the temporary copy is never taken
newrepo; start_hook
step "echo \"import { it } from 'vitest'\" > loose.ts && git add loose.ts && $CM"
TD="$TMP/tmpd$N"; mkdir -p "$TD"; printf '{"devDependencies":{"vitest":"1"}}\n' > "$TD/package.json"
rm -f "$LOG"; printf '%s' "$(input "$T")" | TMPDIR="$TD" CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'a loose.ts read from its commit finds no manifest in the commit, and none above the temp copy: clean' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"clean\" and (.packages | length) == 0 and (.edited | map(.file) | index(\"$WT/loose.ts\")) != null'"

# a git failure while measuring makes the edit list unknown, never clean
newrepo; start_hook; step "ls"; rm -f "$LOG"
SH="$TMP/failgit$N"; mkdir -p "$SH"; REAL_GIT=$(command -v git)
printf '#!/bin/bash\nfor a in "$@"; do [ "$a" = for-each-ref ] && exit 1; done\nexec "%s" "$@"\n' "$REAL_GIT" > "$SH/git"; chmod +x "$SH/git"
printf '%s' "$(input "$T")" | PATH="$SH:$PATH" CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'a failing git at stop (for-each-ref) logs unreadable, one unknown target, "git failed while measuring"' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"unreadable\" and .unknown_targets == 1 and (.reason | test(\"edit list unknown: git failed while measuring\"))'"
newrepo; start_hook; step "ls"; rm -f "$LOG"
printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'control: the same run with the real git is clean with no unknown target' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"clean\" and .unknown_targets == 0'"
newrepo; mkdir -p "$MAIN/.git/lls-edit-baseline"; printf '{"agent_id":"a1","checkouts":[],"refs":{}}' > "$BASE"
T="$TMP/t$N.jsonl"; bash_line "cd $WT && true" > "$T"
expect refused 'unknown shape: a baseline file without stashes means the edit list is unknown' "$(input "$T")"
check 'that line says the baseline has no stashes' bash -c "tail -n 1 '$LOG' | jq -e '.unknown_targets == 1 and (.reason | test(\"no stashes\"))'"

# attribution of ref changes: the checkout it was or is checked out in, or the primary root, must be named
newrepo; start_hook
G -C "$MAIN" update-ref refs/heads/main "$(G -C "$MAIN" commit-tree -p main -m x "main^{tree}")" 2>/dev/null
echo '// c' >> "$MAIN/web/src/b.ts"; G -C "$MAIN" -c core.hooksPath=/dev/null commit -q -a -m onmain
T="$TMP/t$N.jsonl"; bash_line "cd $WT && true" > "$T"
expect allowed 'a commit on main (checked out in the primary) is ignored when the transcript names only the worktree' "$(input "$T")"
check 'that run lists no edited file' bash -c "tail -n 1 '$LOG' | jq -e '(.edited | length) == 0'"
newrepo; start_hook
echo '// c' >> "$MAIN/web/src/b.ts"; G -C "$MAIN" -c core.hooksPath=/dev/null commit -q -a -m onmain
T="$TMP/t$N.jsonl"; bash_line "cd $MAIN && true" > "$T"
expect allowed 'a commit on main is measured when the transcript names the primary' "$(input "$T")"
check 'that committed file is in the edited set' edited_has "$MAIN/web/src/b.ts"
newrepo; start_hook
echo '// c' >> "$WT/web/src/b.ts"; G -C "$WT" -c core.hooksPath=/dev/null commit -q -a -m onlane
T="$TMP/t$N.jsonl"; bash_line "cd $MAIN && true" > "$T"
expect allowed 'a commit on the lane branch is measured when the transcript names only the primary checkout' "$(input "$T")"
check 'that committed file is in the edited set, under the worktree that holds the branch' edited_has "$WT/web/src/b.ts"
newrepo; echo '// c' >> "$WT/web/src/b.ts"; G -C "$WT" -c core.hooksPath=/dev/null commit -q -a -m ahead; start_hook
step "git checkout -q -b nb && echo '// c' >> web/src/a.test.ts && git -c user.name=t -c user.email=t@t -c core.hooksPath=/dev/null commit -q -a -m c"
expect refused 'a new branch is diffed from the nearest merge base of the baseline HEADs' "$(input "$T")"
check 'the file committed on the new branch is in the edited set' edited_has "$WT/web/src/a.test.ts"
check 'a file that only the older baseline HEAD lacks is not in the edited set' edited_lacks "$WT/web/src/b.ts"

newrepo; start_hook
echo '// c' >> "$MAIN/web/src/b.ts"; G -C "$MAIN" -c core.hooksPath=/dev/null commit -q -a -m onmain
T="$TMP/t$N.jsonl"; bash_line "echo nothing is named" > "$T"
expect allowed 'a ref change counts when the transcript names no checkout at all' "$(input "$T")"
check 'that committed file is in the edited set too' edited_has "$MAIN/web/src/b.ts"

# an unborn HEAD at the start: the first commit counts
N=$((N + 1)); MAIN="$TMP/r$N"; mkdir -p "$MAIN"; MAIN=$(cd "$MAIN" && pwd -P); G -C "$MAIN" init -q -b main; BASE="$MAIN/.git/lls-edit-baseline/a1.json"
start_hook
printf "export const q = 1\n" > "$MAIN/q.ts"; G -C "$MAIN" add q.ts; G -C "$MAIN" -c core.hooksPath=/dev/null commit -q -m first
T="$TMP/t$N.jsonl"; bash_line "cd $MAIN && true" > "$T"
expect allowed 'a repo whose HEAD was unborn at the start: the first commit counts' "$(input "$T")"
check 'the first commit file is in the edited set' edited_has "$MAIN/q.ts"

# path spelling: realpaths
newrepo; start_hook
echo '// c' >> "$WT/web/src/a.test.ts"
ln -s "$TMP" "$TMP/lnk$N"
T="$TMP/t$N.jsonl"; bash_line "cd $TMP/lnk$N/r$N/.claude/worktrees/lane && true" > "$T"
expect refused 'a checkout named through a symlinked spelling of its path is attributed' "$(input "$T")"
check 'that edit is in the edited set' edited_has "$WT/web/src/a.test.ts"
newrepo; start_hook
echo '// c' >> "$WT/web/src/a.test.ts"
T="$TMP/t$N.jsonl"; bash_line "cd ~/r$N/.claude/worktrees/lane && true" > "$T"
FAKEHOME="$TMP" expect refused 'a checkout named with a ~ spelling is attributed' "$(input "$T")"
check 'that edit is in the edited set too' edited_has "$WT/web/src/a.test.ts"
case $MAIN in
  /private/var/*)
    newrepo; start_hook
    echo '// c' >> "$WT/web/src/a.test.ts"
    T="$TMP/t$N.jsonl"; bash_line "cd ${WT#/private} && true" > "$T"
    expect refused 'a checkout named as /var instead of /private/var is attributed' "$(input "$T")" ;;
esac
newrepo; start_hook
echo '// c' >> "$WT/web/src/a.test.ts"
T="$TMP/t$N.jsonl"; bash_line "cd ${WT}x && true" > "$T"
expect allowed 'a path that only starts with the worktree root, after realpath, does not name it' "$(input "$T")"

# every git command runs with --no-optional-locks
newrepo; start_hook; step "echo '// c' >> web/src/a.test.ts && git stash -q"
SH="$TMP/shim$N"; mkdir -p "$SH"; REAL_GIT=$(command -v git)
printf '#!/bin/bash\nprintf "%%s\\n" "$1" >> "%s/calls"\nexec "%s" "$@"\n' "$SH" "$REAL_GIT" > "$SH/git"; chmod +x "$SH/git"
printf '%s' "$(input "$T")" | PATH="$SH:$PATH" CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'the stop hook ran several git commands under the shim' bash -c "[ \"\$(wc -l < '$SH/calls' | tr -d ' ')\" -ge 5 ]"
check 'every git command the stop hook ran starts with --no-optional-locks' bash -c "[ -z \"\$(grep -vx -e '--no-optional-locks' '$SH/calls')\" ]"

# a checkout whose directory is missing (prunable) does not make the edit list unknown
newrepo; G -C "$MAIN" worktree add -q -b pw "$TMP/pw$N"; rm -rf "$TMP/pw$N"; start_hook
T="$TMP/t$N.jsonl"; bash_line "cd $TMP/pw$N && cd $WT && true" > "$T"
expect allowed 'a prunable checkout that the transcript names is skipped, not an unknown edit list' "$(input "$T")"
check 'that run has no unknown target' bash -c "tail -n 1 '$LOG' | jq -e '.unknown_targets == 0'"
newrepo; mkdir -p "$MAIN/.git/lls-edit-baseline"; printf '{"agent_id":"a1","checkouts":[]}' > "$BASE"
T="$TMP/t$N.jsonl"; bash_line "cd $WT && true" > "$T"
expect refused 'unknown shape: a baseline file without refs means the edit list is unknown' "$(input "$T")"
check 'that line says the baseline has no refs' bash -c "tail -n 1 '$LOG' | jq -e '.unknown_targets == 1 and (.reason | test(\"no refs\"))'"

# a Rust file and a Cargo.toml
newrepo; start_hook
step "printf 'use sea_orm::Database;\nuse serde_json::json;\n' > ws/crate/src/lib.rs"
expect refused 'a Rust file using sea_orm (key sea-orm) with no evidence is flagged' "$(input "$T")"
check 'the Rust packages are sea-orm and serde_json' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name] | sort) == [\"sea-orm\",\"serde_json\"]'"
newrepo; start_hook
step "printf 'use std::fmt;\nuse core::fmt as f;\nuse crate::x;\nuse super::y;\nuse self::z;\nuse local_lib::q;\n' > ws/crate/src/lib.rs"
expect allowed 'a Rust file using std, crate, super, self and a workspace path dependency is clean' "$(input "$T")"
# a crate named as a path start, with no use: attributes, derives and calls (the repo has such files)
RSM="printf '[package]\nname=\"crate\"\n[dependencies]\ntokio = \"1\"\nserde = \"1\"\nserde-yaml-ng = \"0.10\"\nlocal-lib.workspace = true\n' > ws/crate/Cargo.toml"
newrepo; start_hook
step "$RSM && printf '#[tokio::test]\nasync fn t() {}\n' > ws/crate/src/lib.rs"
expect refused 'a Rust attribute #[tokio::test] with no use is flagged' "$(input "$T")"
check 'that line lists tokio' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name] | sort) == [\"tokio\"]'"
newrepo; start_hook
step "$RSM && printf '#[derive(serde::Deserialize)]\nstruct S;\n' > ws/crate/src/lib.rs"
expect refused 'a Rust derive(serde::Deserialize) with no use is flagged' "$(input "$T")"
check 'that line lists serde' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name] | sort) == [\"serde\"]'"
newrepo; start_hook
step "$RSM && printf 'fn f() { let _ = serde_yaml_ng::from_str::<u8>(\"1\"); }\n' > ws/crate/src/lib.rs"
expect refused 'a Rust call serde_yaml_ng::from_str with no use is flagged' "$(input "$T")"
check 'that line lists serde-yaml-ng (the manifest key, underscores match hyphens)' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name] | sort) == [\"serde-yaml-ng\"]'"
newrepo; start_hook
step "$RSM && printf 'fn f() { let _ = tokio_x::a(); let m = (tokio::spawn(), 1); }\n' > ws/crate/src/lib.rs"
expect refused 'a crate path inside a tuple expression is flagged, and tokio_x is not tokio' "$(input "$T")"
check 'that line lists only tokio' bash -c "tail -n 1 '$LOG' | jq -e '([.packages[].name] | sort) == [\"tokio\"]'"
newrepo; start_hook
step "$RSM && printf 'use {serde::Serialize, std::fmt};\n' > ws/crate/src/lib.rs"
expect refused 'control: a brace use list naming serde is flagged' "$(input "$T")"
newrepo; start_hook
step "$RSM && printf 'use std::fmt;\nfn f() { let _ = std::mem::take(&mut 1); let _ = crate::a::b(); let _ = self::c(); let _ = super::d(); let _ = mylocal::e(); let _ = a::tokio::f(); let _ = mytokio::g(); let _ = Self::new(); let _ = x.serde::y; }\n' > ws/crate/src/lib.rs"
expect allowed 'std::, crate::, self::, super::, a local module path, a trailing ::tokio and a longer name list no package' "$(input "$T")"
check 'that clean line lists no packages' bash -c "tail -n 1 '$LOG' | jq -e '(.packages | length) == 0'"
newrepo; start_hook
step "$RSM && printf '// tokio::spawn()\n/* serde::x /* nested tokio::y */ still serde::z */\nfn f() { let _ = \"tokio::a\"; let _ = r#\"serde::b\"#; let _ = '\"'\"'\"'\"'\"'; }\n' > ws/crate/src/lib.rs"
expect allowed 'crate paths inside line comments, block comments, strings, raw strings and a char literal list no package' "$(input "$T")"
newrepo; start_hook
step "$RSM && printf '// c\nfn f() { let _ = tokio::spawn(); }\n' > ws/crate/src/lib.rs"
expect refused 'control: a real tokio path after a comment line is flagged' "$(input "$T")"

newrepo; start_hook
step "$RSM && printf 'fn f() { let _ = r#\\042x\\042#; let _ = tokio::spawn(); }\\n' > ws/crate/src/lib.rs"
expect refused 'a crate path after a raw string r#"x"# is flagged (a raw string closes at its own end)' "$(input "$T")"
newrepo; start_hook
step "$RSM && printf 'fn f<\\047a>(x: tokio::A, y: &\\047a str) {} fn g<\\047b>() {}\\n' > ws/crate/src/lib.rs"
expect refused 'a crate path after lifetimes is flagged (a lifetime is kept, not blanked to the next quote)' "$(input "$T")"
newrepo; start_hook
step "$RSM && printf 'fn f() { let c = \\047\\042\\047; tokio::spawn(); }\\n' > ws/crate/src/lib.rs"
expect refused 'a crate path after a char literal holding a double quote is flagged (a char literal is blanked)' "$(input "$T")"

# permit: edits that import nothing from a manifest
newrepo; start_hook
step "printf \"import { a } from './a'\nimport { readFileSync } from 'node:fs'\nimport { join } from 'path'\nimport x from '@lelastslice/course-format'\nconst y = await import('./b')\n\" > web/src/plain.ts"
expect allowed 'a file importing only relative paths, node:fs, a builtin and a workspace: package is clean' "$(input "$T")"
check 'that clean line lists no packages' bash -c "tail -n 1 '$LOG' | jq -e '(.packages | length) == 0'"
newrepo; start_hook; step "ls"
expect allowed 'a run with no edit at all is clean' "$(input "$T")"
check 'that clean line lists no edited file and no unknown target' bash -c "tail -n 1 '$LOG' | jq -e '(.edited | length) == 0 and .unknown_targets == 0'"
newrepo; start_hook; step "ls"
{ printf 'torn line {not json\n'; cat "$T"; } > "$TMP/torn.jsonl"
expect allowed 'a transcript with one torn line among good ones is clean' "$(input "$TMP/torn.jsonl")"
check 'that line counts one bad line and one line read' bash -c "tail -n 1 '$LOG' | jq -e '.bad_lines == 1 and .lines_read == 1'"

# the log is appended, one line per invocation
newrepo; start_hook; step "ls"; rm -f "$LOG"
printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
start_hook; printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'two runs leave two log lines' bash -c "[ \"\$(wc -l < '$LOG' | tr -d ' ')\" = 2 ]"

# the settings that register the hook
reg=$(jq -r '.hooks.SubagentStop[]? | select(.matcher == "lls-implementer|lls-ui-builder") | .hooks[] | select(.command == "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/subagent-stop/library-facts.mjs\"") | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook as a SubagentStop entry for lls-implementer|lls-ui-builder" || { echo "FAIL  settings.json does not register library-facts.mjs as a SubagentStop hook for lls-implementer|lls-ui-builder"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
