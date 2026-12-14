#!/bin/bash
# Run one project agent of .claude/agents on Claude Code or the Cursor CLI, with a chosen model (LLS-61).
# The agents in .claude/agents are the project agents for every runtime.
#
# Usage: run-agent.sh AGENT WORKTREE TASK_FILE --runtime claude|cursor [--model MODEL]
# AGENT is the name of a file of WORKTREE/.claude/agents, and the name: of its frontmatter must be
# exactly AGENT (claude --agent selects by that name). WORKTREE and TASK_FILE may be relative to the
# folder the script is run from.
#
# What the agent keeps depends on the runtime. claude keeps its model and tools; cursor gets only
# --model when given, and --mode ask when the agent is read only (its tools allow neither Edit nor
# Write, or its permissionMode is the string plan). Any other permissionMode, and a hooks key, are
# refused. The agent's own model and tools are not carried over.
#
# claude: the agent is named, not pasted, so claude applies its frontmatter (model, tools,
#   permissionMode) and its body.
#   claude -p --agent AGENT --output-format json [--model MODEL]
#   Measured on 2026-11-30: claude -p --agent lls-reviewer runs on the agent's own model
#   (claude-opus-5-5), and adding --model haiku overrides it (claude-haiku-4-5-20251001). No
#   permission flag is passed. When the agent sets permissionMode it must be the string plan, which
#   Claude Code runs read only; with no permissionMode the mode is the user's settings. The prompt
#   is the filled rules block, then the task, joined by one blank line.
# cursor: the agent body goes in the prompt, as three parts joined by one blank line:
#   1. WORKTREE/.claude/agents/AGENT.md without its YAML frontmatter,
#   2. the rules block, filled,
#   3. the task file.
#   Carriage returns in that body are dropped, and blank lines at its start are skipped, so a
#   CRLF body starts at its first text line.
#   $HOME/.local/bin/agent -p --trust --sandbox enabled --workspace WORKTREE --output-format json
#       --add-dir ROOT/scratch/KEY [--mode ask] [--model MODEL]
#   --add-dir makes the scratch folder the rules allow writable under the sandbox. --mode ask (read
#   only, which also blocks the shell) is added in two cases. The tools rule: ask when
#   disallowedTools has Edit or Write as an entry (either one is enough), or when tools is present
#   and has neither of them as an entry. An agent with no tools key and no disallowedTools naming
#   Edit or Write is not read only (it has every tool), and an agent whose tools name Edit or Write
#   is not either, unless disallowedTools names one. The other case is permissionMode plan, and only
#   when that value is the string plan. Claude Code runs that agent in plan mode, which is read
#   only, so cursor uses --mode ask even when the tools rule would allow a write. memory can add
#   Read, Write and Edit in Claude Code; whether that condition holds is unverified. This script
#   does not read memory when it chooses the mode. It gives --mode ask only by the tools rule and
#   by permissionMode plan. A hooks key is refused. See "The frontmatter".
# Both commands run from the worktree, with /dev/null on stdin and the prompt as the last argument.
#
# The frontmatter. A leading UTF-8 BOM is stripped before the file is read, as Claude Code does.
# It is then read with yq (mikefarah, v4; pinned in deploy/ci-runner/Dockerfile and used by
# .github/scripts/pin-check.sh), as yq --front-matter=extract -o=json. The script and Claude Code do NOT
# read every YAML form the same, and it does not try to match Claude Code form by form. Measured or read
# from Claude Code 2.1.292: with a merge key (<<: *a) yq can let the merged value override an explicit
# key; quotes inside a plain scalar (tools: Read, "Edit") are kept by Claude Code; tools are split on a
# comma or a space outside parentheses; an entry with a specifier (Write(*)) removes the whole tool; the
# frontmatter ends at the first --- anywhere, even in the middle of a line. So the script accepts ONE
# canonical form and refuses everything else with exit 2 (fail closed: a read only agent must not be
# mistaken for a writer):
#   tools and disallowedTools, when present, are each EITHER a string of entries separated by ", " or
#   ",", OR a YAML list of strings. A value may be a plain, quoted or block scalar with no final
#   newline, or a block or flow list, and a comment or a space before the colon is fine. Every key
#   is a plain unquoted name: a letter, then letters, digits, _ or -. A key that is quoted, tagged,
#   not a string, or any other spelling is refused. Each entry matches \A[A-Za-z][A-Za-z0-9_]*\z
#   (a plain tool name) or
#   \Amcp__[A-Za-z0-9_-]+__[A-Za-z0-9_*-]+\z (an MCP name, a trailing * allowed). Nothing is trimmed and
#   no quote is dropped, so a specifier Edit(...), quotes, spaces or an empty entry inside an entry,
#   and a * on a plain name (Edit*) are refused, the message naming the entry. A string with no entry
#   (tools: "") and a list with none (tools: []) hold no entry and are accepted.
#   No anchor, alias or merge key (&name, *name, <<) anywhere in the frontmatter.
#   No frontmatter line holds --- (Claude Code would end the frontmatter there).
#   permissionMode, when present, must be a string scalar equal to the text plan. That is a plain,
#   quoted, or a |- or >- block scalar of that text (no final newline), and nothing
#   else. Any other value or type (dontAsk,
#   default, manual, acceptEdits, bypassPermissions, a list, a map) is refused, and the message
#   names the value. plan is read only: cursor runs it with --mode ask.
#   A hooks key is refused. This script cannot tell what an agent hook blocks.
# An entry is compared whole, so NotebookEdit is not Edit. The frontmatter ends at the first line after
# the first that starts with ---, and that line must be --- (trailing spaces are fine); the agent body
# is what follows it.
# Also refused (Claude Code skips a file whose YAML does not parse or that has no description; the
# script refuses it too, and it may refuse a file Claude Code can load after quoting a value): a
# frontmatter that does not parse, is not a mapping, or gives a key twice; a key that is not a plain
# unquoted name; a name that is not text or not exactly AGENT; a description that is missing, not
# text or only spaces; a permissionMode that is not the string plan; a hooks key; a tools or
# disallowedTools value that is neither a string nor a list of strings (a mapping, a number, a
# boolean, no value, a list holding one). An agent file needs mikefarah yq v4 on the PATH
# (yq --version must name mikefarah and v4.); without it the script refuses, after its arguments
# and runtime are checked and before anything else.
#
# The rules block is read from the committed branch main, git show
# refs/heads/main:.claude/workflows/rules.md in the repo this script lives in: not from the worktree
# an agent may write, not from the main checkout's working copy, and not from a tag named main.
# The agent file stays per worktree, so a
# ticket that changes an agent can test it. Its placeholders: {wt} the worktree, {root} the main
# checkout of this repo, {key} the ticket key read from the branch name (feat/lls-61-x gives LLS-61,
# a subtask branch feat/lls-5.12-x gives LLS-5.12; lls-NUMBER must start or end the name or sit
# between characters that are not letters or digits, in any case, and a number is read whole, so
# lls-12x and lls-5.12x have no key), {c7} empty. The task text is left as written.
#
# The answer (the runtime's stdout, JSON; its stderr is not mixed in) is saved as
# ROOT/scratch/KEY/runs/<time>-AGENT-RUNTIME-<pid>.json and its path is printed, alone on stdout. When
# the runtime fails, the script exits with its status, says so on stderr, and still prints the saved
# path (the answer file holds whatever the runtime wrote).
#
# GIT_DIR, GIT_WORK_TREE, GIT_COMMON_DIR and GIT_INDEX_FILE are unset first, so a script run from a
# git hook judges the folders it is given, not the repo the hook runs in.
#
# A writing run takes the lane lock in the worktree's own git dir for the whole
# run and releases it on exit (LLS-90). The run is writing when this script
# would not pass --mode ask. A read only run does not take the lock. While a
# live holder has the lock, a writing run refuses before the runtime is called
# and names the holder: kind, pid, start time and worktree. That refusal exits 3.
# An exit status of 3 from the runtime itself is passed on and can look like
# that refusal; the message on stderr tells them apart.
#
# It refuses, before any runtime is called and before anything is written, with exit 2 and a message
# on stderr: a wrong argument count, an unknown option or a missing option value, an unknown runtime,
# yq not installed or not mikefarah yq v4, an agent that is not a plain name (no leading - or _) of
# a readable file in WORKTREE/.claude/agents, whose file has no frontmatter, no closing line of it
# or one that is not ---, or whose frontmatter is refused as listed under "The frontmatter", a
# worktree that is not a linked worktree of the repo this script lives in (not a folder, not in a
# git repo, not the top folder of a worktree, another repo's, or the main checkout), a script that
# is not inside a git repo, a task that is not a readable file or is over 100 KiB (its size is
# taken with wc -c before it is read into memory), a main with no rules block, a branch with no
# ticket key, a runtime command that is not installed, a prompt (the agent body for cursor, the
# filled rules and the task) of more than 100 KiB, counted in bytes (102400 bytes; one argument is
# capped at 128 KiB on Linux), and a prompt whose first character is - (the runtime could read it
# as an option). An exit status of 2 from the runtime itself is passed on and can look like a
# refusal; the message on stderr tells them apart.
# Rule lines carry "// rule: <name>" so .github/scripts/rule-control.mjs can break each in turn.
# Test: bash .claude/bin/run-agent.test.sh (stub agent and claude binaries; no model is called).
set -euo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE  # // rule: git-environment-ignored

