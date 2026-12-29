#!/bin/bash
# LLS-95, decision-39. Every job runs on ubuntu-24.04-arm, except the images
# job (LLS-186.3, whose plan authorizes the amd64 leg for the laptop): it runs
# on ${{ matrix.runner }}, and its matrix runners must be exactly
# ubuntu-24.04-arm and ubuntu-24.04. Every job pins
# Node with the shared actions/setup-node step before its first run step,
# except a job on the allowlist (today images and video) while that job has no
# run step naming node, npm, npx, pnpm or corepack. An exempt job that
# gains such a step is refused. No job sets a job level container. The
# server job installs lsof before cargo test and before
# deploy/preview.test.sh.
# Triggers are not checked here. ci-local.test.sh checks every workflow
# file, and its triggers() accepts a map, a list, or a plain string
# (on: workflow_dispatch). Controls below edit jobs only. Assigning
# .on.pull_request does not land when on is a plain string, so a control
# built that way fails closed on a legal file.
# Run: bash .claude/skills/ci-local/ci-hosted.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../.." && pwd)
ci="$root/.github/workflows/ci.yml"
fails=0
# The pin already used by the web, e2e, board and tooling jobs.
setup_uses=actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1
setup_version=26
want_pin="$setup_uses node-version $setup_version"
# One line, because ci-local.test.sh refuses a multi-line run step.
# apt-get update first: GitHub's hosted runner docs require it.
lsof_run='sudo apt-get update && sudo apt-get install -y --no-install-recommends lsof'
export LSOF_RUN="$lsof_run"

# Allowlisted jobs skip the Node pin only while they have no run step
# naming node, npm, npx, pnpm or corepack. Today images and video. Every
# other job must pin Node.
node_exempt() { # <job>
  [ "$1" = "images" ] || [ "$1" = "video" ]
}

# Lines that break the hosted runner rules. Empty means the file is clean.
problems() { # <workflow file>
  local file=$1 job raw got setup_at first_run
  while IFS= read -r job; do
    [ -n "$job" ] || continue
    if ! raw=$(JOB="$job" yq -o=json '.jobs[strenv(JOB)]."runs-on"' "$file"); then
      printf '%s: runs-on is unreadable, not ubuntu-24.04-arm\n' "$job"
      continue
    fi
    if [ "$job" = images ]; then
      if [ "$raw" != '"${{ matrix.runner }}"' ]; then
        printf '%s: runs-on is %s, not the matrix runner\n' "$job" "$raw"
      else
        got=$(yq -r '[.jobs.images.strategy.matrix.include[].runner] | sort | join(",")' "$file" 2>/dev/null) || got=unreadable
        if [ "$got" != "ubuntu-24.04,ubuntu-24.04-arm" ]; then
          printf '%s: matrix runners are %s, not exactly ubuntu-24.04-arm and ubuntu-24.04\n' "$job" "$got"
        fi
      fi
    elif [ "$raw" != '"ubuntu-24.04-arm"' ]; then
      printf '%s: runs-on is %s, not ubuntu-24.04-arm\n' "$job" "$raw"
    fi
    raw=$(JOB="$job" yq -o=json '.jobs[strenv(JOB)].container' "$file" 2>/dev/null) || raw=unreadable
    if [ "$raw" != "null" ]; then
      printf '%s: container is %s, and no job may set a container\n' "$job" "$raw"
    fi
    if node_exempt "$job"; then
      if JOB="$job" yq -r '.jobs[strenv(JOB)].steps[] | select(has("run")) | .run' "$file" \
        | grep -qE '(^|[^A-Za-z0-9_])(pnpm|npx|npm|node|corepack)([^A-Za-z0-9_]|$)'; then
        printf '%s: exempt from the Node pin but a run step names node, npm, npx, pnpm or corepack\n' "$job"
      fi
      continue
    fi
    got=$(JOB="$job" yq -r '[.jobs[strenv(JOB)].steps[] | select(.uses != null) | select(.uses | test("^actions/setup-node@")) | .uses + " node-version " + (.with."node-version" | tostring)] | join(", ")' "$file")
    if [ "$got" != "$want_pin" ]; then
      printf '%s: node pin is %s, want %s\n' "$job" "${got:-none}" "$want_pin"
    fi
    setup_at=$(JOB="$job" yq -r '.jobs[strenv(JOB)].steps | to_entries | map(select(.value.uses != null) | select(.value.uses | test("^actions/setup-node@"))) | .[0].key // ""' "$file")
    first_run=$(JOB="$job" yq -r '.jobs[strenv(JOB)].steps | to_entries | map(select(.value | has("run"))) | .[0].key // ""' "$file")
    if [ -n "$setup_at" ] && [ -n "$first_run" ] && [ "$setup_at" -gt "$first_run" ]; then
      printf '%s: setup-node is after the first run step\n' "$job"
    fi
  done < <(yq -r '.jobs | keys | .[]' "$file")
  lsof_gaps "$file"
}

