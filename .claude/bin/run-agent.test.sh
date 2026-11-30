#!/bin/bash
# Test for .claude/bin/run-agent.sh (LLS-61): the command it builds for each runtime, the prompt it
# sends, the answer it saves, and every refusal. No real model is called: stub agent and claude
# binaries record their arguments and the directory they ran in. The stub claude is on PATH, the
# stub agent sits where the script looks for it, under $HOME/.local/bin. Every refusal case also
# shows that no stub was called and that nothing was written under scratch/.
# Run: bash .claude/bin/run-agent.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
script="$here/run-agent.sh"
real_root=$(cd "$here/../.." && pwd)
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

tmp=$(mktemp -d "${TMPDIR:-/tmp}/run-agent-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
trap 'chmod -R u+rw "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT

# The stub: records its arguments, one file each, its directory and its name, and prints an answer.
mkdir -p "$tmp/stubs" "$tmp/home/.local/bin"
cat > "$tmp/stubs/stub" <<'STUB'
#!/bin/bash
d=${STUB_OUT:?}
mkdir -p "$d"
basename "$0" > "$d/called"
pwd -P > "$d/cwd"
i=0
for a in "$@"; do printf '%s' "$a" > "$d/arg.$i"; i=$((i + 1)); done
echo "$i" > "$d/argc"
printf '{"result":"stub %s"}\n' "$(basename "$0")"
exit "${STUB_EXIT:-0}"
STUB
chmod +x "$tmp/stubs/stub"
cp "$tmp/stubs/stub" "$tmp/stubs/claude"
cp "$tmp/stubs/stub" "$tmp/home/.local/bin/agent"
export HOME="$tmp/home"

git_() { git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }

# A repo with the script, one agent, the rules block and one task file; the worktree of each branch.
mkrepo() {  # <dir>
  mkdir -p "$1/.claude/bin" "$1/.claude/agents" "$1/.claude/workflows"
  git_ -C "$1" init -q
  cp "$script" "$1/.claude/bin/run-agent.sh" 2>/dev/null || echo '# the script is missing' > "$1/.claude/bin/run-agent.sh"
  printf -- '---\nname: demo\ndescription: A demo agent\nmodel: sonnet\n---\n\n# demo\n\nDo the demo.\n' > "$1/.claude/agents/demo.md"
  printf -- '---\nname: broken\ndescription: No closing line\n' > "$1/.claude/agents/broken.md"
  printf 'RULES wt={wt} root={root} key={key} c7=({c7})\n' > "$1/.claude/workflows/rules.md"
  git_ -C "$1" add .claude
  git_ -C "$1" commit -q -m base
}
main="$tmp/main"
mkrepo "$main"
git_ -C "$main" worktree add -q -b feat/lls-99-demo "$tmp/wt"
git_ -C "$main" worktree add -q -b feat/nokey "$tmp/wt-nokey"
other="$tmp/other"
mkrepo "$other"
git_ -C "$other" worktree add -q -b feat/lls-98-other "$tmp/other-wt"
wt="$tmp/wt"
printf 'TASK: build the thing\n' > "$tmp/task.md"
runner="$main/.claude/bin/run-agent.sh"
out="$tmp/out"

# Runs the script with the stubs; leaves stdout, stderr and status files in $tmp.
run_ra() {  # <args...>
  rm -rf "$out" "$main/scratch"
  env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" "$@" > "$tmp/stdout" 2> "$tmp/stderr"
  echo $? > "$tmp/status"
}
status() { cat "$tmp/status"; }
# The arguments the stub got, one per line, without the last (the prompt).
stub_args() {
  local n i
  n=$(cat "$out/argc") || return 1
  i=0
  while [ "$i" -lt $((n - 1)) ]; do cat "$out/arg.$i"; echo; i=$((i + 1)); done
}
stub_prompt() { cat "$out/arg.$(($(cat "$out/argc") - 1))"; }
lines() { printf '%s\n' "$@"; }

# 1. The documented command for each runtime, with and without --model.
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
want=$(lines -p --trust --sandbox enabled --workspace "$wt" --output-format json)
if [ "$(status)" = 0 ] && [ "$(cat "$out/called")" = agent ] && [ "$(stub_args)" = "$want" ]
then pass "cursor, no model: agent -p --trust --sandbox enabled --workspace <wt> --output-format json"
else fail "cursor, no model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi # check

run_ra demo "$wt" "$tmp/task.md" --runtime cursor --model gpt-5.6-sol-high
want=$(lines -p --trust --sandbox enabled --workspace "$wt" --output-format json --model gpt-5.6-sol-high)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "cursor, with model: the same command plus --model <id>"
else fail "cursor, with model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --runtime claude
want=$(lines -p --output-format json)
if [ "$(status)" = 0 ] && [ "$(cat "$out/called")" = claude ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ]
then pass "claude, no model: claude -p --output-format json, run from the worktree"
else fail "claude, no model: status $(status), cwd $(cat "$out/cwd" 2>/dev/null), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --runtime claude --model opus
want=$(lines -p --output-format json --model opus)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ]
then pass "claude, with model: the same command plus --model <id>"
else fail "claude, with model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --model opus --runtime claude
want=$(lines -p --output-format json --model opus)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "the flags may come in either order"
else fail "flags in the other order: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

