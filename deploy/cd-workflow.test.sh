#!/usr/bin/env bash
# Tests for .github/workflows/cd.yml (LLS-74.1), read with yq: the rules the
# publish workflow must keep. Each rule has a negative control, a copy edited
# to break it. Needs mikefarah yq. Run: bash deploy/cd-workflow.test.sh
#   - the only trigger is workflow_dispatch, with a required string input sha;
#   - the gate and publish jobs run on ubuntu-24.04-arm; gate, build and
#     publish run only from main, so the gate script that runs is main's, and
#     all three name environment pilot, whose deployment branch policy (main
#     only) stops an accidental branch dispatch (not a collaborator with
#     write, whose branch copy can drop both); build needs gate; publish
#     needs gate and build;
#   - LLS-186.3, both platforms: the build job is a matrix of exactly two legs,
#     linux/arm64 on ubuntu-24.04-arm and linux/amd64 on ubuntu-24.04, each
#     natively (no QEMU or binfmt step anywhere); each leg builds both images
#     for its platform, runs the deploy rule on its server image and the
#     secret scan on both, then saves them as the artifact images-<arch>; the
#     build job never logs in or pushes and holds no packages scope; publish
#     builds nothing, fetches both artifacts, loads them, and only then logs
#     in, so no push happens unless every check passed on both platforms;
#   - the scripts the jobs run come from a checkout of main at tools/, and the
#     commit's checkout at src/ is only the build context;
#   - a tag that already exists is never overwritten (deploy/tag-free.sh runs
#     on the final tag SHA of both images after the login and before the first
#     push); each image is pushed per platform and joined under SHA by
#     docker buildx imagetools create, last;
#   - permissions: gate contents read and actions read; build contents read only;
#     publish
#     contents read, packages write and actions read; nothing else;
#   - one run per sha at a time (a concurrency group on the sha input, never
#     cancelling), each image labelled with its source repository, no step with
#     continue-on-error, no check or tag step with an if, and each push only for
#     an image whose tag was free (a partial publish resumes);
#   - the gate step passes the input through env, never inline in a run;
#   - the actions are the pins ci.yml uses (checkout, setup-buildx,
#     build-push-action, upload-artifact); login-action and download-artifact
#     are pinned to a commit;
#   - CI: the ci.yml images job is the same two leg matrix (images job below).
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CD="$ROOT/.github/workflows/cd.yml"
CI="$ROOT/.github/workflows/ci.yml"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-cd-workflow-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
command -v yq >/dev/null || { echo "FAIL  yq is not installed"; exit 1; }

ci_pin() { yq -r ".jobs[].steps[].uses | select(. != null and test(\"^$1@\"))" "$CI" | sort -u; }

