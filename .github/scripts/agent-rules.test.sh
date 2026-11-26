#!/bin/bash
# Test for agent-rules.sh (LLS-44). Six cases use the real agents and want a pass: the real tree,
# a copy of it, and one case for each of the four real builders and reviewers that wants that
# agent's "ok" line. Every other case builds a scratch tree of good fixture agents (or writes a file
# by hand) and plants one fault or one legitimate form. A fault case wants a fail and each one
# asserts the reason text of the rule it targets; a legitimate form wants a pass holding the
# agent's "ok" line. Clean fixtures pass, so the checks are shown able to pass and to fail.
# Run: bash .github/scripts/agent-rules.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
check="$here/agent-rules.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/agent-rules.XXXX"); trap 'rm -rf "$T"' EXIT
fails=0

good() {  # <name>: print a well formed builder agent definition
  cat <<EOT
---
name: $1
description: A fixture agent.
model: sonnet
tools: Bash, Read, Edit, mcp__context7__*
disallowedTools: NotebookEdit
---

# $1

- Spec first: name the spec sections and update them.
- Library facts: use context7 or the installed source.
- Ask context7 about each library before relying on it.
EOT
}
fresh() {  # <name>: a scratch tree with two good agents and the exempt test runner
  mkdir -p "$T/$1/.claude/agents"
  good lls-one > "$T/$1/.claude/agents/lls-one.md"
  good lls-two > "$T/$1/.claude/agents/lls-two.md"
  printf -- '---\nname: lls-test-runner\ndescription: d\ntools: Bash, Read\n---\n\nRuns tests.\n' > "$T/$1/.claude/agents/lls-test-runner.md"
}
# verdict <label> <pass|fail> <tree> [text the output must hold]
verdict() {
  local label=$1 want=$2 tree=$3 text=${4:-} out status got
  out=$(bash "$check" "$tree" 2>&1); status=$?
  if [ "$status" -eq 0 ]; then got=pass; else got=fail; fi
  if [ "$got" != "$want" ]; then echo "FAIL  wanted $want, got $got:  $label"; printf '%s\n' "$out" | sed 's/^/      /' | head -8; fails=$((fails + 1))
  elif [ -n "$text" ] && ! printf '%s' "$out" | grep -qF -- "$text"; then echo "FAIL  $label (the output does not hold: $text)"; printf '%s\n' "$out" | sed 's/^/      /' | head -8; fails=$((fails + 1))
  else echo "ok    $want  $label"; fi
}
setline() {  # <tree> <agent> <key regex> <replacement, \n allowed>: replace the frontmatter line
  awk -v r="$4" -v k="$3" '$0 ~ k {printf "%s\n", r; next} 1' "$T/$1/.claude/agents/$2.md" > "$T/x" && mv "$T/x" "$T/$1/.claude/agents/$2.md"
}
crlf() {  # <tree> <agent>: turn one fixture agent into a CRLF file
  sed "s/\$/$(printf '\r')/" "$T/$1/.claude/agents/$2.md" > "$T/x" && mv "$T/x" "$T/$1/.claude/agents/$2.md"
}
edit() {  # <tree> <agent> <sed expression>: change one fixture agent in place
  sed -i.bak "$3" "$T/$1/.claude/agents/$2.md" && rm "$T/$1/.claude/agents/$2.md.bak"
}

verdict 'the real tree' pass "$root"
mkdir -p "$T/real/.claude"; cp -R "$root/.claude/agents" "$T/real/.claude/agents"
verdict 'a copy of the real agents' pass "$T/real"
for a in lls-implementer lls-ui-builder lls-story-drafter lls-reviewer; do
  [ -f "$root/.claude/agents/$a.md" ] || { echo "FAIL  real agent $a is missing"; fails=$((fails + 1)); continue; }
  verdict "real $a is covered" pass "$T/real" "ok   $a"
done

fresh clean
verdict 'a clean fixture tree' pass "$T/clean" 'ok   lls-one'

# Each fault leaves every other rule satisfied and asserts its own reason text.
fresh nospec
edit nospec lls-one '/^- Spec first:/d'
verdict 'no Spec first line' fail "$T/nospec" "lls-one: no '- Spec first:' line"
fresh nolib
edit nolib lls-two '/^- Library facts:/d'
verdict 'no Library facts line (context7 still named elsewhere)' fail "$T/nolib" "lls-two: no '- Library facts:' line"
fresh libnoctx
edit libnoctx lls-one '/^- Library facts:/s/context7/the docs server/'
verdict 'Library facts bullet lacks context7 (named elsewhere in the body)' fail "$T/libnoctx" "lls-one: Library facts bullet does not name context7"
fresh libcont
setline libcont lls-two '^- Library facts:' '- Library facts: use the docs\n  server context7.'
verdict 'context7 on a continuation line of the Library facts bullet' pass "$T/libcont" 'ok   lls-two'
fresh libblank
setline libblank lls-two '^- Library facts:' '- Library facts: use the docs.\n\nSee context7.'
verdict 'context7 only after a blank line, outside the bullet' fail "$T/libblank" "lls-two: Library facts bullet does not name context7"
fresh libnext
setline libnext lls-two '^- Library facts:' '- Library facts: use the docs.\n- Other: context7.'
verdict 'context7 only in the next bullet' fail "$T/libnext" "lls-two: Library facts bullet does not name context7"
fresh fenced
printf -- '---\nname: lls-fenced\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\n- Spec first: x\n- Library facts: context7\n```\n' > "$T/fenced/.claude/agents/lls-fenced.md"
verdict 'rule bullets inside a code fence are refused' fail "$T/fenced" "lls-fenced: body line 2 holds a run of three or more backticks or tildes"
fresh notool
edit notool lls-two 's/, mcp__context7__\*//'
verdict 'tools line withholds context7' fail "$T/notool" "lls-two: tools: withholds context7"
fresh deny
edit deny lls-one 's/^disallowedTools: .*/disallowedTools: Edit, mcp__context7__query-docs/'
verdict 'disallowedTools names context7' fail "$T/deny" "lls-one: disallowedTools: blocks context7"
fresh denystar
edit denystar lls-two 's/^disallowedTools: .*/disallowedTools: mcp__*/'
verdict 'disallowedTools names mcp__* (outside the strict list form)' fail "$T/denystar" "lls-two: disallowedTools value is outside the strict list form"
fresh indented
edit indented lls-one 's/^- Spec first:/  see Spec first:/'
verdict 'Spec first not at the start of a bullet' fail "$T/indented" "lls-one: no '- Spec first:' line"
fresh nofront
sed -i.bak '1,7d' "$T/nofront/.claude/agents/lls-two.md" && rm "$T/nofront/.claude/agents/lls-two.md.bak"
verdict 'a file with no frontmatter has no name' fail "$T/nofront" "lls-two: no name: (Claude Code would not load it"

