#!/bin/bash
# Test for the git hooks that guard main (.githooks/pre-push and
# reference-transaction). Builds a bare remote and a clone armed with these
# hooks, then tries every way the reviews found to reach main and asserts
# the outcome on the refs themselves, not only the exit code.
# A fast forward push to main is allowed only when every changed path is
# docs or board (ci-scope.sh groups md and board only) and markdownlint
# and the board check pass on that commit. Anything else that would
# change main is refused. A .gitattributes change is refused. An extracted
# file must match the blob in the pushed commit. A changed path that holds
# a newline is refused. A markdown path that is not a regular file is
# refused. The pusher's autocrlf setting does not rewrite the extract.
# A linked worktree is held to the same rule as the main checkout.
# A root markdown file whose name is pathspec magic is still linted.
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
# branch before main, so refusing it would lose the branch. Pushing that
# main is judged like any other push to main.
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
header=$(awk 'NR>1 && $0 !~ /^#/ { exit } { print }' "$HOOKS/arm.sh")
if printf '%s\n' "$header" | grep -qF 'lint-markdown.sh'; then
  echo "ok    the arm.sh header names lint-markdown.sh"
else
  echo "FAIL  the arm.sh header does not name lint-markdown.sh"
  fails=$((fails + 1))
fi
OUTREPO="$T/arm-out"
git init -q -b main "$OUTREPO"
rc=0
out=$(bash "$HOOKS/arm.sh" "$OUTREPO" 2>&1) || rc=$?
if [ "$rc" -eq 0 ] && printf '%s\n' "$out" | grep -F 'armed:' | grep -qF 'lint-markdown.sh'; then
  echo "ok    the armed line names lint-markdown.sh"
else
  echo "FAIL  the armed line does not name lint-markdown.sh (exit $rc)"
  printf '%s\n' "$out" | sed 's/^/      /'
  fails=$((fails + 1))
fi
NW="$T/arm-missing-wrapper"
mkdir -p "$NW/.githooks" "$NW/repo"
cp "$HOOKS/arm.sh" "$HOOKS/pre-commit" "$HOOKS/pre-merge-commit" "$HOOKS/pre-push" "$HOOKS/reference-transaction" "$NW/.githooks/"
git init -q -b main "$NW/repo"
rc=0
out=$(bash "$NW/.githooks/arm.sh" "$NW/repo" 2>&1) || rc=$?
if [ "$rc" -ne 0 ] && printf '%s\n' "$out" | grep -qF 'the markdown lint wrapper is missing'; then
  echo "ok    arm.sh fails when lint-markdown.sh is missing and names it"
else
  echo "FAIL  arm.sh did not fail when lint-markdown.sh is missing (exit $rc)"
  printf '%s\n' "$out" | sed 's/^/      /'
  fails=$((fails + 1))
fi
mkdir -p "$NW/.github/scripts"
cp "$HOOKS/../.github/scripts/lint-markdown.sh" "$NW/.github/scripts/lint-markdown.sh"
rc=0
out=$(bash "$NW/.githooks/arm.sh" "$NW/repo" 2>&1) || rc=$?
if [ "$rc" -eq 0 ]; then
  echo "ok    control: arm.sh arms when lint-markdown.sh is present"
else
  echo "FAIL  control: arm.sh did not arm when lint-markdown.sh is present (exit $rc)"
  printf '%s\n' "$out" | sed 's/^/      /'
  fails=$((fails + 1))
fi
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

# Docs and board pushes to main (LLS-66). A separate clone whose main
# already holds the scope map, the root lint config and a one ticket
# board, so the checks run against a real commit. The working tree is
# then dirtied on purpose: a check that reads the worktree instead of
# the pushed commit fails these cases.
REPO=$(cd "$HOOKS/.." && pwd)
BARE="$T/land.git"
D="$T/land"
OTHER="$T/land-other"
long='This line is deliberately far longer than eighty characters so that MD013 fires on it.'
git init -q --bare -b main "$BARE"
git clone -q "$BARE" "$D" 2>/dev/null
mkdir -p "$D/.claude/skills/ci-local" "$D/.github/scripts" "$D/backlog/tasks" "$D/docs"
cp "$REPO/.claude/skills/ci-local/ci-scope.sh" "$D/.claude/skills/ci-local/ci-scope.sh"
cp "$REPO/.markdownlint.jsonc" "$D/.markdownlint.jsonc"
cp "$REPO/backlog/.markdownlint.jsonc" "$D/backlog/.markdownlint.jsonc"
cp "$REPO/backlog/config.yml" "$D/backlog/config.yml"
cp "$REPO/.github/scripts/board-check.mjs" "$D/.github/scripts/board-check.mjs"
cat > "$D/backlog/tasks/lls-9001 - a-fixture-ticket.md" <<'FIX'
---
id: LLS-9001
title: A fixture ticket
status: To Do
assignee: []
created_date: '2026-11-15 08:00'
labels:
  - tooling