# 2. The prompt: the agent body without its frontmatter, the filled rules block, the task, in that order.
want_prompt=$(printf '# demo\n\nDo the demo.\n\nRULES wt=%s root=%s key=LLS-99 c7=()\n\nTASK: build the thing\n' "$wt" "$main")
for rt in claude cursor; do
  run_ra demo "$wt" "$tmp/task.md" --runtime "$rt"
  if [ "$(stub_prompt)" = "$want_prompt" ]
  then pass "$rt: the prompt is the body, the filled rules and the task"
  else fail "$rt: the prompt differs:
$(stub_prompt)"; fi
done
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if stub_prompt | grep -q -e '^---$' -e 'description: A demo agent'
then fail "the frontmatter reached the prompt"; else pass "the frontmatter is not in the prompt"; fi

# The root is the main checkout even when the script runs from a worktree copy of it.
# The real agent and the real rules block: every placeholder filled, the three parts in order.
mkdir -p "$wt/.claude/agents" "$wt/.claude/workflows"
cp "$real_root/.claude/agents/lls-implementer.md" "$wt/.claude/agents/lls-implementer.md"
cp "$real_root/.claude/workflows/rules.md" "$wt/.claude/workflows/rules.md"
run_ra lls-implementer "$wt" "$tmp/task.md" --runtime claude
p=$(stub_prompt)
if printf '%s' "$p" | grep -q -e '{wt}' -e '{root}' -e '{key}' -e '{c7}'
then fail "the real rules block still holds a placeholder"; else pass "the real rules block has every placeholder filled"; fi
a=$(printf '%s' "$p" | grep -n '^# lls-implementer$' | head -n1 | cut -d: -f1)
r=$(printf '%s' "$p" | grep -n 'HARD RULES (binding)' | head -n1 | cut -d: -f1)
t=$(printf '%s' "$p" | grep -n '^TASK: build the thing$' | head -n1 | cut -d: -f1)
if [ -n "$a" ] && [ -n "$r" ] && [ -n "$t" ] && [ "$a" -lt "$r" ] && [ "$r" -lt "$t" ] && [ "$a" = 1 ]
then pass "the real prompt runs agent, rules, task, and starts with the agent body"
else fail "the real prompt order: agent line ${a:-none}, rules line ${r:-none}, task line ${t:-none}"; fi
if printf '%s' "$p" | grep -q "never edit any CLAUDE.md, or anything outside $wt (scratch files under $main/scratch/LLS-99 allowed)" \
  || printf '%s' "$p" | grep -q "anything outside $wt (scratch files under $main/scratch/LLS-99"
then pass "the real rules name the worktree, the root and the ticket key"
else fail "the real rules do not name $wt, $main and LLS-99"; fi
git_ -C "$main" -C "$wt" status --short >/dev/null
rm -f "$wt/.claude/agents/lls-implementer.md"
cp "$main/.claude/workflows/rules.md" "$wt/.claude/workflows/rules.md"

# 3. The answer is saved under scratch/<key>/runs/ and its path printed, alone on stdout.
run_ra demo "$wt" "$tmp/task.md" --runtime claude
printed=$(cat "$tmp/stdout")
if [ "$(status)" = 0 ] && [ "$(wc -l < "$tmp/stdout" | tr -d ' ')" = 1 ] \
  && case $printed in "$main/scratch/LLS-99/runs/"*.json) true ;; *) false ;; esac \
  && [ "$(cat "$printed")" = '{"result":"stub claude"}' ]
then pass "the JSON answer is saved under scratch/LLS-99/runs/ and its path is printed"
else fail "the answer path: status $(status), stdout '$printed', stderr $(cat "$tmp/stderr")"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
printed=$(cat "$tmp/stdout")
if [ "$(cat "$printed" 2>/dev/null)" = '{"result":"stub agent"}' ]
then pass "the cursor answer is saved the same way"
else fail "the cursor answer: stdout '$printed'"; fi

# 4. A runtime that fails: its status is the script's status, and the saved answer is still named.
rm -rf "$out" "$main/scratch"
env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" STUB_EXIT=3 "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr"
st=$?
if [ "$st" = 3 ] && [ -f "$(cat "$tmp/stdout")" ] && grep -q 'exited with status 3' "$tmp/stderr" # rule: runtime-failure-passed-on
then pass "a failing runtime exits with its status, names the saved answer and says so"
else fail "a failing runtime: exit $st, stdout '$(cat "$tmp/stdout")', stderr $(cat "$tmp/stderr")"; fi

