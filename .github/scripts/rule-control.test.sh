#!/usr/bin/env bash
# Tests for .github/scripts/rule-control.mjs. Run: bash .github/scripts/rule-control.test.sh
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOOL="$HERE/rule-control.mjs"
ROOT="$(cd "$HERE/../.." && pwd)"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

T=$(mktemp -d "${TMPDIR:-/tmp}/rule-control-test.XXXXXX")
trap 'rm -rf "$T"' EXIT

# A file with two rules, one name a prefix of the other, and a check that needs both lines.
fresh() {
  printf 'const a = 1\nconst lane = pick(shared) // rule: lane\nconst wide = 4 // rule: lane-wide\n' >"$T/f.ts"
  cp "$T/f.ts" "$T/f.orig"
}
same() { cmp -s "$T/f.ts" "$T/f.orig"; }

fresh
out=$(node "$TOOL" "$T/f.ts" lane -- grep -q 'pick(shared)' "$T/f.ts" 2>&1); code=$?
if [ "$code" = 0 ] && same && [[ "$out" == *"control alive"* ]]; then ok 'a deleted rule line that fails the check is a live control, and the file is restored'; else fail "alive: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane -- grep -q 'const a = 1' "$T/f.ts" 2>&1); code=$?
if [ "$code" = 1 ] && same && [[ "$out" == *"control dead"* ]]; then ok 'a check that still passes with the rule line gone is a dead control'; else fail "dead: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane -- grep -q 'lane-wide' "$T/f.ts" 2>&1); code=$?
if [ "$code" = 1 ] && same && [[ "$out" == *"control dead: lane "* ]]; then ok 'a rule name does not match a longer name it starts'; else fail "prefix: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane --with 'const lane = i % 3' -- sh -c "grep -q 'const lane = i % 3' '$T/f.ts' && ! grep -q 'rule: lane\$' '$T/f.ts'" 2>&1); code=$?
if [ "$code" = 1 ] && same && [[ "$out" == *"replaced"* ]]; then ok '--with puts its text in place of the rule line while the check runs'; else fail "with: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" absent -- true 2>&1); code=$?
if [ "$code" = 2 ] && same && [[ "$out" == *"0 lines"* ]]; then ok 'a rule that tags no line is refused, and the check does not run'; else fail "absent: code $code: $out"; fi

fresh
printf 'const again = 2 // rule: lane\n' >>"$T/f.ts"; cp "$T/f.ts" "$T/f.orig"
out=$(node "$TOOL" "$T/f.ts" lane -- false 2>&1); code=$?
if [ "$code" = 2 ] && same && [[ "$out" == *"2 lines"* ]]; then ok 'a rule that tags two lines of one file is refused'; else fail "twice: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane 2>&1); code=$?
if [ "$code" = 2 ] && same && [[ "$out" == *"usage:"* ]]; then ok 'a run with no check after -- is refused'; else fail "nocheck: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane --bogus -- true 2>&1); code=$?
if [ "$code" = 2 ] && same && [[ "$out" == *"usage:"* ]]; then ok 'unknown shape: an argument other than --with TEXT before -- is refused'; else fail "unknown shape: code $code: $out"; fi

fresh
out=$(node "$TOOL" "$T/f.ts" lane -- sh -c 'kill -TERM $$' 2>&1); code=$?
if [ "$code" = 2 ] && same && [[ "$out" == *"killed by SIGTERM"* ]] && [[ "$out" != *"control alive"* ]]; then ok 'a check that a signal kills is refused, never a live control, and the file is restored'; else fail "killed: code $code: $out"; fi

# lint: a rule line may not overwrite a value that was declared just above and never read.
lint() { mkdir -p "$T/$1/apps"; printf '%b' "$2" >"$T/$1/apps/x.ts"; out=$(node "$TOOL" lint "$T/$1" 2>&1); code=$?; }

lint dead 'let lane = i % LANES\nlane = least(shared) // rule: lane\n'
if [ "$code" = 1 ] && [[ "$out" == *"apps/x.ts:2"* ]] && [[ "$out" == *"lane"* ]]; then ok 'lint fails a rule line that overwrites the value declared above it, naming the file and line'; else fail "lint dead: code $code: $out"; fi

lint pair 'let [x, y, z] = [c.x, c.y, 0]\n;[x, y] = [c.x + 1, c.y + 1] // rule: beside\nz = ZI // rule: on-top\n'
if [ "$code" = 1 ] && [[ "$out" == *"apps/x.ts:2"* ]] && [[ "$out" == *"apps/x.ts:3"* ]]; then ok 'lint fails a destructured overwrite, and one two lines below the declaration'; else fail "lint pair: code $code: $out"; fi

lint clamp 'let bays = Math.round(w / 6)\nbays = Math.max(2, bays) // rule: pier\nlet c0 = at - RE\nif (far) c0 = at + RHW // rule: off\n'
if [ "$code" = 0 ]; then ok 'lint passes a rule line that reads the old value, and one under a condition'; else fail "lint clamp: code $code: $out"; fi

lint folded 'const lane = least(shared) // rule: lane\n'
if [ "$code" = 0 ]; then ok 'lint passes a rule line that is the declaration itself'; else fail "lint folded: code $code: $out"; fi

lint twice 'const a = 1 // rule: one\nconst b = 2 // rule: one\n'
if [ "$code" = 1 ] && [[ "$out" == *"one"* ]] && [[ "$out" == *"apps/x.ts:2"* ]]; then ok 'lint fails a rule name that tags two lines of one file'; else fail "lint twice: code $code: $out"; fi

mkdir -p "$T/none/apps"; printf 'const a = 1\n' >"$T/none/apps/x.ts"
out=$(node "$TOOL" lint "$T/none" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"no rule lines"* ]]; then ok 'lint fails a tree with no rule line at all, so an empty scan is not a pass'; else fail "lint none: code $code: $out"; fi

# a Python environment or a build folder under packages holds vendor files; their tags are not ours
mkdir -p "$T/venv/apps" "$T/venv/packages/p/.venv/lib" "$T/venv/packages/video/build"
printf 'const a = 1 // rule: one\n' >"$T/venv/apps/x.ts"
printf 'const a = 1 // rule: dup\nconst b = 2 // rule: dup\n' >"$T/venv/packages/p/.venv/lib/v.js"
printf 'const a = 1 // rule: dup\nconst b = 2 // rule: dup\n' >"$T/venv/packages/video/build/b.mjs"
out=$(node "$TOOL" lint "$T/venv" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'lint skips .venv folders and packages/video/build, where a vendor or generated file may repeat a tag'; else fail "lint venv: code $code: $out"; fi

# control: a source folder that is merely named build elsewhere is still scanned
mkdir -p "$T/buildsrc/packages/x/build"
printf 'const a = 1 // rule: dup\nconst b = 2 // rule: dup\n' >"$T/buildsrc/packages/x/build/b.mjs"
out=$(node "$TOOL" lint "$T/buildsrc" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"packages/x/build/b.mjs:2"* ]]; then ok 'lint still scans a source folder named build outside packages/video'; else fail "lint buildsrc: code $code: $out"; fi

out=$(node "$TOOL" lint "$ROOT" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'lint passes on this repo'; else fail "lint repo: code $code: $out"; fi

if [ "$fails" -eq 0 ]; then echo "rule-control.test: all passed"; else echo "rule-control.test: $fails failed"; fi
exit $((fails > 0))
