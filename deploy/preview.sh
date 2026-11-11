#!/usr/bin/env bash
# Preview a courses folder, such as a draft episode's worktree, in a private
# copy of the app: the server and Vite on spare ports, a database of its own
# that is dropped again on exit. docs/specs/episode-pages.md, "Previewing a
# draft". Tests: bash deploy/preview.test.sh
#
#   deploy/preview.sh [--plan] [COURSES_FOLDER]
#
# The folder defaults to the courses folder of this checkout. The database
# server is PREVIEW_DATABASE_URL, else the local test Postgres; it must be on
# this machine. --plan prints what would be used and starts nothing.
set -euo pipefail
# Ctrl+C or a kill, at any point: stop quietly. Once the preview has started,
# the EXIT trap below stops its processes and drops its database.
trap 'exit 130' INT TERM

PLAN=0
if [ "${1:-}" = "--plan" ]; then
  PLAN=1
  shift
fi
# CDPATH= : an exported CDPATH makes cd print the folder it found, which would
# put a second line into these values.
ROOT=$(CDPATH= cd -- "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
COURSES=$(CDPATH= cd -- "${1:-$ROOT/courses}" && pwd)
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
age_of() {  # seconds since the folder was last changed; BSD stat, then GNU
  local m now
  m=$(stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || echo 0)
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
# A few seconds: how long a folder may exist with no pid in it before it
# counts as left behind. A start writes its pid right after its mkdir, so a
# younger pid less folder is a start in the middle of that, and is live.
GRACE=5
age_of() {  # seconds since the folder was last changed; BSD stat, then GNU
  local m now
  m=$(stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || echo 0)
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
      rm -rf "$LOCK_DIR.takeover"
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

API_PORT=0
WEB_PORT=0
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

# A spare port: one the system hands out and frees again.
spare_port() {
  node -e "const s = require('net').createServer(); s.listen(0, '127.0.0.1', () => { console.log(s.address().port); s.close() })"
}
API_PORT=$(spare_port)
WEB_PORT=$(spare_port)
while [ "$WEB_PORT" = "$API_PORT" ]; do WEB_PORT=$(spare_port); done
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

up() { curl -fsS "http://127.0.0.1:$API_PORT/healthz" >/dev/null 2>&1 && curl -fsS "http://localhost:$WEB_PORT/" >/dev/null 2>&1; }
# Wait for both, and stop if either dies.
for _ in $(seq 1 120); do
  if up; then
    STARTED=1
    break
  fi
  for p in "${PIDS[@]}"; do
    if ! kill -0 "$p" 2>/dev/null; then
      echo "refused: a process stopped; its log follows" >&2
      cat "$LOG_DIR/server.log" "$LOG_DIR/web.log" >&2
      exit 1
    fi
  done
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
curl -fsS "http://127.0.0.1:$API_PORT/api/catalogue" | node -e "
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
