#!/usr/bin/env bash
# Tests for deploy/deploy-local.sh (LLS-74.1) with a stubbed docker and a
# stubbed smoke script: nothing is pulled and no container starts. Each
# scenario is a function that returns 0 when everything it asserts holds;
# the real script must satisfy it, and a copy with one rule broken must not
# (the negative controls). Run: bash deploy/deploy-local.test.sh
# Single quoted sed programs hold literal $; SC2016 is intended.
# shellcheck disable=SC2016
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$ROOT/deploy/deploy-local.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-deploy-local-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
S1=1111111111111111111111111111111111111111
S2=2222222222222222222222222222222222222222

mkdir -p "$TMP/bin"
# docker stub: logs "<args> LLS_SHA=<sha>" per call, keeps the sha a compose
# up started in $TMP/running, and fails the way STUB_* ask.
cat >"$TMP/bin/docker" <<'STUB'
#!/usr/bin/env bash
echo "$* LLS_SHA=${LLS_SHA:-} LLS_MEDIA_DIR=${LLS_MEDIA_DIR:-}" >>"$STUB_DIR/calls"
args=" $* "
# compose reads the file, which needs LLS_SHA: refuse any compose call without it.
if [[ "$args" == *" compose "* ]] && [ -z "${LLS_SHA:-}" ]; then
  echo "error while interpolating services.server.image: required variable LLS_SHA is missing a value" >&2; exit 1
fi
case $args in
  *" ps "*) [ -f "$STUB_DIR/running" ] && echo "cid-$(cat "$STUB_DIR/running")"; exit 0 ;;
  *" image inspect "*) echo "${*: -1}@sha256:digest-of-${*: -1}"; exit 0 ;;
  *" context inspect "*) [ "${STUB_NO_CONTEXT:-no}" = no ]; exit $? ;;
  *" info "*) [ "${STUB_NO_DAEMON:-no}" = no ]; exit $? ;;
  *" pull "*) [ "${STUB_PULL_FAIL:-no}" = no ] || { echo "${STUB_PULL_ERR:-Error response from daemon: network unreachable}" >&2; exit 1; }; exit 0 ;;
  *" up "*)
    if [ "${LLS_SHA:-}" = "${STUB_UP_FAIL_SHA:-none}" ]; then echo "stub: up failed" >&2; exit 1; fi
    echo "$LLS_SHA" >"$STUB_DIR/running"; exit 0 ;;
  *" logs "*) printf '%s\n' "${STUB_SERVER_LOG:-server started}"; exit 0 ;;
  *" down "*) [ "${STUB_DOWN_FAIL:-no}" = no ] || exit 1; rm -f "$STUB_DIR/running"; exit 0 ;;
esac
echo "docker stub: unexpected call: $*" >&2
exit 99
STUB
# smoke stub: fails when the sha now running is STUB_SMOKE_FAIL_SHA, or on its
# first call when STUB_SMOKE_FAIL_ONCE is yes.
cat >"$TMP/smoke.sh" <<'STUB'
#!/usr/bin/env bash
echo "smoke $*" >>"$STUB_DIR/calls"
if [ "${STUB_SMOKE_FAIL_ONCE:-no}" = yes ] && [ ! -f "$STUB_DIR/smoked" ]; then touch "$STUB_DIR/smoked"; exit 1; fi
[ "$(cat "$STUB_DIR/running" 2>/dev/null)" != "${STUB_SMOKE_FAIL_SHA:-none}" ] || exit 1
# Fails every smoke after the first deploy's (a flaky smoke on the rollback).
if [ "${STUB_SMOKE_FAIL_ALWAYS:-no}" = yes ] && [ -f "$STUB_DIR/smoked-once" ]; then exit 1; fi
touch "$STUB_DIR/smoked-once"; exit 0
STUB
# lsof stub: reports a listener "node" (pid 4242) on STUB_PORT_HOLDER_PORT only.
cat >"$TMP/bin/lsof" <<'STUB'
#!/usr/bin/env bash
case " $* " in *":${STUB_PORT_HOLDER_PORT:-none} "*) printf 'p4242\ncnode\n'; exit 0 ;; esac
exit 1
STUB
chmod +x "$TMP/bin/docker" "$TMP/bin/lsof"
# The smoke stub stays 644, as git stores deploy/smoke.sh: the script must run it
# with bash, never as an executable (the first real deploy, 2026-12-19, failed on
# "Permission denied" while every test ran an executable stub).
chmod 644 "$TMP/smoke.sh"

