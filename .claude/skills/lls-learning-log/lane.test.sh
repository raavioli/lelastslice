#!/bin/bash
# Test for lane.sh in a temp git repo with a bare origin. It never touches
# the real repo's branches or worktrees.
# Usage: bash .claude/skills/lls-learning-log/lane.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd) || exit 1
# A failed mktemp must stop the test before anything can be removed.
d=$(mktemp -d "${TMPDIR:-/tmp}/lane-test.XXXXXX") || { echo "lane.test: no temp dir" >&2; exit 1; }
tmp=$(cd "$d" && pwd -P) || exit 1
case "$tmp" in */lane-test.??????) ;; *) echo "lane.test: odd temp dir '$tmp'" >&2; exit 1 ;; esac
# Remove only what this test made: the temp dir itself, or a path under it.
safe_rm() {
  case "$1" in */../*|*/..) echo "lane.test: refusing to remove '$1' (has ..)" >&2; return 1 ;; esac
  case "$1" in "$tmp"|"$tmp"/?*) rm -rf -- "$1" ;; *) echo "lane.test: refusing to remove '$1'" >&2; return 1 ;; esac
}
trap 'safe_rm "$tmp"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
# A nested run of this test is started with --child; an exported LANE_TEST_CHILD means nothing.
child=; [ "${1-}" = --child ] && child=1
unset LANE_TEST_CHILD CLAUDE_CODE_SESSION_ID GIT_DIR GIT_WORK_TREE
# git must never look above the temp dir for a repo, even when TMPDIR is in a checkout.
# A ceiling stops git from moving up INTO it, so it is the temp dir's parent.
export GIT_CEILING_DIRECTORIES="$(dirname "$tmp")"
fails=0
check() {  # <name> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "ok   $1"; else
    echo "FAIL $1"; echo "  expected: $2"; echo "  actual:   $3"; fails=$((fails + 1)); fi
}
has() {  # <name> <text that must be in $out>
  case "$out" in *"$2"*) check "$1" ok ok ;; *) check "$1" "contains '$2'" "$out" ;; esac
}
refused() {  # <name> <rc> <text that must be in $out>: non zero exit, the message, and no success line
  check "$1: exit 1" "1" "$2"
  has "$1: says why" "$3"
  case "$out" in *"lane: /"*) check "$1: no success line" "none" "$out" ;; *) check "$1: no success line" ok ok ;; esac
}

git init -q --bare -b main "$tmp/origin.git"
git clone -q "$tmp/origin.git" "$tmp/proj" 2>/dev/null
cd "$tmp/proj" || exit 1
git checkout -q -b main 2>/dev/null
echo one > f; git add f; git commit -q -m one; git push -q origin main
git -C "$tmp/proj" branch -q --set-upstream-to=origin/main main

id=0123abcd
lane="$tmp/proj/.claude/worktrees/learning-log-$id"

# safe_rm refuses a path with .. even when it resolves inside the temp dir
mkdir -p "$tmp/keepme"
safe_rm "$tmp/keepme/../keepme" 2>/dev/null; rc=$?
check "safe_rm refuses a path with ..: exit 1" "1" "$rc"
check "safe_rm refuses a path with ..: folder kept" "yes" "$([ -d "$tmp/keepme" ] && echo yes || echo no)"
safe_rm "$tmp/keepme/.." 2>/dev/null; rc=$?
check "safe_rm refuses a trailing ..: exit 1" "1" "$rc"
safe_rm "/definitely/not/under/tmp" 2>/dev/null; rc=$?
check "safe_rm refuses a path outside the temp dir" "1" "$rc"

# Runs of this test inside itself. --child stops a child from running them again.
if [ -z "$child" ]; then
  # a run with no usable temp dir removes nothing
  mkdir "$tmp/sandbox"; echo keep > "$tmp/sandbox/sentinel"
  ( cd "$tmp/sandbox" && TMPDIR=/nonexistent bash "$here/lane.test.sh" --child >/dev/null 2>&1 ); rc=$?
  check "no temp dir: test exits non zero" "1" "$rc"
  check "no temp dir: nothing was removed" "keep" "$(cat "$tmp/sandbox/sentinel" 2>&1)"

  # TMPDIR inside a checkout: the checkout gains no branch and no worktree
  git init -q --bare -b main "$tmp/outer-origin.git"
  git clone -q "$tmp/outer-origin.git" "$tmp/outer" 2>/dev/null
  ( cd "$tmp/outer" && git checkout -q -b main 2>/dev/null; echo o > o; git add o; git commit -q -m o; git push -q origin main )
  before="$(git -C "$tmp/outer" branch --list | wc -l | tr -d ' ') $(git -C "$tmp/outer" worktree list | wc -l | tr -d ' ')"
  ( cd "$tmp/outer" && TMPDIR="$tmp/outer" bash "$here/lane.test.sh" --child >"$tmp/outer-child.out" 2>&1 ); rc=$?
  check "TMPDIR inside a checkout: the test passes" "0" "$rc"
  check "TMPDIR inside a checkout: no branch or worktree added" "$before" "$(git -C "$tmp/outer" branch --list | wc -l | tr -d ' ') $(git -C "$tmp/outer" worktree list | wc -l | tr -d ' ')"
  check "TMPDIR inside a checkout: no lane folder" "no" "$([ -e "$tmp/outer/.claude" ] && echo yes || echo no)"
