#!/usr/bin/env bash
# Tests for deploy/ci-runner/runner.sh with stand-in gh, colima and docker on
# PATH, so nothing real is started, pulled or registered.
# Run: bash deploy/ci-runner/runner.test.sh
#
# Every rule is checked twice: against runner.sh, where its case must pass,
# and against a copy of runner.sh with that one rule broken by a sed edit,
# where the same case must fail. A control whose edit does not apply fails.
# The patterns below are runner.sh's literal text, with $ that must not
# expand, so SC2016 (no expansion in single quotes) is intended here.
# shellcheck disable=SC2016
set -u
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SCRIPT="$here/runner.sh"
NAME="lls-$(hostname -s | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')"
fails=0
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ci-runner-test.XXXX")
stubs="$scratch/stubs"
mkdir -p "$stubs"
n=0     # case counter: every case gets its own Colima profile name
P=      # the profile of the case running now

cleanup() {
  pkill -f "runner.sh _supervise lls-test-$$-" 2>/dev/null
  pkill -f "$stubs/" 2>/dev/null
  rm -rf "$scratch"
}
trap cleanup EXIT

# gh: the repository's visibility comes from a file, so a case can change it
# while a supervisor runs; --jq is applied with the real jq.
cat >"$stubs/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "gh $*" >>"$STUB_STATE/calls"
jqexpr=
args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do [ "${args[i]}" = --jq ] && jqexpr=${args[i + 1]}; done
out() { if [ -n "$jqexpr" ]; then jq -r "$jqexpr"; else cat; fi; }
case "$*" in
  "repo view raavioli/lelastslice "*)
    vis=$(cat "$STUB_STATE/visibility")
    [ "$vis" = ERROR ] && { echo 'gh: could not resolve to a Repository' >&2; exit 1; }
    printf '{"visibility":"%s"}\n' "$vis" | out ;;
  "api -X POST repos/raavioli/lelastslice/actions/runners/registration-token"*)
    echo '{"token":"STUB-SEKRET-TOKEN","expires_at":"2026-01-01T00:00:00Z"}' | out ;;
  "api -X DELETE repos/raavioli/lelastslice/actions/runners/"*) : ;;
  "api repos/raavioli/lelastslice/actions/runners"*) out <"$STUB_STATE/runners.json" ;;
  *) echo "gh stub: unexpected: $*" >&2; exit 1 ;;
esac
EOF

# colima: a VM that is up once started; ssh answers the docker socket group.
cat >"$stubs/colima" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "colima $*" >>"$STUB_STATE/calls"
case "$1" in
  status)
    [ -f "$STUB_STATE/vm-up" ] || { echo "colima is not running" >&2; exit 1; }
    case "$*" in *--json*) printf '{"docker_socket":"unix://%s/docker.sock"}\n' "$STUB_STATE" ;; esac ;;
  start) touch "$STUB_STATE/vm-up" ;;
  ssh) echo 102 ;;
  *) exit 1 ;;
esac
EOF

# docker: records where it was pointed; run keeps what came in on stdin and
# stands for one job that takes STUB_JOB_SECONDS. The VM's containers are the
# lines of $STUB_STATE/containers; one named stuck never goes. The VM's images
# are the lines of $STUB_STATE/images; build adds its -t tag there and keeps
# the Dockerfile it read on stdin.
cat >"$stubs/docker" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "docker $* [DOCKER_HOST=${DOCKER_HOST:-}]" >>"$STUB_STATE/calls"
case "$1" in
  image)
    [ "${2:-}" = inspect ] && { grep -qxF -- "${3:-}" "$STUB_STATE/images" || exit 1; } ;;
  build)
    args=("$@")
    for ((i = 0; i < ${#args[@]}; i++)); do [ "${args[i]}" = -t ] && echo "${args[i + 1]}" >>"$STUB_STATE/images"; done
    [ "${!#}" = - ] && cat >"$STUB_STATE/built.Dockerfile" ;;
  pull) exit 1 ;;
  run)
    k=$(find "$STUB_STATE" -name 'stdin.*' | wc -l | tr -d ' ')
    cat >"$STUB_STATE/stdin.$k"
    echo "RUNNER DIAGNOSTIC OUTPUT"
    sleep "${STUB_JOB_SECONDS:-0}" ;;
  rm)
    shift
    [ "${1:-}" = -f ] && shift
    for c; do
      [ "$c" = stuck ] && continue
      grep -vxF -- "$c" "$STUB_STATE/containers" >"$STUB_STATE/containers.new"
      mv "$STUB_STATE/containers.new" "$STUB_STATE/containers"
    done ;;
  ps)
    case "$*" in
      *-aq*) cat "$STUB_STATE/containers" ;;
      *) echo "Up 1 minute" ;;
    esac ;;
