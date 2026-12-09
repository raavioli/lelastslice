#!/usr/bin/env bash
# Tests for deploy/preview.sh, mostly through its --plan mode, which prints
# what a preview would use and starts nothing. Run: bash deploy/preview.test.sh
# Set PREVIEW_TEST_DATABASE_URL to an existing local database to also check
# that the accepted hosts connect.
# Several patterns below are the script's literal text, with $ that must not
# expand, so SC2016 (no expansion in single quotes) is intended in this file.
# shellcheck disable=SC2016
set -u
SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/preview.sh"
ROOT="$(cd "$(dirname "$SCRIPT")/.." && pwd)"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

# port_busy <port>: 0 when a bind on 127.0.0.1, ::1, 0.0.0.0 or :: fails
# with EADDRINUSE or EACCES. EADDRNOTAVAIL and EAFNOSUPPORT are ignored.
# The same four address rule deploy/preview.sh uses to decide that a port
# is taken. lsof is not consulted.
port_busy() {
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
  ' "$1" >/dev/null
}

# free_lane <start>: the first port at or above start, stepping by 2, for
# which that port and the next one are both free to bind. A lane uses both.
# Searches start at 61500 or above so a lane never sits on a 60x00 demo port.
free_lane() {
  local p=$1
  while [ "$p" -le 64000 ]; do
    if ! port_busy "$p" && ! port_busy "$((p + 1))"; then
      echo "$p"
      return 0
    fi
    p=$((p + 2))
  done
  echo "no free lane port at or above $1" >&2
  return 1
}

# plan <env assignments...>: run --plan with a clean environment plus these.
# A lane port is required. This one is free, so the checks below still reach
# the behaviour they are about.
HARNESS_PORT=$(free_lane 61500) || exit 1
plan() { env -i HOME="$HOME" PATH="$PATH" "$@" bash "$SCRIPT" --plan --port "$HARNESS_PORT" "$ROOT/courses" 2>&1; }

out=$(plan PREVIEW_DATABASE_URL='postgres://u:sekret@db.example.com:5432/lls'); code=$?
if [ "$code" = 1 ] && [[ "$out" == *refused* ]] && [[ "$out" != *sekret* ]]; then ok 'a remote database server is refused, and the password is not printed'; else fail "remote host: code $code: $out"; fi

out=$(plan PREVIEW_DATABASE_URL='postgres://u:p@localhost.example.com:5432/lls'); code=$?
if [ "$code" = 1 ]; then ok 'a host that only starts with localhost is refused'; else fail "localhost.example.com: code $code: $out"; fi

out=$(plan PREVIEW_DATABASE_URL='postgres://u:sekret@localhost:5432'); code=$?
if [ "$code" = 1 ] && [[ "$out" != *sekret* ]]; then ok 'a URL with no database is refused'; else fail "no database: code $code: $out"; fi

out=$(plan DATABASE_URL='postgres://u:p@prod.example.com:5432/live'); code=$?
if [ "$code" = 0 ] && [[ "$out" == *"on localhost:55432"* ]] && [[ "$out" != *prod.example.com* ]]; then ok 'DATABASE_URL is never used; the local default is'; else fail "DATABASE_URL: code $code: $out"; fi

for host in 127.0.0.1 localhost; do
  out=$(plan PREVIEW_DATABASE_URL="postgres://u:p@$host:5433/lls?sslmode=disable"); code=$?
  if [ "$code" = 0 ] && grep -Eq "^database: lls_preview_[0-9a-f]{12} on $(printf '%s' "$host" | sed 's/[][]/\\&/g'):5433$" <<<"$out"; then ok "a local host is taken: $host"; else fail "host $host: code $code: $out"; fi
done

out=$(plan CARGO_TARGET_DIR=/tmp/lls-preview-test-target); code=$?
if [ "$code" = 0 ] && grep -qx 'server: /tmp/lls-preview-test-target/debug/lelastslice-server' <<<"$out"; then ok 'the server binary is the one cargo builds, under CARGO_TARGET_DIR'; else fail "target dir: code $code: $out"; fi

out=$(plan SMTP_HOST=mail.example.com GOOGLE_CLIENT_ID=g APPLE_CLIENT_ID=a PAYMENTS_FAKE_SECRET=x COOKIE_SECURE=true); code=$?
envline=$(grep '^server environment:' <<<"$out")
if [ "$code" = 0 ] && [ "$envline" = 'server environment: BIND_ADDR COOKIE_SECURE COURSES_DIR DATABASE_URL HOME PATH SITE_ORIGIN' ]; then ok 'the server gets only its allowlist, none of the shell'"'"'s sign in or payment settings'; else fail "environment: code $code: $envline"; fi

for query in 'host=prod.example.com' 'hostaddr=192.0.2.1' 'dbname=lelastslice' 'user=postgres' 'port=6543' 'sslmode=disable&host=prod.example.com'; do
  out=$(plan PREVIEW_DATABASE_URL="postgres://u:p@localhost:5432/lls?$query"); code=$?
  if [ "$code" = 1 ] && [[ "$out" == *refused* ]]; then ok "a query that could point elsewhere is refused: $query"; else fail "query $query: code $code: $out"; fi
done
out=$(plan PREVIEW_DATABASE_URL='postgres://u:p@localhost:5432/lls?sslmode=disable&application_name=lls'); code=$?
if [ "$code" = 0 ]; then ok 'sslmode and application_name are taken'; else fail "allowed query: code $code: $out"; fi

out=$(plan PREVIEW_DATABASE_URL='postgres://u:p@[::1]:5432/lls'); code=$?
if [ "$code" = 1 ]; then ok '[::1] is refused: the server cannot connect to a bracketed host'; else fail "[::1]: code $code: $out"; fi

out=$(plan); code=$?
webline=$(grep '^web environment:' <<<"$out")
if [ "$code" = 0 ] && [ "$webline" = 'web environment: API_TARGET HOME PATH TMPDIR' ]; then ok 'Vite gets only its allowlist too'; else fail "web environment: code $code: $webline"; fi