lsof_gaps() { # <workflow file>
  local at preview cargo
  at=$(yq -r '.jobs.server.steps | to_entries | map(select(.value.run == strenv(LSOF_RUN))) | .[0].key // ""' "$1")
  preview=$(yq -r '.jobs.server.steps | to_entries | map(select(.value.run == "bash deploy/preview.test.sh")) | .[0].key // ""' "$1")
  cargo=$(yq -r '.jobs.server.steps | to_entries | map(select(.value.run == "cargo test")) | .[0].key // ""' "$1")
  if [ -z "$preview" ]; then
    echo "server: bash deploy/preview.test.sh is missing"
  elif [ -z "$at" ] || [ "$at" -gt "$preview" ]; then
    echo "server: lsof install is not before bash deploy/preview.test.sh"
  fi
  if [ -n "$cargo" ] && { [ -z "$at" ] || [ "$at" -gt "$cargo" ]; }; then
    echo "server: lsof install is not before cargo test"
  fi
}

command -v yq >/dev/null || { echo "FAIL  yq is not installed, the test cannot read ci.yml"; exit 1; }
[ -f "$ci" ] || { echo "FAIL  $ci is missing"; exit 1; }

out=$(problems "$ci")
if [ -z "$out" ]; then
  echo "ok    ci.yml: ubuntu-24.04-arm (images: its two matrix runners), Node pinned before the first run step except images, no container, lsof before preview.test.sh"
else
  echo "FAIL  ci.yml: ubuntu-24.04-arm (images: its two matrix runners), Node pinned before the first run step except images, no container, lsof before preview.test.sh"
  printf '%s\n' "$out" | sed 's/^/      /'
  fails=$((fails + 1))
fi
if printf '%s\n' "$out" | grep -q '^images:'; then
  echo "FAIL  the images job was required to pin Node"
  fails=$((fails + 1))
else
  echo "ok    the images job is allowlisted, so it needs no setup-node pin"
fi
if JOB=images yq -e '[.jobs[strenv(JOB)].steps[] | select(.uses != null) | select(.uses | test("^actions/setup-node@"))] | length == 0' "$ci" >/dev/null; then
  echo "ok    images has no setup-node step, so the allowlist is what permits it"
else
  echo "FAIL  images has a setup-node step, so the allowlist was not tested"
  fails=$((fails + 1))
fi

# Controls use a copy. An edit that did not land fails the test, so an
# empty or unchanged copy cannot pass as a refusal.
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ci-hosted.XXXX")
trap 'rm -rf "$scratch"' EXIT
held() { # <label> <file> <yq boolean>
  if [ "$(yq "$3" "$2" 2>/dev/null)" = true ]; then return 0; fi
  echo "FAIL  $1 (the control copy does not hold the edit, nothing was tested)"
  fails=$((fails + 1))
  return 1
}
expect_problem() { # <label> <file> <text the refusal must hold>
  local label=$1 file=$2 text=$3 got
  got=$(problems "$file")
  if printf '%s\n' "$got" | grep -qF -- "$text"; then
    echo "ok    $label"
    printf '%s\n' "$got" | sed 's/^/      /'
  else
    echo "FAIL  $label"
    printf '%s\n' "${got:-<no refusal>}" | sed 's/^/      /'
    fails=$((fails + 1))
  fi
}

# Map form (the live file) and plain string form. Both are legal for
# workflow_dispatch. The self-hosted edit is a job edit, so it lands on both.
yq '.jobs.server."runs-on" = "self-hosted"' "$ci" >"$scratch/self.yml"
held "one job set to self-hosted on a copy" "$scratch/self.yml" '.jobs.server."runs-on" == "self-hosted"' \
  && expect_problem "a job set to self-hosted on a copy is refused" "$scratch/self.yml" \
    'server: runs-on is "self-hosted", not ubuntu-24.04-arm'