esac
exit 0
EOF
chmod +x "$stubs/gh" "$stubs/colima" "$stubs/docker"

# A fresh world for one case: the VM stopped, the repo private, two runners
# registered (ours, id 42, and someone else's, id 7).
fresh() {
  n=$((n + 1))
  P="lls-test-$$-$n"
  S="$scratch/state-$n"
  mkdir -p "$S"
  echo PRIVATE >"$S/visibility"
  : >"$S/containers"
  : >"$S/images"
  printf '{"total_count":2,"runners":[{"id":42,"name":"%s","status":"online","busy":false},{"id":7,"name":"someone-else","status":"online","busy":false}]}\n' "$NAME" >"$S/runners.json"
}
rs() {  # <script> <subcommand>: run it in the current case's world, with no
  # DOCKER_HOST from the caller's shell, which would hide a missing export
  env -u DOCKER_HOST PATH="$stubs:$PATH" TMPDIR="$S" STUB_STATE="$S" LLS_CI_PROFILE="$P" \
    LLS_CI_RUNNER_BACKOFF=1 LLS_CI_RUNNER_RECHECK=1 STUB_JOB_SECONDS="${STUB_JOB_SECONDS:-0}" \
    bash "$1" "$2" 2>&1
}
count() { grep -cF -- "$1" "$S/calls" 2>/dev/null; }
wait_for() {  # <text> <how many calls hold it> [seconds]: wait until they do
  local i
  for ((i = 0; i < ${3:-10} * 10; i++)); do
    [ "$(count "$1")" -ge "$2" ] && return 0
    sleep 0.1
  done
  return 1
}
stop_case() {  # the case's supervisor and any job the docker stub still plays
  pkill -f "runner.sh _supervise $P\$" 2>/dev/null
  pkill -f "$stubs/docker run -i --name lls-runner-$P " 2>/dev/null
  sleep 0.3
}
supervisors() { pgrep -f "runner.sh _supervise $P\$" | wc -l | tr -d ' '; }
why() { echo "      $*"; return 1; }

# Brings a runner up and waits for its first launch; the docker run line of
# that launch is left in $run_line.
up_and_launch() {  # <script>
  out=$(rs "$1" up)
  wait_for "docker run" 1 || why "no docker run after up: $out" || return 1
  run_line=$(grep -F "docker run" "$S/calls" | head -1)
}

# The cases. Each takes the script to run and returns 0 when it behaves.

refuses() {  # <script> <visibility>
  fresh
  echo "$2" >"$S/visibility"
  out=$(rs "$1" up); code=$?
  [ "$code" != 0 ] || why "exit $code" || return 1
  [[ "$out" == *refused* ]] || why "no refusal: $out" || return 1
  [ "$(count registration-token)" = 0 ] || why "a token was fetched" || return 1
  [ "$(count "colima start")" = 0 ] || why "the VM was started" || return 1
  [ "$(count "docker run")" = 0 ] || why "a runner was launched" || return 1
}
case_public() { refuses "$1" PUBLIC; }
case_internal() { refuses "$1" INTERNAL; }
case_unknown() { refuses "$1" ERROR; }

case_registration() {  # the runner registers ephemeral, with our labels and name
  fresh
  up_and_launch "$1" || return 1
  stop_case
  [[ "$run_line" == *--ephemeral* ]] || why "not ephemeral: $run_line" || return 1
  [[ "$run_line" == *--unattended* ]] || why "not unattended: $run_line" || return 1
  [[ "$run_line" == *" self-hosted,linux,arm64 "* ]] || why "labels: $run_line" || return 1
  [[ "$run_line" == *" $NAME "* ]] || why "name $NAME: $run_line" || return 1
  [[ "$run_line" == *" https://github.com/raavioli/lelastslice "* ]] || why "url: $run_line" || return 1
}