usage="usage: run-agent.sh AGENT WORKTREE TASK_FILE --runtime claude|cursor [--model MODEL]"
die() { echo "run-agent: $*" >&2; exit 2; }

agent=""
wt_arg=""
task=""
runtime=none
model=""
npos=0
while [ $# -gt 0 ]; do
  case $1 in
    --runtime)
      [ $# -ge 2 ] && [ -n "$2" ] || die "--runtime needs a value"  # // rule: runtime-needs-value
      runtime=$2
      shift 2 ;;
    --model)
      [ $# -ge 2 ] && [ -n "$2" ] || die "--model needs a value"  # // rule: model-needs-value
      model=$2
      shift 2 ;;
    --*) die "unknown option: $1" ;;  # // rule: unknown-option-refused
    *)
      npos=$((npos + 1))
      case $npos in
        1) agent=$1 ;;
        2) wt_arg=$1 ;;
        3) task=$1 ;;
      esac
      shift ;;
  esac
done
[ "$npos" -eq 3 ] || die "$usage"  # // rule: three-arguments-needed

case $runtime in
  claude | cursor) ;;
  *) die "unknown runtime: $runtime (use claude or cursor)" ;;  # // rule: unknown-runtime-refused
esac
command -v yq >/dev/null 2>&1 || die "yq is required to read the agent frontmatter and was not found"  # // rule: yq-must-be-installed
# Only mikefarah yq v4 reads the frontmatter this way (--front-matter, -o=json); the Python yq, a jq
# wrapper, and an older or newer major do not.
yq_version=$(yq --version 2>&1 || true)
case $yq_version in
  *mikefarah*" v4."*) ;;
  *) die "the yq on the PATH is not mikefarah yq v4 (yq --version says: ${yq_version%%$'\n'*}); install mikefarah yq v4 (https://github.com/mikefarah/yq)" ;;  # // rule: yq-must-be-mikefarah-v4