fi
cd "$tmp/proj" || exit 1

# 1. creates the lane from a freshly fetched origin/main
git clone -q "$tmp/origin.git" "$tmp/other" 2>/dev/null
( cd "$tmp/other" && echo two > g && git add g && git commit -q -m two && git push -q origin main )
out=$(bash "$here/lane.sh" "$id" 2>&1); rc=$?
check "create: exit 0" "0" "$rc"
check "create: prints the lane path" "lane: $lane" "$out"
check "create: on branch docs/learning-log-$id" "docs/learning-log-$id" "$(git -C "$lane" branch --show-current)"
check "create: from freshly fetched origin/main" "$(git -C "$tmp/origin.git" rev-parse main)" "$(git -C "$lane" rev-parse HEAD)"

# 2. reattaches on rerun, from the lane and after the folder is gone
echo mine > "$lane/shard.md"
out=$(cd "$lane" && bash "$here/lane.sh" "$id" 2>&1); rc=$?
check "rerun from the lane: exit 0" "0" "$rc"
check "rerun from the lane: same path" "lane: $lane" "$out"
check "rerun: work kept" "mine" "$(cat "$lane/shard.md")"
mkdir -p "$tmp/proj/.claude/worktrees/sibling"; rmdir "$tmp/proj/.claude/worktrees/sibling"
git -C "$tmp/proj" worktree add -q --detach "$tmp/proj/.claude/worktrees/sibling"
mv "$tmp/proj/.claude/worktrees/sibling" "$tmp/sibling.away"      # briefly missing, still registered
safe_rm "$lane"
out=$(bash "$here/lane.sh" "$id" 2>&1); rc=$?
check "stale registration repaired: exit 0" "0" "$rc"
check "stale registration repaired: path" "lane: $lane" "$out"
check "stale registration repaired: branch" "docs/learning-log-$id" "$(git -C "$lane" branch --show-current)"
case "$(git -C "$tmp/proj" worktree list --porcelain)" in
  *"worktree $tmp/proj/.claude/worktrees/sibling"*) check "a sibling worktree is not pruned" ok ok ;;
  *) check "a sibling worktree is not pruned" "still registered" "dropped" ;;
esac
mv "$tmp/sibling.away" "$tmp/proj/.claude/worktrees/sibling"
git -C "$tmp/proj" worktree remove --force "$tmp/proj/.claude/worktrees/sibling"

# 3. never resets an existing branch
git -C "$lane" commit -q --allow-empty -m "my shard"
mine=$(git -C "$lane" rev-parse HEAD)
git worktree remove --force "$lane"
( cd "$tmp/other" && git pull -q origin main && echo three > h && git add h && git commit -q -m three && git push -q origin main )
out=$(bash "$here/lane.sh" "$id" 2>&1); rc=$?
check "existing branch: exit 0" "0" "$rc"
check "existing branch: not reset" "$mine" "$(git -C "$tmp/proj" rev-parse "docs/learning-log-$id")"
check "existing branch: lane at it" "$mine" "$(git -C "$lane" rev-parse HEAD)"

# 4. local branch gone but origin has it: the lane comes back from origin's branch
id2=aaaa1111
lane2="$tmp/proj/.claude/worktrees/learning-log-$id2"
bash "$here/lane.sh" "$id2" >/dev/null 2>&1
echo shard > "$lane2/earlier.md"; git -C "$lane2" add earlier.md; git -C "$lane2" commit -q -m "earlier shard"
git -C "$lane2" push -q origin "HEAD:refs/heads/docs/learning-log-$id2"
pushed=$(git -C "$lane2" rev-parse HEAD)
git worktree remove --force "$lane2"; git branch -q -D "docs/learning-log-$id2"
out=$(bash "$here/lane.sh" "$id2" 2>&1); rc=$?
check "origin branch: exit 0" "0" "$rc"
check "origin branch: lane at origin's branch" "$pushed" "$(git -C "$lane2" rev-parse HEAD 2>&1)"
check "origin branch: earlier shard is back" "shard" "$(cat "$lane2/earlier.md" 2>&1)"