dependencies: []
priority: medium
type: feature
---

## Description

A fixture ticket for the board check.
FIX
git -C "$D" add .claude .github .markdownlint.jsonc backlog
git -C "$D" commit -q -m base
git -C "$D" push -q origin main
bash "$HOOKS/arm.sh" "$D" >/dev/null
git clone -q "$BARE" "$OTHER"
git -C "$BARE" config receive.denyDeleteCurrent ignore
# Temp dirs for the push hook live here, so a leftover extract is visible.
# post-checkout records a real worktree checkout; an archive extract does not.
hooktmp="$T/hooktmp"
mkdir -p "$hooktmp"
export TMPDIR="$hooktmp"
checkout_marker="$T/checkout-marker"
: > "$checkout_marker"
land_hook="$(git -C "$D" rev-parse --path-format=absolute --git-common-dir)/hooks/pre-push"
land_hooks="$(dirname "$land_hook")"
printf '#!/bin/sh\necho ran >> "%s"\n' "$checkout_marker" > "$land_hooks/post-checkout"
chmod +x "$land_hooks/post-checkout"

# <allowed|refused> <text the refusal must hold, unused when allowed> <label> <command...>
main_push() {
  local want=$1 needle=$2 label=$3 before after status got err
  shift 3
  # a switch before this push may have run post-checkout; only the push counts
  [ -n "${checkout_marker:-}" ] && : > "$checkout_marker"
  land_wt_before=$(git -C "$D" worktree list)
  before=$(git --git-dir="$BARE" rev-parse refs/heads/main)
  err=$(cd "$D" && "$@" 2>&1) && status=0 || status=$?
  after=$(git --git-dir="$BARE" rev-parse refs/heads/main)
  if [ "$want" = allowed ]; then
    if [ "$status" -eq 0 ] && [ "$after" != "$before" ]; then got=allowed
    else got="not allowed (exit $status)"; fi
  elif [ "$status" -ne 0 ] && [ "$after" = "$before" ] && printf '%s\n' "$err" | grep -qF -- "$needle"; then
    got=refused
  else
    got="not refused (exit $status)"
  fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"
  else
    echo "FAIL  wanted $want, got $got:  $label"
    printf '%s\n' "$err" | sed 's/^/      /'
    fails=$((fails + 1))
  fi
}
no_leftover_checkout() {
  local left=
  [ -n "${hooktmp:-}" ] && left=$(find "$hooktmp" -name 'pre-push.*' 2>/dev/null | head -n 1)
  if [ "$(git -C "$D" worktree list)" = "$land_wt_before" ] && [ -z "$left" ] && [ ! -s "${checkout_marker:-/dev/null}" ]; then
    echo "ok    no leftover checkout after $1"
  else
    echo "FAIL  a checkout of the pushed commit was left behind after $1"
    git -C "$D" worktree list | sed 's/^/      /'
    [ -n "$left" ] && echo "      temp $left"
    if [ -s "${checkout_marker:-/dev/null}" ]; then echo "      post-checkout ran during the push"; fi
    fails=$((fails + 1))
  fi
}

git -C "$D" switch -q -c docs origin/main
printf '# Note\n\nA short note.\n' > "$D/docs/note.md"
git -C "$D" add docs/note.md && git -C "$D" commit -q -m 'docs note'
docs_commit=$(git -C "$D" rev-parse HEAD)
printf '# Note\n\n%s\n' "$long" > "$D/docs/note.md"
main_push allowed '' 'docs only push to main, from a dirty worktree' \
  git push origin HEAD:main HEAD:refs/heads/docs-side