# problems <file>: one line per broken rule; empty means the file is clean.
problems() {
  local f=$1 v got at
  [ -f "$f" ] || { echo "no such file $f"; return; }
  v=$(yq -o=json -I=0 '.on' "$f")
  [ "$v" = '{"workflow_dispatch":{"inputs":{"sha":{"description":"The full 40 hex main commit to publish","required":true,"type":"string"}}}}' ] || echo "trigger is $v, not workflow_dispatch with the required string input sha"
  [ "$(yq -o=json -I=0 '.jobs | keys' "$f")" = '["gate","build","publish"]' ] || echo "the jobs are not gate, build, publish"
  for j in gate build publish; do
    [ "$(yq ".jobs.$j.if" "$f")" = "github.ref == 'refs/heads/main'" ] || echo "$j: not limited to main"
    [ "$(yq ".jobs.$j.environment" "$f")" = pilot ] || echo "$j: does not name environment pilot"
  done
  for j in gate publish; do
    [ "$(yq ".jobs.$j.runs-on" "$f")" = ubuntu-24.04-arm ] || echo "$j: not ubuntu-24.04-arm"
  done
  # LLS-186.3: both platforms, each built natively on a runner of its own architecture.
  [ "$(yq -o=json -I=0 '.jobs.build.strategy.matrix.include' "$f")" = '[{"platform":"linux/arm64","arch":"arm64","runner":"ubuntu-24.04-arm"},{"platform":"linux/amd64","arch":"amd64","runner":"ubuntu-24.04"}]' ] || echo "build: the matrix is not arm64 on ubuntu-24.04-arm and amd64 on ubuntu-24.04"
  [ "$(yq '.jobs.build.runs-on' "$f")" = '${{ matrix.runner }}' ] || echo "build: runs-on is not the matrix runner"
  if yq -r '.jobs[].steps[] | (.uses // "") + " " + (.run // "")' "$f" | grep -qi 'qemu\|binfmt'; then echo "a step sets up QEMU or binfmt emulation"; fi
  [ "$(yq '.jobs.build.strategy."fail-fast"' "$f")" = false ] || echo "build: fail-fast is not false, so one failing leg could hide the other's checks"
  [ "$(yq '[.jobs[].steps[] | select(has("shell"))] | length' "$f")" = 0 ] && [ "$(yq 'has("defaults")' "$f")" = false ] && [ "$(yq '[.jobs[] | select(has("defaults"))] | length' "$f")" = 0 ] || echo "a step sets shell or a defaults block exists: the push steps need the default bash -e"
  if yq -r '.jobs.publish.steps[] | select(has("run")) | .run' "$f" | grep -Eq 'docker (buildx )?build( |$)'; then echo "publish runs docker build: it must push only what the build legs checked"; fi
  [ "$(yq '.jobs.build.needs' "$f")" = gate ] || echo "build does not need gate"
  [ "$(yq -o=json -I=0 '.jobs.publish.needs' "$f")" = '["gate","build"]' ] || echo "publish does not need gate and build, so a failed platform check does not stop the push"
  [ "$(yq -o=json -I=0 '.jobs.gate.permissions' "$f")" = '{"contents":"read","actions":"read"}' ] || echo "gate permissions are not contents read, actions read"
  [ "$(yq -o=json -I=0 '.jobs.build.permissions' "$f")" = '{"contents":"read"}' ] || echo "build permissions are not contents read only (an in run artifact upload uses the runtime token, not the job token)"
  [ "$(yq -o=json -I=0 '.jobs.publish.permissions' "$f")" = '{"contents":"read","packages":"write","actions":"read"}' ] || echo "publish permissions are not contents read, packages write, actions read"
  [ "$(yq 'has("permissions")' "$f")" = false ] || echo "a workflow level permissions block widens or hides the job ones"
  if yq -r '.jobs[].steps[] | select(has("run")) | .run' "$f" | grep -q '\${{'; then echo "a run step holds an expression: pass it through env"; fi
  [ "$(yq '.jobs.gate.steps[] | select(.run == "bash deploy/cd-gate.sh \"$SHA\"") | .env.SHA' "$f")" = '${{ inputs.sha }}' ] || echo "gate does not run cd-gate.sh with SHA from the input"
  [ "$(yq '.jobs.gate.steps[] | select(.run == "bash deploy/cd-gate.sh \"$SHA\"") | .env.GH_TOKEN' "$f")" = '${{ github.token }}' ] || echo "gate gives gh no token"
  [ "$(yq '.jobs.gate.steps[] | select(has("uses")) | select(.uses | test("^actions/checkout@")) | .with."fetch-depth"' "$f")" = 0 ] || echo "gate does not fetch the full history"
  for a in actions/checkout docker/setup-buildx-action docker/build-push-action; do
    want=$(ci_pin "$a")
    got=$(yq -r ".jobs[].steps[].uses | select(. != null and test(\"^$a@\"))" "$f" | sort -u)
    [ -n "$want" ] && [ "$got" = "$want" ] || echo "$a is not the pin ci.yml uses: '$got'"
  done
  want=$(ci_pin actions/upload-artifact)
  got=$(yq -r '.jobs[].steps[].uses | select(. != null and test("^actions/upload-artifact@"))' "$f" | sort -u)
  [ -n "$want" ] && [ "$got" = "$want" ] || echo "actions/upload-artifact is not the pin ci.yml uses: '$got'"
  for a in docker/login-action actions/download-artifact; do
    yq -r ".jobs[].steps[].uses | select(. != null and test(\"^$a@\"))" "$f" | grep -Eq '@[0-9a-f]{40}( |$)' || echo "$a is missing or not pinned to a commit"
  done
  # The build legs: two builds, each for the matrix platform, loaded and not pushed.
  [ "$(yq '[.jobs.build.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@"))] | length' "$f")" = 2 ] || echo "build does not build exactly two images"
  [ "$(yq '[.jobs.build.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.platforms == "${{ matrix.platform }}" and .with.push == false and .with.load == true)] | length' "$f")" = 2 ] || echo "a build is not the matrix platform with load and no push"
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@"))] | length' "$f")" = 0 ] || echo "publish builds an image: it must push only what the build legs checked"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Build the server image") | .with.tags' "$f")" = 'ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}' ] || echo "server image tag is not ghcr.io/raavioli/lelastslice-server:<sha>"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Build the web image") | .with.tags' "$f")" = 'ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}' ] || echo "web image tag is not ghcr.io/raavioli/lelastslice-web:<sha>"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Check out the commit to build") | .with.ref + " " + .with.path' "$f")" = '${{ inputs.sha }} src' ] || echo "build does not check out the sha at src"
  for j in build publish; do
    [ "$(yq ".jobs.$j.steps[] | select(.name == \"Check out main for the scripts\") | (.with.ref // \"none\") + \" \" + .with.path" "$f")" = 'none tools' ] || echo "$j does not check out main (the dispatched ref) at tools"
  done
  [ "$(yq '[.jobs.build.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.context == "./src" and (.with.file | test("^./src/deploy/")))] | length' "$f")" = 2 ] || echo "a build does not use the sha checkout at ./src as its context"
  for j in build publish; do
    if yq -r ".jobs.$j.steps[] | select(has(\"run\")) | .run" "$f" | grep -Eq '(^|[ ;&])bash deploy/'; then echo "$j runs a script from the commit's tree, not from tools/"; fi
  done
  # Every check runs in the build legs, before the images are handed on; the
  # legs hold no login and no push.
  bidx() { yq ".jobs.build.steps | to_entries | map(select(.value.name == \"$1\")) | .[0].key // 999" "$f"; }
  hand=$(bidx 'Hand the checked images to publish'); save=$(bidx 'Save the checked images')
  for c in 'Server image: deploy rule' 'Server image: no secrets' 'Web image: no secrets' 'Build the server image' 'Build the web image'; do
    at=$(bidx "$c")
    [ "$at" -lt "$save" ] 2>/dev/null && [ "$at" != 999 ] || echo "build step '$c' is missing or not before the images are saved"
  done
  [ "$save" -lt "$hand" ] 2>/dev/null && [ "$save" != 999 ] || echo "the images are not saved before they are handed to publish"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Server image: deploy rule") | .run' "$f")" = 'bash tools/deploy/image-check.sh "$IMAGE"' ] || echo "the server image is not run through tools/deploy/image-check.sh"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Save the checked images") | .run' "$f")" = $'docker tag "$SERVER_IMAGE" "$SERVER_IMAGE-$ARCH"\ndocker tag "$WEB_IMAGE" "$WEB_IMAGE-$ARCH"\ndocker save -o "images-$ARCH.tar" "$SERVER_IMAGE-$ARCH" "$WEB_IMAGE-$ARCH"' ] || echo "the checked images are not saved under platform names"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with.name' "$f")" = 'images-${{ matrix.arch }}' ] || echo "the artifact is not named images-<arch>"
  if yq -r '.jobs.build.steps[] | (.uses // "") + " " + (.run // "")' "$f" | grep -Eq 'docker/login-action|docker push|imagetools|docker login'; then echo "the build job logs in or pushes"; fi
  for w in server web; do
    cap=Web; [ "$w" = server ] && cap=Server
    [ "$(yq ".jobs.build.steps[] | select(.name == \"$cap image: no secrets\") | .run" "$f")" = 'bash tools/deploy/secret-check.sh "$IMAGE"' ] || echo "the $w image is not run through deploy/secret-check.sh"
  done
  # Each check and push names the built image, not another one (LLS-186.3 review).
  for c in 'Server image: deploy rule|ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}' 'Server image: no secrets|ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}' 'Web image: no secrets|ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}'; do
    [ "$(yq ".jobs.build.steps[] | select(.name == \"${c%%|*}\") | .env.IMAGE" "$f")" = "${c#*|}" ] || echo "build step '${c%%|*}' does not check ${c#*|}"
  done
  [ "$(yq -o=json -I=0 '.jobs.build.steps[] | select(.name == "Save the checked images") | .env' "$f")" = '{"ARCH":"${{ matrix.arch }}","SERVER_IMAGE":"ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}","WEB_IMAGE":"ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}"}' ] || echo "the save step does not save the built images for the matrix arch"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with."if-no-files-found"' "$f")" = error ] || echo "the artifact upload does not fail on no files"
  [ "$(yq '.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with."retention-days"' "$f")" = 1 ] || echo "the artifact is not kept for 1 day"
  # The publish job: the checked images in, the login, the tag check, then the pushes.
  idx() { yq ".jobs.publish.steps | to_entries | map(select(.value.name == \"$1\")) | .[0].key // 999" "$f"; }
  login=$(idx 'Log in to ghcr.io'); ps=$(idx 'Push the server image'); pw=$(idx 'Push the web image')
  tf=$(idx 'Refuse a tag that already exists')
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .run' "$f")" = 'bash tools/deploy/tag-free.sh "$SERVER_IMAGE" "$WEB_IMAGE"' ] || echo "no tag-free step with the two images"
  [ "$(yq -o=json -I=0 '.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .env' "$f")" = '{"SERVER_IMAGE":"ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}","WEB_IMAGE":"ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}"}' ] || echo "tag-free does not check the final tag SHA of both images"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Push the server image") | .env.IMAGE' "$f")" = 'ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}' ] || echo "the server push does not push the server image"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Push the web image") | .env.IMAGE' "$f")" = 'ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}' ] || echo "the web push does not push the web image"
  [ "$(yq '[.jobs.publish.steps[] | select(has("run")) | select(.run | test("docker push|imagetools")) | select(.name != "Push the server image" and .name != "Push the web image")] | length' "$f")" = 0 ] || echo "publish pushes outside the two named push steps"
  { [ "$tf" -gt "$login" ] && [ "$tf" -lt "$ps" ] && [ "$tf" -lt "$pw" ]; } 2>/dev/null || echo "the tag-free step is not after the login and before both pushes"
  [ "$login" -lt "$ps" ] && [ "$login" -lt "$pw" ] && [ "$ps" != 999 ] && [ "$pw" != 999 ] || echo "the pushes are missing or before the login"
  dl=$(idx 'Fetch the checked images'); ld=$(idx 'Load the checked images')
  { [ "$dl" -lt "$ld" ] && [ "$ld" -lt "$ps" ] && [ "$ld" -lt "$pw" ] && [ "$dl" != 999 ]; } 2>/dev/null || echo "the checked images are not fetched and loaded before the pushes"
  [ "$ld" -lt "$login" ] 2>/dev/null && [ "$ld" != 999 ] || echo "the checked images are not loaded before the login"
  [ "$(yq -o=json -I=0 '.jobs.publish.steps[] | select(.name == "Fetch the checked images") | .with' "$f")" = '{"pattern":"images-*","merge-multiple":true,"path":"images"}' ] || echo "publish does not fetch every images-* artifact into images/"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Load the checked images") | .run' "$f")" = $'for tar in images/images-arm64.tar images/images-amd64.tar; do\n  docker load -i "$tar"\ndone' ] || echo "publish does not load both the arm64 and the amd64 images"
  for w in server web; do
    want=$'docker push "$IMAGE-arm64"\ndocker push "$IMAGE-amd64"\ndocker buildx imagetools create -t "$IMAGE" "$IMAGE-arm64" "$IMAGE-amd64"'
    [ "$(yq ".jobs.publish.steps[] | select(.name == \"Push the $w image\") | .run" "$f")" = "$want" ] || echo "the $w image is not pushed for both platforms and joined under one tag"
  done
  # Two dispatches of one sha must not both pass the tag check (L4).
  [ "$(yq -o=json -I=0 '.concurrency' "$f")" = '{"group":"cd-${{ inputs.sha }}","cancel-in-progress":false}' ] || echo "no concurrency group keyed on the sha input with cancel-in-progress false"
  # Each image is linked to the repository before its first publish (M1).
  [ "$(yq '[.jobs.build.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.labels == "org.opencontainers.image.source=https://github.com/raavioli/lelastslice")] | length' "$f")" = 2 ] || echo "a build does not label the image org.opencontainers.image.source=https://github.com/raavioli/lelastslice"
  # No check can be skipped or can fail without stopping the push (L7).
  [ "$(yq '[.jobs[].steps[] | select(has("continue-on-error"))] | length' "$f")" = 0 ] || echo "a step has continue-on-error"
  [ "$(yq '[.jobs[] | select(has("continue-on-error"))] | length' "$f")" = 0 ] || echo "a job has continue-on-error"
  for c in 'Server image: deploy rule' 'Server image: no secrets' 'Web image: no secrets' 'Save the checked images'; do
    [ "$(yq ".jobs.build.steps[] | select(.name == \"$c\") | has(\"if\")" "$f")" = false ] || echo "step '$c' carries an if, so it can be skipped"
  done
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | has("if")' "$f")" = false ] || echo "step 'Refuse a tag that already exists' carries an if, so it can be skipped"
  # A partial publish resumes: each push runs only for an image the tag step found free (L3).
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .id' "$f")" = tags ] || echo "the tag-free step has no id tags for the push steps to read"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Push the server image") | .if' "$f")" = "steps.tags.outputs.lelastslice_server == 'free'" ] || echo "the server push does not run only when its tag was free"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Push the web image") | .if' "$f")" = "steps.tags.outputs.lelastslice_web == 'free'" ] || echo "the web push does not run only when its tag was free"
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/login-action@")) | select(.with.registry == "ghcr.io" and .with.username == "${{ github.actor }}" and .with.password == "${{ secrets.GITHUB_TOKEN }}")] | length' "$f")" = 1 ] || echo "login is not ghcr.io with github.actor and GITHUB_TOKEN"
}

