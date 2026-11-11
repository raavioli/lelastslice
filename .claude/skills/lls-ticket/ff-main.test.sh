#!/bin/bash
# Test for ff-main.sh (LLS-33): it brings the main checkout to origin/main
# after a merge, and refuses, changing nothing, when that checkout is dirty
# or not on main. Builds a bare remote, a clone that plays the main checkout,
# and a second clone that pushes the "merge".
# Run: bash .claude/skills/lls-ticket/ff-main.test.sh
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
script=$here/ff-main.sh
fails=0
T=$(mktemp -d "${TMPDIR:-/tmp}/ff-main-test.XXXX")
trap 'rm -rf "$T"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
G=(git -c user.email=t@t -c user.name=t -c init.defaultBranch=main)

# world <name>: a bare remote, the main checkout at $T/<name>/main, and a
# pusher clone; origin/main then moves one commit ahead of the checkout.
world() {
  local w=$T/$1
  mkdir -p "$w"
  "${G[@]}" init -q --bare "$w/remote.git"
  "${G[@]}" clone -q "$w/remote.git" "$w/main" 2>/dev/null
  echo one >"$w/main/a.txt"; echo one >"$w/main/b.txt"
  "${G[@]}" -C "$w/main" add a.txt b.txt
  "${G[@]}" -C "$w/main" commit -q -m one
  "${G[@]}" -C "$w/main" push -q origin main 2>/dev/null
  "${G[@]}" clone -q "$w/remote.git" "$w/pusher" 2>/dev/null
  echo two >>"$w/pusher/a.txt"
  "${G[@]}" -C "$w/pusher" commit -q -am two
  "${G[@]}" -C "$w/pusher" push -q origin main 2>/dev/null
  # the checkout has not fetched yet, so it lags without knowing
}
head_of() { git -C "$1" rev-parse HEAD; }
remote_main() { git -C "$1/remote.git" rev-parse refs/heads/main; }

# run <script> <dir>: the script's exit code, output kept in $out
run() { out=$(cd "$2" && bash "$1" 2>&1); return $?; }

ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; [ -n "${2:-}" ] && printf '%s\n' "$2" | sed 's/^/      /'; fails=$((fails + 1)); }

# lagging <script> <name>: 0 when a lagging, clean main checkout reaches origin/main
lagging() {
  world "$2"; local w=$T/$2 st=0
  run "$1" "$w/main" || st=$?
  [ "$st" -eq 0 ] && [ "$(head_of "$w/main")" = "$(remote_main "$w")" ]
}
# dirty_refused <script> <name>: 0 when a dirty checkout is left untouched
# with a non zero exit. The dirty file is not one the incoming commit
# changes, so a bare ff-only merge would go ahead; only the check stops it.
dirty_refused() {
  world "$2"; local w=$T/$2 before st=0
  before=$(head_of "$w/main")
  echo local >>"$w/main/b.txt"
  run "$1" "$w/main" || st=$?
  [ "$st" -ne 0 ] && [ "$(head_of "$w/main")" = "$before" ] && [ "$(cat "$w/main/b.txt")" = "$(printf 'one\nlocal')" ]
}

if lagging "$script" lag; then ok "a lagging main checkout reaches origin/main"; else bad "a lagging main checkout reaches origin/main" "$out"; fi

if dirty_refused "$script" dirty; then ok "a dirty main checkout is left untouched, with a non zero exit"; else bad "a dirty main checkout is left untouched, with a non zero exit" "$out"; fi

# an untracked file counts as dirty too
world untracked; w=$T/untracked; before=$(head_of "$w/main"); echo x >"$w/main/new.txt"; st=0
run "$script" "$w/main" || st=$?
if [ "$st" -ne 0 ] && [ "$(head_of "$w/main")" = "$before" ]; then ok "an untracked file makes it refuse"; else bad "an untracked file makes it refuse" "$out"; fi

# not on main: refused, and the branch is not moved
world branch; w=$T/branch; "${G[@]}" -C "$w/main" switch -q -c topic; before=$(head_of "$w/main"); st=0
run "$script" "$w/main" || st=$?
if [ "$st" -ne 0 ] && [ "$(head_of "$w/main")" = "$before" ] && [ "$(git -C "$w/main" branch --show-current)" = topic ]; then ok "a main checkout on another branch is refused"; else bad "a main checkout on another branch is refused" "$out"; fi

# called from a linked worktree, it still brings the primary checkout up
world linked; w=$T/linked
"${G[@]}" -C "$w/main" worktree add -q -b lane "$w/lane" 2>/dev/null; st=0
run "$script" "$w/lane" || st=$?
if [ "$st" -eq 0 ] && [ "$(head_of "$w/main")" = "$(remote_main "$w")" ] && [ "$(git -C "$w/lane" branch --show-current)" = lane ]; then ok "run from a linked worktree it fast forwards the primary checkout"; else bad "run from a linked worktree it fast forwards the primary checkout" "$out"; fi

# already current: exit 0, nothing to do
st=0; run "$script" "$w/main" || st=$?
if [ "$st" -eq 0 ]; then ok "an up to date main checkout is a success"; else bad "an up to date main checkout is a success" "$out"; fi

# Control: with the dirty check broken, the dirty case must be caught as a
# failure. The copy must differ from the real script, or nothing was tested.
mutant=$T/ff-main-no-dirty-check.sh
sed 's/if \[ -n "\$dirty" \]/if false/' "$script" >"$mutant"
if cmp -s "$script" "$mutant"; then
  bad "control: the dirty check was not broken in the copy, nothing was tested"
elif dirty_refused "$mutant" mutant; then
  bad "control: with the dirty check broken the dirty case still passes"
else
  ok "control: with the dirty check broken, the dirty case fails"
fi
# And the same copy still passes the lagging case, so the control breaks only that check.
if lagging "$mutant" mutant2; then ok "control: the broken copy still fast forwards a clean checkout"; else bad "control: the broken copy fails the clean case too" "$out"; fi

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