esac

# The repo this script lives in: its main checkout is the root, its common git dir names it.
here=$(cd "$(dirname "$0")" && pwd -P)
common_of() {  # <dir> -> the absolute common git dir of the repo the dir is in
  local c
  c=$(git -C "$1" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || return 1
  (cd "$c" && pwd -P)
}
my_common=$(common_of "$here") || die "$here is not inside a git repo"  # // rule: script-must-be-in-git
root=$(dirname "$my_common")

# The worktree: a linked worktree of this repo, named by its top folder.
[ -d "$wt_arg" ] || die "$wt_arg is not a directory"  # // rule: worktree-must-exist
wt=$(cd "$wt_arg" && pwd -P)
top=$(git -C "$wt" rev-parse --show-toplevel 2>/dev/null) || die "$wt is not a git worktree"  # // rule: worktree-must-be-in-git
[ "$(cd "$top" && pwd -P)" = "$wt" ] || die "$wt is not the top folder of a worktree (that is $top)"  # // rule: worktree-must-be-top-folder
wt_common=$(common_of "$wt" || true)
[ "$wt_common" = "$my_common" ] || die "$wt is not a worktree of this repo ($root)"  # // rule: worktree-of-this-repo
[ "$(cd "$(git -C "$wt" rev-parse --path-format=absolute --git-dir)" && pwd -P)" != "$my_common" ] || die "$wt is the main checkout; name a linked worktree"  # // rule: main-checkout-refused

# The agent: a plain name, a file of the worktree's .claude/agents, with a YAML frontmatter that closes.
case $agent in
  "" | *[!A-Za-z0-9_-]* | [-_]*) die "unknown agent: $agent" ;;  # // rule: agent-name-plain
