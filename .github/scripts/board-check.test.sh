#!/usr/bin/env bash
# Tests for board-check.mjs. Each case copies the real board into a scratch
# repo, breaks one thing, and asserts the check fails for that reason. The
# first case asserts the real board passes.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
check="$here/board-check.mjs"
failures=0

# A scratch repo holding a copy of the board and the lint configs.
scratch() {
  local dir
  dir=$(mktemp -d)
  cp -R "$root/backlog" "$dir/backlog"
  cp "$root/.markdownlint.jsonc" "$dir/.markdownlint.jsonc"
  git -C "$dir" init -q
  printf '%s\n' "$dir"
}

# The first task file whose name starts with the given id prefix.
task_file() {
  local dir=$1 prefix=$2
  local f
  for f in "$dir/backlog/tasks/$prefix - "*.md; do
    printf '%s\n' "$f"
    return 0
  done
  return 1
}

# expect <name> <pass|fail> <text the output must hold> <dir>
expect() {
  local name=$1 want=$2 text=$3 dir=$4
  local out status=0
  out=$(node "$check" "$dir" 2>&1) || status=$?
  rm -rf "$dir"
  if [ "$want" = pass ] && [ "$status" -ne 0 ]; then
    echo "FAIL  $name: expected a pass, got exit $status"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  elif [ "$want" = fail ] && [ "$status" -eq 0 ]; then
    echo "FAIL  $name: expected a failure, got exit 0"
    failures=$((failures + 1))
  elif ! printf '%s' "$out" | grep -qF -- "$text"; then
    echo "FAIL  $name: output does not mention '$text'"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    $name"
  fi
}

dir=$(scratch)
expect "the real board passes" pass "board check passed" "$dir"

dir=$(scratch)
printf '\n#### a heading that skips levels\n' >>"$(task_file "$dir" lls-1)"
expect "a lint error fails" fail "markdownlint" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-2)
cp "$f" "$dir/backlog/tasks/lls-2 - a-copy.md"
expect "a duplicate id fails" fail "backlog doctor" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-2)
sed -i.bak 's/^status: To Do$/status: Bogus/' "$f" && rm "$f.bak"
expect "an unknown status fails" fail "LLS-2 has status 'Bogus'" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-2)
sed -i.bak 's/^  - LLS-1$/  - LLS-99/' "$f" && rm "$f.bak"
expect "a dependency on a missing ticket fails" fail "LLS-2 depends on LLS-99" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-5.1)
sed -i.bak 's/^parent_task_id: LLS-5$/parent_task_id: LLS-98/' "$f" && rm "$f.bak"
expect "a missing parent fails" fail "LLS-5.1 has parent LLS-98" "$dir"

# The board holds code tickets only (doc-1): an open non epic ticket needs an
# area label, and no open ticket carries founder, decision or review.
dir=$(scratch)
f=$(task_file "$dir" lls-2)
perl -0pi -e 's/labels:\n  - web\n  - server\n/labels: []\n/' "$f"
grep -q '^labels: \[\]$' "$f" || { echo "FAIL  the unlabelled case was not built"; failures=$((failures + 1)); }
expect "an open ticket with no area label fails" fail "LLS-2 has no area label" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-2)
perl -0pi -e 's/labels:\n  - web\n  - server\n/labels:\n  - process\n/' "$f"
expect "an open ticket with only a non area label fails" fail "LLS-2 has no area label" "$dir"

for label in founder decision review; do
  dir=$(scratch)
  f=$(task_file "$dir" lls-2)
  perl -0pi -e "s/  - server\n/  - server\n  - $label\n/" "$f"
  grep -q "^  - $label\$" "$f" || { echo "FAIL  the $label case was not built"; failures=$((failures + 1)); }
  expect "an open ticket labelled $label fails" fail "LLS-2 carries the $label label" "$dir"
done

dir=$(scratch)
f=$(task_file "$dir" lls-2)
sed -i.bak 's/^status: To Do$/status: Done/' "$f" && rm "$f.bak"
perl -0pi -e 's/labels:\n  - web\n  - server\n/labels:\n  - founder\n/' "$f"
expect "a Done ticket is exempt from the label rules" pass "board check passed" "$dir"

dir=$(scratch)
f=$(task_file "$dir" lls-5)
grep -q '^labels: \[\]$' "$f" || { echo "FAIL  the epic is not unlabelled, the control is vacuous"; failures=$((failures + 1)); }
expect "an open epic with no label passes" pass "board check passed" "$dir"

if [ "$failures" -ne 0 ]; then
  echo "$failures failed"
  exit 1
fi
echo "all passed"