yq '.on = "workflow_dispatch"' "$ci" >"$scratch/string.yml"
held "a plain string on: workflow_dispatch on a copy" "$scratch/string.yml" '.on == "workflow_dispatch" and (.on | tag == "!!str")' \
  && {
    string_out=$(problems "$scratch/string.yml")
    if [ -z "$string_out" ]; then
      echo "ok    a plain string on: workflow_dispatch is accepted"
    else
      echo "FAIL  a plain string on: workflow_dispatch is accepted"
      printf '%s\n' "$string_out" | sed 's/^/      /'
      fails=$((fails + 1))
    fi
  }

yq '.on = "workflow_dispatch" | .jobs.server."runs-on" = "self-hosted"' "$ci" >"$scratch/string-self.yml"
held "a plain string on with server set to self-hosted" "$scratch/string-self.yml" '.on == "workflow_dispatch" and .jobs.server."runs-on" == "self-hosted"' \
  && expect_problem "a plain string on with a self-hosted job is refused" "$scratch/string-self.yml" \
    'server: runs-on is "self-hosted", not ubuntu-24.04-arm'

yq '(.jobs.web.steps[] | select(.uses == "actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1")).with."node-version" = 20' \
  "$ci" >"$scratch/node.yml"
held "web node-version set to 20 on a copy" "$scratch/node.yml" '.jobs.web.steps[] | select(.uses | test("^actions/setup-node@")) | .with."node-version" == 20' \
  && expect_problem "a job whose node-version is not 26 is refused" "$scratch/node.yml" \
    "web: node pin is actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 node-version 20, want $want_pin"

yq '.jobs.x = {"runs-on": "ubuntu-24.04-arm", "steps": [{"run": "bash deploy/x.sh"}]}' "$ci" >"$scratch/x.yml"
held "a job running bash deploy/x.sh with no setup-node on a copy" "$scratch/x.yml" '.jobs.x.steps[0].run == "bash deploy/x.sh"' \
  && expect_problem "a job running bash deploy/x.sh with no setup-node is refused" "$scratch/x.yml" \
    "x: node pin is none, want $want_pin"

yq '.jobs.server.steps |= (map(select((.uses // "") | test("^actions/setup-node@") | not)) + map(select((.uses // "") | test("^actions/setup-node@"))))' \
  "$ci" >"$scratch/order.yml"
held "setup-node moved after preview.test.sh on a copy" "$scratch/order.yml" '(.jobs.server.steps | to_entries | map(select(.value.run == "bash deploy/preview.test.sh")) | .[0].key) < (.jobs.server.steps | to_entries | map(select(.value.uses != null) | select(.value.uses | test("^actions/setup-node@"))) | .[0].key)' \
  && expect_problem "setup-node after preview.test.sh is refused" "$scratch/order.yml" \
    "server: setup-node is after the first run step"

yq '.jobs.server.container = "node:18"' "$ci" >"$scratch/container.yml"
held "container node:18 on server on a copy" "$scratch/container.yml" '.jobs.server.container == "node:18"' \
  && expect_problem "a job level container on server is refused" "$scratch/container.yml" \
    'server: container is "node:18"'

yq '.jobs.server.steps |= (map(select(.run != strenv(LSOF_RUN) and .run != "bash deploy/preview.test.sh")) + [{"run": "bash deploy/preview.test.sh"}, {"run": strenv(LSOF_RUN)}])' \
  "$ci" >"$scratch/lsof-after.yml"
held "lsof install moved after preview.test.sh on a copy" "$scratch/lsof-after.yml" '(.jobs.server.steps | to_entries | map(select(.value.run == "bash deploy/preview.test.sh")) | .[0].key) < (.jobs.server.steps | to_entries | map(select(.value.run == strenv(LSOF_RUN))) | .[0].key)' \
  && expect_problem "lsof installed after preview.test.sh is refused" "$scratch/lsof-after.yml" \
    "server: lsof install is not before bash deploy/preview.test.sh"

# LLS-186.3: the images job alone may run on its matrix runner, and only on
# exactly the arm and amd64 hosted runners.
yq '(.jobs.images.strategy.matrix.include[] | select(.arch == "amd64") | .runner) = "self-hosted"' "$ci" >"$scratch/amd-other.yml"
held "the amd64 leg on another runner on a copy" "$scratch/amd-other.yml" '[.jobs.images.strategy.matrix.include[].runner] | contains(["self-hosted"])' \
  && expect_problem "the amd64 leg on another runner is refused" "$scratch/amd-other.yml" \
    'images: matrix runners are self-hosted,ubuntu-24.04-arm, not exactly'
