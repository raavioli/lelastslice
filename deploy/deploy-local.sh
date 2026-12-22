#!/usr/bin/env bash
# Deploy a published main commit on this Mac (LLS-74.1, decision-34). Run:
#   bash deploy/deploy-local.sh SHA
#   bash deploy/deploy-local.sh --print-state   (print the state file's path)
#   bash deploy/deploy-local.sh --print-media   (print the media folder's path)
# SHA is a full 40 hex commit whose images cd.yml published as
# ghcr.io/raavioli/lelastslice-server:SHA and lelastslice-web:SHA. The images
# must be public, so nothing here logs in to a registry. A pull the registry
# denies has two causes, a package never published and a package published
# private, so the message names both and points at both runbook steps:
# run cd.yml first (docs/deploy.md, "Deploy a main commit", step 3), then
# make the packages public ("First publish: make the packages public").
# It uses the docker context colima-pilot, the Colima profile named pilot,
# apart from testdb (which the tests own) and ci, and never changes the
# active context. If the context is missing, or its daemon is stopped, it
# refuses and prints the command that makes it:
#   colima start --profile pilot --activate=false
# Then: pull both images at SHA; run deploy/compose.prod.yaml under the
# project name lls-pilot with LLS_SHA=SHA, waiting for health; run
# deploy/smoke.sh against http://127.0.0.1:8181 and :8180; and only then
# record SHA and the two image digests as the last good sha, in a file under the repository's git
# common dir (lls-pilot/last-good), never in a worktree. On any failure after
# the pull and before the smoke passes it brings the last good sha back up and
# exits 1 saying so; with no
# last good sha it takes the stack down (the database volume stays) and
# says that. A failed pull changes nothing and says so.
# The one failure after the smoke that does not roll back is writing the state
# file (the folder, the temporary file, the write, the move into place): the new
# sha has passed its smoke test, so it stays running, and the script names the
# step that failed, says the sha is NOT recorded as the last good sha (the
# earlier last good sha stays in the file, untouched), says to fix the cause
# and run deploy-local.sh with the same sha again (which smokes and records it),
# and exits 1.
# The pilot uses 127.0.0.1:8180 (server) and :8181 (web), apart from the dev
# stack's 8080 and 8081; a port held by anything else, named with its holder,
# refuses the deploy before anything starts.
# A rollback past a database migration cannot work; when the server log shows
# the migration error the script says so and points to the backup (LLS-77).
# Any other failed rollback names the step that failed and does not blame the
# database.
# Exit 0 deployed, 1 failed (rolled back where it could; or, for the state
# write only, the new sha is running and smoked but not recorded), 2 refused
# to start.
# LLS_MEDIA_DIR names the episode video folder (default: media in the main
# checkout); it must exist and be absolute, and is mounted read only.
# Settings for tests: LLS_PILOT_STATE (state folder), LLS_SMOKE (smoke
# script), LLS_REPO_ROOT. Tests, with a stubbed docker and smoke:
# deploy/deploy-local.test.sh.
set -u
ROOT=${LLS_REPO_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
compose=$ROOT/deploy/compose.prod.yaml
smoke=${LLS_SMOKE:-$ROOT/deploy/smoke.sh}
state_dir=${LLS_PILOT_STATE:-$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)/lls-pilot}
state_file=$state_dir/last-good
# The media folder compose mounts read only: an absolute path, by default the
# main checkout's media folder (the parent of the git common dir), so a run from
# a lane worktree, which has no media of its own, finds the same files.
media=${LLS_MEDIA_DIR:-$(dirname "$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)")/media}
if [ "${1:-}" = "--print-state" ]; then echo "$state_file"; exit 0; fi
if [ "${1:-}" = "--print-media" ]; then echo "$media"; exit 0; fi
if [ "$#" != 1 ]; then echo "usage: deploy-local.sh SHA   (a full 40 hex main commit with published images)" >&2; exit 2; fi
sha=$1
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "deploy-local: '$sha' is not a full 40 hex commit sha" >&2; exit 2; }