esac
agent_file="$wt/.claude/agents/$agent.md"
[ -f "$agent_file" ] && [ -r "$agent_file" ] || die "unknown agent: $agent (no $agent_file)"  # // rule: agent-must-exist
# Claude Code strips a leading UTF-8 BOM before it reads the file. Later reads use that text.
agent_read=$agent_file
agent_tmp=""
if [ "$(head -c 3 "$agent_file")" = $'\357\273\277' ]; then
  agent_tmp=$(mktemp "${TMPDIR:-/tmp}/run-agent-bom.XXXXXX")
  tail -c +4 "$agent_file" > "$agent_tmp"  # // rule: leading-bom-stripped
  agent_read=$agent_tmp
fi
lane_sh="$here/lane-lock.sh"
lane_held=0
cleanup_run() {
  if [ "${lane_held:-0}" = 1 ]; then bash "$lane_sh" release --pid $$ --worktree "$lane_wt" || true; fi
  if [ -n "${agent_tmp:-}" ]; then rm -f "$agent_tmp"; fi
}
trap cleanup_run EXIT
head -n 1 "$agent_read" | grep -qE '^---[[:space:]]*$' || die "agent file $agent_file has no frontmatter"  # // rule: agent-needs-frontmatter
# yq ends the frontmatter at the first line after the first that starts with ---, so close is that line,
# and it must be a plain --- line: the body below it is cut at close, and yq reads the same lines.
close=$(awk 'NR > 1 && /^---/ { print NR; exit }' "$agent_read")
[ -n "$close" ] || die "agent file $agent_file has no closing --- line"  # // rule: agent-frontmatter-must-close
sed -n "${close}p" "$agent_read" | grep -qE '^---[[:space:]]*$' || die "agent file $agent_file has a closing line that is not ---: line $close"  # // rule: agent-frontmatter-close-plain
# Claude Code ends the frontmatter at the first --- anywhere, even in the middle of a line; yq does not.
# A frontmatter line holding --- is refused, so both end it at the same place.
dashed=$(awk -v c="$close" 'NR > 1 && NR < c && index($0, "---") { print NR; exit }' "$agent_read")
[ -z "$dashed" ] || die "agent file $agent_file: line $dashed of its frontmatter contains --- (Claude Code ends the frontmatter there)"  # // rule: frontmatter-line-has-no-triple-dash
# The frontmatter as JSON (yq writes an alias and a merge key out in full). fmq asks yq a question of it.
fm=$(yq --front-matter=extract -o=json -I=0 '.' "$agent_read" 2>/dev/null) || die "agent file $agent_file: its frontmatter does not parse as YAML ($(yq --front-matter=extract -o=json '.' "$agent_read" 2>&1 >/dev/null | head -n 1))"  # // rule: agent-frontmatter-must-parse
fmq() { printf '%s' "$fm" | yq -p=json -o=json -I=0 "$@" || die "yq could not read the frontmatter of $agent_file"; }
[ "$(fmq tag)" = '"!!map"' ] || die "agent file $agent_file: its frontmatter is not a YAML mapping"  # // rule: agent-frontmatter-must-be-a-mapping
[ "$(fmq '[keys | .[]] | length == (unique | length)')" = true ] || die "agent file $agent_file: its frontmatter gives a key twice"  # // rule: agent-frontmatter-keys-unique
# No anchor, alias or merge key anywhere in the frontmatter: yq writes them out in full, and which value
# wins when a merge key meets an explicit key depends on the yq version, so they are not followed.
shapes=$(yq --front-matter=extract '([.. | select(anchor != "" or kind == "alias")] | length) + ([.. | key | select(. == "<<")] | length)' "$agent_read" 2>/dev/null) || die "yq could not look for anchors in the frontmatter of $agent_file"
[ "$shapes" = 0 ] || die "agent file $agent_file: its frontmatter uses a YAML anchor, alias or merge key (&name, *name, <<), which this script does not follow"  # // rule: frontmatter-no-anchor-alias-or-merge
# Every key is a plain unquoted name. yq tag is the YAML type and style is empty for a plain scalar
# (double, single, tagged, literal, folded or flow otherwise). A key yq would turn into "" is refused.
bad_key=$(yq --front-matter=extract -o=json -I=0 '[.. | select(tag == "!!map") | keys | .[] | select(tag != "!!str" or style != "" or (test("^[A-Za-z][A-Za-z0-9_-]*$") | not))] | .[0]' "$agent_read" 2>/dev/null) || die "yq could not read the keys of the frontmatter of $agent_file"
[ "$bad_key" = null ] || die "agent file $agent_file: its frontmatter key $bad_key is not a plain name (write an unquoted name: a letter, then letters, digits, _ or -)"  # // rule: frontmatter-keys-plain
# claude --agent selects by the frontmatter name:, so it must be text and exactly the file's name.
[ "$(fmq '.name | tag')" = '"!!str"' ] || die "agent file $agent_file has no name: in its frontmatter (a text is needed)"  # // rule: agent-needs-a-name
fm_name=$(fmq -o=tsv '.name')
[ "$(fmq ".name == \"$agent\"")" = true ] || die "agent file $agent_file has the name '$fm_name', not '$agent' (claude --agent selects by name)"  # // rule: agent-name-matches-file
# Claude Code skips an agent file with no description.
{ [ "$(fmq '.description | tag')" = '"!!str"' ] && [ "$(fmq '.description | test("\\S")')" = true ]; } || die "agent file $agent_file has no description in its frontmatter (Claude Code skips such a file)"  # // rule: agent-needs-a-description
# permissionMode, when present, must be a string scalar equal to plan. Read on the YAML node:
# -o=tsv would flatten a one item list such as [plan] to the word plan. The message names the value.
if [ "$(fmq 'has("permissionMode")')" = true ]; then
  pm_ok=$(yq --front-matter=extract '.permissionMode | (tag == "!!str" and . == "plan")' "$agent_read" 2>/dev/null) || die "yq could not read the permissionMode of $agent_file"
  [ "$pm_ok" = true ] || die "agent file $agent_file: its permissionMode is $(yq --front-matter=extract -o=json -I=0 '.permissionMode' "$agent_read" 2>/dev/null), not the plain string plan"  # // rule: permission-mode-plain-plan
