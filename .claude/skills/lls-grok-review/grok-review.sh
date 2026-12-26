#!/usr/bin/env bash
# grok-review.sh: one Grok review through cursor-agent, end to end.
# Usage: grok-review.sh <brief.md> <out-prefix> [ledger-label]
# Picks the top Grok model, smoke tests it, runs the brief read only
# (--mode ask; plan mode prints nothing), writes <out>.json .err .md .done
# and prints one cost-ledger row. Exits non zero on any failure:
# 2 bad input or no model, 3 smoke test, 4 the run itself, 5 the Jev gate.
# ask() passes --approve-mcps so cursor-agent loads MCP servers; the review
# prompt opens with a line telling the reviewer to use context7 for library
# facts. After <out>.md is written, jev-verify.mjs checks it against
# default-claims.txt plus the lines of <brief>.claims when that file exists:
# supported or key missing (skip line on stderr) goes on; unsupported writes
# <out>.jev.txt, no .done, exit 5; a Jev failure exits 5 with the reason.
# Tests: grok-review.test.sh beside this file.
set -euo pipefail

CA="${CURSOR_AGENT:-$HOME/.local/bin/cursor-agent}"
brief="${1:?brief}"; out="${2:?out-prefix}"; label="${3:-$(basename "$out")}"
[[ -s "$brief" ]] || { echo "brief missing or empty: $brief" >&2; exit 2; }
WS="${GROK_WORKSPACE:-$(git rev-parse --show-toplevel)}"

# Top model: highest version of (cursor-)grok-<v>-xhigh, never a -fast one.
model="${GROK_MODEL:-$("$CA" --list-models | awk '{print $1}' \
  | sed -nE 's/^((cursor-)?grok-([0-9.]+)-xhigh)$/\3 \1/p' \
  | sort -V -k1,1 | tail -1 | cut -d' ' -f2)}"
[[ -n "$model" ]] || { echo "no grok xhigh model listed" >&2; exit 2; }
echo "model: $model" >&2

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

ask() { "$CA" --print --mode ask --approve-mcps --output-format json \
  --model "$model" --workspace "$WS" "$1"; }

smoke=$(ask 'Reply with the single word OK.' 2>/dev/null) \
  || { echo "smoke test did not run" >&2; exit 3; }
jq -e '.is_error == false and (.result | test("OK"))' <<<"$smoke" >/dev/null 2>&1 \
  || { echo "smoke test answer wrong: $smoke" >&2; exit 3; }

CONTEXT7_LINE='Check any fact about a library, framework, API or command line tool with the context7 MCP tools before you state it.'
start=$(date '+%H:%M')
ask "$(printf '%s\n%s' "$CONTEXT7_LINE" "$(cat "$brief")")" >"$out.json" 2>"$out.err" || true
end=$(date '+%Y-%m-%d %H:%M:%S %Z')
jq -e '.is_error == false and (.result | length > 0)' "$out.json" >/dev/null 2>&1 \
  || { echo "run failed: see $out.json and $out.err" >&2; exit 4; }
jq -r .result "$out.json" >"$out.md"

claims="$(mktemp)"; trap 'rm -f "$claims"' EXIT
cat "$here/default-claims.txt" >"$claims"
[[ -f "$brief.claims" ]] && cat "$brief.claims" >>"$claims"
jev_rc=0
node "$here/jev-verify.mjs" "$out.md" "$claims" >"$out.jev.txt" 2>"$out.jev.err" || jev_rc=$?
case $jev_rc in
  0) rm -f "$out.jev.txt" "$out.jev.err" ;;
  7) rm -f "$out.jev.txt" "$out.jev.err"; echo "jev: skipped, TYPESAFE_API_KEY not set" >&2 ;;
  6) rm -f "$out.jev.err"; echo "jev: claims not supported, see $out.jev.txt" >&2
     grep -v '^supported ' "$out.jev.txt" >&2 || true; exit 5 ;;
  *) echo "jev: gate failed (exit $jev_rc): $(cat "$out.jev.err" "$out.jev.txt" 2>/dev/null)" >&2
     rm -f "$out.jev.txt" "$out.jev.err"; exit 5 ;;
esac
echo "$end" >"$out.done"
jq -r --arg l "$label" --arg m "$model" --arg s "$start" --arg e "${end:11:5}" \
  '"| \($l) | cursor-agent, \($m) | \($s) | \($e) | \(.duration_ms/1000) s | Grok: \(.usage.inputTokens) in, \(.usage.cacheReadTokens) cache read, \(.usage.outputTokens) out (\(.usage.reasoningTokens) reasoning) |"' \
  "$out.json"
