#!/usr/bin/env bash
# Tests for shot.sh: argument handling, an unreachable URL, and (when a preview
# is given in LLS_SHOT_PREVIEW, e.g. http://localhost:58895) a real shot taken
# twice. Run: bash .claude/skills/lls-iso-canvas/shot.test.sh
# Set LLS_WEB_DIR to an apps/web folder that has node_modules if this worktree has none.
set -u
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
shot="$here/shot.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fail=1; }

# expect_fail NAME EXPECTED_CODE EXPECTED_TEXT ARGS...
expect_fail() {
  local name="$1" code="$2" text="$3"
  shift 3
  local out rc
  out="$(bash "$shot" "$@" 2>&1)"
  rc=$?
  if [ "$rc" -eq "$code" ] && [[ "$out" == *"$text"* ]]; then ok "$name"; else bad "$name (exit $rc, output: $out)"; fi
}

expect_fail "no arguments prints usage, exit 2" 2 "usage:"
expect_fail "one argument prints usage, exit 2" 2 "usage:" http://localhost:1
expect_fail "three arguments prints usage, exit 2" 2 "usage:" http://localhost:1 "$tmp/a.png" extra
expect_fail "an out path not ending in .png is refused, exit 2" 2 "must end in .png" http://localhost:1 "$tmp/a.txt"
expect_fail "a URL without http(s) is refused, exit 2" 2 "must start with http" localhost:1 "$tmp/a.png"
expect_fail "an unreachable URL fails with a clear message, exit 1" 1 "cannot reach http://127.0.0.1:1/demo" http://127.0.0.1:1 "$tmp/a.png"
[ ! -e "$tmp/a.png" ] && ok "a failed run leaves no PNG" || bad "a failed run left a PNG"

# Every docs path SKILL.md cites in backticks is in the repo: the skill sends its reader to the spec and the approved stills.
root="$(cd "$here/../../.." && pwd)"
cited=0
while IFS= read -r path; do
  cited=$((cited + 1))
  if [ -e "$root/$path" ]; then ok "SKILL.md cites a path that exists: $path"; else bad "SKILL.md cites a path that does not exist: $path"; fi
done < <(tr '\n' ' ' <"$here/SKILL.md" | tr -s ' ' | grep -oE '`(docs|backlog/docs)/[^`]*`' | tr -d '`' | sed 's:/$::' | sort -u)
if [ "$cited" -ge 2 ]; then ok "SKILL.md cites the spec and the stills ($cited docs paths)"; else bad "SKILL.md cites the spec and the stills (found $cited docs paths)"; fi

if [ -n "${LLS_SHOT_PREVIEW:-}" ] && curl -fs -o /dev/null --max-time 5 "$LLS_SHOT_PREVIEW/demo"; then
  bash "$shot" "$LLS_SHOT_PREVIEW" "$tmp/one.png" >/dev/null 2>&1 && bash "$shot" "$LLS_SHOT_PREVIEW" "$tmp/two.png" >/dev/null 2>&1
  size="$(wc -c <"$tmp/one.png" 2>/dev/null || echo 0)"
  if [ "$size" -gt 10240 ] && [ "$(head -c 8 "$tmp/one.png" | od -An -tx1 | tr -d ' \n')" = "89504e470d0a1a0a" ]; then ok "a real shot is a PNG over 10 KB ($size bytes)"; else bad "a real shot is a PNG over 10 KB (got $size bytes)"; fi
  if cmp -s "$tmp/one.png" "$tmp/two.png"; then ok "two shots are byte equal"; else bad "two shots differ ($(cmp -l "$tmp/one.png" "$tmp/two.png" 2>/dev/null | wc -l | tr -d ' ') bytes)"; fi
else
  echo "skip the real shot checks: set LLS_SHOT_PREVIEW to a running app URL"
fi

exit "$fail"