case_labels_only() {  # the labels argument is exactly ours, nothing added
  fresh
  up_and_launch "$1" || return 1
  stop_case
  [[ "$run_line" == *'--labels "$3"'* ]] || why "labels flag: $run_line" || return 1
  [[ "$run_line" == *" self-hosted,linux,arm64 "* ]] || why "labels value: $run_line" || return 1
}

case_host_network() {  # job steps reach service ports on localhost
  fresh
  up_and_launch "$1" || return 1
  stop_case
  [[ "$run_line" == *"--network host"* ]] || why "no --network host: $run_line" || return 1
  [[ "$run_line" == *"-v /var/run/docker.sock:/var/run/docker.sock"* ]] || why "no docker socket: $run_line" || return 1
  [[ "$run_line" == *"--group-add 102"* ]] || why "no socket group: $run_line" || return 1
}

# The tag of the runner image built from the Dockerfile beside <script>:
# lls-ci-runner: and the first 12 hex digits of the Dockerfile's sha256.
tag_for() { echo "lls-ci-runner:$(shasum -a 256 "$(dirname "$1")/Dockerfile" | cut -c1-12)"; }

case_image() {  # the runner image is the one built from the Dockerfile, never pulled
  fresh
  up_and_launch "$1" || return 1
  stop_case
  local tag
  tag=$(tag_for "$1")
  [[ "$run_line" == *" --pull never "*" $tag bash -c "* ]] || why "image $tag, --pull never: $run_line" || return 1
}

case_image_built() {  # up builds the image in the VM from the Dockerfile alone
  fresh
  up_and_launch "$1" || return 1
  stop_case
  local tag first_build first_run
  tag=$(tag_for "$1")
  first_build=$(grep -nF "docker build " "$S/calls" | head -1 | cut -d: -f1)
  first_run=$(grep -nF "docker run " "$S/calls" | head -1 | cut -d: -f1)
  [ -n "$first_build" ] || why "no docker build" || return 1
  [ "$first_build" -lt "$first_run" ] || why "built after the first launch" || return 1
  grep -F "docker build " "$S/calls" | head -1 | grep -qF -- "-t $tag -" || why "build: $(grep -F "docker build " "$S/calls" | head -1)" || return 1
  cmp -s "$S/built.Dockerfile" "$(dirname "$1")/Dockerfile" || why "the build read something other than the Dockerfile" || return 1
  [ "$(count "docker pull")" = 0 ] || why "something was pulled" || return 1
}

case_image_reused() {  # an image already in the VM is not built again
  fresh
  tag_for "$1" >"$S/images"
  up_and_launch "$1" || return 1
  stop_case
  [ "$(count "docker build ")" = 0 ] || why "built again: $(grep -F "docker build " "$S/calls")" || return 1
}

case_image_follows_dockerfile() {  # a changed Dockerfile is a new image
  fresh
  local dir="$scratch/follows-$n"
  mkdir -p "$dir"
  cp "$1" "$dir/runner.sh"
  { cat "$(dirname "$1")/Dockerfile"; echo "# changed"; } >"$dir/Dockerfile"
  up_and_launch "$dir/runner.sh" || return 1
  stop_case
  local old new
  old=$(tag_for "$1")
  new=$(tag_for "$dir/runner.sh")
  [ "$old" != "$new" ] || why "the test's two Dockerfiles have one tag" || return 1
  [[ "$run_line" == *" $new bash -c "* ]] || why "not the new image $new: $run_line" || return 1
}

# The Dockerfile beside <script>, read as text.
df() { cat "$(dirname "$1")/Dockerfile"; }

case_df_base() {  # one base, the official runner image at a pinned release
  local froms
  froms=$(df "$1" | grep -E '^FROM ')
  [ "$(grep -c . <<<"$froms")" = 1 ] || why "FROM lines: $froms" || return 1
  grep -qxE 'FROM ghcr\.io/actions/actions-runner:[0-9]+\.[0-9]+\.[0-9]+' <<<"$froms" || why "base: $froms" || return 1
}

case_df_user() {  # the image ends as the runner user, not root
  [ "$(df "$1" | grep -E '^USER ' | tail -1)" = "USER runner" ] || why "last USER: $(df "$1" | grep -E '^USER ' | tail -1)" || return 1
}

