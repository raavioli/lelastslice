#!/usr/bin/env bash
# Fail when any vitest runner in the workspace lets a focused test (it.only)
# pass. It lists every package under apps/ and packages/ whose test script
# runs vitest, puts a scratch it.only test in each, runs vitest there with CI
# unset, and requires a failure that names the .only modifier. The scratch
# file is removed on exit. A tree with no vitest package fails, so the check
# cannot pass by finding nothing. LLS-54.
# Usage: bash .github/scripts/only-check.sh [ROOT]   (default: the repo root; needs pnpm install)
# Test: bash .github/scripts/only-check.test.sh
set -uo pipefail
ROOT=${1:-"$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"}
command -v node >/dev/null || { echo "only-check: node is required and was not found" >&2; exit 2; }
scratch=()
cleanup() { [ "${#scratch[@]}" = 0 ] || rm -f "${scratch[@]}"; }
trap cleanup EXIT
n=0
bad=0
for pkg in "$ROOT"/apps/*/package.json "$ROOT"/packages/*/package.json; do
  [ -f "$pkg" ] || continue
  # exit 0: its test script runs vitest; 1: it does not; 2: package.json cannot be read
  # (not JSON, or a test script that is not a string), which is refused, never skipped.
  node -e 'let t; try { t = (JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).scripts ?? {}).test ?? "" } catch { process.exit(2) } if (typeof t !== "string") process.exit(2); process.exit(/vitest/.test(t) ? 0 : 1)' "$pkg"
  read_code=$?
  if [ "$read_code" = 2 ]; then
    echo "only-check: ${pkg#"$ROOT"/} cannot be read as a package.json with a string test script" >&2
    bad=$((bad + 1))
    continue
  fi
  [ "$read_code" = 0 ] || continue
  dir=$(dirname "$pkg")
  name=${dir#"$ROOT"/}
  n=$((n + 1))
  file=$dir/zz-only-scratch.test.ts
  scratch+=("$file")
  printf "import { it } from 'vitest'\nit.only('scratch', () => {})\n" >"$file"
  out=$(cd "$dir" && env -u CI pnpm exec vitest run zz-only-scratch 2>&1); code=$?
  rm -f "$file"
  if [ "$code" = 0 ]; then
    echo "only-check: $name allows a focused test: vitest passed a file with it.only" >&2
    bad=$((bad + 1))
  elif [[ "$out" != *".only"* ]]; then
    echo "only-check: $name did not refuse .only (it failed for another reason, code $code):" >&2
    printf '%s\n' "$out" | tail -5 >&2
    bad=$((bad + 1))
  else
    echo "only-check: $name refuses a focused test"
  fi
done
if [ "$n" = 0 ]; then
  echo "only-check: no package runs vitest under $ROOT" >&2
  exit 1
fi
[ "$bad" = 0 ] || { echo "only-check: $bad of $n vitest packages do not refuse .only" >&2; exit 1; }
echo "only-check: all $n vitest packages refuse .only"