# allowed grants: no tools line (inherits everything); the wildcard; both named tools
fresh notools
edit notools lls-one '/^tools:/d'
verdict 'no tools line inherits context7' pass "$T/notools" 'ok   lls-one'
fresh both
edit both lls-two 's/mcp__context7__\*/mcp__context7__resolve-library-id, mcp__context7__query-docs/'
verdict 'tools grants resolve-library-id and query-docs' pass "$T/both" 'ok   lls-two'
fresh qd
edit qd lls-two 's/mcp__context7__\*/mcp__context7__query-docs/'
verdict 'query-docs alone, without resolve-library-id' fail "$T/qd" "lls-two: tools: withholds context7"
fresh resolveonly
edit resolveonly lls-two 's/mcp__context7__\*/mcp__context7__resolve-library-id/'
verdict 'resolve-library-id alone, without query-docs' fail "$T/resolveonly" "lls-two: tools: withholds context7"

# frontmatter forms the check cannot read fail closed
fresh crlfw
setline crlfw lls-one '^tools:' 'tools: Bash, Read'
crlf crlfw lls-one
verdict 'CRLF file whose tools line withholds context7' fail "$T/crlfw" "lls-one: tools: withholds context7"
fresh crlfg
crlf crlfg lls-one
verdict 'CRLF file whose tools line has the grant' pass "$T/crlfg" 'ok   lls-one'
fresh cmt
setline cmt lls-two '^tools:' 'tools: Bash, Read # mcp__context7__*'
verdict 'grant only inside a comment is refused, not stripped' fail "$T/cmt" "lls-two: tools value is outside the strict list form"
fresh cmtok
setline cmtok lls-two '^tools:' 'tools: Bash, mcp__context7__* # context7 grant'
verdict 'grant before a trailing comment is refused' fail "$T/cmtok" "lls-two: tools value is outside the strict list form"
fresh tlist
setline tlist lls-one '^tools:' 'tools:\n  - Bash\n  - mcp__context7__*'
verdict 'tools as a YAML list that includes the grant' fail "$T/tlist" "lls-one: frontmatter line 4 is outside the strict form"
fresh tlist2
setline tlist2 lls-one '^tools:' 'tools:\n  - Read\n  - Grep'
verdict 'tools as a YAML list without the grant' fail "$T/tlist2" "lls-one: frontmatter line 4 is outside the strict form"
fresh tblock
setline tblock lls-two '^tools:' 'tools: >\n  Bash, mcp__context7__*'
verdict 'tools as a block scalar' fail "$T/tblock" "outside the strict form"
fresh dlist
setline dlist lls-two '^disallowedTools:' 'disallowedTools:\n  - Edit'
verdict 'disallowedTools as a YAML list' fail "$T/dlist" "lls-two: frontmatter line 5 is outside the strict form"

# the file set: Claude Code loads agents at any depth and includes hidden names (installed source)
fresh nested
mkdir -p "$T/nested/.claude/agents/team" "$T/nested/.claude/agents/.hid"
printf -- '---\nname: lls-x\ndescription: d\ntools: Read\n---\n\nNo rules.\n' > "$T/nested/.claude/agents/team/lls-x.md"
verdict 'a nested agent with no rules' fail "$T/nested" "FAIL team/lls-x:"
fresh hiddenfile
printf -- '---\nname: lls-x\ndescription: d\ntools: Read\n---\n\nNo rules.\n' > "$T/hiddenfile/.claude/agents/.lls-x.md"
verdict 'a hidden agent file with no rules' fail "$T/hiddenfile" "FAIL .lls-x:"
fresh hiddendir
mkdir -p "$T/hiddendir/.claude/agents/.hid"
printf -- '---\nname: lls-y\ndescription: d\ntools: Read\n---\n\nNo rules.\n' > "$T/hiddendir/.claude/agents/.hid/lls-y.md"
verdict 'an agent in a hidden folder with no rules' fail "$T/hiddendir" "FAIL .hid/lls-y:"
fresh nestedok
mkdir -p "$T/nestedok/.claude/agents/team"
good lls-z > "$T/nestedok/.claude/agents/team/lls-z.md"
verdict 'a nested agent that carries the rules' pass "$T/nestedok" 'ok   team/lls-z'

# keys written in a form Claude Code reads as the plain key fail closed
for form in '"tools": Read' "'tools': Read" 'tools : Read'; do
  fresh "key$(printf '%s' "$form" | tr -c 'a-z' _)"
  tree="key$(printf '%s' "$form" | tr -c 'a-z' _)"
  setline "$tree" lls-one '^tools:' "$form"
  verdict "tools key written as: $form" fail "$T/$tree" "lls-one: frontmatter line 4 is outside the strict form"
done
for form in '"disallowedTools": Edit' "'disallowedTools': Edit" 'disallowedTools : Edit'; do
  tree="dkey$(printf '%s' "$form" | tr -c 'a-z' _)"
  fresh "$tree"
  setline "$tree" lls-two '^disallowedTools:' "$form"
  verdict "disallowedTools key written as: $form" fail "$T/$tree" "lls-two: frontmatter line 5 is outside the strict form"
done

# legitimate forms that must pass
fresh bare
edit bare lls-one 's/mcp__context7__\*/mcp__context7/'
verdict 'tools names the bare context7 server' pass "$T/bare" 'ok   lls-one'
fresh star1
setline star1 lls-one '^tools:' 'tools: "*"'
verdict 'tools: "*" inherits everything' pass "$T/star1" 'ok   lls-one'
fresh star2
setline star2 lls-two '^tools:' 'tools: *'
verdict 'bare tools: * is an invalid YAML alias' fail "$T/star2" "lls-two: tools value is outside the strict list form"
fresh dstar
setline dstar lls-two '^disallowedTools:' 'disallowedTools: "*"'
verdict 'disallowedTools: "*" blocks everything' fail "$T/dstar" "lls-two: disallowedTools: blocks context7"
fresh bom
{ printf '\357\273\277'; cat "$T/bom/.claude/agents/lls-one.md"; } > "$T/x" && mv "$T/x" "$T/bom/.claude/agents/lls-one.md"
verdict 'a file starting with a UTF-8 BOM' pass "$T/bom" 'ok   lls-one'