if [ "$(git --git-dir="$BARE" rev-parse refs/heads/main)" = "$docs_commit" ] \
  && git --git-dir="$BARE" show main:docs/note.md | grep -qF 'A short note.' \
  && ! git --git-dir="$BARE" show main:docs/note.md | grep -qF 'deliberately far longer'; then
  echo "ok    the pushed docs commit is what landed, not the dirty worktree"
else echo "FAIL  main did not receive the clean docs commit"; fails=$((fails + 1)); fi
if [ "$(git --git-dir="$BARE" rev-parse refs/heads/docs-side 2>/dev/null || echo missing)" = "$docs_commit" ]; then
  echo "ok    a docs push to main alongside another branch pushed both"
else echo "FAIL  the branch pushed beside main did not land"; fails=$((fails + 1)); fi
no_leftover_checkout 'the docs push'

git -C "$D" reset -q --hard
git -C "$D" fetch -q origin
git -C "$D" switch -q -c board origin/main
printf '\nA board note.\n' >> "$D/backlog/tasks/lls-9001 - a-fixture-ticket.md"
git -C "$D" add "backlog/tasks/lls-9001 - a-fixture-ticket.md" && git -C "$D" commit -q -m 'board note'
board_commit=$(git -C "$D" rev-parse HEAD)
perl -0pi -e 's/  - tooling/  - unset/' "$D/backlog/tasks/lls-9001 - a-fixture-ticket.md"
main_push allowed '' 'board only push to main, from a dirty worktree' git push origin HEAD:main
if [ "$(git --git-dir="$BARE" rev-parse refs/heads/main)" = "$board_commit" ] \
  && git --git-dir="$BARE" show "main:backlog/tasks/lls-9001 - a-fixture-ticket.md" | grep -qF 'A board note.' \
  && git --git-dir="$BARE" show "main:backlog/tasks/lls-9001 - a-fixture-ticket.md" | grep -qF '  - tooling'; then
  echo "ok    the pushed board commit is what landed, not the dirty worktree"
else echo "FAIL  main did not receive the clean board commit"; fails=$((fails + 1)); fi
no_leftover_checkout 'the board push'

git -C "$D" reset -q --hard
git -C "$D" fetch -q origin
git -C "$D" switch -q -c code origin/main
mkdir -p "$D/apps/web/src"
printf 'export const n = 1\n' > "$D/apps/web/src/main.ts"
git -C "$D" add apps/web/src/main.ts && git -C "$D" commit -q -m code
before_code=$(git --git-dir="$BARE" rev-parse refs/heads/main)
if git -C "$D" push -q origin HEAD:refs/heads/code-feature \
  && [ "$(git --git-dir="$BARE" rev-parse refs/heads/main)" = "$before_code" ] \
  && [ "$(git --git-dir="$BARE" rev-parse refs/heads/code-feature)" = "$(git -C "$D" rev-parse HEAD)" ]; then
  echo "ok    allowed  a code push to a feature branch"
else echo "FAIL  a code push to a feature branch was refused"; fails=$((fails + 1)); fi
main_push refused 'rule: changed paths are not docs or board only: apps/web/src/main.ts' \
  'push to main with one code path' git push origin HEAD:main
no_leftover_checkout 'the code push'

git -C "$D" fetch -q origin
git -C "$D" switch -q -c empty origin/main
git -C "$D" commit -q --allow-empty -m empty
main_push refused 'rule: changed paths are not docs or board only.' \
  'empty commit pushed to main' git push origin HEAD:main

git -C "$D" fetch -q origin
git -C "$D" switch -q -c diverge origin/main
mkdir -p "$D/docs"
printf '# Note\n\nAnother short note.\n' > "$D/docs/other.md"
git -C "$D" add docs/other.md && git -C "$D" commit -q -m diverge
git -C "$OTHER" pull -q --ff-only
git -C "$OTHER" commit -q --allow-empty -m advance
git -C "$OTHER" push -q origin main
git -C "$D" fetch -q origin
if git -C "$D" merge-base --is-ancestor origin/main diverge; then
  echo "FAIL  the non fast forward case was built as a fast forward"; fails=$((fails + 1))
else echo "ok    the non fast forward case really is not a fast forward"; fi
main_push refused 'rule: not a fast forward of main.' 'non fast forward push to main' \
  git push --force origin diverge:main

