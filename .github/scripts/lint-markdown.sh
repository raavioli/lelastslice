#!/bin/bash
# lint-markdown.sh: run markdownlint-cli2 and, when the linter exited 0
# or 1, fail a non empty file list that reports "Linting: 0 files", or
# that reports no "Linting: " line at all.
# Those refusals exit 3. A missing step name is a wrapper refusal and
# exits 3. Any other status is the linter's own and is passed through
# with its output, even when that output contains "Linting: 0 files"
# (v0.24.0: 0 clean, 1 lint errors, 2 an unparseable config, which
# exits before it prints "Linting:").
# markdownlint-cli2 v0.24.0 prints that line (pluralize in
# markdownlint-cli2.mjs) unless progress is off (noProgress or --format).
# An empty file list is not an error: no Markdown was given. The message
# names the step the caller passed. CI, ci-local and pre-commit share this.
# Usage: lint-markdown.sh <step> [arguments for markdownlint-cli2...]
# Test: bash .github/scripts/lint-markdown.test.sh
set -u
step=${1:-}
if [ -z "$step" ]; then
  echo "lint-markdown: missing step name" >&2
  exit 3 # // rule: missing-step-exits-3
fi
shift
if [ "$#" -eq 0 ]; then
  exit 0
fi
refuse() {
  echo "lint-markdown: $step $1" >&2
  exit 3 # // rule: wrapper-refusal-exits-3
}
out=$(markdownlint-cli2 "$@" 2>&1) && rc=0 || rc=$?
[ -n "$out" ] && printf '%s\n' "$out"
# A status other than 0 or 1 is the linter's own (v0.24.0: 2 is an
# unparseable config, printed before any Linting line). Pass it through,
# even when the output contains "Linting: 0 files".
if [ "$rc" -eq 0 ] || [ "$rc" -eq 1 ]; then
  if printf '%s\n' "$out" | grep -qx 'Linting: 0 files'; then # // rule: zero-files-fails
    refuse "linted 0 files from a non empty list"
  fi
  if ! printf '%s\n' "$out" | grep -q '^Linting: '; then # // rule: linting-line-required
    refuse "produced no Linting line for a non empty list"
  fi
fi
exit "$rc"