case_df_checksums() {  # every file it downloads is checked against a pinned sha256
  local downloads checks
  downloads=$(df "$1" | grep -cE 'curl ')
  checks=$(df "$1" | grep -cE 'sha256sum -c')
  [ "$downloads" -ge 1 ] || why "no download to check" || return 1
  [ "$downloads" = "$checks" ] || why "$downloads downloads, $checks checks" || return 1
}

case_token_stdin() {  # the token goes in on stdin, never in an argument
  fresh
  up_and_launch "$1" || return 1
  stop_case
  grep -qF STUB-SEKRET-TOKEN "$S/stdin.0" || why "token not on stdin" || return 1
  ! grep -F "docker " "$S/calls" | grep -qF STUB-SEKRET-TOKEN || why "token in a docker argument" || return 1
  local log="$S/lls-ci-runner-$P.log"
  [ -s "$log" ] || why "no supervisor log to search" || return 1
  ! grep -qF STUB-SEKRET-TOKEN "$log" || why "token in the log" || return 1
}

case_vm_docker() {  # every docker call goes to the ci VM, never another daemon
  fresh
  up_and_launch "$1" || return 1
  rs "$1" down >/dev/null
  local total ours
  # a docker call is a line the docker stub wrote: it starts with "docker "
  total=$(grep -c '^docker ' "$S/calls")
  ours=$(grep '^docker ' "$S/calls" | grep -cF "[DOCKER_HOST=unix://$S/docker.sock]")
  [ "$total" -gt 0 ] && [ "$total" = "$ours" ] || why "$ours of $total docker calls went to the VM" || return 1
}

case_log_quiet() {  # the supervisor log holds its own lines, not the runner's
  fresh
  up_and_launch "$1" || return 1
  wait_for "docker run" 2 || why "no second launch" || return 1
  stop_case
  local log="$S/lls-ci-runner-$P.log"
  grep -qF "supervisor started" "$log" || why "no supervisor lines in the log" || return 1
  ! grep -qF "RUNNER DIAGNOSTIC OUTPUT" "$log" || why "the runner's output is in the log" || return 1
}

case_relaunch() {  # one job per container, then a fresh token and container
  fresh
  up_and_launch "$1" || return 1
  wait_for "docker run" 2 || why "no second launch" || return 1
  stop_case
  [ "$(count registration-token)" -ge 2 ] || why "one token for two launches" || return 1
  grep -qF STUB-SEKRET-TOKEN "$S/stdin.1" || why "second launch got no token" || return 1
}

case_recheck() {  # a repo made public while up: no further launch
  fresh
  up_and_launch "$1" || return 1
  echo PUBLIC >"$S/visibility"
  local before
  before=$(count "docker run")
  sleep 3
  local after
  after=$(count "docker run")
  local left
  left=$(supervisors)
  stop_case
  [ "$after" -le $((before + 1)) ] || why "launched $((after - before)) more after the repo went public" || return 1
  [ "$left" = 0 ] || why "the supervisor kept running" || return 1
}

case_unknown_while_up() {  # gh unreadable while up: no launch, but it waits, not stops
  fresh
  up_and_launch "$1" || return 1
  echo ERROR >"$S/visibility"
  sleep 1.5
  local before
  before=$(count "docker run")
  sleep 2
  local after left
  after=$(count "docker run")
  left=$(supervisors)
  echo PRIVATE >"$S/visibility"
  wait_for "docker run" $((after + 1)) 5; local resumed=$?
  stop_case
  [ "$after" = "$before" ] || why "launched while the visibility was unknown" || return 1
  [ "$left" -ge 1 ] || why "the supervisor stopped on an unknown visibility" || return 1
  [ "$resumed" = 0 ] || why "no launch once the repo read private again" || return 1
}

case_public_while_idle() {  # an idle runner goes the moment the repo is public
  fresh
  STUB_JOB_SECONDS=30 up_and_launch "$1" || return 1
  local removed
  removed=$(count "docker rm -f lls-runner-$P")
  echo PUBLIC >"$S/visibility"
  wait_for "docker rm -f lls-runner-$P" $((removed + 1)) 5; local gone=$?
  sleep 0.5
  local left
  left=$(supervisors)
  stop_case
  [ "$gone" = 0 ] || why "the idle runner was not removed" || return 1
  [ "$left" = 0 ] || why "the supervisor kept running" || return 1
}

