#!/bin/bash
# guard-tests: fail when a guard script ships without its own test (LLS-34), or with a test that
# cannot fail (mutation check). A guard is every file at any depth under .githooks/ and
# .claude/hooks/ (hooks sit in folders by event, as in pre-tool-use/bash/) that is not a *.test.sh,
# and every file under .github/scripts/ except the allowlist. That folder also holds helpers that
# are not guards. A guard declares its own test in its header with a line of the form "Test: bash"
# followed by the path of a .test.sh from the repo root. A file there with no such line fails,
# unless .github/scripts/guard-allowlist.txt names it and gives a reason: one path per line,
# relative to that folder, then the reason. A blank line or a line whose first character is #
# is not an entry. A path with no reason fails, and so does a path that is not a file.
# An entry whose file declares a test is stale and fails the check. The
# allowlist file itself is the list, not a guard.
# The declared file must exist and name the guard's file name. Tests are never pooled: another file that names
# the guard does not stand in for the declared one.
# Fixtures. A folder named fixtures below a guard folder holds data, not guards: its files are
# skipped, and a file in it that is executable or starts with "#!" fails the check.
# Case lines. In .githooks and .claude/hooks a case is a line that starts, after any indent, with
# "expect refused " or "expect allowed " (the helper every guard test here defines), so a mention
# in a comment does not count; the test needs both kinds, so a guard shown only to pass, or only
# to refuse, never fails the check. .github/scripts tests use pass and fail verdicts of their own
# and are held by the unknown shape and mutation rules alone.
# Unknown shape. Every test also holds a case showing that input the guard cannot parse is
# refused. The marker is one text: a case label that begins "unknown shape:" (colon, space). In
# .githooks and .claude/hooks the case is a line starting "expect refused " and then that label
# in quotes; in .github/scripts a line that is not a comment, holds "unknown shape:" and holds
# "fail" or "refused". The mutation run must also show the case can fail: its output holds a line
# that starts with FAIL and contains "unknown shape:".
# Mutation. For each guard, a copy of the repo (git ls-files, tracked and new files, never ignored
# ones; without a .git folder, the three guard folders) gets the guard replaced by a stub that
# allows everything (exit 0; process.exit(0) for .mjs, .js and .cjs), and the guard's test is run
# there. Each declared test first runs once in a clean copy with the real guard and must pass, so
# its failure under the stub is the stub's doing; a test that serves several guards runs clean
# once. A test that still passes under the stub never depended on the guard, and is reported; so
# is one whose unknown shape case does not fail under the stub. A header line made of "Mutation",
# a colon, "skip" and a reason exempts a guard whose test cannot call a stub (an installer); the
# skip is named in the output, and a skip without a reason fails. The summary gives the wall time.
# GUARD_TESTS_MUTATION=0 turns the mutation check off;
# the child test runs set it, so a test that runs this script does not recurse.
# Names each failing guard on stderr and exits 1; exits 0 when all are covered.
# Usage: bash .github/scripts/guard-tests.sh [repo root]   Test: bash .github/scripts/guard-tests.test.sh
root=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
fails=0
total=0
skipped=0
mutated=0
covered=()   # guard<TAB>test pairs that passed the structural rules
# rule: a .github/scripts file with no test fails unless the allowlist names it with a reason
allow_file="$root/.github/scripts/guard-allowlist.txt"
allow_pairs=""
if [ -f "$allow_file" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    trim=$(printf '%s' "$line" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')
    [ -z "$trim" ] && continue
    case "$trim" in '#'*) continue ;; esac
    name=${trim%%[[:space:]]*}
    reason=$(printf '%s' "${trim#"$name"}" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')
    if [ -z "$reason" ]; then
      echo "guard-tests: $allow_file: '$name' needs a reason" >&2 # // rule: allowlist-entry-needs-a-reason
      fails=$((fails + 1))
      continue
    fi
    if [ ! -f "$root/.github/scripts/$name" ]; then
      echo "guard-tests: $allow_file: $name is not a file under .github/scripts" >&2
      fails=$((fails + 1))
      continue
    fi
    if grep -qE 'Test: bash [^[:space:]]+' "$root/.github/scripts/$name"; then # // rule: stale-allowlist-entry
      echo "guard-tests: $allow_file: $name declares a test, so this allowlist entry is stale" >&2
      fails=$((fails + 1))
      continue
    fi
    allow_pairs="${allow_pairs}${name}"$'\t'"${reason}"$'\n'
  done < "$allow_file"
fi
reason_for() { # <path relative to .github/scripts>
  printf '%s' "$allow_pairs" | awk -F '\t' -v n="$1" '$1 == n { print substr($0, length($1) + 2); exit }'
}
work=$(mktemp -d "${TMPDIR:-/tmp}/guard-mutation.XXXX"); trap 'rm -rf "$work"' EXIT
# guard_files <dir>: the files of one guard folder, tracked and new but never ignored, no dotfiles
guard_files() {  # rule: dotfiles and ignored files are not guards
  local f
  if [ -e "$root/.git" ]; then git -C "$root" ls-files -co --exclude-standard -- "$1" | sed "s|^|$root/|"
  else find "$root/$1" -type f; fi | while IFS= read -r f; do
    [ -f "$f" ] && case ${f##*/} in
      .*) ;;
      *) printf '%s\n' "$f" ;;
    esac
  done | sort
}
for dir in .githooks .claude/hooks .github/scripts; do
  if [ ! -d "$root/$dir" ]; then echo "guard-tests: $dir does not exist" >&2; fails=$((fails + 1)); continue; fi
  while IFS= read -r guard; do   # rule: guard folders are read at any depth
    name=${guard##*/}
    rel=${guard#"$root"/}
    case $rel in
      */fixtures/*)   # rule: fixtures are data
        if [ -x "$guard" ] || [ "$(head -c 2 "$guard")" = '#!' ]; then echo "guard-tests: $rel: a file under fixtures is data, so it must not be executable or start with #!" >&2; fails=$((fails + 1)); fi
        continue ;;
    esac
    case $name in *.test.sh) continue ;; esac
    decl=$(grep -oE 'Test: bash [^[:space:]]+' "$guard" | head -n 1 | sed 's/^Test: bash //')
    if [ -z "$decl" ] && [ "$dir" = .github/scripts ]; then
      base=${rel#.github/scripts/}
      if [ "$base" = guard-allowlist.txt ]; then continue; fi
      why=$(reason_for "$base")
      if [ -n "$why" ]; then echo "guard-tests: allowlisted $rel: $why"; continue; fi
      echo "guard-tests: $rel declares no test and is not on .github/scripts/guard-allowlist.txt (add a header line 'Test: bash <path>.test.sh', or a line there naming it with a reason)" >&2 # // rule: scripts-file-needs-a-test
      fails=$((fails + 1))
      continue
    fi
    total=$((total + 1))
    if [ -z "$decl" ]; then echo "guard-tests: $rel declares no test (add a header line 'Test: bash <path>.test.sh')" >&2; fails=$((fails + 1)); continue; fi
    t="$root/$decl"
    case $decl in *.test.sh) ;; *) echo "guard-tests: $rel: declared test $decl is not a .test.sh file" >&2; fails=$((fails + 1)); continue ;; esac
    if [ ! -f "$t" ]; then echo "guard-tests: $rel: declared test $decl does not exist" >&2; fails=$((fails + 1)); continue; fi
    if ! grep -qF -- "$name" "$t"; then echo "guard-tests: $rel: ${decl##*/} does not name it" >&2; fails=$((fails + 1)); continue; fi
    case $dir in
      .github/scripts)
        # rule: unknown shape marker, a .github/scripts test holds a non comment fail or refused line labelled unknown shape:
        if ! grep -F 'unknown shape: ' "$t" | grep -vE '^[[:space:]]*(#|//)' | grep -qE 'fail|refused'; then echo "guard-tests: $rel has no test with an unknown shape case (a non comment line naming 'unknown shape:' and 'fail' or 'refused')" >&2; fails=$((fails + 1)); continue; fi ;;
      *)
        if ! grep -qE '^[[:space:]]*expect refused ' "$t"; then echo "guard-tests: $rel has no test with an 'expect refused' case" >&2; fails=$((fails + 1)); continue; fi
        if ! grep -qE '^[[:space:]]*expect allowed ' "$t"; then echo "guard-tests: $rel has no test with an 'expect allowed' case" >&2; fails=$((fails + 1)); continue; fi
        # rule: unknown shape marker, a hook test holds an expect refused case labelled unknown shape:
        if ! grep -qE "^[[:space:]]*expect refused ['\"]unknown shape: " "$t"; then echo "guard-tests: $rel has no test with an 'expect refused unknown shape:' case (input the guard cannot parse must be refused)" >&2; fails=$((fails + 1)); continue; fi ;;
    esac
    covered+=("$rel	$decl")
  done < <(guard_files "$dir")
