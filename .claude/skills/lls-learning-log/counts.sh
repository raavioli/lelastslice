#!/bin/bash
# Derive the learning log counts from the shards; nothing is typed by hand.
# Usage: bash .claude/skills/lls-learning-log/counts.sh [log dir]
#        (default: docs/learning-log, relative to the working directory)
# Prints plain lines, sorted: mistakes N, practices N, shards N, and
# "cluster N <text>" for each cluster class (the text of field 5 of a
# mistake entry). One entry is one "## " heading. Fenced code blocks
# (``` and ~~~) are skipped. Field 5 runs to a blank line or the next
# numbered field; its text is trimmed, stripped of CR and of one trailing
# period, and compared case insensitively, printing the first spelling
# seen. A mistake entry with no field 5 is named on stderr.
# Test: bash .claude/skills/lls-learning-log/counts.test.sh
set -uo pipefail

dir="${1:-docs/learning-log}"
[ -d "$dir/mistakes" ] && [ -d "$dir/practices" ] || {
  echo "counts: $dir has no mistakes/ and practices/ folders" >&2
  exit 1
}

# <mode m|p> <files...> -> "H <entries>" then "C <n> <text>" per class
scan() {
  local mode="$1"; shift
  [ "$#" -gt 0 ] || { echo "H 0"; return; }
  awk -v mode="$mode" '
    function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
    function flush(   t, k) {
      if (open) {
        t = trim(cls); sub(/\.$/, "", t); t = trim(t)
        if (t != "") {
          k = tolower(t)
          if (!(k in n)) { first[k] = t; order[++no] = k }
          n[k]++
        }
      }
      open = 0; cls = ""
    }
    function endentry() {
      flush()
      if (mode == "m" && inentry && !has5)
        printf "counts: %s: entry \"%s\" has no field 5 (Cluster class)\n", file, title > "/dev/stderr"
      inentry = 0
    }
    FNR == 1 { if (NR > 1) endentry(); file = FILENAME; fence = "" }
    { sub(/\r$/, "") }
    fence != "" { if (substr(trim($0), 1, 3) == fence) fence = ""; next }
    /^( |  |   )?(```|~~~)/ { flush(); fence = substr(trim($0), 1, 3); next }
    /^## / { endentry(); heads++; inentry = 1; has5 = 0; title = substr($0, 4); next }
    mode == "m" && /^5\. Cluster class:/ {
      flush(); has5 = 1; sub(/^5\. Cluster class:/, ""); cls = $0; open = 1; next
    }
    open && (/^[ \t]*$/ || /^[0-9]+\. /) { flush(); next }
    open { cls = cls " " trim($0) }
    END {
      endentry()
      print "H " heads + 0
      for (i = 1; i <= no; i++) print "C " n[order[i]] " " first[order[i]]
    }
  ' "$@"
}

mfiles=(); pfiles=()
for f in "$dir"/mistakes/*.md; do [ -f "$f" ] && mfiles+=("$f"); done
for f in "$dir"/practices/*.md; do [ -f "$f" ] && pfiles+=("$f"); done

m=$(scan m "${mfiles[@]+"${mfiles[@]}"}") || exit 1
p=$(scan p "${pfiles[@]+"${pfiles[@]}"}") || exit 1
{
  echo "mistakes $(printf '%s\n' "$m" | sed -n 's/^H //p')"
  echo "practices $(printf '%s\n' "$p" | sed -n 's/^H //p')"
  echo "shards $(( ${#mfiles[@]} + ${#pfiles[@]} ))"
  printf '%s\n' "$m" | sed -n 's/^C /cluster /p'
} | LC_ALL=C sort
