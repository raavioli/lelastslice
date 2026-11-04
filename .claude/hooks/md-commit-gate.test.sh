#!/bin/bash
# Test for md-commit-gate.sh: builds a throwaway git repo with a markdownlint config and checks
# that a commit which adds Markdown lint errors is denied, and one that does not is allowed.
# Run: bash .claude/hooks/md-commit-gate.test.sh
HOOK="$(dirname "$0")/md-commit-gate.sh"
command -v markdownlint-cli2 >/dev/null || { echo "FAIL  markdownlint-cli2 not installed, the gate cannot be tested"; exit 1; }
R=$(mktemp -d "${TMPDIR:-/tmp}/md-gate-test.XXXX"); trap 'rm -rf "$R"' EXIT
git -C "$R" init -q && git -C "$R" config user.email t@t && git -C "$R" config user.name t
printf '{ "MD013": { "line_length": 80 } }\n' > "$R/.markdownlint.jsonc"
long='This line is deliberately far longer than eighty characters so that MD013 fires on it.'
printf '# Doc\n\n%s\n\nShort line.\n' "$long" > "$R/doc.md"
git -C "$R" add .markdownlint.jsonc doc.md && git -C "$R" commit -qm base
fails=0
check() {  # <want: deny|allow> <label> <command> [cwd]
  local want="$1" label="$2" cmd="$3" cwd="${4:-$R}" out got
  out=$(jq -n --arg c "$cmd" --arg d "$cwd" '{tool_name:"Bash", cwd:$d, tool_input:{command:$c}}' | bash "$HOOK")
  if printf '%s' "$out" | grep -q '"permissionDecision":"deny"'; then got=deny; else got=allow; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label  $out"; fails=$((fails+1)); fi
}
reset() { git -C "$R" reset -q --hard; git -C "$R" clean -qfd; }

check allow 'not a commit' 'git status'
check allow 'commit with nothing Markdown staged' 'git commit -m x'

printf '# Doc\n\n%s\n\nShort line, edited.\n' "$long" > "$R/doc.md"; git -C "$R" add doc.md
check allow 'staged edit keeps the error count (1 -> 1)' 'git commit -m x'; reset

printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"; git -C "$R" add doc.md
check deny 'staged edit adds a long line (1 -> 2)' 'git commit -m x'; reset

printf '# Doc\n\nShort line.\n' > "$R/doc.md"; git -C "$R" add doc.md
check allow 'staged edit removes the error (1 -> 0)' 'git commit -m x'; reset

printf '# New\n\nClean.\n' > "$R/new.md"; git -C "$R" add new.md
check allow 'new clean file' 'git commit -m x'; reset

printf '# New\n\n%s\n' "$long" > "$R/new.md"; git -C "$R" add new.md
check deny 'new file with an error' 'git commit -m x'; reset

printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"
check deny 'git add then commit in one command (not staged yet)' 'git add doc.md && git commit -m x'; reset

printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"; git -C "$R" add doc.md
check deny 'git -C <repo> commit from another directory' "git -C $R commit -m x" /tmp; reset

printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"; git -C "$R" add doc.md
check deny 'cd <repo> && git commit from another directory' "cd $R && git commit -m x" /tmp; reset

printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"; git -C "$R" add doc.md
check allow 'the words git commit inside an echo are not a commit' 'echo "run git commit later"'; reset

# A folder's own config applies to that folder only, as markdownlint-cli2 reads it.
mkdir -p "$R/wide/deep" "$R/narrow"
printf '{ "MD013": false }\n' > "$R/wide/.markdownlint.jsonc"
git -C "$R" add wide/.markdownlint.jsonc && git -C "$R" commit -qm 'wide folder config'
printf '# New\n\n%s\n' "$long" > "$R/wide/deep/new.md"; git -C "$R" add wide/deep/new.md
check allow 'a folder config that turns a rule off covers files below it' 'git commit -m x'; reset

mkdir -p "$R/wide/deep" "$R/narrow"; printf '# New\n\n%s\n' "$long" > "$R/narrow/new.md"; git -C "$R" add narrow/new.md
check deny 'a folder config does not reach a sibling folder' 'git commit -m x'; reset

mkdir -p "$R/wide/deep" "$R/narrow"; printf '# New\n\n%s\n' "$long" > "$R/wide/deep/new.md"
check allow 'git add then commit in one command honours the folder config' 'git add wide/deep/new.md && git commit -m x'; reset

mkdir -p "$R/wide/deep" "$R/narrow"; printf '{ "MD013": false }\n' > "$R/narrow/.markdownlint.jsonc"; printf '# New\n\n%s\n' "$long" > "$R/narrow/new.md"
git -C "$R" add narrow/.markdownlint.jsonc narrow/new.md
check allow 'a folder config staged in the same commit applies (it shows in the diff)' 'git commit -m x'; reset

mkdir -p "$R/wide/deep" "$R/narrow"; printf '{ "MD013": false }\n' > "$R/narrow/.markdownlint.jsonc"; printf '# New\n\n%s\n' "$long" > "$R/narrow/new.md"
git -C "$R" add narrow/new.md
check deny 'an unstaged folder config is not part of the commit, so it does not apply' 'git commit -m x'; reset

mkdir -p "$R/narrow"; printf '{ "MD013": false }\n' > "$R/narrow/.markdownlint.jsonc"; printf '# New\n\n%s\n' "$long" > "$R/narrow/new.md"
check allow 'a folder config added in the same command applies' 'git add narrow/.markdownlint.jsonc narrow/new.md && git commit -m x'; reset

mid='This line is about sixty characters long, under eighty.'
printf '# Doc\n\n%s\n\n%s\n' "$long" "$mid" > "$R/doc.md"; git -C "$R" add doc.md && git -C "$R" commit -qm 'a sixty character line'
printf '{ "MD013": { "line_length": 40 } }\n' > "$R/.markdownlint.jsonc"
printf '# Doc\n\n%s\n\n%s\n\nShort.\n' "$long" "$mid" > "$R/doc.md"; git -C "$R" add .markdownlint.jsonc doc.md
check allow 'tightening a rule while editing a doc compares both sides under the new rule' 'git commit -m x'; reset

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
