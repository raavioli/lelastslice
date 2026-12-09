#!/bin/bash
# Test for .claude/bin/lane-lock.sh (LLS-90). The lock lives in the worktree's
# own git dir (git rev-parse --git-dir), records kind, pid and start time, and
# a lock whose pid is dead is taken over atomically (mkdir of a takeover
# folder, the same claim deploy/preview.sh uses). A live holder is refused
# by name: kind, pid, start time, worktree.
# Run: bash .claude/bin/lane-lock.test.sh
set -uo pipefail
# run takes the foreground path when it can open /dev/tty, not only when
# stdin is a terminal. The signal cases below need the other path. A suite
# started on a terminal would otherwise take the foreground path for every
# run, and a signal sent to run alone would not be forwarded. Drop that
# terminal once and start this file again. The script tests allocate a pty
# of their own. python3 calls setsid so the new session has no controlling
# terminal.
if [ -z "${LANE_LOCK_TEST_NOTTY:-}" ] && { : </dev/tty; } 2>/dev/null; then
  export LANE_LOCK_TEST_NOTTY=1
  if ! command -v python3 >/dev/null 2>&1; then
    echo "FAIL  python3 is required to drop a controlling terminal for this suite" >&2
    exit 1
  fi
  exec python3 -c '
import os, sys
pid = os.fork()
if pid < 0:
    raise SystemExit("fork failed")
if pid == 0:
    os.setsid()
    os.execvp(sys.argv[1], sys.argv[1:])
_wpid, status = os.waitpid(pid, 0)
if os.WIFSIGNALED(status):
    raise SystemExit(128 + os.WTERMSIG(status))
raise SystemExit(os.WEXITSTATUS(status))
' "$BASH" "$0" "$@"
fi
here=$(cd "$(dirname "$0")" && pwd)
script="$here/lane-lock.sh"
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

[ -f "$script" ] || { echo "FAIL  lane-lock.sh is not there yet"; exit 1; }

tmp=$(mktemp -d "${TMPDIR:-/tmp}/lane-lock-test.XXXXXX")
tmp=$(cd "$tmp" && pwd -P)
sleepers=""
cleanup() {
  # shellcheck disable=SC2086
  kill $sleepers 2>/dev/null || true
  # shellcheck disable=SC2086
  wait $sleepers 2>/dev/null || true
  rm -rf "$tmp"
}
trap cleanup EXIT
# Started in this shell. A sleeper started inside $(...) never returns: the
# command substitution waits until the background sleep exits.
start_sleeper() {
  sleep 180 &
  sp=$!
  sleepers="$sleepers $sp"
}
make_dead() {
  sleep 0 &
  dead=$!
  wait "$dead"
}

git_() { git -c core.hooksPath=/dev/null -c user.email=t@example.com -c user.name=t -c commit.gpgsign=false "$@"; }
new_repo() { # <dir>
  mkdir -p "$1"
  git_ -C "$1" init -q -b main
  git_ -C "$1" commit -q --allow-empty -m base
}

# Physical git dir (absolute --git-dir) and the common git dir.
git_dir() { git -C "$1" rev-parse --path-format=absolute --git-dir; }
common_dir() { git -C "$1" rev-parse --path-format=absolute --git-common-dir; }
top_of() { CDPATH= cd -- "$(git -C "$1" rev-parse --show-toplevel)" && pwd -P; }

take() { bash "$script" take "$@"; }
show() { bash "$script" show "$@"; }
release() { bash "$script" release "$@"; }
lstart_of() {
  local raw=""
  if [ -r "/proc/$1/stat" ]; then
    raw=$(awk '{ sub(/^.*\) /, ""); print $20 }' "/proc/$1/stat" 2>/dev/null || true)
    case $raw in
      '' | *[!0-9]*) raw="" ;;
    esac
  fi
  if [ -z "$raw" ]; then
    raw=$(LC_ALL=C TZ=UTC ps -o lstart= -p "$1" 2>/dev/null | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' || true)
  fi
  printf '%s\n' "$raw"
}
# Wait until a background pid's command is sleep, so a helper child (take) is not taken for it.
wait_sleep_child() {  # <parent pid>
  local i=0 c
  while [ "$i" -lt 50 ]; do
    c=$(ps -ax -o pid=,ppid=,command= | awk -v p="$1" '$2 == p && $3 == "sleep" { print $1; exit }')
    if [ -n "$c" ]; then echo "$c"; return 0; fi
    i=$((i + 1))
    sleep 0.05
  done
  return 1
}

# names <text> <kind> <pid> <started> <worktree>
names() {
  local text=$1
  [[ "$text" == *"$2"* && "$text" == *"pid $3"* && "$text" == *"$4"* && "$text" == *"$5"* ]]
}

main="$tmp/main"
new_repo "$main"
git_ -C "$main" worktree add -q -b side "$tmp/wt"
wt="$tmp/wt"
main_top=$(top_of "$main")
wt_top=$(top_of "$wt")
main_git=$(git_dir "$main")
wt_git=$(git_dir "$wt")
main_common=$(common_dir "$main")
[ "$wt_git" != "$main_common" ] || { echo "FAIL  the fixture worktree has no git dir of its own"; exit 1; }
[ "$main_git" = "$main_common" ] || { echo "FAIL  the fixture main checkout git dir is not its common dir"; exit 1; }

# --- the lock folder is this worktree's own git dir -------------------------
start_sleeper
if take --kind ci-local --pid "$sp" --worktree "$wt" >/dev/null; then
  if [ -d "$wt_git/lls-lane.lock" ] && [ ! -d "$main_common/lls-lane.lock" ]; then
    pass "a linked worktree keeps its lock in its own git dir"
  else
    fail "a linked worktree keeps its lock in its own git dir (wt git $wt_git, common $main_common)"
  fi
else
  fail "a linked worktree keeps its lock in its own git dir (take failed)"
