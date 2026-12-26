#!/bin/bash
# Test for .claude/bin/check-with-control.sh (LLS-156). A check is evidence
# only when it can fail: the script runs the check and a known bad control and
# refuses the result when both give the same output and exit code.
# Each rule has a negative control: a temp copy of the script with the rule
# broken must fail the test for that rule.
# Run: bash .claude/bin/check-with-control.test.sh
# shellcheck disable=SC2015,SC2016
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
script="$here/check-with-control.sh"
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

[ -f "$script" ] || { echo "FAIL  check-with-control.sh is not there yet"; exit 1; }

tmp=$(mktemp -d "${TMPDIR:-/tmp}/cwc-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
trap 'rm -rf "$tmp"' EXIT

# run SCRIPT ARGS...: sets rc and out
run() {
  local s="$1"; shift
  out=$(bash "$s" "$@" 2>&1)
  rc=$?
}

# Each case: name, then the assertions. Run against $1 (the script under test).
cases() {
  local s="$1" tag="$2"
  # 1. differing outputs, same exit code: the check's result stands.
  run "$s" -- echo real --control -- echo bad
  [ "$rc" = 0 ] && grep -q "the check's result stands" <<<"$out" \
    && pass "$tag differing outputs pass" || fail "$tag differing outputs pass (rc=$rc)"
  # 2. identical output and exit code: dead control.
  run "$s" -- echo same --control -- echo same
  [ "$rc" = 1 ] && grep -q "dead control: the control gave the same answer as the check" <<<"$out" \
    && pass "$tag identical answers are a dead control" || fail "$tag identical answers are a dead control (rc=$rc)"
  # 3. same output, different exit codes: passes.
  run "$s" -- true --control -- false
  [ "$rc" = 0 ] && pass "$tag same output, different exit codes pass" || fail "$tag same output, different exit codes pass (rc=$rc)"
  # 4. control cannot run: error 2, never a pass.
  run "$s" -- echo real --control -- no-such-command-lls156
  [ "$rc" = 2 ] && ! grep -q "result stands" <<<"$out" \
    && pass "$tag control that cannot run is exit 2" || fail "$tag control that cannot run is exit 2 (rc=$rc)"
  # 4b. a check that cannot run is also exit 2.
  run "$s" -- no-such-command-lls156 --control -- echo bad
  [ "$rc" = 2 ] && pass "$tag check that cannot run is exit 2" || fail "$tag check that cannot run is exit 2 (rc=$rc)"
  # 5. usage errors.
  run "$s" -- echo real
  [ "$rc" = 2 ] && pass "$tag missing --control is exit 2" || fail "$tag missing --control is exit 2 (rc=$rc)"
  run "$s" -- --control -- echo bad
  [ "$rc" = 2 ] && pass "$tag empty check is exit 2" || fail "$tag empty check is exit 2 (rc=$rc)"
  run "$s" -- echo real --control --
  [ "$rc" = 2 ] && pass "$tag empty control is exit 2" || fail "$tag empty control is exit 2 (rc=$rc)"
  # 6. both exit codes and outputs are printed.
  run "$s" -- sh -c 'echo A; exit 3' --control -- sh -c 'echo B; exit 4'
  grep -q "exit code: 3" <<<"$out" && grep -q "exit code: 4" <<<"$out" && grep -q "^A" <<<"$out" && grep -q "^B" <<<"$out" \
    && pass "$tag prints both outputs and exit codes" || fail "$tag prints both outputs and exit codes"
  # 7. no eval: a metacharacter argument is passed literally.
  run "$s" -- echo 'a;touch '"$tmp"'/pwned' --control -- echo x
  [ ! -e "$tmp/pwned" ] && grep -q 'a;touch' <<<"$out" \
    && pass "$tag arguments are not evaluated" || fail "$tag arguments are not evaluated"
  # 8. stderr counts as output.
  run "$s" -- sh -c 'echo e >&2' --control -- sh -c 'echo f >&2'
  [ "$rc" = 0 ] && pass "$tag stderr differences count" || fail "$tag stderr differences count (rc=$rc)"
  # 9. runs from the current directory.
  mkdir -p "$tmp/cwd"
  out=$(cd "$tmp/cwd" && bash "$s" -- pwd --control -- echo x 2>&1); rc=$?
  grep -q "$tmp/cwd" <<<"$out" && pass "$tag runs in the current directory" || fail "$tag runs in the current directory"
}

# Real examples from the learning log (class "a dead control").
real_examples() {
  local s="$1" tag="$2"
  # Lint of zero files vs a lint of a planted bad file: a fake linter that
  # reports on the files it is given, and says nothing for none.
  cat >"$tmp/lint.sh" <<'LINT'
#!/bin/bash
n=0
for f in "$@"; do n=$((n + 1)); grep -q BAD "$f" && { echo "$f: error"; exit 1; }; done
echo "Linting: $n files"
exit 0
LINT
  echo BAD >"$tmp/bad.md"
  run "$s" -- bash "$tmp/lint.sh" --control -- bash "$tmp/lint.sh" "$tmp/bad.md"
  [ "$rc" = 0 ] && pass "$tag lint with a live control stands" || fail "$tag lint with a live control stands (rc=$rc)"
  # A path with spaces that lints 0 files: the control (empty) agrees with it.
  run "$s" -- bash "$tmp/lint.sh" --control -- bash "$tmp/lint.sh"
  [ "$rc" = 1 ] && pass "$tag a lint of 0 files against an empty control is dead" || fail "$tag a lint of 0 files against an empty control is dead (rc=$rc)"
  # A pipe through head hides the failing exit code: both exit 0.
  run "$s" -- bash -c 'false | head -1' --control -- bash -c 'true | head -1'
  [ "$rc" = 1 ] && pass "$tag a pipe that hides the exit code is dead" || fail "$tag a pipe that hides the exit code is dead (rc=$rc)"
  # A width check that reads 0 for both a wide page and a squeezed one.
  run "$s" -- sh -c 'echo overflow=0' --control -- sh -c 'echo overflow=0'
  [ "$rc" = 1 ] && pass "$tag a width check blind to overflow is dead" || fail "$tag a width check blind to overflow is dead (rc=$rc)"
}

cases "$script" "script:"
real_examples "$script" "script:"

# Negative controls: break one rule in a temp copy, its test must fail.
# neg NAME SED_EXPR PATTERN: the broken copy must produce a FAIL line matching PATTERN.
neg() {
  local name="$1" expr="$2" pattern="$3" broken="$tmp/broken-$1.sh" res
  sed "$expr" "$script" >"$broken"
  if cmp -s "$script" "$broken"; then fail "negative control $name did not change the script"; return; fi
  res=$( { cases "$broken" "neg:"; real_examples "$broken" "neg:"; } 2>&1 | grep '^FAIL' || true)
  if grep -q "$pattern" <<<"$res"; then pass "negative control $name is caught"; else fail "negative control $name was not caught"; fi
}
neg dead-never-flagged 's/exit 1  # rule:dead/exit 0/' 'identical answers are a dead control'
neg exit-codes-ignored 's/ || \[ "\$rc_check" != "\$rc_control" \]//' 'same output, different exit codes'
neg output-ignored 's/\[ "\$out_check" != "\$out_control" \]/false/' 'differing outputs pass'
neg control-missing-is-pass 's/exit 2  # rule:cannot-run/exit 0/' 'cannot run is exit 2'

# The fails counter above was bumped by the negative controls' inner FAILs
# only inside subshells, so it is untouched here.
echo
if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; fi
[ "$fails" -eq 0 ]
