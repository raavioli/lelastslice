#!/bin/bash
# Test for the git hooks that guard main (.githooks/pre-push and
# reference-transaction). Builds a bare remote and a clone armed with these
# hooks, then tries every way the reviews found to reach main and asserts
# the outcome on the refs themselves, not only the exit code.
# Run: bash .githooks/hooks.test.sh
HOOKS="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d "${TMPDIR:-/tmp}/githooks-test.XXXX"); trap 'rm -rf "$T"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
git init -q --bare -b main "$T/remote.git"
git clone -q "$T/remote.git" "$T/other" 2>/dev/null
echo base >"$T/other/base.txt" && git -C "$T/other" add base.txt && git -C "$T/other" commit -q -m base && git -C "$T/other" push -q origin main
git clone -q "$T/remote.git" "$T/repo"
R="$T/repo"
bash "$HOOKS/arm.sh" "$R" >/dev/null
git -C "$R" switch -q -c feat/x && echo f >"$R/f.txt" && git -C "$R" add f.txt && git -C "$R" commit -q -m feature
git -C "$R" push -q -u origin feat/x 2>/dev/null
git -C "$R" switch -q main
fails=0

local_main() { git -C "$R" rev-parse refs/heads/main; }
remote_main() { git -C "$T/remote.git" rev-parse refs/heads/main 2>/dev/null || echo gone; }

# expect <refused|allowed> <label> <command run in the clone>
expect() {
  local want=$1 label=$2 cmd=$3 before_l before_r status got
  before_l=$(local_main); before_r=$(remote_main)
  (cd "$R" && bash -c "$cmd") >/dev/null 2>&1; status=$?
  if [ "$want" = refused ] && [[ $label == "unknown shape"* ]]; then
    # an unknown shape case feeds the guard input it cannot parse: the guard itself must exit non zero
    if [ "$status" -ne 0 ]; then got=refused; else got="exit 0 (failed open)"; fi
  elif [ "$want" = refused ]; then
    # refused means main did not move, locally or on the remote
    if [ "$(local_main)" = "$before_l" ] && [ "$(remote_main)" = "$before_r" ]; then got=refused; else got="moved main"; fi
  else
    # allowed means the command succeeded
    if [ "$status" -eq 0 ]; then got=allowed; else got="failed (exit $status)"; fi
  fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
  git -C "$R" merge --abort >/dev/null 2>&1; git -C "$R" cherry-pick --abort >/dev/null 2>&1
  git -C "$R" switch -q -f main 2>/dev/null
  if [ "$want" = refused ]; then
    # put both mains and the files back, hooks off for the restore only, so
    # each refused case starts from the same state
    [ "$before_r" != gone ] && git -C "$T/remote.git" update-ref refs/heads/main "$before_r"
    git -C "$R" -c core.hooksPath=/dev/null update-ref refs/heads/main "$before_l"
  fi
  git -C "$R" reset -q --hard; git -C "$R" clean -qfd
}

# local moves of main
expect refused 'commit on main' 'git commit --allow-empty -m x'
expect refused 'merge a branch into main' 'git merge --no-ff feat/x -m m'
expect refused 'cherry-pick onto main' 'git cherry-pick feat/x'
expect refused 'revert on main' 'git revert --no-edit HEAD'
expect refused 'force main to another commit' 'git switch -q feat/x && git branch -f main feat/x'
expect refused 'move main by plumbing' 'git update-ref refs/heads/main feat/x'
expect refused 'commit through a wrapper' 'timeout 30 bash -lc "git commit --allow-empty -m x"'
expect refused 'commit after switching to main' 'git switch -q feat/x && git switch -q main && git commit --allow-empty -m x'

# the one allowed move: a fast forward of main to origin/main
git -C "$T/other" commit -q --allow-empty -m upstream && git -C "$T/other" push -q origin main
git -C "$R" fetch -q origin
expect allowed 'fast forward main to origin/main' 'git merge --ff-only origin/main'
git -C "$T/other" commit -q --allow-empty -m upstream2 && git -C "$T/other" push -q origin main
expect allowed 'pull that fast forwards main' 'git pull -q --ff-only'
if [ "$(local_main)" = "$(git -C "$T/remote.git" rev-parse refs/heads/main)" ]; then echo "ok    main now equals origin/main"; else echo "FAIL  main did not reach origin/main"; fails=$((fails + 1)); fi