case_leftovers_launch() {  # what a killed job left goes before the next runner
  fresh
  printf 'svc1\nsvc2\n' >"$S/containers"
  up_and_launch "$1" || return 1
  stop_case
  local before
  before=$(grep -nF "docker run" "$S/calls" | head -1 | cut -d: -f1)
  head -n "$before" "$S/calls" | grep -qF "docker rm -f svc1" || why "svc1 left in the VM" || return 1
  head -n "$before" "$S/calls" | grep -qF "docker rm -f svc2" || why "svc2 left in the VM" || return 1
  head -n "$before" "$S/calls" | grep -qF "docker network prune -f" || why "job networks left in the VM" || return 1
}

case_leftovers_down() {  # down leaves no container in the VM
  fresh
  touch "$S/vm-up"
  printf 'svc1\nsvc2\n' >"$S/containers"
  out=$(rs "$1" down); code=$?
  [ "$code" = 0 ] || why "down exit $code: $out" || return 1
  [ ! -s "$S/containers" ] || why "left: $(tr '\n' ' ' <"$S/containers")" || return 1
}

case_vm_args() {  # the VM: 4 CPUs, 8 GiB, 60 GiB, vz
  fresh
  rs "$1" up >/dev/null
  stop_case
  local line
  line=$(grep -F "colima start" "$S/calls")
  [[ "$line" == *"--profile $P "* ]] || why "profile: $line" || return 1
  [[ "$line" == *"--cpus 4 --memory 8 --disk 60 --vm-type vz"* ]] || why "resources: $line" || return 1
}

case_vm_isolated() {  # the VM sees none of the Mac's files or ports, nor its docker context
  fresh
  rs "$1" up >/dev/null
  stop_case
  local line
  line=$(grep -F "colima start" "$S/calls")
  [[ "$line" == *"--mount none"* ]] || why "Mac folders mounted: $line" || return 1
  [[ "$line" == *"--port-forwarder none"* ]] || why "ports forwarded to the Mac: $line" || return 1
  [[ "$line" == *"--activate=false"* ]] || why "takes over the docker context: $line" || return 1
  [[ "$line" == *"--ssh-config=false"* ]] || why "edits ~/.ssh/config: $line" || return 1
}

case_idempotent_vm() {  # a second up never starts the VM again
  fresh
  rs "$1" up >/dev/null
  rs "$1" up >/dev/null
  stop_case
  [ "$(count "colima start")" = 1 ] || why "colima start ran $(count "colima start") times" || return 1
}

case_idempotent_runner() {  # a second up never starts a second runner
  fresh
  STUB_JOB_SECONDS=5 up_and_launch "$1" || return 1
  out=$(STUB_JOB_SECONDS=5 rs "$1" up)
  sleep 1
  local started
  started=$(grep -c "supervisor started" "$S/lls-ci-runner-$P.log")
  stop_case
  [[ "$out" == *"already up"* ]] || why "second up: $out" || return 1
  [ "$started" = 1 ] || why "$started supervisors started" || return 1
}

case_down() {  # down stops the runner and deregisters ours, and only ours
  fresh
  STUB_JOB_SECONDS=5 up_and_launch "$1" || return 1
  out=$(rs "$1" down); code=$?
  local runs
  runs=$(count "docker run")
  sleep 1.5
  [ "$code" = 0 ] || why "down exit $code: $out" || return 1
  [ "$(supervisors)" = 0 ] || why "the supervisor is still running" || return 1
  [ "$(pgrep -f "$stubs/docker run -i --name lls-runner-$P " | wc -l | tr -d ' ')" = 0 ] || why "the runner's docker client is still running" || return 1
  [ "$(count "docker run")" = "$runs" ] || why "launched again after down" || return 1
  [ "$(count "docker rm -f lls-runner-$P")" -ge 1 ] || why "container not removed" || return 1
  [ "$(count "api -X DELETE repos/raavioli/lelastslice/actions/runners/42")" = 1 ] || why "ours (42) not deregistered: $out" || return 1
}