main_push refused 'rule: deleting main.' 'delete of main' git push origin --delete main
if git --git-dir="$BARE" rev-parse -q --verify refs/heads/main >/dev/null; then
  echo "ok    main still exists after the refused delete"
else echo "FAIL  the refused delete removed main"; fails=$((fails + 1)); fi

git -C "$D" fetch -q origin
git -C "$D" switch -q -c badmd origin/main
mkdir -p "$D/docs"
printf '# Doc\n\n%s\n' "$long" > "$D/docs/long.md"
git -C "$D" add docs/long.md
git -C "$D" -c core.hooksPath=/dev/null commit -q -m 'long line'
main_push refused 'rule: markdownlint failed: docs/long.md' \
  'docs push that fails markdownlint' git push origin HEAD:main
no_leftover_checkout 'the markdownlint refusal'

# A code file under brand maps to md only. The name is not markdown and the
# path is not under backlog, so the push is refused and the path is named.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c kitgen origin/main
mkdir -p "$D/brand/illustrations/kit-gen"
printf 'console.log(1)\n' > "$D/brand/illustrations/kit-gen/render.mjs"
git -C "$D" add brand/illustrations/kit-gen/render.mjs && git -C "$D" commit -q -m 'kit gen'
main_push refused 'rule: changed paths are not docs or board only: brand/illustrations/kit-gen/render.mjs' \
  'push of brand/illustrations/kit-gen/render.mjs to main' git push origin HEAD:main

# An open ticket with no area label is on the pushed commit, so the board check fails.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c badboard origin/main
cat > "$D/backlog/tasks/lls-9002 - no-area.md" << 'FIX'
---
id: LLS-9002
title: No area
status: To Do
assignee: []
created_date: '2026-11-15 08:00'
labels: []
dependencies: []
priority: medium
type: feature
---

## Description

A ticket with no area label.
FIX
git -C "$D" add "backlog/tasks/lls-9002 - no-area.md" && git -C "$D" commit -q -m 'no area'
main_push refused 'rule: board check failed' \
  'board push whose ticket has no area label' git push origin HEAD:main
no_leftover_checkout 'the board refusal'

# A rename into docs still lists the old path. The new file is valid markdown,
# so only the old path can refuse the push.
git -C "$OTHER" pull -q --ff-only
mkdir -p "$OTHER/apps/web/src"
printf '# Note\n\nA short note.\n' > "$OTHER/apps/web/src/main.ts"
git -C "$OTHER" add apps/web/src/main.ts && git -C "$OTHER" commit -q -m 'code file' && git -C "$OTHER" push -q origin main
git -C "$D" fetch -q origin
git -C "$D" switch -q -c renamed origin/main
mkdir -p "$D/docs"
git -C "$D" mv apps/web/src/main.ts docs/moved.md
git -C "$D" commit -q -m 'rename into docs'
main_push refused 'apps/web/src/main.ts' \
  'rename of apps/web/src/main.ts into docs' git push origin HEAD:main

# The pushed commit remaps apps to md and adds a markdown file under apps/web.
# That file ends in .md, so the name rule would allow it. The map on the remote
# still puts apps/web on the web group, and the refusal names this path.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c remap origin/main
python3 - "$D/.claude/skills/ci-local/ci-scope.sh" << 'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
old = "    apps/web/* | packages/*) echo web e2e rules md ;; # // rule: rule-lint-runs-on-web-change\n"
new = "    apps/*) echo md ;;\n"
if old not in text:
    raise SystemExit("scope line missing")
path.write_text(text.replace(old, new, 1))
PY
mkdir -p "$D/apps/web/src"
printf '# Note\n\nA short note.\n' > "$D/apps/web/src/note.md"
git -C "$D" add .claude/skills/ci-local/ci-scope.sh apps/web/src/note.md
git -C "$D" commit -q -m 'remap apps'
main_push refused 'apps/web/src/note.md' \
  'push that remaps apps to md and adds a code path' git push origin HEAD:main

