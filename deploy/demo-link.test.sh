#!/usr/bin/env bash
# Tests for deploy/demo-link.sh (LLS-166, decision-48) with a stubbed
# tailscale, gh, curl and smoke script: the real Funnel is never touched, no
# network is used. Each scenario is a function that returns 0 when everything
# it asserts holds; the real script must satisfy it, and a copy with one rule
# broken must not (the negative controls). Run: bash deploy/demo-link.test.sh
# ONLY=sc_name runs one scenario (no controls). Single quoted sed programs
# hold literal $; SC2016 is intended.
# shellcheck disable=SC2016
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$ROOT/deploy/demo-link.sh"
TESTFILE="${BASH_SOURCE[0]}"
fails=0
out=""
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-demo-link-test.XXXXXX")
[ -n "$TMP" ] && [ -d "$TMP" ] || { echo "demo-link.test: mktemp gave no folder; nothing was run"; exit 1; }
# REAL: the copy of the script every scenario runs, so no reap pattern depends
# on a path outside $TMP and a real supervisor of this checkout is never matched.
mkdir -p "$TMP/real"
REAL="$TMP/real/demo-link.sh"
cp "$SCRIPT" "$REAL" 2>/dev/null || : >"$REAL"
# procs <pattern>: pids of processes whose command line holds the pattern. The
# pattern travels in the environment, so this awk never matches itself.
procs() { [ -n "$1" ] || return 0; ps -axo pid=,command= | PAT=$1 awk 'index($0, ENVIRON["PAT"]) { print $1 }'; }
# reap: stop everything this test started: supervisors of the script copy and of
# its broken copies, the stub Tailscale commands, and stand in supervisors. Every
# pattern holds $TMP, which is checked non empty above.
reap() {
  local p pat
  [ -n "$TMP" ] || return 0
  for pat in "$REAL supervise" "$TMP/mut/demo-link.sh supervise" "$TMP/standin/demo-link.sh supervise" "$TMP/bin/tailscale funnel 8181" "$TMP/decoy"; do
    for p in $(procs "$pat"); do kill -9 "$p" 2>/dev/null; done
  done
  return 0
}
cleanup() { reap; chmod -R u+rwx "$TMP" 2>/dev/null; rm -rf "$TMP"; }
trap cleanup EXIT

mkdir -p "$TMP/bin"
# tailscale stub: logs its arguments, always warns on standard error (the real
# one does), and acts the way the STUB_* knobs ask. A Funnel is the file
# $STUB_DIR/funnel-on, made by "funnel 8181" while it runs. Any --bg exits 99.
cat >"$TMP/bin/tailscale" <<'STUB'
#!/usr/bin/env bash
echo "tailscale $*" >>"$STUB_DIR/calls"
echo "Warning: client version 1.106.4 is older than the latest" >&2
fixture='{"Foreground":{"s1":{"TCP":{"443":{"HTTPS":true}},"Web":{"pilot-mac.example.ts.net:443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:8181"}}}},"AllowFunnel":{"pilot-mac.example.ts.net:443":true}}}}'
case "$*" in
  "funnel 8181")
    if [ "${STUB_FUNNEL_FAIL:-no}" = yes ]; then echo "stub: the funnel is refused" >&2; exit 1; fi
    if [ "${STUB_TERM_IGNORED:-no}" = yes ]; then trap '' TERM
    elif [ "${STUB_TERM_STICKS:-no}" = yes ]; then trap 'exit 0' TERM
    else trap 'rm -f "$STUB_DIR/funnel-on"; exit 0' TERM; fi
    echo $$ >"$STUB_DIR/funnel.pid"
    if [ "${STUB_FUNNEL_HANG:-no}" = yes ]; then
      echo "To enable Funnel, visit: https://x.example"
      echo $$ >"$STUB_DIR/hang.pid"
    else
      touch "$STUB_DIR/funnel-on"; echo "Available on the internet:"
    fi
    n=0
    while :; do
      sleep 1 & wait $!
      n=$((n + 1))
      if [ -n "${STUB_FUNNEL_DIES:-}" ] && [ "$n" -ge "$STUB_FUNNEL_DIES" ]; then rm -f "$STUB_DIR/funnel-on"; exit 0; fi
    done ;;
  "funnel reset")
    c=$(cat "$STUB_DIR/reset-count" 2>/dev/null || echo 0); c=$((c + 1)); echo "$c" >"$STUB_DIR/reset-count"
    [ "${STUB_RESET_STICKS:-no}" = yes ] && exit 0
    [ -n "${STUB_RESET_STICKS_TIMES:-}" ] && [ "$c" -le "$STUB_RESET_STICKS_TIMES" ] && exit 0
    rm -f "$STUB_DIR/funnel-on"; exit 0 ;;
  "funnel status --json")
    case "${STUB_STATUS:-}" in array) echo '[]'; exit 0 ;; empty) exit 0 ;; esac
    if [ -f "$STUB_DIR/funnel-on" ]; then echo "$fixture"; else echo '{}'; fi
    exit 0 ;;
  "status --json")
    if [ "${STUB_NO_NAME:-no}" = yes ]; then echo '{"Self":{}}'; else echo '{"Self":{"DNSName":"pilot-mac.example.ts.net."}}'; fi
    exit 0 ;;
esac
echo "tailscale stub: unexpected call: $*" >&2
exit 99
STUB
cat >"$TMP/bin/gh" <<'STUB'
#!/usr/bin/env bash
echo "gh $*" >>"$STUB_DIR/calls"
if [ "$*" = "variable get FEEDBACK_ADDRESS" ]; then
  if [ "${STUB_GH_UNSET:-no}" = yes ]; then echo "variable FEEDBACK_ADDRESS was not found" >&2; exit 1; fi
  [ "${STUB_GH_NOISE:-no}" = yes ] && echo "gh-noise" >&2
  printf '%s\n' "$STUB_ADDRESS"; exit 0
