#!/bin/bash
# guard-tests: fail when a guard script ships without its own test (LLS-34). A guard is every
# file in .githooks/ and .claude/hooks/ that is not a *.test.sh. Each needs a *.test.sh in the
# same folder that names the guard's file name and holds both kinds of case. Convention: a case
# is a line that starts, after any indent, with "expect refused " or "expect allowed " (the helper
# every guard test here defines, as in .githooks/hooks.test.sh), so a mention in a comment
# does not count. A guard whose test shows only passes, or only refusals, was never shown able
# to do the other. Names each failing guard on stderr and exits 1; exits 0 when all are covered.
# Usage: bash .github/scripts/guard-tests.sh [repo root]   Test: bash .github/scripts/guard-tests.test.sh
root=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
fails=0
total=0
for dir in .githooks .claude/hooks; do
  if [ ! -d "$root/$dir" ]; then echo "guard-tests: $dir does not exist" >&2; fails=$((fails + 1)); continue; fi
  for guard in "$root/$dir"/*; do
    [ -f "$guard" ] || continue
    name=${guard##*/}
    case $name in *.test.sh) continue ;; esac
    total=$((total + 1))
    named=no; refused=no; allowed=no
    for t in "$root/$dir"/*.test.sh; do
      [ -f "$t" ] || continue
      grep -qF -- "$name" "$t" || continue
      named=yes
      grep -qE '^[[:space:]]*expect refused ' "$t" && refused=yes
      grep -qE '^[[:space:]]*expect allowed ' "$t" && allowed=yes
    done
    if [ "$named" = no ]; then echo "guard-tests: $dir/$name has no *.test.sh that names it" >&2; fails=$((fails + 1))
    elif [ "$refused" = no ]; then echo "guard-tests: $dir/$name has no test with an 'expect refused' case" >&2; fails=$((fails + 1))
    elif [ "$allowed" = no ]; then echo "guard-tests: $dir/$name has no test with an 'expect allowed' case" >&2; fails=$((fails + 1))
    fi
  done
done
if [ "$total" -eq 0 ]; then echo "guard-tests: no guard scripts found" >&2; fails=$((fails + 1)); fi
[ "$fails" -eq 0 ] && echo "guard-tests: all $total guards ship a test with a refused and an allowed case"
exit $((fails > 0))
