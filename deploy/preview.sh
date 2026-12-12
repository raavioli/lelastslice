#!/usr/bin/env bash
# Preview a courses folder, such as a draft episode's worktree, in a private
# copy of the app: Vite on a fixed lane port, the server on the next port,
# and a database of its own that is dropped again on exit.
# docs/specs/episode-pages.md, "Previewing a draft".
# Tests: bash deploy/preview.test.sh
#
#   deploy/preview.sh [--plan] [--env-file FILE] --port PORT [COURSES_FOLDER]
#   deploy/preview.sh stop --port PORT
#   deploy/preview.sh stop --folder FOLDER
#   deploy/preview.sh list
#
# PORT is required to start, and to stop. It is an integer from 1024 to
# 65534, written as --port PORT or --port=PORT. The courses folder may come
# before or after the options. The campus is served on PORT and the server
# listens on the next port (PORT plus 1). If either port is already taken,
# the preview stops before it takes the lock or starts anything. Taken means
# a bind on 127.0.0.1, ::1, 0.0.0.0 or :: fails because the address is in use
# or the bind is not permitted. Address not available and address family not
# supported are ignored, so a host with no IPv6 is not a taken port. When
# lsof is installed, a listener it reports is taken too, and it names the
# holder when it can see one. The preview does not move to another port.
#
# --env-file FILE adds KEY=VALUE lines from FILE to the server environment
# only. A blank line is skipped. A line whose first non blank character is
# # is a comment and is skipped. The value is the text after the first =.
# Values are literal: quotes stay, an inline comment is part of the value,
# and a later line for the same key replaces an earlier one. A value that
# starts with a quote, or that ends in whitespace, is refused by the file's
# name and its line number. Values are never printed. The start launches
# the server and Vite in the background, and each is a
# background process that the command replaces (only the database drop
# runs in a subshell). Its environment is built from the names only, so a
# value is not placed on a command line. That replacing needs process.execve, which Node has
# from 22.15 or 23.11 (still experimental there, so the script hides its
# warning). Without it the preview refuses by name before it starts the
# server.
# The only keys accepted are INVITE_EMAILS, SMTP_HOST, SMTP_PORT, SMTP_TLS,
# SMTP_USERNAME, SMTP_PASSWORD and MAIL_FROM. Any other key is refused by
# name before anything starts. A key this script sets itself is refused by
# name too, and cannot be replaced: BIND_ADDR, DATABASE_URL, COURSES_DIR,
# SITE_ORIGIN, COOKIE_SECURE, PATH, HOME and MEDIA_DIR. A malformed line is refused by
# the file's name and its line number. A missing file is refused by its
# path. --plan names the keys that came from the file and not their values.
#
# The server's MEDIA_DIR, where it reads episode video, is absolute (LLS-99):
# the main checkout's media folder by default (a lane's own media is empty,
# since the MP4s are gitignored), or PREVIEW_MEDIA_DIR, which must name an
# existing folder by an absolute path. --plan prints it as "media:".
#
# stop --port PORT finds the preview started on that lane port from the
# record in its lock folder (the preview pid and its process start time,
# the server and Vite pids and theirs, the courses folder, the database
# name and the wall clock start time). The process start time is
# ps -o lstart= in the C locale and UTC, or on Linux the start tick from
# /proc. Stop signals the preview only when that start time still matches
# and the command line is exactly the one recorded at start, so a preview
# started as "cd deploy && bash preview.sh" is found too. The command line
# is read with ps -ww, so a narrow terminal width (COLUMNS) cannot cut it.
# A record that fails the check is removed, and only if its pid and start
# time files still hold what stop read: the folder is renamed to a name of
# its own, compared once more, then deleted. A start that remakes the
# folder in the instant between that last compare and the rename is the
# one window left. If the folder cannot be put back, the tombstone is left
# where it is (it may hold a live record), a warning names its path, and the
# removal fails. list removes a tombstone left by a stop that died there,
# once it is older than the grace period and its pid is not running.
# If that pid is still running, stop refuses it as not a preview
# and leaves it alive. Stop then checks the lane port and the server port,
# and names a foreign holder on either one without killing it. If nothing
# is listening on either port, and there was no live unrelated pid, it says
# so and exits 0. Bash makes a preview started in the background ignore
# SIGINT, and a signal ignored on entry cannot be trapped, so stop sends
# SIGTERM. The script traps that the same way as Ctrl+C, so the preview's
# own trap stops both processes and drops the database. The validator, the
# cargo build and db ensure run where that trap can fire at once. Stop
# waits up to 20 seconds. If the preview pid is still running then, it says
# that pid is still finishing. If the preview pid is already dead but the
# recorded server or Vite is still that process and still holds the
# record's port, stop signals those pids, drops the recorded database, and
# removes the record. Stop takes that orphan path only when the preview pid
# is dead. Proving that a server or Vite still holds its port needs lsof.
#
# list prints one line for each preview that is still running: the lane
# port, the courses folder, the pids and the start time. A record whose
# preview is dead, while its server or Vite still holds the record's port,
# is listed as orphaned and is not removed. That proof needs lsof. Without
# lsof no pid is proven to hold a port, so a record whose preview is dead is
# removed and is not listed. A record whose preview pid is still running but
# is not proven to be this preview (the pid may have been reused) is not
# removed. It is shown as a line ending in "unproven: run deploy/preview.sh
# stop --folder FOLDER", and a start refused by it names the same way out.
# Any other record that is not this preview is removed and is not listed.
#
# A courses folder is recorded and looked up by one normalised form: an
# existing folder by cd -P and pwd -P, so a symlink and its real path are one
# folder, and a missing one with its trailing slashes dropped and its parent
# resolved the same way when the parent exists. An empty --folder is refused.
# stop --folder FOLDER removes the record of that one folder's preview and
# nothing else. It signals nothing and never touches another folder's
# record. It acts only when the record's preview pid is dead or is not
# proven to be a preview (a pid that was reused). It refuses a proven
# preview, an orphan and a start in progress, and names stop --port PORT
# for the first two. It says so, and exits 0, when nothing is recorded.
#
# The folder defaults to the courses folder of this checkout. The database
# server is PREVIEW_DATABASE_URL, else the local test Postgres; it must be on
# this machine. --plan prints what would be used and starts nothing.
#
# The server's listening line has to name 127.0.0.1 and this preview's
# server port. A line for any other port is not this server. Each check
# that the server, the campus page or the catalogue answers gives up after
# 5 seconds, and the start waits about a minute, so a listener that accepts
# and never answers cannot hang the start.
set -euo pipefail
# Ctrl+C or a kill, at any point: stop quietly. Once the preview has started,
# the EXIT trap below stops its processes and drops its database.
# A long step is backgrounded so this trap runs at once, and its child is stopped too.
STEP_PID=
on_signal() {
  if [ -n "${STEP_PID:-}" ]; then
    kill "$STEP_PID" 2>/dev/null || true
  fi
  exit 130
}
trap on_signal INT TERM