fi
# A hooks key is refused: the script cannot tell what an agent hook blocks.
[ "$(fmq 'has("hooks")')" = true ] && die "agent file $agent_file: its frontmatter has a hooks key, and this script cannot tell what an agent hook blocks"  # // rule: hooks-key-refused
# tools and disallowedTools: a string or a list of strings, or absent; anything else is refused.
tools_value_ok() {  # <key>
  [ "$(fmq "has(\"$1\")")" = true ] || return 0
  case $(fmq ".$1 | tag") in
    '"!!str"') return 0 ;;
    '"!!seq"') [ "$(fmq "[.$1[] | select(tag != \"!!str\")] | length")" = 0 ] ;;
    *) return 1 ;;
  esac
}
tools_value_ok tools || die "agent file $agent_file: its tools value is not a comma separated string or a list of strings"  # // rule: tools-value-type
tools_value_ok disallowedTools || die "agent file $agent_file: its disallowedTools value is not a comma separated string or a list of strings"  # // rule: disallowed-tools-value-type
# The entries of one key, printed as one JSON string per line, so a name is compared whole: a string is
# split on "," after each ", " became ","; a list is taken item by item. Nothing is trimmed and no quote
# is dropped: an entry is a plain tool name or it is refused.
entries_expr='((select(tag == "!!str") | sub(", "; ",") | split(",")), (select(tag == "!!seq"))) | .[]'
tool_entries() { fmq ".$1 | $entries_expr"; }
# An entry is a plain tool name (letters, digits, _) or an MCP name mcp__server__tool with * allowed in
# its last part. \A and \z, so that a newline inside an entry cannot slip past a ^ or a $.
entry_re='\\A([A-Za-z][A-Za-z0-9_]*|mcp__[A-Za-z0-9_-]+__[A-Za-z0-9_*-]+)\\z'
bad_entry() { tool_entries "$1" | yq -p=json -o=json -I=0 "select(tag == \"!!str\") | select(test(\"$entry_re\") | not)" || die "yq could not check the tool entries of $agent_file"; }  # <key>: the entries that are not canonical, one per line
bad=$(bad_entry tools); bad=${bad%%$'\n'*}
[ -z "$bad" ] || die "agent file $agent_file: its tools has the entry $bad, which is not a plain tool name (only Name, mcp__server__Name and a trailing * on an MCP name are read, separated by \", \" or \",\")"  # // rule: tools-entries-canonical
bad=$(bad_entry disallowedTools); bad=${bad%%$'\n'*}
[ -z "$bad" ] || die "agent file $agent_file: its disallowedTools has the entry $bad, which is not a plain tool name (only Name, mcp__server__Name and a trailing * on an MCP name are read, separated by \", \" or \",\")"  # // rule: disallowed-tools-entries-canonical

