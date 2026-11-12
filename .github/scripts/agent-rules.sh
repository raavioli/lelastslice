#!/bin/bash
# agent-rules: fail when a builder or reviewer agent definition lacks the two rules every one
# carries (LLS-44): Spec first, and Library facts through context7.
#
# Files checked. Claude Code loads agents from .claude/agents at any depth, includes hidden files
# and folders and follows symlinks (installed source, 2.1.292: rg --files --hidden --follow). So
# every *.md under that folder is checked, found with find -L, and named by its path below the
# folder without ".md". A Markdown file that is not an agent has no place there: without a name:
# Claude Code would not load it, and this check fails it.
#
# Bytes. The script sets LC_ALL=C, so no locale changes a verdict. Before anything else each file
# is scanned as raw bytes: only LF, CR immediately before LF, printable ASCII (0x20 to 0x7E) and
# one leading UTF-8 BOM are allowed. A NUL, a lone CR, a tab or any other byte fails the file,
# naming the line, and nothing else is checked for it (an exempt name gets no pass here). The BOM
# and the CRs before LF are then dropped.
#
# The frontmatter. It is read as a strict subset of YAML, by line and by value, and anything
# outside the subset fails. The file must open with a "---" line and close with another. Every
# line between them must not hold "---" and must be exactly "key: value": a key of letters,
# digits and underscores starting with a letter, a colon, one or more spaces, then a value that is
# not empty. No key may appear twice, compared without regard to case, be true, false, null, yes,
# no, on, off, y or n in any case, or be longer than 64 characters. The value of every key must be
# a plain string that YAML 1.1 and 1.2 can neither type, cut nor reject: it starts with a letter,
# does not end with ":" and holds neither ": " nor " #", and is not true, false, null, yes, no,
# on, off, y or n in any case. The one exception is the exact tools or disallowedTools value "*".
# Beyond that:
#  - name is required and matches [a-z][a-z0-9-]* with at most 256 characters;
#  - description is required;
#  - model, when present, matches [a-z][a-z0-9.-]*;
#  - tools and disallowedTools, when present, are exactly "*" in double quotes (a bare * is an
#    invalid YAML alias) or tokens separated by a comma and one space, each a built in tool name
#    (a capital then letters and digits) or mcp__server, mcp__server__tool or mcp__server__*.
#    Parentheses, braces, brackets, quotes and a trailing comma fail. Permission patterns such as
#    Bash(git diff *) belong in settings, not here.
# Other keys get only the line and value checks above.
#
# The rules. A tools: line may be absent (all tools inherited) or hold the token mcp__context7__*,
# mcp__context7 or "*", or both mcp__context7__resolve-library-id and mcp__context7__query-docs.
# A disallowedTools: line fails when any token is "*", mcp__context7 or starts mcp__context7__
# (disallowedTools wins over tools).
#
# The body. Everything after the closing "---" is checked line by line, line 1 being the first
# line after it. A body is a whitelist of plain shapes, because imitating CommonMark in bash for
# fences, comments, HTML blocks, link definitions and rule lines misjudges edge cases, and a
# bullet wrongly hidden or kept would be a silent pass. Every line must be one of: empty; a
# heading (one to six #, one space, a letter); a bullet (- and exactly one space, then one of
# the characters below); a continuation (exactly two spaces, then one of the characters below);
# or a paragraph line starting with a letter. The characters are a letter, a digit, (, ~, a
# backtick, a double quote or a single quote; anything else, such as $ or :, could open a math or
# directive block that swallows the rule bullets. No line may hold <, >, [ or ], or a run of
# three or more backticks or tildes. The body must hold a line starting "- Spec
# first:" and a "- Library facts:" bullet that names context7; the bullet is that line plus the
# lines right after it that start with two or more spaces.
#
# The exemption. A new agent file fails until it carries the rules or is named in EXEMPT. An
# exemption needs the path below the folder to equal the name, the frontmatter name: to equal it,
# a description, and no frontmatter error; its body is not checked. An EXEMPT name with no
# .claude/agents/<name>.md fails, and so does a run that checked no non exempt agent.
#
# The output. One line per checked agent, "ok   <name>" or "FAIL <name>: <reasons>"; an exempt
# agent prints nothing. Exit 1 on any failure. Most rules are one line ending "# rule: <name>".
# Usage: bash .github/scripts/agent-rules.sh [repo root]
# Test:  bash .github/scripts/agent-rules.test.sh
root=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
dir="$root/.claude/agents"
# Agents that neither build nor review, one reason each.
EXEMPT=(
  lls-test-runner # reason: it runs test commands and neither builds nor reviews
)
export LC_ALL=C                                                                                         # rule: locale-c
bom=$(printf '\357\273\277')
badchre='([][<>])'
runre='(```|~~~)'
lead="[A-Za-z0-9(~\`\"']"
shapere="^(\$|#{1,6} [A-Za-z]|- $lead|  $lead|[A-Za-z])"
keyre='^([A-Za-z][A-Za-z0-9_]*): +([^ ].*)$'
namere='^[a-z][a-z0-9-]*$'
modelre='^[a-z][a-z0-9.-]*$'
tokre='([A-Z][A-Za-z0-9]*|mcp__[A-Za-z0-9_-]+(__([A-Za-z0-9_-]+|\*))?)'
listre="^$tokre(, $tokre)*\$"
fails=0
total=0
cr=$(printf '\r')
soh=$(printf '\001')
sentinel=X                                                                                             # rule: eof-sentinel
# file_stream <file>: the file without a leading UTF-8 BOM
file_stream() { if [ "$(head -c 3 "$1")" = "$bom" ]; then tail -c +4 "$1"; else cat "$1"; fi; }        # rule: strip-bom
# badline <file>: the first line holding a byte outside LF, CR before LF and printable ASCII. A
# sentinel byte is appended so a CR that ends the file with no LF is not taken for a CR before LF.
badline() {
  { file_stream "$1"; printf '%s' "$sentinel"; } | tr '\000-\011\013\014\016-\037\177-\377' '\001' | sed "s/$cr\$//" | tr '\r' '\001' \
    | grep -n "$soh" | head -n 1 | cut -d: -f1
}
# has <token> <value>: succeeds when the comma and space separated value holds the whole token
has() { printf '%s\n' "$2" | tr ', ' '\n\n' | grep -qxF -- "$1"; }
# grants <tools value>: succeeds when the value reaches context7
grants() {
  has 'mcp__context7__*' "$1" && return 0                                                              # rule: grant-wildcard
  has 'mcp__context7__resolve-library-id' "$1" && has 'mcp__context7__query-docs' "$1" && return 0     # rule: grant-both
  has 'mcp__context7' "$1" && return 0                                                                 # rule: grant-bare-server
  has '*' "$1" && return 0                                                                             # rule: grant-star
  return 1
}
# blocks <disallowedTools value>: succeeds when the value denies context7
blocks() { printf '%s\n' "$1" | tr ', ' '\n\n' | grep -qE '^(mcp__context7(__.*)?|\*)$'; }            # rule: denied-blocks
files=$(find -L "$dir" -type f -name '*.md' 2>/dev/null | LC_ALL=C sort)                              # rule: find-recursive
while IFS= read -r f; do
  [ -n "$f" ] || continue
  id=${f#"$dir"/}; id=${id%.md}
  bad=$(badline "$f")
  [ -z "$bad" ] || { total=$((total + 1)); fails=$((fails + 1)); echo "FAIL $id: file holds a byte outside printable ASCII at line $bad"; continue; }  # rule: file-bytes
  text=$(file_stream "$f" | sed "s/$cr\$//")                                                           # rule: strip-cr
  fmerr=(); name=''; desc=0; tools=''; tools_set=0; denied=''; denied_set=0; seen=' '; front=''; body=''
  if printf '%s\n' "$text" | head -n 1 | grep -q '^---[ 	]*$'; then
    front=$(printf '%s\n' "$text" | awk 'NR==1 {next} /^---[ \t]*$/ {exit} {print "|" $0}')
    closed=$(printf '%s\n' "$text" | awk '/^---[ \t]*$/ {n++} END {print (n >= 2)}')
    [ "$closed" = 1 ] || fmerr+=("frontmatter has no closing ---")                                      # rule: frontmatter-closed
    body=$(printf '%s\n' "$text" | awk 'n >= 2 {print; next} /^---[ \t]*$/ {n++}')
  fi
  n=0
  if [ -n "$front" ]; then
    while IFS= read -r line; do
      line=${line#|}; n=$((n + 1))
      case $line in *---*) fmerr+=("frontmatter line $n holds ---"); continue ;; esac                  # rule: no-dashes-in-front
      [[ $line =~ $keyre ]] || { fmerr+=("frontmatter line $n is outside the strict form; write every key as one \`key: value\` line"); continue; }  # rule: strict-line
      k=${BASH_REMATCH[1]}; v=${BASH_REMATCH[2]}; v=${v%"${v##*[! ]}"}
      kl=$(printf '%s' "$k" | tr 'A-Z' 'a-z')
      case $kl in true | false | null | yes | no | on | off | y | n) fmerr+=("key $k must not be a YAML keyword (true, false, null, yes, no, on, off, y, n in any case)") ;; esac  # rule: key-keyword
      [ "${#k}" -le 64 ] || fmerr+=("key $k is longer than 64 characters")                             # rule: key-length
      case "$seen" in *" $kl "*) fmerr+=("key $kl appears twice") ;; esac                              # rule: dup-key
      seen="$seen$kl "
      [ "$k" != name ] || { [[ $v =~ $namere ]] && [ "${#v}" -le 256 ]; } || fmerr+=("name must match [a-z][a-z0-9-]* and be at most 256 characters")  # rule: name-format
      [ "$k" != description ] || desc=1
      [ "$k" != model ] || [[ $v =~ $modelre ]] || fmerr+=("model value must match [a-z][a-z0-9.-]*")      # rule: model-format
      case $k in tools | disallowedTools) [ "$v" = '"*"' ] || [[ $v =~ $listre ]] || fmerr+=("$k value is outside the strict list form; write Name, Name, mcp__server__tool") ;; esac  # rule: list-form
      star=0; case $k in tools | disallowedTools) [ "$v" = '"*"' ] && star=1 ;; esac
      [ "$star" -eq 1 ] || [[ $v =~ ^[A-Za-z] ]] || fmerr+=("$k value must start with a letter")      # rule: value-start
      [ "$star" -eq 1 ] || { [[ $v != *: ]] && [[ $v != *": "* ]] && [[ $v != *" #"* ]]; } || fmerr+=("$k value must not end with ':' or hold ': ' or ' #'")  # rule: value-chars
      case $(printf '%s' "$v" | tr 'A-Z' 'a-z') in true | false | null | yes | no | on | off | y | n) fmerr+=("$k value must not be true, false, null, yes, no, on, off, y or n (any case)") ;; esac  # rule: value-keyword
      [ "$star" -eq 0 ] || v='*'
      case $k in name) name=$v ;; tools) tools=$v; tools_set=1 ;; disallowedTools) denied=$v; denied_set=1 ;; esac
    done <<EOF3