# the strict subset: every line is "key: value"; duplicates are refused
fresh cont1
setline cont1 lls-one '^disallowedTools:' 'disallowedTools: Edit,\n  mcp__context7__query-docs'
verdict 'a disallowedTools value continued on an indented line' fail "$T/cont1" "frontmatter line 6 is outside the strict form"
fresh cont2
setline cont2 lls-one '^disallowedTools:' 'disallowedTools: "Edit,\n  mcp__context7__query-docs"'
verdict 'a quoted disallowedTools value continued on an indented line' fail "$T/cont2" "frontmatter line 6 is outside the strict form"
fresh duptools
setline duptools lls-two '^tools:' 'tools: Read, mcp__context7__*\ntools: Read'
verdict 'tools key twice' fail "$T/duptools" "lls-two: key tools appears twice"
fresh dupname
printf -- '---\nname: other\ndescription: d\nname: lls-test-runner\ntools: Bash\n---\n\nNothing here.\n' > "$T/dupname/.claude/agents/lls-test-runner.md"
verdict 'a repeated name key makes lls-test-runner.md not exempt even when the last one matches' fail "$T/dupname" "FAIL lls-test-runner: key name appears twice"
fresh dhash
setline dhash lls-one '^disallowedTools:' 'disallowedTools: Edit, Write # mcp__context7__query-docs'
verdict 'a context7 deny hidden behind a #' fail "$T/dhash" "lls-one: disallowedTools value is outside the strict list form"
fresh nhash
printf -- '---\nname: lls-test-runner # helper\ndescription: d\ntools: Bash\n---\n\nNothing here.\n' > "$T/nhash/.claude/agents/lls-test-runner.md"
verdict 'name with a # is not exempt' fail "$T/nhash" "FAIL lls-test-runner: name must match"
fresh nospace
setline nospace lls-one '^tools:' 'tools:mcp__context7__*'
verdict 'tools: with no space after the colon' fail "$T/nospace" "lls-one: frontmatter line 4 is outside the strict form"
fresh blankfm
setline blankfm lls-one '^model:' 'model: sonnet\n'
verdict 'a blank line in the frontmatter' fail "$T/blankfm" "lls-one: frontmatter line 4 is outside the strict form"
fresh cmtline
setline cmtline lls-one '^model:' '# a comment\nmodel: sonnet'
verdict 'a comment line in the frontmatter' fail "$T/cmtline" "lls-one: frontmatter line 3 is outside the strict form"
fresh unclosed
sed -i.bak '7d' "$T/unclosed/.claude/agents/lls-one.md" && rm "$T/unclosed/.claude/agents/lls-one.md.bak"
verdict 'frontmatter never closed' fail "$T/unclosed" "lls-one: frontmatter has no closing ---"
fresh descok
setline descok lls-one '^description:' "description: Fix 12 and \"quote\" it, it's fine"
verdict 'quotes and an apostrophe after the first letter in description' pass "$T/descok" 'ok   lls-one'
fresh deschash
setline deschash lls-one '^description:' 'description: Fix #12 first'
verdict 'a description holding a space then #' fail "$T/deschash" "lls-one: description value must not end with ':' or hold ': ' or ' #'"
fresh quotedtools
setline quotedtools lls-two '^tools:' 'tools: "Bash, mcp__context7__*"'
verdict 'tools wrapped in double quotes (only "*" may be quoted)' fail "$T/quotedtools" "lls-two: tools value is outside the strict list form"
fresh squotedtools
setline squotedtools lls-two '^tools:' "tools: 'Bash, mcp__context7__*'"
verdict 'tools wrapped in single quotes' fail "$T/squotedtools" "lls-two: tools value is outside the strict list form"
fresh stray
setline stray lls-one '^tools:' 'tools: Bash, "mcp__context7__*"'
verdict 'a quote inside the tools value' fail "$T/stray" "lls-one: tools value is outside the strict list form"
fresh spacetools
setline spacetools lls-one '^tools:' 'tools: Bash mcp__context7__*'
verdict 'tools separated by spaces only' fail "$T/spacetools" "lls-one: tools value is outside the strict list form"
fresh partial
setline partial lls-one '^tools:' 'tools: Bash, xmcp__context7__*'
verdict 'a token that only contains the grant' fail "$T/partial" "lls-one: tools value is outside the strict list form"
fresh otherserver
setline otherserver lls-one '^tools:' 'tools: Bash, mcp__other__*'
verdict 'tools grants another server only' fail "$T/otherserver" "lls-one: tools: withholds context7"
fresh dtool
setline dtool lls-two '^disallowedTools:' 'disallowedTools: Edit, mcp__context7__resolve-library-id'
verdict 'disallowedTools names a context7 tool' fail "$T/dtool" "lls-two: disallowedTools: blocks context7"
fresh dwild
setline dwild lls-two '^disallowedTools:' 'disallowedTools: mcp__context7__*'
verdict 'disallowedTools names the context7 wildcard' fail "$T/dwild" "lls-two: disallowedTools: blocks context7"
fresh dother
setline dother lls-two '^disallowedTools:' 'disallowedTools: Edit, Write, mcp__other__tool'
verdict 'disallowedTools names other things only' pass "$T/dother" 'ok   lls-two'
fresh tilde
printf -- '---\nname: lls-tilde\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n~~~text\n- Spec first: x\n- Library facts: context7\n~~~\n' > "$T/tilde/.claude/agents/lls-tilde.md"
verdict 'rule bullets inside a ~~~ fence are refused' fail "$T/tilde" "lls-tilde: body line 2 holds a run of three or more backticks or tildes"
fresh mixfence
printf -- '---\nname: lls-mix\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\n~~~\n- Spec first: x\n- Library facts: context7\n```\n' > "$T/mixfence/.claude/agents/lls-mix.md"
verdict 'a ``` fence with a ~~~ line inside is refused' fail "$T/mixfence" "lls-mix: body line 2 holds a run of three or more backticks or tildes"
fresh readme
printf '# Agents\n\nNotes about the agents.\n' > "$T/readme/.claude/agents/README.md"
verdict 'a README.md with no frontmatter' fail "$T/readme" "FAIL README: no name: (Claude Code would not load it; keep non agent Markdown out of .claude/agents)"
fresh noname
sed -i.bak '/^name:/d' "$T/noname/.claude/agents/lls-one.md" && rm "$T/noname/.claude/agents/lls-one.md.bak"
verdict 'frontmatter without name:' fail "$T/noname" "lls-one: no name:"

fresh indentkey
setline indentkey lls-one '^model:' '  model: sonnet'
verdict 'an indented key line in the frontmatter' fail "$T/indentkey" "lls-one: frontmatter line 3 is outside the strict form"
fresh exfm
printf -- '---\nname: lls-test-runner\ndescription: d\ntools:Bash\n---\n\nNothing here.\n' > "$T/exfm/.claude/agents/lls-test-runner.md"
verdict 'the exempt agent with a frontmatter form error is not exempt' fail "$T/exfm" "FAIL lls-test-runner: frontmatter line 3 is outside the strict form"