# --plan prints the allowlists; this checks the launches use them, with env -i.
runs=$(grep -c '"$SERVER"' "$SCRIPT")
clean_runs=$(grep -c 'env -i "${SERVER_ENV\[@\]}" "$SERVER"' "$SCRIPT")
if [ "$runs" -gt 0 ] && [ "$runs" = "$clean_runs" ]; then ok "every run of the server binary ($runs) is env -i with its allowlist"; else fail "server runs: $clean_runs of $runs clean"; fi
if grep -B1 'node_modules/.bin/vite' "$SCRIPT" | grep -q 'env -i "${WEB_ENV\[@\]}"'; then ok 'Vite starts with env -i and its allowlist'; else fail 'Vite does not start under env -i'; fi

# One preview per folder at a time: a second is refused while the first's lock is held.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
hash=$(printf '%s' "$ROOT/courses" | shasum -a 256 | cut -c1-12)
mkdir "$LOCKS/lls-preview-$hash.lock"
echo $$ >"$LOCKS/lls-preview-$hash.lock/pid"
out=$(plan TMPDIR="$LOCKS"); code=$?
if [ "$code" = 0 ] && grep -qx "lock: held by pid $$" <<<"$out"; then ok 'the plan names a live lock holder'; else fail "plan lock: code $code: $out"; fi
# A real start, but with a database URL that is refused right after the lock
# check, so a broken lock check can never start a whole preview here.
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'a second preview of the same folder is refused, and the lock is left alone'; else fail "second preview: code $code: $out"; fi
sleep 0 & dead=$!
wait "$dead"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
out=$(plan TMPDIR="$LOCKS"); code=$?
if [ "$code" = 0 ] && grep -qx 'lock: free' <<<"$out"; then ok 'a lock left by a preview that is gone counts as free'; else fail "stale lock: code $code: $out"; fi
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *refused* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock" ]; then ok 'a start that stops takes over a stale lock and then lets it go'; else fail "lock release: code $code: $out"; fi
rm -rf "$LOCKS"