[ -f "$task" ] || die "task file $task is not a file"  # // rule: task-must-be-a-file
[ -r "$task" ] || die "task file $task cannot be read"  # // rule: task-must-be-readable
# The task file is measured before it is read into memory: a task over 100 KiB cannot fit the prompt.
task_bytes=$(wc -c < "$task" | tr -d ' ')
[ "$task_bytes" -le 102400 ] || die "the task file $task is $task_bytes bytes, over the limit of 100 KiB (102400 bytes)"  # // rule: task-size-checked-before-reading

# The rules block comes from the committed branch main (refs/heads/main, so a tag named main does not
# win), not from the worktree an agent may write and not from the main checkout's working copy.
rules=$(git -C "$root" show refs/heads/main:.claude/workflows/rules.md 2>/dev/null) || die "no rules block: git show refs/heads/main:.claude/workflows/rules.md failed in $root"  # // rule: rules-block-from-main

# The ticket key: lls-61 in the branch name gives LLS-61, lls-5.12 (a subtask) gives LLS-5.12.
branch=$(git -C "$wt" symbolic-ref --short -q HEAD || true)
num=$(printf '%s\n' "$branch" | tr '[:upper:]' '[:lower:]' | grep -oE '(^|[^a-z0-9])lls-[0-9]+(\.[0-9]+)*([^a-z0-9.]|\.([^0-9]|$)|$)' | head -n 1 | grep -oE '[0-9]+(\.[0-9]+)*' || true)  # // rule: ticket-key-whole-token
[ -n "$num" ] || die "no ticket key (lls-NUMBER) in the branch name '${branch:-detached HEAD}'"  # // rule: branch-needs-ticket-key
key="LLS-$num"

cursor_bin="${LLS_CURSOR_AGENT_BIN:-$HOME/.local/bin/agent}"
cursor_cache="$my_common/lls-cursor-models.json"