# A markdownlint config in the push, including one markdownlint would execute.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c lintcfg origin/main
mkdir -p "$D/docs"
printf '%s\n' '{ "default": false }' > "$D/docs/.markdownlint.jsonc"
git -C "$D" add docs/.markdownlint.jsonc && git -C "$D" commit -q -m 'lint config'
main_push refused 'rule: a markdownlint configuration cannot change on main: docs/.markdownlint.jsonc' \
  'push of docs/.markdownlint.jsonc to main' git push origin HEAD:main
git -C "$D" fetch -q origin
git -C "$D" switch -q -c lintmjs origin/main
printf '%s\n' 'export default {}' > "$D/docs/.markdownlint-cli2.mjs"
git -C "$D" add docs/.markdownlint-cli2.mjs && git -C "$D" commit -q -m 'lint script'
main_push refused 'rule: a markdownlint configuration cannot change on main: docs/.markdownlint-cli2.mjs' \
  'push of docs/.markdownlint-cli2.mjs to main' git push origin HEAD:main

# The remote sha is not a commit in this clone.
zero=$(printf '%040d' 0)
missing=$(printf 'a%.0s' {1..40})
tip=$(git -C "$D" rev-parse origin/main)
hook_line() {
  local needle=$1 label=$2 line=$3 err status
  err=$(cd "$D" && printf '%s\n' "$line" | bash "$land_hook" origin url 2>&1) && status=0 || status=$?
  if [ "$status" -ne 0 ] && printf '%s\n' "$err" | grep -qF -- "$needle"; then
    echo "ok    refused  $label"
  else
    echo "FAIL  wanted refused, got exit $status:  $label"
    printf '%s\n' "$err" | sed 's/^/      /'
    fails=$((fails + 1))
  fi
}
hook_line 'rule: main on the remote is not in this clone; fetch first.' \
  'push to main when the remote sha is all zeros' \
  "refs/heads/main $tip refs/heads/main $zero"
hook_line 'rule: main on the remote is not in this clone; fetch first.' \
  'push to main when the remote sha is not in this clone' \
  "refs/heads/main $tip refs/heads/main $missing"

# Listing the changed paths failed.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c listed origin/main
printf '# Note\n\nA short note from the list check.\n' > "$D/docs/listed.md"
git -C "$D" add docs/listed.md && git -C "$D" commit -q -m listed
# git puts its exec directory first on PATH inside a hook, so a PATH shim
# never runs there. BASH_ENV defines a git function for this push only, and
# that function fails diff-tree.
cat > "$T/fail-diff-tree.sh" << 'EOF'
git() {
  prev=
  cmd=
  for arg in "$@"; do
    if [ "$prev" = -C ] || [ "$prev" = -c ]; then prev=; continue; fi
    case $arg in
      -C|-c) prev=$arg; continue ;;
      --*) continue ;;
      -*) continue ;;
    esac
    cmd=$arg
    break
  done
  if [ "$cmd" = diff-tree ]; then
    echo "forced diff-tree failure" >&2
    return 3
  fi
  command git "$@"
}
EOF
main_push refused 'rule: the changed paths could not be listed.' \
  'changed path list command failed' env BASH_ENV="$T/fail-diff-tree.sh" git push origin HEAD:main

# An empty diff is refused even when the copy of ci-scope.sh on main would call every path docs.
git -C "$OTHER" pull -q --ff-only
printf '%s\n' '#!/bin/bash' 'printf "%s\n" server=false web=false e2e=false board=false tooling=false rules=false md=true' \
  > "$OTHER/.claude/skills/ci-local/ci-scope.sh"
git -C "$OTHER" add .claude/skills/ci-local/ci-scope.sh && git -C "$OTHER" commit -q -m 'permissive scope' && git -C "$OTHER" push -q origin main
git -C "$D" fetch -q origin
git -C "$D" switch -q -c empty-scope origin/main
git -C "$D" commit -q --allow-empty -m 'empty on permissive scope'
main_push refused 'rule: changed paths are not docs or board only.' \
  'empty commit when ci-scope.sh would accept an empty list' git push origin HEAD:main
git -C "$OTHER" pull -q --ff-only
cp "$REPO/.claude/skills/ci-local/ci-scope.sh" "$OTHER/.claude/skills/ci-local/ci-scope.sh"
git -C "$OTHER" add .claude/skills/ci-local/ci-scope.sh && git -C "$OTHER" commit -q -m 'restore scope' && git -C "$OTHER" push -q origin main