mkdir -p "$TMP/media"
# fresh: a new state folder and call log; clears every STUB_* knob.
fresh() {
  unset STUB_NO_CONTEXT STUB_NO_DAEMON STUB_PULL_FAIL STUB_UP_FAIL_SHA STUB_SMOKE_FAIL_SHA STUB_SMOKE_FAIL_ONCE STUB_DOWN_FAIL STUB_PORT_HOLDER_PORT STUB_SERVER_LOG STUB_PULL_ERR STUB_SMOKE_FAIL_ALWAYS MEDIA_FOR_TEST
  rm -rf "$TMP/stub" "$TMP/state"; mkdir -p "$TMP/stub"
  export STUB_DIR="$TMP/stub"
}
# deploy <script> <sha>: run it; output in $out, code in $code.
deploy() {
  out=$(PATH="$TMP/bin:$PATH" LLS_MEDIA_DIR="${MEDIA_FOR_TEST-$TMP/media}" LLS_REPO_ROOT="$ROOT" LLS_PILOT_STATE="$TMP/state" LLS_SMOKE="$TMP/smoke.sh" bash "$1" "$2" 2>&1); code=$?
}
state() { awk 'NR == 1 { print $1 }' "$TMP/state/last-good" 2>/dev/null; }
state_line() { cat "$TMP/state/last-good" 2>/dev/null; }
running() { cat "$TMP/stub/running" 2>/dev/null; }
calls() { cat "$TMP/stub/calls" 2>/dev/null; }
# must <label> <test command...>: record a failed assertion in $bad.
must() { local label=$1; shift; "$@" || { bad="$bad; $label"; }; }
has() { [[ "$1" == *"$2"* ]]; }
lacks() { ! [[ "$1" == *"$2"* ]]; }

