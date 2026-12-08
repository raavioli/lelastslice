#!/bin/bash
# Lane lock (LLS-90): one ci-local run or one writing run-agent.sh per
# worktree at a time. The lock folder is <git dir>/lls-lane.lock. The git
# dir is this worktree's own, from git rev-parse --git-dir (asked in its
# absolute form, because a main checkout answers ".git", and that relative
# answer would follow the caller's current directory). A linked worktree
# therefore does not share its lock with the main checkout or with another
# worktree.
#
#   lane-lock.sh take --kind ci-local|writer [--pid N] [--worktree DIR]
#   lane-lock.sh release [--pid N] [--worktree DIR]
#   lane-lock.sh show [--worktree DIR]
#   lane-lock.sh run --kind writer --worktree DIR -- COMMAND ARGS...
#
# take writes kind, pid, the time the lock was taken, the holder's process
# start time and the worktree path. The start time is field 22 of
# /proc/PID/stat on Linux, and otherwise ps -o lstart= in the C locale and
# UTC, so a different locale or time zone does not change it. When that
# start time cannot be read, a live pid still counts as the holder. mkdir
# of the lock folder is the claim. A lock whose pid is dead, or whose pid
# is alive but whose process start time is not the one recorded here (the
# pid was reused), is taken over the same way deploy/preview.sh takes over
# a stale preview lock: mkdir of a takeover folder, one starter at a time,
# then the stale folder is replaced. A takeover folder with no pid is
# refused, not cleared: an empty pid matches a fresh folder whose pid is
# not written yet. The refusal names that folder and the command that
# removes it. The pid is written into the takeover folder before the
# process start time, so that window is one write. A live holder makes
# take exit 1 and name it: kind, pid, start time, worktree. release removes
# the folder only when the recorded pid is this pid. show prints four lines
# (kind, pid, start time, worktree) for a live holder and prints nothing
# when the lock is free or the holder is dead. A path that is not inside a
# git worktree exits 4.
#
# run is the way to launch any writer that is not run-agent.sh. It takes the
# lock for DIR with its own pid as the holder, runs COMMAND, and returns the
# command's exit code. The lock stays until COMMAND has exited. On SIGINT,
# SIGTERM or SIGHUP, run forwards the signal when COMMAND is in its own
# process group, waits until COMMAND has exited, then exits with 128 plus
# the signal number, and only then releases the lock. When this process has
# a controlling terminal, COMMAND runs in the foreground in run's process
# group, with no job control. Ctrl+C reaches COMMAND directly. A signal
# sent to run alone is not forwarded. This shell runs its trap only after
# COMMAND has exited, so the lock stays until that exit. When this process
# has no controlling terminal, COMMAND has its own process group, so a kill
# aimed at run's process group does not reach COMMAND. A child which forks
# a daemon and exits releases the lock early, while the daemon is still
# running. While a live holder has the lane, run exits 3 and names that
# holder. An exit status of 3 from COMMAND itself is passed on and can look
# like that refusal; the message on stderr tells them apart. The same is
# true of run-agent.sh: its lane refusal exits 3, and an exit status of 3
# from the runtime is passed on.
# A Cursor drafter or fix round:
#   lane-lock.sh run --kind writer --worktree DIR -- cursor-agent -p --trust --sandbox enabled --workspace DIR --output-format json
#
# The PreToolUse hook refuses Write, Edit and MultiEdit while ci-local holds
# the lane, and names the holder. A path that git ignores stays writable, so
# node_modules, target and scratch can be written during a ci-local run.
#
# A lock left behind is cleared by hand by removing both folders:
#   rm -rf "$(git rev-parse --git-dir)/lls-lane.lock" "$(git rev-parse --git-dir)/lls-lane.lock.takeover"
# Test: bash .claude/bin/lane-lock.test.sh
set -euo pipefail

# How long a folder may exist with no pid before it counts as left behind.
# A start writes its pid right after its mkdir, so a younger folder with no
# pid is a start in the middle of that, and is live.
GRACE=5

die() { echo "lane-lock: $*" >&2; exit 2; }
not_git() { echo "lane-lock: $*" >&2; exit 4; }  # // rule: not-a-worktree-exits-4

usage="usage: lane-lock.sh take --kind ci-local|writer [--pid PID] [--worktree DIR] | release [--pid PID] [--worktree DIR] | show [--worktree DIR] | run --kind writer --worktree DIR -- COMMAND ARGS..."
cmd=${1:-}
[ -n "$cmd" ] || die "$usage"
shift

