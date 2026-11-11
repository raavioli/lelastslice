#!/usr/bin/env bash
# Fail when a uses: in a workflow is not pinned to a 40 hex commit SHA, naming
# the file and line. A tag can be moved to other code; a commit cannot. Local
# actions (uses: ./...) are exempt. LLS-5.15.
# Usage: bash .github/scripts/pin-check.sh [WORKFLOW_DIR]   (default .github/workflows)
# Test:  bash .github/scripts/pin-check.test.sh
set -euo pipefail
DIR=${1:-"$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/workflows"}
files=()
for f in "$DIR"/*.yml; do [ -f "$f" ] && files+=("$f"); done
if [ "${#files[@]}" = 0 ]; then
  echo "pin-check: no workflow files in $DIR" >&2
  exit 2
fi
bad=0
for f in "${files[@]}"; do
  n=0
  while IFS= read -r line || [ -n "$line" ]; do
    n=$((n + 1))
    # a uses: key, as a list item or a plain key, not inside a comment
    if [[ "$line" =~ ^[[:space:]]*(-[[:space:]]+)?uses:[[:space:]]*([^[:space:]#]+) ]]; then
      ref=${BASH_REMATCH[2]}
      case "$ref" in ./*) continue ;; esac
      if ! [[ "$ref" =~ @[0-9a-f]{40}$ ]]; then
        echo "pin-check: $f:$n: not pinned to a 40 hex commit SHA: $ref" >&2
        bad=$((bad + 1))
      fi
    fi
  done <"$f"
done
if [ "$bad" != 0 ]; then
  echo "pin-check: $bad unpinned uses:" >&2
  exit 1
fi
echo "pin-check: every uses: is pinned"
