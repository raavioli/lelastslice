#!/usr/bin/env bash
# Tests for jev-verify.mjs against jev-stub-server.mjs (no network).
# Run: bash .claude/skills/lls-grok-review/jev-verify.test.sh
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
fails=0
check() { if eval "$2"; then echo "pass: $1"; else echo "FAIL: $1"; fails=$((fails + 1)); fi; }
printf 'evidence text\n' >"$tmp/ev.md"
printf 'Claim one.\nClaim two.\n' >"$tmp/claims.txt"
export JEV_MCP_CMD="node $here/jev-stub-server.mjs"
run() { STUB_JEV=$1 node "$here/jev-verify.mjs" "$tmp/ev.md" "$tmp/claims.txt" >"$tmp/out" 2>"$tmp/err"; rc=$?; }

run ok
check "all supported exits 0" '[[ $rc -eq 0 ]]'
check "prints one line per claim with verdict, confidence, gate" \
  '[[ $(grep -c "^supported 0.9 auto: Claim " "$tmp/out") -eq 2 ]]'
check "prints the summary" 'grep -q "^summary: all good" "$tmp/out"'
run notsup
check "not supported exits 6" '[[ $rc -eq 6 ]]'
check "not supported prints contradicted line" 'grep -q "^contradicted 0.9 escalate: Claim one" "$tmp/out"'
run nokey
check "missing key exits 7" '[[ $rc -eq 7 ]]'
check "missing key prints skip line" 'grep -q "^jev: skipped, TYPESAFE_API_KEY not set" "$tmp/out" "$tmp/err"'
run exit
check "server exit exits 8" '[[ $rc -eq 8 ]]'
run junk
check "bad JSON exits 8" '[[ $rc -eq 8 ]]'
JEV_TIMEOUT_MS=500 run hang
check "timeout exits 8" '[[ $rc -eq 8 ]]'
JEV_MCP_CMD="/nonexistent-jev-cmd" run ok
check "server that cannot start exits 8" '[[ $rc -eq 8 ]]'
echo "failures: $fails"
[[ $fails -eq 0 ]]