# pushes: each would succeed without the hook. "ahead" fast forwards the
# remote main, and the remote allows deleting its current branch.
git -C "$T/remote.git" config receive.denyDeleteCurrent ignore
git -C "$R" fetch -q origin
git -C "$R" switch -q -c ahead origin/main && echo a >"$R/a.txt" && git -C "$R" add a.txt && git -C "$R" commit -q -m ahead
git -C "$R" switch -q main
expect refused 'push a branch to main' 'git push origin ahead:main'
expect refused 'push HEAD:main from a branch' 'git switch -q ahead && git push origin HEAD:main'
expect refused 'push with a redirect' 'git push origin ahead:main 2>&1'
expect refused 'push main through a wrapper' 'timeout 30 bash -lc "git push origin ahead:main"'
expect refused 'push to refs/heads/main' 'git push origin ahead:refs/heads/main'
expect refused 'delete the remote main' 'git push origin --delete main'
expect refused 'delete the remote main with an empty source' 'git push origin :main'
# a mirror push from a clone that has not fetched would rewind the remote main
git -C "$T/other" pull -q --ff-only && git -C "$T/other" commit -q --allow-empty -m newer && git -C "$T/other" push -q origin main
expect refused 'mirror push from a stale clone' 'git push --mirror origin'
# both refs fast forward, so git hands pre-push both lines, aaa before
# main: the hook must read past the first line
git -C "$R" push -q origin ahead:refs/heads/aaa
expect refused 'push main alongside another branch' 'git fetch -q origin && git push -q -f origin origin/main:refs/heads/aaa && git switch -q -c two origin/main && git commit -q --allow-empty -m two && git push origin two:aaa two:main'
expect allowed 'push a feature branch' 'git push -q origin ahead'
expect allowed 'delete a remote feature branch' 'git push -q origin ahead:refs/heads/tmp && git push -q origin --delete tmp'

# names that are, or look like, main. The case variants prove the guard only
# on a case insensitive filesystem (macOS); on Linux MAIN is another branch
# and these two cases pass either way.
expect refused 'a case variant of main (MAIN)' 'git branch -f MAIN feat/x'
expect refused 'a case variant of main by plumbing' 'git update-ref refs/heads/Main feat/x'
expect allowed 'commit on a branch named main-x' 'git switch -q -c main-x && git commit -q --allow-empty -m x'
expect allowed 'commit on a branch named feature/main' 'git switch -q -c feature/main && git commit -q --allow-empty -m x'
expect allowed 'push branches named main-x and feature/main' 'git push -q origin main-x feature/main'

# renaming a branch onto main is allowed locally: git deletes the source
# branch before main, so refusing it would lose the branch. pre-push still
# stops the result reaching the remote.
base=$(local_main); remote_before=$(remote_main)
(cd "$R" && git switch -q -c r0 feat/x && git branch -M main) >/dev/null 2>&1
if [ "$(git -C "$R" rev-parse -q --verify main)" = "$(git -C "$R" rev-parse feat/x)" ]; then echo "ok    allowed  rename onto main keeps the branch's work"
else echo "FAIL  rename onto main lost the branch's work"; fails=$((fails + 1)); fi
(cd "$R" && git push origin main) >/dev/null 2>&1
if [ "$(remote_main)" = "$remote_before" ]; then echo "ok    refused  pushing a main made by a rename"
else echo "FAIL  a main made by a rename reached the remote"; fails=$((fails + 1)); fi
git -C "$R" -c core.hooksPath=/dev/null update-ref refs/heads/main "$base"; git -C "$R" switch -q -f main; git -C "$R" reset -q --hard
expect allowed 'switch -C main to the remote copy of main' 'git switch -q feat/x && git switch -q -C main origin/main'

# housekeeping that rewrites refs without moving main, while main is behind
git -C "$T/other" pull -q --ff-only && git -C "$T/other" commit -q --allow-empty -m behind && git -C "$T/other" push -q origin main
git -C "$R" fetch -q origin
expect allowed 'pack-refs while main is behind origin/main' 'git pack-refs --all'
expect allowed 'gc while main is behind origin/main, with no errors' 'out=$(git gc -q 2>&1); [ -z "$out" ]'

# a clone whose remote is not called origin can still fast forward main
U="$T/upstream-clone"
git clone -q -o upstream "$T/remote.git" "$U" && bash "$HOOKS/arm.sh" "$U" >/dev/null
git -C "$T/other" commit -q --allow-empty -m for-upstream && git -C "$T/other" push -q origin main
if git -C "$U" pull -q --ff-only 2>/dev/null && [ "$(git -C "$U" rev-parse main)" = "$(git -C "$T/remote.git" rev-parse main)" ]; then
  echo "ok    allowed  fast forward main from a remote not named origin"
else echo "FAIL  fast forward main from a remote not named origin was refused"; fails=$((fails + 1)); fi
if ! git -C "$U" commit -q --allow-empty -m x 2>/dev/null && [ "$(git -C "$U" rev-parse main)" = "$(git -C "$T/remote.git" rev-parse main)" ]; then
  echo "ok    refused  commit on main in that clone"
