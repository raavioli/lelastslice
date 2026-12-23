#!/usr/bin/env bash
# Open and close the pilot demo link (LLS-166, decision-48). Run:
#   bash deploy/demo-link.sh on      check, then open the link
#   bash deploy/demo-link.sh off     close the link
#   bash deploy/demo-link.sh status  say whether it is open, and for how long
# The link is a Tailscale Funnel to the pilot at http://127.0.0.1:8181, off
# except during a demo. It is held by a supervisor process (this script, run
# with the internal word "supervise") that keeps a foreground
# "tailscale funnel 8181" running and ends it at the deadline, 2 hours after
# on, or when off asks. There is no --bg anywhere: a foreground Funnel does not
# resume after a reboot or a Tailscale restart, so a restart ends the link
# and nothing brings it back. Every command also closes a Funnel it finds
# past its time limit, or open with nothing watching it (the sweep).
# on runs three checks and names every one that fails, starting nothing when
# one fails: the repository variable FEEDBACK_ADDRESS is set (gh), a script
# the pilot loads holds that address, and deploy/smoke.sh passes. Exit 1 on a
# refusal or when the Funnel does not open within 30 seconds (it then closes
# again and says so). Ctrl-C, TERM or HUP during that wait close it again.
# off ends the supervisor and its Tailscale command; when a Funnel still shows
# it runs "tailscale funnel reset" without asking, then asserts closed, and
# exits 1 (STILL OPEN) when it is not.
# Exit 0 done, 1 failed, 2 refused to start (usage, a missing tool, no state
# folder).
# LLS_DEMO_LIMIT_SECONDS is refused (exit 2, nothing started) unless it is a
# whole number from 1 to 7200 written without a leading zero.
# Settings for tests: LLS_PILOT_STATE (state folder, default under the git
# common dir), LLS_SMOKE, LLS_REPO_ROOT, LLS_DEMO_LIMIT_SECONDS (7200),
# LLS_DEMO_TICK (30), LLS_DEMO_OPEN_WAIT (30), LLS_DEMO_CLOSE_WAIT (15).
# LLS_DEMO_TEST_TERM_AT_START=yes is a hook for the tests alone: the supervisor
# sends itself TERM right after starting Tailscale. Any other value does nothing.
# Tests, with a stubbed tailscale, gh, curl and smoke: deploy/demo-link.test.sh.
set -u
ROOT=${LLS_REPO_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
smoke=${LLS_SMOKE:-$ROOT/deploy/smoke.sh}
web=http://127.0.0.1:8181
health=http://127.0.0.1:8180/healthz
limit=${LLS_DEMO_LIMIT_SECONDS:-7200}
tick=${LLS_DEMO_TICK:-30}
open_wait=${LLS_DEMO_OPEN_WAIT:-30}
close_wait=${LLS_DEMO_CLOSE_WAIT:-15}
usage="usage: demo-link.sh on|off|status"
nl=$'\n'

say() { echo "demo link: $*"; }

cmd=${1:-}
case $cmd in
  on | off | status) [ "$#" = 1 ] || { echo "$usage" >&2; exit 2; } ;;
  supervise)
    [ "$#" = 2 ] || { echo "$usage" >&2; exit 2; }
    case ${2:-} in
      '' | 0[0-9]* | *[!0-9]*) echo "$usage" >&2; exit 2 ;;
    esac ;;
  *) echo "$usage" >&2; exit 2 ;;
esac

# The 2 hour limit is a ceiling (founder, decision-48): on refuses anything but
# a whole number of seconds from 1 to 7200.
if [ "$cmd" = on ]; then
  case $limit in
    '' | *[!0-9]* | 0* | ????*[0-9]) bad_limit=1 ;;
    *) bad_limit=0 ;;
  esac
  if [ "$bad_limit" = 1 ] || [ "$limit" -gt 7200 ]; then
    say "REFUSED, LLS_DEMO_LIMIT_SECONDS must be a whole number of seconds from 1 to 7200 (2 hours), not '$limit'"
    exit 2
  fi
fi

need() {
  command -v "$1" >/dev/null 2>&1 || { say "REFUSED, $1 is not installed"; exit 2; }
}
need tailscale
need jq
if [ "$cmd" = on ]; then need gh; need curl; fi

