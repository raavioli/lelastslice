#!/bin/bash
# cursor-models: list Cursor CLI models (non claude-), smoke test each, and cache passing ids (LLS-113).
# Usage: cursor-models.sh [--cached]
# With --cached, print the cached passing list when the cache is under seven days old; else exit 3.
# Env LLS_CURSOR_AGENT_BIN overrides the CLI path (default $HOME/.local/bin/agent).
# Cache file: lls-cursor-models.json in this clone's git common dir.
# Test: bash .claude/bin/cursor-models.test.sh
set -euo pipefail
command -v jq >/dev/null || { echo "cursor-models: jq is required and was not found" >&2; exit 2; }

agent_bin="${LLS_CURSOR_AGENT_BIN:-$HOME/.local/bin/agent}"
prompt='Reply with the single word OK.'
cached_only=0
[ "${1:-}" = --cached ] && cached_only=1

here=$(cd "$(dirname "$0")" && pwd -P)
common_of() {
  local c
  c=$(git -C "$1" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || return 1
  (cd "$c" && pwd -P)
}
my_common=$(common_of "$here") || { echo "cursor-models: $here is not inside a git repo" >&2; exit 2; }
cache="$my_common/lls-cursor-models.json"

cache_age_ok() {
  local d today
  d=$(jq -r '.date // empty' "$cache" 2>/dev/null) || return 1
  [ -n "$d" ] || return 1
  today=$(date -u +%Y-%m-%d)
  if [ "$d" = "$today" ]; then return 0; fi
  if date -u -j -f '%Y-%m-%d' "$d" +%s >/dev/null 2>&1; then
    local ds now_s age
    ds=$(date -u -j -f '%Y-%m-%d' "$d" +%s)
    now_s=$(date -u -j -f '%Y-%m-%d' "$today" +%s)
    age=$(( (now_s - ds) / 86400 ))
    [ "$age" -lt 7 ]
    return
  fi
  local ds now_s age
  ds=$(date -u -d "$d" +%s 2>/dev/null) || return 1
  now_s=$(date -u -d "$today" +%s)
  age=$(( (now_s - ds) / 86400 ))
  [ "$age" -lt 7 ]
}

if [ "$cached_only" = 1 ]; then
  [ -f "$cache" ] || { echo "cursor-models: no cache at $cache (stale)" >&2; exit 3; }  # // rule: cached-needs-file
  cache_age_ok || { echo "cursor-models: cache at $cache is older than seven days (stale); run bash .claude/bin/cursor-models.sh" >&2; exit 3; }  # // rule: cached-fresh-seven-days
  jq -r '.passing[]?' "$cache"
  exit 0
fi

[ -x "$agent_bin" ] || { echo "cursor-models: cursor CLI not found at $agent_bin" >&2; exit 2; }

list_raw=$("$agent_bin" --list-models 2>/dev/null) || {
  echo "cursor-models: --list-models failed" >&2
  exit 2
}
models=()
while IFS= read -r line; do
  [ -n "$line" ] && models+=("$line")
done < <(
  printf '%s' "$list_raw" | jq -r 'if type == "array" then .[] | if type == "string" then . else .id // .model // empty end elif type == "object" then .models[]? | .id // .model // . else empty end' 2>/dev/null 
    | grep -v '^$' || true
)
if [ "${#models[@]}" -eq 0 ]; then
  # Text form: a header line, a blank line, then "<id> - <label>" lines. Only those lines are models.
  while IFS= read -r line; do
    if [[ $line =~ ^([a-z0-9.-]+)\ -\ .+ ]]; then models+=("${BASH_REMATCH[1]}"); fi
  done < <(printf '%s\n' "$list_raw")
fi

if [ "${#models[@]}" -eq 0 ]; then
  echo "cursor-models: no models were parsed from $agent_bin --list-models; the cache is left as it was" >&2  # // rule: zero-models-fails
  exit 1
fi

smoke() { # <model> <mode>
  local m=$1 mode=$2 out st errf
  errf=$(mktemp "${TMPDIR:-/tmp}/cursor-smoke-err.XXXXXX")
  out=$("$agent_bin" -p --trust --model "$m" --mode "$mode" --output-format json "$prompt" 2>"$errf") || st=$?
  st=${st:-0}
  if [ "$st" -ne 0 ]; then
    head -n 1 "$errf"
    rm -f "$errf"
    return 1
  fi
  rm -f "$errf"
  if printf '%s' "$out" | jq -e '.result | test("OK")' >/dev/null 2>&1; then return 0; fi
  if printf '%s' "$out" | grep -q OK; then return 0; fi
  printf '%s' 'response lacked OK'
  return 1
}

passing=()
failing_json='[]'
today=$(date -u +%Y-%m-%d)

for m in "${models[@]}"; do
  [[ $m == claude-* ]] && continue  # // rule: drop-claude-models
  [ "$m" = auto ] && continue  # // rule: never-pass-auto (auto routes to a model nobody can verify)
  err_file=$(mktemp "${TMPDIR:-/tmp}/cursor-smoke.XXXXXX")
  err=$(mktemp "${TMPDIR:-/tmp}/cursor-smoke-err.XXXXXX")
  rm -f "$err_file"
  ok=1
  smoke "$m" ask >"$err_file" 2>"$err" || ok=0  # // rule: smoke-in-ask-mode-only
  if [ "$ok" = 1 ]; then
    passing+=("$m")
  else
    msg=$(head -n 1 "$err")
    [ -z "$msg" ] && msg=$(cat "$err_file" 2>/dev/null | head -n 1)
    [ -z "$msg" ] && msg="smoke test failed"
    failing_json=$(printf '%s' "$failing_json" | jq --arg id "$m" --arg e "$msg" '. + [{id:$id,error:$e}]')
  fi
  rm -f "$err_file" "$err"
done

cache_tmp=$(mktemp "$cache.XXXXXX")
trap 'rm -f "$cache_tmp"' EXIT
jq -n --arg date "$today" --argjson fail "$failing_json" \
  --arg pass "$(printf '%s\n' ${passing[@]+"${passing[@]}"} | jq -R 'select(. != "")' | jq -s .)" \
  '{date:$date, passing: ($pass | fromjson), failing: $fail}' > "$cache_tmp"
mv "$cache_tmp" "$cache"  # // rule: cache-written-atomically

printf 'model\tstatus\n'
for m in "${models[@]}"; do
  [[ $m == claude-* ]] && continue
  [ "$m" = auto ] && continue
  if printf '%s\n' ${passing[@]+"${passing[@]}"} | grep -qxF "$m"; then
    printf '%s\tpass\n' "$m"
  else
    case $m in
      claude-*) ;;
      *) printf '%s\tfail\n' "$m" ;;
    esac
  fi
done