#!/usr/bin/env bash
# The ci gate (LLS-16): decide which ci jobs a push needs from the files it
# changed, so a job runs only when something it reads changed.
#
#   ci-changes.sh                 in CI: finds the changed files itself and
#                                 writes server=, web= and images= to
#                                 $GITHUB_OUTPUT (to stdout when unset)
#   ci-changes.sh classify EVENT  reads changed paths, one per line, on stdin;
#                                 EVENT is pr, main or tag
#
# A job is skipped only when every changed file is known not to matter to it,
# so a path nobody listed runs every test job. When the changed files cannot
# be found, everything runs. Tests: .github/scripts/ci-changes.test.sh.
set -euo pipefail

# The files no ci test job reads. The board job runs on every push anyway.
# The brand kit is the exception: the course format suite checks every SVG
# in it (packages/course-format/test/kit.test.ts).
nothing_reads() {
  case $1 in
    brand/illustrations/kit/*) return 1 ;;
    backlog/* | docs/* | brand/* | .claude/* | .githooks/* | .github/scripts/board-check* | .github/scripts/ci-changes.test.sh | .github/scripts/ci-minutes*) return 0 ;;
    .gitignore | .markdownlint.jsonc | deploy/compose.yaml) return 0 ;;
    */*) return 1 ;;
    *.md) return 0 ;;
  esac
  return 1
}

# The files only the web job reads; the server job never reads them.
web_only() {
  case $1 in
    apps/web/* | packages/* | package.json | pnpm-lock.yaml | pnpm-workspace.yaml) return 0 ;;
    brand/illustrations/kit/*) return 0 ;;
  esac
  return 1
}

# The files only the server job reads. Its golden fixtures are checked by
# the web suite too, so they are not here.
server_only() {
  case $1 in
    server/tests/fixtures/*) return 1 ;;
    server/* | Cargo.toml | Cargo.lock | concepts/* | deploy/preview*) return 0 ;;
  esac
  return 1
}

# The files that define an image and that no test job reads: on a pull
# request only these build one.
docker_files() {
  case $1 in
    deploy/*.Dockerfile | deploy/nginx.conf | .dockerignore) return 0 ;;
  esac
  return 1
}

# Everything the Dockerfiles copy, beyond the Docker files above; on main a
# change to any of it builds the images. The test checks this against the
# COPY lines.
image_sources() {
  case $1 in
    Cargo.toml | Cargo.lock | server/* | package.json | pnpm-lock.yaml | pnpm-workspace.yaml) return 0 ;;
    apps/web/* | packages/course-format/* | courses/*) return 0 ;;
  esac
  return 1
}

# The gate and the workflow: a change to either runs everything.
gate_files() {
  case $1 in
    .github/workflows/ci.yml | .github/scripts/ci-changes.sh) return 0 ;;
  esac
  return 1
}

classify() {
  local event=$1 server=false web=false images=false any=false path
  case $event in pr | main) ;; *) server=true web=true images=true ;; esac
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    any=true
    if gate_files "$path"; then
      server=true web=true images=true
      continue
    fi
    nothing_reads "$path" && continue
    if docker_files "$path"; then
      images=true
      continue
    fi
    web_only "$path" || server=true
    server_only "$path" || web=true
    if [ "$event" = main ] && image_sources "$path"; then images=true; fi
  done
  [ "$any" = true ] || server=true web=true images=true
  printf 'server=%s\nweb=%s\nimages=%s\n' "$server" "$web" "$images"
}

# The changed files of this push, or nothing when they cannot be known.
# The kind of push: pr, main, or unknown (a tag, or a run outside CI), for
# which everything runs.
event() {
  case ${GITHUB_EVENT_NAME:-}:${GITHUB_REF:-} in
    pull_request:*) echo pr ;;
    push:refs/heads/*) echo main ;;
    *) echo unknown ;;
  esac
}

# The changed files of a pr or main push. --no-renames lists both sides of
# a move, so a file moved out of a job's area still runs that job.
changed() {
  local green
  if [ "$1" = pr ]; then
    # The checkout is the merge commit; its first parent is the base tip.
    git -c core.quotepath=off diff --no-renames --name-only HEAD^1 HEAD
    return
  fi
  # A tag, or a run outside CI, runs everything without asking GitHub.
  [ "$1" = main ] || return 1
  # On main, everything since the last main commit whose ci run succeeded,
  # so a push under [skip ci] or a failed run stays covered until main is
  # green again. When there is no such commit, the lookup fails, or what it
  # returns is not an ancestor of HEAD, the ancestor check fails, and then
  # everything runs.
  green=$(gh run list --workflow ci.yml --branch main --event push --status success \
    --limit 1 --json headSha --jq '.[0].headSha')
  git merge-base --is-ancestor "$green" HEAD 2>/dev/null || return 1
  git -c core.quotepath=off diff --no-renames --name-only "$green" HEAD
}

main() {
  local kind files result
  if [ "${1:-}" = classify ]; then
    classify "${2:-unknown}"
    return
  fi
  kind=$(event)
  if files=$(changed "$kind"); then
    result=$(printf '%s\n' "$files" | classify "$kind")
  else
    result=$(classify unknown </dev/null)
  fi
  printf '%s\n' "$result"
  if [ -n "${GITHUB_OUTPUT:-}" ]; then printf '%s\n' "$result" >>"$GITHUB_OUTPUT"; fi
}

main "$@"
