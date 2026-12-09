#!/bin/bash
# Test for guard-tests.sh (LLS-34). The first case runs it on the real tree and wants a pass. Each
# other case copies the guard folders into a scratch tree, plants one fault, and wants the check
# to fail naming the planted guard; a clean copy must pass, so a pass is shown able to fail.
# The structural cases run with the mutation check off (GUARD_TESTS_MUTATION=0); the mutation
# cases switch it on over small fixture guards, so this test never re-runs every real test.
# Run: bash .github/scripts/guard-tests.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
check="$here/guard-tests.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/guard-tests.XXXX"); trap 'rm -rf "$T"' EXIT
fails=0

fresh() {  # <name>: a scratch tree holding copies of the real guard folders
  mkdir -p "$T/$1/.githooks" "$T/$1/.claude" "$T/$1/.github/scripts"
  cp "$root"/.githooks/* "$T/$1/.githooks/"
  cp -R "$root"/.claude/hooks "$T/$1/.claude/"
  cp "$root"/.github/scripts/* "$T/$1/.github/scripts/"
}
# put <tree> <dir> <name> [header lines as printf text]: a small guard that allows only the input
# "good", with a test that calls it and holds refused, allowed and unknown shape cases.
put() {
  local d="$1/$2" n=$3 extra=${4:-}
  mkdir -p "$d"
  printf '#!/bin/bash\n# Test: bash %s/%s.test.sh\n%b[ "$(cat)" = good ]\n' "$2" "$n" "$extra" > "$d/$n"
  cat > "$d/$n.test.sh" <<EOF
#!/bin/bash
HOOKS=\$(cd "\$(dirname "\$0")" && pwd); fails=0
expect() { local got; if printf '%s' "\$3" | bash "\$HOOKS/$n" >/dev/null 2>&1; then got=allowed; else got=refused; fi; [ "\$got" = "\$1" ] || { echo "FAIL  wanted \$1, got \$got:  \$2"; fails=\$((fails + 1)); }; }
expect refused 'a bad input' bad
expect allowed 'a good input' good
expect refused 'unknown shape: neither word' '???'
exit \$fails
EOF
}
sedi() { sed -i.bak "$1" "$2" && rm "$2.bak"; }  # <sed script> <file>
# mini <name>: a tree of the three guard folders with one sound guard in each
mini() {
  put "$T/$1" .githooks hk
  put "$T/$1" .claude/hooks/pre-tool-use/bash nested
  put "$T/$1" .github/scripts chk
}
# verdict <label> <pass|fail> <tree> [text the output must hold]; MUT=1 switches the mutation check on
verdict() {
  local label=$1 want=$2 tree=$3 text=${4:-} out status got
  out=$(GUARD_TESTS_MUTATION=${MUT:-0} bash "$check" "$tree" 2>&1); status=$?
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
# the same pair with every kind passes, so the two cases above fail for the missing kind
printf '#!/bin/bash\n# tests strict.sh\nexpect refused one two three\nexpect allowed four five six\nexpect refused "unknown shape: seven" eight\n' > "$T/onlyrefused/.claude/hooks/strict.test.sh"
verdict 'a test with all three kinds of case' pass "$T/onlyrefused"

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
mkdir -p "$T/noguards/.githooks" "$T/noguards/.claude/hooks" "$T/noguards/.github/scripts"
verdict 'guard folders holding no guards' fail "$T/noguards" 'no guard scripts found'

# rule: guard folders are read at any depth, hooks sit in folders by event
mini nested
verdict 'sound guards, one nested under an event folder' pass "$T/nested"
put "$T/nested" .claude/hooks/pre-tool-use/bash untested
rm "$T/nested/.claude/hooks/pre-tool-use/bash/untested.test.sh"
verdict 'a nested guard whose test is missing' fail "$T/nested" 'pre-tool-use/bash/untested'
mkdir -p "$T/nested/.claude/hooks/stop/deeper/still"
printf '#!/bin/bash\nexit 0\n' > "$T/nested/.claude/hooks/stop/deeper/still/bare"
verdict 'a guard three folders down that declares no test' fail "$T/nested" 'stop/deeper/still/bare'

# rule: .github/scripts is a guard folder too
mini ghs
# rule: a .github/scripts file with no Test: header fails unless the allowlist names it with a reason
printf '#!/bin/bash\nexit 0\n' > "$T/ghs/.github/scripts/loose.sh"
verdict 'a .github/scripts file with no Test: header fails' fail "$T/ghs" 'loose.sh declares no test'
printf 'loose.sh  a helper, not a guard\n' > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'an allowlisted file with a reason passes' pass "$T/ghs" 'a helper, not a guard'
printf 'loose.sh\n' > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'an allowlist entry with no reason fails' fail "$T/ghs" 'needs a reason'
printf 'missing.sh  gone\n' > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'an allowlist entry naming a missing file fails' fail "$T/ghs" 'missing.sh is not a file'
printf '# loose.sh  not an entry\n' > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'a comment in the allowlist does not exempt a file' fail "$T/ghs" 'loose.sh declares no test'
: > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'an empty allowlist does not exempt a file' fail "$T/ghs" 'loose.sh declares no test'
printf 'notes\n' > "$T/ghs/.github/scripts/notes.txt"
printf 'loose.sh  a helper, not a guard\n' > "$T/ghs/.github/scripts/guard-allowlist.txt"
verdict 'a text file other than the allowlist still needs a test' fail "$T/ghs" 'notes.txt declares no test'
mini staleal
printf 'chk  now declares a test\n' > "$T/staleal/.github/scripts/guard-allowlist.txt"
verdict 'an allowlist entry whose file now declares a test' fail "$T/staleal" 'chk declares a test'
printf '#!/bin/bash\n# Test: bash .github/scripts/nothere.test.sh\nexit 0\n' > "$T/ghs/.github/scripts/declared.sh"
verdict 'a .github/scripts file whose declared test does not exist' fail "$T/ghs" 'declared.sh: declared test .github/scripts/nothere.test.sh does not exist'
mini noghs
rm -r "$T/noghs/.github"
verdict 'a tree with no .github/scripts' fail "$T/noghs" '.github/scripts does not exist'

# rule: every guard test holds an expect refused unknown shape case
mini unk
sedi '/unknown shape/d' "$T/unk/.claude/hooks/pre-tool-use/bash/nested.test.sh"
verdict 'a hook test with no unknown shape case' fail "$T/unk" "nested has no test with an 'expect refused unknown shape:' case"
mini unk2
sedi "s/expect refused 'unknown shape/expect allowed 'unknown shape/" "$T/unk2/.githooks/hk.test.sh"
verdict 'an unknown shape case that expects a pass' fail "$T/unk2" "hk has no test with an 'expect refused unknown shape:' case"
mini unk3
sedi "s/^expect refused 'unknown shape/# expect refused 'unknown shape/" "$T/unk3/.githooks/hk.test.sh"
verdict 'an unknown shape case that is only a comment' fail "$T/unk3" "hk has no test with an 'expect refused unknown shape:' case"
mini unk5
sedi "s/'unknown shape: /'unknown shape /" "$T/unk5/.githooks/hk.test.sh"
verdict 'a hook test whose label lacks the colon after unknown shape' fail "$T/unk5" "hk has no test with an 'expect refused unknown shape:' case"
mini unk4
sedi '/unknown shape/d' "$T/unk4/.github/scripts/chk.test.sh"
verdict 'a .github/scripts test with no unknown shape case' fail "$T/unk4" 'chk has no test with an unknown shape case'

# rule: mutation, a guard replaced by a stub that allows everything must make its test fail
mini mut
MUT=1 verdict 'sound guards survive the mutation check, and the summary gives the wall time' pass "$T/mut" 'seconds'
weak() {  # <tree> <dir> <name>: the test no longer calls the guard, so it can never fail
  printf '#!/bin/bash\n# tests %s\nexpect() { :; }\nexpect refused a b c\nexpect allowed d e f\nexpect refused \"unknown shape: x\" y\nexit 0\n' "$3" > "$1/$2/$3.test.sh"
}
weak "$T/mut" .githooks hk
MUT=1 verdict 'a .githooks test that never calls its guard' fail "$T/mut" 'hk: its test .githooks/hk.test.sh still passes'
mini mut2
weak "$T/mut2" .claude/hooks/pre-tool-use/bash nested
MUT=1 verdict 'a nested hook test that never calls its guard' fail "$T/mut2" 'nested: its test .claude/hooks/pre-tool-use/bash/nested.test.sh still passes'
mini mut3
weak "$T/mut3" .github/scripts chk
MUT=1 verdict 'a .github/scripts test that never calls its guard' fail "$T/mut3" 'chk: its test .github/scripts/chk.test.sh still passes'
# the unknown shape case must be able to fail: a test whose unknown shape case does not call the guard
mini mut4
cat > "$T/mut4/.githooks/hk.test.sh" <<'EOF'
#!/bin/bash
HOOKS=$(cd "$(dirname "$0")" && pwd); fails=0
expect() { local got
  if [[ $2 == "unknown shape"* ]]; then got=$1   # does not call the guard
  elif printf '%s' "$3" | bash "$HOOKS/hk" >/dev/null 2>&1; then got=allowed; else got=refused; fi
  [ "$got" = "$1" ] || { echo "FAIL  wanted $1, got $got:  $2"; fails=$((fails + 1)); }; }
expect refused 'a bad input' bad
expect allowed 'a good input' good
expect refused 'unknown shape: neither word' '???'
exit $fails
EOF
# rule: unknown shape fails under the stub
MUT=1 verdict 'a test whose unknown shape case does not call the guard' fail "$T/mut4" 'hk: its unknown shape case still passes'
# the same weak test with the check off passes: only the mutation check catches it
verdict 'the weak test with the mutation check off' pass "$T/mut3"
MUT=0 verdict 'the weak test with the variable set to 0' pass "$T/mut3"

# rule: a test must pass in the clean copy first, or its failure under the stub proves nothing
mini base
sedi 's/^exit \$fails/exit 1/' "$T/base/.githooks/hk.test.sh"
MUT=1 verdict 'a test that fails even with the real guard in the copy' fail "$T/base" 'hk: its test .githooks/hk.test.sh fails in a clean copy'

# each declared test runs once in the clean copy, however many guards it serves
mini shared
cat > "$T/shared/.githooks/hk.test.sh" <<'EOF'
#!/bin/bash
echo run >> "$SHARED_COUNT"
HOOKS=$(cd "$(dirname "$0")" && pwd); fails=0
expect() { local got; if printf '%s' "$3" | bash "$HOOKS/$4" >/dev/null 2>&1; then got=allowed; else got=refused; fi
  [ "$got" = "$1" ] || { echo "FAIL  wanted $1, got $got:  $2 ($4)"; fails=$((fails + 1)); }; }
for g in hk hk2; do
  expect refused 'a bad input' bad $g
  expect allowed 'a good input' good $g
  expect refused 'unknown shape: neither word' '???' $g
done
exit $fails
EOF
printf '#!/bin/bash\n# Test: bash .githooks/hk.test.sh\n[ "$(cat)" = good ]\n' > "$T/shared/.githooks/hk2"
: > "$T/shared.count"
SHARED_COUNT="$T/shared.count" MUT=1 verdict 'two guards sharing one test' pass "$T/shared"
# rule: a shared test runs once clean, then once per stubbed guard
n=$(wc -l < "$T/shared.count" | tr -d ' ')
if [ "$n" = 3 ]; then echo "ok    the shared test ran 3 times: once clean, twice stubbed"; else echo "FAIL  the shared test ran $n times, wanted 3"; fails=$((fails + 1)); fi

# rule: fixtures are data
mini fx
mkdir -p "$T/fx/.githooks/fixtures/deep"
printf 'plain data, no header\n' > "$T/fx/.githooks/fixtures/deep/sample.txt"
verdict 'a fixtures folder of plain data is not a guard folder' pass "$T/fx"
printf '#!/bin/bash\nexit 0\n' > "$T/fx/.githooks/fixtures/script.sh"
verdict 'a fixtures file that starts with a shebang' fail "$T/fx" 'fixtures/script.sh'
rm "$T/fx/.githooks/fixtures/script.sh"
printf 'data\n' > "$T/fx/.githooks/fixtures/deep/run"; chmod +x "$T/fx/.githooks/fixtures/deep/run"
verdict 'an executable file under fixtures' fail "$T/fx" 'fixtures/deep/run'

# rule: Mutation: skip needs a reason, and then covers an installer
mini skip
put "$T/skip" .githooks inst '# Mutation: skip installer, it copies files and nothing here can stub that\n'
weak "$T/skip" .githooks inst
MUT=1 verdict 'a weak test whose guard is skipped with a reason' pass "$T/skip"
mini skip2
put "$T/skip2" .githooks inst '# Mutation: skip\n'
weak "$T/skip2" .githooks inst
MUT=1 verdict 'a skip header with no reason' fail "$T/skip2" 'inst: Mutation: skip needs a reason'

# rule: the mutation copy holds tracked and new files, never ignored ones
mini git
git init -q "$T/git" 2>/dev/null
printf 'ignored.txt\n' > "$T/git/.gitignore"
printf 'x' > "$T/git/ignored.txt"
printf '#!/bin/bash\n# tests hk\n[ ! -e "$(dirname "$0")/../ignored.txt" ] || exit 1\nexpect refused a b c\nexpect allowed d e f\nexpect refused \"unknown shape: x\" y\nexit 0\n' > "$T/git/.githooks/hk.test.sh"
MUT=1 verdict 'an ignored file is not copied, so a test needing it is called weak' fail "$T/git" 'hk: its test .githooks/hk.test.sh still passes'
mini git2
git init -q "$T/git2" 2>/dev/null
MUT=1 verdict 'sound guards in a git tree, new files copied' pass "$T/git2"

# rule: dotfiles and ignored files are not guards (a Finder .DS_Store must not fail the check)
mini dot
printf 'x' > "$T/dot/.githooks/.DS_Store"
printf 'x' > "$T/dot/.claude/hooks/pre-tool-use/bash/.DS_Store"
verdict 'a .DS_Store in a folder without git is not a guard' pass "$T/dot"
mini dot2
git init -q "$T/dot2" 2>/dev/null
printf '.DS_Store\nscratch.txt\n' > "$T/dot2/.gitignore"
printf 'x' > "$T/dot2/.claude/hooks/.DS_Store"
printf 'x' > "$T/dot2/.claude/hooks/scratch.txt"
verdict 'an ignored .DS_Store and an ignored scratch file in a git tree are not guards' pass "$T/dot2"
mini dot3
printf 'x' > "$T/dot3/.githooks/scratch.txt"
verdict 'a real stray file with no test still fails' fail "$T/dot3" 'scratch.txt declares no test'

# guard-tests itself: a header it cannot read is refused, never let through
fresh badhdr
printf '#!/bin/bash\n# Test: bash .githooks/notatest.sh\nexit 0\n' > "$T/badhdr/.githooks/post-merge"
verdict 'unknown shape: a Test: header naming a file that is not a .test.sh' fail "$T/badhdr" 'post-merge: declared test .githooks/notatest.sh is not a .test.sh file'
printf '#!/bin/bash\n# Test: bash\nexit 0\n' > "$T/badhdr/.githooks/post-merge"
verdict 'unknown shape: a Test: header with no path' fail "$T/badhdr" 'post-merge declares no test'

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