$front
EOF3
  fi
  bodyerr=(); bn=0
  if [ -n "$body" ]; then
    while IFS= read -r bl; do
      bn=$((bn + 1))
      [[ $bl =~ $badchre ]] && { bodyerr+=("body line $bn holds the character ${BASH_REMATCH[1]}; agent bodies are plain prose and bullets"); continue; }  # rule: body-chars
      [[ $bl =~ $runre ]] && { bodyerr+=("body line $bn holds a run of three or more backticks or tildes; agent bodies are plain prose and bullets"); continue; }  # rule: body-fence-run
      [[ $bl =~ $shapere ]] || bodyerr+=("body line $bn is outside the plain shapes (blank, heading, bullet, two space continuation, or a line starting with a letter)")  # rule: body-shape
    done <<EOF4
$body
EOF4
  fi
  skip=0
  for e in "${EXEMPT[@]}"; do [ "$id" = "$e" ] && [ "$name" = "$e" ] && [ "$desc" -eq 1 ] && [ "${#fmerr[@]}" -eq 0 ] && skip=1; done  # rule: exempt-match
  [ "$skip" -eq 1 ] && continue
  total=$((total + 1))
  libbullet=$(printf '%s\n' "$body" | awk '/^- Library facts:/ {on=1; print; next} on && /^  / {print; next} {on=0}')
  why=()
  for m in "${fmerr[@]}" "${bodyerr[@]}"; do why+=("$m"); done
  [ -n "$name" ] || why+=("no name: (Claude Code would not load it; keep non agent Markdown out of .claude/agents)")  # rule: name-required
  [ "$desc" -eq 1 ] || why+=("no description: (Claude Code would not load it)")                       # rule: description-required
  printf '%s\n' "$body" | grep -q '^- Spec first:' || why+=("no '- Spec first:' line")                # rule: spec-first
  [ -n "$libbullet" ] || why+=("no '- Library facts:' line")                                          # rule: library-facts
  [ -z "$libbullet" ] || printf '%s' "$libbullet" | grep -q 'context7' || why+=("Library facts bullet does not name context7")  # rule: library-names-context7
  [ "$tools_set" -eq 0 ] || grants "$tools" || why+=("tools: withholds context7 (add mcp__context7__*)")  # rule: tools-withholds
  [ "$denied_set" -eq 0 ] || ! blocks "$denied" || why+=("disallowedTools: blocks context7")          # rule: denied-uses-blocks
  if [ "${#why[@]}" -eq 0 ]; then
    echo "ok   $id"
  else
    reason=$(printf '%s; ' "${why[@]}"); reason=${reason%; }
    echo "FAIL $id: $reason"
    fails=$((fails + 1))
  fi
done <<EOF2
$files
EOF2
for e in "${EXEMPT[@]}"; do [ -f "$dir/$e.md" ] || { echo "FAIL $e: exempt in agent-rules.sh but .claude/agents/$e.md does not exist" >&2; fails=$((fails + 1)); }; done  # rule: stale-exempt
[ "$total" -gt 0 ] || { echo "FAIL agent-rules: no agent files checked in $dir" >&2; fails=$((fails + 1)); }  # rule: zero-agents
[ "$fails" -eq 0 ] && echo "agent-rules: all $total agents carry the spec first and context7 rules"
exit $((fails > 0))
