#!/usr/bin/env bash
# Tests for .github/scripts/ci-minutes.mjs, the billable minutes count of the
# ci workflow (LLS-16), on fixture jobs so no network is needed.
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

job() { printf '{"run":%s,"name":"%s","started_at":%s,"completed_at":%s,"conclusion":"%s"}\n' "$@"; }

out=$(
  {
    job 1 server '"2026-11-10T10:00:00Z"' '"2026-11-10T10:01:00Z"' success   # 60 s: 1 min
    job 1 web '"2026-11-10T10:00:00Z"' '"2026-11-10T10:01:01Z"' success      # 61 s: 2 min
    job 1 images '"2026-11-10T10:00:00Z"' '"2026-11-10T10:00:00Z"' skipped   # no runner
    job 2 server '"2026-11-10T11:00:00Z"' '"2026-11-10T11:00:01Z"' cancelled # 1 s: 1 min
    job 2 web null null cancelled                                             # never started
    job 3 board '"2026-11-10T12:00:00Z"' '"2026-11-10T12:04:30Z"' success    # 270 s: 5 min
  } | node "$here/ci-minutes.mjs" --sum 2>&1
)

has() {
  if printf '%s\n' "$out" | grep -qxF "$2"; then pass "$1"; else fail "$1: no line [$2] in:
$out"; fi
}
has "each job rounds up to a whole minute, a cancelled one too" "server   2 min over 2 jobs, 1.0 avg"
has "61 seconds bill as 2 minutes" "web      2 min over 1 jobs, 2.0 avg"
has "4.5 minutes bill as 5" "board    5 min over 1 jobs, 5.0 avg"
has "the total is per run, over every run with a billed job" "total 9 min over 3 runs, 3.0 per run"
has "skipped and never started jobs bill nothing and are counted" "not billed: 2 jobs (skipped or never started)"
if printf '%s\n' "$out" | grep -q '^images'; then fail "a skipped job got a minutes line"; else pass "a skipped job gets no minutes line"; fi

bad=$(echo 'not json' | node "$here/ci-minutes.mjs" --sum 2>&1)
if [ $? -ne 0 ]; then pass "a line it cannot read fails the count"; else fail "a line it cannot read was accepted: $bad"; fi

node "$here/ci-minutes.mjs" --sum --since </dev/null >/dev/null 2>&1
if [ $? -eq 2 ]; then pass "a flag with no value is refused"; else fail "a flag with no value was accepted"; fi
node "$here/ci-minutes.mjs" --sum --limit 0 </dev/null >/dev/null 2>&1
if [ $? -eq 2 ]; then pass "a limit below 1 is refused"; else fail "a limit below 1 was accepted"; fi

if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