# lane_port_ok <value>: 0 when value is an integer from 1024 to 65534.
# The server uses the next port, so 65535 is too high.
lane_port_ok() {
  case $1 in
    '' | *[!0-9]*) return 1 ;;
  esac
  if [ "${#1}" -gt 5 ]; then return 1; fi
  local n=$((10#$1))
  [ "$n" -ge 1024 ] && [ "$n" -le 65534 ]
}

# port_taken <port>: 0 when the port is taken. A bind on 127.0.0.1, ::1,
# 0.0.0.0 or :: that fails with EADDRINUSE or EACCES is taken. On macOS a
# bind to 127.0.0.1 succeeds beside a listener on 0.0.0.0 or ::, because
# the socket allows the address to be reused, so the wildcards are probed
# on their own. EADDRNOTAVAIL and EAFNOSUPPORT are ignored. When lsof is
# installed, a listener it reports on the port is taken as well, including
# one an unprivileged bind can still take.
port_taken() {
  local rc=0 heard
  node -e '
    const net = require("net");
    const port = Number(process.argv[1]);
    const hosts = [
      { host: "127.0.0.1", ipv6Only: false },
      { host: "::1", ipv6Only: true },
      { host: "0.0.0.0", ipv6Only: false },
      { host: "::", ipv6Only: true },
    ];
    // EADDRNOTAVAIL and EAFNOSUPPORT are not taken: this host has no IPv6.
    const taken = new Set(["EADDRINUSE", "EACCES"]);
    function bind(spec) {
      return new Promise((resolve) => {
        const s = net.createServer();
        let settled = false;
        const finish = (isTaken) => {
          if (settled) return;
          settled = true;
          if (s.listening) s.close(() => resolve(isTaken));
          else resolve(isTaken);
        };
        s.once("error", (err) => finish(taken.has(err.code)));
        const opts = { port, host: spec.host, exclusive: true };
        if (spec.ipv6Only) opts.ipv6Only = true;
        s.listen(opts, () => finish(false));
      });
    }
    (async () => {
      for (const spec of hosts) {
        if (await bind(spec)) process.exit(0);
      }
      process.exit(1);
    })().catch(() => process.exit(2));
  ' "$1" >/dev/null || rc=$?
  case $rc in
    0) return 0 ;;
    1) ;;
    *)
      echo "refused: node could not check port $1" >&2
      exit 1
      ;;
  esac
  if ! command -v lsof >/dev/null 2>&1; then
    return 1
  fi
  heard=$(lsof -nP -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 { print; exit }' || true)
  [ -n "$heard" ]
}

