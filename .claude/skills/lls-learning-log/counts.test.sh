#!/bin/bash
# Test for counts.sh: fixture shards in a temp dir, exact counts.
# Usage: bash .claude/skills/lls-learning-log/counts.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd) || exit 1
# A failed mktemp must stop the test before anything can be removed.
d=$(mktemp -d "${TMPDIR:-/tmp}/counts-test.XXXXXX") || { echo "counts.test: no temp dir" >&2; exit 1; }
tmp=$(cd "$d" && pwd -P) || exit 1
case "$tmp" in */counts-test.??????) ;; *) echo "counts.test: odd temp dir '$tmp'" >&2; exit 1 ;; esac
# Remove only what this test made: the temp dir itself, or a path under it.
safe_rm() {
  case "$1" in */../*|*/..) echo "counts.test: refusing to remove '$1' (has ..)" >&2; return 1 ;; esac
  case "$1" in "$tmp"|"$tmp"/?*) rm -rf -- "$1" ;; *) echo "counts.test: refusing to remove '$1'" >&2; return 1 ;; esac
}
trap 'safe_rm "$tmp"' EXIT
fails=0
check() {  # <name> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "ok   $1"; else
    echo "FAIL $1"; echo "  expected: $2"; echo "  actual:   $3"; fails=$((fails + 1)); fi
}

mkdir -p "$tmp/keepme"
safe_rm "$tmp/keepme/../keepme" 2>/dev/null; rc=$?
check "safe_rm refuses a path with ..: exit 1" "1" "$rc"
check "safe_rm refuses a path with ..: folder kept" "yes" "$([ -d "$tmp/keepme" ] && echo yes || echo no)"
safe_rm "$tmp/keepme/.." 2>/dev/null; rc=$?
check "safe_rm refuses a trailing ..: exit 1" "1" "$rc"

# mawk (the CI runner's awk) panics on a regex interval such as {0,3}; counts.sh must use none
check "counts.sh program has no regex interval" "" "$(grep -vE '^ *#' "$here/counts.sh" | grep -E '\{[0-9]+(,[0-9]*)?\}')"

log="$tmp/log"
mkdir -p "$log/mistakes" "$log/practices"
echo "# Learning log" > "$log/README.md"
printf '## not an entry, the README sits above the folders\n' >> "$log/README.md"
cat > "$log/mistakes/2026-01-01-aaaaaaaa.md" <<'MD'
# Mistakes, one

## First break

1. What happened: a thing.
5. Cluster class: an absence concluded from a search
   that could not see the case.

## Second break

1. What happened: another thing.
5. Cluster class: a control that could not fail.
MD
cat > "$log/mistakes/2026-01-02-bbbbbbbb.md" <<'MD'
# Mistakes, two

## Third break

1. What happened: a third thing.
5. Cluster class: an absence concluded from a search that could not see the case.

## Fourth break

5. Cluster class: a control that could not fail.

6. Not part of the class.
MD
cat > "$log/practices/2026-01-01-aaaaaaaa.md" <<'MD'
# Practices, one

## First practice

1. Type: x
5. Evidence: a "## " inside prose does not count.

## Second practice

1. Type: y
5. Cluster class: not counted, practices have none.
MD
echo "stray" > "$log/mistakes/notes.txt"

want='cluster 2 a control that could not fail
cluster 2 an absence concluded from a search that could not see the case
mistakes 4
practices 2
shards 3'
# stdout only; stderr is checked separately
check "exact counts on fixture" "$want" "$(bash "$here/counts.sh" "$log" 2>/dev/null)"
check "a clean fixture warns nothing" "" "$(bash "$here/counts.sh" "$log" 2>&1 >/dev/null)"

# an empty log reports zeros and no clusters
mkdir -p "$tmp/empty/mistakes" "$tmp/empty/practices"
check "empty log" "mistakes 0
practices 0
shards 0" "$(bash "$here/counts.sh" "$tmp/empty" 2>/dev/null)"

