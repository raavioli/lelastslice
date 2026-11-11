#!/usr/bin/env bash
# Fail when a uses: in a workflow (*.yml or *.yaml) is not pinned to a 40 hex
# commit SHA, naming the file and line. A tag can be moved to other code; a
# commit cannot. Local actions (uses: ./...) are exempt. The workflow is parsed
# with yq (mikefarah, as ci-local.test.sh uses), so every uses key counts
# wherever YAML puts it: a step, a job level reusable workflow call, a flow
# mapping, a quoted key, a value on the next line. A file yq cannot parse fails
# the check. LLS-5.15.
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
command -v yq >/dev/null || { echo "pin-check: yq is required and was not found" >&2; exit 2; }
bad=0
for f in "${files[@]}"; do
  # "<line> <value>" for every uses value in the file, at any depth. Aliases
  # are expanded first, and a value that is not a plain string (a custom or
  # binary tag) is reported as such, so it fails instead of being skipped.
  if ! refs=$(yq 'explode(.) | .. | select(tag == "!!map") | select(has("uses")) | .uses | (line | tostring) + " " + (select(tag == "!!str") // ("not-a-plain-string:" + tag))' "$f" 2>&1); then
    echo "pin-check: $f: yq cannot parse this file: $refs" >&2
    bad=$((bad + 1))
    continue
  fi
  [ -n "$refs" ] || continue
  while IFS=' ' read -r n ref; do
    case "$ref" in ./*) continue ;; esac
    if ! [[ "$ref" =~ @[0-9a-f]{40}$ ]]; then
      echo "pin-check: $f:$n: not pinned to a 40 hex commit SHA: $ref" >&2
      bad=$((bad + 1))
    fi
  done <<<"$refs"
done
if [ "$bad" != 0 ]; then
  echo "pin-check: $bad unpinned uses:" >&2
  exit 1
fi
echo "pin-check: every uses: is pinned"
