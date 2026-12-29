#!/usr/bin/env bash
# RETIRED 2026-12-09 (decision-39, LLS-95). Kept by founder ruling 2026-12-09.
# Using it again needs the repository made private, or require_private
# changed, with the public repo risk decision-39 describes. require_private
# refuses to register on a public repository, and this repository is public.
# CI runs on the GitHub hosted ubuntu-24.04-arm runner (the images amd64 leg
# on ubuntu-24.04, LLS-186.3).
# The self hosted GitHub Actions runner for raavioli/lelastslice (LLS-17):
# the official actions/runner image with what ci.yml's jobs need added (the
# Dockerfile beside this script), in a Colima Linux VM on this Mac. Each
# container registers ephemeral, takes one job, exits, and a fresh one with a
# fresh registration token takes its place.
# Usage: bash deploy/ci-runner/runner.sh up|down|status
# Tests: bash deploy/ci-runner/runner.test.sh
set -u

REPO=raavioli/lelastslice
URL="https://github.com/$REPO"
LABELS=self-hosted,linux,arm64
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOCKERFILE="$HERE/Dockerfile"
# Built in the VM from the Dockerfile; the tag follows its content, so a
# changed Dockerfile is a new image.
IMAGE="lls-ci-runner:$(shasum -a 256 "$DOCKERFILE" 2>/dev/null | cut -c1-12)"
PROFILE=${LLS_CI_PROFILE:-ci}
CONTAINER="lls-runner-$PROFILE"
BACKOFF=${LLS_CI_RUNNER_BACKOFF:-30}
# how often, in seconds, a waiting runner asks again whether the repo is private
RECHECK=${LLS_CI_RUNNER_RECHECK:-300}
NAME="lls-$(hostname -s | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')"
SELF="$HERE/$(basename "${BASH_SOURCE[0]}")"
# The VM sees none of the Mac's folders and forwards none of its ports to the
# Mac; it does not become the docker context or edit ~/.ssh/config.
VM_ARGS=(--cpus 4 --memory 8 --disk 60 --vm-type vz --runtime docker
  --mount none --port-forwarder none --activate=false --ssh-config=false)
# Inside the container: the token arrives on stdin and reaches config.sh
# through its environment, so it is in no argument list and no docker inspect.
# The $ are for the container's bash, not this one.
# shellcheck disable=SC2016
REGISTER_AND_RUN='read -r token && ACTIONS_RUNNER_INPUT_TOKEN=$token ./config.sh --unattended --ephemeral --replace --url "$1" --name "$2" --labels "$3" --work _work && unset token && exec ./run.sh'

say() { echo "runner: $*"; }
die() { echo "runner: $*" >&2; exit 1; }
log_file() { echo "${TMPDIR:-/tmp}/lls-ci-runner-$PROFILE.log"; }
supervisor_pattern() { echo "runner.sh _supervise $PROFILE\$"; }
supervisor_running() { pgrep -f "$(supervisor_pattern)" >/dev/null; }
vm_running() { colima status --profile "$PROFILE" >/dev/null 2>&1; }

# Private repositories only: on a public one, anyone's pull request would run
# on this Mac. Returns 0 when private, 2 when gh cannot tell, 1 otherwise.
require_private() {
  local visibility
  visibility=$(gh repo view "$REPO" --json visibility --jq .visibility 2>/dev/null) || visibility=unknown
  visibility=${visibility:-unknown}
  [ "$visibility" = PRIVATE ] && return 0
  echo "runner: refused: $REPO is $visibility, not PRIVATE; a self hosted runner on a repository that is not private would run other people's pull requests on this Mac" >&2
  [ "$visibility" = unknown ] && return 2
  return 1
}

# Point docker at this VM's daemon and no other.
use_vm_docker() {
  DOCKER_HOST=$(colima status --profile "$PROFILE" --json 2>/dev/null | jq -r .docker_socket) || return 1
  [ -n "$DOCKER_HOST" ] && [ "$DOCKER_HOST" != null ] || return 1
  export DOCKER_HOST
}

# The VM is the runner's alone: every container in it (the last runner, the
# service containers of a job that was killed) and every unused network goes.
clear_vm() {
  local id
  docker ps -aq | while read -r id; do docker rm -f "$id" >/dev/null 2>&1; done
  docker network prune -f >/dev/null 2>&1
}

# One container: register, take one job, exit. Its output stays in docker
# logs. A runner waits for a job without end, so while it waits the repo is
# asked again every RECHECK seconds, and the runner goes once it is not private.
launch() {
  local token gid pid i allowed
  token=$(gh api -X POST "repos/$REPO/actions/runners/registration-token" --jq .token) || return 1
  [ -n "$token" ] || return 1
  gid=$(colima ssh --profile "$PROFILE" -- stat -c %g /var/run/docker.sock) || return 1
  clear_vm
  printf '%s\n' "$token" | docker run -i --name "$CONTAINER" --pull never \
    --network host \
    -v /var/run/docker.sock:/var/run/docker.sock --group-add "$gid" \
    "$IMAGE" bash -c "$REGISTER_AND_RUN" lls "$URL" "$NAME" "$LABELS" >/dev/null 2>&1 &
  pid=$!
  token=
  while kill -0 "$pid" 2>/dev/null; do
    for ((i = 0; i < RECHECK; i++)); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -0 "$pid" 2>/dev/null || break
    require_private; allowed=$?
    [ "$allowed" = 1 ] || continue
    docker rm -f "$CONTAINER" >/dev/null 2>&1
    say "runner removed, supervisor stopped"
    exit 1
  done
  wait "$pid"
}