# value whitelists: tool lists, names, descriptions, models, dashes and ASCII only
fresh parens
setline parens lls-one '^tools:' 'tools: Bash(git diff * --stat)'
verdict 'a permission pattern with parentheses in tools' fail "$T/parens" "lls-one: tools value is outside the strict list form"
fresh dparens
setline dparens lls-two '^disallowedTools:' 'disallowedTools: Bash(curl * | sh)'
verdict 'a permission pattern in disallowedTools is refused by the list form' fail "$T/dparens" "lls-two: disallowedTools value is outside the strict list form"
fresh tabtok
setline tabtok lls-two '^disallowedTools:' "disallowedTools: Edit,$(printf '\t')mcp__context7__*"
verdict 'a TAB before a token' fail "$T/tabtok" "lls-two: file holds a byte outside printable ASCII at line 6"
fresh nbsp
setline nbsp lls-two '^disallowedTools:' "disallowedTools: Edit,$(printf '\302\240')mcp__context7__*"
verdict 'a no break space before a token' fail "$T/nbsp" "lls-two: file holds a byte outside printable ASCII at line 6"
fresh braces
setline braces lls-one '^tools:' 'tools: { mcp__context7__* }'
verdict 'unknown shape: tools as a YAML mapping' fail "$T/braces" "lls-one: tools value is outside the strict list form"
fresh brackets
setline brackets lls-one '^tools:' 'tools: [Bash, mcp__context7__*]'
verdict 'tools as a flow list' fail "$T/brackets" "lls-one: tools value is outside the strict list form"
fresh trailcomma
setline trailcomma lls-one '^tools:' 'tools: Bash, mcp__context7__*,'
verdict 'tools with a trailing comma' fail "$T/trailcomma" "lls-one: tools value is outside the strict list form"
fresh dblspace
setline dblspace lls-one '^tools:' 'tools: Bash,  mcp__context7__*'
verdict 'tools with a double space' fail "$T/dblspace" "lls-one: tools value is outside the strict list form"
fresh nospacecomma
setline nospacecomma lls-one '^tools:' 'tools: Bash,mcp__context7__*'
verdict 'tools with no space after the comma' fail "$T/nospacecomma" "lls-one: tools value is outside the strict list form"
fresh dashes
setline dashes lls-one '^description:' 'description: one --- two'
verdict '--- inside a frontmatter value' fail "$T/dashes" "lls-one: frontmatter line 2 holds ---"
fresh dashes2
setline dashes2 lls-one '^model:' 'model: sonnet---'
verdict '--- ending a frontmatter value' fail "$T/dashes2" "lls-one: frontmatter line 3 holds ---"
fresh numname
setline numname lls-one '^name:' 'name: 123'
verdict 'name: 123' fail "$T/numname" "lls-one: name must match"
fresh colonname
setline colonname lls-one '^name:' 'name: a:b'
verdict 'name: a:b' fail "$T/colonname" "lls-one: name must match"
fresh capname
setline capname lls-one '^name:' 'name: Lls'
verdict 'name: Lls' fail "$T/capname" "lls-one: name must match"
fresh longname
setline longname lls-one '^name:' "name: a$(printf 'a%.0s' $(seq 1 256))"
verdict 'a name of 257 characters' fail "$T/longname" "name must match"
fresh maxname
setline maxname lls-one '^name:' "name: a$(printf 'a%.0s' $(seq 1 255))"
verdict 'a name of 256 characters' pass "$T/maxname" 'ok   lls-one'
fresh nodesc
sed -i.bak '/^description:/d' "$T/nodesc/.claude/agents/lls-one.md" && rm "$T/nodesc/.claude/agents/lls-one.md.bak"
verdict 'no description:' fail "$T/nodesc" "lls-one: no description:"
fresh brace
setline brace lls-one '^description:' 'description: {not a mapping}'
verdict 'a description starting with {' fail "$T/brace" "lls-one: description value must start with a letter"
fresh dqdesc
setline dqdesc lls-one '^description:' 'description: "quoted" start'
verdict 'a description starting with a quote' fail "$T/dqdesc" "lls-one: description value must start with a letter"
fresh hashdesc
setline hashdesc lls-one '^description:' 'description: #12 first'
verdict 'a description starting with #' fail "$T/hashdesc" "lls-one: description value must start with a letter"
fresh colondesc
setline colondesc lls-one '^description:' "description: Builds the UI in apps/web: pages, and it's fine."
verdict 'a description holding a colon and a space' fail "$T/colondesc" "lls-one: description value must not end with ':' or hold ': ' or ' #'"
fresh aposdesc
setline aposdesc lls-one '^description:' "description: Builds the UI in apps/web, such as pages, and it's fine."
verdict 'a description holding an apostrophe and a colon free sentence' pass "$T/aposdesc" 'ok   lls-one'
fresh modelfable
setline modelfable lls-one '^model:' 'model: fable'
verdict 'model: fable' pass "$T/modelfable" 'ok   lls-one'
fresh modelbad
setline modelbad lls-one '^model:' 'model: Sonnet'
verdict 'a model with a capital' fail "$T/modelbad" "lls-one: model value must match"
fresh modelbad2
setline modelbad2 lls-one '^model:' 'model: sonnet 4'
verdict 'a model with a space' fail "$T/modelbad2" "lls-one: model value must match"
fresh nodescex
printf -- '---\nname: lls-test-runner\ntools: Bash\n---\n\nNothing here.\n' > "$T/nodescex/.claude/agents/lls-test-runner.md"
verdict 'the exempt agent without a description is not exempt' fail "$T/nodescex" "FAIL lls-test-runner: no description:"

# plain strings only: no value of any key may be typed, cut or rejected by YAML
VS="value must start with a letter"
VC="value must not end with ':' or hold ': ' or ' #'"
VK="value must not be true, false, null, yes, no, on, off, y or n (any case)"
n=0
for pair in "description: Ends with a colon:|description|$VC" "description: a: b|description|$VC" "x1: a: b|x1|$VC" \
  "description: - dash item|description|$VS" "description: ? question|description|$VS" "description: , comma|description|$VS" \
  "description: 42|description|$VS" "description: 1.5|description|$VS" "description: true|description|$VK" \
  "description: null|description|$VK" "description: Yes|description|$VK" "description: OFF|description|$VK" "description: n|description|$VK" \
  "name: true|name|$VK" "name: null|name|$VK" "name: false|name|$VK" \
  "model: 1.5|model|$VS" "model: .inf|model|$VS" "model: true|model|$VK" "model: NULL|model|$VK" "x2: Y|x2|$VK"; do
  n=$((n + 1)); tree="r6_$n"; line=${pair%%|*}; rest=${pair#*|}; key=${rest%%|*}; want=${rest#*|}
  fresh "$tree"
  case $key in
    description | name | model) setline "$tree" lls-one "^$key:" "$line" ;;
    *) setline "$tree" lls-one '^model:' "model: sonnet\n$line" ;;
  esac
  verdict "value check: $line" fail "$T/$tree" "$key $want"