# 4b. a stale registration whose branch is live in another worktree is refused, never doubled
id3=bbbb2222
lane3="$tmp/proj/.claude/worktrees/learning-log-$id3"
bash "$here/lane.sh" "$id3" >/dev/null 2>&1
safe_rm "$lane3"                                                   # lane3 is now registered but missing
git -C "$tmp/proj" worktree add -q -f "$tmp/live-elsewhere" "docs/learning-log-$id3" 2>/dev/null
out=$(bash "$here/lane.sh" "$id3" 2>&1); rc=$?
refused "branch live in another worktree" "$rc" "already checked out"
check "branch live in another worktree: no second checkout" "no" "$([ -e "$lane3" ] && echo yes || echo no)"
git -C "$tmp/proj" worktree remove --force "$tmp/live-elsewhere"
git -C "$tmp/proj" worktree prune

# 4c. a path that holds another repo's checkout is not reused
id4=cccc3333
lane4="$tmp/proj/.claude/worktrees/learning-log-$id4"
git clone -q "$tmp/origin.git" "$lane4" 2>/dev/null
git -C "$lane4" checkout -q -b "docs/learning-log-$id4"
out=$(bash "$here/lane.sh" "$id4" 2>&1); rc=$?
refused "lane path holds another repo" "$rc" "another repo"
safe_rm "$lane4"

# 4d. a stale registration that names another branch is never forced over
id5=dddd4444
lane5="$tmp/proj/.claude/worktrees/learning-log-$id5"
git -C "$tmp/proj" worktree add -q -b other "$lane5" origin/main 2>/dev/null
echo precious > "$lane5/uncommitted.txt"
mv "$lane5" "$tmp/away"
out=$(bash "$here/lane.sh" "$id5" 2>&1); rc=$?
refused "stale registration of another branch" "$rc" "worktree add failed"
check "stale registration of another branch: still on 'other'" "other" "$(git -C "$tmp/away" branch --show-current 2>&1)"
check "stale registration of another branch: uncommitted file intact" "precious" "$(cat "$tmp/away/uncommitted.txt" 2>&1)"
git -C "$tmp/proj" worktree remove --force --force "$lane5" 2>/dev/null; git -C "$tmp/proj" worktree prune
safe_rm "$tmp/away"

# 4e. leftover folders at the lane path: an empty one is used, a plain one with content is refused
id6=eeee5555
lane6="$tmp/proj/.claude/worktrees/learning-log-$id6"
mkdir -p "$lane6"
out=$(bash "$here/lane.sh" "$id6" 2>&1); rc=$?
check "empty folder at the lane path: exit 0" "0" "$rc"
check "empty folder at the lane path: lane made" "lane: $lane6" "$out"
check "empty folder at the lane path: on its branch" "docs/learning-log-$id6" "$(git -C "$lane6" branch --show-current 2>&1)"
id7=ffff6666
lane7="$tmp/proj/.claude/worktrees/learning-log-$id7"
mkdir -p "$lane7"; echo mine > "$lane7/notes.txt"
before=$(git -C "$tmp/proj" worktree list | wc -l | tr -d ' ')
out=$(bash "$here/lane.sh" "$id7" 2>&1); rc=$?
refused "plain folder with content at the lane path" "$rc" "is not a worktree"
case "$out" in *"is the main checkout"*) check "plain folder: not called the main checkout" ok "$out" ;; *) check "plain folder: not called the main checkout" ok ok ;; esac
check "plain folder: content untouched" "mine" "$(cat "$lane7/notes.txt")"
check "plain folder: no worktree added" "$before" "$(git -C "$tmp/proj" worktree list | wc -l | tr -d ' ')"
check "plain folder: no branch made" "no" "$(git -C "$tmp/proj" show-ref -q --verify "refs/heads/docs/learning-log-$id7" && echo yes || echo no)"
safe_rm "$lane7"

# 4e2. an empty folder at the lane path, still registered to this lane's branch, is reattached
id8=a1b2c3d4
lane8="$tmp/proj/.claude/worktrees/learning-log-$id8"
bash "$here/lane.sh" "$id8" >/dev/null 2>&1
safe_rm "$lane8"; mkdir "$lane8"                                  # deleted, then recreated empty; still registered
others_before="$(git -C "$tmp/proj" worktree list --porcelain | grep -c '^worktree ')"
out=$(bash "$here/lane.sh" "$id8" 2>&1); rc=$?
check "empty folder, registered to this branch: exit 0" "0" "$rc"
check "empty folder, registered to this branch: lane" "lane: $lane8" "$out"
check "empty folder, registered to this branch: on its branch" "docs/learning-log-$id8" "$(git -C "$lane8" branch --show-current 2>&1)"
check "empty folder, registered to this branch: worktree count unchanged" "$others_before" "$(git -C "$tmp/proj" worktree list --porcelain | grep -c '^worktree ')"