# refuse_if_taken: stop when the lane port or the server port is taken.
# The bind probes decide, and so does lsof when it is installed and reports
# a listener. lsof also names the holder, when it can see one.
refuse_if_taken() {
  local port msg
  for port in "$WEB_PORT" "$API_PORT"; do
    if port_taken "$port"; then
      if ! command -v lsof >/dev/null 2>&1; then
        echo "refused: port $port is taken (lsof is not installed)" >&2
      else
        msg=$(lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 && !seen[$1 " " $2]++ { printf "%s%s (pid %s)", sep, $1, $2; sep=", " }' || true)
        if [ -n "$msg" ]; then
          echo "refused: port $port is taken by $msg" >&2
        else
          echo "refused: port $port is taken (its holder is not visible to lsof)" >&2
        fi
      fi
      exit 1
    fi
  done
}


# A few seconds: how long a folder may exist with no pid in it before it
# counts as left behind. A start writes its pid right after its mkdir, so a
# younger pid less folder is a start in the middle of that, and is live.
GRACE=5
# mtime_of <folder>: its modification time in epoch seconds, digits only.
# GNU stat first: on GNU, stat -f is a filesystem report that exits 1 yet still
# prints. BSD stat rejects -c. Anything that is not all digits is no answer.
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
# folder_holder <folder>: the live pid in it, or "starting" for a young folder
# with no pid yet; nothing when it is stale (dead pid, or no pid for too long).
folder_holder() {
  local pid
  pid=$(cat "$1/pid" 2>/dev/null || true)
  if [ -n "$pid" ]; then
    if kill -0 "$pid" 2>/dev/null; then echo "$pid"; fi
  elif [ -d "$1" ] && [ "$(age_of "$1")" -lt "$GRACE" ]; then
    echo starting
  fi
}

# An env file may add only these keys. A key this script sets is refused
# separately, so the file cannot replace the lane, the database or the folder.
env_file_key_ok() {
  case $1 in
    INVITE_EMAILS | SMTP_HOST | SMTP_PORT | SMTP_TLS | SMTP_USERNAME | SMTP_PASSWORD | MAIL_FROM) return 0 ;;
  esac
  return 1
}
preview_sets_key() {
  case $1 in
    BIND_ADDR | DATABASE_URL | COURSES_DIR | SITE_ORIGIN | COOKIE_SECURE | PATH | HOME | MEDIA_DIR) return 0 ;;
  esac
  return 1
}
ENV_KEYS=()
ENV_VALS=()
# remember_env <key> <value>: keep one value per key. A repeat keeps the later one.
remember_env() {
  local i
  for i in ${ENV_KEYS[@]+"${!ENV_KEYS[@]}"}; do
    if [ "${ENV_KEYS[$i]}" = "$1" ]; then
      ENV_VALS[i]=$2
      return 0
    fi
  done
  ENV_KEYS+=("$1")
  ENV_VALS+=("$2")
}
# load_env_file: read --env-file into ENV_KEYS and ENV_VALS, or refuse by name.
load_env_file() {
  local line n key val trimmed
  if [ "$ENV_FILE_SET" != 1 ]; then
    return 0
  fi
  if [ ! -f "$ENV_FILE" ]; then
    echo "refused: env file $ENV_FILE is missing" >&2
    exit 1
  fi
  n=0
  while IFS= read -r line || [ -n "$line" ]; do
    n=$((n + 1))
    line=${line%$'\r'}
    case $line in
      *[![:space:]]*) ;;
      *) continue ;;
    esac
    trimmed=${line#"${line%%[![:space:]]*}"}
    case $trimmed in
      \#*) continue ;;
    esac
    if [[ ! $trimmed =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
      echo "refused: env file $ENV_FILE line $n is malformed" >&2
      exit 1
    fi
    key=${BASH_REMATCH[1]}
    val=${BASH_REMATCH[2]}
    # proof: literal value
    case $val in
      \'* | \"*)
        echo "refused: env file $ENV_FILE line $n has a value that starts with a quote" >&2
        exit 1
        ;;
    esac
    case $val in
      *[[:space:]])
        echo "refused: env file $ENV_FILE line $n has a value that ends in whitespace" >&2
        exit 1
        ;;
    esac
    if preview_sets_key "$key"; then
      echo "refused: env file key $key is set by the preview" >&2
      exit 1
    fi
    if ! env_file_key_ok "$key"; then
      echo "refused: env file key $key is not allowed" >&2
      exit 1
    fi
    remember_env "$key" "$val"
  done <"$ENV_FILE"
}

# lstart_of <pid>: a process start time that does not change with the locale
# or the time zone. On Linux this is the start tick in /proc/PID/stat: awk
# prints $20 after the comm field is stripped, which is field 22 of the full
# stat line. Otherwise
# it is ps -o lstart= in the C locale and UTC. Empty when neither can say.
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
# pid_alive <pid>: 0 when the pid is running. A zombie is not alive: the
# parent may not have waited for it yet, and kill -0 still succeeds then.
pid_alive() {
  local state
  kill -0 "$1" 2>/dev/null || return 1
  state=$(ps -o state= -p "$1" 2>/dev/null | tr -d '[:space:]' || true)
  case $state in
    '' | Z*) return 1 ;;
  esac
  return 0
}
# command_of <pid>: that process's command line, ends trimmed. Empty when
# ps cannot say. -ww: without it ps cuts the line to the terminal width
# (COLUMNS), so a start and a later check could see different text.
command_of() {
  ps -ww -o command= -p "$1" 2>/dev/null | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' || true
}
# note_shell <dir>: record this preview, the start time and the exact command
# line that prove it. They are written first, so a reader never sees a pid
# without them.
note_shell() {
  printf '%s\n' "$(lstart_of $$)" >"$1/lstart"
  printf '%s\n' "$(command_of $$)" >"$1/command"
  printf '%s\n' "$$" >"$1/pid"
}
# note_child <role> <pid>: the server or Vite pid and its start time.
note_child() {
  printf '%s\n' "$2" >"$LOCK_DIR/${1}_pid"
  printf '%s\n' "$(lstart_of "$2")" >"$LOCK_DIR/${1}_lstart"
}
# shell_proven <dir>: 0 when the recorded pid is still this preview. The
# start time has to match, and so does the command line recorded at start,
# exactly. The text deploy/preview.sh is not needed in it, so a preview
# started as "cd deploy && bash preview.sh" is proven too.
shell_proven() {
  local dir=$1 pid recorded current cmd want
  pid=$(cat "$dir/pid" 2>/dev/null || true)
  case $pid in
    '' | *[!0-9]*) return 1 ;;
  esac
  pid_alive "$pid" || return 1
  recorded=$(cat "$dir/lstart" 2>/dev/null || true)
  current=$(lstart_of "$pid")
  # proof: lstart
  [ -n "$current" ] && [ "$current" = "$recorded" ] || return 1
  want=$(cat "$dir/command" 2>/dev/null || true)
  cmd=$(command_of "$pid")
  # proof: command
  [ -n "$want" ] && [ "$cmd" = "$want" ]
}
# pid_listens <pid> <port>: 0 when that pid is listening on the port.
pid_listens() {
  command -v lsof >/dev/null 2>&1 || return 1
  lsof -nP -a -p "$1" -iTCP:"$2" -sTCP:LISTEN >/dev/null 2>&1
}
# child_proven <dir> <server|vite> <port>: 0 when that recorded pid is still
# the process that was started and it still holds the port. It needs lsof:
# without it pid_listens fails, so no child is ever proven and no record is
# called an orphan.
child_proven() {
  local dir=$1 role=$2 port=$3 pid recorded current cmd mark
  pid=$(cat "$dir/${role}_pid" 2>/dev/null || true)
  case $pid in
    '' | *[!0-9]*) return 1 ;;
  esac
  pid_alive "$pid" || return 1
  recorded=$(cat "$dir/${role}_lstart" 2>/dev/null || true)
  current=$(lstart_of "$pid")
  [ -n "$current" ] && [ "$current" = "$recorded" ] || return 1
  cmd=$(command_of "$pid")
  case $role in
    server) mark=lelastslice-server ;;
    # The pnpm shim .bin/vite runs node on ../vite/bin/vite.js, so the
    # command line of the running process holds vite/bin/vite.js.
    vite) mark='vite/bin/vite.js' ;;
    *) return 1 ;;
  esac
  # proof: child command
  case $cmd in
    *"$mark"*) ;;
    *) return 1 ;;
  esac
  # proof: child port
  pid_listens "$pid" "$port"
}
# launch_env <server|web> <command...>: export that allowlist in this
# process, then replace it. The command's environment is built from the
# names only, so a value is not placed on a command line. Call it in the
# background, or inside a subshell: exec replaces this process.
launch_env() {
  local which=$1
  shift
  local kv name node_bin names=()
  # Resolve node before the allowlist replaces PATH.
  node_bin=$(command -v node || true)
  if [ -z "$node_bin" ]; then
    echo "refused: node is required to start a preview" >&2
    return 1
  fi
  if [ "$which" = server ]; then
    for kv in ${SERVER_ENV[@]+"${SERVER_ENV[@]}"}; do
      name=${kv%%=*}
      printf -v "$name" '%s' "${kv#*=}"
      export "${name?}"
      names+=("$name")
    done
  else
    for kv in ${WEB_ENV[@]+"${WEB_ENV[@]}"}; do
      name=${kv%%=*}
      printf -v "$name" '%s' "${kv#*=}"
      export "${name?}"
      names+=("$name")
    done
  fi
  LLS_KEEP="${names[*]}"
  export LLS_KEEP
  # proof: names only
  # Node replaces this process. The new environment is the named variables
  # only, taken from this process, so a value is not an argument.
  exec "$node_bin" --no-warnings -e '
if (typeof process.execve !== "function") {
  console.error("refused: this Node has no process.execve; a preview needs Node 22.15 or Node 23.11 or later");
  process.exit(1);
}
const keep = (process.env.LLS_KEEP || "").split(" ").filter(Boolean);
const env = {};
for (const name of keep) {
  if (process.env[name] !== undefined) env[name] = process.env[name];
}
const args = process.argv.slice(1);
process.execve(args[0], args, env);
' "$@"
}
# run_step <command...>: run a long step where SIGTERM can fire at once.
# A foreground command would hold the trap until the command exited.
STEP_PID=
run_step() {
  # proof: interruptible step
  "$@" &
  STEP_PID=$!
  local rc=0
  wait "$STEP_PID" || rc=$?
  STEP_PID=
  return "$rc"
}
# database_parts: set DB_WHERE and DB_URL from BASE_URL and DB_NAME.
# Prints the refusal and returns 1 when the URL is not allowed.
database_parts() {
  local parts
  if ! parts=$(node -e '
    let u
    try { u = new URL(process.argv[1]) } catch { process.exit(3) }
    if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") process.exit(3)
    if (u.pathname.replace(/^\//, "") === "") process.exit(3)
    for (const key of u.searchParams.keys()) if (!["sslmode", "application_name"].includes(key)) process.exit(3)
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) process.exit(4)
    const where = u.hostname + ":" + (u.port || "5432")
    u.pathname = "/" + process.argv[2]
    console.log(where)
    console.log(u.href)
  ' "$BASE_URL" "$DB_NAME" 2>/dev/null); then
    echo "refused: PREVIEW_DATABASE_URL must be a postgres URL naming a database on localhost or 127.0.0.1, with no query but sslmode and application_name" >&2
    return 1
  fi
  DB_WHERE=$(printf '%s\n' "$parts" | sed -n 1p)
  DB_URL=$(printf '%s\n' "$parts" | sed -n 2p)
}
# locate_server: set SERVER to the binary cargo builds. ROOT is the checkout.
locate_server() {
  local dir target
  for dir in "$HOME/.cargo/bin" /opt/homebrew/opt/rustup/bin; do
    if ! command -v cargo >/dev/null 2>&1 && [ -x "$dir/cargo" ]; then PATH="$dir:$PATH"; fi
  done
  if ! command -v cargo >/dev/null 2>&1; then
    echo "refused: cargo is not installed; install Rust with rustup" >&2
    return 1
  fi
  if ! target=$(cargo metadata --format-version 1 --no-deps --manifest-path "$ROOT/Cargo.toml" | node -e '
    let s = ""
    process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).target_directory))'); then
    return 1
  fi
  SERVER="$target/debug/lelastslice-server"
}
# drop_recorded_database <name> <courses folder>: db drop for that database.
drop_recorded_database() {
  local name=$1 courses=$2
  ROOT=$(CDPATH='' cd -- "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
  BASE_URL=${PREVIEW_DATABASE_URL:-postgres://lelastslice:lelastslice@localhost:55432/lelastslice}
  DB_NAME=$name
  database_parts || return 1
  locate_server || return 1
  if [ -z "$courses" ]; then courses=$ROOT/courses; fi
  SERVER_ENV=(
    "BIND_ADDR=127.0.0.1:9"
    "COOKIE_SECURE=false"
    "COURSES_DIR=$courses"
    "DATABASE_URL=$DB_URL"
    "HOME=$HOME"
    "PATH=/usr/bin:/bin"
    "SITE_ORIGIN=http://localhost"
  )
  # A subshell, so exec does not replace stop and the values stay off its argv.
  (launch_env server "$SERVER" db drop) >/dev/null 2>&1
}
# record_for_port <port>: the lock folder that names this lane port. Every
# record naming the port is considered, so a stale one cannot shadow the live
# one. A proven preview wins, then an orphan, then the first left. A record
# that is none of those and whose preview pid is dead is removed, only if it
# is unchanged since it was read (drop_record). One whose pid is still running
# is kept here: it is not ours to delete. stop_lane removes such a record only
# when it is the one chosen for the port, and never signals its pid.
record_for_port() {
  local dir got pid stamp first="" proven="" orphan="" others=()
  for dir in "${TMPDIR:-/tmp}"/lls-preview-*.lock; do
    [ -d "$dir" ] || continue
    got=$(cat "$dir/port" 2>/dev/null || true)
    [ "$got" = "$1" ] || continue
    if [ -z "$proven" ] && shell_proven "$dir"; then
      proven=$dir
    elif [ -z "$orphan" ] && orphan_provable "$dir" "$1"; then
      orphan=$dir
    else
      others+=("$dir")
    fi
  done
  for dir in ${others[@]+"${others[@]}"}; do
    if [ -z "$proven$orphan" ] && [ -z "$first" ]; then
      first=$dir
      continue
    fi
    pid=$(cat "$dir/pid" 2>/dev/null || true)
    stamp=$(cat "$dir/lstart" 2>/dev/null || true)
    if pid_alive_or_zero "$pid"; then continue; fi
    drop_record "$dir" "$pid" "$stamp" || true
  done
  if [ -n "$proven" ]; then printf '%s\n' "$proven"; return 0; fi
  if [ -n "$orphan" ]; then printf '%s\n' "$orphan"; return 0; fi
  if [ -n "$first" ]; then printf '%s\n' "$first"; return 0; fi
  return 1
}
# refuse_foreign <port>: 0 when the port is taken, after naming the holder.
# The holder is not signalled.
refuse_foreign() {
  local port=$1 msg
  if ! port_taken "$port"; then
    return 1
  fi
  if ! command -v lsof >/dev/null 2>&1; then
    echo "refused: port $port is taken (lsof is not installed), which is not a preview" >&2
  else
    msg=$(holder_phrase "$port")
    if [ -n "$msg" ]; then
      echo "refused: port $port is taken by $msg, which is not a preview" >&2
    else
      echo "refused: port $port is taken (its holder is not visible to lsof), which is not a preview" >&2
    fi
  fi
  return 0
}
# holder_phrase <port>: what lsof can name, or nothing.
holder_phrase() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 && !seen[$1 " " $2]++ { printf "%s%s (pid %s)", sep, $1, $2; sep=", " }' || true
}
# pid_alive_or_zero <pid>: 0 when the pid is a running process; 1 when it is
# empty, not a number, or dead.
pid_alive_or_zero() {
  case $1 in
    '' | *[!0-9]*) return 1 ;;
  esac
  pid_alive "$1"
}
# drop_record <dir> <pid> <lstart>: remove a lock folder only if its pid and
# lstart files still hold what the caller read. The folder is renamed to a
# name no one else uses, the files are compared once more, and only then is it
# deleted; if they changed, the folder goes back when its name is still free.
# If it cannot go back, the tombstone is left in place, because it may hold a
# live record, a warning names its path, and the return is non zero. A start that remakes the folder between the second compare and the rename
# is the one window left: it is narrow, and the spec states it.
drop_record() {
  local dir=$1 pid=$2 stamp=$3 tomb
  [ "$(cat "$dir/pid" 2>/dev/null || true)" = "$pid" ] || return 1
  [ "$(cat "$dir/lstart" 2>/dev/null || true)" = "$stamp" ] || return 1
  tomb="$dir.tomb.$$.$RANDOM"
  mv "$dir" "$tomb" 2>/dev/null || return 1
  if [ "$(cat "$tomb/pid" 2>/dev/null || true)" = "$pid" ] && [ "$(cat "$tomb/lstart" 2>/dev/null || true)" = "$stamp" ]; then
    rm -rf "$tomb"
    return 0
  fi
  if [ ! -e "$dir" ] && mv "$tomb" "$dir" 2>/dev/null; then return 1; fi
  echo "warning: the record of $dir changed while it was being removed and could not be put back; it was left at $tomb" >&2
  return 1
}
# normalize_folder <folder>: the one form of a courses folder that a start
# records and stop --folder looks up. An existing folder is cd -P and pwd -P,
# so a symlink and its real path are one folder. A missing one has its
# trailing slashes dropped and its parent resolved the same way when the
# parent exists, else it is left as given with the slashes dropped.
normalize_folder() {
  local f=$1 d parent base
  if d=$(CDPATH='' cd -P -- "$f" 2>/dev/null && pwd -P); then
    printf '%s\n' "$d"
    return 0
  fi
  while [ "${#f}" -gt 1 ] && [ "${f%/}" != "$f" ]; do f=${f%/}; done
  case $f in
    */*)
      parent=${f%/*}
      base=${f##*/}
      if [ -z "$parent" ]; then parent=/; fi
      ;;
    *)
      parent=.
      base=$f
      ;;
  esac
  if d=$(CDPATH='' cd -P -- "$parent" 2>/dev/null && pwd -P); then
    if [ "$d" = / ]; then printf '/%s\n' "$base"; else printf '%s/%s\n' "$d" "$base"; fi
    return 0
  fi
  printf '%s\n' "$f"
}
# stop_folder <folder>: remove the record of that folder's preview, and only
# that one, when its preview pid is dead or is not proven to be a preview.
# Nothing is signalled. A proven preview, an orphan and a start in progress
# are refused, with the command that fits.
stop_folder() {
  local folder=$1 courses hash dir pid stamp port
  courses=$(normalize_folder "$folder")
  hash=$(printf '%s' "$courses" | shasum -a 256 | cut -c1-12)
  dir="${TMPDIR:-/tmp}/lls-preview-$hash.lock"
  if [ ! -d "$dir" ]; then
    echo "nothing recorded for $courses"
    return 0
  fi
  pid=$(cat "$dir/pid" 2>/dev/null || true)
  stamp=$(cat "$dir/lstart" 2>/dev/null || true)
  port=$(cat "$dir/port" 2>/dev/null || true)
  if shell_proven "$dir"; then
    echo "refused: the preview of $courses is running (pid $pid); stop it with: deploy/preview.sh stop --port ${port:-N}" >&2
    return 1
  fi
  if [ -z "$pid" ] && [ "$(age_of "$dir")" -lt "$GRACE" ]; then
    echo "refused: a start of $courses is in progress" >&2
    return 1
  fi
  if orphan_provable "$dir" "${port:-0}"; then
    echo "refused: the preview of $courses was killed but its server or Vite still runs; end it with: deploy/preview.sh stop --port $port" >&2
    return 1
  fi
  if ! drop_record "$dir" "$pid" "$stamp"; then
    echo "refused: the record of $courses changed while it was being removed; try again" >&2
    return 1
  fi
  echo "removed the record of $courses; nothing was signalled"
  return 0
}
# orphan_provable <dir> <lane>: 0 when the record's preview pid is dead and
# its server or Vite is still the recorded process holding the record's port.
# A live preview pid is never an orphan, whatever its children do.
orphan_provable() {
  local dir=$1 port=$2 pid
  pid=$(cat "$dir/pid" 2>/dev/null || true)
  case $pid in
    '' | *[!0-9]*) ;;
    *) if pid_alive "$pid"; then return 1; fi ;;
  esac
  child_proven "$dir" server "$((10#$port + 1))" || child_proven "$dir" vite "$port"
}
# stop_orphan <dir> <lane> <api>: 0 when an orphan was stopped, 2 when the
# attempt failed, 1 when the record is not an orphan.
stop_orphan() {
  local dir=$1 port=$2 api=$3
  local spid="" vpid="" server_ok=0 vite_ok=0 deadline pending name courses rpid rstamp
  rpid=$(cat "$dir/pid" 2>/dev/null || true)
  rstamp=$(cat "$dir/lstart" 2>/dev/null || true)
  if child_proven "$dir" server "$api"; then
    server_ok=1
    spid=$(cat "$dir/server_pid")
  fi
  if child_proven "$dir" vite "$port"; then
    vite_ok=1
    vpid=$(cat "$dir/vite_pid")
  fi
  if [ "$server_ok" = 0 ] && [ "$vite_ok" = 0 ]; then
    return 1
  fi
  if [ "$server_ok" = 1 ]; then kill -TERM "$spid" 2>/dev/null || true; fi
  if [ "$vite_ok" = 1 ]; then kill -TERM "$vpid" 2>/dev/null || true; fi
  deadline=$((SECONDS + 20))
  while [ "$SECONDS" -lt "$deadline" ]; do
    pending=0
    if [ "$server_ok" = 1 ] && pid_alive "$spid"; then pending=1; fi
    if [ "$vite_ok" = 1 ] && pid_alive "$vpid"; then pending=1; fi
    if [ "$pending" = 0 ] && ! port_taken "$port" && ! port_taken "$api"; then
      break
    fi
    sleep 0.2
  done
  if port_taken "$port" || port_taken "$api"; then
    echo "refused: lane port $port or server port $api is still taken" >&2
    return 2
  fi
  name=$(cat "$dir/db_name" 2>/dev/null || true)
  courses=$(cat "$dir/folder" 2>/dev/null || true)
  if [ -z "$name" ] || ! drop_recorded_database "$name" "$courses"; then
    echo "refused: the recorded database could not be dropped" >&2
    return 2
  fi
  drop_record "$dir" "$rpid" "$rstamp" || true
  echo "stopped: lane port $port and server port $api are free"
  return 0
}
# stop_lane <port>: interrupt the recorded preview, or refuse a foreign holder.
# The wait is 20 seconds. A preview pid that is still running then is still
# finishing; the ports are not the cause.
stop_lane() {
  local port=$1 api dir pid stamp said rc deadline
  api=$((port + 1))
  said=0
  if dir=$(record_for_port "$port"); then
    if shell_proven "$dir"; then
      pid=$(cat "$dir/pid")
      # SIGTERM, not SIGINT. A background command ignores SIGINT, and a signal
      # ignored on entry cannot be trapped. SIGTERM is trapped the same way as
      # Ctrl+C (exit 130), so the preview's own trap drops the database.
      kill -TERM "$pid" 2>/dev/null || true
      deadline=$((SECONDS + 20))
      while [ "$SECONDS" -lt "$deadline" ]; do
        if ! pid_alive "$pid" && ! port_taken "$port" && ! port_taken "$api"; then
          echo "stopped: lane port $port and server port $api are free"
          return 0
        fi
        sleep 0.2
      done
      if pid_alive "$pid"; then
        echo "refused: the preview pid $pid is still finishing" >&2
      else
        echo "refused: lane port $port or server port $api is still taken" >&2
      fi
      return 1
    fi
    pid=$(cat "$dir/pid" 2>/dev/null || true)
    stamp=$(cat "$dir/lstart" 2>/dev/null || true)
    # The orphan path is for a dead preview pid only.
    rc=1
    if ! pid_alive_or_zero "$pid"; then
      rc=0
      stop_orphan "$dir" "$port" "$api" || rc=$?
    fi
    if [ "$rc" = 0 ]; then
      return 0
    fi
    if [ "$rc" = 2 ]; then
      return 1
    fi
    case $pid in
      '' | *[!0-9]*) ;;
      *)
        if pid_alive "$pid"; then
          echo "refused: pid $pid is not a preview" >&2
          said=1
        fi
        ;;
    esac
    drop_record "$dir" "$pid" "$stamp" || true
  fi
  # proof: server port
  if refuse_foreign "$port" || refuse_foreign "$api"; then
    return 1
  fi
  if [ "$said" = 1 ]; then
    return 1
  fi
  echo "nothing runs on port $port"
  return 0
}
# list_previews: one line per live preview. An orphan keeps its record and is
# marked orphaned. A record whose preview pid is dead and that is not an
# orphan is removed. A record whose pid is alive but not proven is neither
# listed nor removed.
list_previews() {
  local dir pid stamp port folder started server vite pids
  local lines=() tomb
  # A tombstone left by a stop that died between the rename and the delete.
  # It goes once it is older than the grace period and its pid is not running.
  for tomb in "${TMPDIR:-/tmp}"/lls-preview-*.lock.tomb.*; do
    [ -d "$tomb" ] || continue
    if pid_alive_or_zero "$(cat "$tomb/pid" 2>/dev/null || true)"; then continue; fi
    if [ "$(age_of "$tomb")" -ge "$GRACE" ]; then rm -rf "$tomb"; fi
  done
  for dir in "${TMPDIR:-/tmp}"/lls-preview-*.lock; do
    [ -d "$dir" ] || continue
    port=$(cat "$dir/port" 2>/dev/null || true)
    case $port in
      '' | *[!0-9]*) continue ;;
    esac
    pid=$(cat "$dir/pid" 2>/dev/null || true)
    stamp=$(cat "$dir/lstart" 2>/dev/null || true)
    folder=$(cat "$dir/folder" 2>/dev/null || true)
    started=$(cat "$dir/started" 2>/dev/null || true)
    server=$(cat "$dir/server_pid" 2>/dev/null || true)
    vite=$(cat "$dir/vite_pid" 2>/dev/null || true)
    pids=$pid
    if [ -n "$server" ]; then pids="$pids,$server"; fi
    if [ -n "$vite" ]; then pids="$pids,$vite"; fi
    if shell_proven "$dir"; then
      lines+=("port $port folder $folder pids $pids started $started")
      continue
    fi
    # A live preview pid is never an orphan, and its record is never removed
    # here: it may be a preview this check cannot prove, or a pid that was
    # reused. It is marked unproven, with the way out.
    if pid_alive_or_zero "$pid"; then
      lines+=("port $port folder $folder pids $pids started $started unproven: run deploy/preview.sh stop --folder ${folder:-FOLDER}")
      continue
    fi
    if orphan_provable "$dir" "$port"; then
      lines+=("port $port folder $folder pids $pids started $started orphaned")
      continue
    fi
    if [ -z "$pid" ]; then
      if [ "$(age_of "$dir")" -ge "$GRACE" ]; then
        drop_record "$dir" "$pid" "$stamp" || true
      fi
      continue
    fi
    drop_record "$dir" "$pid" "$stamp" || true
  done
  if [ "${#lines[@]}" -gt 0 ]; then
    printf '%s\n' "${lines[@]}" | sort -k2 -n
  fi
}
# record_preview: the facts stop and list read back, in the lock folder.
record_preview() {
  printf '%s\n' "$WEB_PORT" >"$LOCK_DIR/port"
  printf '%s\n' "$COURSES" >"$LOCK_DIR/folder"
  printf '%s\n' "$DB_NAME" >"$LOCK_DIR/db_name"
  # /bin/date, so a start whose PATH has no date (the port check's stand in) still records a time.
  if [ -x /bin/date ]; then
    /bin/date -u +%Y-%m-%dT%H:%M:%SZ >"$LOCK_DIR/started"
  else
    date -u +%Y-%m-%dT%H:%M:%SZ >"$LOCK_DIR/started"
  fi
}

