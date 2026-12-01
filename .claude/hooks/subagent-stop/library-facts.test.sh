#!/bin/bash
# Test for .claude/hooks/subagent-stop/library-facts.mjs. The hook OBSERVES, and blocks one case (the stop block of
# LLS-65, tested at the end): it reads a builder's transcript when the builder stops, logs one JSON line to
# $CLAUDE_PROJECT_DIR/scratch/hooks/library-facts.jsonl and exits 0. So here "refused" means the logged verdict is flag
# or unreadable, "allowed" means clean, and every case asserts exit 0 and, outside the stop block cases, empty stdout.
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
# rdok <input JSON> [result text]: a Read with an id and a successful result that shows content (a Read counts only with one)
rdok() { tuse rk1 Read "$1"; tres rk1 false "${2-export const x = 1}"; }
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
# input <transcript path> [agent_type]: the stdin Claude Code sends a SubagentStop hook, cwd the primary checkout.
# stop_hook_active is $STOPACTIVE, true unless a case sets it false: true is a stop that follows a block (or a
# continuation), where the hook never blocks, so the observer cases below measure and log without a block. The
# cases of the stop block set STOPACTIVE=false.
input() { jq -nc --arg t "$1" --arg a "${2-lls-implementer}" --arg c "${MAIN-$PROJ}" --argjson s "${STOPACTIVE-true}" '{session_id:"s1",cwd:$c,hook_event_name:"SubagentStop",stop_hook_active:$s,agent_id:"a1",agent_type:$a,agent_transcript_path:$t,last_assistant_message:"done"}'; }
# uline <text>: a user transcript line
uline() { jq -nc --arg t "$1" '{type:"user",message:{role:"user",content:$t}}'; }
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
  # rule: the hook always exits 0 and prints nothing, except the stop block, which only a case with STOPACTIVE=false can see
  if [ "$STATUS" -ne 0 ] || { [ -n "$OUT" ] && [ "${STOPACTIVE-true}" = true ]; }; then echo "FAIL  the hook must exit 0 with no output, got exit $STATUS and output: $label"; fails=$((fails + 1)); fi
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
# installed source counts only inside a checkout of the repo (decision-31): the fixtures live under $MAIN/scratch
NMF="$MAIN/scratch/nm/node_modules/vitest/dist/index.d.ts"; mkdir -p "$(dirname "$NMF")"; echo 'export {}' > "$NMF"
ev 'the flag run plus a Read of an existing file under node_modules/vitest/ is clean' allowed rdok "$(jq -nc --arg p "$NMF" '{file_path:$p}')"
check 'that line counts one node_modules read' bash -c "tail -n 1 '$LOG' | jq -e '.evidence.node_modules == 1 and (.packages | length) > 0'"
FH="$TMP/fh"; FAKEHOME="$FH"; mkdir -p "$FH"
CR="$FH/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"
ev 'the flag run plus a Read in the cargo registry source under the real HOME is clean' allowed rdok "$(jq -nc --arg p "$CR" '{file_path:$p}')"
ev 'the flag run plus a Read of ~/.cargo/registry/src is clean (a leading ~ is HOME)' allowed rdok '{"file_path":"~/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"}'
# grp <path> [result text]: a Grep call with its result (hits by default)
grp() { tuse g1 Grep "$(jq -nc --arg p "$1" '{pattern:"x",path:$p}')"; tres g1 false "${2-dist/index.js:1:x}"; }
grp_nm() { grp "$MAIN/scratch/w/node_modules/@simplewebauthn/browser" "$@"; }
grp_pnpm() { grp "$MAIN/scratch/w/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist" "$@"; }
ev 'a Grep with real hits under node_modules/@simplewebauthn/browser is NOT evidence' refused grp_nm
ev 'a Grep with real hits inside a pnpm store package is NOT evidence' refused grp_pnpm
# a Grep never counts, whatever its result says (decision-31): reading its output text is a class of edge cases
grp_nores() { tuse g1 Grep "$(jq -nc --arg p "$MAIN/scratch/w/node_modules/vitest" '{pattern:"x",path:$p}')"; }
grp_hit_count() { grp "$MAIN/scratch/w/node_modules/vitest" $'dist/index.js:2\n\nFound 2 total occurrences across 1 file.'; }
grp_hit_first_line() { grp "$MAIN/scratch/w/node_modules/vitest" $'No files found in the header\ndist/index.js:1:x'; }
ev 'a Grep in count mode with hits is NOT evidence' refused grp_hit_count
ev 'a Grep whose real match starts with "No files found" is NOT evidence' refused grp_hit_first_line
ev 'a Grep with no result in the transcript is not evidence' refused grp_nores
# L2c: a node_modules path counts only inside a checkout of the repo
OUTSIDE="$TMP/outside/node_modules/vitest/index.js"; mkdir -p "$(dirname "$OUTSIDE")"; echo x > "$OUTSIDE"
ev 'a Read of a node_modules package outside any checkout is not evidence' refused rdok "$(jq -nc --arg p "$OUTSIDE" '{file_path:$p}')"
ev 'a Grep with hits in a node_modules package outside any checkout is not evidence' refused grp "$TMP/outside/node_modules/vitest"
mkdir -p "$MAIN/scratch/lnk/node_modules"; ln -s "$TMP/outside/node_modules/vitest" "$MAIN/scratch/lnk/node_modules/vitest"
ev 'a Read through a path inside a checkout that links to a node_modules outside every checkout is not evidence' refused rdok "$(jq -nc --arg p "$MAIN/scratch/lnk/node_modules/vitest/index.js" '{file_path:$p}')"
ev 'the flag run plus a Read of a relative node_modules/vitest path is clean' allowed rdok '{"file_path":"node_modules/vitest/package.json"}'
ev 'a Grep with real hits over the cargo registry source is NOT evidence' refused grp "$FH/.cargo/registry/src/index.crates.io-1/axum-0.8.9"
ev 'a Grep whose glob names node_modules/vitest/ is not evidence (glob is ignored)' refused tline Grep '{"pattern":"x","path":"/w/web","glob":"**/node_modules/vitest/**/*.d.ts"}'
ev 'a Grep whose negated glob excludes node_modules is not evidence' refused tline Grep '{"pattern":"useState","path":"/w/web/src","glob":"!**/node_modules/react/**"}'
ev 'a Grep whose regex mentions node_modules is not evidence' refused tline Grep '{"pattern":"node_modules/react/","path":"/w/web/src"}'
ev 'a Glob of node_modules/vitest/ is never evidence' refused tline Glob '{"pattern":"/w/node_modules/vitest/**/*.d.ts"}'
ev 'a Glob with a path inside node_modules/vitest/ is never evidence' refused tline Glob '{"pattern":"*.ts","path":"/w/node_modules/vitest"}'
ev 'a Glob of the cargo registry is never evidence' refused tline Glob "$(jq -nc --arg p "$FH/.cargo/registry/src/*/axum-*/src/*.rs" '{pattern:$p}')"
ev 'a Grep with a wildcard where the package name goes is not evidence' refused tline Grep '{"pattern":"x","path":"/w/node_modules/*/dist"}'
ev 'a Read of node_modules/.modules.yaml (directly under node_modules) is not evidence' refused rdok '{"file_path":"/w/node_modules/.modules.yaml"}'
ev 'a Read of node_modules/.package-lock.json is not evidence' refused rdok '{"file_path":"/w/node_modules/.package-lock.json"}'
ev 'a Grep of node_modules/.cache is not evidence' refused tline Grep '{"pattern":"x","path":"/w/node_modules/.cache"}'
ev 'a Read under node_modules/.vite is not evidence' refused rdok '{"file_path":"/w/node_modules/.vite/deps/vitest.js"}'
ev 'a Read of a bare node_modules/@scope (no package) is not evidence' refused rdok '{"file_path":"/w/node_modules/@simplewebauthn"}'
ev 'a Read of my_node_modules/vitest is not evidence' refused rdok '{"file_path":"/w/my_node_modules/vitest/index.js"}'
ev 'a Read that climbs out of the package with .. is not evidence' refused rdok '{"file_path":"/w/node_modules/vitest/../../src/a.ts"}'
ev 'a Read under a path that merely contains my.cargo/registry is not evidence' refused rdok "$(jq -nc --arg p "$FH/my.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs" '{file_path:$p}')"
ev 'a Read of a cargo registry under another HOME is not evidence' refused rdok '{"file_path":"/Users/other/.cargo/registry/src/index.crates.io-1/axum-0.8.9/src/lib.rs"}'
ev 'a Read of the registry index folder with no crate is not evidence' refused rdok "$(jq -nc --arg p "$FH/.cargo/registry/src/index.crates.io-1" '{file_path:$p}')"
ev 'a Read of the cargo registry cache (not src) is not evidence' refused rdok "$(jq -nc --arg p "$FH/.cargo/registry/cache/index.crates.io-1/axum-0.8.9.crate" '{file_path:$p}')"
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
q_nores() { tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; }
ev 'a query-docs call with no result in the transcript is not evidence (L2b: the builder is refused once, the next attempt sees the result)' refused q_nores
ev 'the flag run plus one resolve-library-id call alone is not evidence (a library id is not an answer)' refused tline mcp__context7__resolve-library-id '{"libraryName":"axum","query":"x"}'
q_ok() { tuse c1 mcp__context7__resolve-library-id '{"libraryName":"axum"}'; tres c1 false '/tokio-rs/axum'; tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; tres c2 false 'docs'; }
q_err() { tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; tres c2 true 'MCP error -32000: Connection closed'; }
q_errtext() { tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; tres c2 false 'MCP error -32000: Connection closed'; }
q_errblocks() { tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; jq -nc '{type:"user",message:{content:[{type:"tool_result",tool_use_id:"c2",is_error:false,content:[{type:"text",text:"MCP error -32000: Connection closed"}]}]}}'; }
q_resolve_err() { tuse c1 mcp__context7__resolve-library-id '{"libraryName":"axum"}'; tres c1 true 'boom'; tuse c2 mcp__context7__query-docs '{"libraryId":"/tokio-rs/axum","query":"x"}'; tres c2 true 'MCP error -32000: Connection closed'; }
ev 'control: a resolve-library-id then a query-docs whose results succeeded is clean' allowed q_ok
check 'that line counts one context7 call (the query-docs)' bash -c "tail -n 1 '$LOG' | jq -e '.evidence.context7 == 1'"
ev 'a query-docs whose result is an error (is_error true) is not evidence' refused q_err
check 'that line counts no context7 evidence' bash -c "tail -n 1 '$LOG' | jq -e '.evidence.context7 == 0 and .verdict == \"flag\"'"
ev 'a query-docs whose result text says MCP error is not evidence even with is_error false' refused q_errtext
ev 'a query-docs whose result blocks say MCP error is not evidence' refused q_errblocks
ev 'errored calls of both context7 tools are not evidence' refused q_resolve_err
# a user line that cites a context7 id is never evidence, wherever it sits in the transcript (the brief cases below cover the first line)
ev 'a user line that cites a context7 id, appended after the run, is not evidence' refused uline 'Later message: context7 /tokio-rs/axum says route takes a path.'
# rdf <var holding the path> <is_error> <result text, or "facts" for the text of the file as it is on disk>: a Read and its result
rdf() { tuse r1 Read "$(jq -nc --arg p "${!1}" '{file_path:$p}')"; if [ "$3" = facts ]; then tres r1 "$2" "$(cat "${!1}")"; else tres r1 "$2" "$3"; fi; }
# decision-31 (proposed): a context7 id cited in the brief, or in a file the brief names, is NOT evidence. Only the builder's
# own successful query-docs call, or its read of installed source, is. The run below edits vitest (web) and axum (ws/crate).
SAVE_MAIN=$MAIN; SAVE_WT=$WT; SAVE_BASE=$BASE
newrepo; start_hook
step "printf '[package]\nname=\"crate\"\n[dependencies]\naxum=\"0.8\"\n' > ws/crate/Cargo.toml && printf 'use axum::Router;\n' > ws/crate/src/lib.rs && sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
cp "$BASE" "$TMP/base2.json"; T2="$T"
evp() { local label=$1 want=$2 b=$3; shift 3; { uline "$b"; cat "$T2"; "$@"; } > "$TMP/plus.jsonl"; mkdir -p "$MAIN/.git/lls-edit-baseline"; cp "$TMP/base2.json" "$BASE"; expect "$want" "$label" "$(input "$TMP/plus.jsonl")"; }
BF="$TMP/brief-facts.md"; printf 'axum facts\ncontext7 /tokio-rs/axum: Router::route takes a path and a handler.\ncontext7 /vitest-dev/vitest: it takes a name and a function.\n' > "$BF"
evp 'a brief that cites a real id for each edited package is NOT evidence' refused 'Facts: context7 /tokio-rs/axum says route takes a path; context7 /vitest-dev/vitest says it takes a name.' true
check 'that flag lists both packages, counts no evidence, and the record has no brief evidence nor uncovered list' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"flag\" and (.packages | length) == 2 and .evidence.context7 == 0 and (.evidence | has(\"brief\") | not) and (has(\"uncovered\") | not) and (.reason | test(\"brief\") | not)'"
evp 'a brief that cites context7 /vitest-dev/vitest, a real id of an edited package, is NOT evidence' refused 'Facts: context7 /vitest-dev/vitest says it takes a name.' true
evp 'a brief that names a facts file the builder Read, whose text cites real ids, is NOT evidence' refused "Read $BF first." rdf BF false facts
evp 'a brief that cites an id plus a successful query-docs call is clean (the query is the evidence)' allowed 'Facts: context7 /tokio-rs/axum says route takes a path.' q_ok
evp 'a brief that cites an id plus an errored query-docs call is flag' refused 'Facts: context7 /tokio-rs/axum says route takes a path.' q_err
NMF2="$MAIN/scratch/nm/node_modules/vitest/dist/index.d.ts"; mkdir -p "$(dirname "$NMF2")"; echo 'export {}' > "$NMF2"
evp 'a brief that cites an id plus a Read of installed source is clean' allowed 'Facts: context7 /tokio-rs/axum says route takes a path.' rdok "$(jq -nc --arg p "$NMF2" '{file_path:$p}')"
MAIN=$SAVE_MAIN; WT=$SAVE_WT; BASE=$SAVE_BASE
ev 'a Read of node_modules/.bin is not evidence' refused rdok '{"file_path":"/work/web/node_modules/.bin/vitest"}'
ev 'an ls of node_modules is not evidence' refused bash_line 'ls node_modules/vitest/'
# a Read that failed is not evidence: its tool_result is an error, or says the file does not exist
rdp() { jq -nc --arg p "$MAIN/scratch/work/web/node_modules/vitest/${1-dist/index.d.ts}" '{file_path:$p}'; }
rd_ok() { tuse r1 Read "$(rdp)"; tres r1 false 'export {}'; }
rd_err() { tuse r1 Read "$(rdp)"; tres r1 true 'EISDIR: illegal operation on a directory, read'; }
rd_missing() { tuse r1 Read "$(rdp)"; tres r1 false 'File does not exist. Note: your current working directory is /w.'; }
rd_other() { tuse r1 Read "$(rdp)"; tuse r2 Read "$(rdp package.json)"; tres r1 true 'File does not exist.'; tres r2 false '{}'; }
ev 'control: a Read whose result succeeded is clean' allowed rd_ok
ev 'a Read whose result is an error (is_error true) is not evidence' refused rd_err
ev 'a Read whose result says the file does not exist is not evidence' refused rd_missing
ev 'a failed Read does not cancel a successful Read of another call' allowed rd_other
# rule: read-needs-content. A Read counts only once its result is back and shows content: no result yet, an empty result
# and the notices "Warning: the file exists but ..." (offset past the end, empty file) are not evidence
rd_nores() { tuse r1 Read "$(rdp)"; }
rd_short() { tuse r1 Read "$(rdp)"; tres r1 false 'Warning: the file exists but is shorter than the provided offset (570). The file has 12 lines.'; }
rd_empty() { tuse r1 Read "$(rdp)"; tres r1 false 'Warning: the file exists but the contents are empty.'; }
rd_empty_real() { tuse r1 Read "$(rdp)"; tres r1 false '<system-reminder>Warning: the file exists but the contents are empty.</system-reminder>'; }
rd_blank() { tuse r1 Read "$(rdp)"; tres r1 false '   '; }
rd_blocks_short() { tuse r1 Read "$(rdp)"; jq -nc '{type:"user",message:{content:[{type:"tool_result",tool_use_id:"r1",is_error:false,content:[{type:"text",text:"Warning: the file exists but is shorter than the provided offset (570)."}]}]}}'; }
ev 'a Read with no result in the transcript is not evidence (read-needs-content)' refused rd_nores
ev 'a Read whose result is the offset past the end warning is not evidence' refused rd_short
ev 'a Read whose result is the empty file notice is not evidence' refused rd_empty
ev 'a Read whose result is the empty file notice wrapped in system-reminder, as Claude Code writes it, is not evidence' refused rd_empty_real
ev 'a Read whose result is blank is not evidence' refused rd_blank
ev 'a Read whose result blocks hold the offset warning is not evidence' refused rd_blocks_short
# a Read under node_modules counts only when its realpath is also inside an installed package. SY mimics pnpm:
# a first party package linked into a node_modules, and an external package linked to the .pnpm store
SY="$MAIN/scratch/sy0"
mkdir -p "$SY/packages/course-format/src" "$SY/apps/web/node_modules/@lelastslice" "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist"
echo 'export {}' > "$SY/packages/course-format/src/index.ts"; echo 'export {}' > "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js"
ln -s ../../../../packages/course-format "$SY/apps/web/node_modules/@lelastslice/course-format"
ln -s ../../../node_modules/.pnpm/vitest@5.0.5/node_modules/vitest "$SY/apps/web/node_modules/vitest"
ev 'a Read through a node_modules symlink to first party source is not evidence' refused rdok "$(jq -nc --arg p "$SY/apps/web/node_modules/@lelastslice/course-format/src/index.ts" '{file_path:$p}')"
ev 'a Grep whose path is a node_modules symlink to first party source is not evidence' refused tline Grep "$(jq -nc --arg p "$SY/apps/web/node_modules/@lelastslice/course-format" '{pattern:"x",path:$p}')"
ev 'a Read through a node_modules symlink to an external pnpm store package is clean' allowed rdok "$(jq -nc --arg p "$SY/apps/web/node_modules/vitest/dist/index.js" '{file_path:$p}')"
ev 'a Read of the pnpm store path node_modules/.pnpm/<x>/node_modules/<name> is clean' allowed rdok "$(jq -nc --arg p "$SY/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js" '{file_path:$p}')"
# a Grep whose result is an error is not evidence either (the same rule as Read)
gr_ok() { grp "$MAIN/scratch/work/web/node_modules/vitest"; }
gr_err() { tuse g1 Grep "$(jq -nc --arg p "$MAIN/scratch/work/web/node_modules/vitest" '{pattern:"x",path:$p}')"; tres g1 true 'ripgrep: No such file or directory (os error 2)'; }
ev 'a Grep whose result succeeded is still NOT evidence' refused gr_ok
ev 'a Grep whose result is an error (is_error true) is not evidence' refused gr_err
# a relative path is resolved against the hook input cwd, then the same normalised and realpath rule applies
RS="$MAIN/scratch/sy"; mkdir -p "$RS/apps/web/node_modules/@lelastslice" "$RS/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist" "$RS/packages/course-format"
echo 'export {}' > "$RS/node_modules/.pnpm/vitest@5.0.5/node_modules/vitest/dist/index.js"
ln -s ../../../../packages/course-format "$RS/apps/web/node_modules/@lelastslice/course-format"
ln -s ../../../node_modules/.pnpm/vitest@5.0.5/node_modules/vitest "$RS/apps/web/node_modules/vitest"
ev 'a relative Grep path through a workspace link to first party source is not evidence' refused tline Grep '{"pattern":"x","path":"scratch/sy/apps/web/node_modules/@lelastslice/course-format"}'
ev 'a relative Read path through a workspace link to first party source is not evidence' refused rdok '{"file_path":"scratch/sy/apps/web/node_modules/@lelastslice/course-format/package.json"}'
ev 'a relative Grep path into a real (pnpm store) package is NOT evidence' refused grp 'scratch/sy/apps/web/node_modules/vitest/dist'
ev 'a relative path that climbs out of the package with .. is not evidence' refused tline Grep '{"pattern":"x","path":"scratch/sy/apps/web/node_modules/vitest/../../src"}'
unset FAKEHOME