fi
# The recorded worktree is that checkout, and the main checkout is untouched.
got_wt=$(cat "$wt_git/lls-lane.lock/worktree" 2>/dev/null || true)
if [ "$got_wt" = "$wt_top" ]; then pass "the lock records the worktree it guards"
else fail "the lock records the worktree it guards (got ${got_wt:-nothing})"; fi
release --pid "$sp" --worktree "$wt" || fail "release of the worktree lock failed"

start_sleeper
if take --kind writer --pid "$sp" --worktree "$main" >/dev/null && [ -d "$main_git/lls-lane.lock" ]; then
  pass "the main checkout keeps its lock in its own git dir"
else
  fail "the main checkout keeps its lock in its own git dir"
fi
# A lock in the main checkout does not block the linked worktree.
if take --kind ci-local --pid "$$" --worktree "$wt" >/dev/null; then
  pass "a lock in the main checkout does not block another worktree"
else
  fail "a lock in the main checkout does not block another worktree"
fi
release --pid "$$" --worktree "$wt" || true
release --pid "$sp" --worktree "$main" || true

# --- records kind, pid and start time ---------------------------------------
start_sleeper
before=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if take --kind ci-local --pid "$sp" --worktree "$wt" >/dev/null; then
  kind=$(cat "$wt_git/lls-lane.lock/kind" 2>/dev/null || true)
  pid=$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)
  started=$(cat "$wt_git/lls-lane.lock/started" 2>/dev/null || true)
  after=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  if [ "$kind" = ci-local ] && [ "$pid" = "$sp" ] && [[ "$started" == 20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z ]] \
    && [[ ! "$started" < "$before" ]] && [[ ! "$started" > "$after" ]]; then
    pass "take records kind, pid and start time"
  else
    fail "take records kind, pid and start time (kind=$kind pid=$pid started=$started)"
  fi
else
  fail "take records kind, pid and start time (take failed)"
fi
got_lstart=$(sed 's/^[[:space:]]*//;s/[[:space:]]*$//' "$wt_git/lls-lane.lock/lstart" 2>/dev/null || true)
want_lstart=$(lstart_of "$sp")
if [ -n "$want_lstart" ] && [ "$got_lstart" = "$want_lstart" ]; then
  pass "take records the holder's process start time"
else
  fail "take records the holder's process start time (got ${got_lstart:-nothing})"
fi
if [ -r "/proc/$sp/stat" ]; then
  proc_start=$(awk '{ sub(/^.*\) /, ""); print $20 }' "/proc/$sp/stat" 2>/dev/null || true)
  if [ -n "$proc_start" ] && [ "$got_lstart" = "$proc_start" ]; then
    pass "take records the raw start field from /proc"
  else
    fail "take records the raw start field from /proc (got ${got_lstart:-nothing}, proc ${proc_start:-nothing})"
  fi
fi

# --- a live holder is refused and named -------------------------------------
err=$(take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && names "$err" ci-local "$sp" "$started" "$wt_top" \
  && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$sp" ]; then
  pass "a second take names the live holder and leaves the lock"
else
  fail "a second take names the live holder and leaves the lock (code $code: $err)"
fi
# show names the same live holder, four lines: kind, pid, started, worktree.
got=$(show --worktree "$wt" 2>/dev/null || true)
want=$(printf '%s\n%s\n%s\n%s' ci-local "$sp" "$started" "$wt_top")
if [ "$got" = "$want" ]; then pass "show names the live holder"
else fail "show names the live holder (got $(printf '%s' "$got" | tr '\n' ' '))"; fi
release --pid "$sp" --worktree "$wt" || true

# --- release removes the lock only when the pid is the holder ---------------
start_sleeper
take --kind writer --pid "$sp" --worktree "$wt" >/dev/null
release --pid "$$" --worktree "$wt" || true
if [ -d "$wt_git/lls-lane.lock" ] && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$sp" ]; then
  pass "release with another pid leaves the holder in place"
else
  fail "release with another pid leaves the holder in place"
fi
release --pid "$sp" --worktree "$wt" || true
if [ ! -e "$wt_git/lls-lane.lock" ]; then pass "release with the holder pid removes the lock"
else fail "release with the holder pid removes the lock"; fi
if [ -z "$(show --worktree "$wt" 2>/dev/null || true)" ]; then pass "show of a free worktree is empty"
else fail "show of a free worktree is empty"; fi

# --- a dead pid is taken over -----------------------------------------------
make_dead
mkdir -p "$wt_git/lls-lane.lock"
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
start_sleeper
if take --kind ci-local --pid "$sp" --worktree "$wt" >/dev/null \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$sp" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/kind")" = ci-local ] \
  && [ ! -e "$wt_git/lls-lane.lock.takeover" ]; then
  pass "a dead pid is taken over"
else
  fail "a dead pid is taken over (pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing))"
fi
release --pid "$sp" --worktree "$wt" || true
# A dead pid counts as free for show.
mkdir -p "$wt_git/lls-lane.lock"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
if [ -z "$(show --worktree "$wt" 2>/dev/null || true)" ]; then pass "show of a dead pid is empty"
else fail "show of a dead pid is empty"; fi
rm -rf "$wt_git/lls-lane.lock"

# A pid that is still running, but whose recorded process start time is not
# this process, was reused. It counts as dead: show is empty and take wins.
start_sleeper
mkdir -p "$wt_git/lls-lane.lock"
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' "$sp" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "Wed Jan  1 00:00:00 1999" >"$wt_git/lls-lane.lock/lstart"
reused=$sp
if [ -z "$(show --worktree "$wt" 2>/dev/null || true)" ] \
  && take --kind ci-local --pid "$$" --worktree "$wt" >/dev/null \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$$" ]; then
  pass "a live pid whose process start time differs counts as dead"
else
  fail "a live pid whose process start time differs counts as dead (show $(show --worktree "$wt" 2>/dev/null | tr '\n' ' ') pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing))"
fi
release --pid "$$" --worktree "$wt" || true
kill "$reused" 2>/dev/null || true

