#!/bin/bash
# Test for guard-tests.sh (LLS-34). The first case runs it on the real tree and wants a pass. Each
# other case copies the guard folders into a scratch tree, plants one fault, and wants the check
# to fail naming the planted guard; a clean copy must pass, so a pass is shown able to fail.
# Run: bash .github/scripts/guard-tests.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
check="$here/guard-tests.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/guard-tests.XXXX"); trap 'rm -rf "$T"' EXIT
fails=0

fresh() {  # <name>: a scratch tree holding copies of the real guard folders
  mkdir -p "$T/$1/.githooks" "$T/$1/.claude/hooks"
  cp "$root"/.githooks/* "$T/$1/.githooks/"
  cp "$root"/.claude/hooks/* "$T/$1/.claude/hooks/"
}
# verdict <label> <pass|fail> <tree> [text the output must hold]
verdict() {
  local label=$1 want=$2 tree=$3 text=${4:-} out status got
  out=$(bash "$check" "$tree" 2>&1); status=$?
  if [ "$status" -eq 0 ]; then got=pass; else got=fail; fi
  if [ "$got" != "$want" ]; then echo "FAIL  wanted $want, got $got:  $label"; printf '%s\n' "$out" | sed 's/^/      /' | head -5; fails=$((fails + 1))
  elif [ -n "$text" ] && ! printf '%s' "$out" | grep -qF -- "$text"; then echo "FAIL  $label (the output does not name: $text)"; printf '%s\n' "$out" | sed 's/^/      /' | head -5; fails=$((fails + 1))
  else echo "ok    $want  $label"; fi
}

verdict 'the real tree' pass "$root"

fresh clean
verdict 'a clean copy of the real guards' pass "$T/clean"

fresh nogtest
printf '#!/bin/bash\nexit 0\n' > "$T/nogtest/.githooks/post-checkout"
verdict 'a .githooks guard with no test' fail "$T/nogtest" 'post-checkout'
fresh nocl
printf '#!/bin/bash\nexit 0\n' > "$T/nocl/.claude/hooks/sneaky-guard.sh"
verdict 'a .claude/hooks guard with no test' fail "$T/nocl" 'sneaky-guard.sh'

# the guard's own test is deleted, though another test still names the guard: pooling is not allowed
fresh deleted
rm "$T/deleted/.githooks/pre-commit.test.sh"
verdict 'a deleted test that another file still names' fail "$T/deleted" 'pre-commit.test.sh'
# a guard that declares no test, though a test names it
fresh nodecl
printf '#!/bin/bash\nexit 0\n' > "$T/nodecl/.githooks/post-merge"
printf '#!/bin/bash\n# post-merge\nexpect refused a b c\nexpect allowed d e f\n' > "$T/nodecl/.githooks/post-merge.test.sh"
verdict 'a guard with no Test: line' fail "$T/nodecl" 'post-merge declares no test'

# a test that exists but does not name the guard
fresh unnamed
printf '#!/bin/bash\nexpect refused a b c\nexpect allowed d e f\n' > "$T/unnamed/.githooks/other.test.sh"
printf '#!/bin/bash\n# Test: bash .githooks/other.test.sh\nexit 0\n' > "$T/unnamed/.githooks/post-merge"
verdict 'a declared test that does not name the guard' fail "$T/unnamed" 'post-merge: other.test.sh does not name it'

# a declared test that does not exist
fresh missing
printf '#!/bin/bash\n# Test: bash .githooks/nothere.test.sh\nexit 0\n' > "$T/missing/.githooks/post-merge"
verdict 'a declared test file that is missing' fail "$T/missing" 'post-merge: declared test .githooks/nothere.test.sh does not exist'

# a test that names the guard but has only allowed cases, or only refused cases
fresh onlyallowed
printf '#!/bin/bash\n# Test: bash .claude/hooks/lenient.test.sh\nexit 0\n' > "$T/onlyallowed/.claude/hooks/lenient.sh"
printf '#!/bin/bash\n# tests lenient.sh\nexpect allowed one two three\n' > "$T/onlyallowed/.claude/hooks/lenient.test.sh"
verdict 'a test with only allowed cases' fail "$T/onlyallowed" 'lenient.sh has no test with an'
fresh onlyrefused
printf '#!/bin/bash\n# Test: bash .claude/hooks/strict.test.sh\nexit 1\n' > "$T/onlyrefused/.claude/hooks/strict.sh"
printf '#!/bin/bash\n# tests strict.sh\nexpect refused one two three\n' > "$T/onlyrefused/.claude/hooks/strict.test.sh"
verdict 'a test with only refused cases' fail "$T/onlyrefused" 'strict.sh has no test with an'
# the same pair with both kinds passes, so the two cases above fail for the missing kind
printf '#!/bin/bash\n# tests strict.sh\nexpect refused one two three\nexpect allowed four five six\n' > "$T/onlyrefused/.claude/hooks/strict.test.sh"
verdict 'a test with both kinds of case' pass "$T/onlyrefused"

# a mention in a comment alone does not make a test: the cases must be real expect lines
fresh commented
printf '#!/bin/bash\n# Test: bash .githooks/commit-msg.test.sh\nexit 0\n' > "$T/commented/.githooks/commit-msg"
printf '#!/bin/bash\n# commit-msg\n# expect refused x\nexpect allowed y z w\n' > "$T/commented/.githooks/commit-msg.test.sh"
verdict 'a refused case that is only a comment' fail "$T/commented" "commit-msg has no test with an 'expect refused'"
printf '#!/bin/bash\n# commit-msg\nexpect refused x y z\n# expect allowed y\n' > "$T/commented/.githooks/commit-msg.test.sh"
verdict 'an allowed case that is only a comment' fail "$T/commented" "commit-msg has no test with an 'expect allowed'"

# a folder named by the check but missing is itself a failure
mkdir -p "$T/empty"
verdict 'a tree with no guard folders' fail "$T/empty" 'does not exist'
mkdir -p "$T/noguards/.githooks" "$T/noguards/.claude/hooks"
verdict 'guard folders holding no guards' fail "$T/noguards" 'no guard scripts found'

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
