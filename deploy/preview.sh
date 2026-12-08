#!/usr/bin/env bash
# Preview a courses folder, such as a draft episode's worktree, in a private
# copy of the app: Vite on a fixed lane port, the server on the next port,
# and a database of its own that is dropped again on exit.
# docs/specs/episode-pages.md, "Previewing a draft".
# Tests: bash deploy/preview.test.sh
#
#   deploy/preview.sh [--plan] --port PORT [COURSES_FOLDER]
#
# PORT is required. It is an integer from 1024 to 65534, written as
# --port PORT or --port=PORT. The courses folder may come before or after
# the options. The campus is served on PORT and the server listens on the
# next port (PORT plus 1). If either port is already taken, the preview
# stops before it takes the lock or starts anything. Taken means a bind on
# 127.0.0.1, ::1, 0.0.0.0 or :: fails because the address is in use or the
# bind is not permitted. Address not available and address family not
# supported are ignored, so a host with no IPv6 is not a taken port. When
# lsof is installed, a listener it reports is taken too, and it names the
# holder when it can see one. The preview does not move to another port.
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
trap 'exit 130' INT TERM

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

PLAN=0
LANE_SET=0
LANE_PORT=
FOLDER_SET=0
FOLDER=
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
    *)
      if [ "$FOLDER_SET" = 1 ]; then
        echo "refused: only one courses folder. Usage: deploy/preview.sh [--plan] --port PORT [COURSES_FOLDER]" >&2
        exit 1
      fi
      FOLDER=$1
      FOLDER_SET=1
      shift
      ;;
  esac
done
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