case $media in
  /*) ;;
  *) echo "deploy-local: LLS_MEDIA_DIR must be an absolute path, not '$media'" >&2; exit 2 ;;
esac
if ! [ -d "$media" ]; then
  echo "deploy-local: media folder $media does not exist; make it, or set LLS_MEDIA_DIR to the folder that holds the episode videos" >&2
  exit 2
fi
export LLS_MEDIA_DIR=$media

start_cmd="colima start --profile pilot --activate=false"
docker=(docker --context colima-pilot)
if ! docker context inspect colima-pilot >/dev/null 2>&1; then
  echo "deploy-local: the docker context colima-pilot does not exist. Create the Colima profile named pilot with: $start_cmd" >&2
  exit 2
fi
if ! "${docker[@]}" info >/dev/null 2>&1; then
  echo "deploy-local: the docker daemon behind colima-pilot is not answering. Start it with: $start_cmd" >&2
  exit 2
fi

# The last good sha is the first field of the state file. It stays the rollback
# target when SHA is that same sha: a failed redeploy puts it back.
prev=$(awk 'NR == 1 { print $1 }' "$state_file" 2>/dev/null || true)
# The pilot has its own ports, apart from the dev stack's 8080 and 8081.
web_port=8181
server_port=8180
web_url=http://127.0.0.1:$web_port
health_url=http://127.0.0.1:$server_port/healthz

# port_holder <port>: print who listens on that loopback port and return 0, or
# return 1 when nobody does. lsof names the holder; without lsof a connect
# probe says only that something answers.
port_holder() {
  local out name pid
  if command -v lsof >/dev/null 2>&1; then
    out=$(lsof -nP -iTCP:"$1" -sTCP:LISTEN -Fpc 2>/dev/null) || true
    [ -n "$out" ] || return 1
    pid=$(printf '%s\n' "$out" | sed -n 's/^p//p' | head -1)
    name=$(printf '%s\n' "$out" | sed -n 's/^c//p' | head -1)
    echo "${name:-an unknown process} (pid ${pid:-unknown})"
  else
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null || return 1
    echo "an unknown process (lsof is not installed)"
  fi
}

# The pilot's own containers hold their ports on a redeploy. Otherwise a port
# that is taken, by the dev stack for one, is refused before anything starts,
# so the smoke test cannot answer from the wrong stack.
if [ -z "$("${docker[@]}" ps -q --filter label=com.docker.compose.project=lls-pilot 2>/dev/null)" ]; then
  for p in "$server_port" "$web_port"; do
    if holder=$(port_holder "$p"); then
      echo "deploy-local: port $p is taken by $holder; the pilot needs 127.0.0.1:$server_port and :$web_port (the dev stack uses 8080 and 8081). Stop that process and run again" >&2
      exit 2
    fi
  done
fi

# up_at <sha>: run the prod compose at that sha and wait for health.
up_at() {
  LLS_SHA=$1 "${docker[@]}" compose -p lls-pilot -f "$compose" up -d --wait --wait-timeout 180
}

# rollback_to <sha>: bring that sha back up and smoke it. When that fails, it
# blames a migration only if the server log shows the migration error
# (sea-orm-migration: "this migration has been applied but its file is
# missing"); otherwise it names the step that failed, the redeploy or the
# smoke, and says the database is not the cause it can see.
rollback_to() {
  local step=""
  echo "deploy-local: going back to the last good sha $1" >&2
  if ! up_at "$1"; then
    step="the docker compose up of $1"
  elif ! bash "$smoke" "$web_url" "$health_url"; then
    step="the smoke test of $1"
  fi
  if [ -z "$step" ]; then
    echo "deploy-local: rolled back to $1; the deploy of $sha did not stand" >&2
    return
  fi
  echo "deploy-local: ROLLBACK FAILED: $1 did not come back healthy; the stack needs a person" >&2
  # The server runs its migrations at start and exits when the database holds
  # one its binary does not have, so a rollback past a migration cannot come
  # back healthy. Nothing here can undo a migration.
  if LLS_SHA=$1 "${docker[@]}" compose -p lls-pilot -f "$compose" logs --no-color --tail 200 server 2>&1 \
    | grep -q 'this migration has been applied but its file is missing'; then
    echo "deploy-local: rollback failed; the database has migrations newer than $1; restore from backup (LLS-77)" >&2
  else
    echo "deploy-local: the step that failed was $step; the server log shows no migration error, so the database is not the cause it can see" >&2
  fi
}

# fail_deploy <reason>: say why, go back, exit 1.
fail_deploy() {
  echo "deploy-local: $* ($sha)" >&2
  if [ -n "$prev" ]; then
    rollback_to "$prev"
  else
    echo "deploy-local: no last good sha to go back to; taking the stack down (the database volume stays)" >&2
    # LLS_SHA is set, or compose refuses to read the file and nothing comes down.
    if ! LLS_SHA=$sha "${docker[@]}" compose -p lls-pilot -f "$compose" down >/dev/null; then
      echo "deploy-local: the stack did NOT come down; $sha may still be running" >&2
    fi
  fi
  exit 1
}

for img in "ghcr.io/raavioli/lelastslice-server:$sha" "ghcr.io/raavioli/lelastslice-web:$sha"; do
  if ! pull_err=$("${docker[@]}" pull "$img" 2>&1 >/dev/null); then
    [ -z "$pull_err" ] || echo "$pull_err" >&2
    echo "deploy-local: could not pull $img; nothing was changed${prev:+, $prev is still running}" >&2
    # A package first published by a workflow is private until someone makes it
    # public in the package settings (docs/deploy.md); the pull is anonymous.
    if printf '%s' "$pull_err" | grep -Eqi 'denied|unauthorized|requires authentication'; then
      echo "deploy-local: the registry denied an anonymous pull: the package is not published yet, or it is published private. If it was never published, run cd.yml first (docs/deploy.md, Deploy a main commit, step 3); then make both packages public (docs/deploy.md, First publish: make the packages public), then run again" >&2
    fi
    exit 1
  fi
done

up_at "$sha" || fail_deploy "docker compose up did not come up healthy"
if ! bash "$smoke" "$web_url" "$health_url"; then fail_deploy "the smoke test failed"; fi

# state_fail <step>: the new sha passed its smoke and stays running; the state
# was not written, so say which step failed and that the last good sha is not it.
state_fail() {
  # Only a regular file: a state_tmp that names a device is never removed.
  [ -f "${state_tmp:-}" ] && rm -f "$state_tmp"
  echo "deploy-local: $1; $sha is running and passed its smoke test but is NOT recorded as the last good sha${prev:+ ($prev is still the last good sha)}; fix the cause, then run deploy-local.sh $sha again, which smokes and records it" >&2
  exit 1
}
state_tmp=""
mkdir -p "$state_dir" || state_fail "could not make the state folder $state_dir"
state_tmp=$(mktemp "$state_dir/last-good.XXXXXX") || state_fail "could not make the temporary state file in $state_dir"
# The state line: the sha, then the digests the registry gave the two images.
digest_of() { "${docker[@]}" image inspect --format '{{index .RepoDigests 0}}' "$1" 2>/dev/null || true; }
srv_digest=$(digest_of "ghcr.io/raavioli/lelastslice-server:$sha")
web_digest=$(digest_of "ghcr.io/raavioli/lelastslice-web:$sha")
printf '%s server=%s web=%s\n' "$sha" "${srv_digest:-unknown}" "${web_digest:-unknown}" >"$state_tmp" || state_fail "could not write the state file $state_tmp"
mv "$state_tmp" "$state_file" || state_fail "could not move the state file into place at $state_file"
echo "deploy-local: $sha is deployed at $web_url and recorded as the last good sha"