newrepo "$FX/trees/iso-spike"; start_hook
echo '// c' >> "$WT/apps/web/src/iso/IsoCampus.tsx"
# the fixture holds only tool_use blocks (no id, no result); a successful result is added for each, as a real transcript has
withres() { jq -c 'if .type=="assistant" then (.message.content |= (to_entries | map(if .value.type=="tool_use" then .value + {id:("fx" + (input_line_number|tostring) + "_" + (.key|tostring))} else .value end))) as $a | $a, {type:"user",message:{content:[$a.message.content[] | select(.type=="tool_use") | {type:"tool_result",tool_use_id:.id,is_error:false,content:"ok"}]}} else . end' "$1" > "$TMP/withres$N.jsonl"; echo "$TMP/withres$N.jsonl"; }
expect allowed 'the real run with mcp__context7__ calls is clean' "$(input "$(named "$(withres "$FX/transcripts/clean-context7.jsonl")")" general-purpose)"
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

# the stop block (LLS-65): a builder that delivers at its stop (outside auto mode, or one that never calls SubagentHandback
# or StructuredOutput) never goes through the gate.
# At stop, a run with no SubagentHandback call and a flag verdict is blocked ONCE per run (state per agent id,
# beside the baseline), with the gate's reason text. Output shape from context7 /websites/code_claude: {"decision":"block","reason":...}.
GATE="$HERE/../pre-tool-use/handback/context7-gate.mjs"
GSD() { echo "$MAIN/.git/lls-context7-gate/${1-a1}.json"; }
blocked_out() { printf '%s' "$OUT" > "$TMP/stdout.json"; jq -e '.decision == "block" and (.reason | test("vitest") and test("query-docs") and test("finish again") and (test("hand back") | not))' "$TMP/stdout.json"; }
STOPACTIVE=false
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a flagged run with no SubagentHandback call is blocked at its first stop' "$(input "$T")"
check 'stdout is a block decision whose reason names vitest and the way out' blocked_out
check 'the block reason says no successful context7 query-docs call and no installed source read (L1), not "no context7 call"' bash -c "jq -e '.reason | test(\"no successful context7 query-docs call and no installed source read\") and (test(\"no context7 call\") | not)' '$TMP/stdout.json'"
check 'that line logs flag, no handback, blocked, not overridden' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"flag\" and .handback == false and .blocked == true and .overridden == false'"
check 'the block recorded its state for the agent' bash -c "[ -s '$(GSD)' ]"
check 'the block kept the baseline for the second stop' bash -c "[ -e '$BASE' ]"
REASON1=$(jq -r .reason "$TMP/stdout.json")
expect refused 'the second stop of the same run is allowed' "$(input "$T")"
check 'the second stop printed nothing' bash -c "[ -z '$OUT' ] && [ '$STATUS' = 0 ]"
check 'that line logs the measured flag, overridden, not blocked' bash -c "tail -n 1 '$LOG' | jq -e '.verdict == \"flag\" and .overridden == true and .blocked == false'"
check 'the second stop deleted the state and the baseline' bash -c "[ ! -e '$(GSD)' ] && [ ! -e '$BASE' ]"
# the reason is the gate's reason
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
GOUT=$(jq -nc --arg t "$T" --arg c "$MAIN" '{cwd:$c,hook_event_name:"PreToolUse",tool_name:"SubagentHandback",agent_id:"a1",agent_type:"lls-implementer",agent_transcript_path:$t}' | CLAUDE_PROJECT_DIR="$PROJ" node "$GATE" 2>/dev/null | jq -r '.hookSpecificOutput.permissionDecisionReason')
# the two reasons share the text between the lead and the step; only the lead and the closing step name their own point
mid() { printf '%s' "$1" | sed -E -e 's/^[^:]*: //' -e 's/, then (hand back|finish|call StructuredOutput) .*$//'; }
MG=$(mid "$GOUT"); MS=$(mid "$REASON1")
check 'the stop block reason is the text of the gate denial, up to the step it names' bash -c "[ -n '$MG' ] && [ '$MG' = '$MS' ] && [ '$GOUT' != '$REASON1' ]"
check 'the gate reason says hand back again and the stop reason says finish again' bash -c "case '$GOUT' in *'hand back again'*) true ;; *) false ;; esac && case '$REASON1' in *'finish again'*) true ;; *) false ;; esac"
# stop_hook_active true allows a run that has not been blocked yet, and writes no state
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
STOPACTIVE=true expect refused 'stop_hook_active true is never blocked' "$(STOPACTIVE=true input "$T")"
check 'that stop printed nothing, wrote no state, and logged its own reason (stop_hook_active), not overridden' bash -c "[ -z '$OUT' ] && [ ! -e '$(GSD)' ] && tail -n 1 '$LOG' | jq -e '.overridden == false and .blocked == false and .verdict == \"flag\" and (.block_note | test(\"stop_hook_active\"))'"
check 'that stop deleted the baseline' bash -c "[ ! -e '$BASE' ]"
# the real second stop: after a block, the next stop carries stop_hook_active true and is logged overridden
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a flagged run is blocked first' "$(input "$T")"
STOPACTIVE=true expect refused 'the stop after the block, with stop_hook_active true, is allowed' "$(STOPACTIVE=true input "$T")"
check 'that stop is logged overridden, after the refusal, and deleted the state' bash -c "[ -z '$OUT' ] && [ ! -e '$(GSD)' ] && tail -n 1 '$LOG' | jq -e '.overridden == true and .blocked == false'"
# the stop never blocks an unreadable verdict (its own failure to measure), stop_hook_active false (Cursor 5)
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
rm -f "$BASE"
expect refused 'a missing baseline (edit list unknown) is not blocked at stop' "$(input "$T")"
check 'that stop printed nothing, logged unreadable and not blocked, and wrote no state' bash -c "[ -z '$OUT' ] && [ ! -e '$(GSD)' ] && tail -n 1 '$LOG' | jq -e '.verdict == \"unreadable\" and .blocked == false'"
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'a missing transcript is not blocked at stop' "$(input "$TMP/missing.jsonl")"
check 'that stop printed nothing, logged unreadable and not blocked, and wrote no state' bash -c "[ -z '$OUT' ] && [ ! -e '$(GSD)' ] && tail -n 1 '$LOG' | jq -e '.verdict == \"unreadable\" and .blocked == false'"
# the gate and the stop hook use ONE state file: a gate denial, then a stop whose transcript lacks the hand back line
# (the last turn is written asynchronously), is allowed at stop; renaming the gate's state file breaks this (Opus L3, Cursor 6)
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
gate() { jq -nc --arg t "$T" --arg c "$MAIN" --arg tn "${1-SubagentHandback}" '{cwd:$c,hook_event_name:"PreToolUse",tool_name:$tn,agent_id:"a1",agent_type:"lls-implementer",agent_transcript_path:$t}' | CLAUDE_PROJECT_DIR="$PROJ" node "$GATE" 2>/dev/null; }
GDENY=$(gate)
check 'the gate denied the hand back and wrote the shared state file' bash -c "printf '%s' '$GDENY' | jq -e '.hookSpecificOutput.permissionDecision == \"deny\"' && [ -s '$(GSD)' ]"
expect refused 'a stop after a gate denial, with no hand back line in the transcript, is allowed' "$(input "$T")"
check 'that stop printed nothing and logged overridden, not blocked' bash -c "[ -z '$OUT' ] && tail -n 1 '$LOG' | jq -e '.overridden == true and .blocked == false and .verdict == \"flag\"'"
# a gate allow (here it failed open on a missing transcript) marks the run delivered: the later stop is not blocked either
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
GT="$T"; T="$TMP/missing.jsonl"; GALLOW=$(gate); T="$GT"
check 'the gate allowed (printed nothing) and still wrote the state file' bash -c "[ -z '$GALLOW' ] && [ -s '$(GSD)' ]"
expect refused 'a stop after a gate allow, with no hand back line in the transcript, is allowed' "$(input "$T")"
check 'that stop printed nothing, was not blocked, and says the gate saw the run deliver' bash -c "[ -z '$OUT' ] && tail -n 1 '$LOG' | jq -e '.blocked == false and .overridden == false and (.block_note | test(\"gate\"))' && [ ! -e '$(GSD)' ]"
# a run that handed back is never blocked at stop
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; tuse hb SubagentHandback '{"message":"done"}'; } > "$TMP/hb.jsonl"
expect refused 'a flagged run that called SubagentHandback is not blocked at stop' "$(input "$TMP/hb.jsonl")"
check 'that stop printed nothing and logged handback true, not blocked' bash -c "[ -z '$OUT' ] && tail -n 1 '$LOG' | jq -e '.handback == true and .blocked == false and .verdict == \"flag\"'"
check 'that stop wrote no state and deleted the baseline' bash -c "[ ! -e '$(GSD)' ] && [ ! -e '$BASE' ]"
# a clean run is not blocked
newrepo; start_hook; step "cp web/src/b.ts web/src/copy.ts"
expect allowed 'a clean run with no SubagentHandback call is not blocked' "$(input "$T")"
check 'that stop printed nothing and wrote no state' bash -c "[ -z '$OUT' ] && [ ! -e '$(GSD)' ]"
# a run with context7 evidence is not blocked
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
{ cat "$T"; q_ok; } > "$TMP/ok.jsonl"
expect allowed 'a run with a query-docs call is not blocked' "$(input "$TMP/ok.jsonl")"
check 'that stop printed nothing' bash -c "[ -z '$OUT' ]"
# the state is per agent id
newrepo; start_hook a1; start_hook a2
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
expect refused 'agent a1 is blocked' "$(input "$T")"
expect refused 'agent a2 is blocked too, its state is its own' "$(input "$T" | jq -c '.agent_id = "a2"')"
check 'that line is blocked and not overridden' bash -c "printf '%s' '$OUT' | jq -e '.decision == \"block\"' && tail -n 1 '$LOG' | jq -e '.agent_id == \"a2\" and .blocked == true and .overridden == false'"
check 'both agents have their own state file' bash -c "[ -s '$(GSD a1)' ] && [ -s '$(GSD a2)' ]"
# a state that cannot be recorded allows (fail open), and the log says so
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
printf 'x' > "$MAIN/.git/lls-context7-gate"
expect refused 'a state folder that is a file: the block cannot be recorded, so the stop is allowed' "$(input "$T")"
check 'that stop printed nothing, exit 0, and logged not blocked with the reason' bash -c "[ -z '$OUT' ] && [ '$STATUS' = 0 ] && tail -n 1 '$LOG' | jq -e '.blocked == false and .verdict == \"flag\" and (.block_note | test(\"could not be recorded\"))'"
# the log cannot be written (scratch is a file): the block was decided, and any failure allows the stop
newrepo; start_hook
step "sed -i.bak 's/x/y/' web/src/a.test.ts && rm web/src/a.test.ts.bak"
rm -rf "$PROJ/scratch"; printf 'x' > "$PROJ/scratch"
run_hook "$(input "$T")"
check 'an unwritable log lets a flagged stop through: no output, exit 0' bash -c "[ -z '$OUT' ] && [ '$STATUS' = 0 ]"
check 'that stop cleaned up: no state, no baseline' bash -c "[ ! -e '$(GSD)' ] && [ ! -e '$BASE' ]"
rm -f "$PROJ/scratch"
STOPACTIVE=true