supervise() {
  say "supervisor started (pid $$) for $NAME"
  local started code allowed
  while :; do
    # not private: stop for good; gh cannot tell (offline, asleep): wait, retry
    require_private; allowed=$?
    if [ "$allowed" = 2 ]; then
      sleep "$BACKOFF" & wait $!
      continue
    fi
    [ "$allowed" = 0 ] || { say "supervisor stopped"; exit 1; }
    started=$SECONDS
    launch; code=$?
    say "runner container exited ($code)"
    # registering alone takes about ten seconds, so a container that failed or
    # ended within 15 took no job: wait before the next
    if [ "$code" != 0 ] || [ $((SECONDS - started)) -lt 15 ]; then sleep "$BACKOFF" & wait $!; fi
  done
}

up() {
  require_private || exit 1
  if vm_running; then
    say "VM $PROFILE is running"
  else
    say "starting VM $PROFILE"
    colima start --profile "$PROFILE" "${VM_ARGS[@]}" || die "colima start failed"
  fi
  use_vm_docker || die "cannot find the docker socket of VM $PROFILE"
  if supervisor_running; then
    say "already up: $NAME"
    return 0
  fi
  # the Dockerfile alone goes to the build, no folder of this Mac
  [ -f "$DOCKERFILE" ] || die "no $DOCKERFILE"
  docker image inspect "$IMAGE" >/dev/null 2>&1 || docker build --quiet -t "$IMAGE" - <"$DOCKERFILE" >/dev/null || die "cannot build $IMAGE from $DOCKERFILE"
  nohup bash "$SELF" _supervise "$PROFILE" >>"$(log_file)" 2>&1 </dev/null &
  say "up: $NAME on $REPO, ephemeral, labels $LABELS; log $(log_file)"
}

deregister() {
  local ids id
  ids=$(gh api "repos/$REPO/actions/runners" --paginate --jq ".runners[] | select(.name == \"$NAME\") | .id") || die "cannot list the runners of $REPO"
  if [ -z "$ids" ]; then say "no runner named $NAME is registered"; return 0; fi
  while read -r id; do
    gh api -X DELETE "repos/$REPO/actions/runners/$id" >/dev/null || die "cannot deregister $NAME (id $id)"
    say "deregistered $NAME (id $id)"
  done <<<"$ids"
}

down() {
  local i
  if supervisor_running; then
    pkill -f "$(supervisor_pattern)"
    for ((i = 0; i < 100; i++)); do supervisor_running || break; sleep 0.1; done
    supervisor_running && pkill -KILL -f "$(supervisor_pattern)"
    say "supervisor stopped"
  fi
  # the supervisor's docker client of the runner, so it starts nothing late
  pkill -f "docker run -i --name $CONTAINER " 2>/dev/null
  if vm_running && use_vm_docker; then
    docker rm -f "$CONTAINER" >/dev/null 2>&1
    clear_vm
    # docker rm -f exits 0 when there is nothing to remove: check instead
    [ -z "$(docker ps -aq)" ] || die "containers are still there in VM $PROFILE: $(docker ps -aq | tr '\n' ' ')"
    say "no container left in VM $PROFILE"
  fi
  deregister
}

status() {
  local line
  if vm_running; then say "VM $PROFILE: running"; else say "VM $PROFILE: stopped"; fi
  if supervisor_running; then say "supervisor: running"; else say "supervisor: stopped"; fi
  if vm_running && use_vm_docker; then
    say "container: $(docker ps -a --filter "name=^$CONTAINER\$" --format '{{.Status}}' 2>/dev/null)"
  fi
  line=$(gh api "repos/$REPO/actions/runners" --paginate --jq ".runners[] | select(.name == \"$NAME\") | \"\(.status), \(if .busy then \"busy\" else \"idle\" end)\"") || die "cannot list the runners of $REPO"
  if [ -n "$line" ]; then echo "github: $NAME $(head -1 <<<"$line")"; else echo "github: no runner named $NAME"; fi
}

case "${1:-}" in
  up) up ;;
  down) down ;;
  status) status ;;
  # started by up, which passes its profile on in the environment; the
  # argument is there for pgrep
  _supervise) [ "${2:-}" = "$PROFILE" ] || die "supervisor profile ${2:-none} is not $PROFILE"; supervise ;;
  *) echo "usage: bash deploy/ci-runner/runner.sh up|down|status" >&2; exit 2 ;;
esac
