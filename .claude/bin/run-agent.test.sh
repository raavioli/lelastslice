#!/bin/bash
# Test for .claude/bin/run-agent.sh (LLS-61): the command it builds for each runtime, the prompt it
# sends, the answer it saves, and every refusal. No real model is called: stub agent and claude
# binaries record their arguments, their standard input and the directory they ran in, and write a
# line to stderr as well as their JSON answer to stdout. The real yq (it reads the agent frontmatter)
# is linked into the stub PATH. The stub claude is on PATH, the
# stub agent sits where the script looks for it, under $HOME/.local/bin. Every refusal case also
# shows that no stub was called and that nothing was written under scratch/.
# Run: bash .claude/bin/run-agent.test.sh
set -uo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY  # a set GIT_DIR would send git to another repository
here=$(cd "$(dirname "$0")" && pwd)
script="$here/run-agent.sh"
real_root=$(cd "$here/../.." && pwd)
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

# The scratch folder lives outside every real repository and git may not search above it: if git init
# fails, a later git command must fail too, never fall through to an enclosing repository.
run_base=$(cd "${TMPDIR:-/tmp}" && pwd -P)
tmp=$(mktemp -d "$run_base/run-agent-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
export GIT_CEILING_DIRECTORIES="$run_base"
lane_sleepers=""
trap 'kill $lane_sleepers 2>/dev/null || true; chmod -R u+rw "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT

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
cat > "$d/stdin"
gd=$(git rev-parse --path-format=absolute --git-dir 2>/dev/null || true)
if [ -n "${gd:-}" ] && [ -f "$gd/lls-lane.lock/pid" ]; then
  echo held > "$d/lock"
  cat "$gd/lls-lane.lock/kind" > "$d/lock.kind"
  cat "$gd/lls-lane.lock/pid" > "$d/lock.pid"
else
  echo free > "$d/lock"
fi
echo "$PPID" > "$d/ppid"
echo "stub noise on stderr" >&2
printf '{"result":"stub %s"}\n' "$(basename "$0")"
exit "${STUB_EXIT:-0}"
STUB
chmod +x "$tmp/stubs/stub"
cp "$tmp/stubs/stub" "$tmp/stubs/claude"
cp "$tmp/stubs/stub" "$tmp/home/.local/bin/agent"
# The script reads the agent frontmatter with the real yq (not a stub): the stub PATH carries a link to it.
yq_bin=$(command -v yq) || { echo "FAIL  yq is not installed, the script cannot read an agent frontmatter"; exit 1; }
ln -s "$yq_bin" "$tmp/stubs/yq"
mkdir -p "$tmp/yqonly" "$tmp/emptybin"
ln -s "$yq_bin" "$tmp/yqonly/yq"
export HOME="$tmp/home"

git_() { env GIT_TEMPLATE_DIR=/dev/null git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }

# A repo with the script, some agents and the rules block, all committed on main. The rules block
# is the text of the file named by $2 (default: a small one with every placeholder), or none when
# $2 is NONE.
printf 'RULES wt={wt} root={root} key={key} c7=({c7})\n' > "$tmp/rules.default"
mkrepo() {  # <dir> [rules file | NONE]
  mkdir -p "$1"
  git_ -C "$1" init -q -b main
  gd=$(git_ -C "$1" rev-parse --absolute-git-dir 2>/dev/null || true)
  case $gd in "$tmp"/*) ;; *) echo "FAIL  test setup: the git dir of $1 is '$gd', not under $tmp; refusing to write"; exit 1 ;; esac  # // rule: test-repo-is-its-own
  mkdir -p "$1/.claude/bin" "$1/.claude/agents" "$1/.claude/workflows"
  if [ -f "$script" ]; then cp "$script" "$1/.claude/bin/run-agent.sh"
  else printf '#!/bin/bash\necho "run-agent.sh is missing" >&2\nexit 127\n' > "$1/.claude/bin/run-agent.sh"; fi
  cp "$here/lane-lock.sh" "$1/.claude/bin/lane-lock.sh"
  printf -- '---\nname: demo\ndescription: A demo agent\nmodel: sonnet\n---\n\n# demo\n\nDo the demo.\n' > "$1/.claude/agents/demo.md"
  printf -- '---\nname: reviewer\ndescription: Read only\nmodel: opus\ntools: Read, Grep, Glob, Bash\ndisallowedTools: Edit, Write, NotebookEdit\n---\n\n# reviewer\n\nReview it.\n' > "$1/.claude/agents/reviewer.md"
  printf -- '---\nname: runner\ndescription: Runs tests\nmodel: haiku\ntools: Bash, Read, Grep, Glob\n---\n\n# runner\n\nRun it.\n' > "$1/.claude/agents/runner.md"
  printf -- '---\nname: implementer\ndescription: Writes code\nmodel: sonnet\ntools: Bash, Read, Edit, Write, Grep, Glob\n---\n\n# implementer\n\nBuild it.\n' > "$1/.claude/agents/implementer.md"
  printf -- '---\nname: notebook\ndescription: Only notebooks are barred\ndisallowedTools: NotebookEdit\n---\n\n# notebook\n\nNotes.\n' > "$1/.claude/agents/notebook.md"
  printf -- '---\nname: writeonly\ndescription: Writes only\ntools: Bash, Read, Write\n---\n\n# writeonly\n\nWrite it.\n' > "$1/.claude/agents/writeonly.md"
  printf -- '---\nname: dashy\ndescription: Body starts with a dash\n---\n\n- first, a list item\n' > "$1/.claude/agents/dashy.md"
  # The frontmatter name: is what claude --agent selects by, so it must be the file's name.
  printf -- '---\nname: some-other-name\ndescription: The name is not the file name\n---\n\n# wrongname\n' > "$1/.claude/agents/wrongname.md"
  printf -- '---\nname: demo-long\ndescription: The file name is only the start of the name\n---\n\n# demo-lon\n' > "$1/.claude/agents/demo-lon.md"
  printf -- '---\ndescription: No name in the frontmatter\n---\n\nname: noname\n' > "$1/.claude/agents/noname.md"
  printf -- '---\nname: "quoted"   # the name\ndescription: A quoted name with a comment\n---\n\n# quoted\n' > "$1/.claude/agents/quoted.md"
  # Read only detection fixtures: what the frontmatter says (and what a body line only looks like).
  printf -- '---\nname: denyboth\ndescription: disallowedTools Edit, Write and no tools line\ndisallowedTools: Edit, Write\n---\n\n# denyboth\n' > "$1/.claude/agents/denyboth.md"
  printf -- '---\nname: denyedit\ndescription: disallowedTools Edit only\ndisallowedTools: Edit\n---\n\n# denyedit\n' > "$1/.claude/agents/denyedit.md"
  printf -- '---\nname: denywrite\ndescription: disallowedTools Write only\ndisallowedTools: Write\n---\n\n# denywrite\n' > "$1/.claude/agents/denywrite.md"
  printf -- '---\nname: toolsedit\ndescription: tools Read, Edit\ntools: Read, Edit\n---\n\n# toolsedit\n' > "$1/.claude/agents/toolsedit.md"
  printf -- '---\nname: bodytools\ndescription: Only the body has tool lines\n---\n\n# bodytools\n\ntools: Bash\ndisallowedTools: Edit, Write\n' > "$1/.claude/agents/bodytools.md"
  printf -- '---\nname: commenttools\ndescription: The comment is not a tool\ntools: Read, Grep # was Edit\n---\n\n# commenttools\n' > "$1/.claude/agents/commenttools.md"
  printf -- '---\nname: commentdeny\ndescription: The comment is not a disallowed tool\ndisallowedTools: NotebookEdit # not Edit or Write\n---\n\n# commentdeny\n' > "$1/.claude/agents/commentdeny.md"
  # The same, with the tools as a YAML list on the following lines (Claude Code takes both forms).
  printf -- '---\nname: listread\ndescription: tools as a list, no Edit or Write\ntools:\n  - Read\n  - Grep # was Edit\n  - Bash\nmodel: opus\n---\n\n# listread\n' > "$1/.claude/agents/listread.md"
  printf -- '---\nname: listedit\ndescription: tools as a list naming Edit\ntools:\n  - Read\n  - Edit\nmodel: opus\n---\n\n# listedit\n' > "$1/.claude/agents/listedit.md"
  printf -- '---\nname: listflush\ndescription: a list not indented under its key, naming Write\ntools:\n- Read\n- Write\n---\n\n# listflush\n' > "$1/.claude/agents/listflush.md"
  printf -- '---\nname: listdeny\ndescription: disallowedTools as a list\ndisallowedTools:\n  - Edit\n  - Write\n---\n\n# listdeny\n' > "$1/.claude/agents/listdeny.md"
  printf -- '---\nname: listdenynb\ndescription: disallowedTools as a list that names neither\ndisallowedTools:\n  - NotebookEdit\nmodel: opus\n---\n\n# listdenynb\n' > "$1/.claude/agents/listdenynb.md"
  printf -- '---\nname: listother\ndescription: a list under another key is not the tools\ntools:\n  - Read\nskills:\n  - Edit\n---\n\n# listother\n' > "$1/.claude/agents/listother.md"
  # The frontmatter is YAML, read by yq: every form YAML allows for the two keys is a fixture. fx writes
  # name, a description and the extra lines; fxraw writes the whole frontmatter as given (\n is a line break).
  fx() { printf -- '---\nname: %s\ndescription: d\n%b\n---\n\n# %s\n' "$2" "$3" "$2" > "$1/.claude/agents/$2.md"; }
  fxraw() { printf -- '---\n%b\n---\n\n# %s\n' "$3" "$2" > "$1/.claude/agents/$2.md"; }
  # disallowedTools naming Edit or Write, in every YAML form
  fx "$1" foldeddeny 'disallowedTools: >\n  Edit, Write'
  fx "$1" literaldeny 'disallowedTools: |\n  Edit, Write'
  fx "$1" plaincont 'disallowedTools: NotebookEdit,\n  Edit, Write'
  fx "$1" flowdeny 'disallowedTools: [Edit, Write]'
  fx "$1" flowmulti 'disallowedTools: [NotebookEdit,\n  Edit, Write]'
  fx "$1" flowdenynb 'disallowedTools: [NotebookEdit, Bash]'
  fx "$1" quoteddeny 'disallowedTools:\n  - "Edit"\n  - '"'Write'"
  fx "$1" quotedentry 'disallowedTools: NotebookEdit, "Write"'
  fx "$1" squotedentry "disallowedTools: NotebookEdit, 'Write'"
  fx "$1" spacedeny 'disallowedTools : Edit, Write'
  fx "$1" quotedkeydeny '"disallowedTools": Edit, Write'
  fx "$1" nosepdeny 'disallowedTools: NotebookEdit,Write'
  fx "$1" paddeny 'disallowedTools:   NotebookEdit  ,   Write   '
  fx "$1" commentindeny 'disallowedTools:\n  - NotebookEdit\n# a note at column 0\n  - Edit'
  fx "$1" anchordeny 'x-deny: &d Edit, Write\ndisallowedTools: *d'
  fx "$1" mergedeny 'x: &b\n  disallowedTools: Edit, Write\n<<: *b'
  fx "$1" mergeoverride 'x: &b\n  disallowedTools: Edit, Write\ndisallowedTools: NotebookEdit\n<<: *b'
  fx "$1" anchorunused 'x: &a Read'
  fx "$1" anchortools 'tools: &t Read, Grep'
  fx "$1" editpat 'disallowedTools: Edit(secrets/**)'
  # forms Claude Code reads differently from a plain comma separated list: the script refuses them
  fx "$1" writestar 'disallowedTools: Write(*), Edit(*)'
  fx "$1" spacelist 'disallowedTools: Edit Write'
  fx "$1" spacelisttools 'tools: Read Edit'
  fx "$1" listspace 'tools:\n  - Read Edit'
  fx "$1" listcomma 'tools:\n  - Read, Edit'
  fx "$1" listpad 'tools:\n  - " Edit"'
  fx "$1" quotedinside 'disallowedTools: NotebookEdit, "Edit"'
  fx "$1" emptyentry 'tools: Read,,Edit'
  fx "$1" trailcomma 'tools: Read,'
  fx "$1" doublespace 'tools: Read,  Edit'
  fx "$1" lonestar 'tools: Read, Edit*'
  fx "$1" foldstrip 'disallowedTools: >-\n  Edit, Write'
  fx "$1" wholequoted 'tools: "Read, Edit"'
  fx "$1" mcpwild 'tools: Read, mcp__my-server__list_*'
  # tools, in every YAML form
  fx "$1" flowtools 'tools: [Read, Grep]'
  fx "$1" flowedit 'tools: [Read, Edit]'
  fx "$1" spacekey 'tools : Read, Grep'
  fx "$1" quotedkey '"tools": Read, Grep'
  fx "$1" quotedtools 'tools:\n  - "Read"\n  - '"'Edit'"
  fx "$1" quotedtoolentry 'tools: Read, "Edit"'
  fx "$1" squotedtoolentry "tools: Read, 'Write'"
  fx "$1" quotedpad 'tools: Read, " Edit "'
  fx "$1" listcomment0 'tools:\n  - Read\n# a note at column 0\n  - Edit'
  fx "$1" hashnospace 'tools: Read,#Edit'
  fx "$1" nosepedit 'tools: Read,Edit'
  fx "$1" padtools 'tools:   Read  ,   Edit   '
  fx "$1" wholeword 'tools: Read, Editor, Writer, NotebookEdit, mcp__fs__Write'
  fx "$1" emptylist 'tools: []'
  fx "$1" emptystring 'tools: ""'
  # a key that is not a plain unquoted name: yq can turn it into "" while Claude Code keeps the name
  fx "$1" seqkey '[disallowedTools]: Edit'
  fx "$1" seqkeyq '? [disallowedTools]\n: [Edit, Write]'
  fx "$1" seqkeynest '[[disallowedTools]]: Write'
  fx "$1" seqkeytag '!!seq [disallowedTools]: Edit'
  fx "$1" seqkeydash '? - disallowedTools\n: Edit'
  fx "$1" seqkeytools '[tools]: Read, Grep'
  fx "$1" dupseqkey 'tools: Read\n[tools]: Edit'
  fx "$1" mapkey '? {disallowedTools: x}\n: Edit'
  fx "$1" taggedkey '!!str disallowedTools: Edit'
  fx "$1" squotedkey "'disallowedTools': Edit"
  fx "$1" badkey 'bad.key: x'
  fx "$1" underkey '_hidden: x'
  fx "$1" digitkey '9abc: x'
  # permissionMode: the string plan is read only on cursor. Any other value or type is refused.
  fx "$1" planmode 'permissionMode: plan'
  fx "$1" planedit 'permissionMode: plan\ntools: Bash, Read, Edit, Write'
  fx "$1" planquoted 'permissionMode: "plan"'
  fx "$1" pmdefault 'permissionMode: default\ntools: Bash, Read, Edit, Write'
  fx "$1" pmmanual 'permissionMode: manual\ntools: Bash, Read, Edit'
  fx "$1" pmdont 'permissionMode: dontAsk\ntools: Read, Edit, Write'
  fx "$1" pmlist 'permissionMode: [plan]'
  fx "$1" pmmap 'permissionMode:\n  mode: plan'
  fx "$1" pmunknown 'permissionMode: explore'
  fx "$1" pmnumber 'permissionMode: 5'
  # a hooks key can block Edit or Write; the script cannot tell, so it is refused
  fx "$1" hashooks 'hooks:\n  PreToolUse:\n    - matcher: Edit|Write\ntools: Bash, Read, Edit, Write'
  # memory does not change the mode: ask still comes only from tools and disallowedTools
  fx "$1" memonly 'memory: project'
  fx "$1" memtools 'tools: Read\nmemory: project'
  # a tools or disallowedTools value that is neither a string nor a list of strings
  fx "$1" mapval 'tools:\n  Read: yes'
  fx "$1" numdeny 'disallowedTools: 5'
  fx "$1" nulltools 'tools:'
  fx "$1" booltools 'tools: true'
  fx "$1" listmap 'tools:\n  - Read: x'
  fx "$1" listnum 'disallowedTools:\n  - 5'
  # other frontmatter refusals
  fxraw "$1" nodesc 'name: nodesc\ntools: Read, Edit'
  fxraw "$1" emptydesc 'name: emptydesc\ndescription: ""'
  fxraw "$1" nulldesc 'name: nulldesc\ndescription:'
  fxraw "$1" blankdesc 'name: blankdesc\ndescription: "   "'
  fxraw "$1" numdesc 'name: numdesc\ndescription: 5'
  fxraw "$1" badyaml 'name: badyaml\ndescription: [unclosed'
  fxraw "$1" scalarfm 'just some text'
  fxraw "$1" listfm '- a\n- b'
  fxraw "$1" dupkey 'name: dupkey\ndescription: d\ntools: Read\ntools: Edit'
  fxraw "$1" midline 'name: midline\ndescription: use this --- when asked\ntools: Read'
  fxraw "$1" midlineend 'name: midlineend\ndescription: d\ndisallowedTools: Edit, Write # ---'
  fxraw "$1" 123 'name: 123\ndescription: d'
  fxraw "$1" spaced 'name: "spaced "\ndescription: d'
  # name forms: single quotes, trailing spaces, a comment, a name that starts with _
  fxraw "$1" sq "name: 'sq'\ndescription: d"
  fxraw "$1" trailsp 'name: trailsp    \ndescription: d'
  # (_under.md and -dash.md exist and are well formed, so the name alone is what they are refused for)
  fxraw "$1" _under 'name: _under\ndescription: d'
  fxraw "$1" -dash 'name: -dash\ndescription: d'
  # the closing line: trailing spaces are fine, ---- is not a closing line
  printf -- '---  \nname: trailclose\ndescription: d\ntools: Read\n---  \n\n# trailclose\n\n---\ntools: Edit\n' > "$1/.claude/agents/trailclose.md"
  printf -- '---\nname: fourdash\ndescription: d\n----\n\n# fourdash\n' > "$1/.claude/agents/fourdash.md"
  # the five real agents as they are in this worktree
  cp "$real_root"/.claude/agents/lls-*.md "$1/.claude/agents/"
  printf 'no frontmatter at all\n' > "$1/.claude/agents/bare.md"
  printf -- '---\nname: broken\ndescription: No closing line\n' > "$1/.claude/agents/broken.md"
  [ "${2:-}" = NONE ] || cp "${2:-$tmp/rules.default}" "$1/.claude/workflows/rules.md"
  git_ -C "$1" add .claude
  git_ -C "$1" commit -q -m base
}
write_cursor_cache() {
  local r=$1 common today
  common=$(git_ -C "$r" rev-parse --path-format=absolute --git-common-dir)
  today=$(date -u +%Y-%m-%d)
  printf '{"date":"%s","passing":["gpt-5.6-sol-high","composer-2.5","kimi-k3"],"failing":[]}\n' "$today" > "$common/lls-cursor-models.json"
  jq -e '.passing | index("gpt-5.6-sol-high")' "$common/lls-cursor-models.json" >/dev/null || fail "the cursor cache fixture is not valid JSON"
}
main="$tmp/main"
mkrepo "$main"
write_cursor_cache "$main"
git_ -C "$main" worktree add -q -b feat/lls-99-demo "$tmp/wt"
git_ -C "$main" worktree add -q -b feat/nokey "$tmp/wt-nokey"
other="$tmp/other"
mkrepo "$other"
git_ -C "$other" worktree add -q -b feat/lls-98-other "$tmp/other-wt"
# A repo whose main has no rules block, and one with the real agent and the real rules block.
norules="$tmp/norules"
mkrepo "$norules" NONE
git_ -C "$norules" worktree add -q -b feat/lls-96-norules "$tmp/norules-wt"
real="$tmp/real"
mkrepo "$real" "$real_root/.claude/workflows/rules.md"
cp "$real_root/.claude/agents/lls-implementer.md" "$real/.claude/agents/lls-implementer.md"
git_ -C "$real" add .claude
git_ -C "$real" commit -q -m agent
write_cursor_cache "$real"
git_ -C "$real" worktree add -q -b feat/lls-97-real "$tmp/real-wt"
wt="$tmp/wt"
printf 'TASK: build the thing\n' > "$tmp/task.md"
runner="$main/.claude/bin/run-agent.sh"  # the script copy to run, and the repo whose scratch/ it fills
rroot="$main"
out="$tmp/out"

# Runs the script with the stubs; leaves stdout, stderr and status files in $tmp.
# Cursor refuses a run without --model, so a cursor run that names none gets --model composer-2.5
# added here (the cache fixture lists it); RA_RAW=1 passes the arguments untouched.
run_ra() {  # <args...>
  local -a a=(${1+"$@"})
  if [ -z "${RA_RAW:-}" ] && [ "$#" -gt 0 ] && [[ " ${a[*]} " == *" --runtime cursor "* ]] && [[ " ${a[*]} " != *" --model "* ]]; then a+=(--model composer-2.5); fi
  rm -rf "$out" "$rroot/scratch"
  printf 'SENTINEL on the stdin of the script\n' | env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" ${a[@]+"${a[@]}"} > "$tmp/stdout" 2> "$tmp/stderr"
  echo $? > "$tmp/status"
}
status() { cat "$tmp/status"; }
# The arguments the stub got, one per line, without the last (the prompt).
stub_args() {
  local n i
  n=$(cat "$out/argc" 2>/dev/null) || return 1
  i=0
  while [ "$i" -lt $((n - 1)) ]; do cat "$out/arg.$i"; echo; i=$((i + 1)); done
}
stub_prompt() {
  local n
  n=$(cat "$out/argc" 2>/dev/null) || return 1
  cat "$out/arg.$((n - 1))"
}
lines() { printf '%s\n' "$@"; }

# 1. The documented command for each runtime, with and without --model.
# --add-dir makes the rules' scratch folder writable under the sandbox
cursor_base=(-p --trust --sandbox enabled --workspace "$wt" --output-format json --add-dir "$main/scratch/LLS-99")
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
want=$(lines "${cursor_base[@]}" --model composer-2.5)
if [ "$(status)" = 0 ] && [ "$(cat "$out/called")" = agent ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ] && [ -d "$main/scratch/LLS-99" ]
then pass "cursor, no model: agent -p --trust --sandbox enabled --workspace <wt> --output-format json --add-dir <root>/scratch/<key>, run from the worktree"
else fail "cursor, no model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --runtime cursor --model gpt-5.6-sol-high
want=$(lines "${cursor_base[@]}" --model gpt-5.6-sol-high)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ]
then pass "cursor, with model: the same command plus --model <id>"
else fail "cursor, with model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --runtime claude
want=$(lines -p --agent demo --output-format json)
if [ "$(status)" = 0 ] && [ "$(cat "$out/called")" = claude ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ]
then pass "claude, no model: claude -p --agent <agent> --output-format json, run from the worktree"
else fail "claude, no model: status $(status), cwd $(cat "$out/cwd" 2>/dev/null), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --runtime claude --model opus
want=$(lines -p --agent demo --output-format json --model opus)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ] && [ "$(cat "$out/cwd")" = "$wt" ]
then pass "claude, with model: the same command plus --model <id>"
else fail "claude, with model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

run_ra demo "$wt" "$tmp/task.md" --model opus --runtime claude
want=$(lines -p --agent demo --output-format json --model opus)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "the flags may come in either order"
else fail "flags in the other order: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

# claude names the agent, so --agent carries its own model and tools: never --mode ask there.
run_ra reviewer "$wt" "$tmp/task.md" --runtime claude
want=$(lines -p --agent reviewer --output-format json)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "claude, a read only agent: --agent <agent> and no --mode"
else fail "claude, reviewer: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

# cursor: --mode ask when the agent's frontmatter allows neither Edit nor Write.
mode_case() {  # <agent> <ask|plain> <why>
  run_ra "$1" "$wt" "$tmp/task.md" --runtime cursor
  if [ "$2" = ask ]; then want=$(lines "${cursor_base[@]}" --mode ask --model composer-2.5); else want=$(lines "${cursor_base[@]}" --model composer-2.5); fi
  if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
  then pass "cursor, $3"
  else fail "cursor, $3: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi
}
mode_case reviewer ask "an agent with disallowedTools Edit, Write runs with --mode ask"
mode_case runner ask "an agent whose tools name neither Edit nor Write (and no disallowedTools) runs with --mode ask"
mode_case implementer plain "an agent whose tools name Edit and Write runs without --mode"
mode_case demo plain "an agent with no tools line and no disallowedTools runs without --mode"
mode_case notebook plain "disallowing only NotebookEdit does not count as disallowing Edit"
mode_case writeonly plain "an agent whose tools name Write but not Edit runs without --mode"
mode_case denyboth ask "disallowedTools Edit, Write and no tools line runs with --mode ask"
mode_case denyedit ask "disallowedTools naming only Edit runs with --mode ask"
mode_case denywrite ask "disallowedTools naming only Write runs with --mode ask"
mode_case toolsedit plain "tools Read, Edit runs without --mode"
mode_case bodytools plain "a tools or disallowedTools line in the body, after the frontmatter, is not read"
mode_case commenttools ask "a YAML comment on the tools line is not a tool: 'tools: Read, Grep # was Edit' runs with --mode ask"
mode_case commentdeny plain "a YAML comment on the disallowedTools line is not a tool either"
mode_case listread ask "tools as a YAML list naming neither Edit nor Write (a comment on an item is no tool) runs with --mode ask"
mode_case listedit plain "tools as a YAML list naming Edit runs without --mode"
mode_case listflush plain "tools as a YAML list not indented under its key, naming Write, runs without --mode"
mode_case listdeny ask "disallowedTools as a YAML list naming Edit and Write runs with --mode ask"
mode_case listdenynb plain "disallowedTools as a YAML list naming only NotebookEdit runs without --mode"
mode_case listother ask "a list under another key (skills: - Edit) is not the tools list, so tools Read alone runs with --mode ask"
# The frontmatter is YAML read by yq. tools and disallowedTools are accepted in ONE canonical form: a
# string of plain entries separated by ", " or ",", or a list of such strings. A value may be a block
# scalar that keeps no final newline, a plain scalar that continues on the next line, a flow list on
# one line or on two, quoted list items, a space before the colon, or a comment at column 0 inside a
# list. A key is a plain unquoted name. A quoted key and every other key shape are refused below.
mode_case foldstrip ask "disallowedTools as a folded block scalar with no final newline (>-) naming Edit, Write runs with --mode ask"
mode_case wholequoted plain "a whole quoted string (tools: \"Read, Edit\") holds the entries Read and Edit, so it runs without --mode"
mode_case mcpwild ask "an MCP name with a trailing wildcard is a plain entry that is not Edit or Write, --mode ask"
mode_case plaincont ask "disallowedTools as a plain scalar continued on the next line, naming Edit, Write, runs with --mode ask"
mode_case flowdeny ask "disallowedTools as a one line flow list [Edit, Write] runs with --mode ask"
mode_case flowmulti ask "disallowedTools as a flow list over two lines runs with --mode ask"
mode_case flowdenynb plain "disallowedTools as a flow list naming neither Edit nor Write runs without --mode"
mode_case quoteddeny ask "disallowedTools as a list of quoted items \"Edit\" and 'Write' runs with --mode ask"
mode_case spacedeny ask "a space before the colon (disallowedTools : Edit, Write) runs with --mode ask"
mode_case nosepdeny ask "entries split on the comma alone: NotebookEdit,Write (no space) runs with --mode ask"
mode_case commentindeny ask "a comment at column 0 inside a disallowedTools list does not end the list"
mode_case flowtools ask "tools as a one line flow list naming neither Edit nor Write runs with --mode ask"
mode_case flowedit plain "tools as a one line flow list naming Edit runs without --mode"
mode_case spacekey ask "a space before the colon (tools : Read, Grep) runs with --mode ask"
mode_case quotedtools plain "tools as a list of quoted items naming 'Edit' runs without --mode"
mode_case listcomment0 plain "a comment at column 0 inside a tools list does not end the list: Edit after it counts"
mode_case nosepedit plain "entries split on the comma alone: tools: Read,Edit (no space) runs without --mode"
mode_case wholeword ask "names are whole: Editor, Writer, NotebookEdit and mcp__fs__Write are not Edit or Write, --mode ask"
mode_case emptylist ask "tools: [] names neither Edit nor Write: --mode ask"
mode_case emptystring ask "tools: \"\" names neither Edit nor Write: --mode ask"
mode_case trailclose ask "a closing --- line with trailing spaces closes the frontmatter (a later tools line is the body)"
mode_case sq plain "a single quoted name ('sq') is the name"
mode_case trailsp plain "a name followed by spaces is the name"
# The five real agents read as before.
mode_case lls-implementer plain "the real lls-implementer runs without --mode"
mode_case lls-ui-builder plain "the real lls-ui-builder runs without --mode"
mode_case lls-reviewer ask "the real lls-reviewer runs with --mode ask"
mode_case lls-test-runner ask "the real lls-test-runner runs with --mode ask"
mode_case lls-story-drafter plain "the real lls-story-drafter runs without --mode"
# permissionMode plan is read only, even when tools name Edit and Write. A quoted plan is the same
# string. Any other value or type is refused below, and the message names it.
mode_case planmode ask "permissionMode plan and no tools line runs with --mode ask"
mode_case planedit ask "permissionMode plan with tools Edit and Write still runs with --mode ask"
mode_case planquoted ask "permissionMode: \"plan\" (a quoted string equal to plan) runs with --mode ask"
mode_case memonly plain "memory alone does not force --mode ask (the tools rule is unchanged)"
mode_case memtools ask "tools Read plus memory still runs with --mode ask (memory is not read for the mode)"
run_ra planmode "$wt" "$tmp/task.md" --runtime claude
want=$(lines -p --agent planmode --output-format json)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "claude, permissionMode plan: the agent is named and no --mode is passed"
else fail "claude, permissionMode plan: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi
# A leading BOM is stripped, so the file reads like the same agent without one.
printf -- '---\nname: nobom\ndescription: d\n---\n\n# same body\n\nLine one.\n' > "$wt/.claude/agents/nobom.md"
printf '\357\273\277---\nname: bomagent\ndescription: d\n---\n\n# same body\n\nLine one.\n' > "$wt/.claude/agents/bomagent.md"
for rt in cursor claude; do
  run_ra nobom "$wt" "$tmp/task.md" --runtime $rt
  twin_status=$(status)
  twin_args=$(stub_args)
  twin_prompt=$(stub_prompt)
  run_ra bomagent "$wt" "$tmp/task.md" --runtime $rt
  if [ "$rt" = cursor ]; then same_cmd=$( [ "$(stub_args)" = "$twin_args" ] && echo yes || echo no)
  else want=$(lines -p --agent bomagent --output-format json); same_cmd=$( [ "$(stub_args)" = "$want" ] && echo yes || echo no); fi
  if [ "$(status)" = 0 ] && [ "$twin_status" = 0 ] && [ "$same_cmd" = yes ] && [ "$(stub_prompt)" = "$twin_prompt" ]
  then pass "$rt: an agent file with a leading BOM reads like the same file without one"
  else fail "$rt: a leading BOM: status $(status) (twin $twin_status), same command $same_cmd, stderr $(cat "$tmp/stderr")"; fi
done
# CRLF in the agent body: the cursor prompt starts at the first text line, as the LF twin does.
printf -- '---\nname: lftwin\ndescription: d\ndisallowedTools: Edit\n---\n\nfirst line of the body\nsecond\n' > "$wt/.claude/agents/lftwin.md"
printf '%s' $'---\r\nname: crlfbody\r\ndescription: d\r\ndisallowedTools: Edit\r\n---\r\n\r\nfirst line of the body\r\nsecond\r\n' > "$wt/.claude/agents/crlfbody.md"
run_ra lftwin "$wt" "$tmp/task.md" --runtime cursor
twin_status=$(status)
twin_args=$(stub_args)
twin_prompt=$(stub_prompt)
run_ra crlfbody "$wt" "$tmp/task.md" --runtime cursor
crlf_first=$(stub_prompt | head -n 1)
if [ "$(status)" = 0 ] && [ "$twin_status" = 0 ] && [ "$(stub_args)" = "$twin_args" ] && [ "$(stub_prompt)" = "$twin_prompt" ] \
  && [ "$crlf_first" = "first line of the body" ] && ! stub_prompt | grep -q $'\r'
then pass "cursor: a CRLF agent body starts at its first text line, like the same file with LF"
else fail "cursor CRLF body: status $(status) (twin $twin_status), first line '$(printf '%s' "$crlf_first" | od -An -tx1)', stderr $(cat "$tmp/stderr")"; fi
run_ra reviewer "$wt" "$tmp/task.md" --runtime cursor --model gpt-5.6-sol-high
want=$(lines "${cursor_base[@]}" --mode ask --model gpt-5.6-sol-high)
if [ "$(status)" = 0 ] && [ "$(stub_args)" = "$want" ]
then pass "cursor, a read only agent with a model: --mode ask, then --model <id>"
else fail "cursor, reviewer with a model: status $(status), got: $(stub_args 2>&1 | tr '\n' ' ') / $(cat "$tmp/stderr")"; fi

# The runtime's stdin is /dev/null, not the script's (run_ra feeds the script a line of text).
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ -f "$out/stdin" ] && [ ! -s "$out/stdin" ]
then pass "the runtime reads /dev/null on stdin, not the script's stdin"
else fail "the runtime's stdin: status $(status), got '$(cat "$out/stdin" 2>/dev/null)'"; fi

# Relative worktree and task paths, and a symlinked worktree, work from any folder: the runtime still
# runs in the resolved worktree and the answer lands under the main checkout.
rm -rf "$out" "$main/scratch"
ln -s wt "$tmp/wt-link"
for rel in "wt:task.md" "./wt/:./task.md" "wt-link:task.md"; do
  rel_wt=${rel%%:*}; rel_task=${rel##*:}
  rm -rf "$out" "$main/scratch"
  (cd "$tmp" && env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" demo "$rel_wt" "$rel_task" --runtime cursor --model composer-2.5 > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null)
  st=$?
  printed=$(cat "$tmp/stdout")
  if [ "$st" = 0 ] && [ "$(cat "$out/cwd")" = "$wt" ] && case $printed in "$main/scratch/LLS-99/runs/"*.json) true ;; *) false ;; esac \
    && [ "$(stub_args)" = "$(lines -p --trust --sandbox enabled --workspace "$wt" --output-format json --add-dir "$main/scratch/LLS-99" --model composer-2.5)" ] \
    && stub_prompt | grep -q 'TASK: build the thing'
  then pass "relative paths worktree '$rel_wt' and task '$rel_task' work"
  else fail "relative paths '$rel_wt' '$rel_task': exit $st, cwd $(cat "$out/cwd" 2>/dev/null), stdout '$printed', stderr $(cat "$tmp/stderr")"; fi
done
rm "$tmp/wt-link"

# Placeholders in the task text are left as written; only the rules block is filled.
printf 'TASK: keep {wt} and {key} as they are\n' > "$tmp/task-braces.md"
run_ra demo "$wt" "$tmp/task-braces.md" --runtime claude
if [ "$(status)" = 0 ] && stub_prompt | grep -qF 'TASK: keep {wt} and {key} as they are'
then pass "placeholders in the task text are not filled"
else fail "the task text was changed: $(stub_prompt)"; fi

# 2. The prompt. claude: the filled rules block then the task (--agent supplies the body). cursor: the
# agent body without its frontmatter, the filled rules block, the task, in that order.
rules_part=$(printf 'RULES wt=%s root=%s key=LLS-99 c7=()' "$wt" "$main")
run_ra demo "$wt" "$tmp/task.md" --runtime claude
want_prompt=$(printf '%s\n\nTASK: build the thing\n' "$rules_part")
if [ "$(stub_prompt)" = "$want_prompt" ]
then pass "claude: the prompt is the filled rules block then the task, no agent body"
else fail "claude: the prompt differs:
$(stub_prompt)"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
want_prompt=$(printf '# demo\n\nDo the demo.\n\n%s\n\nTASK: build the thing\n' "$rules_part")
if [ "$(stub_prompt)" = "$want_prompt" ]
then pass "cursor: the prompt is the body, the filled rules and the task"
else fail "cursor: the prompt differs:
$(stub_prompt)"; fi
if [ -z "$(stub_prompt)" ]; then fail "the frontmatter check has no prompt to read"
elif stub_prompt | grep -q -e '^---$' -e 'description: A demo agent'
then fail "the frontmatter reached the prompt"; else pass "the frontmatter is not in the prompt"; fi

# The real agent and the real rules block: every placeholder filled, the parts in order.
runner="$real/.claude/bin/run-agent.sh"; rroot="$real"
rwt="$tmp/real-wt"
run_ra lls-implementer "$rwt" "$tmp/task.md" --runtime cursor
p=$(stub_prompt)
if [ -z "$p" ]; then fail "the real rules block check has no prompt to read"
elif printf '%s' "$p" | grep -q -e '{wt}' -e '{root}' -e '{key}' -e '{c7}'
then fail "the real rules block still holds a placeholder"; else pass "the real rules block has every placeholder filled"; fi
a=$(printf '%s' "$p" | grep -n '^# lls-implementer$' | head -n1 | cut -d: -f1)
r=$(printf '%s' "$p" | grep -n 'HARD RULES (binding)' | head -n1 | cut -d: -f1)
t=$(printf '%s' "$p" | grep -n '^TASK: build the thing$' | head -n1 | cut -d: -f1)
if [ -n "$a" ] && [ -n "$r" ] && [ -n "$t" ] && [ "$a" -lt "$r" ] && [ "$r" -lt "$t" ] && [ "$a" = 1 ]
then pass "the real cursor prompt runs agent, rules, task, and starts with the agent body"
else fail "the real prompt order: agent line ${a:-none}, rules line ${r:-none}, task line ${t:-none}"; fi
# the rules block wraps this sentence over two lines, so the prompt is read with its whitespace squeezed
if printf '%s' "$p" | tr -s '[:space:]' ' ' | grep -qF "anything outside $rwt (scratch files under $real/scratch/LLS-97 allowed)"
then pass "the real rules name the worktree, the root and the ticket key"
else fail "the real rules do not name $rwt, $real and LLS-97"; fi
run_ra lls-implementer "$rwt" "$tmp/task.md" --runtime claude
p=$(stub_prompt)
if [ -n "$p" ] && ! printf '%s' "$p" | grep -q '^# lls-implementer$' && [ "$(printf '%s\n' "$p" | head -n 1)" = "$(head -n 1 "$real_root/.claude/workflows/rules.md")" ] \
  && printf '%s\n' "$p" | tail -n 1 | grep -q '^TASK: build the thing$'
then pass "the real claude prompt is the rules block then the task, with no agent body"
else fail "the real claude prompt: $(printf '%s' "$p" | head -n 3)"; fi
runner="$main/.claude/bin/run-agent.sh"; rroot="$main"

# The rules block is read from main, not from the worktree an agent may write: a changed copy in
# the worktree, committed or not, is ignored.
printf 'WEAKENED RULES key={key}\n' > "$wt/.claude/workflows/rules.md"
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ "$(stub_prompt)" = "$(printf '%s\n\nTASK: build the thing\n' "$rules_part")" ]
then pass "a changed rules.md in the worktree is ignored: the prompt holds the rules of main"
else fail "the worktree copy of rules.md was used: status $(status), prompt: $(stub_prompt)"; fi
rm "$wt/.claude/workflows/rules.md"
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ "$(stub_prompt)" = "$(printf '%s\n\nTASK: build the thing\n' "$rules_part")" ]
then pass "a rules.md deleted from the worktree does not matter either"
else fail "a deleted worktree rules.md mattered: status $(status), stderr $(cat "$tmp/stderr")"; fi
git_ -C "$wt" checkout -q -- .claude/workflows/rules.md

# Nor is the working copy of the main checkout the source: its file is dirty (changed, not committed)
# and the prompt still holds the committed text of main.
printf 'DIRTY RULES in the main checkout key={key}\n' > "$main/.claude/workflows/rules.md"
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ "$(stub_prompt)" = "$(printf '%s\n\nTASK: build the thing\n' "$rules_part")" ]
then pass "an uncommitted change to rules.md in the main checkout is ignored: the prompt holds the committed text"
else fail "the dirty rules.md of the main checkout was used: status $(status), prompt: $(stub_prompt)"; fi
git_ -C "$main" checkout -q -- .claude/workflows/rules.md
# A tag named main must not win over the branch: the rules come from refs/heads/main.
tagrepo="$tmp/tagrepo"
mkrepo "$tagrepo"
git_ -C "$tagrepo" worktree add -q -b side "$tmp/tag-side"
printf 'TAG RULES key={key}\n' > "$tmp/tag-side/.claude/workflows/rules.md"
git_ -C "$tmp/tag-side" add .claude/workflows/rules.md
git_ -C "$tmp/tag-side" commit -q -m tagged
git_ -C "$tagrepo" tag main side
git_ -C "$tagrepo" worktree add -q -b feat/lls-94-tag "$tmp/tagrepo-wt"
runner="$tagrepo/.claude/bin/run-agent.sh"; rroot="$tagrepo"
run_ra demo "$tmp/tagrepo-wt" "$tmp/task.md" --runtime claude
if [ "$(git_ -C "$tagrepo" show main:.claude/workflows/rules.md 2>/dev/null)" != "$(git_ -C "$tagrepo" show refs/heads/main:.claude/workflows/rules.md)" ] \
  && [ "$(status)" = 0 ] && stub_prompt | grep -q '^RULES wt=' && ! stub_prompt | grep -q 'TAG RULES'
then pass "a tag named main does not win: the rules come from the branch, refs/heads/main"
else fail "a tag named main was used (or the fixture did not make main ambiguous): status $(status), prompt: $(stub_prompt)"; fi
runner="$main/.claude/bin/run-agent.sh"; rroot="$main"

# 3. The answer is saved under scratch/<key>/runs/ and its path printed, alone on stdout.
run_ra demo "$wt" "$tmp/task.md" --runtime claude
printed=$(cat "$tmp/stdout")
if [ "$(status)" = 0 ] && [ "$(wc -l < "$tmp/stdout" | tr -d ' ')" = 1 ] \
  && case $printed in "$main/scratch/LLS-99/runs/"*.json) true ;; *) false ;; esac \
  && [ "$(cat "$printed")" = '{"result":"stub claude"}' ] && grep -q 'stub noise on stderr' "$tmp/stderr"
then pass "the JSON answer (the runtime's stdout only, not its stderr) is saved under scratch/LLS-99/runs/ and its path is printed"
else fail "the answer path: status $(status), stdout '$printed', stderr $(cat "$tmp/stderr")"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
printed=$(cat "$tmp/stdout")
if [ "$(cat "$printed" 2>/dev/null)" = '{"result":"stub agent"}' ]
then pass "the cursor answer is saved the same way"
else fail "the cursor answer: stdout '$printed'"; fi

# The root is the main checkout even when the script runs from its copy in the worktree, and the
# worktree is still judged against the repo the script lives in.
rm -rf "$out" "$main/scratch"
env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$wt/.claude/bin/run-agent.sh" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
printed=$(cat "$tmp/stdout")
if [ "$st" = 0 ] && case $printed in "$main/scratch/LLS-99/runs/"*.json) true ;; *) false ;; esac
then pass "run from the script copy inside the worktree, the answer still lands under the main checkout"
else fail "run from the worktree copy: exit $st, stdout '$printed', stderr $(cat "$tmp/stderr")"; fi
rm -rf "$out" "$main/scratch"
env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$wt/.claude/bin/run-agent.sh" demo "$main" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
if [ "$st" = 2 ] && grep -q 'main checkout' "$tmp/stderr" && [ ! -e "$out/called" ]
then pass "run from the worktree copy, the main checkout is still refused"
else fail "main checkout from the worktree copy: exit $st, stderr $(cat "$tmp/stderr")"; fi

# The ticket key from the branch name: a subtask number stays whole, the key may start or end the
# branch name, case does not matter, and lls-NUMBER must not sit inside a longer word.
n=0
for pair in "feat/lls-5.12-flight:LLS-5.12" "lls-7-start:LLS-7" "feat/lls-8:LLS-8" "feat/LLS-9-upper:LLS-9" "Feat/Lls-10.2.3:LLS-10.2.3" "fix/lls-11.x:LLS-11"; do
  br=${pair%%:*}; want_key=${pair##*:}; n=$((n + 1))
  git_ -C "$main" worktree add -q -b "$br" "$tmp/wt-key$n"
  run_ra demo "$tmp/wt-key$n" "$tmp/task.md" --runtime claude
  printed=$(cat "$tmp/stdout")
  if [ "$(status)" = 0 ] && case $printed in "$main/scratch/$want_key/runs/"*.json) true ;; *) false ;; esac \
    && stub_prompt | grep -q "key=$want_key "
  then pass "branch $br gives the key $want_key"
  else fail "branch $br: wanted $want_key, status $(status), stdout '$printed', stderr $(cat "$tmp/stderr")"; fi
done

# 4. A runtime that fails: its status is the script's status, and the saved answer is still named.
rm -rf "$out" "$main/scratch"
env PATH="$tmp/stubs:/usr/bin:/bin" STUB_OUT="$out" STUB_EXIT=3 "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
if [ "$st" = 3 ] && [ -f "$(cat "$tmp/stdout")" ] && grep -q 'exited with status 3' "$tmp/stderr" \
  && [ "$(cat "$(cat "$tmp/stdout")")" = '{"result":"stub claude"}' ]
then pass "a failing runtime exits with its status, saves its output as the answer, names it and says so"
else fail "a failing runtime: exit $st, stdout '$(cat "$tmp/stdout")', stderr $(cat "$tmp/stderr")"; fi

# 5. Refusals. Each exits 2 with its own message, before any runtime is called and before
# anything is written under scratch/.
refused() {  # <label> <message part> <script args...>
  local label=$1 needle=$2
  shift 2
  run_ra "$@"
  if [ "$(status)" != 2 ]; then fail "$label: exit $(status), wanted a refusal with exit 2: $(cat "$tmp/stderr")"
  elif ! grep -q -- "$needle" "$tmp/stderr"; then fail "$label: the message lacks '$needle': $(cat "$tmp/stderr")"
  elif [ -e "$out/called" ]; then fail "$label: a runtime was called ($(cat "$out/called"))"
  elif [ -e "$rroot/scratch" ]; then fail "$label: scratch/ was written"
  elif [ -s "$tmp/stdout" ]; then fail "$label: printed an answer path: $(cat "$tmp/stdout")"
  else pass "$label"; fi
}
refused "unknown runtime is refused" "unknown runtime: fast" demo "$wt" "$tmp/task.md" --runtime fast
refused "a missing --runtime is refused" "unknown runtime: none" demo "$wt" "$tmp/task.md"
refused "an unknown agent is refused" "unknown agent: nope" nope "$wt" "$tmp/task.md" --runtime claude
refused "an agent name that climbs out of the folder is refused" "unknown agent: ../agents/demo" ../agents/demo "$wt" "$tmp/task.md" --runtime claude
refused "an empty agent name is refused" "unknown agent:" "" "$wt" "$tmp/task.md" --runtime claude
refused "an agent file with no frontmatter is refused" "no frontmatter" bare "$wt" "$tmp/task.md" --runtime claude
refused "an agent file with no closing frontmatter line is refused" "no closing" broken "$wt" "$tmp/task.md" --runtime claude
for rt in claude cursor; do
  refused "$rt: an agent whose frontmatter name is not its file name is refused" "name 'some-other-name'" wrongname "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an agent whose name is only a longer name than its file name is refused" "name 'demo-long'" demo-lon "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an agent with no name in its frontmatter is refused (a name: line in the body does not count)" "no name:" noname "$wt" "$tmp/task.md" --runtime $rt
done
mode_case quoted plain "a quoted frontmatter name with a comment is the name"
for rt in claude cursor; do
  refused "$rt: an agent with a name but no description is refused (Claude Code skips it)" "no description" nodesc "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an empty description is refused" "no description" emptydesc "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a description with no value is refused" "no description" nulldesc "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a description of spaces is refused" "no description" blankdesc "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a description that is not text is refused" "no description" numdesc "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a frontmatter that is not YAML is refused" "does not parse" badyaml "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a frontmatter that is a text, not a mapping, is refused" "not a YAML mapping" scalarfm "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a frontmatter that is a list, not a mapping, is refused" "not a YAML mapping" listfm "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a key that is given twice is refused" "twice" dupkey "$wt" "$tmp/task.md" --runtime $rt
  # a key must be a plain unquoted name; yq would otherwise read a non scalar key as ""
  refused "$rt: a non scalar key [disallowedTools]: Edit is refused" "not a plain name" seqkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an explicit non scalar key (? [disallowedTools]) is refused" "not a plain name" seqkeyq "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a nested non scalar key [[disallowedTools]] is refused" "not a plain name" seqkeynest "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a tagged sequence key (!!seq [disallowedTools]) is refused" "not a plain name" seqkeytag "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a sequence key (? - disallowedTools) is refused" "not a plain name" seqkeydash "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a non scalar key [tools]: Read, Grep is refused" "not a plain name" seqkeytools "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools: Read beside [tools]: Edit is refused (a duplicate for Claude Code, two keys for yq)" "not a plain name" dupseqkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a mapping key (? {disallowedTools: x}) is refused" "not a plain name" mapkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a tagged key (!!str disallowedTools) is refused" "not a plain name" taggedkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a quoted key (\"disallowedTools\": Edit, Write) is refused" "not a plain name" quotedkeydeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a quoted key (\"tools\": Read, Grep) is refused" "not a plain name" quotedkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a single quoted key ('disallowedTools') is refused" "not a plain name" squotedkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a key outside the plain name pattern (bad.key) is refused" "not a plain name" badkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a key that starts with _ is refused" "not a plain name" underkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a key that starts with a digit is refused" "not a plain name" digitkey "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode dontAsk is refused, naming the value" 'permissionMode is "dontAsk"' pmdont "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode default is refused, naming the value" 'permissionMode is "default"' pmdefault "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode manual is refused, naming the value" 'permissionMode is "manual"' pmmanual "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode as a list [plan] is refused, naming the value" 'permissionMode is \["plan"\]' pmlist "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode as a map is refused, naming the value" 'permissionMode is {"mode":"plan"}' pmmap "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a hooks key is refused" "hooks key" hashooks "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode explore is refused (not the string plan)" "permissionMode" pmunknown "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: permissionMode as a number is refused" "permissionMode" pmnumber "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a name that is not text (name: 123) is refused" "no name:" 123 "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a quoted name with a trailing space is not the file name" "name 'spaced '" spaced "$wt" "$tmp/task.md" --runtime $rt
  # Claude Code ends the frontmatter at the first --- anywhere, even in the middle of a line, and yq
  # does not: a frontmatter line holding --- is refused
  refused "$rt: a frontmatter line holding --- in the middle is refused (Claude Code ends the frontmatter there)" "line 3 of its frontmatter contains ---" midline "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a frontmatter line that ends in a comment holding --- is refused" "line 4 of its frontmatter contains ---" midlineend "$wt" "$tmp/task.md" --runtime $rt
  # a YAML anchor, alias or merge key anywhere in the frontmatter is refused: yq and Claude Code can
  # disagree on what a merge key overrides
  refused "$rt: an anchor with its alias for disallowedTools is refused" "anchor, alias or merge key" anchordeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a merge key (<<: *anchor) is refused" "anchor, alias or merge key" mergedeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a merge key that overrides an explicit disallowedTools (yq reads Edit, Write, Claude Code NotebookEdit) is refused" "anchor, alias or merge key" mergeoverride "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an anchor that no alias uses is refused too" "anchor, alias or merge key" anchorunused "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an anchor on the tools value is refused" "anchor, alias or merge key" anchortools "$wt" "$tmp/task.md" --runtime $rt
  # tools and disallowedTools hold plain entries only: anything else is refused, naming the entry.
  refused "$rt: disallowedTools: Edit(secrets/**) is refused, naming the entry (Claude Code removes the whole tool for a specifier)" 'entry "Edit(secrets/\*\*)"' editpat "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: disallowedTools: Write(*), Edit(*) is refused, naming the entry" 'entry "Write(\*)"' writestar "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: disallowedTools: Edit Write (a space separated string) is refused, naming the entry" 'entry "Edit Write"' spacelist "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools: Read Edit (a space separated string) is refused, naming the entry" 'its tools has the entry "Read Edit"' spacelisttools "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools as a list holding the item 'Read Edit' is refused, naming the entry" 'entry "Read Edit"' listspace "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools as a list holding the item 'Read, Edit' is refused" 'entry "Read, Edit"' listcomma "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a list item with a leading space is refused" 'entry " Edit"' listpad "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: quotes inside a disallowedTools entry (NotebookEdit, \"Edit\") are refused" 'entry "\\"Edit\\""' quotedinside "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: quotes inside a tools entry (Read, \"Edit\") are refused" 'entry "\\"Edit\\""' quotedtoolentry "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: single quotes inside a tools entry (Read, 'Write') are refused" "entry \"'Write'\"" squotedtoolentry "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: single quotes inside a disallowedTools entry are refused" "entry \"'Write'\"" squotedentry "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: spaces inside the quotes of an entry are refused" 'entry "\\" Edit \\""' quotedpad "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an empty entry (Read,,Edit) is refused" 'entry ""' emptyentry "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a trailing comma (an empty entry) is refused" 'entry ""' trailcomma "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: two spaces after a comma (Read,  Edit) are refused" 'entry " Edit"' doublespace "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: padded entries ('  NotebookEdit  ,   Write   ') are refused" 'entry "NotebookEdit  "' paddeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: padded tools entries are refused" 'entry "Read  "' padtools "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an entry that starts with # (Read,#Edit) is refused" 'entry "#Edit"' hashnospace "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a wildcard on a plain tool name (Edit*) is refused" 'entry "Edit\*"' lonestar "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a folded block scalar that keeps its final newline (>) is refused" 'its disallowedTools has the entry' foldeddeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a literal block scalar (|) that keeps its final newline is refused" 'its disallowedTools has the entry' literaldeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools as a mapping is refused (fail closed)" "its tools value" mapval "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools with no value is refused" "its tools value" nulltools "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: tools as a boolean is refused" "its tools value" booltools "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a tools list holding a mapping is refused" "its tools value" listmap "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: disallowedTools as a number is refused" "its disallowedTools value" numdeny "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a disallowedTools list holding a number is refused" "its disallowedTools value" listnum "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: a closing line of four dashes is not the closing line" "closing line" fourdash "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an agent name that starts with - is refused" "unknown agent: -dash" -dash "$wt" "$tmp/task.md" --runtime $rt
  refused "$rt: an agent name that starts with _ is refused" "unknown agent: _under" _under "$wt" "$tmp/task.md" --runtime $rt
done
# yq reads the frontmatter, so a missing yq is a refusal, before anything else is done
rm -rf "$out" "$main/scratch"
env PATH="$tmp/emptybin" STUB_OUT="$out" "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
if [ "$st" = 2 ] && grep -q 'yq is required' "$tmp/stderr" && [ ! -e "$out/called" ] && [ ! -e "$main/scratch" ]
then pass "a missing yq is refused before anything is written"
else fail "no yq: exit $st: $(cat "$tmp/stderr")"; fi
# the arguments are checked before yq is looked for (the header says so)
rm -rf "$out" "$main/scratch"
env PATH="$tmp/emptybin" STUB_OUT="$out" "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime fast > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
if [ "$st" = 2 ] && grep -q 'unknown runtime: fast' "$tmp/stderr" && ! grep -q 'yq' "$tmp/stderr"
then pass "the arguments are checked before yq: an unknown runtime is refused as such with no yq on the PATH"
else fail "no yq and an unknown runtime: exit $st: $(cat "$tmp/stderr")"; fi
# a yq that is not mikefarah yq v4 is refused, saying which yq is needed (the Python yq has no --front-matter)
mkyq() {  # <dir> <version line>
  mkdir -p "$1"
  printf '#!/bin/bash\n[ "${1:-}" = --version ] && { echo "%s"; exit 0; }\necho "yq stub: unexpected call $*" >&2\nexit 1\n' "$2" > "$1/yq"
  chmod +x "$1/yq"
}
yq_case() {  # <label> <version line>
  mkyq "$tmp/fakeyq" "$2"
  rm -rf "$out" "$main/scratch"
  env PATH="$tmp/fakeyq:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
  st=$?
  if [ "$st" = 2 ] && grep -q 'mikefarah yq v4' "$tmp/stderr" && grep -q -F -- "$2" "$tmp/stderr" && [ ! -e "$out/called" ] && [ ! -e "$main/scratch" ]
  then pass "$1"
  else fail "$1: exit $st: $(cat "$tmp/stderr")"; fi
}
yq_case "the Python yq (yq 3.4.3) is refused, saying that mikefarah yq v4 is needed" "yq 3.4.3"
yq_case "a mikefarah yq v3 is refused" "yq (https://github.com/mikefarah/yq/) version 3.4.1"
yq_case "a mikefarah yq v5 is refused" "yq (https://github.com/mikefarah/yq/) version v5.0.1"
yq_case "a yq whose version line does not name mikefarah is refused" "yq version v4.53.3"
rm -rf "$tmp/fakeyq"
refused "a worktree path that does not exist is refused" "is not a directory" demo "$tmp/nowhere" "$tmp/task.md" --runtime claude
mkdir "$tmp/plain"
refused "a folder that is not in any git repo is refused" "is not a git worktree" demo "$tmp/plain" "$tmp/task.md" --runtime claude
# git environment variables must not steer the worktree checks: with GIT_DIR naming another worktree,
# a plain folder is still not a worktree (a script run from a git hook inherits these).
export GIT_DIR="$main/.git/worktrees/wt"
refused "GIT_DIR naming another worktree does not make a plain folder one" "is not a git worktree" demo "$tmp/plain" "$tmp/task.md" --runtime claude
export GIT_WORK_TREE="$tmp/plain"
refused "GIT_DIR with GIT_WORK_TREE does not make a plain folder one" "is not a git worktree" demo "$tmp/plain" "$tmp/task.md" --runtime claude
export GIT_COMMON_DIR="$main/.git" GIT_INDEX_FILE="$tmp/no-index"
refused "GIT_COMMON_DIR and GIT_INDEX_FILE do not either" "is not a git worktree" demo "$tmp/plain" "$tmp/task.md" --runtime claude
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE
# GIT_COMMON_DIR naming this repo would make git report it as the common dir of every worktree, so a
# worktree of ANOTHER repo would pass as this repo's own: it must still be refused.
export GIT_COMMON_DIR="$main/.git"
refused "GIT_COMMON_DIR naming this repo does not make a worktree of another repo one of its own" "not a worktree of this repo" demo "$tmp/other-wt" "$tmp/task.md" --runtime claude
unset GIT_COMMON_DIR
mkdir -p "$wt/sub"
refused "a folder inside a worktree is refused" "top folder of a worktree" demo "$wt/sub" "$tmp/task.md" --runtime claude
refused "the main checkout is refused" "main checkout" demo "$main" "$tmp/task.md" --runtime claude
refused "a worktree of another repo is refused" "not a worktree of this repo" demo "$tmp/other-wt" "$tmp/task.md" --runtime claude
refused "the main checkout of another repo is refused" "not a worktree of this repo" demo "$other" "$tmp/task.md" --runtime claude
refused "a missing task file is refused" "task file" demo "$wt" "$tmp/no-task.md" --runtime claude
refused "a task that is a folder is refused" "task file" demo "$wt" "$tmp/plain" --runtime claude
# a file that exists but cannot be read is a refusal too, not a raw cat error (skipped where chmod 000
# does not stop the reader, as for root)
printf 'locked\n' > "$tmp/locked.md"
chmod 000 "$tmp/locked.md"
if [ -r "$tmp/locked.md" ]; then pass "SKIPPED an unreadable task file and agent file are refused (this user can read a mode 000 file)"
else
  refused "an unreadable task file is refused" "task file" demo "$wt" "$tmp/locked.md" --runtime claude
  cp "$wt/.claude/agents/demo.md" "$wt/.claude/agents/locked.md"
  chmod 000 "$wt/.claude/agents/locked.md"
  refused "an unreadable agent file is refused" "unknown agent: locked" locked "$wt" "$tmp/task.md" --runtime claude
  rm -f "$wt/.claude/agents/locked.md"
fi
git_ -C "$main" worktree add -q -b feat/xlls-99-inside "$tmp/wt-inside"
refused "a branch with lls-NUMBER inside a longer word is refused" "ticket key" demo "$tmp/wt-inside" "$tmp/task.md" --runtime claude
git_ -C "$main" worktree add -q -b feat/lls-12x-tail "$tmp/wt-tail"
refused "a branch with lls-NUMBER running into letters is refused" "ticket key" demo "$tmp/wt-tail" "$tmp/task.md" --runtime claude
# the same for a subtask number: lls-5.12x is not lls-5 followed by a dot
git_ -C "$main" worktree add -q -b feat/lls-5.12x "$tmp/wt-subtail"
refused "a branch with a subtask lls-5.12 running into letters is refused, not read as LLS-5" "ticket key" demo "$tmp/wt-subtail" "$tmp/task.md" --runtime claude
# a script copy that lives outside any git repo cannot name its repo
mkdir -p "$tmp/loose"
cp "$script" "$tmp/loose/run-agent.sh"
runner="$tmp/loose/run-agent.sh"
refused "a script that is not inside a git repo is refused" "is not inside a git repo" demo "$wt" "$tmp/task.md" --runtime claude
runner="$main/.claude/bin/run-agent.sh"
# A prompt that starts with "-" could be read by the runtime as an option: refused. cursor starts with
# the agent body, claude with the rules block.
refused "cursor: an agent body that starts with a dash is refused" "starts with -" dashy "$wt" "$tmp/task.md" --runtime cursor
printf -- '- a rules block that starts with a list item\n' > "$tmp/rules.dash"
dashrules="$tmp/dashrules"
mkrepo "$dashrules" "$tmp/rules.dash"
git_ -C "$dashrules" worktree add -q -b feat/lls-95-dash "$tmp/dashrules-wt"
runner="$dashrules/.claude/bin/run-agent.sh"; rroot="$dashrules"
refused "claude: a rules block that starts with a dash is refused" "starts with -" demo "$tmp/dashrules-wt" "$tmp/task.md" --runtime claude
runner="$main/.claude/bin/run-agent.sh"; rroot="$main"
# The whole prompt (for cursor the agent body, the filled rules and the task; for claude the filled rules
# and the task) is capped at 100 KiB, counted in bytes: one argument is capped at 128 KiB on Linux.
# A prompt of exactly 102400 bytes is accepted, one byte more is refused, for each runtime.
for rt in claude cursor; do
  run_ra demo "$wt" "$tmp/task.md" --runtime $rt
  base=$(( $(wc -c < "$out/arg.$(($(cat "$out/argc") - 1))" | tr -d ' ') - 21 ))  # the prompt without the 21 bytes of the task text
  head -c $((102400 - base)) /dev/zero | tr '\0' 'a' > "$tmp/task-limit.md"
  head -c $((102401 - base)) /dev/zero | tr '\0' 'a' > "$tmp/task-over.md"
  run_ra demo "$wt" "$tmp/task-limit.md" --runtime $rt
  if [ "$(status)" = 0 ] && [ "$(wc -c < "$out/arg.$(($(cat "$out/argc") - 1))" | tr -d ' ')" = 102400 ]
  then pass "$rt: a prompt of exactly 100 KiB (102400 bytes) is accepted"
  else fail "$rt: a prompt of exactly 100 KiB: status $(status), stderr $(cat "$tmp/stderr")"; fi
  refused "$rt: a prompt of 102401 bytes is refused, naming the limit" "100 KiB" demo "$wt" "$tmp/task-over.md" --runtime $rt
done
# bytes, not characters: a task of two byte characters that is under the limit in characters but over it
# in bytes is refused, in a UTF-8 locale (skipped where none is installed)
u8=$(locale -a 2>/dev/null | grep -i -m 1 'utf-\?8' || true)
# 5119 rounds of ten e-acutes (two bytes each) is 102380 bytes: the task alone is under the limit, the prompt is over
i=0
while [ "$i" -lt 5119 ]; do printf '\303\251\303\251\303\251\303\251\303\251\303\251\303\251\303\251\303\251\303\251'; i=$((i + 1)); done > "$tmp/task-wide.md"
if [ -z "$u8" ]; then pass "SKIPPED a prompt over 100 KiB in bytes but under it in characters is refused (no UTF-8 locale installed)"
else LC_ALL=$u8 refused "a prompt over 100 KiB in bytes but under it in characters is refused" "100 KiB" demo "$wt" "$tmp/task-wide.md" --runtime claude; fi
# a task that alone is over the limit is refused too
head -c 102401 /dev/zero | tr '\0' 'a' > "$tmp/task-big.md"
refused "a task file over 100 KiB is refused, naming the limit" "100 KiB" demo "$wt" "$tmp/task-big.md" --runtime claude
# The task file alone is measured with wc -c before it is read into memory, and the message names the
# task file; the message on claude does not mention an agent body (claude has none in its prompt).
refused "a task file over 100 KiB is refused as the task file, on claude" "task file $tmp/task-big.md is 102401 bytes" demo "$wt" "$tmp/task-big.md" --runtime claude
refused "a task file over 100 KiB is refused as the task file, on cursor" "task file $tmp/task-big.md is 102401 bytes" demo "$wt" "$tmp/task-big.md" --runtime cursor
run_ra demo "$wt" "$tmp/task.md" --runtime claude
claude_base=$(( $(wc -c < "$out/arg.$(($(cat "$out/argc") - 1))" | tr -d ' ') - 21 ))
head -c $((102401 - claude_base)) /dev/zero | tr '\0' 'a' > "$tmp/task-claude-over.md"
refused "claude: a prompt over the limit is refused, and the message names no agent body" "the prompt (rules and task) is 102401 bytes" demo "$wt" "$tmp/task-claude-over.md" --runtime claude
if grep -q 'agent body' "$tmp/stderr"; then fail "claude: the refusal message mentions an agent body: $(cat "$tmp/stderr")"; else pass "claude: the refusal message does not mention an agent body"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime cursor
cursor_base_bytes=$(( $(wc -c < "$out/arg.$(($(cat "$out/argc") - 1))" | tr -d ' ') - 21 ))
head -c $((102401 - cursor_base_bytes)) /dev/zero | tr '\0' 'a' > "$tmp/task-cursor-over.md"
refused "cursor: a prompt over the limit is refused, and the message names the agent body" "the prompt (agent body, rules and task) is 102401 bytes" demo "$wt" "$tmp/task-cursor-over.md" --runtime cursor
# main has no rules block (the worktree has one, but it does not count)
runner="$norules/.claude/bin/run-agent.sh"; rroot="$norules"
mkdir -p "$tmp/norules-wt/.claude/workflows"
cp "$tmp/rules.default" "$tmp/norules-wt/.claude/workflows/rules.md"
refused "a repo whose main has no rules block is refused" "rules block" demo "$tmp/norules-wt" "$tmp/task.md" --runtime claude
runner="$main/.claude/bin/run-agent.sh"; rroot="$main"
refused "a worktree on a branch with no ticket key is refused" "ticket key" demo "$tmp/wt-nokey" "$tmp/task.md" --runtime claude
# a runtime command that is not installed
rm -rf "$out" "$main/scratch"
env PATH="$tmp/yqonly:/usr/bin:/bin" STUB_OUT="$out" "$BASH" "$runner" demo "$wt" "$tmp/task.md" --runtime claude > "$tmp/stdout" 2> "$tmp/stderr" < /dev/null
st=$?
if [ "$st" = 2 ] && grep -q 'the claude command is not installed' "$tmp/stderr" && [ ! -e "$main/scratch" ]
then pass "a claude that is not installed is refused before anything is written"
else fail "no claude: exit $st: $(cat "$tmp/stderr")"; fi
mv "$tmp/home/.local/bin/agent" "$tmp/agent.keep"
refused "a Cursor agent that is not installed is refused" "the cursor command is not installed" demo "$wt" "$tmp/task.md" --runtime cursor
mv "$tmp/agent.keep" "$tmp/home/.local/bin/agent"
# usage
refused "an unknown option is refused" "unknown option: --bogus" demo "$wt" "$tmp/task.md" --runtime claude --bogus
refused "--model with no value is refused" "--model needs a value" demo "$wt" "$tmp/task.md" --runtime claude --model
refused "--model with an empty value is refused" "--model needs a value" demo "$wt" "$tmp/task.md" --runtime claude --model ""
refused "cursor: a claude model id is refused" "claude-" demo "$wt" "$tmp/task.md" --runtime cursor --model claude-opus-5-5-high
refused "cursor: a claude model id refusal names this week's passing models" "passing: gpt-5.6-sol-high, composer-2.5, kimi-k3" demo "$wt" "$tmp/task.md" --runtime cursor --model claude-opus-5-5-high
RA_RAW=1 refused "cursor: no --model is refused, so the default cannot route to a claude model" "cursor needs --model" demo "$wt" "$tmp/task.md" --runtime cursor
# auto is refused even when the cache lists it: its routing cannot be verified.
cache_file="$(git_ -C "$main" rev-parse --path-format=absolute --git-common-dir)/lls-cursor-models.json"
cp "$cache_file" "$tmp/cache.keep"
printf '{"date":"%s","passing":["auto","composer-2.5"],"failing":[]}\n' "$(date -u +%Y-%m-%d)" > "$cache_file"
refused "cursor: --model auto is refused, its routing cannot be verified" "auto" demo "$wt" "$tmp/task.md" --runtime cursor --model auto
printf '{"date":"%s","passing":["we\\"ird","composer-2.5"],"failing":[]}\n' "$(date -u +%Y-%m-%d)" > "$cache_file"
run_ra demo "$wt" "$tmp/task.md" --runtime cursor --model 'we"ird'
if [ "$(status)" = 0 ] && stub_args | grep -qxF 'we"ird'
then pass "cursor: a model id with a double quote is looked up on the cache as a plain string"
else fail "cursor, quote in model id: status $(status): $(cat "$tmp/stderr")"; fi
refused "cursor: a quote in a model id cannot widen the cache lookup" "not on the Cursor model cache" demo "$wt" "$tmp/task.md" --runtime cursor --model 'x") or (. == "composer-2.5'
cp "$tmp/cache.keep" "$cache_file"
refused "cursor: a model not on the Cursor model cache is refused" "not on the Cursor model cache" demo "$wt" "$tmp/task.md" --runtime cursor --model gpt-not-cached
refused "--runtime with no value is refused" "--runtime needs a value" demo "$wt" "$tmp/task.md" --runtime
refused "two arguments instead of three is refused" "usage:" demo "$wt" --runtime claude
refused "four arguments instead of three is refused" "usage:" demo "$wt" "$tmp/task.md" extra --runtime claude
run_ra
if [ "$(status)" = 2 ] && grep -q 'usage:' "$tmp/stderr"; then pass "no arguments prints the usage and exits 2"; else fail "no arguments: exit $(status): $(cat "$tmp/stderr")"; fi

# Lane lock (LLS-90). A writing run holds it for the run and releases it on
# exit. A read only run, the same decision as --mode ask, does not take it.
# A writing run refuses while ci-local holds the lock and names the holder.
start_lane() {
  sleep 180 &
  lane_sp=$!
  lane_sleepers="$lane_sleepers $lane_sp"
}
wt_git=$(git -C "$wt" rev-parse --path-format=absolute --git-dir)
wt_top=$(CDPATH= cd -- "$wt" && pwd -P)
run_ra implementer "$wt" "$tmp/task.md" --runtime cursor
if [ "$(status)" = 0 ] && [ "$(cat "$out/lock" 2>/dev/null)" = held ] \
  && [ "$(cat "$out/lock.kind" 2>/dev/null)" = writer ] \
  && [ "$(cat "$out/lock.pid" 2>/dev/null)" = "$(cat "$out/ppid" 2>/dev/null)" ]
then pass "a writing run holds the lane lock as writer, with its own pid"
else fail "a writing run holds the lane lock: status $(status) lock $(cat "$out/lock" 2>/dev/null) kind $(cat "$out/lock.kind" 2>/dev/null) pid $(cat "$out/lock.pid" 2>/dev/null) ppid $(cat "$out/ppid" 2>/dev/null) $(cat "$tmp/stderr" 2>/dev/null)"; fi
if [ ! -e "$wt_git/lls-lane.lock" ]; then pass "a writing run releases the lane lock on exit"
else fail "a writing run releases the lane lock on exit"; fi
run_ra reviewer "$wt" "$tmp/task.md" --runtime cursor
if [ "$(status)" = 0 ] && [ "$(cat "$out/lock" 2>/dev/null)" = free ] && [ ! -e "$wt_git/lls-lane.lock" ]
then pass "a read only run does not take the lane lock"
else fail "a read only run does not take the lane lock: status $(status) lock $(cat "$out/lock" 2>/dev/null) $(cat "$tmp/stderr" 2>/dev/null)"; fi
run_ra reviewer "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ "$(cat "$out/lock" 2>/dev/null)" = free ]
then pass "a read only claude run does not take the lane lock"
else fail "a read only claude run does not take the lane lock: status $(status) lock $(cat "$out/lock" 2>/dev/null) $(cat "$tmp/stderr" 2>/dev/null)"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 0 ] && [ "$(cat "$out/lock" 2>/dev/null)" = held ] && [ "$(cat "$out/lock.kind" 2>/dev/null)" = writer ]
then pass "a writing claude run holds the lane lock"
else fail "a writing claude run holds the lane lock: status $(status) lock $(cat "$out/lock" 2>/dev/null) $(cat "$tmp/stderr" 2>/dev/null)"; fi
export STUB_EXIT=1
run_ra implementer "$wt" "$tmp/task.md" --runtime cursor
unset STUB_EXIT
if [ "$(status)" != 0 ] && [ ! -e "$wt_git/lls-lane.lock" ]
then pass "a writing run releases the lane lock when the runtime fails"
else fail "a writing run releases the lane lock when the runtime fails: status $(status)"; fi
start_lane
bash "$here/lane-lock.sh" take --kind ci-local --pid "$lane_sp" --worktree "$wt" >/dev/null
held_since=$(cat "$wt_git/lls-lane.lock/started")
run_ra implementer "$wt" "$tmp/task.md" --runtime cursor
if [ "$(status)" = 3 ] && grep -q "held by ci-local, pid $lane_sp, since $held_since, worktree $wt_top" "$tmp/stderr" \
  && [ ! -e "$out/called" ] && [ ! -e "$main/scratch" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$lane_sp" ]
then pass "a writing run refuses while ci-local holds the lane lock, and names the holder"
else fail "a writing run refuses while ci-local holds the lane lock: status $(status) $(cat "$tmp/stderr" 2>/dev/null)"; fi
run_ra demo "$wt" "$tmp/task.md" --runtime claude
if [ "$(status)" = 3 ] && grep -q "held by ci-local, pid $lane_sp" "$tmp/stderr" && [ ! -e "$out/called" ]
then pass "a writing claude run refuses while ci-local holds the lane lock"
else fail "a writing claude run refuses while ci-local holds the lane lock: status $(status) $(cat "$tmp/stderr" 2>/dev/null)"; fi
run_ra reviewer "$wt" "$tmp/task.md" --runtime cursor
if [ "$(status)" = 0 ] && [ "$(cat "$out/called" 2>/dev/null)" = agent ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$lane_sp" ] && [ "$(cat "$out/lock" 2>/dev/null)" = held ]
then pass "a read only run still starts while ci-local holds the lane lock, and does not take it"
else fail "a read only run still starts while ci-local holds the lane lock: status $(status) lock $(cat "$out/lock" 2>/dev/null) $(cat "$tmp/stderr" 2>/dev/null)"; fi
bash "$here/lane-lock.sh" release --pid "$lane_sp" --worktree "$wt" || true

# The main checkout stays free of runs: nothing was written outside scratch/.
if [ -z "$(git_ -C "$main" status --short --untracked-files=all | grep -v '^?? scratch/')" ]
then pass "the main checkout holds no stray file"
else fail "stray files in the main checkout: $(git_ -C "$main" status --short)"; fi

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