if [ -n "${LLS_PILOT_STATE:-}" ]; then
  state_dir=$LLS_PILOT_STATE
else
  common=$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
  if [ -z "$common" ]; then
    say "REFUSED, no state folder (not in a git checkout, and LLS_PILOT_STATE is not set)"
    exit 2
  fi
  state_dir=$common/lls-pilot
fi
state_file=$state_dir/demo-link.state
log_file=$state_dir/demo-link.log
out_file=$state_dir/demo-link.funnel-out

# check_all: the three checks of on. Prints every failed one; returns 1 when
# any failed.
check_all() {
  local failed=0 raw value errfile gh_rc idx assets a seen queue n body smoke_out found=0
  errfile=$(mktemp "${TMPDIR:-/tmp}/demo-link-gh.XXXXXX")
  # A sentinel after the command keeps every trailing newline of the value, so
  # a blank line after the address is seen; its exit status rides with it.
  raw=$({ cd "$ROOT" && gh variable get FEEDBACK_ADDRESS; echo "x$?"; } 2>"$errfile")
  gh_rc=${raw##*x}
  value=${raw%x*}
  value=${value%"$nl"} # one trailing newline: gh adds it, a second one is a blank line
  local trimmed=${value#"${value%%[![:space:]]*}"}
  trimmed=${trimmed%"${trimmed##*[![:space:]]}"}
  local var_ok=1
  case $value in *"$nl"*) var_ok=0 ;; esac
  if [ "$gh_rc" != 0 ] || [ -z "$trimmed" ] || [ "$var_ok" = 0 ]; then
    say "REFUSED, the feedback address is not set. The repository"
    echo "  variable FEEDBACK_ADDRESS is empty or missing (gh said: $(tr '\n' ' ' <"$errfile"))."
    failed=1
    var_ok=0
  fi
  rm -f "$errfile"
  [ "$var_ok" = 0 ] || say "the feedback address is set (FEEDBACK_ADDRESS)"
  if [ "$var_ok" = 1 ]; then
    if ! idx=$(curl -fsS --max-time 10 "$web/" 2>/dev/null); then
      say "REFUSED, the pilot does not answer at $web/."
      failed=1
    else
      queue=$(printf '%s' "$idx" | grep -oE '/assets/[A-Za-z0-9_.-]+\.js' | sort -u)
      seen=" "
      n=0
      while [ -n "$queue" ] && [ "$n" -lt 200 ] && [ "$found" = 0 ]; do
        a=${queue%%$'\n'*}
        if [ "$queue" = "$a" ]; then queue=""; else queue=${queue#*$'\n'}; fi
        case $seen in *" $a "*) continue ;; esac
        seen="$seen$a "
        n=$((n + 1))
        body=$(curl -fsS --max-time 10 "$web$a" 2>/dev/null) || continue
        if printf '%s' "$body" | grep -qF -- "$trimmed"; then found=1; break; fi
        assets=$(printf '%s' "$body" | grep -oE 'assets/[A-Za-z0-9_.-]+\.js' | sed 's|^|/|' | sort -u)
        [ -z "$assets" ] || queue=${queue:+$queue$'\n'}$assets
      done
      if [ "$found" = 1 ]; then
        say "the pilot serves the feedback address"
      else
        say "REFUSED, the pilot does not serve the feedback address. No"
        echo "  script that $web/ loads contains it. Publish and deploy"
        echo "  a main commit built after the address was set (docs/deploy.md, \"Deploy"
        echo "  a main commit\")."
        failed=1
      fi
    fi
  fi
  if smoke_out=$(bash "$smoke" "$web" "$health" 2>&1); then
    say "the pilot passes its smoke check"
  else
    say "REFUSED, the pilot fails its smoke check:"
    printf '%s\n' "$smoke_out" | sed 's/^/    /'
    failed=1
  fi
  return "$failed"
}


log() { echo "$(date '+%F %T') $*"; }

# read_funnel: sets fstate to open, shut or unknown, and fholds to 1 when the
# Tailscale answer names the pilot. Standard output alone counts (the version
# warning goes to standard error). Only a JSON object counts; where a
# foreground Funnel sits in that JSON is not documented, so "open" is any
# AllowFunnel entry that is true, at any depth.
fraw=""
fholds=0
fstate=unknown
read_funnel() {
  fstate=unknown
  fholds=0
  fraw=$(tailscale funnel status --json 2>/dev/null) || return 0
  printf '%s' "$fraw" | jq -e 'type == "object"' >/dev/null 2>&1 || return 0
  case $fraw in *127.0.0.1:8181*) fholds=1 ;; esac
  if printf '%s' "$fraw" | jq -e '[.. | objects | .AllowFunnel? // empty | .[]] | any' >/dev/null 2>&1; then
    fstate=open
  elif [ "$fholds" = 0 ]; then
    fstate=shut
  fi
}