else echo "FAIL  commit on main in a clone with remote upstream was allowed"; fails=$((fails + 1)); fi

# a repo with no remote copy of main refuses every move of main
N="$T/no-remote"
git init -q -b main "$N" && git -C "$N" commit -q --allow-empty -m base && bash "$HOOKS/arm.sh" "$N" >/dev/null
before=$(git -C "$N" rev-parse main)
git -C "$N" commit -q --allow-empty -m x 2>/dev/null
if [ "$(git -C "$N" rev-parse main)" = "$before" ]; then echo "ok    refused  commit on main with no remote copy of main"
else echo "FAIL  commit on main with no remote copy of main was allowed"; fails=$((fails + 1)); fi

# unknown shape: input a hook cannot parse is refused, never let through. git always sends pre-push
# four fields per line and reference-transaction three; anything else is not git talking.
hk="$(git -C "$R" rev-parse --path-format=absolute --git-common-dir)/hooks"
expect refused 'unknown shape: pre-push given a line with one field' "printf 'garbage\\n' | bash '$hk/pre-push' origin url"
expect refused 'unknown shape: pre-push given a line with two fields' "printf 'refs/heads/x abc\\n' | bash '$hk/pre-push' origin url"
expect refused 'unknown shape: reference-transaction given a line with one field' "printf 'garbage\\n' | bash '$hk/reference-transaction' prepared"
expect refused 'unknown shape: reference-transaction given a line with two fields' "printf 'abc def\\n' | bash '$hk/reference-transaction' prepared"
expect refused 'unknown shape: arm.sh given a path that is not a repo' "bash '$HOOKS/arm.sh' '$T/not-a-repo'"
# and the same hooks still let git's own shapes through: no lines at all, and a push to a branch
expect allowed 'pre-push given no lines' "printf '' | bash '$hk/pre-push' origin url"
expect allowed 'pre-push given a push to a feature branch line' "printf 'refs/heads/x abc refs/heads/feat/x def\\n' | bash '$hk/pre-push' origin url"
expect allowed 'reference-transaction given a state other than prepared' "printf 'garbage\\n' | bash '$hk/reference-transaction' committed"
expect allowed 'reference-transaction given a feature branch update' "printf '0000000000000000000000000000000000000000 abc refs/heads/feat/y\\n' | bash '$hk/reference-transaction' prepared"

# arming: the hooks are copied into git's default hooks folder in the
# clone's shared git folder, with core.hooksPath unset, so removing the
# worktree that armed them or moving the clone cannot disarm them
common=$(git -C "$R" rev-parse --path-format=absolute --git-common-dir)
if [ -z "$(git -C "$R" config --get core.hooksPath)" ] \
  && cmp -s "$HOOKS/pre-commit" "$common/hooks/pre-commit" \
  && cmp -s "$HOOKS/pre-merge-commit" "$common/hooks/pre-merge-commit" \
  && cmp -s "$HOOKS/pre-push" "$common/hooks/pre-push" \
  && cmp -s "$HOOKS/reference-transaction" "$common/hooks/reference-transaction"; then
  echo "ok    arm.sh copies the hooks into the default hooks folder"
else echo "FAIL  arm.sh did not copy the hooks into $common/hooks with core.hooksPath unset"; fails=$((fails + 1)); fi
W="$T/armed-from-worktree"
git -C "$N" worktree add -q -b side "$W" && bash "$HOOKS/arm.sh" "$W" >/dev/null && git -C "$N" worktree remove "$W"
before=$(git -C "$N" rev-parse main)
git -C "$N" commit -q --allow-empty -m x 2>/dev/null
if [ "$(git -C "$N" rev-parse main)" = "$before" ]; then echo "ok    refused  commit on main after the arming worktree is removed"
else echo "FAIL  removing the worktree that armed the hooks disarmed them"; fails=$((fails + 1)); fi
mv "$N" "$N-moved"
git -C "$N-moved" commit -q --allow-empty -m x 2>/dev/null
if [ "$(git -C "$N-moved" rev-parse main)" = "$before" ]; then echo "ok    refused  commit on main after the clone is moved"
else echo "FAIL  moving the clone disarmed the hooks"; fails=$((fails + 1)); fi

# arming a fresh clone from one of its worktrees reaches every worktree
G="$T/fresh"
git clone -q "$T/remote.git" "$G" && git -C "$G" worktree add -q -b side2 "$G-wt"
git -C "$G" config core.hooksPath "$T/elsewhere"
bash "$HOOKS/arm.sh" "$G-wt" >/dev/null
before=$(git -C "$G" rev-parse main)
git -C "$G" commit -q --allow-empty -m x 2>/dev/null
if [ "$(git -C "$G" rev-parse main)" = "$before" ]; then echo "ok    refused  commit on main after arming from a worktree of a fresh clone"
else echo "FAIL  arming from a worktree did not reach the main checkout"; fails=$((fails + 1)); fi
if git -C "$G" config --get core.hooksPath >/dev/null; then echo "FAIL  arm.sh left a local core.hooksPath in place"; fails=$((fails + 1))
else echo "ok    arm.sh removes a local core.hooksPath"; fi

