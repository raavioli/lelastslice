#!/bin/bash
# The scope map for ci-local (LLS-22): which groups of CI steps a change can
# affect. Groups: server (cargo, the preview test), web (the pnpm steps and
# the course validation), e2e (Playwright), board (board-check), tooling (the
# hook, guard and runner tests), rules (the lint of the lines tagged "// rule:",
# which reads apps, packages and server, LLS-45), campus (the campus guard,
# LLS-63), video (the video builder's tests, LLS-97) and md (the Markdown lint).
#
#   ci-scope.sh classify   reads changed paths, one per line, on stdin
#   ci-scope.sh            finds the changed files of the repo it is run in:
#                          everything since the merge base with origin/main,
#                          committed, staged, modified and untracked
#
# Prints one line per group, group=true or group=false. A group is false only
# when every changed path is known not to touch it. A path nobody listed, an
# empty change list, or a diff base that cannot be found turns every group on:
# unknown means everything. Test: ci-scope.test.sh.
set -uo pipefail

ALL_GROUPS=(server web e2e board tooling rules campus video md)

# The groups one path touches, space separated; "all" for a path that runs
# everything (the workflow, the runner and this map, or an unlisted path).
groups_of() {
  case $1 in
    .github/workflows/* | .claude/skills/ci-local/*) echo all ;;
    # .githooks/pre-commit.test.sh reads doc-1 and checks it names the commits it does not gate
    backlog/docs/*) echo board tooling md ;;
    backlog/*) echo board md ;;
    docs/*) echo md ;;
    .claude/* | .githooks/* | .gitignore | .markdownlint.jsonc) echo tooling md ;;
    .github/scripts/only-check*) echo web tooling md ;;
    # campus-guard.mjs checks courses/campus.json; the rule line lint still runs
    .github/scripts/campus-guard*) echo board tooling rules campus md ;;
    # rule-control.mjs, the rule line lint itself, lives here
    .github/scripts/*) echo board tooling rules md ;;
    # the course format suite checks every SVG of the kit
    brand/illustrations/kit/*) echo web md ;;
    brand/*) echo md ;;
    # the golden fixtures are checked by the server and by the web suite
    server/tests/fixtures/*) echo server web e2e rules md ;;
    server/*) echo server rules md ;; # // rule: rule-lint-runs-on-server-change
    Cargo.toml | Cargo.lock | concepts/*) echo server md ;;
    deploy/*) echo server tooling md ;;
    # the campus guard reads courses/campus.json (LLS-63); other course files do not
    courses/campus.json) echo server web e2e campus md ;;
    # the video tests read an episode's lecture.json and its tracked captions
    courses/*/episodes/*) echo server web e2e video md ;;
    courses/*) echo server web e2e md ;;
    # the video builder is Python under uv: its own tests, the Markdown lint, and the rule line
    # lint, which reads the .mjs files of the kit generator under packages
    packages/video/*) echo video rules md ;;
    apps/web/* | packages/*) echo web e2e rules md ;; # // rule: rule-lint-runs-on-web-change
    package.json | pnpm-lock.yaml | pnpm-workspace.yaml) echo web e2e md ;;
    # any other folder is unknown; a root Markdown file is only linted
    */*) echo all ;;
    *.md) echo md ;;
    *) echo all ;;
  esac
}

classify() {
  local path any=no g
  local -a gs
  local on=" "   # bash 3.2 (macOS) has no associative arrays: a padded word list
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    any=yes
    read -ra gs <<<"$(groups_of "$path")"
    [ "${gs[0]}" = all ] && gs=("${ALL_GROUPS[@]}")
    for g in "${gs[@]}"; do on="$on$g "; done
  done
  [ "$any" = yes ] || on=" ${ALL_GROUPS[*]} "
  for g in "${ALL_GROUPS[@]}"; do
    case $on in *" $g "*) printf '%s=true\n' "$g" ;; *) printf '%s=false\n' "$g" ;; esac
  done
}

# The changed files since the merge base with origin/main, or nothing (which
# classifies as everything) when the base cannot be found. --no-renames lists
# both sides of a move, so a file moved out of an area still runs it.
changed() {
  local base
  base=$(git merge-base origin/main HEAD 2>/dev/null) || return 0
  git -c core.quotepath=off diff --no-renames --name-only "$base"
  git -c core.quotepath=off ls-files --others --exclude-standard
}

case "${1:-}" in
  classify) classify ;;
  "") changed | classify ;;
  *) echo "usage: ci-scope.sh [classify]" >&2; exit 2 ;;
esac