case_down_stuck() {  # a container that will not go makes down fail, not succeed
  fresh
  touch "$S/vm-up"
  echo stuck >"$S/containers"
  out=$(rs "$1" down); code=$?
  [ "$code" != 0 ] || why "down exit 0 with the container still there: $out" || return 1
  [[ "$out" == *"still there"* ]] || why "no reason given: $out" || return 1
}

case_down_only_ours() {
  fresh
  rs "$1" down >/dev/null
  [ "$(count "actions/runners/42")" = 1 ] || why "ours (42) not deregistered" || return 1
  [ "$(count "actions/runners/7")" = 0 ] || why "someone else's runner (7) was deregistered" || return 1
}

case_status() {  # status names our runner's GitHub state
  fresh
  printf '{"total_count":2,"runners":[{"id":7,"name":"someone-else","status":"offline","busy":true},{"id":42,"name":"%s","status":"online","busy":false}]}\n' "$NAME" >"$S/runners.json"
  out=$(rs "$1" status)
  [[ "$out" == *"github: $NAME online, idle"* ]] || why "status: $out" || return 1
}

# check <label> <case>: must pass against runner.sh.
check() {
  if [ -f "$SCRIPT" ] && "$2" "$SCRIPT"; then echo "ok    $1"; else echo "FAIL  $1"; fails=$((fails + 1)); fi
}
# control <label> <case> <sed program> [file]: a copy with the rule broken
# must fail. The sed edit applies to runner.sh, or to the Dockerfile when the
# fourth argument says Dockerfile; the other file is copied as it is.
control() {
  local file=${4:-runner.sh} dir="$scratch/control-$((n + 1))-$RANDOM"
  local copy="$dir/$file" orig="$here/$file"
  mkdir -p "$dir"
  cp "$SCRIPT" "$dir/runner.sh" 2>/dev/null
  cp "$here/Dockerfile" "$dir/Dockerfile" 2>/dev/null
  if [ ! -f "$orig" ] || ! sed -E "$3" "$orig" >"$copy" || cmp -s "$orig" "$copy"; then
    echo "FAIL  control: $1 (the edit did not apply)"; fails=$((fails + 1)); return
  fi
  if "$2" "$dir/runner.sh" >/dev/null; then echo "FAIL  control: $1 (the broken rule went unnoticed)"; fails=$((fails + 1)); else echo "ok    control: $1"; fi
  stop_case  # a broken copy may have left its supervisor or job behind
}

check "a public repository is refused before anything starts" case_public
control "the visibility check removed" case_public 's/\[ "\$visibility" = PRIVATE \]/true/'
check "an internal repository is refused" case_internal
control "internal taken as private" case_internal 's/\[ "\$visibility" = PRIVATE \]/[ "$visibility" != PUBLIC ]/'
check "a visibility gh cannot read is refused" case_unknown
control "an unreadable visibility taken as private" case_unknown 's/\|\| visibility=unknown/|| visibility=PRIVATE/'

check "registers ephemeral, unattended, with our labels, name and repo" case_registration
control "--ephemeral removed" case_registration 's/ --ephemeral//'
check "the labels are exactly self-hosted,linux,arm64" case_labels_only
control "a label dropped" case_labels_only 's/^LABELS=.*/LABELS=self-hosted,linux/'
check "host network and the VM's docker socket, with its group" case_host_network
control "--network host removed" case_host_network 's/ --network host//'
check "the runner image is built from the Dockerfile and never pulled" case_image
control "the official image, not ours" case_image 's#^IMAGE=.*#IMAGE=ghcr.io/actions/actions-runner:2.338.2#'
control "docker run may pull" case_image 's/ --pull never//'
check "up builds the image in the VM from the Dockerfile alone, before a launch" case_image_built
control "no build" case_image_built 's/\|\| docker build /|| true docker build /'
control "the build gets a context folder, not just the Dockerfile" case_image_built 's/-t "\$IMAGE" - <"\$DOCKERFILE"/-t "$IMAGE" -f "$DOCKERFILE" "$(dirname "$DOCKERFILE")"/'
check "an image already in the VM is not built again" case_image_reused
control "no inspect before the build" case_image_reused 's/docker image inspect "\$IMAGE" >\/dev\/null 2>&1 \|\|/false ||/'
check "a changed Dockerfile is a new image" case_image_follows_dockerfile
control "a fixed tag" case_image_follows_dockerfile 's#^IMAGE=.*#IMAGE=lls-ci-runner:fixed#'
check "the Dockerfile has one base: the official runner image, pinned" case_df_base
control "an unpinned base" case_df_base 's#^FROM (ghcr\.io/actions/actions-runner):.*#FROM \1:latest#' Dockerfile
check "the image ends as the runner user" case_df_user
control "the image ends as root" case_df_user '$s/^USER runner$/USER root/' Dockerfile
check "every download in the Dockerfile is checked against a pinned sha256" case_df_checksums
control "a download not checked" case_df_checksums '/YQ_SHA256  /s/sha256sum -c -/cat >\/dev\/null/' Dockerfile
check "the token goes in on stdin, never in an argument or the log" case_token_stdin
control "the token passed as an argument" case_token_stdin 's/--name "\$CONTAINER"/--name "$CONTAINER" -e "T=$token"/'
control "the token written to the log" case_token_stdin 's/^  \[ -n "\$token" \] \|\| return 1$/  [ -n "$token" ] || return 1; say "token $token"/'
check "every docker call goes to the ci VM" case_vm_docker
control "DOCKER_HOST not exported" case_vm_docker 's/^  export DOCKER_HOST$/  :/'