# Put the remote main back when a case that must be refused was let through,
# so a later case still starts from the fixture board.
rewind_main() {
  local before=$1 now
  now=$(git --git-dir="$BARE" rev-parse refs/heads/main)
  if [ "$now" != "$before" ]; then
    git --git-dir="$BARE" update-ref refs/heads/main "$before"
  fi
}

# A .gitattributes file can hide a ticket from git archive. The no area
# ticket would then skip markdownlint and the board check.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c hidden origin/main
printf '%s\n' 'tasks/lls-9002*.md export-ignore' > "$D/backlog/.gitattributes"
cat > "$D/backlog/tasks/lls-9002 - no-area.md" << 'FIX'
---
id: LLS-9002
title: No area
status: To Do
assignee: []
created_date: '2026-11-15 08:00'
labels: []
dependencies: []
priority: medium
type: feature
---

## Description

A ticket with no area label.
FIX
git -C "$D" add backlog/.gitattributes "backlog/tasks/lls-9002 - no-area.md"
git -C "$D" commit -q -m 'hide the ticket'
before_hidden=$(git --git-dir="$BARE" rev-parse refs/heads/main)
main_push refused 'rule: a gitattributes file cannot change on main: backlog/.gitattributes' \
  'no area ticket hidden by backlog/.gitattributes export-ignore' git push origin HEAD:main
rewind_main "$before_hidden"

# Two docs paths that differ only by case. On a case insensitive file system
# the extract keeps one file, so the bytes no longer match the pushed commit.
case_probe="$T/case-probe"
mkdir -p "$case_probe"
echo x > "$case_probe/Bad"
if [ -f "$case_probe/bad" ]; then
  git -C "$D" fetch -q origin
  git -C "$D" switch -q -c casepair origin/main
  long_case='This line is deliberately far longer than eighty characters so that MD013 fires on it.'
  dirty=$(printf '# Doc\n\n%s\n' "$long_case" | git -C "$D" hash-object -w --stdin)
  clean=$(printf '# Doc\n\nA short note.\n' | git -C "$D" hash-object -w --stdin)
  git -C "$D" update-index --add --cacheinfo "100644,$dirty,docs/Bad.md"
  git -C "$D" update-index --add --cacheinfo "100644,$clean,docs/bad.md"
  git -C "$D" -c core.hooksPath=/dev/null commit -q -m 'case pair'
  if [ "$(git -C "$D" rev-parse 'HEAD:docs/Bad.md')" = "$(git -C "$D" rev-parse 'HEAD:docs/bad.md')" ]; then
    echo "FAIL  case collision fixture collapsed to one blob"
    fails=$((fails + 1))
  else
    before_case=$(git --git-dir="$BARE" rev-parse refs/heads/main)
    main_push refused 'rule: the extracted file does not match the pushed commit: docs/Bad.md' \
      'docs/Bad.md and docs/bad.md in one push on a case insensitive file system' \
      git push origin HEAD:main
    rewind_main "$before_case"
  fi
else
  echo "note  case collision push skipped: the temp dir file system is case sensitive"
fi
rm -rf "$case_probe"

# A changed path that holds a newline. git archive can store it; the
# classifier must not read it one line at a time.
git -C "$D" fetch -q origin
nl_blob=$(printf '# Note\n\nA short note.\n' | git -C "$D" hash-object -w --stdin)
nl_tip=$(git -C "$D" rev-parse origin/main)
nl_when=$(date +%s)
if git -C "$D" fast-import --quiet <<EOF
commit refs/heads/nlpath
committer t <t@t> $nl_when +0000
data <<EOM
newline path
EOM
from $nl_tip
M 100644 $nl_blob "docs/bad\nname.md"
EOF
then
  # grep for a newline is always true. A real newline in the path splits
  # out a line whose whole text is name.md.
  nl_parts=$(git -C "$D" ls-tree -r --name-only -z nlpath | tr '\0' '\n' | grep -c '^name.md$' || true)
  if [ "$nl_parts" -eq 1 ]; then
    before_nl=$(git --git-dir="$BARE" rev-parse refs/heads/main)
    main_push refused 'rule: a changed path holds a newline.' \
      'push of a changed path that holds a newline' git push origin nlpath:main
    rewind_main "$before_nl"
  else
    echo "FAIL  the newline path did not split out name.md (count $nl_parts)"
    fails=$((fails + 1))
  fi