cursor_cache_fresh() {
  local f=$1 d today
  [ -f "$f" ] || return 1
  d=$(yq -p=json -o=tsv '.date // ""' "$f" 2>/dev/null) || return 1
  [ -n "$d" ] || return 1
  today=$(date -u +%Y-%m-%d)
  if [ "$d" = "$today" ]; then return 0; fi
  if date -u -j -f '%Y-%m-%d' "$d" +%s >/dev/null 2>&1; then
    local ds now_s age
    ds=$(date -u -j -f '%Y-%m-%d' "$d" +%s)
    now_s=$(date -u -j -f '%Y-%m-%d' "$today" +%s)
    age=$(( (now_s - ds) / 86400 ))
    [ "$age" -lt 7 ]
    return
  fi
  local ds now_s age
  ds=$(date -u -d "$d" +%s 2>/dev/null) || return 1
  now_s=$(date -u -d "$today" +%s)
  age=$(( (now_s - ds) / 86400 ))
  [ "$age" -lt 7 ]
}


# The runtime command must exist.
case $runtime in
  claude) command -v claude >/dev/null 2>&1 || die "the claude command is not installed" ;;  # // rule: claude-must-be-installed
  cursor) [ -x "$cursor_bin" ] || die "the cursor command is not installed (no $cursor_bin)" ;;  # // rule: cursor-must-be-installed
esac

joined() { awk 'NR > 1 { printf ", " } { printf "%s", $0 }'; }  # a, b, c

if [ "$runtime" = cursor ] && [ -z "$model" ]; then
  die "cursor needs --model: Cursor's default model can route to a claude model, and Cursor means non claude models; pick an id from bash $root/.claude/bin/cursor-models.sh --cached"  # // rule: cursor-needs-model
fi
if [ "$runtime" = cursor ] && [ "$model" = auto ]; then
  die "cursor --model auto is refused: its routing cannot be verified and may pick a claude model; pick an id from bash $root/.claude/bin/cursor-models.sh --cached"  # // rule: cursor-refuses-auto
fi
if [ "$runtime" = cursor ] && [ -n "$model" ]; then
  if [[ $model == claude-* ]]; then
    claude_hint=""
    if cursor_cache_fresh "$cursor_cache"; then
      claude_hint=$(yq -p=json -o=tsv '.passing[]' "$cursor_cache" 2>/dev/null | joined)
      [ -n "$claude_hint" ] && claude_hint=" (passing: $claude_hint)"
    fi
    die "cursor runtime refuses claude- models for --model (got $model); choose a Cursor model id from the smoke test cache$claude_hint"  # // rule: cursor-model-not-claude
  fi
  cursor_cache_fresh "$cursor_cache" || die "no fresh Cursor model cache at $cursor_cache; run bash $root/.claude/bin/cursor-models.sh and try again"  # // rule: cursor-model-cache-fresh
  if ! M="$model" yq -p=json -o=tsv '.passing[] | select(. == strenv(M))' "$cursor_cache" 2>/dev/null | grep -q .; then  # // rule: model-id-not-in-expression
    passing=$(yq -p=json -o=tsv '.passing[]' "$cursor_cache" 2>/dev/null | joined)
    [ -n "$passing" ] || passing=none
    die "--model $model is not on the Cursor model cache (passing: $passing); refresh with: bash $root/.claude/bin/cursor-models.sh"  # // rule: cursor-model-on-cache
  fi
fi