check "the supervisor log holds no runner output" case_log_quiet
control "runner output let into the log" case_log_quiet 's/ "\$LABELS" >\/dev\/null 2>&1 &$/ "$LABELS" \&/'
check "relaunched after each job with a fresh token" case_relaunch
control "no relaunch" case_relaunch 's/^  while :; do$/  for _ in 1; do/'
check "the repo turned public while up stops the supervisor" case_recheck
control "no visibility check before each launch" case_recheck 's/^    \[ "\$allowed" = 0 \] \|\| \{/    true || {/'
check "an idle runner is removed when the repo turns public" case_public_while_idle
control "no recheck while the runner waits" case_public_while_idle 's/^    \[ "\$allowed" = 1 \] \|\| continue$/    continue/'
check "leftover containers and networks go before each launch" case_leftovers_launch
control "nothing cleared before a launch" case_leftovers_launch 's/^  clear_vm$/  :/'
check "an unknown visibility while up pauses launches and resumes" case_unknown_while_up
control "an unknown visibility while up stops the supervisor" case_unknown_while_up 's/^    if \[ "\$allowed" = 2 \]; then$/    if false; then/'

check "the VM has 4 CPUs, 8 GiB, a 60 GiB disk, vz" case_vm_args
control "2 CPUs" case_vm_args 's/--cpus 4/--cpus 2/'
check "the VM mounts no Mac folder, forwards no port, leaves docker context and ssh config alone" case_vm_isolated
control "Mac home mounted" case_vm_isolated 's/ --mount none//'

check "up twice starts the VM once" case_idempotent_vm
control "no VM running check" case_idempotent_vm 's/^  if vm_running; then$/  if false; then/'
check "up twice starts one runner" case_idempotent_runner
control "no runner running check" case_idempotent_runner 's/^  if supervisor_running; then$/  if false; then/'

check "down stops the supervisor and container and deregisters ours" case_down
control "down skips deregistering" case_down 's/^  deregister$/  :/'
control "down leaves the supervisor running" case_down 's/pkill (-KILL )?-f "\$\(supervisor_pattern\)"/true/'
check "down fails when the container is still there" case_down_stuck
control "down trusts docker rm" case_down_stuck 's/^    \[ -z "\$\(docker ps -aq\)" \]/    true || [ -z "$(docker ps -aq)" ]/'
control "down leaves the job's docker client running" case_down 's/^  pkill -f "docker run -i --name \$CONTAINER "/  : /'
check "down leaves no container in the VM" case_leftovers_down
control "down removes only the runner container" case_leftovers_down 's/^    clear_vm$/    :/'
check "down deregisters only ours" case_down_only_ours
control "down deregisters every runner" case_down_only_ours 's/select\(\.name == \\"\$NAME\\"\)/select(true)/'

check "status shows our runner's GitHub state" case_status
control "status shows the first runner, not ours" case_status 's/select\(\.name == \\"\$NAME\\"\)/select(true)/'

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