else
  echo "note  newline path not created; git would not store it in this temp repo"
fi

# backlog/.markdownlint.jsonc is under backlog, so the name rule allows it.
# {"default": false} would silence the lint break in the ticket beside it.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c lintback origin/main
printf '%s\n' '{ "default": false }' > "$D/backlog/.markdownlint.jsonc"
cat > "$D/backlog/tasks/lls-9003 - breaks-lint.md" << 'FIX'
---
id: LLS-9003
title: Breaks lint
status: To Do
assignee: []
created_date: '2026-11-15 08:00'
labels:
  - tooling
dependencies: []
priority: medium
type: feature
---

## Description
A ticket that breaks the lint.

## Acceptance Criteria

- [ ] #1 It stays on the board.
FIX
git -C "$D" add backlog/.markdownlint.jsonc "backlog/tasks/lls-9003 - breaks-lint.md"
git -C "$D" -c core.hooksPath=/dev/null commit -q -m 'lint config under backlog'
before_lint=$(git --git-dir="$BARE" rev-parse refs/heads/main)
main_push refused 'rule: a markdownlint configuration cannot change on main: backlog/.markdownlint.jsonc' \
  'backlog/.markdownlint.jsonc that turns lint off, beside a ticket that breaks the lint' \
  git push origin HEAD:main
rewind_main "$before_lint"

# Deleting a markdown file leaves nothing to extract. That is allowed.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c deletemd origin/main
if [ -f "$D/docs/note.md" ]; then
  git -C "$D" rm -q docs/note.md
  git -C "$D" commit -q -m 'delete a doc'
  main_push allowed '' 'delete of a markdown file on main' git push origin HEAD:main
else
  echo "FAIL  docs/note.md was not on main, so the delete case could not run"
  fails=$((fails + 1))
fi

# Mode 120000 is a symlink. Only 100644 and 100755 may be linted.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c linkmd origin/main
link_blob=$(printf 'note.md' | git -C "$D" hash-object -w --stdin)
git -C "$D" update-index --add --cacheinfo "120000,$link_blob,docs/link.md"
git -C "$D" -c core.hooksPath=/dev/null commit -q -m 'symlink doc'
before_link=$(git --git-dir="$BARE" rev-parse refs/heads/main)
main_push refused 'rule: the changed path is not a regular file in the pushed commit: docs/link.md' \
  'markdown path whose mode is not a regular file' git push origin HEAD:main
rewind_main "$before_link"

# A long code push names at most 20 rejected paths, then how many remain.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c manycode origin/main
mkdir -p "$D/apps/web/src"
k=1
while [ "$k" -le 25 ]; do
  printf 'export const n = %s\n' "$k" > "$D/apps/web/src/f$k.ts"
  k=$((k + 1))
done
git -C "$D" add apps/web/src
git -C "$D" commit -q -m 'many code files'
before_many=$(git --git-dir="$BARE" rev-parse refs/heads/main)
many_err=$(cd "$D" && git push origin HEAD:main 2>&1) && many_status=0 || many_status=$?
after_many=$(git --git-dir="$BARE" rev-parse refs/heads/main)
many_named=$(printf '%s\n' "$many_err" | grep -c 'rule: changed paths are not docs or board only: apps/web/src/f' || true)
many_more=$(printf '%s\n' "$many_err" | grep -c '^pre-push: and 5 more$' || true)
if [ "$many_status" -ne 0 ] && [ "$after_many" = "$before_many" ] && [ "$many_named" -eq 20 ] && [ "$many_more" -eq 1 ]; then
  echo "ok    refused  a code push names 20 paths and says pre-push: and 5 more"
else
  echo "FAIL  wanted 20 paths and pre-push: and 5 more, got status $many_status named $many_named more $many_more:  a code push names 20 paths and says pre-push: and 5 more"
  printf '%s\n' "$many_err" | sed 's/^/      /'
  fails=$((fails + 1))
fi

