#!/usr/bin/env bash
# Tests for grok-review.sh against a stub cursor-agent (no network).
# Run: bash .claude/skills/lls-grok-review/grok-review.test.sh
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
script="$here/grok-review.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fails=0
check() { if eval "$2"; then echo "pass: $1"; else echo "FAIL: $1"; fails=$((fails + 1)); fi; }

# Stub: logs its arguments; answers by STUB_SMOKE and STUB_RUN.
stub="$tmp/cursor-agent"
cat >"$stub" <<'EOF'
#!/usr/bin/env bash
if [[ "$1" == "--list-models" ]]; then echo "$*" >>"$STUB_LOG"; else echo "${*:1:$#-1}" >>"$STUB_LOG"; fi
if [[ "$1" == "--list-models" ]]; then
  printf '%s\n' 'grok-4.7-xhigh - Grok 4.7 Extra High' \
    'grok-4.10-xhigh-fast - Grok 4.10 Extra High Fast' 'grok-4.10-xhigh - Grok 4.10 Extra High' \
    'grok-4.8-xhigh - Grok 4.8 Extra High' \
    'cursor-grok-4.6-xhigh - Grok 4.6 Extra High' \
    'grok-4.8-high - Grok 4.8 High'
  exit 0
fi
prompt="${*: -1}"
if [[ "$prompt" == "Reply with the single word OK." ]]; then
  printf '{"is_error":false,"result":"%s"}\n' "$STUB_SMOKE"
  exit 0
fi
printf '%s' "$prompt" >"$STUB_PROMPT"
if [[ "$STUB_RUN" == "error" ]]; then
  echo '{"is_error":true,"result":""}'
  exit 1
fi
echo '{"is_error":false,"result":"## Findings\nnone","duration_ms":12345,"usage":{"inputTokens":111,"outputTokens":222,"cacheReadTokens":333,"reasoningTokens":44}}'
EOF
chmod +x "$stub"

brief="$tmp/brief.md"
echo "Review the story." >"$brief"
export CURSOR_AGENT="$stub" GROK_WORKSPACE="$tmp" STUB_LOG="$tmp/args.log" STUB_PROMPT="$tmp/prompt.txt"
export JEV_MCP_CMD="node $here/jev-stub-server.mjs" STUB_JEV_LOG="$tmp/jev.log"

# Good run.
STUB_SMOKE=OK STUB_RUN=good bash "$script" "$brief" "$tmp/good" "4b review 1" >"$tmp/good.row" 2>"$tmp/good.stderr"
rc=$?
check "good run exits 0" '[[ $rc -eq 0 ]]'
check "picks grok-4.10-xhigh by version, not fast, not 4.8, not cursor-grok-4.6" 'grep -q "^model: grok-4.10-xhigh$" "$tmp/good.stderr"'
check "every model call passes --mode ask and --model grok-4.10-xhigh" \
  '[[ $(grep -vc -- "--list-models" "$tmp/args.log") -eq 2 && $(grep -c -- "--mode ask .*--model grok-4.10-xhigh" "$tmp/args.log") -eq 2 ]]'
check ".md holds the result" '[[ "$(cat "$tmp/good.md")" == "$(printf "## Findings\nnone")" ]]'
check ".done written" '[[ -s "$tmp/good.done" ]]'
check "ledger row has label, model and 4 token counts" \
  'grep -q "^| 4b review 1 | cursor-agent, grok-4.10-xhigh | .* | 12.345 s | Grok: 111 in, 333 cache read, 222 out (44 reasoning) |$" "$tmp/good.row"'

check "every cursor-agent call passes --approve-mcps" \
  '[[ $(grep -v -- "--list-models" "$tmp/args.log" | grep -vc -- "--approve-mcps") -eq 0 ]]'
ctx='Check any fact about a library, framework, API or command line tool with the context7 MCP tools before you state it.'
check "review prompt starts with the context7 line, then the brief" \
  '[[ "$(head -1 "$tmp/prompt.txt")" == "$ctx" && "$(tail -1 "$tmp/prompt.txt")" == "Review the story." ]]'
check "jev gets the default claims and the .md as evidence" \
  'grep -q "^Every finding is labelled high, medium or low.$" "$tmp/jev.log" && grep -q "^The review states plainly whether any high or medium finding remains.$" "$tmp/jev.log" && grep -q "good.md$" "$tmp/jev.log"'
check "no brief claims without a .claims file" '! grep -q "Extra claim" "$tmp/jev.log"'

# Brief claims file adds claims.
printf 'Extra claim A.\n' >"$tmp/brief.md.claims"
: >"$tmp/jev.log"
STUB_SMOKE=OK STUB_RUN=good bash "$script" "$brief" "$tmp/bc" >/dev/null 2>&1
check "BRIEF.claims lines are added to the claims" 'grep -q "^Extra claim A.$" "$tmp/jev.log"'
rm -f "$tmp/brief.md.claims"

# Jev says not supported.
STUB_JEV=notsup STUB_SMOKE=OK STUB_RUN=good bash "$script" "$brief" "$tmp/ns" >/dev/null 2>"$tmp/ns.stderr"
rc=$?
check "unsupported claims exit 5" '[[ $rc -eq 5 ]]'
check "unsupported claims write no .done" '[[ ! -e "$tmp/ns.done" ]]'
check "unsupported claims write .jev.txt and print the failing claims" \
  'grep -q "^contradicted" "$tmp/ns.jev.txt" && grep -q "^contradicted" "$tmp/ns.stderr"'

# Jev key missing: skip and go on.
STUB_JEV=nokey STUB_SMOKE=OK STUB_RUN=good bash "$script" "$brief" "$tmp/nk" >"$tmp/nk.row" 2>"$tmp/nk.stderr"
rc=$?
check "missing key exits 0" '[[ $rc -eq 0 ]]'
check "missing key prints the skip line on stderr" 'grep -q "^jev: skipped, TYPESAFE_API_KEY not set" "$tmp/nk.stderr"'
check "missing key still writes .done and the ledger row" '[[ -s "$tmp/nk.done" ]] && grep -q "^| nk |" "$tmp/nk.row"'

# Jev server fails.
STUB_JEV=exit STUB_SMOKE=OK STUB_RUN=good bash "$script" "$brief" "$tmp/jf" >/dev/null 2>"$tmp/jf.stderr"
rc=$?
check "jev failure exits 5 with a reason" '[[ $rc -eq 5 ]] && grep -q "jev" "$tmp/jf.stderr"'
check "jev failure writes no .done" '[[ ! -e "$tmp/jf.done" ]]'

# Wrong smoke answer.
: >"$STUB_LOG"
STUB_SMOKE=nope STUB_RUN=good bash "$script" "$brief" "$tmp/smoke" >/dev/null 2>&1
rc=$?
check "wrong smoke answer exits 3" '[[ $rc -eq 3 ]]'
check "wrong smoke answer writes no .md" '[[ ! -e "$tmp/smoke.md" ]]'

# Run that reports an error.
STUB_SMOKE=OK STUB_RUN=error bash "$script" "$brief" "$tmp/err" >/dev/null 2>&1
rc=$?
check "is_error run exits 4" '[[ $rc -eq 4 ]]'
check "is_error run writes no .md and no .done" '[[ ! -e "$tmp/err.md" && ! -e "$tmp/err.done" ]]'

# Missing brief.
bash "$script" "$tmp/none.md" "$tmp/none" >/dev/null 2>&1
rc=$?
check "missing brief exits 2" '[[ $rc -eq 2 ]]'

echo "failures: $fails"
[[ $fails -eq 0 ]]