pid=$$
pid_opt=0
wt=$PWD
kind=""
run_cmd=()
while [ $# -gt 0 ]; do
  case $1 in
    --kind)
      [ $# -ge 2 ] && [ -n "${2:-}" ] || die "--kind needs a value"
      kind=$2
      shift 2 ;;
    --pid)
      [ $# -ge 2 ] && [ -n "${2:-}" ] || die "--pid needs a value"
      pid=$2
      pid_opt=1
      shift 2 ;;
    --worktree)
      [ $# -ge 2 ] && [ -n "${2:-}" ] || die "--worktree needs a value"
      wt=$2
      shift 2 ;;
    --)
      [ "$cmd" = run ] || die "unknown option: --"
      shift
      run_cmd=("$@")
      break ;;
    *) die "unknown option: $1" ;;
  esac
done
case $pid in
  '' | *[!0-9]*) die "pid must be digits" ;;
esac
case $cmd in
  take)
    case $kind in
      ci-local | writer) ;;
      *) die "kind must be ci-local or writer" ;;
    esac ;;
  run)
    [ "$kind" = writer ] || die "run --kind must be writer"
    [ "$pid_opt" = 0 ] || die "run holds the lock with its own pid; do not pass --pid"
    [ "${#run_cmd[@]}" -gt 0 ] || die "run needs a command after --" ;;
  release | show)
    [ -z "$kind" ] || die "$cmd does not take --kind" ;;
  *) die "unknown command: $cmd" ;;
esac

[ -d "$wt" ] || die "$wt is not a directory"
top=$(git -C "$wt" rev-parse --show-toplevel 2>/dev/null) || not_git "$wt is not inside a git worktree"
wt_abs=$(CDPATH= cd -- "$top" && pwd -P) || die "$wt is not inside a git worktree"
# Absolute form of git rev-parse --git-dir. Not the common dir: a linked
# worktree has its own.
git_dir=$(git -C "$wt" rev-parse --path-format=absolute --git-dir) || die "no git dir"  # // rule: lock-in-own-git-dir
LOCK=$git_dir/lls-lane.lock

# mtime_of <folder>: its modification time in epoch seconds, digits only.
# GNU stat first: on GNU, stat -f is a filesystem report that exits 1 yet still
# prints. BSD stat rejects -c. Anything that is not all digits is no answer.
# Same helper as deploy/preview.sh.
mtime_of() {
  local m
  for m in "$(stat -c %Y "$1" 2>/dev/null || true)" "$(stat -f %m "$1" 2>/dev/null || true)"; do
    case $m in '' | *[!0-9]*) ;; *) echo "$m"; return 0 ;; esac
  done
  return 1
}
# age_of <folder>: seconds since it last changed; 0 when that cannot be read,
# so an unreadable folder counts as young (live) and is never taken over.
age_of() {
  local m now
  if ! m=$(mtime_of "$1"); then echo 0; return 0; fi
  now=$(date +%s)
  echo $((now - m))
}
# lstart_of <pid>: a start time that does not change with the locale or the
# time zone. On Linux this is field 22 of /proc/PID/stat (clock ticks since
# boot, the 20th field after the last ")" of the command name), which does
# not drift. Otherwise it is ps -o lstart= in the C locale and UTC. Empty
# when neither can say.
lstart_of() {
  local raw=""
  if [ -r "/proc/$1/stat" ]; then  # // rule: lstart-prefers-proc
    raw=$(awk '{ sub(/^.*\) /, ""); print $20 }' "/proc/$1/stat" 2>/dev/null || true)
    case $raw in
      '' | *[!0-9]*) raw="" ;;
    esac
  fi
  if [ -z "$raw" ]; then
    # ps fails when the pid is already gone. The empty answer is the result,
    # and it must not abort the script under set -e and pipefail.
    raw=$(LC_ALL=C TZ=UTC ps -o lstart= -p "$1" 2>/dev/null | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' || true)  # // rule: lstart-locale-utc
  fi
  printf '%s\n' "$raw"
}
# live <folder>: 0 when a holder is in it. A pid that is running counts when
# its process start time matches the one recorded at take (or none was
# recorded yet, or the current start time cannot be read), and so does a
# young folder that has no pid yet. A dead pid, and a live pid whose start
# time differs and was read, do not.
live() {
  local d=$1 p recorded current
  [ -d "$d" ] || return 1
  p=$(cat "$d/pid" 2>/dev/null || true)
  if [ -n "$p" ]; then
    case $p in
      *[!0-9]*) return 1 ;;
    esac
    if kill -0 "$p" 2>/dev/null; then  # // rule: dead-pid-not-live
      recorded=$(cat "$d/lstart" 2>/dev/null || true)
      current=$(lstart_of "$p")
      # An empty current value means the start time could not be read. The
      # holder stays live. Only a different value that was actually read
      # means the pid was reused.
      if [ -z "$current" ]; then
        return 0  # // rule: empty-lstart-is-live
      fi
      [ -z "$recorded" ] || [ "$current" = "$recorded" ] || return 1  # // rule: live-requires-lstart
      return 0
    fi
    return 1
  fi
  [ "$(age_of "$d")" -lt "$GRACE" ]
}
# holder_line <folder>: one phrase naming kind, pid, start time and worktree.
holder_line() {
  local d=$1 k p s w
  k=$(cat "$d/kind" 2>/dev/null || true)
  p=$(cat "$d/pid" 2>/dev/null || true)
  s=$(cat "$d/started" 2>/dev/null || true)
  w=$(cat "$d/worktree" 2>/dev/null || true)
  [ -n "$k" ] || k=starting
  [ -n "$p" ] || p=unknown
  [ -n "$s" ] || s=unknown
  [ -n "$w" ] || w=$wt_abs
  printf 'held by %s, pid %s, since %s, worktree %s' "$k" "$p" "$s" "$w"
}
# A takeover folder with no pid is not cleared. show says nothing about it,
# because show reports only a live holder of the lock itself. The message
# names the folder and the command that removes it.
refuse_takeover_no_pid() {
  local q
  q=$(printf '%q' "$LOCK.takeover")
  echo "lane-lock: refused: $LOCK.takeover has no pid, so it is not cleared. Clear it with: rm -rf $q" >&2  # // rule: takeover-without-pid-names-clear
  exit 1  # // rule: takeover-without-pid-refused
}
# Pid last, so a reader that sees a live pid already sees the kind.
# The takeover folder is the other way round: its pid is written first,
# so a kill during the write leaves no pid only for that one write.
write_meta() {
  echo "$kind" >"$LOCK/kind"  # // rule: records-kind
  echo "$started" >"$LOCK/started"  # // rule: records-started
  echo "$lstart" >"$LOCK/lstart"  # // rule: records-lstart
  echo "$wt_abs" >"$LOCK/worktree"
  echo "$pid" >"$LOCK/pid"  # // rule: records-pid
}