done
fresh keycase
setline keycase lls-one '^model:' 'model: sonnet\nMODEL: opus'
verdict 'keys that differ only in case' fail "$T/keycase" "lls-one: key model appears twice"
fresh parenbare
setline parenbare lls-one '^tools:' 'tools: Read, Bash(git), mcp__context7__*'
verdict 'a parenthesis token with no space' fail "$T/parenbare" "lls-one: tools value is outside the strict list form"

# keys: a YAML keyword is refused as a key, and a key is at most 64 characters
for kw in on Null y True; do
  fresh "kw_$kw"
  setline "kw_$kw" lls-one '^model:' "model: sonnet\n$kw: a"
  verdict "the YAML keyword $kw as a key" fail "$T/kw_$kw" "key $kw must not be a YAML keyword"
done
fresh longkey
setline longkey lls-one '^model:' "model: sonnet\nk$(printf 'a%.0s' $(seq 1 64)): a"
verdict 'a key of 65 characters' fail "$T/longkey" "is longer than 64 characters"
fresh maxkey
setline maxkey lls-one '^model:' "model: sonnet\nk$(printf 'a%.0s' $(seq 1 63)): a"
verdict 'a key of 64 characters' pass "$T/maxkey" 'ok   lls-one'

# a bare context7 server name in disallowedTools denies every context7 tool
fresh dbare
setline dbare lls-one '^disallowedTools:' 'disallowedTools: mcp__context7'
verdict 'disallowedTools names the bare context7 server' fail "$T/dbare" "lls-one: disallowedTools: blocks context7"
# the YAML words on and no as a whole description value
for w in on no; do
  fresh "dw_$w"
  setline "dw_$w" lls-one '^description:' "description: $w"
  verdict "description: $w" fail "$T/dw_$w" "description value must not be true"
done

# Claude Code follows symlinks (installed source: rg --follow), so the check does too
fresh symfile
mkdir -p "$T/elsewhere"
printf -- '---\nname: lls-sym\ndescription: d\ntools: Read\n---\n\nNo rules.\n' > "$T/elsewhere/sym.md"
ln -s "$T/elsewhere/sym.md" "$T/symfile/.claude/agents/sym.md"
verdict 'a symlinked agent file with no rules' fail "$T/symfile" "FAIL sym:"
fresh symdir
mkdir -p "$T/elsewhere/teamdir"
printf -- '---\nname: lls-t\ndescription: d\ntools: Read\n---\n\nNo rules.\n' > "$T/elsewhere/teamdir/lls-t.md"
ln -s "$T/elsewhere/teamdir" "$T/symdir/.claude/agents/team"
verdict 'a symlinked folder holding an agent with no rules' fail "$T/symdir" "FAIL team/lls-t:"

# fences per CommonMark: only a line of the same character, at least as long, closes one
fresh longfence
printf -- '---\nname: lls-lf\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n````text\n```\n- Spec first: x\n- Library facts: context7\n````\n' > "$T/longfence/.claude/agents/lls-lf.md"
verdict 'a four backtick fence is refused' fail "$T/longfence" "lls-lf: body line 2 holds a run of three or more backticks or tildes"
fresh longclose
printf -- '---\nname: lls-lc\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\nfenced\n````\n- Spec first: x\n- Library facts: context7\n' > "$T/longclose/.claude/agents/lls-lc.md"
verdict 'a fence with a longer closer is refused' fail "$T/longclose" "lls-lc: body line 2 holds a run of three or more backticks or tildes"

# the body whitelist: plain line shapes, no < > [ ] or fence runs; the file is printable ASCII only
fresh fbash
printf -- '---\nname: lls-fb\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\n```bash\n- Spec first: x\n- Library facts: context7\n```\n' > "$T/fbash/.claude/agents/lls-fb.md"
verdict 'a fence holding a ```bash line is refused' fail "$T/fbash" "lls-fb: body line 2 holds a run of three or more backticks or tildes"
fresh fin2
printf -- '---\nname: lls-f2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n  ```text\n- Spec first: x\n- Library facts: context7\n  ```\n' > "$T/fin2/.claude/agents/lls-f2.md"
verdict 'a fence opened with 2 spaces of indent is refused' fail "$T/fin2" "lls-f2: body line 2 holds a run of three or more backticks or tildes"
fresh fclose4
printf -- '---\nname: lls-f4\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\n    ```\n- Spec first: x\n- Library facts: context7\n```\n' > "$T/fclose4/.claude/agents/lls-f4.md"
verdict 'a fence with an indented would-be closer is refused' fail "$T/fclose4" "lls-f4: body line 2 holds a run of three or more backticks or tildes"
fresh fclose3
printf -- '---\nname: lls-f3\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n```text\nfenced\n   ```\n- Spec first: x\n- Library facts: context7\n' > "$T/fclose3/.claude/agents/lls-f3.md"
verdict 'a fence with a 3 space closer is refused' fail "$T/fclose3" "lls-f3: body line 2 holds a run of three or more backticks or tildes"
fresh fopen4
printf -- '---\nname: lls-fo\ndescription: d\ntools: Read, mcp__context7__*\n---\n\ntext\n\n    ```text\n- Spec first: x\n- Library facts: context7\n' > "$T/fopen4/.claude/agents/lls-fo.md"
verdict '4 spaces before a fence marker still holds a run' fail "$T/fopen4" "lls-fo: body line 4 holds a run of three or more backticks or tildes"
fresh fopentab
printf -- '---\nname: lls-ft\ndescription: d\ntools: Read, mcp__context7__*\n---\n\ntext\n\n\t```text\n- Spec first: x\n- Library facts: context7\n' > "$T/fopentab/.claude/agents/lls-ft.md"
verdict 'a tab before a fence marker is a byte outside printable ASCII' fail "$T/fopentab" "lls-ft: file holds a byte outside printable ASCII at line 9"

fresh rule1
printf -- '---\nname: lls-r1\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n---\n- Library facts: context7\n' > "$T/rule1/.claude/agents/lls-r1.md"
verdict 'a --- line in the body' fail "$T/rule1" "lls-r1: body line 3 is outside the plain shapes (blank, heading, bullet, two space continuation, or a line starting with a letter)"
for rl in '***' '___' '- - -' '  * * *' '_____' '-----' '- -   -'; do
  tag="rl_$(printf '%s' "$rl" | tr -c 'a-z' _)"
  fresh "$tag"
  printf -- '---\nname: lls-rl\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n%s\n' "$rl" > "$T/$tag/.claude/agents/lls-rl.md"
  verdict "the body line '$rl' is outside the plain shapes" fail "$T/$tag" "lls-rl: body line 5 is outside the plain shapes (blank, heading, bullet, two space continuation, or a line starting with a letter)"