# the log is appended, one line per invocation
newrepo; start_hook; step "ls"; rm -f "$LOG"
printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
start_hook; printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'two runs leave two log lines' bash -c "[ \"\$(wc -l < '$LOG' | tr -d ' ')\" = 2 ]"

# the gate's denial state file (LLS-65) is deleted at the end of the run, with the baseline
newrepo; start_hook; step "ls"
GS="$MAIN/.git/lls-context7-gate"; mkdir -p "$GS"; printf '{"denied":true}\n' > "$GS/a1.json"; printf '{"denied":true}\n' > "$GS/other.json"
printf '%s' "$(input "$T")" | CLAUDE_PROJECT_DIR="$PROJ" node "$HOOK" >/dev/null 2>&1
check 'the stop hook deletes the gate state file of its agent' bash -c "[ ! -e '$GS/a1.json' ]"
check 'the stop hook leaves another agent state file alone' bash -c "[ -e '$GS/other.json' ]"

# the settings that register the hook
reg=$(jq -r '.hooks.SubagentStop[]? | select(.matcher == "lls-implementer|lls-ui-builder|lls-story-drafter") | .hooks[] | select(.command == "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/subagent-stop/library-facts.mjs\"") | .type' "$ROOT/.claude/settings.json" 2>/dev/null)
[ "$reg" = command ] && echo "ok    settings.json registers the hook as a SubagentStop entry for lls-implementer|lls-ui-builder|lls-story-drafter" || { echo "FAIL  settings.json does not register library-facts.mjs as a SubagentStop hook for lls-implementer|lls-ui-builder|lls-story-drafter"; fails=$((fails + 1)); }

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
