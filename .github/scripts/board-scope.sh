#!/usr/bin/env bash
# Fails when the branch is a board/ branch and it changes any path outside
# backlog/ compared with origin/main (doc-1 rule 3, LLS-7).
# Usage: bash .github/scripts/board-scope.sh   (run from inside the repo)
# Test: bash .github/scripts/board-scope.test.sh
#
# The workflow starts only when a person starts it (LLS-18.1), on the ref
# they pick, and the runner sets GITHUB_REF_NAME to that branch. Without it
# (a local run) the checked out branch counts. The checkout must hold
# origin/main and enough history to find the merge base (fetch-depth: 0).
set -euo pipefail

branch=${GITHUB_REF_NAME:-$(git branch --show-current)}
case "$branch" in
  board/*) ;;
  *)
    echo "board scope: '${branch:-detached HEAD}' is not a board branch, nothing to check"
    exit 0
    ;;
esac

if ! git rev-parse --verify --quiet origin/main >/dev/null; then
  echo "board scope: origin/main is not in this checkout, cannot compare" >&2
  exit 2
fi

# The merge base, computed first: with none (an orphan branch, a shallow
# checkout) the comparison cannot be made, and that is an error, never a pass.
if ! base=$(git merge-base origin/main HEAD 2>/dev/null) || [ -z "$base" ]; then
  echo "board scope: no merge base between origin/main and HEAD, cannot compare" >&2
  exit 2
fi

# Paths changed since the merge base. No rename detection, so a move lists
# its old path too. NUL separated, so odd file names cannot split. The diff
# goes to a file so its own exit status is checked, not lost in a process
# substitution.
list=$(mktemp)
trap 'rm -f "$list"' EXIT
if ! git diff --name-only --no-renames -z "$base" HEAD >"$list"; then
  echo "board scope: git diff failed, cannot compare" >&2
  exit 2
fi
outside=()
while IFS= read -r -d '' path; do
  case "$path" in
    backlog/*) ;;
    *) outside+=("$path") ;;
  esac
done <"$list"

if [ "${#outside[@]}" -gt 0 ]; then
  echo "board scope: $branch changes paths outside backlog/:" >&2
  printf '  %s\n' "${outside[@]}" >&2
  exit 1
fi
echo "board scope: $branch changes only backlog/ paths"