# A takeover of a stale lock is atomic: while one start holds the takeover, a
# second is refused and the stale lock is left alone.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
sleep 0 & dead=$!
wait "$dead"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
echo $$ >"$LOCKS/lls-preview-$hash.lock.takeover/pid"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"taking over"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ] && [ -d "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'a second takeover is refused while the first holds the lock'; else fail "second takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# A takeover folder left by a start that died blocks nothing: its pid is gone,
# so the next start removes it, takes the stale lock, and lets both go.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
sleep 0 & dead=$!
wait "$dead"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock.takeover/pid"
out=$(plan TMPDIR="$LOCKS"); code=$?
if [ "$code" = 0 ] && grep -qx 'lock: free' <<<"$out"; then ok 'the plan calls a lock with a dead takeover free'; else fail "plan, dead takeover: code $code: $out"; fi
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"taking over"* ]] && [[ "$out" == *"PREVIEW_DATABASE_URL"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock" ] && [ ! -e "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'a takeover folder with a dead pid is removed and the start goes on'; else fail "dead takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# The same for a takeover folder with no pid at all once it is old.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock.takeover"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"taking over"* ]] && [[ "$out" == *"PREVIEW_DATABASE_URL"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'an old takeover folder with no pid is removed and the start goes on'; else fail "old pid less takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# A fresh takeover folder with no pid yet is a start in the middle of writing it: refused.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"taking over"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'a young takeover folder with no pid is refused, not removed'; else fail "young takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# A fresh lock has no pid for a moment after its mkdir. A second start in that
# moment must not read it as stale and take it over: young and pid less is live.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'a young lock with no pid yet is treated as live'; else fail "young lock: code $code: $out"; fi
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"already running"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock" ]; then ok 'an old lock with no pid is stale and taken over'; else fail "old pid less lock: code $code: $out"; fi
rm -rf "$LOCKS"

# GNU stat (the Linux runner) fails on -f but still prints a filesystem report
# on stdout; the age of a young pid less lock must still be read from -c %Y.
FAKEBIN=$(mktemp -d "${TMPDIR:-/tmp}/lls-gnustat.XXXXXX")
cat >"$FAKEBIN/stat" <<'EOS'
#!/bin/bash
# stands in for GNU stat: -f is a filesystem report and an error, -c %Y is the epoch
if [ "$1" = -c ] && [ "$2" = %Y ]; then perl -e 'print((stat $ARGV[0])[9], "\n")' "$3"; exit 0; fi
printf '  File: "%s"\n    ID: 0 Namelen: 255 Type: ext2/ext3\nBlock size: 4096\n' "$2"
exit 1
EOS
chmod +x "$FAKEBIN/stat"
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$FAKEBIN:$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'under GNU style stat a young pid less lock is still live'; else fail "GNU stat young lock: code $code: $out"; fi
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$FAKEBIN:$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"already running"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock" ]; then ok 'under GNU style stat an old pid less lock is stale'; else fail "GNU stat old lock: code $code: $out"; fi
rm -rf "$LOCKS" "$FAKEBIN"

# One definition of each lock helper, and a dead takeover folder is renamed to
# a name only one start can win before it is removed, never removed in place.
for fn in age_of folder_holder; do
  n=$(grep -c "^$fn() {" "$SCRIPT")
  if [ "$n" = 1 ]; then ok "$fn is defined once"; else fail "$fn is defined $n times"; fi
done
if grep -q 'mv "$LOCK_DIR.takeover" "$LOCK_DIR.takeover.dead.$$"' "$SCRIPT"; then ok 'a dead takeover folder is renamed away before it is removed'; else fail 'the dead takeover folder is removed in place'; fi

# ROOT and the courses folder are one line each whatever CDPATH holds: with
# CDPATH naming the repo root, a relative cd prints the folder it went to.
out=$(cd "$ROOT" && env -i HOME="$HOME" PATH="$PATH" CDPATH="$ROOT:." bash deploy/preview.sh --plan --port "$HARNESS_PORT" courses 2>&1); code=$?
if [ "$code" = 0 ] && [ "$(grep -c '^courses: ' <<<"$out")" = 1 ] && grep -qx "courses: $(cd -P "$ROOT" && pwd -P)/courses" <<<"$out" && [ "$(wc -l <<<"$out")" -le 12 ]; then ok 'ROOT and the courses folder are one line under an exported CDPATH'; else fail "CDPATH: code $code: $out"; fi
if ! grep -Eq '^[A-Z]+=\$\(cd ' "$SCRIPT"; then ok 'no bare cd in a command substitution'; else fail 'a bare cd remains'; fi

# The preview stops, non zero, when either process it started dies after start.
# A stand in tree: fake cargo, server, Vite and curl, so nothing real starts.
fake_preview() { # $1 = which process to kill: server or vite
  local f out_file pid code i
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-fake.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\necho $$ >"%s/server.pid"\nprintf "listening addr=%%s\\n" "$BIND_ADDR"\nexec sleep 300\n' "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\necho $$ >"%s/vite.pid"\nprintf "ready in 1 ms\\n"\nexec sleep 300\n' "$f" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$HARNESS_PORT" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  for i in $(seq 1 100); do grep -q '^Logs:' "$out_file" 2>/dev/null && break; sleep 0.2; done
  if ! grep -q '^Logs:' "$out_file"; then echo "did not start: $(cat "$out_file")"; kill "$pid" 2>/dev/null; rm -rf "$f"; return 99; fi
  # The stand in writes its pid file as it starts; the preview can say Logs: first.
  for i in $(seq 1 50); do [ -s "$f/$1.pid" ] && break; sleep 0.1; done
  kill "$(cat "$f/$1.pid")" 2>/dev/null
  code=99
  for i in $(seq 1 50); do
    if ! kill -0 "$pid" 2>/dev/null; then wait "$pid"; code=$?; break; fi
    sleep 0.2
  done
  if [ "$code" = 99 ]; then kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; fi
  rm -rf "$f"
  return "$code"
}
for which in server vite; do
  out=$(fake_preview "$which"); code=$?
  if [ "$code" != 0 ] && [ "$code" != 99 ]; then ok "the preview exits non zero when $which is killed after start (code $code)"; else fail "kill $which: code $code: $out"; fi
done

# The stand in server exits at once. Curl answers only once that pid is dead,
# the way another preview on the same ports would. The wait must notice the
# dead pid before it trusts that answer, and must not print campus links.
lost_race() {
  local f lane out_file pid code i
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-race.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\npid=$(cat "%s/server.pid" 2>/dev/null || true)\nif [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then exit 0; fi\nexit 1\n' "$f" >"$f/bin/curl"
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\necho $$ >"%s/server.pid"\nexit 1\n' "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nexec sleep 300\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  lane=$(free_lane 62900) || { echo "no free port"; rm -rf "$f"; return 1; }
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  code=99
  for i in $(seq 1 100); do
    if ! kill -0 "$pid" 2>/dev/null; then wait "$pid"; code=$?; break; fi
    sleep 0.2
  done
  if [ "$code" = 99 ]; then kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null || true; fi
  printf '%s\n' "$code"
  cat "$out_file" 2>/dev/null || true
  rm -rf "$f"
}
race_out=$(lost_race); race_code=$(printf '%s\n' "$race_out" | sed -n 1p); race_body=$(printf '%s\n' "$race_out" | sed 1d)
if [ "$race_code" != 0 ] && [ "$race_code" != 99 ] && [[ "$race_body" == *"a process stopped"* ]] && [[ "$race_body" != *"campus: http://"* ]]; then
  ok 'a start whose process has already exited does not print another preview'"'"'s links'
else
  fail "lost race: code $race_code: $race_body"
fi

# With a database to try (CI sets one), the hosts that are taken really connect:
# db ensure on a database that exists changes nothing.
if [ -n "${PREVIEW_TEST_DATABASE_URL:-}" ]; then
  server=$(plan | sed -n 's/^server: //p')
  port=$(node -e 'console.log(new URL(process.argv[1]).port || "5432")' "$PREVIEW_TEST_DATABASE_URL")
  creds=$(node -e 'const u = new URL(process.argv[1]); console.log(u.username + ":" + u.password)' "$PREVIEW_TEST_DATABASE_URL")
  dbname=$(node -e 'console.log(new URL(process.argv[1]).pathname.slice(1))' "$PREVIEW_TEST_DATABASE_URL")
  for host in localhost 127.0.0.1; do
    out=$(env -i PATH=/usr/bin:/bin DATABASE_URL="postgres://$creds@$host:$port/$dbname" "$server" db ensure 2>&1); code=$?
    if [ "$code" = 0 ] && [ "$out" = "database $dbname exists" ]; then ok "the server connects through $host"; else fail "connect $host: code $code: $out"; fi
  done
else
  echo "skip  connecting through each host: PREVIEW_TEST_DATABASE_URL is not set"
fi

# A lane port is required. The campus is served on it and the server on the
# next port. A taken port stops the preview before anything starts. Listeners
# opened here are killed on the way out, including when a test fails early.
HELD=()
PREVIEW_PIDS=()
release_held() {
  local p
  for p in ${HELD[@]+"${HELD[@]}"}; do
    kill "$p" 2>/dev/null || true
    wait "$p" 2>/dev/null || true
  done
  HELD=()
  for p in ${PREVIEW_PIDS[@]+"${PREVIEW_PIDS[@]}"}; do
    kill "$p" 2>/dev/null || true
    wait "$p" 2>/dev/null || true
  done
  PREVIEW_PIDS=()
}
trap release_held EXIT

# port_listening <port> [host]: 0 when a connect to host succeeds. host
# defaults to 127.0.0.1. A bind probe must not be used here: it can win
# the race and make the listener fail with the address in use.
port_listening() {
  node -e '
    const s = require("net").connect({port: Number(process.argv[1]), host: process.argv[2]}, () => {
      s.end();
      process.exit(0);
    });
    s.on("error", () => process.exit(1));
  ' "$1" "${2:-127.0.0.1}" >/dev/null
}

# occupy <port> [host]: listen on host until release_held kills it. host
# defaults to 127.0.0.1. A listen on :: is IPv6 only, so it does not also
# hold 0.0.0.0. A just closed probe can still own the port for a moment,
# so the listen retries when the address is in use.
occupy() {
  local host=${2:-127.0.0.1}
  node -e '
    const net = require("net");
    const port = Number(process.argv[1]);
    const host = process.argv[2];
    const s = net.createServer();
    function listen() {
      s.once("error", (err) => {
        if (err.code === "EADDRINUSE") setTimeout(listen, 30);
        else process.exit(1);
      });
      const opts = { port, host };
      if (host === "::" || host === "::1") opts.ipv6Only = true;
      s.listen(opts);
    }
    listen();
    setInterval(() => {}, 1000);
  ' "$1" "$host" >/dev/null 2>&1 &
  HELD+=("$!")
  local i=0 probe=$host
  if [ "$host" = "0.0.0.0" ]; then probe=127.0.0.1; fi
  if [ "$host" = "::" ]; then probe=::1; fi
  while [ "$i" -lt 50 ]; do
    if port_listening "$1" "$probe"; then return 0; fi
    i=$((i + 1))
    sleep 0.05
  done
  echo "listener did not bind $1 on $host" >&2
  return 1
}

out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [ "$out" = "refused: --port is required: the campus listens on it and the server on the next port, for example --port 60100" ]; then
  ok 'a lane port is required'
else
  fail "missing port: code $code: $out"
fi

expect_ports() { # $1 lane, $2 label
  local out code server
  server=$(($1 + 1))
  out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan --port "$1" "$ROOT/courses" 2>&1); code=$?
  if [ "$code" = 0 ] && grep -qx "ports: campus $1, server $server" <<<"$out"; then ok "$2"; else fail "$2: code $code: $out"; fi
}
expect_ports 60100 'the campus uses the lane port and the server the next port'
expect_ports 1024 '1024 is the lowest lane port'
expect_ports 65534 '65534 is the highest lane port, and its server port is 65535'

bad_port() { # $1 value, $2 label
  local out code
  out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan --port "$1" "$ROOT/courses" 2>&1); code=$?
  if [ "$code" = 1 ] && [ "$out" = "refused: the lane port must be an integer from 1024 to 65534, so the server port (the next one) stays at most 65535; got: $1" ]; then
    ok "$2"
  else
    fail "$2: code $code: $out"
  fi
}
bad_port abc 'a lane port that is not a number is refused'
bad_port 60.5 'a lane port with a fraction is refused'
bad_port 60100x 'a lane port with trailing junk is refused'
bad_port 0 'a lane port of 0 is refused'
bad_port 80 'a lane port below 1024 is refused'
bad_port 1023 'a lane port of 1023 is refused'
bad_port 65535 'a lane port of 65535 is refused because the server port would be 65536'
bad_port 65536 'a lane port above 65535 is refused'
bad_port 70000 'a lane port of 70000 is refused'

# The folder may come before the options, and --port=PORT is the same as --port PORT.
out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" "$ROOT/courses" --plan --port 60100 2>&1); code=$?
if [ "$code" = 0 ] && grep -qx 'ports: campus 60100, server 60101' <<<"$out"; then
  ok 'a courses folder before --port is accepted'
else
  fail "folder before port: code $code: $out"
fi
out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan --port=60100 "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 0 ] && grep -qx 'ports: campus 60100, server 60101' <<<"$out"; then
  ok '--port=PORT is accepted'
else
  fail "port equals: code $code: $out"
fi

# A real start, stopped by a bad database URL if the port check is missing,
# so a broken check cannot build or leave a server running. The port check
# has to win, and name the port and the process that holds it.
taken_port() { # $1 which port to hold: lane or server; $2 label
  local lane server held_port holder out code tmp lock dead snapshot named
  lane=$(free_lane 62500) || { fail "$2: no free port"; return; }
  if [ "$lane" -lt 61500 ]; then fail "$2: lane $lane is below 61500"; return; fi
  server=$((lane + 1))
  if [ "$1" = lane ]; then held_port=$lane; else held_port=$server; fi
  if ! occupy "$held_port"; then
    release_held
    fail "$2: could not occupy $held_port"
    return
  fi
  holder=${HELD[${#HELD[@]}-1]}
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-taken.XXXXXX")
  # A stale lock is already here. The port check runs before the lock, so a
  # refusal leaves this folder and its dead pid exactly as they were.
  lock="$tmp/lls-preview-$hash.lock"
  mkdir "$lock"
  sleep 0 &
  dead=$!
  wait "$dead"
  printf '%s\n' "$dead" >"$lock/pid"
  printf 'stale\n' >"$lock/note"
  snapshot=$(cksum "$lock/pid" "$lock/note")
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  # lsof names the holder by its command: "node" on macOS, but Node 26 on
  # Linux shows as "node-Main" (measured on GitHub's ubuntu-24.04-arm, CI run
  # 48353604526), so the name is matched by its "node" prefix and the pid
  # exactly.
  named=0
  if command -v lsof >/dev/null 2>&1; then
    if [[ "$out" == *"refused: port $held_port is taken by node"*" (pid $holder)"* ]]; then named=1; fi
  elif [[ "$out" == *"refused: port $held_port is taken (lsof is not installed)"* ]]; then
    named=1
  fi
  if [ "$code" = 1 ] && [ "$named" = 1 ] && [[ "$out" != *"PREVIEW_DATABASE_URL"* ]] && [[ "$out" != *"Building the server"* ]] && [[ "$out" != *"campus:"* ]] && [ "$(cksum "$lock/pid" "$lock/note" 2>/dev/null)" = "$snapshot" ]; then
    ok "$2"
  else
    fail "$2: code $code: $out"
  fi
  release_held
  rm -rf "$tmp"
}
taken_port lane 'a taken lane port stops the preview and names the port and its holder'
taken_port server 'a taken server port stops the preview and names the port and its holder'

# toolbin <command...>: a directory of symlinks to those commands and nothing else.
toolbin() {
  local d tool src
  d=$(mktemp -d "${TMPDIR:-/tmp}/lls-toolbin.XXXXXX")
  for tool in "$@"; do
    src=$(command -v "$tool") || { echo "missing tool $tool" >&2; rm -rf "$d"; return 1; }
    ln -s "$src" "$d/$tool"
  done
  printf '%s\n' "$d"
}

# A free port, with node and the other tools but no lsof, still gets past the
# port check. Missing lsof is not itself a refusal.
no_lsof_free() {
  local bindir lane out code tmp
  bindir=$(toolbin node bash dirname shasum cut mkdir rm) || { fail 'free port without lsof: toolbin'; return; }
  lane=$(free_lane 62400) || { fail 'free port without lsof: no free port'; rm -rf "$bindir"; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-nolsof.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$bindir" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  rm -rf "$tmp" "$bindir"
  if [ "$code" = 1 ] && [[ "$out" == *"PREVIEW_DATABASE_URL"* ]] && [[ "$out" != *"lsof"* ]]; then
    ok 'a free port does not need lsof'
  else
    fail "free port without lsof: code $code: $out"
  fi
}
no_lsof_free

# A taken port on that same PATH is still refused, and the message says lsof
# is not installed rather than naming a holder.
no_lsof_taken() {
  local bindir lane out code tmp
  bindir=$(toolbin node bash dirname shasum cut mkdir rm) || { fail 'taken port without lsof: toolbin'; return; }
  lane=$(free_lane 62600) || { fail 'taken port without lsof: no free port'; rm -rf "$bindir"; return; }
  if ! occupy "$lane"; then
    release_held
    rm -rf "$bindir"
    fail "taken port without lsof: could not occupy $lane"
    return
  fi
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-nolsof.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$bindir" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  release_held
  rm -rf "$tmp" "$bindir"
  if [ "$code" = 1 ] && [ "$out" = "refused: port $lane is taken (lsof is not installed)" ]; then
    ok 'a taken port is refused without lsof, and the message says lsof is not installed'
  else
    fail "taken port without lsof: code $code: $out"
  fi
}
no_lsof_taken

# lsof is on PATH but sees nothing (a stand in). The bind probe still refuses,
# and the message says the holder is not visible.
blind_lsof_taken() {
  local bindir lane out code tmp expect
  bindir=$(toolbin node bash dirname shasum cut awk mkdir rm) || { fail 'blind lsof: toolbin'; return; }
  printf '#!/bin/bash\nexit 0\n' >"$bindir/lsof"
  chmod +x "$bindir/lsof"
  lane=$(free_lane 62700) || { fail 'blind lsof: no free port'; rm -rf "$bindir"; return; }
  if ! occupy "$lane"; then
    release_held
    rm -rf "$bindir"
    fail "blind lsof: could not occupy $lane"
    return
  fi
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-blind.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$bindir" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  release_held
  rm -rf "$tmp" "$bindir"
  expect="refused: port $lane is taken (its holder is not visible to lsof)"
  if [ "$code" = 1 ] && [ "$out" = "$expect" ]; then
    ok 'a taken port lsof cannot see is still refused, and the message says so'
  else
    fail "blind lsof: code $code: $out"
  fi
}
blind_lsof_taken

# The harness itself must find a free lane and occupy a port with no lsof.
harness_without_lsof() {
  local bindir held_port code
  bindir=$(toolbin node bash sleep) || { fail 'harness without lsof: toolbin'; return; }
  held_port=$(free_lane 62800) || { fail 'harness without lsof: no free port'; rm -rf "$bindir"; return; }
  if ! occupy "$held_port"; then
    release_held
    rm -rf "$bindir"
    fail "harness without lsof: could not occupy $held_port"
    return
  fi
  code=0
  # A fresh shell, so its listener is not a job of this one, and PATH is
  # only that shell's. The helpers are the functions defined above.
  export -f port_busy free_lane occupy release_held port_listening
  env PATH="$bindir" bash -c '
    p=$(free_lane 62800) || exit 2
    if [ "$p" = "$1" ]; then exit 4; fi
    if ! occupy "$p"; then release_held; exit 3; fi
    release_held
    exit 0
  ' bash "$held_port" || code=$?
  release_held
  rm -rf "$bindir"
  if [ "$code" = 0 ]; then
    ok 'finding a free lane and occupying a port do not need lsof'
  else
    fail "harness without lsof: code $code"
  fi
}
harness_without_lsof

# have_ipv6: 0 when this host can listen on ::1.
have_ipv6() {
  node -e '
    const s = require("net").createServer();
    s.once("error", () => process.exit(1));
    s.listen({ port: 0, host: "::1", ipv6Only: true }, () => s.close(() => process.exit(0)));
  ' >/dev/null 2>&1
}

# held_on <host> <label> <search>: a listener on host stops the preview
# before anything starts. lsof is kept off PATH, so the refusal is the bind
# probes, and port_busy must agree. IPv6 hosts are skipped with a note when
# this machine has no IPv6. A listen on :: is IPv6 only.
held_on() {
  local host=$1 label=$2 base=$3
  local bindir lane out code tmp busy
  if [ "$host" = "::" ] || [ "$host" = "::1" ]; then
    if ! have_ipv6; then
      echo "skip  $label: this host has no IPv6"
      return
    fi
  fi
  bindir=$(toolbin node bash dirname shasum cut mkdir rm) || { fail "$label: toolbin"; return; }
  lane=$(free_lane "$base") || { fail "$label: no free port"; rm -rf "$bindir"; return; }
  if ! occupy "$lane" "$host"; then
    release_held
    rm -rf "$bindir"
    fail "$label: could not occupy $lane on $host"
    return
  fi
  busy=0
  if port_busy "$lane"; then busy=1; fi
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-held.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$bindir" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  release_held
  rm -rf "$tmp" "$bindir"
  if [ "$code" = 1 ] && [ "$out" = "refused: port $lane is taken (lsof is not installed)" ] && [ "$busy" = 1 ]; then
    ok "$label"
  else
    fail "$label: code $code busy $busy: $out"
  fi
}
held_on 127.0.0.1 'a listener on 127.0.0.1 is refused' 62900
held_on '::1' 'a listener on ::1 is refused' 63000
held_on 0.0.0.0 'a listener on 0.0.0.0 is refused' 63100
held_on '::' 'a listener on :: is refused' 63200

# lsof reports a listener on a port every bind can still take. That report
# counts as taken, and the message names the holder lsof printed.
lsof_listener_counts() {
  local bindir lane out code tmp expect
  bindir=$(mktemp -d "${TMPDIR:-/tmp}/lls-fakelsof.XXXXXX")
  cat >"$bindir/lsof" <<'EOS'
#!/bin/bash
printf '%s\n' 'COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME' 'python 4242 user 3u IPv4 0x1 0t0 TCP *:9 (LISTEN)'
EOS
  chmod +x "$bindir/lsof"
  lane=$(free_lane 63400) || { fail 'lsof listener: no free port'; rm -rf "$bindir"; return; }
  if port_busy "$lane"; then
    fail "lsof listener: $lane is already busy"
    rm -rf "$bindir"
    return
  fi
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-lsof.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$bindir:$PATH" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" "$ROOT/courses" 2>&1); code=$?
  rm -rf "$tmp" "$bindir"
  expect="refused: port $lane is taken by python (pid 4242)"
  if [ "$code" = 1 ] && [ "$out" = "$expect" ]; then
    ok 'a listener lsof reports is taken even when every bind succeeds'
  else
    fail "lsof listener: code $code: $out"
  fi
}
lsof_listener_counts

# links_need_own_logs <server line> <vite line> <label>
# Stand ins answer every curl, so up() succeeds at once. The campus links
# must stay unprinted for a couple of seconds unless the server log shows
# its listening line and the Vite log shows its ready line. The server is
# alive and not yet bound while it reaches the database, so an answer alone
# can belong to another preview.
links_need_own_logs() {
  local server_snip=$1 vite_snip=$2 label=$3
  local f lane pid i out_file appeared alive
  lane=$(free_lane 63600) || { fail "$label: no free port"; return; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-logs.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  {
    echo '#!/bin/bash'
    echo 'if [ "$1" = db ]; then exit 0; fi'
    printf 'printf "%%s\\n" "$BIND_ADDR" >"%s/bind"\n' "$f"
    printf '%s\n' "$server_snip"
    echo 'exec sleep 300'
  } >"$f/target/debug/lelastslice-server"
  {
    echo '#!/bin/bash'
    printf 'printf "%%s\\n" "$@" >"%s/vite.args"\n' "$f"
    printf '%s\n' "$vite_snip"
    echo 'exec sleep 300'
  } >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  if ! "$f/bin/curl" -fsS "http://127.0.0.1:9/healthz" >/dev/null; then
    rm -rf "$f"
    fail "$label: the curl stand in does not answer"
    return
  fi
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  # Ten seconds: long enough for a start that trusts up() to print the links,
  # and short of the preview giving up. The lines we asked the stand ins to
  # print must be in their logs, so a preview that has not reached the wait
  # cannot pass.
  want_listen=0
  want_ready=0
  case $server_snip in *listening*) want_listen=1 ;; esac
  case $vite_snip in *"ready in"*) want_ready=1 ;; esac
  appeared=0
  i=0
  while [ "$i" -lt 40 ]; do
    if grep -q "campus: http://localhost:$lane/" "$out_file" 2>/dev/null; then appeared=1; break; fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    i=$((i + 1))
    sleep 0.25
  done
  alive=0
  if kill -0 "$pid" 2>/dev/null; then alive=1; fi
  listen_seen=0
  ready_seen=0
  if grep -R -q -F "listening" "$f/tmp" 2>/dev/null; then listen_seen=1; fi
  if grep -R -q -F "ready in" "$f/tmp" 2>/dev/null; then ready_seen=1; fi
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  PREVIEW_PIDS=()
  if [ "$appeared" = 0 ] && [ "$alive" = 1 ] && [ "$listen_seen" = "$want_listen" ] && [ "$ready_seen" = "$want_ready" ]; then
    ok "$label"
  else
    fail "$label: appeared=$appeared alive=$alive listen=$listen_seen/$want_listen ready=$ready_seen/$want_ready: $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
  fi
  rm -rf "$f"
}
links_need_own_logs ':' 'printf "ready in 1 ms\n"' 'answers are not trusted until the server log says it is listening'
links_need_own_logs 'printf "listening addr=%s\n" "$BIND_ADDR"' ':' 'answers are not trusted until the Vite log says it is ready'

# The running preview, with stand ins for cargo, the server and Vite, must
# actually bind those two ports: the plan line alone does not prove it.
ports_used() {
  local f lane out_file pid i why
  lane=$(free_lane 63500) || { echo "no free port"; return 1; }
  if [ "$lane" -lt 61500 ]; then echo "lane $lane is below 61500"; return 1; fi
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-ports.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nprintf "%%s\\n" "$BIND_ADDR" >"%s/bind"\nprintf "listening addr=%%s\\n" "$BIND_ADDR"\nexec sleep 300\n' "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nprintf "%%s\\n" "$@" >"%s/vite.args"\nprintf "ready in 1 ms\\n"\nexec sleep 300\n' "$f" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  i=0
  while [ "$i" -lt 100 ]; do
    if grep -q "campus: http://localhost:$lane/" "$out_file" 2>/dev/null && [ -s "$f/bind" ] && [ -s "$f/vite.args" ]; then break; fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    i=$((i + 1))
    sleep 0.2
  done
  why=
  if [ ! -s "$f/bind" ] || ! grep -qx "127.0.0.1:$((lane + 1))" "$f/bind"; then why="bind $(cat "$f/bind" 2>/dev/null || true)"; fi
  if [ ! -s "$f/vite.args" ] || ! grep -qx "$lane" "$f/vite.args"; then
    why="$why vite"
    if [ -f "$f/vite.args" ]; then why="$why $(tr '\n' ' ' <"$f/vite.args")"; fi
  fi
  if [ ! -s "$f/vite.args" ] || ! grep -qx -- '--strictPort' "$f/vite.args"; then
    why="$why strictPort"
  fi
  if ! grep -q "campus: http://localhost:$lane/" "$out_file" 2>/dev/null; then why="$why campus $(cat "$out_file" 2>/dev/null)"; fi
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  PREVIEW_PIDS=()
  rm -rf "$f"
  if [ -n "$why" ]; then echo "ports not used ($why)"; return 1; fi
  return 0
}
out=$(ports_used); code=$?
if [ "$code" = 0 ]; then ok 'the running preview serves the campus on the lane port and the server on the next port'; else fail "ports used: code $code: $out"; fi

# stop_tree <pid>: end a preview and every process it started. A plain kill
# waits while the preview is blocked in curl, so this uses KILL, children first.
stop_tree() {
  local p=$1 c
  while IFS= read -r c; do
    [ -n "$c" ] || continue
    stop_tree "$c"
  done < <(ps -ax -o pid=,ppid= | awk -v p="$p" '$2 == p { print $1 }')
  kill -9 "$p" 2>/dev/null || true
}

# The listening line has to name this preview's server port, and the port
# has to end there. The stand in logs 127.0.0.1 and the server port with
# one more digit, Vite is ready, and every curl is answered. That must not
# print campus links. The start keeps waiting and then stops, or it is
# still waiting when its own minute is up.
other_port_listening() {
  local f lane pid out_file start_s elapsed code appeared
  lane=$(free_lane 63700) || { fail 'other port: no free port'; return; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-otherport.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nprintf "listening addr=127.0.0.1:%s1\\n"\nexec sleep 300\n' "$((lane + 1))" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nprintf "ready in 1 ms\\n"\nexec sleep 300\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  start_s=$(date +%s)
  code=99
  appeared=0
  # A little past the start's own minute. Links before that are a fail.
  while [ $(( $(date +%s) - start_s )) -lt 80 ]; do
    if grep -q "campus: http://localhost:$lane/" "$out_file" 2>/dev/null; then
      appeared=1
      break
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      code=$?
      break
    fi
    sleep 0.25
  done
  elapsed=$(( $(date +%s) - start_s ))
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    wait "$pid" 2>/dev/null || true
  fi
  PREVIEW_PIDS=()
  if [ "$appeared" = 1 ]; then
    fail "other port: links appeared after ${elapsed}s: $(tr '\n' ' ' <"$out_file")"
  elif [ "$code" != 99 ] && [ "$code" != 0 ] && grep -q 'did not answer' "$out_file"; then
    ok 'a listening line for another port prints no links and the start then stops'
  elif [ "$code" = 99 ] && [ "$appeared" = 0 ]; then
    ok 'a listening line for another port prints no links and the start keeps waiting'
  else
    fail "other port: code $code after ${elapsed}s: $(tr '\n' ' ' <"$out_file")"
  fi
  rm -rf "$f"
}
other_port_listening

# A listener that accepts and never finishes a response. The stand in is a
# node server: it logs the real listening line, then leaves the response
# open. The start has to end within its minute with a clear refusal, and
# it must have accepted a connection (so a refused connect cannot pass).
quiet_listener() {
  local f lane pid out_file start_s elapsed code accepted
  lane=$(free_lane 63820) || { fail 'quiet listener: no free port'; return; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-quiet.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  cat >"$f/quiet.js" <<'JS'
const http = require("http");
const fs = require("fs");
const mark = process.argv[2];
const addr = process.env.BIND_ADDR;
const colon = addr.lastIndexOf(":");
const host = addr.slice(0, colon);
const port = Number(addr.slice(colon + 1));
const server = http.createServer((req, res) => {
  fs.writeFileSync(mark, "accepted\n");
});
server.listen({ host, port }, () => {
  process.stdout.write("listening addr=" + addr + "\n");
});
setInterval(() => {}, 1000);
JS
  node_bin=$(command -v node)
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nexec %s "%s/quiet.js" "%s/accepted"\n' "$node_bin" "$f" "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nprintf "ready in 1 ms\\n"\nexec sleep 300\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  start_s=$(date +%s)
  code=99
  # The start's minute, plus one 5 second probe, plus slack.
  while [ $(( $(date +%s) - start_s )) -lt 100 ]; do
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      code=$?
      break
    fi
    sleep 0.25
  done
  elapsed=$(( $(date +%s) - start_s ))
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    wait "$pid" 2>/dev/null || true
  fi
  PREVIEW_PIDS=()
  if [ -s "$f/accepted" ]; then accepted=yes; else accepted=no; fi
  if [ "$code" != 99 ] && [ "$code" != 0 ] && [ "$elapsed" -ge 45 ] && [ "$elapsed" -le 100 ] && [ "$accepted" = yes ] && grep -q 'the server or Vite did not answer' "$out_file" && ! grep -q 'campus: http://' "$out_file"; then
    ok 'a listener that never answers ends the start within its minute, with a clear refusal'
  else
    fail "quiet listener: code $code after ${elapsed}s accepted=$accepted: $(tr '\n' ' ' <"$out_file")"
  fi
  rm -rf "$f"
}
quiet_listener

# The campus page curl in up() has its own 5 second limit. The Vite stand in
# listens on the lane port, prints the ready line, accepts the connection
# and never answers. The server answers at once. The start has to end within
# its bound with the clear refusal, and the stand in must have accepted a
# connection (so a refused connect cannot pass).
quiet_vite() {
  local f lane pid out_file start_s elapsed code accepted node_bin
  lane=$(free_lane 63980) || { fail 'quiet vite: no free port'; return; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-quietvite.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  cat >"$f/api.js" <<'JS'
const http = require("http");
const addr = process.env.BIND_ADDR;
const colon = addr.lastIndexOf(":");
const host = addr.slice(0, colon);
const port = Number(addr.slice(colon + 1));
const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("ok");
});
server.listen({ host, port }, () => {
  process.stdout.write("listening addr=" + addr + "\n");
});
setInterval(() => {}, 1000);
JS
  cat >"$f/web.js" <<'JS'
const http = require("http");
const fs = require("fs");
const mark = process.argv[2];
const port = Number(process.argv[3]);
function handler() {
  fs.writeFileSync(mark, "accepted\n");
}
let pending = 2;
function up() {
  pending -= 1;
  if (pending === 0) process.stdout.write("ready in 1 ms\n");
}
function serve(host, ipv6Only) {
  const s = http.createServer(handler);
  // Timeouts off: the stand in never finishes a response. Curl's own limit ends the probe.
  s.requestTimeout = 0;
  s.headersTimeout = 0;
  s.timeout = 0;
  s.once("error", () => up());
  const opts = { host, port };
  if (ipv6Only) opts.ipv6Only = true;
  s.listen(opts, () => up());
}
serve("127.0.0.1", false);
serve("::1", true);
setInterval(() => {}, 1000);
JS
  node_bin=$(command -v node)
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nexec %s "%s/api.js"\n' "$node_bin" "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nport=\nprev=\nfor arg in "$@"; do\n  if [ "$prev" = "--port" ]; then port=$arg; fi\n  prev=$arg\ndone\nexec %s "%s/web.js" "%s/accepted" "$port"\n' "$node_bin" "$f" "$f" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  start_s=$(date +%s)
  code=99
  # The start's minute, plus one round of probes, plus slack.
  while [ $(( $(date +%s) - start_s )) -lt 100 ]; do
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      code=$?
      break
    fi
    sleep 0.25
  done
  elapsed=$(( $(date +%s) - start_s ))
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    wait "$pid" 2>/dev/null || true
  fi
  PREVIEW_PIDS=()
  if [ -s "$f/accepted" ]; then accepted=yes; else accepted=no; fi
  if [ "$code" != 99 ] && [ "$code" != 0 ] && [ "$elapsed" -ge 45 ] && [ "$elapsed" -le 100 ] && [ "$accepted" = yes ] && grep -q 'the server or Vite did not answer' "$out_file" && ! grep -q 'campus: http://' "$out_file"; then
    ok 'a Vite listener that never answers ends the start within its bound, with a clear refusal'
  else
    fail "quiet vite: code $code after ${elapsed}s accepted=$accepted: $(tr '\n' ' ' <"$out_file")"
  fi
  rm -rf "$f"
}
quiet_vite

# The catalogue fetch is the same kind of hang, after the two probes have
# already answered. /healthz and the campus page answer; /api/catalogue
# accepts and never finishes. The start has to end within a few seconds
# of that 5 second limit and say the catalogue did not answer.
quiet_catalogue() {
  local f lane pid out_file start_s elapsed code accepted
  lane=$(free_lane 63940) || { fail 'quiet catalogue: no free port'; return; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-catquiet.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  cat >"$f/api.js" <<'JS'
const http = require("http");
const fs = require("fs");
const mark = process.argv[2];
const addr = process.env.BIND_ADDR;
const colon = addr.lastIndexOf(":");
const host = addr.slice(0, colon);
const port = Number(addr.slice(colon + 1));
const server = http.createServer((req, res) => {
  const path = (req.url || "").split("?")[0];
  if (path === "/healthz") {
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("ok");
    return;
  }
  fs.writeFileSync(mark, "accepted\n");
});
server.listen({ host, port }, () => {
  process.stdout.write("listening addr=" + addr + "\n");
});
setInterval(() => {}, 1000);
JS
  cat >"$f/web.js" <<'JS'
const http = require("http");
const port = Number(process.argv[2]);
function handler(req, res) {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("ok");
}
let pending = 2;
function up() {
  pending -= 1;
  if (pending === 0) process.stdout.write("ready in 1 ms\n");
}
function serve(host, ipv6Only) {
  const s = http.createServer(handler);
  s.once("error", () => up());
  const opts = { host, port };
  if (ipv6Only) opts.ipv6Only = true;
  s.listen(opts, () => up());
}
serve("127.0.0.1", false);
serve("::1", true);
setInterval(() => {}, 1000);
JS
  node_bin=$(command -v node)
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nexec %s "%s/api.js" "%s/accepted"\n' "$node_bin" "$f" "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nport=\nprev=\nfor arg in "$@"; do\n  if [ "$prev" = "--port" ]; then port=$arg; fi\n  prev=$arg\ndone\nexec %s "%s/web.js" "$port"\n' "$node_bin" "$f" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  start_s=$(date +%s)
  code=99
  while [ $(( $(date +%s) - start_s )) -lt 20 ]; do
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      code=$?
      break
    fi
    sleep 0.25
  done
  elapsed=$(( $(date +%s) - start_s ))
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    wait "$pid" 2>/dev/null || true
  fi
  PREVIEW_PIDS=()
  if [ -s "$f/accepted" ]; then accepted=yes; else accepted=no; fi
  if [ "$code" != 99 ] && [ "$code" != 0 ] && [ "$elapsed" -ge 4 ] && [ "$elapsed" -le 20 ] && [ "$accepted" = yes ] && grep -q 'the catalogue did not answer' "$out_file"; then
    ok 'a catalogue listener that never answers ends the start within 5 seconds, with a clear refusal'
  else
    fail "quiet catalogue: code $code after ${elapsed}s accepted=$accepted: $(tr '\n' ' ' <"$out_file")"
  fi
  rm -rf "$f"
}
quiet_catalogue

if [ "$HARNESS_PORT" -ge 61500 ]; then
  ok 'the harness lane is at least 61500, away from the 60x00 demo ports'
else
  fail "harness lane $HARNESS_PORT is below 61500 and can collide with a demo lane"
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