done
fresh shortdash
printf -- '---\nname: lls-sd\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n--\n-\n' > "$T/shortdash/.claude/agents/lls-sd.md"
verdict 'one or two dashes are outside the plain shapes' fail "$T/shortdash" "lls-sd: body line 5 is outside the plain shapes (blank, heading, bullet, two space continuation, or a line starting with a letter)"
fresh htmlcmt
printf -- '---\nname: lls-hc\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n<!--\n- Spec first: x\n- Library facts: context7\n-->\n' > "$T/htmlcmt/.claude/agents/lls-hc.md"
verdict 'rule bullets inside an HTML comment' fail "$T/htmlcmt" "lls-hc: body line 2 holds the character <"
fresh htmlcmt2
printf -- '---\nname: lls-h2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x <!-- hidden -->\n- Library facts: context7\n' > "$T/htmlcmt2/.claude/agents/lls-h2.md"
verdict 'an HTML comment opener in the middle of a line' fail "$T/htmlcmt2" "lls-h2: body line 2 holds the character <"
fresh btinfo
printf -- '---\nname: lls-bi\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n```a`b\n' > "$T/btinfo/.claude/agents/lls-bi.md"
verdict 'a backtick info string holding a backtick' fail "$T/btinfo" "lls-bi: body line 5 holds a run of three or more backticks or tildes"
fresh inlinecode
printf -- '---\nname: lls-ic\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: use `npx` and context7\n' > "$T/inlinecode/.claude/agents/lls-ic.md"
verdict 'inline code with one backtick is fine' pass "$T/inlinecode" 'ok   lls-ic'
fresh bodytab
printf -- '---\nname: lls-bt\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\ta\tb\n' > "$T/bodytab/.claude/agents/lls-bt.md"
verdict 'a tab in the body' fail "$T/bodytab" "lls-bt: file holds a byte outside printable ASCII at line 9"
fresh bodynbsp
printf -- '---\nname: lls-bn\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\302\240b\n' > "$T/bodynbsp/.claude/agents/lls-bn.md"
verdict 'a no break space in the body' fail "$T/bodynbsp" "lls-bn: file holds a byte outside printable ASCII at line 9"
fresh bodyff
printf -- '---\nname: lls-bf\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\fb\n' > "$T/bodyff/.claude/agents/lls-bf.md"
verdict 'a form feed in the body' fail "$T/bodyff" "lls-bf: file holds a byte outside printable ASCII at line 9"
fresh bodye
printf -- '---\nname: lls-be\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\ncaf\303\251\n' > "$T/bodye/.claude/agents/lls-be.md"
verdict 'a non ASCII letter in the body' fail "$T/bodye" "lls-be: file holds a byte outside printable ASCII at line 9"
fresh libhead
setline libhead lls-two '^- Library facts:' '- Library facts: use the docs.\n# Heading\n  context7 is here.'
verdict 'a heading ends the Library facts bullet, so a continuation after it is outside' fail "$T/libhead" "lls-two: Library facts bullet does not name context7"
fresh libflush
setline libflush lls-two '^- Library facts:' '- Library facts: use the docs.\ncontext7 is here.'
verdict 'context7 on an unindented line right after the bullet' fail "$T/libflush" "lls-two: Library facts bullet does not name context7"
fresh libind
setline libind lls-two '^- Library facts:' '- Library facts: use the docs.\n  context7 is here.'
verdict 'context7 on an indented continuation line' pass "$T/libind" 'ok   lls-two'

fresh bodyff2
printf -- '---\nname: lls-b2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\377b\n' > "$T/bodyff2/.claude/agents/lls-b2.md"
verdict 'a lone 0xff byte in the body' fail "$T/bodyff2" "lls-b2: file holds a byte outside printable ASCII at line 9"
fresh indrule
printf -- '---\nname: lls-ir\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n    ***\n' > "$T/indrule/.claude/agents/lls-ir.md"
verdict 'a rule line indented 4 spaces is outside the plain shapes' fail "$T/indrule" "lls-ir: body line 5 is outside the plain shapes (blank, heading, bullet, two space continuation, or a line starting with a letter)"
fresh liboneind
setline liboneind lls-two '^- Library facts:' '- Library facts: use the docs.\n context7 is here.'
verdict 'context7 on a line with one space of indent' fail "$T/liboneind" "Library facts bullet does not name context7"
fresh laterdash
printf -- '---\nname: lls-ld\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: use docs\n---\n  more context7\n' > "$T/laterdash/.claude/agents/lls-ld.md"
verdict 'context7 after a --- line is not part of the bullet' fail "$T/laterdash" "Library facts bullet does not name context7"

fresh lonecr
printf -- '---\nname: lls-lc2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\nfoo\r```\n' > "$T/lonecr/.claude/agents/lls-lc2.md"
verdict 'a lone CR hiding a fence marker' fail "$T/lonecr" "lls-lc2: file holds a byte outside printable ASCII at line 9"
fresh nulbyte
printf -- '---\nname: lls-nb\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\000b\n' > "$T/nulbyte/.claude/agents/lls-nb.md"
verdict 'a NUL byte in the body' fail "$T/nulbyte" "lls-nb: file holds a byte outside printable ASCII at line 9"
fresh crlfbody
printf -- '---\r\nname: lls-cb\r\ndescription: d\r\ntools: Read, mcp__context7__*\r\n---\r\n\r\n- Spec first: x\r\n- Library facts: context7\r\n' > "$T/crlfbody/.claude/agents/lls-cb.md"
verdict 'a CRLF file passes' pass "$T/crlfbody" 'ok   lls-cb'
i=0
for blk in '<script>' '<pre>' '<details>' '<?php' '<!DOCTYPE x' '<![CDATA[' '</div>'; do
  i=$((i + 1)); tag="html_$i"; fresh "$tag"
  printf -- '---\nname: lls-hb\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n%s\n- Spec first: x\n- Library facts: context7\n' "$blk" > "$T/$tag/.claude/agents/lls-hb.md"
  verdict "an HTML block opening with $blk" fail "$T/$tag" "lls-hb: body line 2 holds the character <"