# default dir is docs/learning-log relative to the working directory
mkdir -p "$tmp/cwd/docs"
cp -R "$log" "$tmp/cwd/docs/learning-log"
check "default dir" "$want" "$(cd "$tmp/cwd" && bash "$here/counts.sh" 2>/dev/null)"

# a missing dir is an error
bash "$here/counts.sh" "$tmp/nope" >/dev/null 2>&1; rc=$?
check "missing dir exits non zero" "1" "$rc"

# fenced code blocks: headings and field 5 inside them are not entries
f="$tmp/fence"; mkdir -p "$f/mistakes" "$f/practices"
cat > "$f/mistakes/2026-02-01-cccccccc.md" <<'MD'
# Mistakes

## Real break

5. Cluster class: real class.

```markdown
## Fenced heading, not an entry
5. Cluster class: fenced class
```

~~~text
## Tilde fenced heading
5. Cluster class: tilde fenced class
~~~

## Another real break

5. Cluster class: real class.
MD
cat > "$f/practices/2026-02-01-cccccccc.md" <<'MD'
# Practices

## Real practice

```text
## Fenced practice heading
```
MD
check "fenced blocks are skipped" "cluster 2 real class
mistakes 2
practices 1
shards 2" "$(bash "$here/counts.sh" "$f" 2>&1)"

# cluster text: trim, strip CR, one trailing period, case insensitive, first spelling printed
n="$tmp/norm"; mkdir -p "$n/mistakes" "$n/practices"
printf '# M\n\n## One\n\n5. Cluster class:   A Dead Control.  \r\n\n## Two\n\n5. Cluster class: a dead control\r\n\n## Three\n\n5. Cluster class: a dead control..\n' > "$n/mistakes/2026-03-01-dddddddd.md"
check "cluster text is normalised" "cluster 2 A Dead Control
cluster 1 a dead control." "$(bash "$here/counts.sh" "$n" 2>&1 | grep '^cluster' | sort -k2,2nr -s)"
printf '# M\n\n## One\n\n5. Cluster class: Same class.\n\n## Two\n\n5. Cluster class: SAME CLASS\n' > "$n/mistakes/2026-03-01-dddddddd.md"
check "first spelling seen wins" "cluster 2 Same class" "$(bash "$here/counts.sh" "$n" 2>&1 | grep '^cluster')"

# field 5 stops at a blank line and at the next numbered field
s="$tmp/stop"; mkdir -p "$s/mistakes" "$s/practices"
cat > "$s/mistakes/2026-04-01-eeeeeeee.md" <<'MD'
# M

## Stops at blank

5. Cluster class: first line
   second line

Prose after the blank line is not the class.

## Stops at the next field

5. Cluster class: only this
6. Another field, not the class.
MD
check "field 5 stops at blank line and next field" "cluster 1 first line second line
cluster 1 only this" "$(bash "$here/counts.sh" "$s" 2>&1 | grep '^cluster')"

# an entry with no field 5 warns on stderr, naming the file
w="$tmp/warn"; mkdir -p "$w/mistakes" "$w/practices"
cat > "$w/mistakes/2026-05-01-ffffffff.md" <<'MD'
# M

## Has a class

5. Cluster class: fine.

## Missing its class

1. What happened: nothing recorded.
MD
err=$(bash "$here/counts.sh" "$w" 2>&1 >/dev/null); rc=$?
case "$err" in *2026-05-01-ffffffff.md*"Missing its class"*"no field 5"*) r=warned ;; *) r="no warning: $err" ;; esac
check "missing field 5 warns on stderr with the file" "warned" "$r"
check "missing field 5 still exits 0" "0" "$rc"
check "missing field 5 still counts the entry" "mistakes 2" "$(bash "$here/counts.sh" "$w" 2>/dev/null | grep '^mistakes')"

[ "$fails" -eq 0 ] && echo "counts.test: all passed" || { echo "counts.test: $fails failed"; exit 1; }