# The pusher's core.autocrlf must not make git archive rewrite the extract.
git -C "$D" fetch -q origin
git -C "$D" switch -q -c autocrlf origin/main
mkdir -p "$D/docs"
printf '# Note\n\nA short note.\n' > "$D/docs/crlf.md"
git -C "$D" add docs/crlf.md && git -C "$D" commit -q -m 'docs under autocrlf'
git -C "$D" config core.autocrlf true
main_push allowed '' 'clean docs push with core.autocrlf=true' git push origin HEAD:main
git -C "$D" config --unset core.autocrlf || true

# Lanes push from a linked worktree, not from the main checkout.
# An allowed docs push does not prove the hook ran. A code push from the
# same worktree must be refused.
git -C "$D" fetch -q origin
lane="$T/lane"
git -C "$D" worktree add -q -b lane-docs "$lane" origin/main
mkdir -p "$lane/docs"
printf '# Note\n\nA short note from the lane.\n' > "$lane/docs/lane.md"
git -C "$lane" add docs/lane.md && git -C "$lane" commit -q -m 'from the lane'
before_lane=$(git --git-dir="$BARE" rev-parse refs/heads/main)
lane_err=$(git -C "$lane" push origin HEAD:main 2>&1) && lane_status=0 || lane_status=$?
after_lane=$(git --git-dir="$BARE" rev-parse refs/heads/main)
if [ "$lane_status" -eq 0 ] && [ "$after_lane" != "$before_lane" ] \
  && [ "$after_lane" = "$(git -C "$lane" rev-parse HEAD)" ]; then
  echo "ok    allowed  docs only push to main from a linked worktree"
else
  echo "FAIL  wanted allowed, got exit $lane_status:  docs only push to main from a linked worktree"
  printf '%s\n' "$lane_err" | sed 's/^/      /'
  fails=$((fails + 1))
fi
mkdir -p "$lane/apps/web/src"
printf 'export const n = 1\n' > "$lane/apps/web/src/x.ts"
git -C "$lane" add apps/web/src/x.ts && git -C "$lane" commit -q -m 'code from the lane'
before_lane_code=$(git --git-dir="$BARE" rev-parse refs/heads/main)
lane_code_err=$(git -C "$lane" push origin HEAD:main 2>&1) && lane_code_status=0 || lane_code_status=$?
after_lane_code=$(git --git-dir="$BARE" rev-parse refs/heads/main)
if [ "$lane_code_status" -ne 0 ] && [ "$after_lane_code" = "$before_lane_code" ] \
  && printf '%s\n' "$lane_code_err" | grep -qF -- 'rule: changed paths are not docs or board only: apps/web/src/x.ts'; then
  echo "ok    refused  code push to main from a linked worktree"
else
  echo "FAIL  wanted refused, got exit $lane_code_status:  code push to main from a linked worktree"
  printf '%s\n' "$lane_code_err" | sed 's/^/      /'
  fails=$((fails + 1))
fi
git -C "$D" worktree remove -q "$lane" 2>/dev/null || true

# A root markdown file whose name is pathspec magic. Plain ls-tree prints
# nothing for these names, so a hook that treats an empty line as a deletion
# skips the lint and allows the push. Each name carries a long line.
colon_i=0
for colon_name in ':bad.md' ':(top)bad.md' ':(literal)bad.md'; do
  colon_i=$((colon_i + 1))
  git -C "$D" reset -q --hard
  git -C "$D" fetch -q origin
  git -C "$D" switch -q -c "colonname$colon_i" origin/main
  colon_blob=$(printf '# Doc\n\n%s\n' "$long" | git -C "$D" hash-object -w --stdin)
  git -C "$D" update-index --add --cacheinfo "100644,$colon_blob,$colon_name"
  git -C "$D" -c core.hooksPath=/dev/null commit -q -m 'pathspec name'
  colon_plain=$(git -C "$D" ls-tree HEAD -- "$colon_name")
  colon_lit=$(git -C "$D" --literal-pathspecs ls-tree HEAD -- "$colon_name")
  if [ -n "$colon_plain" ] || ! printf '%s\n' "$colon_lit" | grep -qF -- "$colon_name"; then
    echo "FAIL  $colon_name was not stored as a pathspec miss"
    fails=$((fails + 1))
    continue
  fi
  before_colon=$(git --git-dir="$BARE" rev-parse refs/heads/main)
  main_push refused "rule: markdownlint failed: $colon_name" \
    "push of $colon_name with a long line" git push origin HEAD:main
  rewind_main "$before_colon"
done

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