PLAN=0
LANE_SET=0
LANE_PORT=
FOLDER_SET=0
FOLDER=
COMMAND=start
ENV_FILE=
ENV_FILE_SET=0
STOP_FOLDER=
STOP_FOLDER_SET=0
while [ $# -gt 0 ]; do
  case $1 in
    --plan)
      PLAN=1
      shift
      ;;
    --port)
      if [ $# -lt 2 ]; then
        echo "refused: --port needs a port" >&2
        exit 1
      fi
      LANE_SET=1
      LANE_PORT=$2
      shift 2
      ;;
    --port=*)
      LANE_SET=1
      LANE_PORT=${1#--port=}
      shift
      ;;
    --folder)
      if [ $# -lt 2 ] || [ -z "$2" ]; then
        echo "refused: --folder needs a folder" >&2
        exit 1
      fi
      STOP_FOLDER=$2
      STOP_FOLDER_SET=1
      shift 2
      ;;
    --folder=*)
      if [ -z "${1#--folder=}" ]; then
        echo "refused: --folder needs a folder" >&2
        exit 1
      fi
      STOP_FOLDER=${1#--folder=}
      STOP_FOLDER_SET=1
      shift
      ;;
    --env-file)
      if [ $# -lt 2 ]; then
        echo "refused: --env-file needs a file" >&2
        exit 1
      fi
      ENV_FILE=$2
      ENV_FILE_SET=1
      shift 2
      ;;
    --env-file=*)
      ENV_FILE=${1#--env-file=}
      ENV_FILE_SET=1
      shift
      ;;
    stop)
      if [ "$COMMAND" != start ]; then
        echo "refused: stop and list cannot be combined" >&2
        exit 1
      fi
      COMMAND=stop
      shift
      ;;
    list)
      if [ "$COMMAND" != start ]; then
        echo "refused: stop and list cannot be combined" >&2
        exit 1
      fi
      COMMAND=list
      shift
      ;;
    *)
      if [ "$FOLDER_SET" = 1 ]; then
        echo "refused: only one courses folder. Usage: deploy/preview.sh [--plan] [--env-file FILE] --port PORT [COURSES_FOLDER]" >&2
        exit 1
      fi
      FOLDER=$1
      FOLDER_SET=1
      shift
      ;;
  esac
