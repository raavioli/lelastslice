#!/usr/bin/env bash
# Fail when a uses: in a workflow (*.yml or *.yaml, anywhere on a line, flow
# mappings too) is not pinned to a 40 hex commit SHA, naming
# the file and line. A tag can be moved to other code; a commit cannot. Local
# actions (uses: ./...) are exempt. LLS-5.15.
# Usage: bash .github/scripts/pin-check.sh [WORKFLOW_DIR]   (default .github/workflows)
# Test:  bash .github/scripts/pin-check.test.sh
set -euo pipefail
DIR=${1:-"$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/workflows"}
files=()
for f in "$DIR"/*.yml "$DIR"/*.yaml; do [ -f "$f" ] && files+=("$f"); done
if [ "${#files[@]}" = 0 ]; then
  echo "pin-check: no workflow files in $DIR" >&2
  exit 2
fi
bad=0
for f in "${files[@]}"; do
  n=0
  while IFS= read -r line || [ -n "$line" ]; do
    n=$((n + 1))
    # every uses: key on the line, as a list item, a plain key or inside { }; a comment is cut off
    rest=${line%%[[:space:]]#*}
    case "$rest" in "#"*) continue ;; esac
    while [[ "$rest" =~ (^|[^A-Za-z0-9_-])uses:[[:space:]]*[\'\"]?([^][:space:]#,{}\'\"]+) ]]; do
      ref=${BASH_REMATCH[2]}
      rest=${rest#*"${BASH_REMATCH[0]}"}
      case "$ref" in ./*) continue ;; esac
      if ! [[ "$ref" =~ @[0-9a-f]{40}$ ]]; then
        echo "pin-check: $f:$n: not pinned to a 40 hex commit SHA: $ref" >&2
        bad=$((bad + 1))
      fi
    done
  done <"$f"
done
if [ "$bad" != 0 ]; then
  echo "pin-check: $bad unpinned uses:" >&2
  exit 1
fi
echo "pin-check: every uses: is pinned"