takeover_owned=0
trap 'if [ "$takeover_owned" = 1 ]; then rm -rf "$LOCK.takeover"; fi' EXIT

case $cmd in
  show)
    if live "$LOCK"; then
      k=$(cat "$LOCK/kind" 2>/dev/null || true)
      p=$(cat "$LOCK/pid" 2>/dev/null || true)
      s=$(cat "$LOCK/started" 2>/dev/null || true)
      w=$(cat "$LOCK/worktree" 2>/dev/null || true)
      [ -n "$k" ] || k=starting
      [ -n "$p" ] || p=unknown
      [ -n "$s" ] || s=unknown
      [ -n "$w" ] || w=$wt_abs
      printf '%s\n%s\n%s\n%s\n' "$k" "$p" "$s" "$w"
    fi
    exit 0 ;;
  release)
    cur=$(cat "$LOCK/pid" 2>/dev/null || true)
    if [ "$cur" = "$pid" ]; then rm -rf "$LOCK"; fi  # // rule: release-only-own-pid
    cur=$(cat "$LOCK.takeover/pid" 2>/dev/null || true)
    if [ "$cur" = "$pid" ]; then rm -rf "$LOCK.takeover"; fi
    exit 0 ;;
  run)
    # Own pid, so release on the way out removes this hold and not another.
    # The lock stays until the command has actually exited.
    release_run() { bash "$0" release --pid $$ --worktree "$wt" || true; }
    trap release_run EXIT  # // rule: run-releases-on-exit
    child=0
    on_signal() {  # <name> <status>: forward the signal, wait, then exit 128 plus that signal
      if [ "$child" != 0 ]; then
        # The command is its own process group. Signalling the group stops a
        # bash child that is waiting on another program.
        kill "-$1" -- "-$child" 2>/dev/null || kill "-$1" "$child" 2>/dev/null || true  # // rule: run-signals-process-group
        wait "$child" 2>/dev/null || true  # // rule: run-waits-on-signal
      fi
      exit "$2"
    }
    trap 'on_signal TERM 143' TERM  # // rule: run-releases-on-signal
    trap 'on_signal INT 130' INT
    trap 'on_signal HUP 129' HUP
    lane_status=0
    bash "$0" take --kind writer --pid $$ --worktree "$wt" || lane_status=$?
    if [ "$lane_status" -eq 1 ]; then
      exit 3  # // rule: run-held-exits-3
    fi
    [ "$lane_status" -eq 0 ] || exit "$lane_status"
    # A controlling terminal stops a background process group with SIGTTIN
    # when the command reads it, even when stdin is not that terminal, and
    # the wait below would hold the lock. When this process can open
    # /dev/tty the command stays in the foreground, in this process group.
    # Ctrl+C reaches it directly. A signal sent to run alone is not
    # forwarded. The trap runs only after the command has exited.
    # With no controlling terminal, job control gives the command its own
    # group: it does not ignore SIGINT, and it keeps this process's stdin.
    terminal=0
    { : </dev/tty; } 2>/dev/null && terminal=1  # // rule: run-foreground-on-terminal
    if [ "$terminal" = 1 ]; then
      code=0
      "${run_cmd[@]}" || code=$?
    else
      set -m  # // rule: run-job-control
      "${run_cmd[@]}" &
      child=$!
      code=0
      wait "$child" || code=$?
    fi
    exit "$code"  # // rule: run-passes-exit-code
    ;;