# What the agent may do: --mode ask (read only) for cursor when the frontmatter allows neither Edit nor
# Write (a disallowedTools entry that is Edit or Write, or a tools key that is present and has neither
# as an entry), or when permissionMode is the string plan. memory is not read here: it can add
# Read, Write and Edit in Claude Code, and whether that condition holds is unverified. The entries
# are read above, by yq, from a string or a list; a name is whole, so NotebookEdit and Edit(secrets/**)
# are not Edit.
# Each rule is one line of its own.
deny_entries=$(tool_entries disallowedTools)
allow_entries=$(tool_entries tools)
has_tools=$(fmq 'has("tools")')  # // rule: tools-key-present-read
deny_count=$(printf '%s\n' "$deny_entries" | grep -cxF -e '"Edit"' -e '"Write"' || true)  # // rule: disallowed-tools-read
allow_count=$(printf '%s\n' "$allow_entries" | grep -cxF -e '"Edit"' -e '"Write"' || true)  # // rule: tools-read
ask=""
[ "$deny_count" -eq 0 ] || ask=ask  # // rule: disallowed-edit-or-write-asks
{ [ "$has_tools" != true ] || [ "$allow_count" -ne 0 ]; } || ask=ask  # // rule: tools-with-neither-asks
[ "$(fmq 'has("permissionMode") and .permissionMode == "plan"')" = true ] && ask=ask  # // rule: permission-mode-plan-asks

# The prompt. claude: the filled rules, then the task; --agent supplies the agent body. cursor: the agent
# body, the filled rules, the task, one blank line between. $(...) drops trailing newlines.
rules=${rules//"{c7}"/}
rules=${rules//"{key}"/"$key"}
rules=${rules//"{root}"/"$root"}
rules=${rules//"{wt}"/"$wt"}
task_text=$(cat "$task")
case $runtime in
  claude)
    prompt_parts="rules and task"
    prompt=$(printf '%s\n\n%s\n' "$rules" "$task_text") ;;
  cursor)
    prompt_parts="agent body, rules and task"
    body=$(tail -n +$((close + 1)) "$agent_read" | sed '/./,$!d')
    body=$(printf '%s\n' "$body" | tr -d '\r' | sed '/./,$!d')  # // rule: cursor-body-crlf
    prompt=$(printf '%s\n\n%s\n\n%s\n' "$body" "$rules" "$task_text") ;;
esac
# The whole prompt is one argument: at most 100 KiB, counted in bytes (Linux caps one argument at 128 KiB).
prompt_bytes=$(printf '%s' "$prompt" | LC_ALL=C wc -c | tr -d ' ')  # // rule: prompt-size-in-bytes
[ "$prompt_bytes" -le 102400 ] || die "the prompt ($prompt_parts) is $prompt_bytes bytes, over the limit of 100 KiB (102400 bytes): it is one argument, and Linux caps one argument at 128 KiB"  # // rule: prompt-size-limit
case $prompt in
  -*) die "the prompt starts with - and the runtime could read it as an option" ;;  # // rule: prompt-must-not-start-with-dash
esac

if [ -z "$ask" ]; then  # // rule: writer-takes-lane-lock
  lane_wt=$wt
  lane_status=0
  err=$(bash "$lane_sh" take --kind writer --pid $$ --worktree "$wt" 2>&1) || lane_status=$?
  if [ "$lane_status" -eq 1 ]; then
    echo "run-agent: $err" >&2
    exit 3  # // rule: lane-refusal-exits-3
  fi
  [ "$lane_status" -eq 0 ] || die "$err"
  lane_held=1
fi

runs="$root/scratch/$key/runs"
mkdir -p "$runs"
answer="$runs/$(date -u +%Y%m%dT%H%M%SZ)-$agent-$runtime-$$.json"

cd "$wt"
cmd=()
case $runtime in
  cursor)
    cmd=("$cursor_bin" -p --trust --sandbox enabled --workspace "$wt" --output-format json --add-dir "$root/scratch/$key")  # // rule: scratch-folder-writable-for-cursor
    [ -z "$ask" ] || cmd=("${cmd[@]}" --mode ask)  # // rule: read-only-agent-runs-in-ask-mode
    ;;
  claude) cmd=(claude -p --agent "$agent" --output-format json) ;;
esac
[ -z "$model" ] || cmd=("${cmd[@]}" --model "$model")
status=0
"${cmd[@]}" "$prompt" < /dev/null > "$answer" || status=$?
echo "$answer"
[ "$status" -eq 0 ] || { echo "run-agent: the $runtime run exited with status $status; its answer is saved in $answer" >&2; exit "$status"; }  # // rule: runtime-failure-passed-on