out=$(problems "$CD")
if [ -z "$out" ]; then ok 'cd.yml keeps every rule'; else fail "cd.yml breaks rules:"; printf '%s\n' "$out"; fi

control() { # <name> <needle> <yq expression>
  local f="$TMP/cd-control.yml" o
  cp "$CD" "$f" 2>/dev/null || { fail "control $1: no cd.yml to copy"; return; }
  yq -i "$3" "$f"
  if cmp -s "$CD" "$f"; then fail "control edit ($1) did not change the copy"; return; fi
  o=$(problems "$f")
  if [[ "$o" == *"$2"* ]]; then ok "control: $1 is caught"; else fail "control $1 not caught: $o"; fi
}
control 'a pull_request trigger' 'trigger is' '.on.pull_request = {}'
control 'a push trigger' 'trigger is' '.on.push.branches = ["main"]'
control 'an input that is not required' 'trigger is' '.on.workflow_dispatch.inputs.sha.required = false'
control 'a gate that runs from any branch' 'gate: not limited to main' 'del(.jobs.gate.if)'
control 'a publish that does not wait for the gate' 'publish does not need gate' 'del(.jobs.publish.needs)'
control 'a gate with write access to contents' 'gate permissions' '.jobs.gate.permissions.contents = "write"'
control 'a publish with write access to contents' 'publish permissions' '.jobs.publish.permissions.contents = "write"'
control 'a publish without packages write' 'publish permissions' 'del(.jobs.publish.permissions.packages)'
control 'a workflow level permissions block' 'workflow level permissions' '.permissions.contents = "write"'
control 'an expression inside a run step' 'holds an expression' '(.jobs.gate.steps[] | select(has("run")) | .run) = "bash deploy/cd-gate.sh ${{ inputs.sha }}"'
control 'a gate with no token' 'gives gh no token' 'del(.jobs.gate.steps[] | select(has("run")) | .env.GH_TOKEN)'
control 'a shallow gate checkout' 'full history' '(.jobs.gate.steps[] | select(has("uses")) | select(.uses | test("^actions/checkout@")) | .with."fetch-depth") = 1'
control 'a checkout on another pin' 'actions/checkout is not the pin' '(.jobs.gate.steps[] | select(has("uses")) | select(.uses | test("^actions/checkout@")) | .uses) = "actions/checkout@v7"'
control 'a gate on another runner' 'gate: not ubuntu-24.04-arm' '.jobs.gate.runs-on = "ubuntu-latest"'
control 'a publish job without environment pilot' 'publish: does not name environment pilot' 'del(.jobs.publish.environment)'
control 'a gate job without environment pilot' 'gate: does not name environment pilot' 'del(.jobs.gate.environment)'
control 'a different environment' 'publish: does not name environment pilot' '.jobs.publish.environment = "staging"'
control 'a script run from the commit tree' 'from the commit' '(.jobs.build.steps[] | select(.name == "Server image: no secrets") | .run) = "bash deploy/secret-check.sh \"$IMAGE\""'
control 'a build context at the root checkout' 'does not use the sha checkout' '(.jobs.build.steps[] | select(.name == "Build the web image") | .with.context) = "."'
control 'a missing tag-free step' 'no tag-free step' 'del(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists"))'
control 'a tag-free step after the pushes' 'tag-free step is not after the login' '.jobs.publish.steps |= ([.[] | select(.name != "Refuse a tag that already exists")] + [.[] | select(.name == "Refuse a tag that already exists")])'
control 'a login action on a tag' 'docker/login-action is missing or not pinned' '(.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/login-action@")) | .uses) = "docker/login-action@v4"'
control 'a build that pushes' 'a build is not the matrix platform' '(.jobs.build.steps[] | select(.name == "Build the server image") | .with.push) = true'
control 'a build for another platform' 'a build is not the matrix platform' '(.jobs.build.steps[] | select(.name == "Build the web image") | .with.platforms) = "linux/s390x"'
control 'a server tag that is latest' 'server image tag' '(.jobs.build.steps[] | select(.name == "Build the server image") | .with.tags) = "ghcr.io/raavioli/lelastslice-server:latest"'
control 'a missing deploy rule check' 'is missing or not before the images are saved' 'del(.jobs.build.steps[] | select(.name == "Server image: deploy rule"))'
control 'a missing web secret check' 'is missing or not before the images are saved' 'del(.jobs.build.steps[] | select(.name == "Web image: no secrets"))'
control 'a push before the login' 'before the login' '.jobs.publish.steps |= ([.[] | select(.name == "Push the server image")] + [.[] | select(.name != "Push the server image")])'
control 'a secret check moved after the save' 'not before the images are saved' '.jobs.build.steps |= ([.[] | select(.name != "Server image: no secrets")] + [.[] | select(.name == "Server image: no secrets")])'
control 'a missing concurrency group' 'no concurrency group' 'del(.concurrency)'
control 'a concurrency group that cancels' 'no concurrency group' '.concurrency.cancel-in-progress = true'
control 'a concurrency group not keyed on the sha' 'no concurrency group' '.concurrency.group = "cd"'
control 'a build without the source label' 'does not label the image' 'del(.jobs.build.steps[] | select(.name == "Build the web image") | .with.labels)'
control 'continue-on-error on the web secret step' 'a step has continue-on-error' '(.jobs.build.steps[] | select(.name == "Web image: no secrets") | .continue-on-error) = true'
control 'continue-on-error on the gate step' 'a step has continue-on-error' '(.jobs.gate.steps[] | select(.name == "Gate") | .continue-on-error) = true'
control 'continue-on-error on a job' 'a job has continue-on-error' '.jobs.gate.continue-on-error = true'
control 'an if on the web secret step' 'carries an if' '(.jobs.build.steps[] | select(.name == "Web image: no secrets") | .if) = "always()"'
control 'an if on the server secret step' 'carries an if' '(.jobs.build.steps[] | select(.name == "Server image: no secrets") | .if) = "false"'
control 'an if on the deploy rule step' 'carries an if' '(.jobs.build.steps[] | select(.name == "Server image: deploy rule") | .if) = "false"'
control 'an if on the tag-free step' 'carries an if' '(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .if) = "false"'
control 'a tag-free step with no id' 'no id tags' 'del(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .id)'
control 'a server push that ignores the tag step' 'server push does not run only' 'del(.jobs.publish.steps[] | select(.name == "Push the server image") | .if)'
control 'a web push that ignores the tag step' 'web push does not run only' 'del(.jobs.publish.steps[] | select(.name == "Push the web image") | .if)'
control 'a job on another runner' 'publish: not ubuntu-24.04-arm' '.jobs.publish.runs-on = "ubuntu-latest"'
control 'a build job with no matrix' 'the matrix is not' 'del(.jobs.build.strategy)'
control 'the amd64 leg removed' 'the matrix is not' 'del(.jobs.build.strategy.matrix.include[] | select(.arch == "amd64"))'
control 'the arm64 leg removed' 'the matrix is not' 'del(.jobs.build.strategy.matrix.include[] | select(.arch == "arm64"))'
control 'the amd64 leg on the arm runner' 'the matrix is not' '(.jobs.build.strategy.matrix.include[] | select(.arch == "amd64") | .runner) = "ubuntu-24.04-arm"'
control 'the arm64 leg on the x86 runner' 'the matrix is not' '(.jobs.build.strategy.matrix.include[] | select(.arch == "arm64") | .runner) = "ubuntu-24.04"'
control 'a build job on one fixed runner' 'runs-on is not the matrix runner' '.jobs.build.runs-on = "ubuntu-24.04-arm"'
control 'a build that ignores the matrix platform' 'a build is not the matrix platform' '(.jobs.build.steps[] | select(.name == "Build the server image") | .with.platforms) = "linux/arm64"'
control 'a QEMU setup step' 'QEMU or binfmt' '.jobs.build.steps += [{"uses": "docker/setup-qemu-action@v3"}]'
control 'a binfmt install in a run step' 'QEMU or binfmt' '.jobs.build.steps += [{"run": "docker run --privileged tonistiigi/binfmt --install all"}]'
control 'a publish that does not wait for the build' 'publish does not need gate and build' '.jobs.publish.needs = ["gate"]'
control 'a build that does not wait for the gate' 'build does not need gate' 'del(.jobs.build.needs)'
control 'a build with packages write' 'build permissions are not contents read only' '.jobs.build.permissions.packages = "write"'
control 'a build job without environment pilot' 'build: does not name environment pilot' 'del(.jobs.build.environment)'
control 'a build job open to any branch' 'build: not limited to main' 'del(.jobs.build.if)'
control 'a login inside the build job' 'the build job logs in or pushes' '.jobs.build.steps += [{"uses": "docker/login-action@dbcb813823bdd20940b903addbd779551569679f"}]'
control 'a push inside the build job' 'the build job logs in or pushes' '.jobs.build.steps += [{"run": "docker push x"}]'
control 'a publish that rebuilds an image' 'publish builds an image' '.jobs.publish.steps += [{"uses": "docker/build-push-action@c3c9e263c25d99ce0380d002d59b67737d91b0dc"}]'
control 'a missing server image deploy rule on the build' 'is missing or not before the images are saved' 'del(.jobs.build.steps[] | select(.name == "Server image: deploy rule"))'
control 'a missing server secret check on the build' 'is missing or not before the images are saved' 'del(.jobs.build.steps[] | select(.name == "Server image: no secrets"))'
control 'a web build after the save' 'is missing or not before the images are saved' '.jobs.build.steps |= ([.[] | select(.name != "Build the web image")] + [.[] | select(.name == "Build the web image")])'
control 'an if on the save step' 'carries an if' '(.jobs.build.steps[] | select(.name == "Save the checked images") | .if) = "false"'
control 'an artifact not named for its platform' 'the artifact is not named' '(.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with.name) = "images"'
control 'a save that drops the web image' 'not saved under platform names' '(.jobs.build.steps[] | select(.name == "Save the checked images") | .run) = "docker save -o images.tar x"'
control 'a publish that loads only the arm64 images' 'does not load both' '(.jobs.publish.steps[] | select(.name == "Load the checked images") | .run) = "docker load -i images/images-arm64.tar"'
control 'a publish that fetches one artifact' 'does not fetch every images' 'del(.jobs.publish.steps[] | select(.name == "Fetch the checked images") | .with.pattern)'
control 'a download action on a tag' 'actions/download-artifact is missing or not pinned' '(.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^actions/download-artifact@")) | .uses) = "actions/download-artifact@v5"'
control 'an upload action on another pin' 'actions/upload-artifact is not the pin' '(.jobs.build.steps[] | select(has("uses")) | select(.uses | test("^actions/upload-artifact@")) | .uses) = "actions/upload-artifact@v5"'
control 'a tag-free step on a staging tag' 'tag-free does not check the final tag' '(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .env.SERVER_IMAGE) = "ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}-arm64"'
control 'a load step moved before the fetch' 'not fetched and loaded before the pushes' '.jobs.publish.steps |= ([.[] | select(.name == "Load the checked images")] + [.[] | select(.name != "Load the checked images")])'
control 'a server push of one platform only' 'server image is not pushed for both platforms' '(.jobs.publish.steps[] | select(.name == "Push the server image") | .run) = "docker push \"$IMAGE-arm64\""'
control 'a web push that never joins the tag' 'web image is not pushed for both platforms' '(.jobs.publish.steps[] | select(.name == "Push the web image") | .run) = "docker push \"$IMAGE-arm64\"\ndocker push \"$IMAGE-amd64\""'
control 'a push step that pushes the web image as server' 'the server push does not push the server image' '(.jobs.publish.steps[] | select(.name == "Push the server image") | .env.IMAGE) = "ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}"'
control 'a web push of the server image' 'the web push does not push the web image' '(.jobs.publish.steps[] | select(.name == "Push the web image") | .env.IMAGE) = "ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}"'
control 'a deploy rule run on the web image' "does not check ghcr.io/raavioli/lelastslice-server" '(.jobs.build.steps[] | select(.name == "Server image: deploy rule") | .env.IMAGE) = "ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}"'
control 'a server secret check run on the web image' "build step 'Server image: no secrets' does not check" '(.jobs.build.steps[] | select(.name == "Server image: no secrets") | .env.IMAGE) = "ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}"'
control 'a web secret check run on the server image' "build step 'Web image: no secrets' does not check" '(.jobs.build.steps[] | select(.name == "Web image: no secrets") | .env.IMAGE) = "ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}"'
control 'a save of the wrong image' 'the save step does not save the built images' '(.jobs.build.steps[] | select(.name == "Save the checked images") | .env.WEB_IMAGE) = "ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}"'
control 'an extra docker push before tag-free' 'publish pushes outside the two named push steps' '.jobs.publish.steps |= ([.[] | select(.name == "Log in to ghcr.io")] + [{"name": "Extra push", "run": "docker push ghcr.io/raavioli/lelastslice-server:x"}] + [.[] | select(.name != "Log in to ghcr.io")])'
control 'a login before the images are loaded' 'not loaded before the login' '.jobs.publish.steps |= ([.[] | select(.name != "Load the checked images")] + [.[] | select(.name == "Load the checked images")])'
control 'an upload that ignores a missing file' 'does not fail on no files' 'del(.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with."if-no-files-found")'
control 'an upload kept for 90 days' 'is not kept for 1 day' 'del(.jobs.build.steps[] | select(.name == "Hand the checked images to publish") | .with."retention-days")'
control 'a build with actions read again' 'build permissions are not contents read only' '.jobs.build.permissions.actions = "read"'
control 'a build matrix that fails fast' 'build: fail-fast is not false' '.jobs.build.strategy."fail-fast" = true'
control 'a build matrix with no fail-fast key' 'build: fail-fast is not false' 'del(.jobs.build.strategy."fail-fast")'
control 'a custom shell on the server push' 'a step sets shell or a defaults block' '(.jobs.publish.steps[] | select(.name == "Push the server image") | .shell) = "bash {0}"'
control 'a workflow level defaults block' 'a step sets shell or a defaults block' '.defaults.run.shell = "bash {0}"'
control 'a job level defaults block' 'a step sets shell or a defaults block' '.jobs.publish.defaults.run.shell = "sh"'
control 'a docker build in publish' 'publish runs docker build' '.jobs.publish.steps += [{"run": "docker buildx build -t x ."}]'