# Scenarios: 0 when every assertion holds. $why says what did not.
sc_first_deploy() { # <script>
  fresh; bad=""
  deploy "$1" "$S1"
  must 'exit 0' [ "$code" = 0 ]
  must 'state is S1' [ "$(state)" = "$S1" ]
  must 'S1 running' [ "$(running)" = "$S1" ]
  must 'pulled the server image at the sha' has "$(calls)" "pull ghcr.io/raavioli/lelastslice-server:$S1"
  must 'pulled the web image at the sha' has "$(calls)" "pull ghcr.io/raavioli/lelastslice-web:$S1"
  must 'compose under project lls-pilot with compose.prod.yaml' has "$(calls)" "compose -p lls-pilot -f $ROOT/deploy/compose.prod.yaml up -d --wait"
  must 'smoke got the local addresses' has "$(calls)" "smoke http://127.0.0.1:8181 http://127.0.0.1:8180/healthz"
  must 'records both image digests beside the sha' has "$(state_line)" "server=ghcr.io/raavioli/lelastslice-server:$S1@sha256:digest-of-ghcr.io/raavioli/lelastslice-server:$S1 web=ghcr.io/raavioli/lelastslice-web:$S1@sha256:digest-of-ghcr.io/raavioli/lelastslice-web:$S1"
  must 'compose gets the absolute media folder' has "$(calls)" "LLS_MEDIA_DIR=$TMP/media"
  must 'never logs in' lacks "$(calls)" "login"
  must 'every docker call names the colima-pilot context' bash -c '[ -s "$1/calls" ] && ! grep -qv -e "--context colima-pilot" -e "^context inspect" -e "^smoke " "$1/calls"' _ "$TMP/stub"
  [ -z "$bad" ]
}
sc_second_deploy() {
  fresh; bad=""
  deploy "$1" "$S1"; deploy "$1" "$S2"
  must 'exit 0' [ "$code" = 0 ]
  must 'state is S2' [ "$(state)" = "$S2" ]
  must 'S2 running' [ "$(running)" = "$S2" ]
  [ -z "$bad" ]
}
sc_smoke_fails_rolls_back() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_SMOKE_FAIL_SHA=$S2 deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'S1 running again' [ "$(running)" = "$S1" ]
  must 'state still S1' [ "$(state)" = "$S1" ]
  must 'says it rolled back to S1' has "$out" "rolled back to $S1"
  must 'names the smoke failure' has "$out" "smoke test failed"
  [ -z "$bad" ]
}
sc_up_fails_rolls_back() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_UP_FAIL_SHA=$S2 deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'S1 running again' [ "$(running)" = "$S1" ]
  must 'state still S1' [ "$(state)" = "$S1" ]
  must 'says it rolled back to S1' has "$out" "rolled back to $S1"
  [ -z "$bad" ]
}
sc_first_deploy_fails() {
  fresh; bad=""
  STUB_SMOKE_FAIL_SHA=$S1 deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'no state written' [ -z "$(state)" ]
  must 'stack brought down' [ -z "$(running)" ]
  must 'says there is no last good sha' has "$out" "no last good sha"
  [ -z "$bad" ]
}
# A rollback that fails and whose server log shows the migration error: the
# migration is the cause, and the script says so (review L6).
sc_rollback_fails() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_SERVER_LOG="Error: Migration file of version 'm2026_01_01_000001_x' is missing, this migration has been applied but its file is missing" \
    STUB_SMOKE_FAIL_SHA=$S2 STUB_UP_FAIL_SHA=$S1 deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'says the rollback failed' has "$out" "ROLLBACK FAILED"
  must 'says plainly it is a migration and a backup' has "$out" "rollback failed; the database has migrations newer than $S1; restore from backup (LLS-77)"
  [ -z "$bad" ]
}
# A rollback that fails with no migration error in the server log: the script
# names the step that failed and does not blame the database.
sc_rollback_fails_other() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_SERVER_LOG="listening on 0.0.0.0:8080" STUB_SMOKE_FAIL_SHA=$S2 STUB_UP_FAIL_SHA=$S1 deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'says the rollback failed' has "$out" "ROLLBACK FAILED"
  must 'names the failed step, the redeploy of S1' has "$out" "the step that failed was the docker compose up of $S1"
  must 'says the database was not the cause it can see' has "$out" "the server log shows no migration error, so the database is not the cause it can see"
  must 'does not claim newer migrations' lacks "$out" "migrations newer than"
  must 'does not point to a backup' lacks "$out" "restore from backup"
  [ -z "$bad" ]
}
sc_rollback_smoke_fails_other() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_SERVER_LOG="listening on 0.0.0.0:8080" STUB_SMOKE_FAIL_SHA=$S2 STUB_SMOKE_FAIL_ALWAYS=yes deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'says the rollback failed' has "$out" "ROLLBACK FAILED"
  must 'names the failed step, the smoke test of S1' has "$out" "the step that failed was the smoke test of $S1"
  must 'does not claim newer migrations' lacks "$out" "migrations newer than"
  [ -z "$bad" ]
}
sc_pull_fails() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_PULL_FAIL=yes deploy "$1" "$S2"
  must 'exit 1' [ "$code" = 1 ]
  must 'S1 still running' [ "$(running)" = "$S1" ]
  must 'state still S1' [ "$(state)" = "$S1" ]
  must 'compose up not run for S2' lacks "$(calls)" "up -d --wait --wait-timeout 180 LLS_SHA=$S2"
  must 'says nothing was changed' has "$out" "nothing was changed"
  [ -z "$bad" ]
}
# A pull the registry denies has two causes, a package never published and a
# private one (review M1, pass 3 L1): the message names both and points at both
# runbook steps, the cd.yml run and making the packages public.
sc_pull_denied() {
  fresh; bad=""
  STUB_PULL_FAIL=yes STUB_PULL_ERR='Error response from daemon: error from registry: denied' deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'says nothing was changed' has "$out" "nothing was changed"
  must 'names the first cause: not published yet' has "$out" "the package is not published yet"
  must 'names the second cause: published private' has "$out" "or it is published private"
  must 'points at the cd.yml run' has "$out" "run cd.yml first (docs/deploy.md, Deploy a main commit, step 3)"
  must 'points at making the packages public' has "$out" "make both packages public (docs/deploy.md, First publish: make the packages public)"
  must 'does not assert the package is private' lacks "$out" "so the package is private"
  [ -z "$bad" ]
}
# Any other pull failure does not claim the package is private.
sc_pull_other_failure() {
  fresh; bad=""
  STUB_PULL_FAIL=yes STUB_PULL_ERR='Error response from daemon: manifest unknown' deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'says nothing was changed' has "$out" "nothing was changed"
  must 'does not claim the package is private' lacks "$out" "package is private"
  [ -z "$bad" ]
}
# A failed write of the state file (review pass 3 L2): the new sha passed its
# smoke, so it stays running; the script says which write failed, exits 1,
# says last good was NOT recorded and never claims it was. The state folder
# is made unwritable for the mkdir, the temp file and the mv in turn.
sc_state_write_fails() {
  fresh; bad=""
  # (a) the state dir cannot be made: its parent is a file.
  : >"$TMP/notadir"
  # I1: an exported state_tmp naming a real file must survive the failed mkdir.
  : >"$TMP/inherited"
  out=$(state_tmp="$TMP/inherited" PATH="$TMP/bin:$PATH" LLS_MEDIA_DIR="$TMP/media" LLS_REPO_ROOT="$ROOT" LLS_PILOT_STATE="$TMP/notadir/state" LLS_SMOKE="$TMP/smoke.sh" bash "$1" "$S1" 2>&1); code=$?
  must 'mkdir: exit 1' [ "$code" = 1 ]
  must 'mkdir: names the state folder step' has "$out" "could not make the state folder"
  must 'mkdir: says NOT recorded' has "$out" "NOT recorded as the last good sha"
  must 'mkdir: new sha still running' [ "$(running)" = "$S1" ]
  must 'mkdir: no recorded claim' lacks "$out" "and recorded as the last good sha"
  must 'mkdir: an inherited state_tmp file is not removed' [ -f "$TMP/inherited" ]
  must 'mkdir: says the remedy' has "$out" "fix the cause, then run deploy-local.sh $S1 again, which smokes and records it"
  # (b) the folder exists but is not writable: the temp file cannot be made.
  fresh; deploy "$1" "$S1"; chmod 555 "$TMP/state"
  deploy "$1" "$S2"
  chmod 755 "$TMP/state"
  must 'temp file: exit 1' [ "$code" = 1 ]
  must 'temp file: names the step' has "$out" "could not make the temporary state file"
  must 'temp file: says NOT recorded' has "$out" "NOT recorded as the last good sha"
  must 'temp file: new sha still running' [ "$(running)" = "$S2" ]
  must 'temp file: last good still S1' [ "$(state)" = "$S1" ]
  must 'temp file: names S1 as the last good sha' has "$out" "($S1 is still the last good sha)"
  must 'temp file: no recorded claim' lacks "$out" "and recorded as the last good sha"
  [ -z "$bad" ]
}
# The write into the temp file and the rename each fail: a stub mktemp on PATH
# hands back /dev/full and a stub mv fails, so the two steps the folder
# permissions cannot reach are covered. On Linux /dev/full fails every write,
# as a full disk does; macOS has no /dev/full, so on the Mac the redirect
# itself fails and only Linux CI (non root) reaches a real write error.
# S1 is recorded first, so each case also proves the earlier last good sha is
# untouched, named in the message, and no temporary file is left behind.
# Mutants in the controls below cover: state_fail emptying last-good, the
# temp removal dropped, the S1 clause dropped. One rule has no mutant: the
# regular file guard on the temp removal (`[ -f ... ] &&`) cannot fail in a
# non root run, because rm of /dev/full is refused or a no-op either way.
sc_state_write_steps_fail() {
  local step
  bad=""
  mkdir -p "$TMP/failbin"
  printf '#!/usr/bin/env bash\necho /dev/full\n' >"$TMP/failbin/mktemp"
  printf '#!/usr/bin/env bash\nexit 1\n' >"$TMP/failbin/mv"
  chmod +x "$TMP/failbin/mktemp" "$TMP/failbin/mv"
  for step in write rename; do
    fresh
    deploy "$1" "$S1"
    mkdir -p "$TMP/failbin-$step"
    if [ "$step" = write ]; then ln -sf "$TMP/failbin/mktemp" "$TMP/failbin-$step/mktemp"; else ln -sf "$TMP/failbin/mv" "$TMP/failbin-$step/mv"; fi
    out=$(PATH="$TMP/failbin-$step:$TMP/bin:$PATH" LLS_MEDIA_DIR="$TMP/media" LLS_REPO_ROOT="$ROOT" LLS_PILOT_STATE="$TMP/state" LLS_SMOKE="$TMP/smoke.sh" bash "$1" "$S2" 2>&1); code=$?
    must "$step: exit 1" [ "$code" = 1 ]
    must "$step: new sha still running" [ "$(running)" = "$S2" ]
    must "$step: last good still S1" [ "$(state)" = "$S1" ]
    must "$step: names S1 as the last good sha" has "$out" "($S1 is still the last good sha)"
    must "$step: only last-good in the state folder" [ "$(ls -A "$TMP/state")" = last-good ]
    must "$step: says the remedy" has "$out" "fix the cause, then run deploy-local.sh $S2 again, which smokes and records it"
    must "$step: says NOT recorded" has "$out" "NOT recorded as the last good sha"
    must "$step: no recorded claim" lacks "$out" "and recorded as the last good sha"
    if [ "$step" = write ]; then must 'write: names the step' has "$out" "could not write the state file"
    else must 'rename: names the step' has "$out" "could not move the state file into place"; fi
  done
  [ -z "$bad" ]
}
# L1: after a failed state write the new sha runs but is not recorded; running
# the same sha again smokes it and records it.
sc_state_rerun_records() {
  fresh; bad=""
  deploy "$1" "$S1"
  mkdir -p "$TMP/failbin-rerun"; printf '#!/usr/bin/env bash\nexit 1\n' >"$TMP/failbin-rerun/mv"; chmod +x "$TMP/failbin-rerun/mv"
  out=$(PATH="$TMP/failbin-rerun:$TMP/bin:$PATH" LLS_MEDIA_DIR="$TMP/media" LLS_REPO_ROOT="$ROOT" LLS_PILOT_STATE="$TMP/state" LLS_SMOKE="$TMP/smoke.sh" bash "$1" "$S2" 2>&1); code=$?
  must 'first run: exit 1' [ "$code" = 1 ]
  must 'first run: last good still S1' [ "$(state)" = "$S1" ]
  deploy "$1" "$S2"
  must 'rerun: exit 0' [ "$code" = 0 ]
  must 'rerun: records S2' [ "$(state)" = "$S2" ]
  must 'rerun: S2 running' [ "$(running)" = "$S2" ]
  must 'rerun: says recorded' has "$out" "recorded as the last good sha"
  [ -z "$bad" ]
}
sc_no_context() {
  fresh; bad=""
  STUB_NO_CONTEXT=yes deploy "$1" "$S1"
  must 'exit 2' [ "$code" = 2 ]
  must 'prints the exact create command' has "$out" "colima start --profile pilot --activate=false"
  must 'pulled nothing' lacks "$(calls)" "pull"
  [ -z "$bad" ]
}
sc_no_daemon() {
  fresh; bad=""
  STUB_NO_DAEMON=yes deploy "$1" "$S1"
  must 'exit 2' [ "$code" = 2 ]
  must 'prints the start command' has "$out" "colima start --profile pilot --activate=false"
  must 'pulled nothing' lacks "$(calls)" "pull"
  [ -z "$bad" ]
}
sc_bad_sha() {
  fresh; bad=""
  deploy "$1" "main"
  must 'exit 2' [ "$code" = 2 ]
  must 'says why' has "$out" "40 hex"
  must 'ran nothing' [ -z "$(calls)" ]
  [ -z "$bad" ]
}
sc_redeploy_same_sha_fails() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_SMOKE_FAIL_ONCE=yes deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'state still S1' [ "$(state)" = "$S1" ]
  must 'S1 running afterwards' [ "$(running)" = "$S1" ]
  must 'says it rolled back to S1' has "$out" "rolled back to $S1"
  must 'S1 was brought up three times: deploy, redeploy, rollback' [ "$(grep -c "up -d --wait --wait-timeout 180 LLS_SHA=$S1" "$TMP/stub/calls")" = 3 ]
  [ -z "$bad" ]
}
sc_down_needs_sha() {
  fresh; bad=""
  STUB_SMOKE_FAIL_SHA=$S1 deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'nothing is running: the down really ran' [ -z "$(running)" ]
  must 'down was given the failing sha' has "$(calls)" "down LLS_SHA=$S1"
  must 'does not claim a failed down' lacks "$out" "did NOT come down"
  [ -z "$bad" ]
}
sc_down_fails() {
  fresh; bad=""
  STUB_SMOKE_FAIL_SHA=$S1 STUB_DOWN_FAIL=yes deploy "$1" "$S1"
  must 'exit 1' [ "$code" = 1 ]
  must 'says the stack did not come down' has "$out" "the stack did NOT come down"
  [ -z "$bad" ]
}
sc_port_taken() {
  fresh; bad=""
  STUB_PORT_HOLDER_PORT=8181 deploy "$1" "$S1"
  must 'exit 2' [ "$code" = 2 ]
  must 'names the port and its holder' has "$out" "port 8181 is taken by node (pid 4242)"
  must 'pulled nothing' lacks "$(calls)" "pull"
  must 'started nothing' lacks "$(calls)" " up "
  [ -z "$bad" ]
}
sc_port_held_by_own_stack() {
  fresh; bad=""
  deploy "$1" "$S1"
  STUB_PORT_HOLDER_PORT=8181 deploy "$1" "$S2"
  must 'a redeploy over the pilot own ports passes' [ "$code" = 0 ]
  must 'state is S2' [ "$(state)" = "$S2" ]
  [ -z "$bad" ]
}