done
fresh introscript
printf -- '---\nname: lls-is\ndescription: d\ntools: Read, mcp__context7__*\n---\n\nIntro.\n\n<script>\n- Spec first: x\n- Library facts: context7\n' > "$T/introscript/.claude/agents/lls-is.md"
verdict 'a paragraph, a blank line, then <script>' fail "$T/introscript" "lls-is: body line 4 holds the character <"
fresh linkdef
printf -- '---\nname: lls-ld2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: use the docs\n\n  [context7]: /u\n' > "$T/linkdef/.claude/agents/lls-ld2.md"
verdict 'a link reference definition as the only context7' fail "$T/linkdef" "lls-ld2: body line 5 holds the character ["
fresh inlinelink
printf -- '---\nname: lls-il\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: see [docs](context7)\n' > "$T/inlinelink/.claude/agents/lls-il.md"
verdict 'an inline link as the only context7' fail "$T/inlinelink" "lls-il: body line 3 holds the character ["
fresh gt
printf -- '---\nname: lls-gt\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\nquoted > text\n' > "$T/gt/.claude/agents/lls-gt.md"
verdict 'a > in the body' fail "$T/gt" "lls-gt: body line 5 holds the character >"
fresh closebr
printf -- '---\nname: lls-cb2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\nx ] y\n' > "$T/closebr/.claude/agents/lls-cb2.md"
verdict 'a ] in the body' fail "$T/closebr" "lls-cb2: body line 5 holds the character ]"
for shape in '1. numbered item' '* star bullet' '   three space line' ' one space line' '> quote' '| table |' '+ plus bullet' '`code first`' '"quoted first"'; do
  tag="shape_$(printf '%s' "$shape" | tr -c 'a-z' _)"; fresh "$tag"
  printf -- '---\nname: lls-sp\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n%s\n' "$shape" > "$T/$tag/.claude/agents/lls-sp.md"
  verdict "the body line '$shape'" fail "$T/$tag" "lls-sp: body line 5 "
done
fresh goodshapes
printf -- '---\nname: lls-gs\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n# Title\n\n## Sub heading\n\nA paragraph line.\n\n- Spec first: x\n- Library facts: context7\n  continued line\n- Another bullet\n' > "$T/goodshapes/.claude/agents/lls-gs.md"
verdict 'every plain body line shape passes' pass "$T/goodshapes" 'ok   lls-gs'
fresh sevenhash
printf -- '---\nname: lls-s7\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n####### seven\n- Spec first: x\n- Library facts: context7\n' > "$T/sevenhash/.claude/agents/lls-s7.md"
verdict 'a heading with seven hashes' fail "$T/sevenhash" "lls-s7: body line 2 "

# first character whitelist: a bullet or continuation starts with a letter, digit, ( ~ ` " or '
i=0
for lead in '  $$' '  $$x' '  :::note' '  ::::a' '- $$' '- :::a' '  -x' '  _x' '  #x' '  =x' '- {x' '- |x'; do
  i=$((i + 1)); tag="lead_$i"; fresh "$tag"
  printf -- '---\nname: lls-ld\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n%s\n' "$lead" > "$T/$tag/.claude/agents/lls-ld.md"
  verdict "the body line '$lead' starts with a character outside the whitelist" fail "$T/$tag" "lls-ld: body line 5 is outside the plain shapes"
done
fresh repro10
printf -- '---\nname: lls-r10\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n# Title\n\nYou implement things.\n  $$\n\n- Spec first: x\n- Library facts: context7\n' > "$T/repro10/.claude/agents/lls-r10.md"
verdict 'a math block opener hiding the rule bullets' fail "$T/repro10" "lls-r10: body line 5 is outside the plain shapes"
i=0
for lead in '  (paren' '  ~tilde' '  `code` x' '  1 digit' '  "quoted"' "  'single'" '- (paren' '- ~tilde' '- `code` x' '- 1 digit' '- "quoted"' "- 'single'"; do
  i=$((i + 1)); tag="okld_$i"; fresh "$tag"
  printf -- '---\nname: lls-ok\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n%s\n' "$lead" > "$T/$tag/.claude/agents/lls-ok.md"
  verdict "the body line '$lead' is on the whitelist" pass "$T/$tag" 'ok   lls-ok'
done
fresh crlast
printf -- '---\nname: lls-cl\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\r' > "$T/crlast/.claude/agents/lls-cl.md"
verdict 'a CR as the very last byte of the file' fail "$T/crlast" "lls-cl: file holds a byte outside printable ASCII at line 8"
fresh nolf
printf -- '---\nname: lls-nl\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7' > "$T/nolf/.claude/agents/lls-nl.md"
verdict 'a file with no final newline passes' pass "$T/nolf" 'ok   lls-nl'

fresh delbyte
printf -- '---\nname: lls-db\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\177b\n' > "$T/delbyte/.claude/agents/lls-db.md"
verdict 'a DEL byte (0x7f) in the body' fail "$T/delbyte" "lls-db: file holds a byte outside printable ASCII at line 9"
fresh libctxsrv
setline libctxsrv lls-two '^- Library facts:' '- Library facts: use the context server.'
verdict 'a Library facts bullet naming "the context server"' fail "$T/libctxsrv" "lls-two: Library facts bullet does not name context7"
fresh libctx8
setline libctx8 lls-two '^- Library facts:' '- Library facts: use context8 for the docs.'
verdict 'a Library facts bullet naming context8' fail "$T/libctx8" "lls-two: Library facts bullet does not name context7"

# bullet boundaries, anchors and shapes the earlier cases left unpinned
fresh libend
setline libend lls-two '^- Library facts:' '- Library facts: use the docs.\n- Other: thing\n  see context7 here'
verdict 'context7 after the next bullet is not part of the Library facts bullet' fail "$T/libend" "lls-two: Library facts bullet does not name context7"
fresh anchor
setline anchor lls-two '^- Library facts:' 'Note - Library facts: see context7'
verdict 'a paragraph line mentioning Library facts is not the bullet' fail "$T/anchor" "lls-two: no '- Library facts:' line"
fresh nocolon
edit nocolon lls-one 's/^- Spec first:/- Spec firstly/'
verdict '- Spec firstly with no colon' fail "$T/nocolon" "lls-one: no '- Spec first:' line"
for shape in '# 1 heading' '#heading' '-     indented bullet'; do
  tag="sh2_$(printf '%s' "$shape" | tr -c 'a-z' _)"; fresh "$tag"
  printf -- '---\nname: lls-s2\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\n\n%s\n' "$shape" > "$T/$tag/.claude/agents/lls-s2.md"
  verdict "the body line '$shape'" fail "$T/$tag" "lls-s2: body line 5 is outside the plain shapes"
done
for oct in 037 013; do
  tag="ctl_$oct"; fresh "$tag"
  printf -- "---\nname: lls-cc\ndescription: d\ntools: Read, mcp__context7__*\n---\n\n- Spec first: x\n- Library facts: context7\na\\${oct}b\n" > "$T/$tag/.claude/agents/lls-cc.md"
  verdict "byte 0$oct in the body" fail "$T/$tag" "lls-cc: file holds a byte outside printable ASCII at line 9"
done