done
if [ "$COMMAND" = list ]; then
  if [ "$PLAN" = 1 ] || [ "$LANE_SET" = 1 ] || [ "$FOLDER_SET" = 1 ] || [ "$ENV_FILE_SET" = 1 ] || [ "$STOP_FOLDER_SET" = 1 ]; then
    echo "refused: list takes no other arguments" >&2
    exit 1
  fi
  list_previews
  exit 0
fi
if [ "$COMMAND" = stop ]; then
  if [ "$PLAN" = 1 ] || [ "$FOLDER_SET" = 1 ] || [ "$ENV_FILE_SET" = 1 ]; then
    echo "refused: stop takes only --port or --folder" >&2
    exit 1
  fi
  if [ "$LANE_SET" = 1 ] && [ "$STOP_FOLDER_SET" = 1 ]; then
    echo "refused: stop takes --port or --folder, not both" >&2
    exit 1
  fi
  if [ "$STOP_FOLDER_SET" = 1 ]; then
    if ! stop_folder "$STOP_FOLDER"; then
      exit 1
    fi
    exit 0
  fi
  if [ "$LANE_SET" = 0 ]; then
    echo "refused: stop needs --port or --folder" >&2
    exit 1
  fi
  if ! lane_port_ok "$LANE_PORT"; then
    echo "refused: the lane port must be an integer from 1024 to 65534, so the server port (the next one) stays at most 65535; got: $LANE_PORT" >&2
    exit 1
  fi
  if ! stop_lane "$LANE_PORT"; then
    exit 1
  fi
  exit 0