done
if [ "$total" -eq 0 ]; then echo "guard-tests: no guard scripts found" >&2; fails=$((fails + 1)); fi

# rule: mutation, the guard swapped for a stub that allows everything must make its test fail
if [ "${GUARD_TESTS_MUTATION:-1}" != 0 ] && [ "${#covered[@]}" -gt 0 ]; then
  started=$SECONDS
  list="$work/files"
  if [ -e "$root/.git" ]; then
    git -C "$root" ls-files -co --exclude-standard -z | while IFS= read -r -d '' f; do [ -e "$root/$f" ] && printf '%s\0' "$f"; done > "$list"
  else
    (cd "$root" && find .githooks .claude/hooks .github/scripts -type f -print0) > "$list"
  fi
  for pair in "${covered[@]}"; do
    rel=${pair%%$'\t'*}; decl=${pair#*$'\t'}
    skipline=$(grep -E '^[[:space:]]*(#|//)[[:space:]]*Mutation: skip' "$root/$rel" | head -n 1)   # a header comment line
    reason=$(printf '%s' "$skipline" | sed 's/.*Mutation: skip//; s/^[^[:alnum:]]*//')
    if [ -n "$skipline" ] && [ -z "$reason" ]; then echo "guard-tests: $rel: Mutation: skip needs a reason" >&2; fails=$((fails + 1)); continue; fi   # rule: skip needs a reason
    if [ -n "$reason" ]; then skipped=$((skipped + 1)); echo "guard-tests: mutation skipped for $rel: $reason"; continue; fi
    copy="$work/copy"; rm -rf "$copy"; mkdir -p "$copy"
    tar -C "$root" --null -T "$list" -cf - | tar -C "$copy" -xf -
    # rule: clean copy first, the test must pass there once, or its failure under the stub proves nothing
    seen="$work/clean.$(printf '%s' "$decl" | cksum | cut -d' ' -f1)"
    if [ ! -e "$seen" ]; then
      if (cd "$copy" && GUARD_TESTS_MUTATION=0 bash "$decl" </dev/null >/dev/null 2>&1); then echo pass > "$seen"; else echo fail > "$seen"; fi
    fi
    if [ "$(cat "$seen")" != pass ]; then
      echo "guard-tests: $rel: its test $decl fails in a clean copy of the repo, so the mutation check cannot judge it" >&2; fails=$((fails + 1)); continue
    fi
    case $rel in
      *.mjs|*.js|*.cjs) printf 'process.exit(0);\n' > "$copy/$rel" ;;
      *) printf '#!/bin/bash\nexit 0\n' > "$copy/$rel" ;;
    esac
    mutated=$((mutated + 1))
    if out=$(cd "$copy" && GUARD_TESTS_MUTATION=0 bash "$decl" </dev/null 2>&1); then
      echo "guard-tests: $rel: its test $decl still passes when the guard is replaced by a stub that allows everything, so it never depends on the guard" >&2; fails=$((fails + 1))
    # rule: unknown shape fails under the stub, the case must be able to fail
    elif ! printf '%s\n' "$out" | grep -qE '^FAIL.*unknown shape: '; then
      echo "guard-tests: $rel: its unknown shape case still passes when the guard is replaced by a stub (no FAIL line naming 'unknown shape:' in $decl)" >&2; fails=$((fails + 1))
    fi
  done
  mutation_time=" in $((SECONDS - started)) seconds"
fi
[ "$fails" -eq 0 ] && echo "guard-tests: all $total guards ship a test with the required cases ($mutated mutated, $skipped skipped${mutation_time:-})"
exit $((fails > 0))