# constraints stated in the header, one case each
fresh keyund
setline keyund lls-one '^model:' 'model: sonnet\n_x: a'
verdict 'a key starting with an underscore' fail "$T/keyund" "lls-one: frontmatter line 4 is outside the strict form"
fresh keydash
setline keydash lls-one '^model:' 'model: sonnet\na-b: x'
verdict 'a key holding a hyphen' fail "$T/keydash" "lls-one: frontmatter line 4 is outside the strict form"
fresh nameund
setline nameund lls-one '^name:' 'name: a_b'
verdict 'a name holding an underscore' fail "$T/nameund" "lls-one: name must match"
fresh modeldot
setline modeldot lls-one '^model:' 'model: claude-opus-4.5'
verdict 'a model value with hyphens and a dot' pass "$T/modeldot" 'ok   lls-one'
fresh lowertool
setline lowertool lls-one '^tools:' 'tools: read, mcp__context7__*'
verdict 'a lower case built in tool token' fail "$T/lowertool" "lls-one: tools value is outside the strict list form"
fresh blankfirst
{ printf '\n'; cat "$T/blankfirst/.claude/agents/lls-one.md"; } > "$T/x" && mv "$T/x" "$T/blankfirst/.claude/agents/lls-one.md"
verdict 'a blank line before the opening ---' fail "$T/blankfirst" "lls-one: no name:"
fresh trailsp
setline trailsp lls-one '^description:' 'description: d with trailing spaces   '
verdict 'a frontmatter value with trailing spaces' pass "$T/trailsp" 'ok   lls-one'
fresh keyoff
setline keyoff lls-one '^model:' 'model: sonnet\noff: x'
verdict 'the YAML keyword off as a key' fail "$T/keyoff" "key off must not be a YAML keyword"

# the opening delimiter must be the first line and be --- with optional trailing spaces; values are trimmed before they are checked
fresh opennotdash
{ printf '%s\n' '---x'; sed '1d' "$T/opennotdash/.claude/agents/lls-one.md"; } > "$T/x" && mv "$T/x" "$T/opennotdash/.claude/agents/lls-one.md"
verdict 'a first line of ---x is not an opening delimiter' fail "$T/opennotdash" "lls-one: no name:"
fresh nodelim
{ printf '%s\n' 'junk'; sed '1d' "$T/nodelim/.claude/agents/lls-one.md"; } > "$T/x" && mv "$T/x" "$T/nodelim/.claude/agents/lls-one.md"
verdict 'a junk first line and a later --- is not frontmatter' fail "$T/nodelim" "lls-one: no name:"
fresh trailcolon
setline trailcolon lls-one '^description:' 'description: ends here:   '
verdict 'a colon followed by trailing spaces still ends the value with a colon' fail "$T/trailcolon" "lls-one: description value must not end with ':'"
fresh trailname
setline trailname lls-one '^name:' 'name: lls-one   '
verdict 'a name with trailing spaces is trimmed' pass "$T/trailname" 'ok   lls-one'

# locale: the byte scan must not depend on the runner's locale; run the check under a UTF-8 locale
utf8=''
for l in $(locale -a 2>/dev/null); do
  case $l in C.UTF-8 | C.utf8 | en_US.UTF-8 | en_US.utf8) utf8=$l; break ;; esac
done
if [ -z "$utf8" ]; then echo "FAIL  no UTF-8 locale is listed by locale -a, so the locale control cannot run"; fails=$((fails + 1))
else
  out=$(LC_ALL=$utf8 LANG=$utf8 bash "$check" "$T/bodyff2" 2>&1); status=$?
  if [ "$status" -ne 0 ] && printf '%s' "$out" | grep -qF "lls-b2: file holds a byte outside printable ASCII at line 9"; then echo "ok    fail  a lone 0xff byte is refused under the $utf8 locale"
  else echo "FAIL  a lone 0xff byte under the $utf8 locale was not refused"; printf '%s\n' "$out" | sed 's/^/      /' | head -5; fails=$((fails + 1)); fi
fi

# exemption: the test runner needs none of the rules and its body is not checked; a stale exemption fails
fresh exbytes
printf -- '---\nname: lls-test-runner\ndescription: d\ntools: Bash\n---\n\nNothing\302\240here.\n' > "$T/exbytes/.claude/agents/lls-test-runner.md"
verdict 'an exempt agent holding a byte outside printable ASCII is not exempt' fail "$T/exbytes" "FAIL lls-test-runner: file holds a byte outside printable ASCII at line 7"
fresh exshape
printf -- '---\nname: lls-test-runner\ndescription: d\ntools: Bash\n---\n\n1. numbered item\n' > "$T/exshape/.claude/agents/lls-test-runner.md"
out=$(bash "$check" "$T/exshape" 2>&1); status=$?
if [ "$status" -eq 0 ] && ! printf '%s' "$out" | grep -qF 'lls-test-runner'; then echo "ok    pass  an exempt agent whose body breaks a shape rule stays exempt"
else echo "FAIL  an exempt agent whose body breaks a shape rule must stay exempt and print nothing"; printf '%s\n' "$out" | sed 's/^/      /' | head -5; fails=$((fails + 1)); fi
fresh exempt
printf -- '---\nname: lls-test-runner\ndescription: d\ntools: Bash\n---\n\nNothing here.\n' > "$T/exempt/.claude/agents/lls-test-runner.md"
verdict 'an exempt agent with no rules' pass "$T/exempt" 'ok   lls-one'
fresh exname
printf -- '---\nname: something-else\ndescription: d\ntools: Bash\n---\n\nNothing here.\n' > "$T/exname/.claude/agents/lls-test-runner.md"
verdict 'lls-test-runner.md whose name: differs is not exempt' fail "$T/exname" "FAIL lls-test-runner: no '- Spec first:' line"
fresh exnest
mkdir -p "$T/exnest/.claude/agents/team"
printf -- '---\nname: lls-test-runner\ndescription: d\ntools: Bash\n---\n\nNothing here.\n' > "$T/exnest/.claude/agents/team/lls-test-runner.md"
verdict 'a nested file named like the exempt agent is not exempt' fail "$T/exnest" "FAIL team/lls-test-runner:"
fresh stale
rm "$T/stale/.claude/agents/lls-test-runner.md"
verdict 'an EXEMPT name with no file' fail "$T/stale" "lls-test-runner: exempt in agent-rules.sh but"

# zero agents checked: only the exempt file is left, or the tree is an empty folder with no .claude
fresh empty
rm "$T/empty/.claude/agents/lls-one.md" "$T/empty/.claude/agents/lls-two.md"
verdict 'an agents folder holding only the exempt agent' fail "$T/empty" "no agent files checked"
mkdir -p "$T/none"
verdict 'an empty tree with no .claude folder' fail "$T/none" "no agent files checked"

# default deny: a new agent file with no rules fails
fresh newagent
printf -- '---\nname: lls-new\ndescription: New.\ntools: Read\n---\n\nDoes things.\n' > "$T/newagent/.claude/agents/lls-new.md"
verdict 'a new agent with no rules' fail "$T/newagent" "FAIL lls-new: no '- Spec first:' line"

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit $((fails > 0 ? 1 : 0))