fi
echo "gh stub: unexpected call: $*" >&2
exit 99
STUB
cat >"$TMP/bin/curl" <<'STUB'
#!/usr/bin/env bash
echo "curl $*" >>"$STUB_DIR/calls"
url=${*: -1}
p=${url#http://127.0.0.1:8181}
[ "$p" = / ] && p=/index.html
[ -f "$STUB_DIR/site$p" ] || exit 22
cat "$STUB_DIR/site$p"
STUB
cat >"$TMP/smoke.sh" <<'STUB'
#!/usr/bin/env bash
echo "smoke $*" >>"$STUB_DIR/calls"
if [ "${STUB_SMOKE_FAIL:-no}" = yes ]; then echo "smoke: FAIL catalogue"; exit 1; fi
exit 0
STUB
# mv stub: the supervisor moves its state file into place with mv. A delay or a
# failure there is how the tests reach the window before the state file exists.
cat >"$TMP/bin/mv" <<'STUB'
#!/usr/bin/env bash
[ "${STUB_MV_FAIL:-no}" = yes ] && exit 1
[ -z "${STUB_MV_DELAY:-}" ] || sleep "$STUB_MV_DELAY"
exec /bin/mv "$@"
STUB
chmod +x "$TMP/bin/tailscale" "$TMP/bin/gh" "$TMP/bin/curl" "$TMP/bin/mv"
# The smoke stub stays 644, as git stores deploy/smoke.sh: the script must run
# it with bash, never as an executable (the deploy-local lesson, 2026-12-19).
chmod 644 "$TMP/smoke.sh"

# fresh: a healthy site, a new state folder and call log, no STUB_* knob.
fresh() {
  local v
  reap
  for v in $(compgen -v STUB_); do unset "$v"; done
  unset LLS_DEMO_LIMIT_SECONDS STATE_FOR_TEST ROOT_FOR_TEST PATH_FOR_TEST DL_BOUND DL_SIGNAL DL_SIGNAL_FILE LLS_DEMO_TEST_TERM_AT_START
  rm -f "$TMP/bin/nohup" "$TMP/plainfile"
  chmod -R u+rwx "$TMP/state" 2>/dev/null
  rm -rf "$TMP/stub" "$TMP/state"; mkdir -p "$TMP/stub/site/assets"
  export STUB_DIR="$TMP/stub"
  printf '<script src="/assets/index-a.js"></script>\n' >"$TMP/stub/site/index.html"
  printf 'var a="mailto:card@example.org";\n' >"$TMP/stub/site/assets/index-a.js"
  export STUB_ADDRESS=card@example.org
}
# path_without <tool>: a PATH whose commands are the system ones, jq and the
# stubs, with the named tool left out (a folder of links, made once per tool).
path_without() {
  local t=$1 d="$TMP/path-without-$1" f
  if ! [ -d "$d" ]; then
    mkdir -p "$d"
    for f in /usr/bin/* /bin/* "$(command -v jq)" "$TMP/bin/tailscale" "$TMP/bin/gh" "$TMP/bin/curl"; do
      [ "$(basename "$f")" = "$t" ] || ln -sf "$f" "$d/$(basename "$f")" 2>/dev/null
    done
  fi
  echo "$d"
}
# dl <script> <args...>: run it (with DL_SIGNAL set, send that signal once the
# hang stub has written hang.pid), bounded (DL_BOUND seconds, default 40, then
# killed with code 137); output in $out, code in $code. An unbound variable in
# the script marks $TMP/unbound, which fails any negative control that reached
# it: a control must break its own rule, not crash.
dl() {
  local s=$1 p i sent=0 max=$((${DL_BOUND:-40} * 10)) pre=(bash)
  shift
  local st="${STATE_FOR_TEST-$TMP/state}" stateenv=()
  if [ "$st" = unset ]; then stateenv=(-u LLS_PILOT_STATE); else stateenv=("LLS_PILOT_STATE=$st"); fi
  if [ -n "${DL_SIGNAL:-}" ]; then
    pre=(python3 -I -c 'import os,signal,sys; signal.signal(signal.SIGINT, signal.SIG_DFL); os.execvp(sys.argv[1], sys.argv[1:])' bash)
  fi
  ( exec env "${stateenv[@]}" PATH="${PATH_FOR_TEST:-$TMP/bin:$PATH}" LLS_REPO_ROOT="${ROOT_FOR_TEST-$ROOT}" LLS_SMOKE="$TMP/smoke.sh" LLS_DEMO_TICK=1 LLS_DEMO_OPEN_WAIT=2 LLS_DEMO_CLOSE_WAIT=3 "${pre[@]}" "$s" "$@" >"$TMP/dl.out" 2>&1 </dev/null ) &
  p=$!
  i=0
  while kill -0 "$p" 2>/dev/null && [ "$i" -lt "$max" ]; do
    if [ -n "${DL_SIGNAL:-}" ] && [ "$sent" = 0 ] && [ -s "${DL_SIGNAL_FILE:-$TMP/stub/hang.pid}" ]; then kill -s "$DL_SIGNAL" "$p" 2>/dev/null; sent=1; fi
    sleep 0.1; i=$((i + 1))
  done
  if kill -0 "$p" 2>/dev/null; then kill -9 "$p" 2>/dev/null; fi
  wait "$p" 2>/dev/null
  code=$?
  out=$(cat "$TMP/dl.out")
  case $out in *"unbound variable"*) touch "$TMP/unbound" ;; esac
  return 0
}
calls() { cat "$TMP/stub/calls" 2>/dev/null; }
funnel_on() { [ -f "$TMP/stub/funnel-on" ]; }
state_file() { [ -f "$TMP/state/demo-link.state" ]; }
state_field() { awk -v n="$1" '{ print $n }' "$TMP/state/demo-link.state" 2>/dev/null; }
alive() { [ -n "${1:-}" ] && kill -0 "$1" 2>/dev/null; }
# gone <pid>: true once the process is gone, polling up to 3 seconds.
gone() {
  local i
  for i in 1 2 3 4 5 6; do alive "$1" || return 0; sleep 0.5; done
  return 1
}
no_supervisor() { [ -z "$(procs "$1 supervise")" ]; }
# stub_gone: the stub Tailscale command named in funnel.pid is no more.
stub_gone() { [ -s "$TMP/stub/funnel.pid" ] && gone "$(cat "$TMP/stub/funnel.pid")"; }
stub_not_running() { [ -z "$(procs "$TMP/bin/tailscale funnel 8181")" ]; }
# wait_for <seconds> <command...>: poll until the command holds.
wait_for() {
  local i max=$(($1 * 5))
  shift
  for ((i = 0; i < max; i++)); do "$@" && return 0; sleep 0.2; done
  return 1
}
must() { local label=$1; shift; "$@" || { bad="$bad; $label"; }; }
has() { [[ "$1" == *"$2"* ]]; }
lacks() { ! [[ "$1" == *"$2"* ]]; }
# decoy: a live process that is not a supervisor and not a Tailscale command.
decoy() {
  printf '#!/usr/bin/env bash\nwhile :; do sleep 1; done\n' >"$TMP/decoy.sh"
  bash "$TMP/decoy.sh" </dev/null >/dev/null 2>&1 &
  decoy_pid=$!
  sleep 0.3
}
log_has() { grep -q "$1" "$TMP/state/demo-link.log" 2>/dev/null; }
absent() { ! [ -e "$1" ]; }
scenarios=()
labels=()
reg() { scenarios+=("$1"); labels+=("$2"); }

# Scenarios: 0 when every assertion holds. $bad says what did not.
sc_usage() {
  fresh; bad=""
  dl "$1"
  must 'no argument: exit 2' [ "$code" = 2 ]
  must 'no argument: usage' has "$out" "usage: demo-link.sh on|off|status"
  must 'the internal command is not advertised' lacks "$out" "supervise"
  dl "$1" bogus
  must 'wrong word: exit 2' [ "$code" = 2 ]
  must 'wrong word: usage' has "$out" "usage: demo-link.sh on|off|status"
  dl "$1" supervise
  must 'supervise alone: exit 2' [ "$code" = 2 ]
  must 'supervise alone: usage' has "$out" "usage: demo-link.sh on|off|status"
  dl "$1" supervise 08
  must 'supervise 08: exit 2' [ "$code" = 2 ]
  must 'supervise 08: usage' has "$out" "usage: demo-link.sh on|off|status"
  dl "$1" supervise soon
  must 'supervise soon: exit 2' [ "$code" = 2 ]
  must 'supervise soon: usage' has "$out" "usage: demo-link.sh on|off|status"
  dl "$1" supervise 1 extra
  must 'supervise with an extra word: exit 2' [ "$code" = 2 ]
  must 'supervise with an extra word: usage' has "$out" "usage: demo-link.sh on|off|status"
  must 'nothing was called' [ -z "$(calls)" ]
  [ -z "$bad" ]
}
reg sc_usage 'no argument, a wrong word, or an internal command without a deadline prints the usage and exits 2'

sc_no_state_folder() {
  fresh; bad=""
  ROOT_FOR_TEST="$TMP/nogit" STATE_FOR_TEST=unset
  mkdir -p "$TMP/nogit"
  dl "$1" status
  must 'exit 2' [ "$code" = 2 ]
  must 'names the state folder' has "$out" "no state folder"
  must 'names LLS_PILOT_STATE' has "$out" "LLS_PILOT_STATE"
  must 'never fell back to a folder at the root' absent /lls-pilot
  must 'nothing was called' [ -z "$(calls)" ]
  unset ROOT_FOR_TEST STATE_FOR_TEST
  [ -z "$bad" ]
}
reg sc_no_state_folder 'with no LLS_PILOT_STATE and no git checkout the script exits 2 and names the state folder'

sc_on_needs_gh() {
  fresh; bad=""
  PATH_FOR_TEST=$(path_without gh)
  dl "$1" on
  must 'exit 2' [ "$code" = 2 ]
  must 'names gh' has "$out" "REFUSED, gh is not installed"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  unset PATH_FOR_TEST
  [ -z "$bad" ]
}
reg sc_on_needs_gh 'on without gh exits 2 and names it'

sc_on_needs_curl() {
  fresh; bad=""
  PATH_FOR_TEST=$(path_without curl)
  dl "$1" on
  must 'exit 2' [ "$code" = 2 ]
  must 'names curl' has "$out" "REFUSED, curl is not installed"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  unset PATH_FOR_TEST
  [ -z "$bad" ]
}
reg sc_on_needs_curl 'on without curl exits 2 and names it'

sc_on_variable_unset() {
  fresh; bad=""
  export STUB_GH_UNSET=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the variable' has "$out" "REFUSED, the feedback address is not set"
  must "shows gh's text" has "$out" "variable FEEDBACK_ADDRESS was not found"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  must 'says nothing opened' has "$out" "not opened"
  [ -z "$bad" ]
}
reg sc_on_variable_unset 'on refuses when the feedback variable is unset, showing gh'"'"'s text, and never calls Funnel'

sc_on_variable_blank() {
  fresh; bad=""
  export STUB_ADDRESS='  '
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the variable' has "$out" "REFUSED, the feedback address is not set"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_variable_blank 'on refuses a blank feedback address'

sc_on_variable_newline() {
  fresh; bad=""
  export STUB_ADDRESS=$'card@example.org\nother@example.org'
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the variable' has "$out" "REFUSED, the feedback address is not set"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  fresh
  export STUB_ADDRESS=$'card@example.org\n'
  dl "$1" on
  must 'a trailing blank line: exit 1' [ "$code" = 1 ]
  must 'a trailing blank line: names the variable' has "$out" "REFUSED, the feedback address is not set"
  must 'a trailing blank line: no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_variable_newline 'on refuses a feedback address of two lines, or with a blank line after it'

sc_on_bundle_lacks() {
  fresh; bad=""
  printf 'var a="mailto:other@example.org";\n' >"$TMP/stub/site/assets/index-a.js"
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the bundle refusal' has "$out" "REFUSED, the pilot does not serve the feedback address"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_bundle_lacks 'on refuses when no script the pilot loads holds the feedback address'

sc_on_pilot_down() {
  fresh; bad=""
  rm -f "$TMP/stub/site/index.html"
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the pilot refusal' has "$out" "REFUSED, the pilot does not answer at http://127.0.0.1:8181/"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_pilot_down 'on refuses when the pilot does not answer'

sc_on_smoke_fails() {
  fresh; bad=""
  export STUB_SMOKE_FAIL=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the smoke refusal' has "$out" "REFUSED, the pilot fails its smoke check"
  must "shows the smoke script's line" has "$out" "smoke: FAIL catalogue"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_smoke_fails 'on refuses when the smoke check fails, showing its lines'

sc_on_two_reasons() {
  fresh; bad=""
  printf 'var a="mailto:other@example.org";\n' >"$TMP/stub/site/assets/index-a.js"
  export STUB_SMOKE_FAIL=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the bundle refusal' has "$out" "REFUSED, the pilot does not serve the feedback address"
  must 'names the smoke refusal' has "$out" "REFUSED, the pilot fails its smoke check"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_two_reasons 'on names every failed check when two fail'

sc_on_opens() {
  fresh; bad=""
  dl "$1" on
  must 'exit 0' [ "$code" = 0 ]
  must 'OPEN line' has "$out" "demo link: OPEN at https://pilot-mac.example.ts.net/"
  must 'product page' has "$out" "the product page is https://pilot-mac.example.ts.net/place/pizza"
  must '120 minutes' has "$out" "closes by itself in 120 minutes"
  must 'calls hold the Funnel' has "$(calls)" "tailscale funnel 8181"
  must 'calls lack --bg' lacks "$(calls)" "--bg"
  must 'smoke got both addresses' has "$(calls)" "smoke http://127.0.0.1:8181 http://127.0.0.1:8180/healthz"
  must 'the Funnel is on' funnel_on
  must 'the state file exists' state_file
  local spid
  spid=$(state_field 1)
  must 'the state file names a live supervisor' alive "$spid"
  must 'that is the supervisor' has "$(ps -p "${spid:-0}" -o command= 2>/dev/null)" "demo-link.sh supervise"
  must 'the state file names the stub pid' [ "$(state_field 3)" = "$(cat "$TMP/stub/funnel.pid" 2>/dev/null)" ]
  [ -z "$bad" ]
}
reg sc_on_opens 'on opens a foreground Funnel held by a supervisor, never with --bg, and prints the address and the limit'

sc_on_gh_noise() {
  fresh; bad=""
  export STUB_GH_NOISE=yes
  dl "$1" on
  must 'exit 0' [ "$code" = 0 ]
  must 'OPEN' has "$out" "OPEN at"
  must "gh's standard error is not in the output" lacks "$out" "gh-noise"
  [ -z "$bad" ]
}
reg sc_on_gh_noise 'on reads the address from gh standard output alone'

sc_on_lazy_chunk() {
  fresh; bad=""
  printf 'var d=["assets/page-b.js"];\n' >"$TMP/stub/site/assets/index-a.js"
  printf 'var a="mailto:card@example.org";\n' >"$TMP/stub/site/assets/page-b.js"
  dl "$1" on
  must 'exit 0' [ "$code" = 0 ]
  must 'OPEN' has "$out" "OPEN at"
  [ -z "$bad" ]
}
reg sc_on_lazy_chunk 'on finds the address in a lazy chunk the entry script names'

sc_on_funnel_fails() {
  fresh; bad=""
  export STUB_FUNNEL_FAIL=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'FAILED' has "$out" "FAILED"
  must "Tailscale's own error is shown" has "$out" "stub: the funnel is refused"
  must 'closed again' has "$out" "closed again"
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  must 'no supervisor' no_supervisor "$1"
  must 'no state file' absent "$TMP/state/demo-link.state"
  [ -z "$bad" ]
}
reg sc_on_funnel_fails 'on closes again and says FAILED when the Funnel command fails'

sc_on_no_name() {
  fresh; bad=""
  export STUB_NO_NAME=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'names the failure' has "$out" "FAILED, Tailscale gave no ts.net name for this machine"
  must 'closed again' has "$out" "closed again"
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  must 'stub gone' stub_gone
  must 'no supervisor' no_supervisor "$1"
  must 'no state file' absent "$TMP/state/demo-link.state"
  [ -z "$bad" ]
}
reg sc_on_no_name 'on closes again when Tailscale gives no ts.net name'

sc_on_funnel_hangs() {
  fresh; bad=""
  export STUB_FUNNEL_HANG=yes
  DL_BOUND=15
  local t0=$SECONDS
  dl "$1" on
  local el=$((SECONDS - t0))
  must 'the stub started (hang.pid is non empty)' [ -s "$TMP/stub/hang.pid" ]
  must 'exit 1' [ "$code" = 1 ]
  must 'under 8 seconds' [ "$el" -lt 8 ]
  must 'did not open within' has "$out" "did not open within"
  must "the stub's link is shown" has "$out" "https://x.example"
  must 'closed again' has "$out" "closed again"
  must 'the hang stub is gone' gone "$(cat "$TMP/stub/hang.pid" 2>/dev/null)"
  must 'no supervisor' no_supervisor "$1"
  must 'no state file' absent "$TMP/state/demo-link.state"
  [ -z "$bad" ]
}
reg sc_on_funnel_hangs 'on gives up after the open wait, closes again and shows what Tailscale said'

sc_on_interrupted() {
  local sig
  bad=""
  for sig in INT TERM HUP; do
    fresh
    export STUB_FUNNEL_HANG=yes
    DL_SIGNAL=$sig DL_BOUND=15
    dl "$1" on
    must "$sig: the stub started" [ -s "$TMP/stub/hang.pid" ]
    must "$sig: exit 1" [ "$code" = 1 ]
    must "$sig: interrupted" has "$out" "interrupted"
    must "$sig: the hang stub is gone" gone "$(cat "$TMP/stub/hang.pid" 2>/dev/null)"
    must "$sig: no supervisor" no_supervisor "$1"
    must "$sig: no Funnel" absent "$TMP/stub/funnel-on"
    must "$sig: no state file" absent "$TMP/state/demo-link.state"
  done
  [ -z "$bad" ]
}
reg sc_on_interrupted 'Ctrl-C, TERM or HUP during the open wait close the link again and leave nothing running'

sc_on_supervisor_exits() {
  fresh; bad=""
  printf '#!/usr/bin/env bash\nexit 0\n' >"$TMP/bin/nohup"; chmod +x "$TMP/bin/nohup"
  mkdir -p "$TMP/state"; echo "STALE-TAILSCALE-TEXT" >"$TMP/state/demo-link.funnel-out"
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'says the holder stopped' has "$out" "the process that holds the link open stopped"
  must 'not the open wait failure' lacks "$out" "did not open within"
  must 'no shell error text in the message' lacks "$out" "No such file"
  must 'no text left over from an earlier run' lacks "$out" "STALE-TAILSCALE-TEXT"
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  must 'no Funnel call' lacks "$(calls)" "funnel 8181"
  [ -z "$bad" ]
}
reg sc_on_supervisor_exits 'on says so when the supervisor stops at once, and leaves no Funnel'

sc_on_state_unwritable() {
  fresh; bad=""
  : >"$TMP/plainfile"
  STATE_FOR_TEST="$TMP/plainfile/state"
  dl "$1" on
  must 'under a file: exit 1' [ "$code" = 1 ]
  must 'under a file: no Funnel' absent "$TMP/stub/funnel-on"
  must 'under a file: no stub left' [ -z "$(procs "$TMP/bin/tailscale funnel 8181")" ]
  fresh
  mkdir -p "$TMP/state"; chmod 555 "$TMP/state"
  dl "$1" on
  chmod 755 "$TMP/state"
  must 'read only folder: exit 1' [ "$code" = 1 ]
  must 'read only folder: no Funnel' absent "$TMP/stub/funnel-on"
  must 'read only folder: no stub left' [ -z "$(procs "$TMP/bin/tailscale funnel 8181")" ]
  [ -z "$bad" ]
}
reg sc_on_state_unwritable 'on fails and leaves no Funnel or stub when the state folder cannot be written'

sc_on_restarts() {
  fresh; bad=""
  dl "$1" on
  local s1 d1 s2 d2
  s1=$(state_field 1); d1=$(state_field 2)
  sleep 1.2
  dl "$1" on
  s2=$(state_field 1); d2=$(state_field 2)
  must 'second on: exit 0' [ "$code" = 0 ]
  must 'one live supervisor' [ "$(procs "$1 supervise" | wc -l | tr -d ' ')" = 1 ]
  must 'the first supervisor is gone' gone "$s1"
  must 'the second supervisor is a new one' [ "${s2:-x}" != "${s1:-y}" ]
  must 'a later deadline' [ "${d2:-0}" -gt "${d1:-0}" ]
  [ -z "$bad" ]
}
reg sc_on_restarts 'on twice leaves one supervisor and starts the 2 hours again'

sc_on_not_closed_again() {
  bad=""
  # fail_on: the Funnel opens, no name, and neither the TERM nor the reset closes it.
  fresh
  export STUB_TERM_STICKS=yes STUB_RESET_STICKS=yes STUB_NO_NAME=yes
  dl "$1" on
  must 'fail_on: exit 1' [ "$code" = 1 ]
  must 'fail_on: STILL OPEN' has "$out" "STILL OPEN"
  must 'fail_on: no closed again' lacks "$out" "closed again"
  # abort: the same, ended by a TERM once the stub runs.
  fresh
  export STUB_TERM_STICKS=yes STUB_RESET_STICKS=yes STUB_MV_DELAY=1
  DL_SIGNAL=TERM DL_SIGNAL_FILE="$TMP/stub/funnel.pid" DL_BOUND=20
  dl "$1" on
  must 'abort: exit 1' [ "$code" = 1 ]
  must 'abort: interrupted' has "$out" "interrupted"
  must 'abort: STILL OPEN' has "$out" "STILL OPEN"
  must 'abort: no closed again' lacks "$out" "closed again"
  [ -z "$bad" ]
}
reg sc_on_not_closed_again 'on never says closed again when the closing assertion failed, and says STILL OPEN'

# The functions below are cut out of the script and run alone, so a pid guard
# is tested without a supervisor. kill is a recording stand in for end_pid.
fn_cut() { sed -n "/^$1() {/,/^}/p" "$2"; }
sc_pid_zero_forms() {
  local f="$TMP/fns.sh" kl="$TMP/killlog" r1 r2 r3
  bad=""
  { fn_cut ours "$1"; fn_cut end_pid "$1"; fn_cut stop_supervisor "$1"; } >"$f"
  : >"$kl"
  r1=$(bash -c 'source "$1"; ours 00 ""; echo $?' _ "$f" 2>/dev/null)
  r2=$(bash -c 'source "$1"; K=$2; kill() { echo "$*" >>"$K"; return 1; }; end_pid 00; end_pid 000; echo done' _ "$f" "$kl" 2>/dev/null)
  r3=$(bash -c 'source "$1"; K=$2; kill() { echo "$*" >>"$K"; return 0; }; sleep() { :; }; close_wait=1; stop_supervisor 0; a=$?; stop_supervisor 00; echo "$a $?"' _ "$f" "$kl" 2>/dev/null)
  must 'stop_supervisor refuses 0 and 00 without a signal' [ "$r3" = "1 1" ]
  must 'ours refuses 00' [ "$r1" = 1 ]
  must 'end_pid reached its end' [ "$r2" = "done" ]
  must 'end_pid and stop_supervisor sent no signal for 0 forms' [ ! -s "$kl" ]
  [ -z "$bad" ]
}
reg sc_pid_zero_forms 'a pid written 00 or 000 is refused like 0, so no process group is signalled'

# sc_stop_waits_for_exec: a freshly forked supervisor still shows its parent's
# command line, so stop_supervisor waits briefly for it to be recognised.
sc_stop_waits_for_exec() {
  local f="$TMP/fns.sh" p
  bad=""
  mkdir -p "$TMP/standin"
  printf '%s\n' 'trap "exit 0" TERM' 'while :; do sleep 0.1; done' >"$TMP/standin/demo-link.sh"
  printf '%s\n' 'sleep 0.6' "exec bash \"$TMP/standin/demo-link.sh\" supervise 99" >"$TMP/standin/launcher.sh"
  { fn_cut ours "$1"; fn_cut stop_supervisor "$1"; } >"$f"
  bash "$TMP/standin/launcher.sh" </dev/null >/dev/null 2>&1 &
  p=$!
  must 'before the exec it is not recognised' bash -c 'source "$1"; ! ours "$2" "demo-link.sh supervise"' _ "$f" "$p"
  must 'stop_supervisor ends it all the same' bash -c 'source "$1"; close_wait=3; stop_supervisor "$2"' _ "$f" "$p"
  must 'it is gone' gone "$p"
  kill -9 "$p" 2>/dev/null
  wait "$p" 2>/dev/null
  [ -z "$bad" ]
}
reg sc_stop_waits_for_exec 'a supervisor that has forked but not yet exec'"'"'d is still ended by shut_down'

# sc_abort_no_job: a signal before any background job exists finds spid empty
# and $! unset; under set -u on bash 3.2 that must not be an unbound variable.
sc_abort_no_job() {
  local f="$TMP/abort-fn.sh" o c
  bad=""
  { echo 'set -u'; echo 'say() { echo "demo link: $*"; }'; echo 'shut_down() { echo "shut_down got [$1]"; return 0; }'; fn_cut abort "$1"; } >"$f"
  o=$(bash -c 'source "$1"; spid=""; abort' _ "$f" 2>&1)
  c=$?
  must 'exit 1' [ "$c" = 1 ]
  must 'no unbound variable' lacks "$o" "unbound variable"
  must 'shut_down was reached' has "$o" "shut_down got ["
  [ -z "$bad" ]
}
reg sc_abort_no_job 'abort with no background job yet reaches shut_down and exits 1 under set -u'

sc_on_reset_notice() {
  fresh; bad=""
  export STUB_TERM_STICKS=yes STUB_NO_NAME=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'the reset ran' has "$(calls)" "tailscale funnel reset"
  must 'the reset notice is printed' has "$out" "every Serve and Funnel"
  must 'closed again' has "$out" "closed again"
  [ -z "$bad" ]
}
reg sc_on_reset_notice 'an on that fails and needs the reset prints the same reset notice off prints'

sc_off_closes() {
  fresh; bad=""
  dl "$1" on
  local spid; spid=$(state_field 1)
  dl "$1" off
  must 'exit 0' [ "$code" = 0 ]
  must 'CLOSED' has "$out" "CLOSED. Tailscale shows no Funnel."
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  must 'supervisor gone' gone "$spid"
  must 'stub gone' stub_gone
  must 'no state file' absent "$TMP/state/demo-link.state"
  must 'no reset needed' lacks "$(calls)" "funnel reset"
  [ -z "$bad" ]
}
reg sc_off_closes 'off ends the supervisor and its stub, removes the state file and needs no reset'

sc_off_already_closed() {
  fresh; bad=""
  dl "$1" off
  must 'exit 0' [ "$code" = 0 ]
  must 'already closed' has "$out" "already closed. Tailscale shows no Funnel."
  must 'no reset' lacks "$(calls)" "funnel reset"
  [ -z "$bad" ]
}
reg sc_off_already_closed 'off on a closed link says already closed and resets nothing'

sc_off_resets() {
  fresh; bad=""
  export STUB_TERM_STICKS=yes
  dl "$1" on
  dl "$1" off
  must 'exit 0' [ "$code" = 0 ]
  must 'the reset ran' has "$(calls)" "tailscale funnel reset"
  must 'the notice' has "$out" "a Funnel was still showing, so every Serve and Funnel"
  must 'CLOSED' has "$out" "CLOSED. Tailscale shows no Funnel."
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  [ -z "$bad" ]
}
reg sc_off_resets 'off resets every Serve and Funnel setting when a Funnel still shows, then says CLOSED'

sc_off_reset_sticks() {
  fresh; bad=""
  export STUB_TERM_STICKS=yes STUB_RESET_STICKS=yes
  dl "$1" on
  dl "$1" off
  must 'exit 1' [ "$code" = 1 ]
  must 'STILL OPEN' has "$out" "STILL OPEN after off and reset"
  must 'no CLOSED line' lacks "$out" "CLOSED. Tailscale"
  [ -z "$bad" ]
}
reg sc_off_reset_sticks 'off exits 1 and says STILL OPEN when the reset does not close the Funnel'

sc_off_term_ignored() {
  fresh; bad=""
  export STUB_TERM_IGNORED=yes
  dl "$1" on
  local tpid; tpid=$(cat "$TMP/stub/funnel.pid" 2>/dev/null)
  must 'the stub started' [ -n "$tpid" ]
  dl "$1" off
  must 'exit 0' [ "$code" = 0 ]
  must 'the stub is gone' gone "$tpid"
  [ -z "$bad" ]
}
reg sc_off_term_ignored 'off ends a Tailscale command that ignores TERM'

sc_off_unknown_resets() {
  local mode
  bad=""
  for mode in array empty; do
    fresh
    export STUB_STATUS=$mode
    dl "$1" off
    must "$mode: the reset ran" has "$(calls)" "tailscale funnel reset"
    must "$mode: never already closed" lacks "$out" "already closed"
    must "$mode: not reported closed" lacks "$out" "CLOSED. Tailscale"
    must "$mode: exit 1" [ "$code" = 1 ]
  done
  [ -z "$bad" ]
}
reg sc_off_unknown_resets 'off runs the reset, and never says already closed, when Tailscale gives no readable status'

sc_off_reused_pid() {
  fresh; bad=""
  decoy
  mkdir -p "$TMP/state"
  echo "$decoy_pid $(($(date +%s) + 600)) $decoy_pid" >"$TMP/state/demo-link.state"
  dl "$1" off
  must 'the state file is gone' absent "$TMP/state/demo-link.state"
  must 'the other process is untouched' alive "$decoy_pid"
  kill "$decoy_pid" 2>/dev/null
  [ -z "$bad" ]
}
reg sc_off_reused_pid 'off never ends a process that is not its own supervisor, even when the state file names it'

sc_on_variable_padded() {
  fresh; bad=""
  export STUB_ADDRESS='  card@example.org  '
  dl "$1" on
  must 'exit 0' [ "$code" = 0 ]
  must 'OPEN' has "$out" "OPEN at"
  [ -z "$bad" ]
}
reg sc_on_variable_padded 'on searches the bundle for the address without its padding spaces'

sc_on_limit_refused() {
  local v
  bad=""
  for v in abc 0 00 08 010 0900 -5 7201 12x; do
    fresh
    export LLS_DEMO_LIMIT_SECONDS=$v
    dl "$1" on
    must "$v: exit 2" [ "$code" = 2 ]
    must "$v: names the setting" has "$out" "REFUSED, LLS_DEMO_LIMIT_SECONDS"
    must "$v: nothing was called" [ -z "$(calls)" ]
  done
  [ -z "$bad" ]
}
reg sc_on_limit_refused 'on refuses a time limit that is not a whole number from 1 to 7200 seconds, with exit 2'

sc_on_refused_while_open() {
  fresh; bad=""
  dl "$1" on
  export STUB_GH_UNSET=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'the refusal' has "$out" "REFUSED, the feedback address is not set"
  must 'says the earlier link is still open' has "$out" "the earlier link is still open"
  must 'names off' has "$out" "demo-link.sh off"
  must 'the earlier link is untouched' funnel_on
  [ -z "$bad" ]
}
reg sc_on_refused_while_open 'a refused on, while an earlier link is open, says the earlier link is still open and names off'

sc_on_state_write_fails() {
  fresh; bad=""
  export STUB_MV_FAIL=yes
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'says the holder stopped' has "$out" "the process that holds the link open stopped"
  must 'the Tailscale stub is gone' wait_for 5 stub_not_running
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  must 'no supervisor' no_supervisor "$1"
  [ -z "$bad" ]
}
reg sc_on_state_write_fails 'a supervisor that cannot write its state file ends its Tailscale command and exits'

sc_on_signalled_early() {
  fresh; bad=""
  export STUB_MV_DELAY=2
  DL_SIGNAL=TERM DL_SIGNAL_FILE="$TMP/stub/funnel.pid" DL_BOUND=20
  dl "$1" on
  must 'exit 1' [ "$code" = 1 ]
  must 'interrupted' has "$out" "interrupted"
  wait_for 8 no_supervisor "$1"
  must 'no supervisor' no_supervisor "$1"
  must 'the Tailscale stub is gone' wait_for 8 stub_not_running
  must 'no Funnel' absent "$TMP/stub/funnel-on"
  wait_for 3 absent "$TMP/state/demo-link.state"
  must 'no state file' absent "$TMP/state/demo-link.state"
  [ -z "$bad" ]
}
reg sc_on_signalled_early 'an interrupt before the supervisor has written its state file still ends the supervisor and its stub'

sc_supervise_early_term() {
  fresh; bad=""
  export LLS_DEMO_TEST_TERM_AT_START=yes
  DL_BOUND=10
  dl "$1" supervise "$(($(date +%s) + 600))"
  must 'exit 0' [ "$code" = 0 ]
  must 'the Tailscale stub is gone' wait_for 5 stub_not_running
  must 'it says ended' has "$out" "ended by off"
  [ -z "$bad" ]
}
reg sc_supervise_early_term 'a TERM that reaches the supervisor before it knows the Tailscale pid still ends that command'

sc_supervise_hook_value() {
  fresh; bad=""
  export LLS_DEMO_TEST_TERM_AT_START=no LLS_DEMO_LIMIT_SECONDS=3
  DL_BOUND=10
  dl "$1" supervise "$(($(date +%s) + 2))"
  must 'exit 0' [ "$code" = 0 ]
  must 'a value other than yes does not fire the hook' lacks "$out" "ended by off"
  must 'it ran to its deadline and closed' has "$out" "CLOSED"
  [ -z "$bad" ]
}
reg sc_supervise_hook_value 'the test only TERM hook fires on the value yes alone'

sc_deadline_closes() {
  fresh; bad=""
  export LLS_DEMO_LIMIT_SECONDS=3
  dl "$1" on
  must 'on: exit 0' [ "$code" = 0 ]
  must 'the stub is on' funnel_on
  wait_for 10 absent "$TMP/stub/funnel-on"
  must 'the Funnel closed by itself' absent "$TMP/stub/funnel-on"
  must 'the stub is gone' stub_gone
  wait_for 5 absent "$TMP/state/demo-link.state"
  must 'the state file is gone' absent "$TMP/state/demo-link.state"
  must 'the log holds CLOSED' has "$(cat "$TMP/state/demo-link.log" 2>/dev/null)" "CLOSED"
  [ -z "$bad" ]
}
reg sc_deadline_closes 'the link closes by itself at the deadline, and the log says so'

sc_deadline_retries() {
  fresh; bad=""
  export LLS_DEMO_LIMIT_SECONDS=3 STUB_TERM_STICKS=yes STUB_RESET_STICKS_TIMES=2
  dl "$1" on
  must 'on: exit 0' [ "$code" = 0 ]
  wait_for 10 log_has "close try 1"
  must 'the state file stays while it retries' state_file
  wait_for 10 log_has "CLOSED"
  local log; log=$(cat "$TMP/state/demo-link.log" 2>/dev/null)
  must 'try 1 logged' has "$log" "close try 1"
  must 'try 2 logged' has "$log" "close try 2"
  must 'then CLOSED' has "$log" "CLOSED"
  must 'the Funnel is gone' absent "$TMP/stub/funnel-on"
  [ -z "$bad" ]
}
reg sc_deadline_retries 'at the deadline the supervisor retries closing until Tailscale confirms, keeping its state file'

sc_funnel_dies() {
  fresh; bad=""
  export STUB_FUNNEL_DIES=2
  dl "$1" on
  must 'on: exit 0' [ "$code" = 0 ]
  wait_for 10 absent "$TMP/state/demo-link.state"
  must 'the state file is gone' absent "$TMP/state/demo-link.state"
  must 'no supervisor' no_supervisor "$1"
  must 'the log says Tailscale ended it' has "$(cat "$TMP/state/demo-link.log" 2>/dev/null)" "Tailscale ended the Funnel by itself"
  [ -z "$bad" ]
}
reg sc_funnel_dies 'the supervisor logs it and exits when Tailscale ends the Funnel by itself'

sc_supervisor_keeps_others_file() {
  fresh; bad=""
  export LLS_DEMO_LIMIT_SECONDS=3
  dl "$1" on
  echo "99999 $(($(date +%s) + 600)) 99998" >"$TMP/state/demo-link.state"
  wait_for 12 log_has CLOSED
  must 'the supervisor finished' log_has CLOSED
  must 'the other file is still there' state_file
  must 'it still names the other pid' [ "$(state_field 1)" = 99999 ]
  [ -z "$bad" ]
}
reg sc_supervisor_keeps_others_file 'an expiring supervisor leaves a state file that is no longer its own'

sc_sweep_orphan() {
  local c
  fresh; bad=""
  for c in status off on; do
    touch "$TMP/stub/funnel-on"
    dl "$1" "$c"
    must "$c: says nothing was watching" has "$out" "found a Funnel open with nothing watching it. Closing it."
    if [ "$c" = on ]; then
      must "$c: carries on and opens" has "$out" "OPEN at"
      dl "$1" off
    else
      must "$c: the Funnel is closed" absent "$TMP/stub/funnel-on"
    fi
    if [ "$c" = off ]; then must 'off after a sweep never also says already closed' lacks "$out" "already closed"; fi
  done
  touch "$TMP/stub/funnel-on"
  dl "$1" status
  dl "$1" status
  must 'status then says closed' has "$out" "demo link: closed"
  [ -z "$bad" ]
}
reg sc_sweep_orphan 'any command closes a Funnel that nothing is watching, and says so'

sc_sweep_expired() {
  fresh; bad=""
  mkdir -p "$TMP/standin" "$TMP/state"
  printf 'sleep 600 & wait\n' >"$TMP/standin/demo-link.sh"
  bash "$TMP/standin/demo-link.sh" supervise 1 </dev/null >/dev/null 2>&1 &
  local sp=$!
  sleep 0.3
  touch "$TMP/stub/funnel-on"
  echo "$sp $(($(date +%s) - 60)) 0" >"$TMP/state/demo-link.state"
  dl "$1" status
  must 'says it is past its time limit' has "$out" "found a Funnel open past its time limit. Closing it."
  must 'the Funnel is closed' absent "$TMP/stub/funnel-on"
  must 'status ends closed' has "$out" "demo link: closed"
  [ -z "$bad" ]
}
reg sc_sweep_expired 'any command closes a Funnel held past its time limit, and says so'

sc_sweep_stale_file() {
  fresh; bad=""
  mkdir -p "$TMP/state"
  sleep 0 & local dead=$!
  wait "$dead" 2>/dev/null
  echo "$dead $(($(date +%s) + 600)) $dead" >"$TMP/state/demo-link.state"
  dl "$1" status
  must 'exit 0' [ "$code" = 0 ]
  must 'closed' has "$out" "demo link: closed"
  must 'the stale file is gone' absent "$TMP/state/demo-link.state"
  must 'no reset' lacks "$(calls)" "funnel reset"
  [ -z "$bad" ]
}
reg sc_sweep_stale_file 'a stale state file of a shut link is removed without a word'

sc_status() {
  local sa="" sc=""
  fresh; bad=""
  dl "$1" status
  must 'closed: exit 0' [ "$code" = 0 ]
  must 'closed' has "$out" "demo link: closed"
  dl "$1" on
  dl "$1" status
  must 'open: exit 0' [ "$code" = 0 ]
  must 'open: the address' has "$out" "OPEN at https://pilot-mac.example.ts.net/"
  must 'open: 120 minutes' has "$out" "closes by itself in 120 minutes"
  must 'open: the state file exists before it is rewritten' [ -s "$TMP/state/demo-link.state" ]
  { read -r sa _ sc <"$TMP/state/demo-link.state"; } 2>/dev/null
  echo "$sa 0$(($(date +%s) + 3000)) $sc" >"$TMP/state/demo-link.state"
  dl "$1" status
  must 'zero led future deadline: exit 0' [ "$code" = 0 ]
  must 'zero led future deadline: refused as unreadable, so the sweep closes it' has "$out" "past its time limit"
  dl "$1" off
  export LLS_DEMO_LIMIT_SECONDS=90
  dl "$1" on
  dl "$1" status
  must 'ninety seconds: in 2 minutes' has "$out" "in 2 minutes"
  dl "$1" off
  export STUB_STATUS=empty
  dl "$1" status
  must 'unreadable: exit 1' [ "$code" = 1 ]
  must 'unreadable: UNKNOWN' has "$out" "demo link: UNKNOWN, Tailscale did not answer"
  [ -z "$bad" ]
}
reg sc_status 'status says closed, OPEN with the minutes left, or UNKNOWN'

# Harness scenarios: the class that once killed every process of the day.
# sc_mktemp_guard runs the head of this file up to the guard with an empty TMP.
sc_mktemp_guard() {
  local h="$TMP/guard-head.sh" gout gcode
  bad=""
  sed -n '1,/^\[ -n "\$TMP" \] && \[ -d "\$TMP" \]/p' "$TESTFILE" | sed 's#^TMP=\$(mktemp .*#TMP=""#' >"$h"
  if [ -n "${GUARD_DELETE:-}" ]; then sed '$d' "$h" >"$h.cut" && mv "$h.cut" "$h"; fi
  echo 'echo past-the-guard' >>"$h"
  gout=$(bash "$h" 2>&1)
  gcode=$?
  must 'exit 1' [ "$gcode" = 1 ]
  must 'says mktemp gave no folder' has "$gout" "mktemp gave no folder"
  must 'stopped at the guard' lacks "$gout" "past-the-guard"
  [ -z "$bad" ]
}
reg sc_mktemp_guard 'the suite stops at once, touching nothing, when mktemp gives no folder'

# sc_portable_flags: no sed -i with a separate empty suffix (BSD only), and no
# stat or date flag that differs between macOS and the Linux CI runner.
sc_portable_flags() {
  local f hits=""
  bad=""
  for f in "$TESTFILE" "$SCRIPT" ${PORTABLE_EXTRA:-}; do
    hits=$(grep -nE "sed +-i +(''|\"\")|stat -f|date -j|date -v" "$f" | grep -vE '^[0-9]+:( *#|    hits=)')
    must "$f has no BSD only flag" [ -z "$hits" ]
  done
  [ -z "$bad" ]
}
reg sc_portable_flags 'the script and its test use no BSD only sed, stat or date flag'

# sc_reap_scope: reap never matches a supervisor of the checkout, only of $TMP.
sc_reap_scope() {
  local fake="$TMP/fakecheckout/deploy/demo-link.sh" by
  fresh; bad=""
  mkdir -p "$TMP/fakecheckout/deploy"
  sed -n '/^procs() /,/^cleanup() /p' "$TESTFILE" | sed -E "${REAP_EXPR:-s/^\$/&/}" >"$TMP/reap-scope.sh"
  bash -c 'while :; do sleep 1; done' "$fake" supervise </dev/null >/dev/null 2>&1 &
  by=$!
  sleep 0.3
  must 'the bystander runs' alive "$by"
  env SCRIPT="$fake" REAL="$REAL" TMP="$TMP" bash -c 'source "$1"; reap' _ "$TMP/reap-scope.sh"
  sleep 0.3
  must 'reap left the checkout supervisor alone' alive "$by"
  kill "$by" 2>/dev/null
  wait "$by" 2>/dev/null
  [ -z "$bad" ]
}
reg sc_reap_scope 'reap never ends a process outside the test folder, such as a supervisor of the checkout'

for i in "${!scenarios[@]}"; do
  [ -z "${ONLY:-}" ] || [ "$ONLY" = "${scenarios[$i]}" ] || continue
  if "${scenarios[$i]}" "$REAL"; then ok "${labels[$i]}"; else fail "${labels[$i]}: $bad; output: $out"; fi
done
if [ -n "${ONLY:-}" ]; then
  if [ "$fails" = 0 ]; then echo "only $ONLY: passed"; else echo "$fails failed"; exit 1; fi
  exit 0
fi

# The header documents every command the script takes.
header_has() { sed -n '1,/^set -u/p' "$1" | grep -q -e "$2"; }
for cmd in on off status; do
  if header_has "$SCRIPT" "bash deploy/demo-link.sh $cmd"; then ok "the header documents $cmd"; else fail "the header does not document $cmd"; fi
done

# Negative controls: break one rule on a copy; the scenario that guards it
# must now fail on that rule (it passes on the real script above). The copy
# keeps the name demo-link.sh, because the script recognises its own supervisor
# by that name. A control that makes the script crash on an unbound variable
# proves nothing and fails. The scenarios list what they asserted in $bad.
mutant() { # <name> <sed expression> <scenario>
  local m="$TMP/mut/demo-link.sh"
  mkdir -p "$TMP/mut"
  if ! [ -s "$SCRIPT" ]; then fail "control $1: there is no script to break"; return; fi
  sed -E "$2" "$SCRIPT" >"$m"
  if cmp -s "$SCRIPT" "$m"; then fail "control edit ($1) did not change the copy"; return; fi
  rm -f "$TMP/unbound"
  if "$3" "$m"; then fail "control $1: the scenario $3 still passes on the broken copy"
  elif [ -f "$TMP/unbound" ]; then fail "control $1: the broken copy crashed on an unbound variable"
  else ok "control: breaking the $1 rule fails $3 (it failed on:${bad:-" the exit code"})"; fi
}

# Each control breaks one rule with a sed program on a copy; the number is the
# spec's list. The scenario that guards the rule must then fail.
mutant 'variable check' 's#^  if \[ "\$gh_rc" != 0 \].*; then$#  if false; then#' sc_on_variable_unset
mutant 'bundle search' 's#grep -qF -- "\$trimmed"#grep -qF -- "mailto:"#' sc_on_bundle_lacks
mutant 'smoke result' 's#^  if smoke_out=\$\((.*)\); then$#  smoke_out=$(\1); if true; then#' sc_on_smoke_fails
mutant 'gh standard error apart' 's#\} 2>"\$errfile"\)#} 2>\&1)#' sc_on_gh_noise
mutant 'on postcondition' 's#^  \[ -n "\$addr" \] \|\| fail_on .*$#  true#' sc_on_no_name
mutant 'supervisor liveness in the poll' 's#^    ours "\$spid" "demo-link.sh supervise" \|\| fail_on "the process that holds the link open stopped: .*$#    true#' sc_on_supervisor_exits
mutant 'open wait limit' 's#for \(\(i = 1; i <= open_wait; i\+\+\)\)#for ((i = 1; ; i++))#' sc_on_funnel_hangs
mutant 'trap' '/^  trap abort INT TERM HUP$/d' sc_on_interrupted
mutant 'closing assertion' 's#^  if \[ "\$fstate" = shut \]; then \# step 4.*$#  if true; then \# step 4#' sc_off_reset_sticks
mutant 'already closed check' 's#^  if \[ "\$fstate" = shut \]; then \# step 2.*$#  if true; then \# step 2#' sc_off_resets
mutant 'reset' 's#^  tailscale funnel reset >/dev/null 2>&1 \# step 3.*$#  : \# step 3#' sc_off_resets
mutant 'kill -9' 's#^  kill -9 "\$1" 2>/dev/null$#  :#' sc_off_term_ignored
mutant 'ours' 's#^  \[\[ "\$\(ps -p "\$1" -o command= 2>/dev/null\)" == \*"\$2"\* \]\]$#  true#' sc_off_reused_pid
mutant 'object only' '/jq -e .type == "object". >\/dev\/null 2>&1 \|\| return 0$/d' sc_off_unknown_resets
mutant 'standard output alone' 's#tailscale funnel status --json 2>/dev/null#tailscale funnel status --json 2>\&1#' sc_status
mutant 'deadline in the supervisor loop' 's#^  while \[ "\$\(date \+%s\)" -lt "\$deadline" \]; do$#  while :; do#' sc_deadline_closes
mutant 'retry loop' 's#^    sleep "\$tick"$#    sleep "$tick"; break#' sc_deadline_retries
mutant 'own file test' 's#^  if \[ -f "\$state_file" \] && \[ "\$\(awk .*= "\$\$" \]; then rm -f "\$state_file"; fi$#  rm -f "$state_file"#' sc_supervisor_keeps_others_file
mutant 'sweep call' 's#\) sweep; #) #' sc_sweep_orphan
mutant 'sweep deadline clause' 's#^    elif \[ "\$now" -ge "\$sdl" \]; then$#    elif false; then#' sc_sweep_expired

mutant 'earlier supervisor ended by a failed on' 's#^  if stop_supervisor "\$\{1:-\}"; then ended=1; fi$#  :#' sc_on_signalled_early
mutant 'early TERM flag' 's#^  \[ "\$want_stop" = 0 \] \|\| stopped$#  :#' sc_supervise_early_term
mutant 'time limit ceiling' 's#\[ "\$limit" -gt 7200 \]#false#' sc_on_limit_refused
mutant 'time limit of zero' "s#(\\*\\[!0-9\\]\\* \\| )0\\* \\| #\\1#" sc_on_limit_refused
mutant 'earlier link notice' 's#^      say "the earlier link is still open\..*$#      :#' sc_on_refused_while_open
mutant "Tailscale's text in the stopped message" 's# Tailscale said: \$\(\{[^}]*\} 2>/dev/null\)# Tailscale said: #' sc_on_funnel_fails
mutant 'off after a sweep' 's#if \[ "\$swept_closed" = 1 \]; then exit 0; fi; ##' sc_sweep_orphan
mutant 'trailing blank line' 's#^  value=.*one trailing newline: .*$#  while [ "${value%"$nl"}" != "$value" ]; do value=${value%"$nl"}; done#' sc_on_variable_newline
mutant 'padding trimmed from the search' 's#grep -qF -- "\$trimmed"#grep -qF -- "$value"#' sc_on_variable_padded
mutant 'Tailscale command ended after a failed state write' 's#^    end_pid "\$tpid"$#    :#' sc_on_state_write_fails
mutant 'test hook value' 's#\[ "\$\{LLS_DEMO_TEST_TERM_AT_START:-\}" != yes \]#[ -z "${LLS_DEMO_TEST_TERM_AT_START:-}" ]#' sc_supervise_hook_value
mutant 'leading zero in the time limit' "s#'' \\| \\*\\[!0-9\\]\\* \\| 0\\* \\| #'' | *[!0-9]* | 0 | #" sc_on_limit_refused
mutant 'zero forms in ours' 's#^(  case \$\{1:-\} in .. \| )0\*( \| .*\) return 1 ;; esac)$#\10\2#' sc_pid_zero_forms
mutant 'zero forms in end_pid' 's#^(  case \$\{1:-\} in .. \| )0\*( \| .*\) return 0 ;; esac)$#\10\2#' sc_pid_zero_forms
mutant 'closed again after a failed close in fail_on' '/^fail_on\(\) \{/,/^\}/s#if shut_down "\$spid"; then say "closed again."; fi#shut_down "$spid"; say "closed again."#' sc_on_not_closed_again
mutant 'closed again after a failed close in abort' '/^abort\(\) \{/,/^\}/s#if shut_down "\$\{spid:-\$!\}"; then say "closed again."; fi#shut_down "${spid:-$!}"; say "closed again."#' sc_on_not_closed_again
mutant 'set -u off in abort' '/^  set \+u$/d' sc_abort_no_job
mutant 'stop_supervisor zero forms' '/^stop_supervisor\(\) \{/,/^\}/s#^  case \$\{1:-\} in .*$#  :#' sc_pid_zero_forms
mutant 'leading zero in the supervise deadline' 's#0\[0-9\]\* \| ##' sc_usage
# The status clause of the same guard sits behind the sweep, which runs first on every
# command and closes a zero led link, so this scenario cannot tell the two clauses apart.
mutant 'leading zero in the sweep deadline, with the status clause as a second line of defence' "s#case [$]sdl in '' [|] 0[*] [|] #case "'$sdl'" in '' | #" sc_status
mutant 'wait for a forked supervisor to exec' 's#^    ours "\$1" "demo-link.sh supervise" && break$#    break#' sc_stop_waits_for_exec
mutant 'stale Tailscale text cleared' '/^  rm -f "\$out_file" /d' sc_on_supervisor_exits
mutant 'shell error text kept out of the message' 's#\{ tr (.)\\n. . . <"\$out_file"; \} 2>/dev/null#tr \1\\n\1 \1 \1 <"$out_file" 2>/dev/null#' sc_on_supervisor_exits
mutant 'supervise argument count' 's#^    \[ "\$\#" = 2 \] \|\| \{ echo "\$usage" >\&2; exit 2; \}$#    :#' sc_usage

# Harness controls: break the rule in the test's own head, see the scenario fail.
hcontrol() { # <name> <scenario>
  if "$2"; then fail "control $1: the scenario $2 still passes on the broken harness"; else ok "control: breaking the $1 rule fails $2 (it failed on:${bad:-" the exit code"})"; fi
}
GUARD_DELETE=1 hcontrol 'mktemp guard' sc_mktemp_guard
q="''"; printf '%s\n' "sed -i $q s/a/b/ x" >"$TMP/bsd-sed.sh"
PORTABLE_EXTRA="$TMP/bsd-sed.sh" hcontrol 'portable flags' sc_portable_flags
REAP_EXPR='s#"\$REAL supervise"#"$SCRIPT supervise"#' hcontrol 'reap scope' sc_reap_scope

if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$SCRIPT" 2>&1); then ok 'shellcheck passes on demo-link.sh'; else fail "shellcheck fails on demo-link.sh: $sc_out"; fi
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