# 5. refuses an id that is not 8 hex characters
wtcount=$(git -C "$tmp/proj" worktree list | wc -l | tr -d ' ')
for bad in abc 0123abc 0123abcde 0123abcg "../../x" "0123abcd; ls"; do
  out=$(bash "$here/lane.sh" "$bad" 2>&1); rc=$?
  refused "bad id '$bad'" "$rc" "8 hex"
done
out=$(bash "$here/lane.sh" 2>&1); rc=$?
refused "no id and no session id" "$rc" "8 hex"
out=$(CLAUDE_CODE_SESSION_ID=zzzzzzzz-1111-2222-3333-444444444444 bash "$here/lane.sh" 2>&1); rc=$?
refused "a non hex session id" "$rc" "8 hex"
out=$(CLAUDE_CODE_SESSION_ID=77778888-1111-2222-3333-444444444444 bash "$here/lane.sh" abc 2>&1); rc=$?
refused "a bad argument does not fall back to the session id" "$rc" "8 hex"
check "bad ids made no extra worktree" "$wtcount" "$(git -C "$tmp/proj" worktree list | wc -l | tr -d ' ')"

# 6. the id comes from the argument, or else from the first 8 characters of $CLAUDE_CODE_SESSION_ID
out=$(CLAUDE_CODE_SESSION_ID=77778888-1111-2222-3333-444444444444 bash "$here/lane.sh" 2>&1); rc=$?
check "session id env: exit 0" "0" "$rc"
check "session id env: lane" "lane: $tmp/proj/.claude/worktrees/learning-log-77778888" "$out"
out=$(CLAUDE_CODE_SESSION_ID=77778888-1111-2222-3333-444444444444 bash "$here/lane.sh" 99990000 2>&1); rc=$?
check "argument wins over the session id env" "lane: $tmp/proj/.claude/worktrees/learning-log-99990000" "$out"

# 7. refuses when the lane would be the main checkout
git init -q "$tmp/solo" 2>/dev/null
( cd "$tmp/solo" && echo a > a && git add a && git commit -q -m a && git remote add origin "$tmp/origin.git" \
  && git checkout -q -b "docs/learning-log-feedc0de" )
out=$(cd "$tmp/solo" && bash "$here/lane.sh" feedc0de 2>&1); rc=$?
refused "branch checked out in the main checkout" "$rc" "the lane would be the main checkout"
check "main checkout: no lane made" "no" "$([ -e "$tmp/solo/.claude/worktrees/learning-log-feedc0de" ] && echo yes || echo no)"
mkdir -p "$tmp/solo/.claude/worktrees"
ln -s "$tmp/solo" "$tmp/solo/.claude/worktrees/learning-log-ab12cd34"
out=$(cd "$tmp/solo" && bash "$here/lane.sh" ab12cd34 2>&1); rc=$?
refused "lane path is the main checkout" "$rc" "is the main checkout"

# 8. refuses the old isogridz-wiki clone. Two guards, one case each that only it can catch.
mkdir -p "$tmp/wikiproj/.claude"
wiki="$tmp/wikiproj/.claude/isogridz-wiki"
git clone -q "$tmp/origin.git" "$wiki" 2>/dev/null
# (a) the repo root is the clone, the working directory is elsewhere: a worktree of the clone
git -C "$wiki" worktree add -q --detach "$tmp/elsewhere-wt" 2>/dev/null
out=$(cd "$tmp/elsewhere-wt" && bash "$here/lane.sh" cafe1234 2>&1); rc=$?
refused "isogridz-wiki as the repo root" "$rc" "the old clone"
check "isogridz-wiki as the repo root: no lane made" "no" "$([ -e "$wiki/.claude/worktrees" ] && echo yes || echo no)"
# (b) the repo root is another repo, the working directory sits under the clone: a worktree of proj
git -C "$tmp/proj" worktree add -q --detach "$wiki/proj-wt" 2>/dev/null
out=$(cd "$wiki/proj-wt" && bash "$here/lane.sh" cafe1234 2>&1); rc=$?
refused "isogridz-wiki as the working directory" "$rc" "the old clone"
check "isogridz-wiki as the working directory: no lane made" "no" "$([ -e "$tmp/proj/.claude/worktrees/learning-log-cafe1234" ] && echo yes || echo no)"
# (c) from the clone itself
out=$(cd "$wiki" && bash "$here/lane.sh" cafe1234 2>&1); rc=$?
refused "isogridz-wiki clone itself" "$rc" "the old clone"

# 9. outside a git repo
out=$(cd "$tmp" && GIT_CEILING_DIRECTORIES="$(dirname "$tmp")" bash "$here/lane.sh" cafe1234 2>&1); rc=$?
refused "not a repo" "$rc" "not inside a git repo"

[ "$fails" -eq 0 ] && echo "lane.test: all passed" || { echo "lane.test: $fails failed"; exit 1; }
