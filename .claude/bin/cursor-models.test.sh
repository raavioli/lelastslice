#!/bin/bash
set -uo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY  # a set GIT_DIR would send git to another repository
here=$(cd "$(dirname "$0")" && pwd)
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
command -v jq >/dev/null || { echo "FAIL  jq is not installed"; exit 1; }
# The scratch repository lives outside every real repository and git may not search above it.
run_base=$(cd "${TMPDIR:-/tmp}" && pwd -P)
tmp=$(mktemp -d "$run_base/cursor-models-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
export GIT_CEILING_DIRECTORIES="$run_base"
cleanup_tmp() { case "$tmp" in "$run_base"/cursor-models-test.*) rm -rf "$tmp" ;; esac; }
trap cleanup_tmp EXIT
git_() { env GIT_TEMPLATE_DIR=/dev/null git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }
repo="$tmp/repo"
mkdir -p "$repo"
git_ -C "$repo" init -q -b main
gd=$(git_ -C "$repo" rev-parse --absolute-git-dir 2>/dev/null || true)
case $gd in "$tmp"/*) ;; *) echo "FAIL  test setup: the git dir of $repo is '$gd', not under $tmp; refusing to write"; exit 1 ;; esac  # // rule: test-repo-is-its-own
printf 'x\n' > "$repo/README.md"
git_ -C "$repo" add README.md
git_ -C "$repo" commit -q -m base
mkdir -p "$repo/.claude/bin"
cp "$here/cursor-models.sh" "$repo/.claude/bin/cursor-models.sh"
script="$repo/.claude/bin/cursor-models.sh"
common=$(git_ -C "$repo" rev-parse --path-format=absolute --git-common-dir)
cache="$common/lls-cursor-models.json"
mkdir -p "$tmp/bin"
cat > "$tmp/bin/agent" <<'FAKE'
#!/bin/bash
set -u
if [ "${1:-}" = --list-models ]; then
  case "${FAKE_LIST:-}" in
    empty) printf '%s\n' 'Available models' '' ;;
    auto) printf '%s\n' 'Available models' '' 'auto - Auto' 'ok-model - OK Model' ;;
    *) printf '%s\n' 'Available models' '' 'claude-fake-high - Claude Fake (current)' 'ok-model - OK Model' 'fail-model - Fail Model' 'composer-2.5 - Composer 2.5' ;;
  esac
  exit 0
fi
model=""; mode=""; outfmt=text; prompt=""
while [ $# -gt 0 ]; do
  case $1 in
    -p|--print) shift ;;
    --trust) shift ;;
    --model) model=$2; shift 2 ;;
    --mode) mode=$2; shift 2 ;;
    --output-format) outfmt=$2; shift 2 ;;
    --*) shift ;;
    *) prompt=$1; shift ;;
  esac
done
[ "$mode" = ask ] || { echo "invalid mode $mode" >&2; exit 1; }
case $model in fail-model) echo smoke failed >&2; exit 1 ;; esac
case $outfmt in
  json) printf '{"type":"result","subtype":"success","is_error":false,"result":"OK"}\n' ;;
  *) printf 'OK\n' ;;
esac
exit 0
FAKE
chmod +x "$tmp/bin/agent"
export LLS_CURSOR_AGENT_BIN="$tmp/bin/agent"
run_script() { env LLS_CURSOR_AGENT_BIN="$LLS_CURSOR_AGENT_BIN" bash "$script" "$@"; }
rm -f "$cache"
out=$(run_script 2>"$tmp/stderr") || st=$?
st=${st:-0}
if [ "$st" = 0 ] && [ -f "$cache" ] && jq -e '.passing | index("ok-model")' "$cache" >/dev/null && jq -e '.failing[]? | select(.id == "fail-model")' "$cache" >/dev/null && ! jq -e '.passing | index("claude-fake-high")' "$cache" >/dev/null 2>&1 && printf '%s' "$out" | grep -q ok-model && printf '%s' "$out" | grep -q fail-model
then pass "smoke test writes cache without claude models and prints a table"
else fail "smoke test: status $st, cache $(cat "$cache" 2>/dev/null), stderr $(cat "$tmp/stderr")"; fi
if [ -f "$cache" ] && ! grep -q Available "$cache" && ! printf '%s' "$out" | grep -q Available && jq -e '.passing | index("composer-2.5")' "$cache" >/dev/null
then pass "header and blank lines are not models; smoke test runs in ask mode only"
else fail "header parsed as a model or non-ask mode used: $(cat "$cache" 2>/dev/null)"; fi
# Zero parsed models: a message and a non zero exit, with no cache written (and no unbound variable).
rm -f "$cache"
FAKE_LIST=empty run_script >"$tmp/stdout" 2>"$tmp/stderr"; st=$?
if [ "$st" != 0 ] && [ ! -e "$cache" ] && grep -qi 'no models' "$tmp/stderr" && ! grep -qi unbound "$tmp/stderr"
then pass "no parsed models: exits non zero with a message and writes no cache"
else fail "no models: status $st, cache $(cat "$cache" 2>/dev/null), stderr $(cat "$tmp/stderr")"; fi
# auto routes to a model nobody can verify: never on the passing list, even though its smoke test passes.
rm -f "$cache"
FAKE_LIST=auto run_script >"$tmp/stdout" 2>"$tmp/stderr"; st=$?
if [ "$st" = 0 ] && jq -e '.passing | index("ok-model")' "$cache" >/dev/null && ! jq -e '.passing | index("auto")' "$cache" >/dev/null && ! grep -qw auto "$tmp/stdout"
then pass "auto is never on the passing list"
else fail "auto: status $st, cache $(cat "$cache" 2>/dev/null), stdout $(cat "$tmp/stdout")"; fi
# The cache is written to a temp file in its own folder, then moved into place.
mkdir -p "$tmp/mvbin"
printf '#!/bin/bash\nprintf "%%s\\n" "$*" >> "$MV_LOG"\nexec /bin/mv "$@"\n' > "$tmp/mvbin/mv"
chmod +x "$tmp/mvbin/mv"
rm -f "$cache" "$tmp/mv.log"
env MV_LOG="$tmp/mv.log" PATH="$tmp/mvbin:$PATH" LLS_CURSOR_AGENT_BIN="$LLS_CURSOR_AGENT_BIN" bash "$script" >/dev/null 2>"$tmp/stderr"; st=$?
mv_src=$(awk 'END{print $(NF-1)}' "$tmp/mv.log" 2>/dev/null); mv_dst=$(awk 'END{print $NF}' "$tmp/mv.log" 2>/dev/null)
if [ "$st" = 0 ] && [ "$mv_dst" = "$cache" ] && [ "$mv_src" != "$cache" ] && [ "$(dirname "$mv_src")" = "$(dirname "$cache")" ] && [ -s "$cache" ] && [ -z "$(ls "$common" | grep 'lls-cursor-models.json.')" ]
then pass "the cache is written atomically: a temp file in the same folder, then mv"
else fail "atomic cache: status $st, mv log '$(cat "$tmp/mv.log" 2>/dev/null)', stderr $(cat "$tmp/stderr")"; fi
today=$(date -u +%Y-%m-%d)
printf '{"date":"%s","passing":["cached-a","cached-b"],"failing":[]}\n' "$today" > "$cache"
cached=$(run_script --cached 2>"$tmp/stderr") || st=$?
st=${st:-0}
if [ "$st" = 0 ] && printf '%s' "$cached" | grep -q cached-a && printf '%s' "$cached" | grep -q cached-b
then pass "--cached prints a fresh cache"
else fail "--cached fresh: status $st"; fi
old=$(date -u -v-8d +%Y-%m-%d 2>/dev/null || date -u -d '8 days ago' +%Y-%m-%d)
printf '{"date":"%s","passing":["old"],"failing":[]}\n' "$old" > "$cache"
run_script --cached >"$tmp/stdout" 2>"$tmp/stderr" || st=$?
if [ "${st:-0}" = 3 ] && grep -qi stale "$tmp/stderr"
then pass "--cached refuses a stale cache with exit 3"
else fail "--cached stale: got ${st:-0}: $(cat "$tmp/stderr")"; fi
[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
