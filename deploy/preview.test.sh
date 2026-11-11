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

# plan <env assignments...>: run --plan with a clean environment plus these.
plan() { env -i HOME="$HOME" PATH="$PATH" "$@" bash "$SCRIPT" --plan "$ROOT/courses" 2>&1; }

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
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'a second preview of the same folder is refused, and the lock is left alone'; else fail "second preview: code $code: $out"; fi
sleep 0 & dead=$!
wait "$dead"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
out=$(plan TMPDIR="$LOCKS"); code=$?
if [ "$code" = 0 ] && grep -qx 'lock: free' <<<"$out"; then ok 'a lock left by a preview that is gone counts as free'; else fail "stale lock: code $code: $out"; fi
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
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
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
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
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"taking over"* ]] && [[ "$out" == *"PREVIEW_DATABASE_URL"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock" ] && [ ! -e "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'a takeover folder with a dead pid is removed and the start goes on'; else fail "dead takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# The same for a takeover folder with no pid at all once it is old.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock.takeover"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" != *"taking over"* ]] && [[ "$out" == *"PREVIEW_DATABASE_URL"* ]] && [ ! -e "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'an old takeover folder with no pid is removed and the start goes on'; else fail "old pid less takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# A fresh takeover folder with no pid yet is a start in the middle of writing it: refused.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
echo "$dead" >"$LOCKS/lls-preview-$hash.lock/pid"
mkdir "$LOCKS/lls-preview-$hash.lock.takeover"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"taking over"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock.takeover" ]; then ok 'a young takeover folder with no pid is refused, not removed'; else fail "young takeover: code $code: $out"; fi
rm -rf "$LOCKS"

# A fresh lock has no pid for a moment after its mkdir. A second start in that
# moment must not read it as stale and take it over: young and pid less is live.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
mkdir "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'a young lock with no pid yet is treated as live'; else fail "young lock: code $code: $out"; fi
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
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
out=$(env -i HOME="$HOME" PATH="$FAKEBIN:$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"already running"* ]] && [ -d "$LOCKS/lls-preview-$hash.lock" ]; then ok 'under GNU style stat a young pid less lock is still live'; else fail "GNU stat young lock: code $code: $out"; fi
touch -t 202001010000 "$LOCKS/lls-preview-$hash.lock"
out=$(env -i HOME="$HOME" PATH="$FAKEBIN:$PATH" TMPDIR="$LOCKS" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" "$ROOT/courses" 2>&1); code=$?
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
out=$(cd "$ROOT" && env -i HOME="$HOME" PATH="$PATH" CDPATH="$ROOT:." bash deploy/preview.sh --plan courses 2>&1); code=$?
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
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\necho $$ >"%s/server.pid"\nexec sleep 300\n' "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\necho $$ >"%s/vite.pid"\nexec sleep 300\n' "$f" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" "$f/courses" >"$out_file" 2>&1 &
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

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