# CDPATH= : an exported CDPATH makes cd print the folder it found, which would
# put a second line into these values.
ROOT=$(CDPATH='' cd -- "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
if [ "$FOLDER_SET" = 1 ]; then
  COURSES=$(CDPATH='' cd -- "$FOLDER" && pwd)
else
  COURSES=$(CDPATH='' cd -- "$ROOT/courses" && pwd)
fi
# Never DATABASE_URL: a shell may point it at a shared or production server.
BASE_URL=${PREVIEW_DATABASE_URL:-postgres://lelastslice:lelastslice@localhost:55432/lelastslice}

if [ ! -f "$COURSES/campus.json" ]; then
  echo "refused: $COURSES has no campus.json" >&2
  exit 1
fi

# One database per courses folder, named by a hash of its path.
HASH=$(printf '%s' "$COURSES" | shasum -a 256 | cut -c1-12)
DB_NAME="lls_preview_$HASH"

# One preview of a folder at a time: a second would share the database and
# drop it under the first when it stops. A lock left by a preview that is
# gone (its pid no longer runs) counts as free.
LOCK_DIR="${TMPDIR:-/tmp}/lls-preview-$HASH.lock"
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
lock_holder() { folder_holder "$LOCK_DIR"; }
LOCKED=0
TAKING=0
DB_MADE=0
PIDS=()
cleanup() {
  # The odd expansion keeps bash 3.2 (macOS) quiet about an empty array under set -u.
  for p in ${PIDS[@]+"${PIDS[@]}"}; do kill "$p" 2>/dev/null || true; done
  for p in ${PIDS[@]+"${PIDS[@]}"}; do wait "$p" 2>/dev/null || true; done
  # The catalogue is loaded afresh at every start, so the database holds nothing to keep.
  if [ "$DB_MADE" = 1 ]; then env -i "${SERVER_ENV[@]}" "$SERVER" db drop || true; fi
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
      echo "refused: a preview of $COURSES is already running (pid $holder)" >&2
      exit 1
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
      echo "refused: a preview of $COURSES is already running (pid $holder)" >&2
      exit 1
    fi
    rm -rf "$LOCK_DIR"
    if ! mkdir "$LOCK_DIR" 2>/dev/null; then
      echo "refused: the lock of $COURSES was taken at the same moment" >&2
      exit 1
    fi
    echo $$ >"$LOCK_DIR/pid"
    LOCKED=1
    rm -rf "$LOCK_DIR.takeover"
    TAKING=0
  fi
  if [ "$LOCKED" = 0 ]; then
    echo $$ >"$LOCK_DIR/pid"
    LOCKED=1
  fi
fi

# The database server must be on this machine, and the URL may carry no query
# but sslmode and application_name: libpq style parameters such as host,
# hostaddr or dbname would override where it connects. [::1] is not taken:
# the server cannot connect to a bracketed host. Nothing here prints the URL,
# which can hold a password.
if ! PARTS=$(node -e '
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
  exit 1
fi
DB_WHERE=$(printf '%s\n' "$PARTS" | sed -n 1p)
DB_URL=$(printf '%s\n' "$PARTS" | sed -n 2p)

# cargo where rustup puts it, when the shell has not put it on the PATH.
for dir in "$HOME/.cargo/bin" /opt/homebrew/opt/rustup/bin; do
  if ! command -v cargo >/dev/null 2>&1 && [ -x "$dir/cargo" ]; then PATH="$dir:$PATH"; fi
done
if ! command -v cargo >/dev/null 2>&1; then
  echo "refused: cargo is not installed; install Rust with rustup" >&2
  exit 1
fi
# The binary cargo builds, wherever CARGO_TARGET_DIR or a cargo config puts it.
TARGET=$(cargo metadata --format-version 1 --no-deps --manifest-path "$ROOT/Cargo.toml" | node -e '
  let s = ""
  process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).target_directory))')
SERVER="$TARGET/debug/lelastslice-server"

# The server's whole environment: nothing else from this shell reaches it,
# so no mail server, Google or Apple sign in, or fake payments come along.
server_env() {
  SERVER_ENV=(
    "BIND_ADDR=127.0.0.1:$API_PORT"
    "COOKIE_SECURE=false"
    "COURSES_DIR=$COURSES"
    "DATABASE_URL=$DB_URL"
    "HOME=$HOME"
    "PATH=/usr/bin:/bin"
    "SITE_ORIGIN=http://localhost:$WEB_PORT"
  )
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
  echo "database: $DB_NAME on $DB_WHERE"
  echo "server: $SERVER"
  echo "ports: campus $WEB_PORT, server $API_PORT"
  printf 'server environment:'
  for kv in "${SERVER_ENV[@]}"; do printf ' %s' "${kv%%=*}"; done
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
node "$ROOT/packages/course-format/src/cli.ts" validate "$COURSES"

# Ports were fixed from --port above. Vite is asked for that exact port
# (--strictPort), so a miss in the check above still does not move.
server_env

echo "Building the server..."
cargo build --quiet --manifest-path "$ROOT/Cargo.toml" -p lelastslice-server
DB_MADE=1
env -i "${SERVER_ENV[@]}" "$SERVER" db ensure

STARTED=0

LOG_DIR=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview.XXXXXX")
env -i "${SERVER_ENV[@]}" "$SERVER" >"$LOG_DIR/server.log" 2>&1 &
PIDS+=($!)

env -i "${WEB_ENV[@]}" \
  "$ROOT/apps/web/node_modules/.bin/vite" "$ROOT/apps/web" --host localhost --port "$WEB_PORT" --strictPort >"$LOG_DIR/web.log" 2>&1 &
PIDS+=($!)

# pids_alive: 0 when every process this preview started is still running.
pids_alive() {
  local p
  for p in "${PIDS[@]}"; do
    if ! kill -0 "$p" 2>/dev/null; then return 1; fi
  done
  return 0
}
# A limit of 5 seconds on both probes: a listener that accepts and never
# answers must not hold the start open.
up() {
  curl -fsS --max-time 5 "http://127.0.0.1:$API_PORT/healthz" >/dev/null 2>&1 \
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
# About a minute, plus at most one round of probes (10 s). A dead pid is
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
