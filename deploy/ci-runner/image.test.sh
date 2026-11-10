#!/usr/bin/env bash
# Live tests of the runner image (LLS-17): builds deploy/ci-runner/Dockerfile
# in the Colima VM ci and asks the image for what the jobs of
# .github/workflows/ci.yml need from the machine, as GitHub's ubuntu image
# gives it. Needs the VM running (bash deploy/ci-runner/runner.sh up).
# Run: bash deploy/ci-runner/image.test.sh
#
# Every probe is also run against an image built from a copy of the
# Dockerfile with the thing it checks removed by a sed edit, where it must
# fail. A control whose edit does not apply fails.
# The probes run in the image's bash and the sed programs hold $ of their own,
# so SC2016 (no expansion in single quotes) is intended here.
# shellcheck disable=SC2016
set -u
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
DOCKERFILE="$here/Dockerfile"
PROFILE=${LLS_CI_PROFILE:-ci}
fails=0
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ci-image-test.XXXX")
trap 'rm -rf "$scratch"' EXIT

DOCKER_HOST=$(colima status --profile "$PROFILE" --json 2>/dev/null | jq -r .docker_socket)
if [ -z "$DOCKER_HOST" ] || [ "$DOCKER_HOST" = null ]; then
  echo "FAIL  the Colima VM $PROFILE is not running: bash deploy/ci-runner/runner.sh up"
  exit 1
fi
export DOCKER_HOST

# build <Dockerfile> <tag>: the Dockerfile alone, no context, as runner.sh does
build() { docker build --quiet -t "$2" - <"$1" >/dev/null; }
# probe <tag> <bash>: run it in the image as the image's own user
probe() { docker run --rm --pull never --network none "$1" bash -c "$2" >/dev/null 2>&1; }

# The probes. Each names what in ci.yml needs it.
P_USER='[ "$(id -un)" = runner ] && sudo -n true'  # playwright install --with-deps
P_CC='printf "int main(void) { return 0; }\n" >/tmp/t.c && cc /tmp/t.c -o /tmp/t && /tmp/t'  # cargo's linker
P_ATOMIC='ldconfig -p | grep -qF "libatomic.so.1 "'  # setup-node's node, pnpm/action-setup's pnpm
P_NODE='[ "$(node --version)" = v24.22.2 ] && node -e "new URL(process.argv[1])" postgres://u:p@localhost/x'  # preview.test.sh in the server job
P_YQ='yq --version | grep -qF "v4.54.1" && [ "$(printf "a: 1\n" | yq .a)" = 1 ]'  # ci-local.test.sh in the tooling job
P_RUNNER='[ -x ./config.sh ] && [ -x ./run.sh ]'  # the runner itself

tag=lls-ci-runner:image-test
if ! build "$DOCKERFILE" "$tag"; then echo "FAIL  the image builds"; exit 1; fi
echo "ok    the image builds"

check() {  # <label> <probe>
  if probe "$tag" "$2"; then echo "ok    $1"; else echo "FAIL  $1"; fails=$((fails + 1)); fi
}
control() {  # <label> <probe> <sed program>
  local copy="$scratch/Dockerfile.$((++controls))" ctag="lls-ci-runner:image-test-control"
  if ! sed -E "$3" "$DOCKERFILE" >"$copy" || cmp -s "$DOCKERFILE" "$copy"; then
    echo "FAIL  control: $1 (the edit did not apply)"; fails=$((fails + 1)); return
  fi
  if ! build "$copy" "$ctag"; then
    echo "FAIL  control: $1 (the broken image did not build)"; fails=$((fails + 1)); return
  fi
  if probe "$ctag" "$2"; then echo "FAIL  control: $1 (the broken rule went unnoticed)"; fails=$((fails + 1)); else echo "ok    control: $1"; fi
}
controls=0

check "runs as runner, with sudo that asks no password" "$P_USER"
control "ends as root" "$P_USER" '$s/^USER runner$/USER root/'
check "cc compiles and links C" "$P_CC"
control "no build-essential" "$P_CC" 's/ build-essential//'
check "libatomic.so.1 is there" "$P_ATOMIC"
# gcc depends on libatomic1, so build-essential goes too
control "no libatomic1 and no build-essential" "$P_ATOMIC" 's/ build-essential//; s/ libatomic1//'
check "node 24.22.2 is on the PATH and runs" "$P_NODE"
control "node unpacked off the PATH" "$P_NODE" 's#-C /usr/local #-C /tmp #'
check "yq 4.54.1 is on the PATH and reads YAML" "$P_YQ"
control "yq off the PATH" "$P_YQ" 's#/usr/local/bin/yq#/tmp/yq#g'
check "the runner's config.sh and run.sh are there" "$P_RUNNER"

docker image rm -f "$tag" lls-ci-runner:image-test-control >/dev/null 2>&1
if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