sc_media_missing() {
  fresh; bad=""
  MEDIA_FOR_TEST=$TMP/no-such-media deploy "$1" "$S1"
  must 'exit 2' [ "$code" = 2 ]
  must 'names the media folder' has "$out" "media folder $TMP/no-such-media does not exist"
  must 'ran nothing' [ -z "$(calls)" ]
  [ -z "$bad" ]
}
sc_media_relative() {
  fresh; bad=""
  MEDIA_FOR_TEST=media deploy "$1" "$S1"
  must 'exit 2' [ "$code" = 2 ]
  must 'says absolute' has "$out" "must be an absolute path"
  [ -z "$bad" ]
}

scenarios=(sc_first_deploy sc_second_deploy sc_smoke_fails_rolls_back sc_up_fails_rolls_back sc_first_deploy_fails sc_rollback_fails sc_rollback_fails_other sc_rollback_smoke_fails_other sc_pull_fails sc_pull_denied sc_pull_other_failure sc_state_write_fails sc_state_write_steps_fail sc_state_rerun_records sc_no_context sc_no_daemon sc_bad_sha sc_redeploy_same_sha_fails sc_down_needs_sha sc_down_fails sc_port_taken sc_port_held_by_own_stack sc_media_missing sc_media_relative)
labels=('a first deploy pulls both images, runs the prod compose, smokes, records the sha, never logs in'
  'a second good deploy moves the last good sha'
  'a failed smoke goes back to the last good sha and says so'
  'a failed compose up goes back to the last good sha and says so'
  'a first deploy that fails has no last good sha, brings the stack down and records nothing'
  'a rollback that fails, with the migration error in the server log, names the migration and the backup'
  'a rollback whose redeploy fails with no migration error in the log names that step and does not blame the database'
  'a rollback whose smoke fails with no migration error in the log names that step and does not blame the database'
  'a failed pull changes nothing and says so'
  'a pull the registry denies names both causes, not published or private, and both runbook steps'
  'a pull that fails another way does not claim the package is private'
  'a state folder or temp file that cannot be made keeps the new sha running, exits 1 and says last good was NOT recorded'
  'a state write or rename that fails keeps the new sha running, exits 1 and says last good was NOT recorded'
  'after a failed state write, running the same sha again smokes and records it'
  'a missing colima-pilot context refuses with the create command'
  'a stopped colima-pilot daemon refuses with the start command'
  'a sha that is not 40 hex is refused before any docker call'
  'a redeploy of the last good sha that fails puts that sha back, running'
  'a first deploy that fails takes the stack down with LLS_SHA set, so compose really runs'
  'a down that fails is said, not swallowed'
  'a pilot port taken by another process refuses with the holder named, before any pull'
  'a pilot port held by the pilot own stack does not block a redeploy'
  'a media folder that does not exist is refused before any docker call'
  'a relative media folder is refused')