yq '.jobs.images.strategy.matrix.include += [{"platform": "linux/arm64", "arch": "x", "runner": "ubuntu-22.04"}]' "$ci" >"$scratch/third.yml"
held "a third matrix runner on a copy" "$scratch/third.yml" '(.jobs.images.strategy.matrix.include | length) == 3' \
  && expect_problem "a third matrix runner is refused" "$scratch/third.yml" \
    'images: matrix runners are ubuntu-22.04,ubuntu-24.04,ubuntu-24.04-arm, not exactly'
yq '.jobs.web.runs-on = "${{ matrix.runner }}"' "$ci" >"$scratch/web-matrix.yml"
held "web on a matrix runner on a copy" "$scratch/web-matrix.yml" '.jobs.web."runs-on" == "${{ matrix.runner }}"' \
  && expect_problem "another job on a matrix runner is refused" "$scratch/web-matrix.yml" \
    'web: runs-on is "${{ matrix.runner }}", not ubuntu-24.04-arm'
yq '.jobs.images."runs-on" = "ubuntu-24.04"' "$ci" >"$scratch/images-fixed.yml"
held "images on one fixed runner on a copy" "$scratch/images-fixed.yml" '.jobs.images."runs-on" == "ubuntu-24.04"' \
  && expect_problem "images on a fixed non matrix runner is refused" "$scratch/images-fixed.yml" \
    'images: runs-on is "ubuntu-24.04", not the matrix runner'

yq '.jobs.images.steps += [{"run": "node -v"}]' "$ci" >"$scratch/images-node.yml"
held "images gained a node -v run step on a copy" "$scratch/images-node.yml" '[.jobs.images.steps[] | select(.run == "node -v")] | length == 1' \
  && expect_problem "images plus a node -v run step is refused" "$scratch/images-node.yml" \
    "images: exempt from the Node pin but a run step names node, npm, npx, pnpm or corepack"
yq '.jobs.images.steps += [{"run": "echo nodejs"}]' "$ci" >"$scratch/images-nodejs.yml"
held "images gained an echo nodejs run step on a copy" "$scratch/images-nodejs.yml" '[.jobs.images.steps[] | select(.run == "echo nodejs")] | length == 1' \
  && {
    nodejs_out=$(problems "$scratch/images-nodejs.yml")
    if printf '%s\n' "$nodejs_out" | grep -q '^images:'; then
      echo "FAIL  images plus a run step that does not name node stays exempt"
      printf '%s\n' "$nodejs_out" | sed 's/^/      /'
      fails=$((fails + 1))
    else
      echo "ok    images plus a run step that does not name node stays exempt"
    fi
  }

# The retirement note. The phrases have to be in the opening, not only in
# require_private's body later in runner.sh. The Use section of the README
# applies only if the runner is revived.
note_files=(
  "$root/deploy/ci-runner/runner.sh"
  "$root/deploy/ci-runner/Dockerfile"
  "$root/deploy/ci-runner/README.md"
)
retired_gaps() { # <file>
  local f=$1 phrase
  for phrase in "RETIRED" "founder ruling 2026-12-09" "made private" "require_private"; do
    head -n 15 "$f" | grep -qF -- "$phrase" || echo "missing $phrase"
  done
  grep -qF -- "fallback" "$f" && echo "still says fallback"
  case $f in
    *.md)
      grep -qF -- "only if the runner is revived" "$f" || echo "Use section does not say it applies only if the runner is revived"
      ;;
  esac
}
for note in "${note_files[@]}"; do
  note_out=$(retired_gaps "$note")
  if [ -z "$note_out" ]; then
    echo "ok    ${note##*/} states the retired runner and the private requirement"
  else
    echo "FAIL  ${note##*/} states the retired runner and the private requirement"
    printf '%s\n' "$note_out" | sed 's/^/      /'
    fails=$((fails + 1))
  fi
done
sed 's/made private/made open/g' "$root/deploy/ci-runner/README.md" >"$scratch/readme.md"
if grep -qF -- "made private" "$scratch/readme.md"; then
  echo "FAIL  a README that drops made private (the control copy still says it, nothing was tested)"
  fails=$((fails + 1))
else
  note_out=$(retired_gaps "$scratch/readme.md")
  if printf '%s\n' "$note_out" | grep -qF -- "missing made private"; then
    echo "ok    a README that drops the private requirement is refused"
    printf '%s\n' "$note_out" | sed 's/^/      /'
  else
    echo "FAIL  a README that drops the private requirement is refused"
    printf '%s\n' "${note_out:-<no gap>}" | sed 's/^/      /'
    fails=$((fails + 1))
  fi
fi

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