# 5. Refusals. Each exits non zero with its own message, before any runtime is called and before
# anything is written under scratch/.
refused() {  # <label> <message part> <script args...>
  local label=$1 needle=$2
  shift 2
  run_ra "$@"
  if [ "$(status)" = 0 ]; then fail "$label: exit 0, wanted a refusal"
  elif ! grep -q -- "$needle" "$tmp/stderr"; then fail "$label: the message lacks '$needle': $(cat "$tmp/stderr")"
  elif [ -e "$out/called" ]; then fail "$label: a runtime was called ($(cat "$out/called"))"
  elif [ -e "$main/scratch" ]; then fail "$label: scratch/ was written"
  elif [ -s "$tmp/stdout" ]; then fail "$label: printed an answer path: $(cat "$tmp/stdout")"
  else pass "$label"; fi
}
refused "unknown runtime is refused" "unknown runtime: fast" demo "$wt" "$tmp/task.md" --runtime fast
refused "a missing --runtime is refused" "unknown runtime: none" demo "$wt" "$tmp/task.md"
refused "an unknown agent is refused" "unknown agent: nope" nope "$wt" "$tmp/task.md" --runtime claude
refused "an agent name that climbs out of the folder is refused" "unknown agent: ../agents/demo" ../agents/demo "$wt" "$tmp/task.md" --runtime claude
refused "an empty agent name is refused" "unknown agent:" "" "$wt" "$tmp/task.md" --runtime claude
refused "an agent file with no closing frontmatter line is refused" "no closing" broken "$wt" "$tmp/task.md" --runtime claude
refused "a worktree path that does not exist is refused" "is not a directory" demo "$tmp/nowhere" "$tmp/task.md" --runtime claude
mkdir "$tmp/plain"
refused "a folder that is not in any git repo is refused" "is not a git worktree" demo "$tmp/plain" "$tmp/task.md" --runtime claude
mkdir -p "$wt/sub"
refused "a folder inside a worktree is refused" "top folder of a worktree" demo "$wt/sub" "$tmp/task.md" --runtime claude
refused "the main checkout is refused" "main checkout" demo "$main" "$tmp/task.md" --runtime claude
refused "a worktree of another repo is refused" "not a worktree of this repo" demo "$tmp/other-wt" "$tmp/task.md" --runtime claude
refused "the main checkout of another repo is refused" "not a worktree of this repo" demo "$other" "$tmp/task.md" --runtime claude
refused "a missing task file is refused" "task file" demo "$wt" "$tmp/no-task.md" --runtime claude
refused "a task that is a folder is refused" "task file" demo "$wt" "$tmp/plain" --runtime claude
cp "$wt/.claude/workflows/rules.md" "$tmp/rules.keep"
rm "$wt/.claude/workflows/rules.md"
refused "a worktree with no rules block is refused" "rules block" demo "$wt" "$tmp/task.md" --runtime claude
cp "$tmp/rules.keep" "$wt/.claude/workflows/rules.md"
refused "a worktree on a branch with no ticket key is refused" "ticket key" demo "$tmp/wt-nokey" "$tmp/task.md" --runtime claude
# a runtime command that is not installed
rm -rf "$out" "$main/scratch"
env PATH="/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr"
st=$?
if [ "$st" != 0 ] && grep -q 'the claude command is not installed' "$tmp/stderr" && [ ! -e "$main/scratch" ]
then pass "a claude that is not installed is refused before anything is written"
else fail "no claude: exit $st: $(cat "$tmp/stderr")"; fi
mv "$tmp/home/.local/bin/agent" "$tmp/agent.keep"
refused "a Cursor agent that is not installed is refused" "the cursor command is not installed" demo "$wt" "$tmp/task.md" --runtime cursor
mv "$tmp/agent.keep" "$tmp/home/.local/bin/agent"
# usage
refused "an unknown option is refused" "unknown option: --bogus" demo "$wt" "$tmp/task.md" --runtime claude --bogus
refused "--model with no value is refused" "--model needs a value" demo "$wt" "$tmp/task.md" --runtime claude --model
refused "--model with an empty value is refused" "--model needs a value" demo "$wt" "$tmp/task.md" --runtime claude --model ""
refused "--runtime with no value is refused" "--runtime needs a value" demo "$wt" "$tmp/task.md" --runtime
refused "two arguments instead of three is refused" "usage:" demo "$wt" --runtime claude
refused "four arguments instead of three is refused" "usage:" demo "$wt" "$tmp/task.md" extra --runtime claude
run_ra
if [ "$(status)" != 0 ] && grep -q 'usage:' "$tmp/stderr"; then pass "no arguments prints the usage and exits non zero"; else fail "no arguments: exit $(status): $(cat "$tmp/stderr")"; fi

# The main checkout stays free of runs: nothing was written outside scratch/.
if [ -z "$(git_ -C "$main" status --short --untracked-files=all | grep -v '^?? scratch/')" ]
then pass "the main checkout holds no stray file"
else fail "stray files in the main checkout: $(git_ -C "$main" status --short)"; fi

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
