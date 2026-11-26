#!/usr/bin/env bash
# Tests for board-scope.sh (LLS-7). Each case builds a scratch repo whose
# origin/main is its first commit, branches off it, changes some paths, and
# asserts the exit code and the message.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
script="$here/board-scope.sh"
failures=0
unset GITHUB_REF_NAME

# A scratch repo with one commit on main, and refs/remotes/origin/main at it.
scratch() {
  local dir
  dir=$(mktemp -d)
  git -C "$dir" init -q -b main
  mkdir -p "$dir/backlog"
  echo base >"$dir/README.md"
  echo base >"$dir/backlog/a.md"
  git -C "$dir" add -A
  git -C "$dir" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m base
  git -C "$dir" update-ref refs/remotes/origin/main HEAD
  printf '%s\n' "$dir"
}

# change <dir> <branch> <file>...: a branch off main with one commit that
# writes each file, creating folders as needed.
change() {
  local dir=$1 branch=$2 f
  shift 2
  git -C "$dir" switch -q -c "$branch"
  for f in "$@"; do
    mkdir -p "$dir/$(dirname "$f")"
    echo changed >"$dir/$f"
  done
  git -C "$dir" add -A
  git -C "$dir" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m change
}

# expect <name> <pass|fail> <text the output must hold> <dir> [env...]
expect() {
  local name=$1 want=$2 text=$3 dir=$4 out status=0
  shift 4
  out=$(cd "$dir" && env "$@" bash "$script" 2>&1) || status=$?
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
change "$dir" board/lls-1 backlog/tasks/new.md
expect "a board branch touching only backlog passes" pass "only backlog/" "$dir"

dir=$(scratch)
change "$dir" board/lls-1 backlog/tasks/new.md README.md
expect "a board branch touching README fails" fail "README.md" "$dir"

dir=$(scratch)
change "$dir" feature/x README.md
expect "a non board branch touching README passes" pass "not a board branch" "$dir"

dir=$(scratch)
change "$dir" board/lls-1 backlog-extra/file.md
expect "a folder that only starts with backlog fails" fail "backlog-extra/file.md" "$dir"

dir=$(scratch)
change "$dir" board/lls-1 backlog/tasks/new.md
git -C "$dir" rm -q README.md
git -C "$dir" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m delete
expect "a board branch deleting a file outside backlog fails" fail "README.md" "$dir"

dir=$(scratch)
change "$dir" board/lls-1 backlog/tasks/new.md
git -C "$dir" mv README.md backlog/README.md
git -C "$dir" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m move
expect "a board branch moving a file out of the root fails" fail "README.md" "$dir"

# The workflow runs on a ref a person picks, and the runner sets
# GITHUB_REF_NAME to it; a detached checkout must still be judged.
dir=$(scratch)
change "$dir" scratch-name README.md
git -C "$dir" switch -q --detach
expect "GITHUB_REF_NAME names the branch when HEAD is detached" fail "README.md" "$dir" GITHUB_REF_NAME=board/lls-1

dir=$(scratch)
git -C "$dir" update-ref -d refs/remotes/origin/main
change "$dir" board/lls-1 backlog/tasks/new.md
expect "unknown shape: a missing origin/main is an error, not a pass" fail "origin/main" "$dir"

# An orphan branch shares no history with origin/main, so there is no merge
# base. That must fail, never pass because the diff itself failed.
dir=$(scratch)
git -C "$dir" switch -q --orphan board/orphan
echo x >"$dir/code.rs"
git -C "$dir" add code.rs
git -C "$dir" -c user.email=t@t -c user.name=t -c core.hooksPath=/dev/null commit -q -m orphan
expect "unknown shape: an orphan board branch with no merge base is an error, not a pass" fail "no merge base" "$dir"

if [ "$failures" -ne 0 ]; then
  echo "$failures failed"
  exit 1
fi
echo "all passed"