esac

# take
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
lstart=$(lstart_of "$pid")
if mkdir "$LOCK" 2>/dev/null; then
  write_meta
  exit 0
fi
if live "$LOCK"; then
  echo "lane-lock: refused: $(holder_line "$LOCK")" >&2  # // rule: live-holder-refused
  exit 1
fi
# Taking over a stale lock is one start at a time: mkdir of the takeover
# folder is atomic, so a second start is refused while the first holds it.
# A takeover folder whose pid is dead is removed, and the takeover tried once
# more. A takeover folder with no pid is refused, not cleared, and the refusal
# names that folder and the command that removes it. An empty judged pid
# matches a fresh folder whose pid is not written yet.
took=0
if mkdir "$LOCK.takeover" 2>/dev/null; then
  took=1
elif ! live "$LOCK.takeover"; then  # // rule: takeover-is-atomic
  judged=$(cat "$LOCK.takeover/pid" 2>/dev/null || true)
  if [ -z "$judged" ]; then
    refuse_takeover_no_pid
  fi
  # The move is not a claim. After one start moves the folder away, another
  # start can create a new folder at the same path. The pid in the moved
  # folder is compared with the pid judged before the move. A different pid
  # is put back only when that path is free: mv into a directory that already
  # exists would nest this folder inside a third start.
  deadname="$LOCK.takeover.dead.$$"
  if mv "$LOCK.takeover" "$deadname" 2>/dev/null; then
    moved=$(cat "$deadname/pid" 2>/dev/null || true)
    if [ "$moved" != "$judged" ]; then  # // rule: takeover-cleared-pid-matches
      if [ -e "$LOCK.takeover" ]; then
        echo "lane-lock: refused: the takeover folder was replaced while it was being cleared" >&2
        exit 1  # // rule: takeover-restore-does-not-nest
      fi
      mv "$deadname" "$LOCK.takeover" || true
      echo "lane-lock: refused: the takeover folder was replaced while it was being cleared" >&2
      exit 1
    fi
    rm -rf "$deadname"
  fi
  if mkdir "$LOCK.takeover" 2>/dev/null; then took=1; fi
fi
if [ "$took" = 0 ]; then
  judged=$(cat "$LOCK.takeover/pid" 2>/dev/null || true)
  if [ -z "$judged" ]; then
    refuse_takeover_no_pid
  fi
  echo "lane-lock: refused: another start is taking over the stale lock ($(holder_line "$LOCK"))" >&2
  exit 1
fi
takeover_owned=1
# Pid first, then the start time. A kill between these two leaves a pid,
# so a later take can clear a dead starter. A kill before the pid write
# still leaves no pid, and the refusal names the folder.
echo "$pid" >"$LOCK.takeover/pid"
echo "$lstart" >"$LOCK.takeover/lstart"
live "$LOCK" && recheck_hit=1 || true  # // rule: takeover-rechecks-live-holder
if [ "${recheck_hit:-0}" = 1 ]; then
  echo "lane-lock: refused: $(holder_line "$LOCK")" >&2
  exit 1
fi
rm -rf "$LOCK"
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "lane-lock: refused: the lock was taken at the same moment" >&2
  exit 1
fi
write_meta
rm -rf "$LOCK.takeover"
takeover_owned=0
exit 0