# a core.hooksPath set outside the clone, even empty, disarms the hooks:
# arm.sh must refuse to report them armed
printf '[core]\n\thooksPath =\n' >"$T/empty-global"
if GIT_CONFIG_GLOBAL="$T/empty-global" bash "$HOOKS/arm.sh" "$G" >/dev/null 2>&1; then
  echo "FAIL  arm.sh reported armed under an empty global core.hooksPath"; fails=$((fails + 1))
else echo "ok    arm.sh refuses when an empty global core.hooksPath disarms the hooks"; fi

# a hook of the same name that is not ours is kept as a backup
O="$T/own-hook"
git clone -q "$T/remote.git" "$O" && printf '#!/bin/sh\necho mine\n' >"$O/.git/hooks/pre-push"
bash "$HOOKS/arm.sh" "$O" >/dev/null 2>&1
if [ -f "$O/.git/hooks/pre-push.pre-lls" ] && grep -q mine "$O/.git/hooks/pre-push.pre-lls"; then echo "ok    arm.sh keeps an existing hook as pre-push.pre-lls"
else echo "FAIL  arm.sh overwrote an existing hook without a backup"; fails=$((fails + 1)); fi

# main follows only the remote it tracks, not a fork's main
F="$T/fork.git"
git clone -q --bare "$T/remote.git" "$F"
git clone -q "$F" "$T/fork-work" && git -C "$T/fork-work" commit -q --allow-empty -m unreviewed && git -C "$T/fork-work" push -q origin main
git -C "$R" remote add fork "$F" && git -C "$R" fetch -q fork
before=$(local_main)
(cd "$R" && git switch -q -f main && git merge -q --ff-only fork/main) >/dev/null 2>&1
if [ "$(local_main)" = "$before" ]; then echo "ok    refused  fast forward main to a fork's main"
else echo "FAIL  main followed a fork's main"; fails=$((fails + 1)); fi
git -C "$R" -c core.hooksPath=/dev/null update-ref refs/heads/main "$before"; git -C "$R" reset -q --hard

# a push of main to any remote is refused, not only to origin
fork_before=$(git -C "$F" rev-parse main)
# fork-ahead fast forwards the fork's main, so only the hook can refuse it
(cd "$R" && git switch -q -c fork-ahead fork/main && git commit -q --allow-empty -m to-fork && git push fork fork-ahead:main) >/dev/null 2>&1
git -C "$R" switch -q -f main
if [ "$(git -C "$F" rev-parse main)" = "$fork_before" ]; then echo "ok    refused  push to main on a remote not named origin"
else echo "FAIL  a push to main on a remote not named origin got through"; fails=$((fails + 1)); fi

# a second hook that is not ours, with a backup already kept, is refused,
# not overwritten
printf '#!/bin/sh\necho second\n' >"$O/.git/hooks/pre-push"
if bash "$HOOKS/arm.sh" "$O" >/dev/null 2>&1; then echo "FAIL  arm.sh armed over a second foreign hook"; fails=$((fails + 1))
elif grep -q second "$O/.git/hooks/pre-push"; then echo "ok    arm.sh refuses a second foreign hook and leaves it in place"
else echo "FAIL  arm.sh destroyed a second foreign hook"; fails=$((fails + 1)); fi

# a core.hooksPath set for one worktree only is cleared when arming from
# that worktree, and reported when arming from another
X="$T/wtcfg"
git clone -q "$T/remote.git" "$X" && git -C "$X" config extensions.worktreeConfig true
git -C "$X" worktree add -q -b wt2 "$X-wt" && git -C "$X-wt" config --worktree core.hooksPath "$T/nowhere"
if bash "$HOOKS/arm.sh" "$X" >/dev/null 2>&1; then echo "FAIL  arm.sh reported armed while another worktree disarms the hooks"; fails=$((fails + 1))
else echo "ok    arm.sh reports a worktree that disarms the hooks"; fi
bash "$HOOKS/arm.sh" "$X-wt" >/dev/null 2>&1
if git -C "$X-wt" config --get core.hooksPath >/dev/null; then echo "FAIL  arm.sh left a worktree core.hooksPath in place"; fails=$((fails + 1))
else echo "ok    arm.sh clears the core.hooksPath of the worktree it runs from"; fi

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