# LLS-186.3: the CI images job covers both platforms, so an amd64 only failure shows on a pull request.
ci_problems() {
  local f=$1
  [ "$(yq -o=json -I=0 '.jobs.images.strategy.matrix.include' "$f")" = '[{"platform":"linux/arm64","arch":"arm64","runner":"ubuntu-24.04-arm"},{"platform":"linux/amd64","arch":"amd64","runner":"ubuntu-24.04"}]' ] || echo "ci images: the matrix is not arm64 on ubuntu-24.04-arm and amd64 on ubuntu-24.04"
  [ "$(yq '.jobs.images.runs-on' "$f")" = '${{ matrix.runner }}' ] || echo "ci images: runs-on is not the matrix runner"
  [ "$(yq '[.jobs.images.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.platforms == "${{ matrix.platform }}")] | length' "$f")" = 2 ] || echo "ci images: a build does not use the matrix platform"
  [ "$(yq '[.jobs.images.steps[] | select(has("run")) | select(.run | test("image-check.sh lls-server:ci"))] | length' "$f")" = 1 ] || echo "ci images: the server image is not run through image-check.sh"
  [ "$(yq '[.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/secret-check.sh lls-server:ci")] | length' "$f")" = 1 ] || echo "ci images: the server image is not run through secret-check.sh exactly once"
  [ "$(yq '[.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/secret-check.sh lls-web:ci")] | length' "$f")" = 1 ] || echo "ci images: the web image is not run through secret-check.sh exactly once"
  [ "$(yq '[.jobs.images.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.load == true and ((.with.push // false) != true))] | length' "$f")" = 2 ] || echo "ci images: a build is not load true with no push"
  [ "$(yq '.jobs.images.name' "$f")" = 'images-${{ matrix.arch }}' ] || echo "ci images: the job name is not images-<arch> (the decision-41 gate names images-arm64 and images-amd64)"
  [ "$(yq '.jobs.images.strategy."fail-fast"' "$f")" = false ] || echo "ci images: fail-fast is not false"
  [ "$(yq '[.jobs.images.steps[] | select(has("run")) | select(.run | test("(image|secret)-check.sh")) | select(has("if"))] | length' "$f")" = 0 ] || echo "ci images: an image or secret check carries an if"
  if yq -r '.jobs.images.steps[] | (.uses // "") + " " + (.run // "")' "$f" | grep -qi 'qemu\|binfmt'; then echo "ci images: a step sets up QEMU or binfmt emulation"; fi
}
out=$(ci_problems "$CI")
if [ -z "$out" ]; then ok 'ci.yml images job covers both platforms'; else fail "ci.yml images job breaks rules:"; printf '%s\n' "$out"; fi
ci_control() { # <name> <needle> <yq expression>
  local f="$TMP/ci-control.yml" o
  cp "$CI" "$f"
  yq -i "$3" "$f"
  if cmp -s "$CI" "$f"; then fail "ci control edit ($1) did not change the copy"; return; fi
  o=$(ci_problems "$f")
  if [[ "$o" == *"$2"* ]]; then ok "control: $1 is caught"; else fail "ci control $1 not caught: $o"; fi
}
ci_control 'the CI images job without the amd64 leg' 'ci images: the matrix' 'del(.jobs.images.strategy.matrix.include[] | select(.platform == "linux/amd64"))'
ci_control 'the CI images job without the arm64 leg' 'ci images: the matrix' 'del(.jobs.images.strategy.matrix.include[] | select(.platform == "linux/arm64"))'
ci_control 'the CI images job on one runner' 'ci images: runs-on' '.jobs.images.runs-on = "ubuntu-24.04-arm"'
ci_control 'a CI web build that ignores the platform' 'a build does not use the matrix platform' 'del(.jobs.images.steps[] | select(has("uses")) | select(.with.file == "deploy/web.Dockerfile") | .with.platforms)'
ci_control 'a CI image check removed' 'not run through image-check.sh' 'del(.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/image-check.sh lls-server:ci"))'
ci_control 'a CI secret check removed' 'not run through secret-check.sh' 'del(.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/secret-check.sh lls-web:ci"))'
ci_control 'a CI QEMU step' 'QEMU or binfmt' '.jobs.images.steps += [{"uses": "docker/setup-qemu-action@v3"}]'
ci_control 'a CI images job with the default name' 'ci images: the job name' 'del(.jobs.images.name)'
ci_control 'a CI images job named for one platform' 'ci images: the job name' '.jobs.images.name = "images-arm64"'
ci_control 'a CI images matrix that fails fast' 'ci images: fail-fast' '.jobs.images.strategy."fail-fast" = true'
ci_control 'a CI images matrix with no fail-fast key' 'ci images: fail-fast' 'del(.jobs.images.strategy."fail-fast")'
ci_control 'an if on the CI image check' 'carries an if' '(.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/image-check.sh lls-server:ci") | .if) = "matrix.platform == '"'"'linux/arm64'"'"'"'
ci_control 'an if on the CI web secret check' 'carries an if' '(.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/secret-check.sh lls-web:ci") | .if) = "false"'
ci_control 'both CI scans on the server image' 'the web image is not run through secret-check.sh exactly once' '(.jobs.images.steps[] | select(has("run")) | select(.run == "bash deploy/secret-check.sh lls-web:ci") | .run) = "bash deploy/secret-check.sh lls-server:ci"'
ci_control 'a CI build that pushes' 'ci images: a build is not load true with no push' '(.jobs.images.steps[] | select(has("uses")) | select(.with.file == "deploy/server.Dockerfile") | .with.push) = true'
ci_control 'a CI web build that does not load' 'ci images: a build is not load true with no push' '(.jobs.images.steps[] | select(has("uses")) | select(.with.file == "deploy/web.Dockerfile") | .with.load) = false'

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