fi
if [ "$STOP_FOLDER_SET" = 1 ]; then
  echo "refused: --folder is only for stop" >&2
  exit 1
fi
if [ "$LANE_SET" = 0 ]; then
  echo "refused: --port is required: the campus listens on it and the server on the next port, for example --port 60100" >&2
  exit 1
fi
if ! lane_port_ok "$LANE_PORT"; then
  echo "refused: the lane port must be an integer from 1024 to 65534, so the server port (the next one) stays at most 65535; got: $LANE_PORT" >&2
  exit 1
fi
# The campus (Vite) listens on the lane port. The server listens on the next one.
WEB_PORT=$((10#$LANE_PORT))
API_PORT=$((WEB_PORT + 1))
# A bad env file stops here, before the folder, the lock, the database or any process.
load_env_file

# CDPATH= : an exported CDPATH makes cd print the folder it found, which would
# put a second line into these values.
ROOT=$(CDPATH='' cd -- "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
if [ "$FOLDER_SET" = 1 ]; then
  COURSES=$(CDPATH='' cd -P -- "$FOLDER" && pwd -P)
else
  COURSES=$(CDPATH='' cd -P -- "$ROOT/courses" && pwd -P)
fi
# Never DATABASE_URL: a shell may point it at a shared or production server.
BASE_URL=${PREVIEW_DATABASE_URL:-postgres://lelastslice:lelastslice@localhost:55432/lelastslice}

if [ ! -f "$COURSES/campus.json" ]; then
  echo "refused: $COURSES has no campus.json" >&2
  exit 1
fi

# Episode video (LLS-99): the server reads it from MEDIA_DIR, which must be
# absolute. The MP4s are gitignored and live only in the main checkout's
# media folder, so a preview from any lane defaults to that folder, found
# through git (founder ruling 2026-12-11), even when it does not exist yet;
# PREVIEW_MEDIA_DIR names another, absolute, existing folder.
if [ -n "${PREVIEW_MEDIA_DIR:-}" ]; then
  if [[ "$PREVIEW_MEDIA_DIR" != /* ]] || [ ! -d "$PREVIEW_MEDIA_DIR" ]; then
    echo "refused: PREVIEW_MEDIA_DIR must be an absolute path to a folder" >&2
    exit 1
  fi
  MEDIA=$(CDPATH='' cd -P -- "$PREVIEW_MEDIA_DIR" && pwd -P)
else
  # A linked worktree (its own git dir differs from the common dir) uses the
  # main checkout, the folder holding the common dir. A main checkout,
  # however its git dir is kept (--separate-git-dir too), and a copy with no
  # repository use their own root. Not handled: a linked worktree of a
  # repository whose git dir is kept apart, which no lane here is.
  if LANE_GIT_COMMON=$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) &&
    LANE_GIT_DIR=$(git -C "$ROOT" rev-parse --path-format=absolute --git-dir 2>/dev/null) &&
    [ "$LANE_GIT_COMMON" != "$LANE_GIT_DIR" ]; then
    MEDIA_BASE=$(dirname "$LANE_GIT_COMMON")
  else
    MEDIA_BASE=$ROOT
  fi
  MEDIA="$(CDPATH='' cd -P -- "$MEDIA_BASE" && pwd -P)/media"
fi

# One database per courses folder, named by a hash of its path.
HASH=$(printf '%s' "$COURSES" | shasum -a 256 | cut -c1-12)
DB_NAME="lls_preview_$HASH"

# One preview of a folder at a time: a second would share the database and
# drop it under the first when it stops. A lock left by a preview that is
# gone (its pid no longer runs) counts as free.
LOCK_DIR="${TMPDIR:-/tmp}/lls-preview-$HASH.lock"
lock_holder() { folder_holder "$LOCK_DIR"; }
# refuse_running <holder>: the start refusal. A holder that is a live pid but
# not this preview (its pid may have been reused) gets the way out: stop
# removes the record without signalling that pid.
refuse_running() {
  local holder=$1
  echo "refused: a preview of $COURSES is already running (pid $holder)" >&2
  case $holder in
    '' | *[!0-9]*) ;;
    *)
      if ! shell_proven "$LOCK_DIR"; then
        echo "If pid $holder is not a preview, run: deploy/preview.sh stop --folder $COURSES  (it removes only this folder's record and signals nothing)" >&2
      fi
      ;;
  esac
  exit 1
}
LOCKED=0
TAKING=0
DB_MADE=0
PIDS=()
cleanup() {
  if [ -n "${STEP_PID:-}" ]; then
    kill "$STEP_PID" 2>/dev/null || true
    wait "$STEP_PID" 2>/dev/null || true
  fi
  # The odd expansion keeps bash 3.2 (macOS) quiet about an empty array under set -u.
  for p in ${PIDS[@]+"${PIDS[@]}"}; do kill "$p" 2>/dev/null || true; done
  for p in ${PIDS[@]+"${PIDS[@]}"}; do wait "$p" 2>/dev/null || true; done
  # The catalogue is loaded afresh at every start, so the database holds nothing to keep.
  # A subshell, so exec inside launch_env does not replace this preview.
  if [ "$DB_MADE" = 1 ]; then (launch_env server "$SERVER" db drop) || true; fi
  if [ "$LOCKED" = 1 ]; then rm -rf "$LOCK_DIR"; fi
  if [ "$TAKING" = 1 ]; then rm -rf "$LOCK_DIR.takeover"; fi
}
if [ "$PLAN" = 0 ]; then
  # Before the lock, the database, or any process: a taken port stops here.
  refuse_if_taken
  trap cleanup EXIT
  if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    holder=$(lock_holder)
    if [ -n "$holder" ]; then
      refuse_running "$holder"
    fi
    # Taking over a stale lock is one start at a time: mkdir of the takeover
    # folder is atomic, so a second start is refused while the first holds it.
    # A takeover folder left by a start that died (its pid is gone, or it never
    # wrote one and is old) is removed, and the takeover tried once more.
    took=0
    if mkdir "$LOCK_DIR.takeover" 2>/dev/null; then
      took=1
    elif [ -z "$(folder_holder "$LOCK_DIR.takeover")" ]; then
      # Renamed, not removed in place: of two starts that both judge it dead,
      # only one mv finds it, and the other cannot delete a fresh folder.
      if mv "$LOCK_DIR.takeover" "$LOCK_DIR.takeover.dead.$$" 2>/dev/null; then
        rm -rf "$LOCK_DIR.takeover.dead.$$"
      fi
      if mkdir "$LOCK_DIR.takeover" 2>/dev/null; then took=1; fi
    fi
    if [ "$took" = 0 ]; then
      echo "refused: another start is taking over the stale lock of $COURSES; try again" >&2
      exit 1
    fi
    TAKING=1
    echo $$ >"$LOCK_DIR.takeover/pid"
    holder=$(lock_holder)
    if [ -n "$holder" ]; then
      refuse_running "$holder"
    fi
    rm -rf "$LOCK_DIR"
    if ! mkdir "$LOCK_DIR" 2>/dev/null; then
      echo "refused: the lock of $COURSES was taken at the same moment" >&2
      exit 1
    fi
    note_shell "$LOCK_DIR"
    LOCKED=1
    rm -rf "$LOCK_DIR.takeover"
    TAKING=0
  fi
  if [ "$LOCKED" = 0 ]; then
    note_shell "$LOCK_DIR"
    LOCKED=1
  fi
  record_preview
fi

# The database server must be on this machine, and the URL may carry no query
# but sslmode and application_name: libpq style parameters such as host,
# hostaddr or dbname would override where it connects. [::1] is not taken:
# the server cannot connect to a bracketed host. Nothing here prints the URL,
# which can hold a password.
if ! database_parts; then
  exit 1
fi
# The binary cargo builds, wherever CARGO_TARGET_DIR or a cargo config puts it.
if ! locate_server; then
  exit 1
fi

# The server's whole environment: nothing else from this shell reaches it,
# so no mail server, Google or Apple sign in, or fake payments come along.
server_env() {
  SERVER_ENV=(
    "BIND_ADDR=127.0.0.1:$API_PORT"
    "COOKIE_SECURE=false"
    "COURSES_DIR=$COURSES"
    "DATABASE_URL=$DB_URL"
    "HOME=$HOME"
    "MEDIA_DIR=$MEDIA"
    "PATH=/usr/bin:/bin"
    "SITE_ORIGIN=http://localhost:$WEB_PORT"
  )
  local i
  for i in ${ENV_KEYS[@]+"${!ENV_KEYS[@]}"}; do
    SERVER_ENV+=("${ENV_KEYS[$i]}=${ENV_VALS[$i]}")
  done
  # Vite's whole environment too: the proxy target, and what Node needs.
  WEB_ENV=(
    "API_TARGET=http://127.0.0.1:$API_PORT"
    "HOME=$HOME"
    "PATH=$PATH"
    "TMPDIR=${TMPDIR:-/tmp}"
  )
}

if [ "$PLAN" = 1 ]; then
  server_env
  echo "courses: $COURSES"
  echo "media: $MEDIA"
  echo "database: $DB_NAME on $DB_WHERE"
  echo "server: $SERVER"
  echo "ports: campus $WEB_PORT, server $API_PORT"
  printf 'server environment:'
  for kv in "${SERVER_ENV[@]}"; do printf ' %s' "${kv%%=*}"; done
  echo
  printf 'env file:'
  if [ "${#ENV_KEYS[@]}" -eq 0 ]; then
    printf ' none'
  else
    for k in "${ENV_KEYS[@]}"; do printf ' %s' "$k"; done
  fi
  echo
  printf 'web environment:'
  for kv in "${WEB_ENV[@]}"; do printf ' %s' "${kv%%=*}"; done
  echo
  holder=$(lock_holder)
  if [ "$holder" = starting ]; then echo "lock: held by a start in progress"
  elif [ -n "$holder" ]; then echo "lock: held by pid $holder"; else echo "lock: free"; fi
  exit 0
fi

echo "Checking $COURSES with the course format validator..."
run_step node "$ROOT/packages/course-format/src/cli.ts" validate "$COURSES"

# Ports were fixed from --port above. Vite is asked for that exact port
# (--strictPort), so a miss in the check above still does not move.
server_env

echo "Building the server..."
run_step cargo build --quiet --manifest-path "$ROOT/Cargo.toml" -p lelastslice-server
DB_MADE=1
run_step launch_env server "$SERVER" db ensure

STARTED=0

LOG_DIR=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview.XXXXXX")
launch_env server "$SERVER" >"$LOG_DIR/server.log" 2>&1 &
PIDS+=($!)
note_child server "${PIDS[0]}"

launch_env web \
  "$ROOT/apps/web/node_modules/.bin/vite" "$ROOT/apps/web" --host 127.0.0.1 --port "$WEB_PORT" --strictPort >"$LOG_DIR/web.log" 2>&1 &
PIDS+=($!)
note_child vite "${PIDS[1]}"

# pids_alive: 0 when every process this preview started is still running.
pids_alive() {
  local p
  for p in "${PIDS[@]}"; do
    if ! kill -0 "$p" 2>/dev/null; then return 1; fi
  done
  return 0
}
# A limit of 5 seconds on each of the three probes: a listener that accepts and never
# answers must not hold the start open.
up() {
  curl -fsS --max-time 5 "http://127.0.0.1:$API_PORT/healthz" >/dev/null 2>&1 \
    && curl -fsS --max-time 5 "http://127.0.0.1:$WEB_PORT/" >/dev/null 2>&1 \
    && curl -fsS --max-time 5 "http://localhost:$WEB_PORT/" >/dev/null 2>&1
}
# serve() logs "listening" with addr set to BIND_ADDR once the socket is
# bound (server/src/main.rs). Tracing may put terminal codes around the
# field name, so the match allows anything between the word and the address.
# The address has to be 127.0.0.1 and this preview's server port. Another
# port is a different process. Vite's dev command logs "ready in" after
# listen() returns.
server_listening() {
  grep -E -q "listening.*127\\.0\\.0\\.1:${API_PORT}([^0-9]|$)" "$LOG_DIR/server.log" 2>/dev/null
}
vite_ready() {
  grep -F -q "ready in" "$LOG_DIR/web.log" 2>/dev/null
}
# About a minute, plus at most one round of probes (three, 15 s). A dead pid is
# checked before the probe, and again before the probe is trusted. The
# server is alive and not yet bound while it connects to the database and
# loads the catalogue, so up() can be answered by another preview until
# this server's log says it is listening and Vite's log says it is ready.
deadline=$((SECONDS + 60))
while [ "$SECONDS" -lt "$deadline" ]; do
  if ! pids_alive; then
    echo "refused: a process stopped; its log follows" >&2
    cat "$LOG_DIR/server.log" "$LOG_DIR/web.log" >&2
    exit 1
  fi
  if server_listening && vite_ready && up && pids_alive; then
    STARTED=1
    break
  fi
  sleep 0.5
done
if [ "$STARTED" = 0 ]; then
  echo "refused: the server or Vite did not answer; the logs are in $LOG_DIR" >&2
  exit 1
fi

echo
echo "Preview of $COURSES"
echo "  campus: http://localhost:$WEB_PORT/"
# Every episode's lecture page, from the catalogue the server loaded.
# The same limit of 5 seconds: this fetch must not hang the start either.
if ! catalogue=$(curl -fsS --max-time 5 "http://127.0.0.1:$API_PORT/api/catalogue"); then
  echo "refused: the catalogue did not answer" >&2
  exit 1
fi
printf '%s\n' "$catalogue" | node -e "
  let s = ''
  process.stdin.on('data', (d) => (s += d)).on('end', () => {
    for (const school of JSON.parse(s).schools)
      for (const c of school.courses)
        c.seasons.forEach((season, si) =>
          season.episodes.forEach((e, ei) =>
            console.log('  ' + c.slug + ' ' + (si + 1) + '.' + (ei + 1) + ': http://localhost:$WEB_PORT/course/' + school.slug + '/' + c.slug + '/' + e.slug + '/lecture')))
  })"
echo "Logs: $LOG_DIR. Ctrl+C stops the preview and drops its database."
# A bare wait returns 0 when a process dies; watch both, and stop with a
# non zero exit when either does.
while :; do
  for p in "${PIDS[@]}"; do
    if ! kill -0 "$p" 2>/dev/null; then
      echo "stopped: the server or Vite died; its log follows" >&2
      tail -n 40 "$LOG_DIR/server.log" "$LOG_DIR/web.log" >&2
      exit 1
    fi
  done
  sleep 1
done