# ours PID WORDS: PID is alive and its command line holds WORDS.
ours() {
  case ${1:-} in '' | 0* | *[!0-9]*) return 1 ;; esac
  kill -0 "$1" 2>/dev/null || return 1
  [[ "$(ps -p "$1" -o command= 2>/dev/null)" == *"$2"* ]]
}

# end_pid PID: TERM, wait up to 5 seconds for it to go, then kill -9. Never an
# unbounded wait.
end_pid() {
  local i
  case ${1:-} in '' | 0* | *[!0-9]*) return 0 ;; esac
  kill "$1" 2>/dev/null
  for ((i = 0; i < 25; i++)); do
    kill -0 "$1" 2>/dev/null || return 0
    sleep 0.2
  done
  kill -9 "$1" 2>/dev/null
  return 0
}

address() {
  local n
  n=$(tailscale status --json 2>/dev/null | jq -r '.Self.DNSName // ""' 2>/dev/null)
  n=${n%.}
  [ -z "$n" ] || echo "https://$n/"
}

write_state() {
  local tmp="$state_file.$$"
  if ! { printf '%s\n' "$1" >"$tmp" && mv "$tmp" "$state_file"; }; then
    rm -f "$tmp"
    return 1
  fi
}

# stop_supervisor PID: TERM it and wait up to close_wait seconds for it to end
# its Tailscale command and go; then kill -9. Returns 0 when PID was ours.
stop_supervisor() {
  local i
  case ${1:-} in '' | 0* | *[!0-9]*) return 1 ;; esac
  # A process just forked still shows its parent's command line until it
  # execs, so a live pid that is not recognised yet is given up to a second.
  for ((i = 0; i < 5; i++)); do
    ours "$1" "demo-link.sh supervise" && break
    kill -0 "$1" 2>/dev/null || return 1
    sleep 0.2
  done
  ours "$1" "demo-link.sh supervise" || return 1
  kill "$1" 2>/dev/null
  for ((i = 0; i < close_wait * 5; i++)); do
    kill -0 "$1" 2>/dev/null || break
    sleep 0.2
  done
  if kill -0 "$1" 2>/dev/null; then kill -9 "$1" 2>/dev/null; fi
  return 0
}

# shut_down [PID]: end the supervisor PID that on has started but that may not
# have written its state file yet, then the one in the state file and its
# Tailscale command; reset when a Funnel still shows, then assert closed.
# Returns 1 when it is still open.
shut_down() {
  local spid="" sdl="" tpid="" ended=0
  if stop_supervisor "${1:-}"; then ended=1; fi
  if [ -f "$state_file" ]; then { read -r spid sdl tpid <"$state_file"; } 2>/dev/null; fi
  if stop_supervisor "$spid"; then ended=1; fi
  if ours "$tpid" "tailscale funnel 8181"; then ended=1; end_pid "$tpid"; fi
  rm -f "$state_file"
  read_funnel
  if [ "$fstate" = shut ]; then # step 2: nothing to reset
    if [ "$ended" = 1 ]; then say "CLOSED. Tailscale shows no Funnel."; else say "already closed. Tailscale shows no Funnel."; fi
    return 0
  fi
  tailscale funnel reset >/dev/null 2>&1 # step 3: the reset, without asking
  say "a Funnel was still showing, so every Serve and Funnel"
  echo "  setting on this machine was reset."
  read_funnel
  if [ "$fstate" = shut ]; then # step 4: the closing assertion
    say "CLOSED. Tailscale shows no Funnel."
    return 0
  fi
  say "STILL OPEN after off and reset. Quit Tailscale now, then"
  echo "  run \"bash deploy/demo-link.sh status\"."
  return 1
}

