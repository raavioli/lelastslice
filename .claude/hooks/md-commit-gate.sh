#!/bin/bash
# PreToolUse hook (matcher Bash): before a git commit, lint every Markdown file the commit will
# carry with markdownlint-cli2 (the root config plus any folder config down to the file, each as the
# commit carries it), and deny the commit when a file has more
# lint errors than its HEAD version, or a new file has any. Covers files staged earlier and files
# added in the same command (git add a.md && git commit), and git -C <dir> / cd <dir> && forms.
# Why: Markdown lint was missed or misread in 10 logged sessions; the edit-time hook only sees the
# Edit and Write tools, so docs written by scripts or by agents in other worktrees slipped through.
# Limits: paths given through shell variables or arrays in the same command are not resolved
# (stage them first); a config staged earlier counts, one added only on disk does not.
# Test: bash .claude/hooks/md-commit-gate.test.sh (project hook, registered in .claude/settings.json)
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // ""')
lead='(^|[;&|(]|&&|\|\|)[[:space:]]*'
commit_re="${lead}git([[:space:]]+-C[[:space:]]+[^[:space:];&|]+)?[[:space:]]+commit([[:space:]]|$)"
printf '%s\n' "$cmd" | grep -qE "$commit_re" || exit 0

if ! command -v markdownlint-cli2 >/dev/null; then
  printf '%s' '{"systemMessage":"md-commit-gate: markdownlint-cli2 is not installed, so staged Markdown was NOT linted. Silence is not a pass."}'
  exit 0
fi

# the repo the commit runs in: git -C <dir>, else the last cd <dir> before it, else the hook cwd
dir=$(printf '%s\n' "$cmd" | grep -oE "git[[:space:]]+-C[[:space:]]+[^[:space:];&|]+[[:space:]]+commit" | head -1 | awk '{print $3}')
[ -z "$dir" ] && dir=$(printf '%s\n' "$cmd" | grep -oE "${lead}cd[[:space:]]+[^[:space:];&|]+" | tail -1 | awk '{print $NF}')
[ -z "$dir" ] && dir=$(printf '%s' "$input" | jq -r '.cwd // empty')
[ -z "$dir" ] && dir=$PWD
dir="${dir/#\~/$HOME}"; dir="${dir%\"}"; dir="${dir#\"}"
root=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null) || exit 0

# Markdown files and markdownlint configs git add will stage in this same command (literal paths only)
add_args() {
  printf '%s\n' "$cmd" | grep -oE "git([[:space:]]+-C[[:space:]]+[^[:space:];&|]+)?[[:space:]]+add[[:space:]]+[^;&|]+" \
    | sed -E 's/^git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+add[[:space:]]+//' | tr ' ' '\n' | tr -d "\"'" | grep -v '^-'
}
resolve() {  # stdin: paths as written in the command; prints them relative to the repo root
  while read -r p; do
    [ -e "$dir/$p" ] && (cd "$dir" && git -C "$root" ls-files --full-name --others --cached --modified -- "$p" 2>/dev/null; \
      realpath --relative-to="$root" "$p" 2>/dev/null) | head -1
  done | sort -u
}
added=$(add_args | grep -E '\.(md|markdown)$' | resolve)
added_cfg=$(add_args | grep -E '(^|/)\.markdownlint(-cli2)?\.(jsonc|json|yaml|yml)$' | resolve)
staged=$(git -C "$root" diff --cached --name-only --diff-filter=ACMR -- '*.md' '*.markdown' 2>/dev/null)
files=$(printf '%s\n%s\n' "$staged" "$added" | grep -v '^$' | sort -u)
[ -z "$files" ] && exit 0

tmp=$(mktemp -d "${TMPDIR:-/tmp}/md-gate.XXXX"); trap 'rm -rf "$tmp"' EXIT
configs=(.markdownlint.jsonc .markdownlint.json .markdownlint.yaml .markdownlint.yml .markdownlint-cli2.jsonc .markdownlint-cli2.yaml)
show() {  # <HEAD|INDEX|WORK> <path>: the file as it is in HEAD, in the index, or on disk; fails when absent
  # A config this same command adds counts as staged, since the commit will carry it.
  case "$1" in
    HEAD) git -C "$root" show "HEAD:$2" 2>/dev/null ;;
    INDEX) if printf '%s\n' "$added_cfg" | grep -qxF "$2"; then cat "$root/$2" 2>/dev/null
           else git -C "$root" show ":$2" 2>/dev/null; fi ;;
    WORK) cat "$root/$2" 2>/dev/null ;;
  esac
}
count() {  # <configs from> <content from> <file>: prints the file's lint error count
  # The file is linted at its own path, under every config from the repo root down to its folder,
  # so a folder's config applies exactly as markdownlint-cli2 applies it in the repo.
  local box="$tmp/$1-$2" d p="" c parts=() prefixes=("") seg
  d=$(dirname "$3")
  rm -rf "$box"; mkdir -p "$box/$d"
  [ "$d" != "." ] && IFS=/ read -ra parts <<< "$d"
  for seg in "${parts[@]}"; do p="${p:+$p/}$seg"; prefixes+=("$p"); done
  for p in "${prefixes[@]}"; do
    for c in "${configs[@]}"; do
      if show "$1" "${p:+$p/}$c" > "$box/${p:+$p/}$c"; then :; else rm -f "$box/${p:+$p/}$c"; fi
    done
  done
  show "$2" "$3" > "$box/$d/check.md"
  (cd "$box" && markdownlint-cli2 ":$d/check.md" 2>&1) | grep -cE '[[:space:]]MD[0-9]+/'
}
bad=""
while read -r f; do
  # Both sides are linted under the configs this commit carries (the index), as before this gate
  # read folder configs; after takes the file from disk when this command adds it.
  if printf '%s\n' "$added" | grep -qxF "$f"; then after=$(count INDEX WORK "$f")
  else after=$(count INDEX INDEX "$f"); fi
  if git -C "$root" cat-file -e "HEAD:$f" 2>/dev/null; then before=$(count INDEX HEAD "$f"); else before=0; fi
  [ "$after" -gt "$before" ] && bad="${bad}${f}: ${before} -> ${after} lint errors; "
done <<< "$files"

if [ -n "$bad" ]; then
  jq -cn --arg r "Blocked: this commit adds Markdown lint errors (${bad}). Fix them (markdownlint-cli2 <file> from the repo root) or keep each file at or below its HEAD count. Rule: lint at or below the base before a lane is ready; hook: .claude/hooks/md-commit-gate.sh." \
    '{hookSpecificOutput:{hookEventName:"PreToolUse", permissionDecision:"deny", permissionDecisionReason:$r}}'
fi
exit 0