# The recorded start time is compared in a form that does not change with
# the caller's locale or time zone. A lock taken in one is still held in
# another: show names it, and take is refused.
start_sleeper
env -u LC_ALL LANG=C.UTF-8 TZ=Asia/Kolkata bash "$script" take --kind ci-local --pid "$sp" --worktree "$wt" >/dev/null
held_since=$(cat "$wt_git/lls-lane.lock/started")
want=$(printf '%s\n%s\n%s\n%s' ci-local "$sp" "$held_since" "$wt_top")
got=$(LC_ALL=fr_FR.UTF-8 TZ=UTC bash "$script" show --worktree "$wt" 2>/dev/null || true)
if [ "$got" = "$want" ]; then
  pass "show under another locale and time zone still names the holder"
else
  fail "show under another locale and time zone still names the holder (got $(printf '%s' "$got" | tr '\n' ' '))"
fi
err=$(LC_ALL=fr_FR.UTF-8 TZ=UTC bash "$script" take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$sp" ]; then
  pass "take under another locale and time zone is refused and the holder stays"
else
  fail "take under another locale and time zone is refused and the holder stays (code $code pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing): $err)"
fi
# A ps that fails must not make a live holder look dead.
badps="$tmp/badps"
rm -rf "$badps"
mkdir -p "$badps"
cat >"$badps/ps" << 'EOF'
#!/bin/bash
exit 1
EOF
chmod +x "$badps/ps"
got=$(PATH="$badps:$PATH" bash "$script" show --worktree "$wt" 2>/dev/null || true)
if [ "$got" = "$want" ]; then
  pass "show still names the holder when ps fails"
else
  fail "show still names the holder when ps fails (got $(printf '%s' "$got" | tr '\n' ' '))"
fi
err=$(PATH="$badps:$PATH" bash "$script" take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$sp" ]; then
  pass "take is refused when ps fails and the holder stays"
else
  fail "take is refused when ps fails and the holder stays (code $code pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing): $err)"
fi
release --pid "$sp" --worktree "$wt" || true
release --pid "$$" --worktree "$wt" || true
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# --- takeover is one starter at a time --------------------------------------
make_dead
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "$$" >"$wt_git/lls-lane.lock.takeover/pid"
err=$(take --kind writer --pid "$sp" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [[ "$err" == *"taking over"* ]] \
  && names "$err" ci-local "$dead" 2020-01-01T00:00:00Z "$wt_top" \
  && [ -d "$wt_git/lls-lane.lock" ] && [ -d "$wt_git/lls-lane.lock.takeover" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$dead" ]; then
  pass "a second takeover is refused while the first holds the takeover folder"
else
  fail "a second takeover is refused while the first holds the takeover folder (code $code: $err)"
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# A takeover folder whose pid is dead is removed, and the stale lock is taken.
make_dead
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock.takeover/pid"
start_sleeper
if take --kind writer --pid "$sp" --worktree "$wt" >/dev/null \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$sp" ] \
  && [ ! -e "$wt_git/lls-lane.lock.takeover" ]; then
  pass "a takeover folder with a dead pid is removed and the lock is taken"
else
  fail "a takeover folder with a dead pid is removed and the lock is taken"
fi
release --pid "$sp" --worktree "$wt" || true

# A takeover folder with no pid (a kill between mkdir and the pid write)
# is refused, not cleared. show prints nothing, because the lock's own pid
# is dead. The refusal names the takeover folder and the command that
# removes it, so the wedge is not reported as a holder.
takeover_q=$(printf '%q' "$wt_git/lls-lane.lock.takeover")
no_pid_refusal() {  # <label> <err> <code>
  local label=$1 err=$2 code=$3 shown
  shown=$(show --worktree "$wt" 2>/dev/null || true)
  if [ "$code" = 1 ] && [ -z "$shown" ] \
    && [[ "$err" == *"no pid"* ]] \
    && [[ "$err" == *"rm -rf $takeover_q"* ]] \
    && [ -d "$wt_git/lls-lane.lock.takeover" ] \
    && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$dead" ]; then
    pass "$label"
  else
    fail "$label (code $code show [${shown:-empty}] pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing) takeover $( [ -d "$wt_git/lls-lane.lock.takeover" ] && echo kept || echo gone ): $err)"
  fi
}
# An old takeover folder with no pid file. An empty judged pid would match
# a fresh folder whose pid is not written yet, so it is not cleared.
make_dead
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
touch -t 202001010000 "$wt_git/lls-lane.lock.takeover"
err=$(take --kind ci-local --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [ ! -f "$wt_git/lls-lane.lock.takeover/pid" ]; then
  no_pid_refusal "an old takeover folder with no pid is refused and names the clear command" "$err" "$code"
else
  fail "an old takeover folder with no pid is refused and names the clear command (code $code pid file $( [ -f "$wt_git/lls-lane.lock.takeover/pid" ] && echo present || echo absent ): $err)"
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
# The same refusal when the pid file exists and is empty.
make_dead
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
: >"$wt_git/lls-lane.lock.takeover/pid"
touch -t 202001010000 "$wt_git/lls-lane.lock.takeover" "$wt_git/lls-lane.lock.takeover/pid"
err=$(take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
no_pid_refusal "a takeover folder with an empty pid is refused and names the clear command" "$err" "$code"
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# A fresh takeover folder with no pid: the same wedge, still inside the
# grace window, so it used to be reported as held. show is still empty.
make_dead
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
err=$(take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
no_pid_refusal "a fresh takeover folder with no pid names the folder and the clear command" "$err" "$code"
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# A young lock folder with no pid yet is a start in the middle of its mkdir.
mkdir -p "$wt_git/lls-lane.lock"
err=$(take --kind ci-local --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [[ "$err" == *"held by"* ]] && [ -d "$wt_git/lls-lane.lock" ] \
  && [ ! -f "$wt_git/lls-lane.lock/pid" ]; then
  pass "a young lock folder with no pid is refused and left alone"
else
  fail "a young lock folder with no pid is refused and left alone (code $code: $err)"
fi
rm -rf "$wt_git/lls-lane.lock"

# The same folder, once it is old, is left behind and is taken over.
mkdir -p "$wt_git/lls-lane.lock"
touch -t 202001010000 "$wt_git/lls-lane.lock"
start_sleeper
if take --kind writer --pid "$sp" --worktree "$wt" >/dev/null \
  && [ "$(cat "$wt_git/lls-lane.lock/pid")" = "$sp" ]; then
  pass "an old lock folder with no pid is taken over"
else
  fail "an old lock folder with no pid is taken over"
fi
release --pid "$sp" --worktree "$wt" || true

# Two takes at once: mkdir of the lock folder is the claim, so one wins.
start_sleeper
sp1=$sp
start_sleeper
sp2=$sp
take --kind ci-local --pid "$sp1" --worktree "$main" >/dev/null 2>&1 & p1=$!
take --kind writer --pid "$sp2" --worktree "$main" >/dev/null 2>&1 & p2=$!
wait "$p1"; c1=$?
wait "$p2"; c2=$?
wins=0
[ "$c1" = 0 ] && wins=$((wins + 1))
[ "$c2" = 0 ] && wins=$((wins + 1))
held=$(cat "$main_git/lls-lane.lock/pid" 2>/dev/null || true)
if [ "$wins" = 1 ] && { [ "$held" = "$sp1" ] || [ "$held" = "$sp2" ]; }; then
  pass "two takes at once: one wins the lock folder"
else
  fail "two takes at once: one wins the lock folder (wins $wins, held ${held:-none}, codes $c1 $c2)"
fi
release --pid "$held" --worktree "$main" || true

# The second check after the takeover folder is claimed. A stale lock is
# judged dead, then a live holder takes it before the stale folder is
# removed. The second take must refuse, and the live holder's pid and lock
# must survive. mkdir of the takeover folder blocks in a fake mkdir, which
# is the window.
make_dead
mkdir -p "$wt_git/lls-lane.lock"
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
start_sleeper
holder=$sp
holder_lstart=$(lstart_of "$holder")
start_sleeper
second=$sp
gate="$tmp/m1-gate"
rm -rf "$gate"
mkdir -p "$gate"
wrap="$tmp/m1-wrap"
rm -rf "$wrap"
mkdir -p "$wrap"
cat >"$wrap/mkdir" << EOF
#!/bin/bash
if [ "\${1:-}" = "$wt_git/lls-lane.lock.takeover" ]; then
  /bin/mkdir "\$1" || exit \$?
  : > "$gate/ready"
  i=0
  while [ ! -f "$gate/go" ]; do
    i=\$((i + 1))
    [ "\$i" -gt 200 ] && exit 1
    sleep 0.05
  done
  exit 0
fi
exec /bin/mkdir "\$@"
EOF
chmod +x "$wrap/mkdir"
PATH="$wrap:$PATH" bash "$script" take --kind writer --pid "$second" --worktree "$wt" >"$tmp/m1.out" 2>"$tmp/m1.err" &
tp=$!
sleepers="$sleepers $tp"
i=0
while [ "$i" -lt 40 ]; do
  [ -f "$gate/ready" ] && break
  kill -0 "$tp" 2>/dev/null || break
  i=$((i + 1))
  sleep 0.05
done
printf '%s\n' writer >"$wt_git/lls-lane.lock/kind"
printf '%s\n' "$holder" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' 2024-06-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "$holder_lstart" >"$wt_git/lls-lane.lock/lstart"
: >"$gate/go"
m1_code=0
wait "$tp" || m1_code=$?
m1_err=$(cat "$tmp/m1.err" 2>/dev/null || true)
if [ -f "$gate/ready" ] && [ "$m1_code" = 1 ] \
  && names "$m1_err" writer "$holder" 2024-06-01T00:00:00Z "$wt_top" \
  && [ -d "$wt_git/lls-lane.lock" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$holder" ] \
  && [ ! -e "$wt_git/lls-lane.lock.takeover" ]; then
  pass "a take that loses the race to a live holder leaves that holder in place"
else
  fail "a take that loses the race to a live holder leaves that holder in place (ready ${gate}/ready code $m1_code pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing): $m1_err)"
fi
release --pid "$holder" --worktree "$wt" || true
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover" "$wt_git"/lls-lane.lock.takeover.dead.*

# After a dead takeover folder is moved aside, its pid must still be the dead
# pid that was judged. A fake mv writes a live pid first, which is a folder
# recreated at that path. The live pid is put back and the take refuses.
make_dead
start_sleeper
live_pid=$sp
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock.takeover/pid"
mvwrap="$tmp/mv-wrap"
rm -rf "$mvwrap"
mkdir -p "$mvwrap"
cat >"$mvwrap/mv" << EOF
#!/bin/bash
if [ "\${1:-}" = "$wt_git/lls-lane.lock.takeover" ]; then
  printf '%s\n' "$live_pid" > "\$1/pid"
fi
exec /bin/mv "\$@"
EOF
chmod +x "$mvwrap/mv"
err=$(PATH="$mvwrap:$PATH" take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 1 ] && [[ "$err" == *"replaced"* ]] \
  && [ -d "$wt_git/lls-lane.lock.takeover" ] \
  && [ "$(cat "$wt_git/lls-lane.lock.takeover/pid" 2>/dev/null || true)" = "$live_pid" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$dead" ]; then
  pass "a takeover folder replaced during the clear is put back and the take is refused"
else
  fail "a takeover folder replaced during the clear is put back and the take is refused (code $code pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing) takeover $(cat "$wt_git/lls-lane.lock.takeover/pid" 2>/dev/null || echo missing): $err)"
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover" "$wt_git"/lls-lane.lock.takeover.dead.*

# A third start can create the takeover path after this one moves the stale
# folder aside. Putting the moved folder back with mv would nest it inside
# that new folder. The third start's folder must stay as it is.
make_dead
start_sleeper
third=$sp
start_sleeper
live_pid=$sp
mkdir -p "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock/pid"
printf '%s\n' ci-local >"$wt_git/lls-lane.lock/kind"
printf '%s\n' 2020-01-01T00:00:00Z >"$wt_git/lls-lane.lock/started"
printf '%s\n' "$wt_top" >"$wt_git/lls-lane.lock/worktree"
printf '%s\n' "$dead" >"$wt_git/lls-lane.lock.takeover/pid"
nestwrap="$tmp/mv-nest"
rm -rf "$nestwrap"
mkdir -p "$nestwrap"
cat >"$nestwrap/mv" << EOF
#!/bin/bash
if [ "\${1:-}" = "$wt_git/lls-lane.lock.takeover" ]; then
  printf '%s\n' "$live_pid" > "\$1/pid"
  /bin/mv "\$@" || exit \$?
  /bin/mkdir "$wt_git/lls-lane.lock.takeover" || exit \$?
  printf '%s\n' "$third" > "$wt_git/lls-lane.lock.takeover/pid"
  exit 0
fi
exec /bin/mv "\$@"
EOF
chmod +x "$nestwrap/mv"
err=$(PATH="$nestwrap:$PATH" take --kind writer --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
nested=$(find "$wt_git/lls-lane.lock.takeover" -mindepth 1 -type d 2>/dev/null | head -n 1)
if [ "$code" = 1 ] && [[ "$err" == *"replaced"* ]] \
  && [ "$(cat "$wt_git/lls-lane.lock.takeover/pid" 2>/dev/null || true)" = "$third" ] \
  && [ -z "$nested" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$dead" ]; then
  pass "a takeover folder put back does not nest into a third start"
else
  fail "a takeover folder put back does not nest into a third start (code $code pid $(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || echo missing) takeover $(cat "$wt_git/lls-lane.lock.takeover/pid" 2>/dev/null || echo missing) nested ${nested:-no}: $err)"
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover" "$wt_git"/lls-lane.lock.takeover.dead.*

# Not inside a git worktree is its own exit code. A missing directory is not
# that case.
mkdir -p "$tmp/not-a-repo"
err=$(show --worktree "$tmp/not-a-repo" 2>&1) && code=0 || code=$?
if [ "$code" = 4 ] && [[ "$err" == *"not inside a git worktree"* ]]; then
  pass "show of a folder that is not a git worktree exits 4"
else
  fail "show of a folder that is not a git worktree exits 4 (code $code: $err)"
fi
err=$(take --kind writer --pid "$$" --worktree "$tmp/not-a-repo" 2>&1) && code=0 || code=$?
if [ "$code" = 4 ] && [ ! -e "$tmp/not-a-repo/lls-lane.lock" ]; then
  pass "take of a folder that is not a git worktree exits 4"
else
  fail "take of a folder that is not a git worktree exits 4 (code $code: $err)"
fi

# --- run: the way to launch a writer that is not run-agent.sh ---------------
start_sleeper
take --kind ci-local --pid "$sp" --worktree "$wt" >/dev/null
held_since=$(cat "$wt_git/lls-lane.lock/started")
run_marker="$tmp/run-marker"
rm -f "$run_marker"
err=$(bash "$script" run --kind writer --worktree "$wt" -- bash -c 'printf x > "$1"' _ "$run_marker" 2>&1) && code=0 || code=$?
if [ "$code" = 3 ] && names "$err" ci-local "$sp" "$held_since" "$wt_top" \
  && [ ! -e "$run_marker" ] \
  && [ "$(cat "$wt_git/lls-lane.lock/pid" 2>/dev/null || true)" = "$sp" ]; then
  pass "run refuses while ci-local holds the lane and does not run the command"
else
  fail "run refuses while ci-local holds the lane and does not run the command (code $code marker $( [ -e "$run_marker" ] && echo yes || echo no ): $err)"
fi
release --pid "$sp" --worktree "$wt" || true

holddir="$tmp/hold"
rm -rf "$holddir"
mkdir -p "$holddir"
cat >"$tmp/hold-check.sh" << 'EOF'
#!/bin/bash
gd=$1
out=$2
printf '%s\n' "$PPID" > "$out/ppid"
cat "$gd/lls-lane.lock/pid" > "$out/lockpid"
cat "$gd/lls-lane.lock/kind" > "$out/kind"
test -d "$gd/lls-lane.lock"
EOF
if bash "$script" run --kind writer --worktree "$wt" -- bash "$tmp/hold-check.sh" "$wt_git" "$holddir" \
  && [ "$(cat "$holddir/ppid")" = "$(cat "$holddir/lockpid")" ] \
  && [ "$(cat "$holddir/kind")" = writer ] \
  && [ ! -e "$wt_git/lls-lane.lock" ]; then
  pass "run takes the lane with its own pid and releases it when the command exits"
else
  fail "run takes the lane with its own pid and releases it when the command exits (ppid $(cat "$holddir/ppid" 2>/dev/null || echo missing) lock $(cat "$holddir/lockpid" 2>/dev/null || echo missing) kind $(cat "$holddir/kind" 2>/dev/null || echo missing) left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ))"
fi

code=0
bash "$script" run --kind writer --worktree "$wt" -- bash -c 'exit 9' >/dev/null 2>&1 || code=$?
if [ "$code" = 9 ] && [ ! -e "$wt_git/lls-lane.lock" ]; then
  pass "run returns the command's exit code and releases the lane"
else
  fail "run returns the command's exit code and releases the lane (code $code left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ))"
fi
# Exit 2 from the command is the command's status. The lane refusal is 3,
# so the two are not the same code.
code=0
bash "$script" run --kind writer --worktree "$wt" -- bash -c 'exit 2' >/dev/null 2>&1 || code=$?
if [ "$code" = 2 ] && [ ! -e "$wt_git/lls-lane.lock" ]; then
  pass "run returns a command exit of 2, which is not the lane refusal"
else
  fail "run returns a command exit of 2, which is not the lane refusal (code $code left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ))"
fi
# The command reads the stdin of run. A redirect into run reaches it.
printf 'brief-line\n' >"$tmp/brief.txt"
stdin_out=$(bash "$script" run --kind writer --worktree "$wt" -- cat <"$tmp/brief.txt" 2>"$tmp/stdin.err") && stdin_code=0 || stdin_code=$?
if [ "$stdin_code" = 0 ] && [ "$stdin_out" = "brief-line" ] && [ ! -e "$wt_git/lls-lane.lock" ]; then
  pass "stdin of run reaches the command"
else
  fail "stdin of run reaches the command (code $stdin_code out $(printf '%s' "$stdin_out" | tr '\n' ' ') err $(tr '\n' ' ' <"$tmp/stdin.err"))"
fi

# No controlling terminal here, so run keeps the command in its own
# process group. A suite started on a terminal drops that terminal at
# the top of this file, and these runs stay on this path.
bash "$script" run --kind writer --worktree "$wt" -- sleep 180 >"$tmp/kill.out" 2>"$tmp/kill.err" </dev/null &
rp=$!
sleepers="$sleepers $rp"
if child=$(wait_sleep_child "$rp"); then
  kill -TERM "$child" 2>/dev/null || true
  kill_code=0
  wait "$rp" || kill_code=$?
  if [ "$kill_code" = 143 ] && [ ! -e "$wt_git/lls-lane.lock" ]; then
    pass "a killed command still releases the lane and its exit code is returned"
  else
    fail "a killed command still releases the lane and its exit code is returned (code $kill_code left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ))"
  fi
else
  fail "a killed command still releases the lane and its exit code is returned (the command never started)"
  kill -TERM "$rp" 2>/dev/null || true
  wait "$rp" 2>/dev/null || true
fi

bash "$script" run --kind writer --worktree "$wt" -- sleep 180 >"$tmp/sig.out" 2>"$tmp/sig.err" </dev/null &
rp=$!
sleepers="$sleepers $rp"
if child=$(wait_sleep_child "$rp"); then
  kill -TERM "$rp" 2>/dev/null || true
  wait "$rp" 2>/dev/null || true
  if [ ! -e "$wt_git/lls-lane.lock" ] && ! kill -0 "$child" 2>/dev/null; then
    pass "a signal to run releases the lane and stops the command"
  else
    fail "a signal to run releases the lane and stops the command (left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ) child $(kill -0 "$child" 2>/dev/null && echo alive || echo dead))"
    kill -TERM "$child" 2>/dev/null || true
  fi
else
  fail "a signal to run releases the lane and stops the command (the command never started)"
  kill -TERM "$rp" 2>/dev/null || true
  wait "$rp" 2>/dev/null || true
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# SIGINT to run, with a bash child that does not ignore the signal. The child
# must die, and run exits 130. Job control in this shell so the background
# run receives SIGINT.
int_dir="$tmp/int-child"
rm -rf "$int_dir"
mkdir -p "$int_dir"
cat >"$int_dir/child.sh" << 'EOF'
#!/bin/bash
echo $$ > "$1"
echo ready > "$2"
while :; do sleep 0.5; done
EOF
chmod +x "$int_dir/child.sh"
set -m
bash "$script" run --kind writer --worktree "$wt" -- bash "$int_dir/child.sh" "$int_dir/pid" "$int_dir/ready" >"$tmp/int.out" 2>"$tmp/int.err" </dev/null &
rp=$!
sleepers="$sleepers $rp"
i=0
while [ ! -f "$int_dir/ready" ] && [ "$i" -lt 40 ]; do
  i=$((i + 1))
  sleep 0.05
done
int_child=$(cat "$int_dir/pid" 2>/dev/null || echo 0)
sleepers="$sleepers $int_child"
if [ -f "$int_dir/ready" ]; then
  kill -INT "$rp" 2>/dev/null || true
  i=0
  while kill -0 "$rp" 2>/dev/null && [ "$i" -lt 30 ]; do
    i=$((i + 1))
    sleep 0.1
  done
  if kill -0 "$rp" 2>/dev/null; then
    kill -KILL "$rp" "$int_child" 2>/dev/null || true
    pkill -KILL -P "$int_child" 2>/dev/null || true
    wait "$rp" 2>/dev/null || true
    fail "SIGINT to run stops a bash child and exits 130 (run did not exit)"
  else
    int_code=0
    wait "$rp" || int_code=$?
    if [ "$int_code" = 130 ] && ! kill -0 "$int_child" 2>/dev/null && [ ! -e "$wt_git/lls-lane.lock" ]; then
      pass "SIGINT to run stops a bash child and exits 130"
    else
      fail "SIGINT to run stops a bash child and exits 130 (code $int_code child $(kill -0 "$int_child" 2>/dev/null && echo alive || echo dead) left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ))"
    fi
  fi
else
  fail "SIGINT to run stops a bash child and exits 130 (the command never started)"
  kill -KILL "$rp" 2>/dev/null || true
  wait "$rp" 2>/dev/null || true
fi
kill -KILL "$int_child" 2>/dev/null || true
pkill -KILL -P "$int_child" 2>/dev/null || true
set +m

# A child that traps TERM and exits slowly keeps the lock until it has exited.
# run then exits 143.
term_dir="$tmp/term-child"
rm -rf "$term_dir"
mkdir -p "$term_dir"
cat >"$term_dir/child.sh" << 'EOF'
#!/bin/bash
echo $$ > "$1/pid"
echo ready > "$1/ready"
trap 'echo in > "$1/in"; sleep 2; echo out > "$1/out"; exit 0' TERM
while :; do sleep 30; done
EOF
chmod +x "$term_dir/child.sh"
set -m
bash "$script" run --kind writer --worktree "$wt" -- bash "$term_dir/child.sh" "$term_dir" >"$tmp/term.out" 2>"$tmp/term.err" </dev/null &
rp=$!
sleepers="$sleepers $rp"
i=0
while [ ! -f "$term_dir/ready" ] && [ "$i" -lt 40 ]; do
  i=$((i + 1))
  sleep 0.05
done
term_child=$(cat "$term_dir/pid" 2>/dev/null || echo 0)
sleepers="$sleepers $term_child"
if [ -f "$term_dir/ready" ]; then
  kill -TERM "$rp" 2>/dev/null || true
  saw_lock=0
  i=0
  while [ "$i" -lt 50 ]; do
    if [ -f "$term_dir/in" ] && [ ! -f "$term_dir/out" ]; then
      if [ -d "$wt_git/lls-lane.lock" ] && kill -0 "$term_child" 2>/dev/null; then
        saw_lock=1
      fi
      break
    fi
    if [ -f "$term_dir/out" ]; then break; fi
    i=$((i + 1))
    sleep 0.05
  done
  i=0
  while kill -0 "$rp" 2>/dev/null && [ "$i" -lt 50 ]; do
    i=$((i + 1))
    sleep 0.1
  done
  if kill -0 "$rp" 2>/dev/null; then
    kill -KILL "$rp" "$term_child" 2>/dev/null || true
    pkill -KILL -P "$term_child" 2>/dev/null || true
    wait "$rp" 2>/dev/null || true
    fail "a child that is slow to exit on TERM keeps the lock until it exits (run did not exit)"
  else
    term_code=0
    wait "$rp" || term_code=$?
    if [ "$saw_lock" = 1 ] && [ "$term_code" = 143 ] && [ -f "$term_dir/out" ] \
      && [ ! -e "$wt_git/lls-lane.lock" ] && ! kill -0 "$term_child" 2>/dev/null; then
      pass "a child that is slow to exit on TERM keeps the lock until it exits"
    else
      fail "a child that is slow to exit on TERM keeps the lock until it exits (saw_lock $saw_lock code $term_code out $( [ -f "$term_dir/out" ] && echo yes || echo no ) in $( [ -f "$term_dir/in" ] && echo yes || echo no ) left $( [ -e "$wt_git/lls-lane.lock" ] && echo yes || echo no ) child $(kill -0 "$term_child" 2>/dev/null && echo alive || echo dead))"
    fi
  fi
else
  fail "a child that is slow to exit on TERM keeps the lock until it exits (the command never started)"
  kill -KILL "$rp" 2>/dev/null || true
  wait "$rp" 2>/dev/null || true
fi
kill -KILL "$term_child" 2>/dev/null || true
pkill -KILL -P "$term_child" 2>/dev/null || true
set +m
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# On a terminal, run must not put the command in a background process
# group. That group is stopped by SIGTTIN when it reads the terminal, and
# run then waits with the lock held. script gives the command a terminal.
# The read times out, the command finishes, and the lock is gone.
kill_tree() {  # <pid>
  local c
  while read -r c; do
    [ -n "$c" ] || continue
    kill_tree "$c"
  done < <(ps -ax -o pid=,ppid= | awk -v p="$1" '$2 == p { print $1 }')
  kill -KILL "$1" 2>/dev/null || true
}
pty_states() {  # <pid>
  local c
  ps -ax -o pid=,ppid=,stat=,command= | awk -v p="$1" '$1 == p || $2 == p { print }'
  while read -r c; do
    [ -n "$c" ] || continue
    pty_states "$c"
  done < <(ps -ax -o pid=,ppid= | awk -v p="$1" '$2 == p { print $1 }')
}
rm -f "$tmp/pty-held" "$tmp/pty-tty" "$tmp/pty-read" "$tmp/pty-marker"
cat >"$tmp/pty-read.sh" << 'EOF'
#!/bin/bash
gd=$1
if [ -d "$gd/lls-lane.lock" ]; then printf held > "$2"; else printf free > "$2"; fi
if [ -t 0 ]; then printf tty > "$3"; else printf notty > "$3"; fi
read -t 2 x
printf '%s' "$?" > "$4"
printf finished > "$5"
EOF
chmod +x "$tmp/pty-read.sh"
cat >"$tmp/pty-cmd.sh" << EOF
#!/bin/bash
exec bash "$script" run --kind writer --worktree "$wt" -- bash "$tmp/pty-read.sh" "$wt_git" "$tmp/pty-held" "$tmp/pty-tty" "$tmp/pty-read" "$tmp/pty-marker"
EOF
chmod +x "$tmp/pty-cmd.sh"
if ! command -v script >/dev/null; then
  fail "a command that reads a terminal finishes and the lock is released (script is not installed)"
else
  if script --version >/dev/null 2>&1; then
    script -q -e -c "$(printf '%q' "$tmp/pty-cmd.sh")" "$tmp/pty.ts" >"$tmp/pty.out" 2>"$tmp/pty.err" &
  else
    script -q "$tmp/pty.ts" "$tmp/pty-cmd.sh" >"$tmp/pty.out" 2>"$tmp/pty.err" &
  fi
  rp=$!
  sleepers="$sleepers $rp"
  i=0
  while kill -0 "$rp" 2>/dev/null && [ "$i" -lt 70 ]; do
    i=$((i + 1))
    sleep 0.1
  done
  if kill -0 "$rp" 2>/dev/null; then
    states=$(pty_states "$rp" 2>/dev/null | tr '\n' ';')
    lock_left=$( [ -e "$wt_git/lls-lane.lock" ] && echo held || echo free )
    kill_tree "$rp"
    wait "$rp" 2>/dev/null || true
    rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
    fail "a command that reads a terminal finishes and the lock is released (still running after 7s held $(cat "$tmp/pty-held" 2>/dev/null || echo missing) tty $(cat "$tmp/pty-tty" 2>/dev/null || echo missing) marker $(cat "$tmp/pty-marker" 2>/dev/null || echo missing) lock $lock_left states ${states:-none})"
  else
    pty_code=0
    wait "$rp" || pty_code=$?
    read_st=$(cat "$tmp/pty-read" 2>/dev/null || echo missing)
    # The read returned. bash 3.2 reports a timeout as 1. A newer bash
    # reports a status above 128. A stop never writes this file.
    if [ "$pty_code" = 0 ] \
      && [ "$(cat "$tmp/pty-held" 2>/dev/null || echo missing)" = held ] \
      && [ "$(cat "$tmp/pty-tty" 2>/dev/null || echo missing)" = tty ] \
      && [ -n "$read_st" ] && [ "$read_st" != missing ] \
      && [ "$(cat "$tmp/pty-marker" 2>/dev/null || echo missing)" = finished ] \
      && [ ! -e "$wt_git/lls-lane.lock" ]; then
      pass "a command that reads a terminal finishes and the lock is released"
    else
      fail "a command that reads a terminal finishes and the lock is released (code $pty_code held $(cat "$tmp/pty-held" 2>/dev/null || echo missing) tty $(cat "$tmp/pty-tty" 2>/dev/null || echo missing) read $read_st marker $(cat "$tmp/pty-marker" 2>/dev/null || echo missing) lock $( [ -e "$wt_git/lls-lane.lock" ] && echo held || echo free ))"
    fi
  fi
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# stdin is not the terminal here: the wrapper redirects it from /dev/null.
# script still gives run a controlling terminal. A command that reads
# /dev/tty must stay in the foreground and release the lock. In a
# background process group that read stops the command, and the lock is
# still held when the wait ends. Opening /dev/tty does not stop the
# command; the read does. The open flag shows the terminal was there.
# bash 3.2 can return from read -t on that redirect at once, with status
# 1, so the proof is that the read returned and the lock is gone.
rm -f "$tmp/pty-devtty-held" "$tmp/pty-devtty-stdin" "$tmp/pty-devtty-open" "$tmp/pty-devtty-read" "$tmp/pty-devtty-marker"
cat >"$tmp/pty-devtty-read.sh" << 'EOF'
#!/bin/bash
gd=$1
if [ -d "$gd/lls-lane.lock" ]; then printf held > "$2"; else printf free > "$2"; fi
if [ -t 0 ]; then printf tty > "$3"; else printf notty > "$3"; fi
if { : </dev/tty; } 2>/dev/null; then printf open > "$4"; else printf closed > "$4"; fi
read -t 3 x < /dev/tty
printf '%s' "$?" > "$5"
printf finished > "$6"
EOF
chmod +x "$tmp/pty-devtty-read.sh"
cat >"$tmp/pty-devtty-cmd.sh" << EOF
#!/bin/bash
exec bash "$script" run --kind writer --worktree "$wt" -- bash "$tmp/pty-devtty-read.sh" "$wt_git" "$tmp/pty-devtty-held" "$tmp/pty-devtty-stdin" "$tmp/pty-devtty-open" "$tmp/pty-devtty-read" "$tmp/pty-devtty-marker" </dev/null
EOF
chmod +x "$tmp/pty-devtty-cmd.sh"
devtty_name="a command that reads the controlling terminal with stdin redirected finishes and the lock is released"
if ! command -v script >/dev/null; then
  fail "$devtty_name (script is not installed)"
else
  if script --version >/dev/null 2>&1; then
    script -q -e -c "$(printf '%q' "$tmp/pty-devtty-cmd.sh")" "$tmp/pty-devtty.ts" >"$tmp/pty-devtty.out" 2>"$tmp/pty-devtty.err" &
  else
    script -q "$tmp/pty-devtty.ts" "$tmp/pty-devtty-cmd.sh" >"$tmp/pty-devtty.out" 2>"$tmp/pty-devtty.err" &
  fi
  rp=$!
  sleepers="$sleepers $rp"
  i=0
  while kill -0 "$rp" 2>/dev/null && [ "$i" -lt 80 ]; do
    i=$((i + 1))
    sleep 0.1
  done
  if kill -0 "$rp" 2>/dev/null; then
    states=$(pty_states "$rp" 2>/dev/null | tr '\n' ';')
    lock_left=$( [ -e "$wt_git/lls-lane.lock" ] && echo held || echo free )
    kill_tree "$rp"
    wait "$rp" 2>/dev/null || true
    rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"
    fail "$devtty_name (still running after 8s held $(cat "$tmp/pty-devtty-held" 2>/dev/null || echo missing) stdin $(cat "$tmp/pty-devtty-stdin" 2>/dev/null || echo missing) open $(cat "$tmp/pty-devtty-open" 2>/dev/null || echo missing) marker $(cat "$tmp/pty-devtty-marker" 2>/dev/null || echo missing) lock $lock_left states ${states:-none})"
  else
    pty_code=0
    wait "$rp" || pty_code=$?
    read_st=$(cat "$tmp/pty-devtty-read" 2>/dev/null || echo missing)
    # The read returned, so it was not stopped. A stop never writes this
    # file. bash 3.2 reports a timeout as 1, and on a fresh /dev/tty
    # redirect it can do that at once. A newer bash may report a status
    # above 128 after the timeout. The open flag shows the terminal was
    # there, so this is not a failure to open /dev/tty.
    if [ "$pty_code" = 0 ] \
      && [ "$(cat "$tmp/pty-devtty-held" 2>/dev/null || echo missing)" = held ] \
      && [ "$(cat "$tmp/pty-devtty-stdin" 2>/dev/null || echo missing)" = notty ] \
      && [ "$(cat "$tmp/pty-devtty-open" 2>/dev/null || echo missing)" = open ] \
      && [ -n "$read_st" ] && [ "$read_st" != missing ] \
      && [ "$(cat "$tmp/pty-devtty-marker" 2>/dev/null || echo missing)" = finished ] \
      && [ ! -e "$wt_git/lls-lane.lock" ]; then
      pass "$devtty_name"
    else
      fail "$devtty_name (code $pty_code held $(cat "$tmp/pty-devtty-held" 2>/dev/null || echo missing) stdin $(cat "$tmp/pty-devtty-stdin" 2>/dev/null || echo missing) open $(cat "$tmp/pty-devtty-open" 2>/dev/null || echo missing) read $read_st marker $(cat "$tmp/pty-devtty-marker" 2>/dev/null || echo missing) lock $( [ -e "$wt_git/lls-lane.lock" ] && echo held || echo free ))"
    fi
  fi
fi
rm -rf "$wt_git/lls-lane.lock" "$wt_git/lls-lane.lock.takeover"

# A kind that is neither ci-local nor writer is refused, and no lock is left.
err=$(take --kind other --pid "$$" --worktree "$wt" 2>&1) && code=0 || code=$?
if [ "$code" = 2 ] && [ ! -e "$wt_git/lls-lane.lock" ]; then
  pass "a kind other than ci-local or writer is refused"
else
  fail "a kind other than ci-local or writer is refused (code $code: $err)"
fi

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