# sweep: close a Funnel nothing should be holding, and drop a stale state file.
swept_closed=0
sweep() {
  local spid="" sdl="" tpid="" now
  read_funnel
  if [ -f "$state_file" ]; then { read -r spid sdl _ <"$state_file"; } 2>/dev/null; fi
  case $sdl in '' | 0* | *[!0-9]*) sdl=0 ;; esac
  now=$(date +%s)
  if [ "$fstate" = open ] || [ "$fholds" = 1 ]; then
    if [ ! -f "$state_file" ] || ! ours "$spid" "demo-link.sh supervise"; then
      say "found a Funnel open with nothing watching it. Closing it."
      swept_closed=1
      shut_down || exit 1
    elif [ "$now" -ge "$sdl" ]; then
      say "found a Funnel open past its time limit. Closing it."
      swept_closed=1
      shut_down || exit 1
    fi
  elif [ "$fstate" = shut ] && [ -f "$state_file" ] && ! ours "$spid" "demo-link.sh supervise"; then
    rm -f "$state_file"
  fi
}

# stopped: the TERM that shut_down sends the supervisor. shut_down owns the
# reset and the closing assertion, so none runs here.
tpid=""
sleeper=""
want_stop=0
stopped() {
  # A TERM before supervise knows the Tailscale pid cannot end that command, so
  # it is remembered and acted on as soon as the pid is known.
  if [ -z "$tpid" ]; then want_stop=1; return 0; fi
  [ -z "$sleeper" ] || kill "$sleeper" 2>/dev/null
  end_pid "$tpid"
  log "ended by off"
  exit 0
}

# supervise DEADLINE (internal): hold a foreground Funnel until DEADLINE, off
# or Tailscale ending it, then close it and confirm.
supervise() {
  local deadline=$1 n=0
  mkdir -p "$state_dir" 2>/dev/null
  trap '' HUP
  trap stopped TERM INT
  tailscale funnel 8181 </dev/null >"$out_file" 2>&1 &
  # LLS_DEMO_TEST_TERM_AT_START is for the tests only: it lands a TERM in the
  # window between starting the command and knowing its pid.
  [ "${LLS_DEMO_TEST_TERM_AT_START:-}" != yes ] || kill -TERM $$
  tpid=$!
  [ "$want_stop" = 0 ] || stopped
  if ! write_state "$$ $deadline $tpid"; then
    end_pid "$tpid"
    log "could not write the state file"
    exit 1
  fi
  while [ "$(date +%s)" -lt "$deadline" ]; do
    if ! kill -0 "$tpid" 2>/dev/null; then log "Tailscale ended the Funnel by itself"; break; fi
    sleep "$tick" &
    sleeper=$!
    wait "$sleeper"
  done
  trap '' TERM INT
  end_pid "$tpid"
  while :; do
    read_funnel
    [ "$fstate" != shut ] || break
    n=$((n + 1))
    log "close try $n: still showing, resetting"
    tailscale funnel reset >/dev/null 2>&1
    sleep "$tick"
  done
  # The state file is ours to remove only while its first field is still our pid.
  if [ -f "$state_file" ] && [ "$(awk '{ print $1 }' "$state_file" 2>/dev/null)" = "$$" ]; then rm -f "$state_file"; fi
  log "CLOSED"
  exit 0
}

