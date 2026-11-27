#!/usr/bin/env bash
# Tests for .github/scripts/only-check.sh, with a stand-in pnpm on PATH that
# answers by the package it is run in. Run: bash .github/scripts/only-check.test.sh
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CHECK="$HERE/only-check.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

T=$(mktemp -d "${TMPDIR:-/tmp}/only-check-test.XXXXXX")
trap 'rm -rf "$T"' EXIT
mkdir "$T/bin"
# The stand-in vitest: a package whose directory holds a file named allow-only
# lets the focused test pass (exit 0); any other refuses it as vitest does.
cat >"$T/bin/pnpm" <<'S'
#!/bin/sh
if [ -e allow-only ]; then echo "Tests 1 passed"; exit 0; fi
echo "Error: [Vitest] Unexpected .only modifier."; exit 1
S
chmod +x "$T/bin/pnpm"

# tree <dir> <package>...: each "<path>:<test script>" becomes a package
tree() {
  local d=$1 p
  shift
  mkdir -p "$d"
  for p in "$@"; do
    mkdir -p "$d/${p%%:*}"
    printf '{"name":"x","scripts":{"test":"%s"}}\n' "${p#*:}" >"$d/${p%%:*}/package.json"
  done
}
run() { out=$(PATH="$T/bin:$PATH" bash "$CHECK" "$1" 2>&1); code=$?; }

tree "$T/good" "apps/web:vitest run" "packages/cf:vitest run" "packages/other:node --test"
run "$T/good"
if [ "$code" = 0 ] && [[ "$out" == *"apps/web"* ]] && [[ "$out" == *"packages/cf"* ]]; then ok 'every vitest package refusing .only passes, and is named'; else fail "good: code $code: $out"; fi

tree "$T/bad" "apps/web:vitest run" "packages/cf:vitest run"
touch "$T/bad/packages/cf/allow-only"
run "$T/bad"
if [ "$code" = 1 ] && [[ "$out" == *"packages/cf allows a focused test"* ]] && [[ "$out" != *"apps/web allows"* ]]; then ok 'a package that lets .only through fails, naming only it'; else fail "bad: code $code: $out"; fi

tree "$T/none" "packages/other:node --test"
run "$T/none"
if [ "$code" = 1 ] && [[ "$out" == *"no package runs vitest"* ]]; then ok 'a tree with no vitest package fails'; else fail "none: code $code: $out"; fi

tree "$T/scratch" "apps/web:vitest run"
run "$T/scratch"
if [ "$code" = 0 ] && [ -z "$(find "$T/scratch" -name 'zz-only-scratch*')" ]; then ok 'the scratch test file is removed'; else fail "scratch: code $code: $(find "$T/scratch" -name 'zz-only-scratch*')"; fi

# a package.json the check cannot read must not be skipped as "no vitest here"
tree "$T/badjson" "apps/web:vitest run"
printf '{ not json' >"$T/badjson/apps/web/package.json"
run "$T/badjson"
if [ "$code" = 1 ] && [[ "$out" == *"apps/web/package.json cannot be read"* ]]; then ok 'unknown shape: a package.json that is not valid JSON fails, naming it'; else fail "unknown shape: invalid JSON: code $code: $out"; fi
tree "$T/nonstring" "apps/web:vitest run"
printf '{"scripts":{"test":["vitest","run"]}}\n' >"$T/nonstring/apps/web/package.json"
run "$T/nonstring"
if [ "$code" = 1 ] && [[ "$out" == *"apps/web/package.json cannot be read"* ]]; then ok 'unknown shape: a test script that is not a string fails, naming the file'; else fail "unknown shape: non string test script: code $code: $out"; fi

# a run that fails for another reason is not proof that .only is refused
cat >"$T/bin/pnpm" <<'S'
#!/bin/sh
echo "Error: cannot find vitest"; exit 1
S
run "$T/good"
if [ "$code" = 1 ] && [[ "$out" == *"did not refuse"* ]]; then ok 'a failure that does not mention .only fails the check'; else fail "other: code $code: $out"; fi

[ "$fails" = 0 ] || { echo "$fails failed"; exit 1; }
echo "all passed"
