#!/usr/bin/env bash
# Tests for .github/workflows/cd.yml (LLS-74.1), read with yq: the rules the
# publish workflow must keep. Each rule has a negative control, a copy edited
# to break it. Needs mikefarah yq. Run: bash deploy/cd-workflow.test.sh
#   - the only trigger is workflow_dispatch, with a required string input sha;
#   - both jobs run on ubuntu-24.04-arm and only from main, so the gate
#     script that runs is main's, and both name environment pilot, whose
#     deployment branch policy (main only) stops an accidental branch dispatch
#     (not a collaborator with write, whose branch copy can drop both);
#     publish needs gate;
#   - the scripts publish runs come from a checkout of main at tools/, and the
#     commit's checkout at src/ is only the build context;
#   - a tag that already exists is never overwritten (deploy/tag-free.sh runs
#     after the login and before the first push);
#   - permissions: gate contents read and actions read; publish contents read,
#     packages write and actions read; nothing else;
#   - one run per sha at a time (a concurrency group on the sha input, never
#     cancelling), each image labelled with its source repository, no step with
#     continue-on-error, no check or tag step with an if, and each push only for
#     an image whose tag was free (a partial publish resumes);
#   - the gate step passes the input through env, never inline in a run;
#   - the actions are the pins ci.yml uses (checkout, setup-buildx,
#     build-push-action); login-action is pinned to a commit;
#   - images are built for linux/arm64, not pushed by the build, tagged
#     ghcr.io/raavioli/lelastslice-{server,web}:<sha>; the deploy rule, the
#     secret check and (server) every check run before the login and any push.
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
  for j in gate publish; do
    [ "$(yq ".jobs.$j.runs-on" "$f")" = ubuntu-24.04-arm ] || echo "$j: not ubuntu-24.04-arm"
    [ "$(yq ".jobs.$j.if" "$f")" = "github.ref == 'refs/heads/main'" ] || echo "$j: not limited to main"
  done
  for j in gate publish; do
    [ "$(yq ".jobs.$j.environment" "$f")" = pilot ] || echo "$j: does not name environment pilot"
  done
  [ "$(yq '.jobs.publish.needs' "$f")" = gate ] || echo "publish does not need gate"
  [ "$(yq -o=json -I=0 '.jobs.gate.permissions' "$f")" = '{"contents":"read","actions":"read"}' ] || echo "gate permissions are not contents read, actions read"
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
  yq -r '.jobs[].steps[].uses | select(. != null and test("^docker/login-action@"))' "$f" | grep -Eq '@[0-9a-f]{40}( |$)' || echo "docker/login-action is missing or not pinned to a commit"
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@"))] | length' "$f")" = 2 ] || echo "publish does not build exactly two images"
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.platforms == "linux/arm64" and .with.push == false and .with.load == true)] | length' "$f")" = 2 ] || echo "a build is not linux/arm64 with load and no push"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Build the server image") | .with.tags' "$f")" = 'ghcr.io/raavioli/lelastslice-server:${{ inputs.sha }}' ] || echo "server image tag is not ghcr.io/raavioli/lelastslice-server:<sha>"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Build the web image") | .with.tags' "$f")" = 'ghcr.io/raavioli/lelastslice-web:${{ inputs.sha }}' ] || echo "web image tag is not ghcr.io/raavioli/lelastslice-web:<sha>"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Check out the commit to build") | .with.ref + " " + .with.path' "$f")" = '${{ inputs.sha }} src' ] || echo "publish does not check out the sha at src"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Check out main for the scripts") | (.with.ref // "none") + " " + .with.path' "$f")" = 'none tools' ] || echo "publish does not check out main (the dispatched ref) at tools"
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.context == "./src" and (.with.file | test("^./src/deploy/")))] | length' "$f")" = 2 ] || echo "a build does not use the sha checkout at ./src as its context"
  if yq -r '.jobs.publish.steps[] | select(has("run")) | .run' "$f" | grep -Eq '(^|[ ;&])bash deploy/'; then echo "publish runs a script from the commit's tree, not from tools/"; fi
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .run' "$f")" = 'bash tools/deploy/tag-free.sh "$SERVER_IMAGE" "$WEB_IMAGE"' ] || echo "no tag-free step with the two images"
  # Order: every check before the login, the login before the first push.
  idx() { yq ".jobs.publish.steps | to_entries | map(select(.value.name == \"$1\")) | .[0].key // 999" "$f"; }
  login=$(idx 'Log in to ghcr.io'); ps=$(idx 'Push the server image'); pw=$(idx 'Push the web image')
  for c in 'Server image: deploy rule' 'Server image: no secrets' 'Web image: no secrets' 'Build the server image' 'Build the web image'; do
    at=$(idx "$c")
    [ "$at" -lt "$login" ] 2>/dev/null && [ "$at" != 999 ] || echo "step '$c' is missing or not before the login"
  done
  tf=$(idx 'Refuse a tag that already exists')
  { [ "$tf" -gt "$login" ] && [ "$tf" -lt "$ps" ] && [ "$tf" -lt "$pw" ]; } 2>/dev/null || echo "the tag-free step is not after the login and before both pushes"
  [ "$login" -lt "$ps" ] && [ "$login" -lt "$pw" ] && [ "$ps" != 999 ] && [ "$pw" != 999 ] || echo "the pushes are missing or before the login"
  [ "$(yq '.jobs.publish.steps[] | select(.name == "Server image: deploy rule") | .run' "$f")" = 'bash tools/deploy/image-check.sh "$IMAGE"' ] || echo "the server image is not run through tools/deploy/image-check.sh"
  for w in server web; do
    cap=Web; [ "$w" = server ] && cap=Server
    [ "$(yq ".jobs.publish.steps[] | select(.name == \"$cap image: no secrets\") | .run" "$f")" = 'bash tools/deploy/secret-check.sh "$IMAGE"' ] || echo "the $w image is not run through deploy/secret-check.sh"
    [ "$(yq ".jobs.publish.steps[] | select(.name == \"Push the $w image\") | .run" "$f")" = 'docker push "$IMAGE"' ] || echo "the $w image is not pushed with docker push"
  done
  # Two dispatches of one sha must not both pass the tag check (L4).
  [ "$(yq -o=json -I=0 '.concurrency' "$f")" = '{"group":"cd-${{ inputs.sha }}","cancel-in-progress":false}' ] || echo "no concurrency group keyed on the sha input with cancel-in-progress false"
  # Each image is linked to the repository before its first publish (M1).
  [ "$(yq '[.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/build-push-action@")) | select(.with.labels == "org.opencontainers.image.source=https://github.com/raavioli/lelastslice")] | length' "$f")" = 2 ] || echo "a build does not label the image org.opencontainers.image.source=https://github.com/raavioli/lelastslice"
  # No check can be skipped or can fail without stopping the push (L7).
  [ "$(yq '[.jobs[].steps[] | select(has("continue-on-error"))] | length' "$f")" = 0 ] || echo "a step has continue-on-error"
  [ "$(yq '[.jobs[] | select(has("continue-on-error"))] | length' "$f")" = 0 ] || echo "a job has continue-on-error"
  for c in 'Server image: deploy rule' 'Server image: no secrets' 'Web image: no secrets' 'Refuse a tag that already exists'; do
    [ "$(yq ".jobs.publish.steps[] | select(.name == \"$c\") | has(\"if\")" "$f")" = false ] || echo "step '$c' carries an if, so it can be skipped"
  done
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
control 'a job on another runner' 'not ubuntu-24.04-arm' '.jobs.publish.runs-on = "ubuntu-latest"'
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
control 'a publish job without environment pilot' 'publish: does not name environment pilot' 'del(.jobs.publish.environment)'
control 'a gate job without environment pilot' 'gate: does not name environment pilot' 'del(.jobs.gate.environment)'
control 'a different environment' 'publish: does not name environment pilot' '.jobs.publish.environment = "staging"'
control 'a script run from the commit tree' 'from the commit' '(.jobs.publish.steps[] | select(.name == "Server image: no secrets") | .run) = "bash deploy/secret-check.sh \"$IMAGE\""'
control 'a build context at the root checkout' 'does not use the sha checkout' '(.jobs.publish.steps[] | select(.name == "Build the web image") | .with.context) = "."'
control 'a missing tag-free step' 'no tag-free step' 'del(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists"))'
control 'a tag-free step after the pushes' 'tag-free step is not after the login' '.jobs.publish.steps |= ([.[] | select(.name != "Refuse a tag that already exists")] + [.[] | select(.name == "Refuse a tag that already exists")])'
control 'a login action on a tag' 'docker/login-action is missing or not pinned' '(.jobs.publish.steps[] | select(has("uses")) | select(.uses | test("^docker/login-action@")) | .uses) = "docker/login-action@v4"'
control 'a build that pushes' 'a build is not linux/arm64' '(.jobs.publish.steps[] | select(.name == "Build the server image") | .with.push) = true'
control 'a build for another platform' 'a build is not linux/arm64' '(.jobs.publish.steps[] | select(.name == "Build the web image") | .with.platforms) = "linux/amd64"'
control 'a server tag that is latest' 'server image tag' '(.jobs.publish.steps[] | select(.name == "Build the server image") | .with.tags) = "ghcr.io/raavioli/lelastslice-server:latest"'
control 'a missing deploy rule check' 'Server image: deploy rule' 'del(.jobs.publish.steps[] | select(.name == "Server image: deploy rule"))'
control 'a missing web secret check' 'Web image: no secrets' 'del(.jobs.publish.steps[] | select(.name == "Web image: no secrets"))'
control 'a push before the login' 'before the login' '.jobs.publish.steps |= ([.[] | select(.name == "Push the server image")] + [.[] | select(.name != "Push the server image")])'
control 'a secret check moved after the login' 'not before the login' '.jobs.publish.steps |= ([.[] | select(.name != "Server image: no secrets")] + [.[] | select(.name == "Server image: no secrets")])'
control 'a missing concurrency group' 'no concurrency group' 'del(.concurrency)'
control 'a concurrency group that cancels' 'no concurrency group' '.concurrency.cancel-in-progress = true'
control 'a concurrency group not keyed on the sha' 'no concurrency group' '.concurrency.group = "cd"'
control 'a build without the source label' 'does not label the image' 'del(.jobs.publish.steps[] | select(.name == "Build the web image") | .with.labels)'
control 'continue-on-error on the web secret step' 'a step has continue-on-error' '(.jobs.publish.steps[] | select(.name == "Web image: no secrets") | .continue-on-error) = true'
control 'continue-on-error on the gate step' 'a step has continue-on-error' '(.jobs.gate.steps[] | select(.name == "Gate") | .continue-on-error) = true'
control 'continue-on-error on a job' 'a job has continue-on-error' '.jobs.gate.continue-on-error = true'
control 'an if on the web secret step' 'carries an if' '(.jobs.publish.steps[] | select(.name == "Web image: no secrets") | .if) = "always()"'
control 'an if on the server secret step' 'carries an if' '(.jobs.publish.steps[] | select(.name == "Server image: no secrets") | .if) = "false"'
control 'an if on the deploy rule step' 'carries an if' '(.jobs.publish.steps[] | select(.name == "Server image: deploy rule") | .if) = "false"'
control 'an if on the tag-free step' 'carries an if' '(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .if) = "false"'
control 'a tag-free step with no id' 'no id tags' 'del(.jobs.publish.steps[] | select(.name == "Refuse a tag that already exists") | .id)'
control 'a server push that ignores the tag step' 'server push does not run only' 'del(.jobs.publish.steps[] | select(.name == "Push the server image") | .if)'
control 'a web push that ignores the tag step' 'web push does not run only' 'del(.jobs.publish.steps[] | select(.name == "Push the web image") | .if)'

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