# on: checks, then start the supervisor and wait for the Funnel.
spid=""
fail_on() {
  say "FAILED, $*"
  if shut_down "$spid"; then say "closed again."; fi
  exit 1
}
abort() {
  trap '' INT TERM HUP
  # A signal between the "nohup ... &" line and "spid=$!" finds spid empty; $!
  # then still names the child just forked (the trap runs after that command),
  # and shut_down waits for it to exec before it is recognised. $! is unset
  # when no job exists yet, which set -u rejects, so the guard is off here.
  set +u
  say "interrupted."
  if shut_down "${spid:-$!}"; then say "closed again."; fi
  exit 1
}
turn_on() {
  local spid_old="" i opened=0 sd addr
  if [ -f "$state_file" ]; then { read -r spid_old _ _ <"$state_file"; } 2>/dev/null; fi
  if ! check_all; then
    if ours "$spid_old" "demo-link.sh supervise"; then
      say "the earlier link is still open. Run \"bash deploy/demo-link.sh off\" to close it."
    fi
    say "not opened. Fix what is named above, then run on again."
    exit 1
  fi
  if ! mkdir -p "$state_dir" 2>/dev/null || ! : >>"$log_file" 2>/dev/null; then
    say "FAILED, cannot write in the state folder $state_dir. Nothing was opened."
    exit 1
  fi
  if [ -f "$state_file" ]; then { read -r spid_old _ _ <"$state_file"; } 2>/dev/null; fi
  if ours "$spid_old" "demo-link.sh supervise"; then shut_down || exit 1; fi
  trap abort INT TERM HUP
  local deadline=$(($(date +%s) + limit))
  rm -f "$out_file" # no Tailscale text of an earlier run
  nohup bash "$0" supervise "$deadline" </dev/null >>"$log_file" 2>&1 &
  spid=$!
  for ((i = 1; i <= open_wait; i++)); do
    sleep 1
    ours "$spid" "demo-link.sh supervise" || fail_on "the process that holds the link open stopped: $(tail -n 3 "$log_file" 2>/dev/null | tr '\n' ' ') Tailscale said: $({ tr '\n' ' ' <"$out_file"; } 2>/dev/null)"
    sd=""
    [ ! -f "$state_file" ] || sd=$(awk '{ print $1 }' "$state_file" 2>/dev/null)
    if [ "$sd" = "$spid" ]; then
      read_funnel
      if [ "$fstate" = open ]; then opened=1; break; fi
    fi
  done
  [ "$opened" = 1 ] || fail_on "the Funnel did not open within $open_wait seconds. Tailscale
    may be waiting for Funnel to be allowed on this tailnet. It said: $({ tr '\n' ' ' <"$out_file"; } 2>/dev/null)
    See docs/deploy.md, \"Show the pilot: the demo link\", first use."
  # Postcondition, in this run. L3: whether this must also see 127.0.0.1:8181 in
  # the Funnel status is decided once the Part C fixture is the real output.
  read_funnel
  [ "$fstate" = open ] || fail_on "the Funnel is not open after all."
  addr=$(address)
  [ -n "$addr" ] || fail_on "Tailscale gave no ts.net name for this machine."
  ours "$spid" "demo-link.sh supervise" || fail_on "the process that holds the link open stopped."
  [ "$(awk '{ print $1 }' "$state_file" 2>/dev/null)" = "$spid" ] || fail_on "the state file does not name the supervisor."
  trap - INT TERM HUP
  say "OPEN at $addr"
  say "the product page is ${addr}place/pizza"
  say "anyone with the address can reach the pilot."
  say "it closes by itself in $(((limit + 59) / 60)) minutes, and when this Mac or"
  echo "  Tailscale restarts."
  say "run \"bash deploy/demo-link.sh off\" when the demo ends."
  exit 0
}

show_status() {
  local spid="" sdl="" tpid="" now mins addr
  read_funnel
  case $fstate in
    open)
      if [ -f "$state_file" ]; then { read -r spid sdl _ <"$state_file"; } 2>/dev/null; fi
      case $sdl in '' | 0* | *[!0-9]*) sdl=0 ;; esac
      now=$(date +%s)
      mins=$(((sdl - now + 59) / 60))
      [ "$mins" -ge 0 ] || mins=0
      addr=$(address)
      say "OPEN at ${addr:-(no name)}, closes by itself in $mins minutes"
      exit 0 ;;
    shut) say "closed"; exit 0 ;;
    *) say "UNKNOWN, Tailscale did not answer: ${fraw:-no output}" | tr '\n' ' ' | cut -c1-300; echo; exit 1 ;;
  esac
}

case $cmd in
  supervise) supervise "$2" ;;
  on) sweep; turn_on ;;
  off) sweep; if [ "$swept_closed" = 1 ]; then exit 0; fi; shut_down; exit $? ;;
  status) sweep; show_status ;;
esac