for i in "${!scenarios[@]}"; do
  if "${scenarios[$i]}" "$SCRIPT"; then ok "${labels[$i]}"; else fail "${labels[$i]}: $bad; output: $out"; fi
done

# The media folder defaults to an absolute path in the main checkout, so a run
# from a lane worktree finds the same files.
out=$(env -u LLS_MEDIA_DIR bash "$SCRIPT" --print-media 2>&1)
want="$(dirname "$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)")/media"
if [ "$out" = "$want" ] && [[ "$out" == /* ]]; then ok 'the media folder defaults to media in the main checkout, as an absolute path'; else fail "media default: $out (want $want)"; fi

# The state file lives under the git common dir by default.
out=$(bash "$SCRIPT" --print-state 2>&1)
want="$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)/lls-pilot/last-good"
if [ "$out" = "$want" ]; then ok 'the state file is under the repository git common dir'; else fail "state path: $out (want $want)"; fi

# The header documents every flag the script takes (review L8).
header_has() { sed -n '1,/^set -u/p' "$1" | grep -q -e "$2"; }
for flag in --print-state --print-media; do
  if header_has "$SCRIPT" "bash deploy/deploy-local.sh $flag"; then ok "the header documents $flag"; else fail "the header does not document $flag"; fi
  sed "/bash deploy\/deploy-local.sh $flag/d" "$SCRIPT" >"$TMP/no-header.sh"
  if header_has "$TMP/no-header.sh" "bash deploy/deploy-local.sh $flag"; then fail "control: a header without $flag still passes"; else ok "control: a header without $flag fails the check"; fi
done

# Negative controls: break one rule on a copy; the scenario that guards it
# must now fail (it passes on the real script above).
mutant() { # <name> <sed expression> <scenario>
  local m="$TMP/mutant.sh"
  sed -E "$2" "$SCRIPT" >"$m"
  if cmp -s "$SCRIPT" "$m"; then fail "control edit ($1) did not change the copy"; return; fi
  if "$3" "$m"; then fail "control $1: the scenario $3 still passes on the broken copy"; else ok "control: breaking the $1 rule fails $3"; fi
}
mutant 'rollback' 's/^    rollback_to "\$prev"$/    true/' sc_smoke_fails_rolls_back
mutant 'smoke result' 's/if ! bash "\$smoke"/if ! true "$smoke"/' sc_smoke_fails_rolls_back
mutant 'record the last good sha' 's/^mv "\$state_tmp" "\$state_file" \|\| .*$/true/' sc_first_deploy
mutant 'colima-pilot context' 's/--context colima-pilot/--context default/' sc_first_deploy
mutant 'missing context refusal' 's/docker context inspect/true/' sc_no_context
mutant 'denied pull names the cause' 's/denied\|unauthorized/nothing-matches/' sc_pull_denied
mutant 'state mkdir checked' 's/^mkdir -p "\$state_dir" \|\| state_fail .*$/mkdir -p "$state_dir"/' sc_state_write_fails
mutant 'state temp file checked' 's/^state_tmp=\$\(mktemp [^)]*\) \|\| state_fail .*$/state_tmp=$(mktemp "$state_dir\/last-good.XXXXXX")/' sc_state_write_fails
mutant 'state write checked' 's/^printf (.*) \|\| state_fail .*$/printf \1/' sc_state_write_steps_fail
mutant 'state rename checked' 's/^mv "\$state_tmp" "\$state_file" \|\| state_fail .*$/mv "$state_tmp" "$state_file"/' sc_state_write_steps_fail
mutant 'failed state write empties last-good' 's/^(  \[ -f "\$\{state_tmp:-\}" \] && rm -f "\$state_tmp")$/\1; : >"$state_file"/' sc_state_write_steps_fail
mutant 'failed state write removes the temp file' 's/ && rm -f "\$state_tmp"$/ \&\& true/' sc_state_write_steps_fail
mutant 'state failure names the last good sha' 's/\$\{prev:\+ \(\$prev is still the last good sha\)\}//' sc_state_write_steps_fail
mutant 'state failure names the remedy' 's/; fix the cause, then run deploy-local.sh \$sha again, which smokes and records it//' sc_state_write_steps_fail
mutant 'inherited state_tmp cleared' 's/^state_tmp=""$/:/' sc_state_write_fails
mutant 'a redeploy of the running sha is recorded' 's/^for img in /if [ -n "$("${docker[@]}" ps -q --filter label=com.docker.compose.project=lls-pilot 2>\/dev\/null)" ]; then exit 0; fi\n&/' sc_state_rerun_records
mutant 'pull failure aborts' 's/^  if ! pull_err=/  if false \&\& pull_err=/' sc_pull_fails
mutant 'bring the stack down with no last good sha' 's/^    if ! LLS_SHA=\$sha .* down >\/dev\/null; then$/    if false; then/' sc_first_deploy_fails
mutant 'last good sha stays the rollback target' 's/^prev=\$\(awk.*$/&; [ "$prev" = "$sha" ] \&\& prev=""/' sc_redeploy_same_sha_fails
mutant 'down is given LLS_SHA' 's/if ! LLS_SHA=\$sha /if ! /' sc_down_needs_sha
mutant 'down failure is reported' 's/if ! LLS_SHA=\$sha ("[^;]*) >\/dev\/null; then/if false; then/' sc_down_fails
mutant 'rollback failure names the migration limit' 's/restore from backup/restore from a backup/' sc_rollback_fails
mutant 'migration blamed only when the log shows it' "s/\| grep -q 'this migration has been applied but its file is missing'; then/| true; then/" sc_rollback_fails_other
mutant 'migration named when the log shows it' "s/grep -q 'this migration has been applied but its file is missing'/grep -q 'no such text'/" sc_rollback_fails
mutant 'failed rollback step named' 's/step="the smoke test of \$1"/step=""/' sc_rollback_smoke_fails_other
mutant 'port holder check' 's/if holder=\$\(port_holder "\$p"\); then/if false; then/' sc_port_taken
mutant 'digests recorded' 's/web=%s/web=/' sc_first_deploy
mutant 'media folder must exist' 's/\[ -d "\$media" \]/true/' sc_media_missing
mutant 'sha shape' 's/\^\[0-9a-f\]\{40\}\$/^.*$/' sc_bad_sha

if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$SCRIPT" 2>&1); then ok 'shellcheck passes on deploy-local.sh'; else fail "shellcheck fails on deploy-local.sh: $sc_out"; fi
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
