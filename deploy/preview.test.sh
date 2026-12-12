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


# kill_pid_and_children <pid>: end that process and the ones it still parents.
kill_pid_and_children() {
  local pid=$1 k
  local kids=()
  while IFS= read -r k; do
    [ -n "$k" ] && kids+=("$k")
  done < <(pgrep -P "$pid" 2>/dev/null || true)
  if [ "${#kids[@]}" -gt 0 ]; then
    kill -9 "${kids[@]}" 2>/dev/null || true
  fi
  kill -9 "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
}

# lstart_of <pid>: the same start time deploy/preview.sh records.
# Linux field 22 of /proc/PID/stat, otherwise ps -o lstart= in C and UTC.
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
if [ "$code" = 0 ] && [ "$envline" = 'server environment: BIND_ADDR COOKIE_SECURE COURSES_DIR DATABASE_URL HOME MEDIA_DIR PATH SITE_ORIGIN' ]; then ok 'the server gets only its allowlist, none of the shell'"'"'s sign in or payment settings'; else fail "environment: code $code: $envline"; fi

# LLS-99: the server reads episode video from MEDIA_DIR. The MP4s are
# gitignored and live only in the main checkout's media folder, so a preview
# from any lane defaults to that folder, found through git, as an absolute
# path (founder ruling 2026-12-11). It is passed even when it does not exist
# (a CI checkout has no MP4s; the video then answers 404).
MAIN_MEDIA="$(CDPATH='' cd -P -- "$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir)/.." && pwd -P)/media"
out=$(plan); code=$?
if [ "$code" = 0 ] && grep -qxF "media: $MAIN_MEDIA" <<<"$out"; then ok 'the media folder defaults to the main checkout'"'"'s media, absolute'; else fail "media default: code $code: want media: $MAIN_MEDIA: $out"; fi
MEDIA_OVERRIDE=$(mktemp -d "${TMPDIR:-/tmp}/lls-media.XXXXXX")
MEDIA_OVERRIDE_P=$(CDPATH='' cd -P -- "$MEDIA_OVERRIDE" && pwd -P)
out=$(plan PREVIEW_MEDIA_DIR="$MEDIA_OVERRIDE"); code=$?
if [ "$code" = 0 ] && grep -qxF "media: $MEDIA_OVERRIDE_P" <<<"$out"; then ok 'PREVIEW_MEDIA_DIR names another absolute media folder'; else fail "media override: code $code: $out"; fi
out=$(plan PREVIEW_MEDIA_DIR=media); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"refused: PREVIEW_MEDIA_DIR must be an absolute path to a folder"* ]]; then ok 'a relative PREVIEW_MEDIA_DIR is refused'; else fail "relative media: code $code: $out"; fi
out=$(plan PREVIEW_MEDIA_DIR="$MEDIA_OVERRIDE/missing"); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"refused: PREVIEW_MEDIA_DIR must be an absolute path to a folder"* ]]; then ok 'a PREVIEW_MEDIA_DIR that is not a folder is refused'; else fail "missing media: code $code: $out"; fi
rmdir "$MEDIA_OVERRIDE"
# A linked worktree (its git dir differs from the common dir) uses the main
# checkout, the folder holding the common dir. A main checkout uses its own
# root, also with --separate-git-dir (where the folder above the git dir and
# the first entry of git worktree list are both wrong), and so does a copy
# with no repository.
MEDIA_REPOS=$(mktemp -d "${TMPDIR:-/tmp}/lls-media-repos.XXXXXX")
git init -q --separate-git-dir "$MEDIA_REPOS/gitdir" "$MEDIA_REPOS/checkout"
mkdir -p "$MEDIA_REPOS/checkout/deploy" "$MEDIA_REPOS/nogit/deploy" "$MEDIA_REPOS/bin"
# A stand in cargo, as fake_preview below uses: a copy has no Cargo.toml.
printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$MEDIA_REPOS/target" >"$MEDIA_REPOS/bin/cargo"
chmod +x "$MEDIA_REPOS/bin/cargo"
cp "$SCRIPT" "$MEDIA_REPOS/checkout/deploy/preview.sh"
cp "$SCRIPT" "$MEDIA_REPOS/nogit/deploy/preview.sh"
MEDIA_REPOS_P=$(CDPATH='' cd -P -- "$MEDIA_REPOS" && pwd -P)
for case in checkout nogit; do
  out=$(env -i HOME="$HOME" PATH="$MEDIA_REPOS/bin:$PATH" bash "$MEDIA_REPOS/$case/deploy/preview.sh" --plan --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
  if [ "$code" = 0 ] && grep -qxF "media: $MEDIA_REPOS_P/$case/media" <<<"$out"; then ok "the media default is the checkout's own media folder: $case"; else fail "media default $case: code $code: want media: $MEDIA_REPOS_P/$case/media: $out"; fi
done
# The founder's case: a lane made by git worktree add reads the main
# checkout's media, not its own empty folder.
git init -q "$MEDIA_REPOS/main"
git -C "$MEDIA_REPOS/main" -c user.name=t -c user.email=t@example.com commit -q --allow-empty -m init
git -C "$MEDIA_REPOS/main" worktree add -q "$MEDIA_REPOS/lane"
mkdir -p "$MEDIA_REPOS/lane/deploy"
cp "$SCRIPT" "$MEDIA_REPOS/lane/deploy/preview.sh"
out=$(env -i HOME="$HOME" PATH="$MEDIA_REPOS/bin:$PATH" bash "$MEDIA_REPOS/lane/deploy/preview.sh" --plan --port "$HARNESS_PORT" "$ROOT/courses" 2>&1); code=$?
if [ "$code" = 0 ] && grep -qxF "media: $MEDIA_REPOS_P/main/media" <<<"$out"; then ok 'a linked worktree uses the main checkout'"'"'s media folder'; else fail "media default lane: code $code: want media: $MEDIA_REPOS_P/main/media: $out"; fi
rm -rf "$MEDIA_REPOS"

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

# --plan prints the allowlists. A launch exports the names and replaces
# the process, never KEY=VALUE on a command line.
# Source check. Behavioural partner: lls92_stand_in, "env file values never appear in ps command lines"
# and "ps command lines of the started processes have no env file value".
if grep -q 'env -i "${SERVER_ENV' "$SCRIPT" || grep -q 'env -i "${WEB_ENV' "$SCRIPT"; then fail 'env values are passed on the env command line'; else ok 'env values stay off the env command line'; fi
runs=$(grep -c '"$SERVER"' "$SCRIPT")
clean_runs=$(grep -c 'launch_env server "$SERVER"' "$SCRIPT")
if [ "$runs" -gt 0 ] && [ "$runs" = "$clean_runs" ]; then ok "every run of the server binary ($runs) goes through launch_env"; else fail "server runs: $clean_runs of $runs through launch_env"; fi
if grep -B1 'node_modules/.bin/vite' "$SCRIPT" | grep -q 'launch_env web'; then ok 'Vite starts through launch_env'; else fail 'Vite does not start through launch_env'; fi
# Source check. Behavioural partner: lls92_stand_in, "allowlisted env file keys reach the server stand in, the last repeat wins, and a value is literal"
# together with "ps command lines of the started processes have no env file value".
if grep -q 'process.execve(args\[0\], args, env)' "$SCRIPT"; then ok 'the launch builds its environment from names only'; else fail 'the launch does not build its environment from names only'; fi

# One preview per folder at a time: a second is refused while the first's lock is held.
LOCKS=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-test.XXXXXX")
hash=$(printf '%s' "$(cd -P "$ROOT/courses" && pwd -P)" | shasum -a 256 | cut -c1-12)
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

# lsof_holder_ok <out> <port> <pid> <suffix> <exact|contains>: with lsof the
# message names the holder by its lsof COMMAND, and that is not always "node":
# GitHub's ubuntu-24.04-arm (run 48353604526) names a Node 26 holder
# "node-Main". So the name only has to start with node, while the port, the
# pid and the suffix stay exact. Every part is quoted, so no extglob group
# can form. Without lsof the message is exact.
lsof_holder_ok() {
  local out=$1 port=$2 pid=$3 suffix=$4 mode=$5
  if ! command -v lsof >/dev/null 2>&1; then
    if [ "$mode" = exact ]; then
      [ "$out" = "refused: port $port is taken (lsof is not installed)$suffix" ]
    else
      [[ "$out" == *"refused: port $port is taken (lsof is not installed)$suffix"* ]]
    fi
    return
  fi
  if [ "$mode" = exact ]; then
    [[ "$out" == "refused: port $port is taken by node"*" (pid $pid)$suffix" ]]
  else
    [[ "$out" == *"refused: port $port is taken by node"*" (pid $pid)$suffix"* ]]
  fi
}

# A real start, stopped by a bad database URL if the port check is missing,
# so a broken check cannot build or leave a server running. The port check
# has to win, and name the port and the process that holds it.
taken_port() { # $1 which port to hold: lane or server; $2 label
  local lane server held_port holder out code tmp lock dead snapshot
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
  if [ "$code" = 1 ] && lsof_holder_ok "$out" "$held_port" "$holder" '' contains && [[ "$out" != *"PREVIEW_DATABASE_URL"* ]] && [[ "$out" != *"Building the server"* ]] && [[ "$out" != *"campus:"* ]] && [ "$(cksum "$lock/pid" "$lock/note" 2>/dev/null)" = "$snapshot" ]; then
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
  # LLS-104: Vite binds the one address it is told. localhost is ::1 on some
  # machines, and Safari asks 127.0.0.1, so the host is 127.0.0.1 and the
  # value right after --host. Never 0.0.0.0 or :: (that opens the LAN).
  if [ ! -s "$f/vite.args" ] || [ "$(grep -x -A1 -- '--host' "$f/vite.args" | tail -n 1)" != "127.0.0.1" ]; then
    why="$why host $(tr '\n' ' ' <"$f/vite.args" 2>/dev/null)"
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

# LLS-104: where Vite listens decides what the start accepts. preview_web_run
# <name> <web address> runs a preview against stand ins: the server answers
# on 127.0.0.1 and touches a marker when /healthz is hit, the Vite stand in
# answers on the given address only, and curl is the real one. It sets
# WEB_APPEARED (campus links printed), WEB_CODE (the preview's own exit
# code, 99 when it never exited), WEB_ELAPSED, WEB_OUT, WEB_REFUSED (the
# output says "did not answer"), WEB_MARKER (the server was probed) and WEB_LEAK (a stand in node outlived the stop).
preview_web_run() {
  local name=$1 web_addr=$2 f lane pid out_file start_s node_bin
  lane=$(free_lane 63900) || { fail "$name: no free port"; return 1; }
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-web.XXXXXX")
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  # The preview gives its children a narrow PATH, so the stand ins name node in full.
  node_bin=$(command -v node)
  cat >"$f/api.js" <<'EOS'
const fs = require('fs')
require('http').createServer((q, r) => {
  if (q.url === '/healthz') fs.writeFileSync(process.argv[3], 'hit')
  r.end(q.url === '/api/catalogue' ? '{"schools":[]}' : 'ok')
}).listen(+process.argv[2], '127.0.0.1')
EOS
  printf '%s\n' 'require("http").createServer((q, r) => r.end("ok")).listen(+process.argv[2], process.argv[3])' >"$f/web.js"
  printf '#!/bin/bash\nif [ "$1" = db ]; then exit 0; fi\nprintf "listening addr=%%s\\n" "$BIND_ADDR"\nexec "%s" "%s/api.js" "${BIND_ADDR##*:}" "%s/marker"\n' "$node_bin" "$f" "$f" >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nwhile [ "$#" -gt 0 ]; do if [ "$1" = --port ]; then port=$2; fi; shift; done\nprintf "ready in 1 ms\\n"\nexec "%s" "%s/web.js" "$port" "%s"\n' "$node_bin" "$f" "$web_addr" >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  start_s=$(date +%s)
  WEB_CODE=99
  WEB_APPEARED=0
  while [ $(( $(date +%s) - start_s )) -lt 100 ]; do
    if grep -q "campus: http://localhost:$lane/" "$out_file" 2>/dev/null; then
      WEB_APPEARED=1
      break
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid"
      WEB_CODE=$?
      break
    fi
    sleep 0.25
  done
  WEB_ELAPSED=$(( $(date +%s) - start_s ))
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    wait "$pid" 2>/dev/null
    # The code of a preview that had to be stopped is the stop's; the output
    # decides, so keep 99 as "stopped by the test".
  fi
  PREVIEW_PIDS=()
  WEB_OUT=$(tr '\n' ' ' <"$out_file")
  WEB_REFUSED=0
  if grep -q 'did not answer' "$out_file"; then WEB_REFUSED=1; fi
  WEB_MARKER=0
  if [ -e "$f/marker" ]; then WEB_MARKER=1; fi
  sleep 0.5
  WEB_LEAK=0
  if pgrep -f "$f/(api|web)\\.js" >/dev/null 2>&1; then
    WEB_LEAK=1
    pkill -f "$f/(api|web)\\.js" 2>/dev/null
  fi
  rm -rf "$f"
}

# Vite on ::1 only is the old failure (localhost bound one address). The
# start has to refuse on its 127.0.0.1 campus probe: no links and "did not
# answer". The marker is written on /healthz, the first probe of up(), so it
# proves up() ran, which happens only after the server and Vite were ready:
# the refusal came from the readiness probes. Skipped by name when this host
# cannot bind ::1.
web_ipv6_only() {
  if ! have_ipv6; then
    echo 'skip  Vite on ::1 only is refused: this host cannot bind ::1'
    return
  fi
  preview_web_run 'ipv6 only' '::1' || return
  if [ "$WEB_APPEARED" = 1 ]; then
    fail "ipv6 only: links appeared after ${WEB_ELAPSED}s: $WEB_OUT"
  elif [ "$WEB_REFUSED" = 1 ] && [ "$WEB_MARKER" = 1 ] && [ "$WEB_LEAK" = 0 ]; then
    ok 'Vite on ::1 only is refused: the server was probed, no links, and the start says it did not answer'
  else
    fail "ipv6 only: refused $WEB_REFUSED marker $WEB_MARKER leak $WEB_LEAK code $WEB_CODE after ${WEB_ELAPSED}s: $WEB_OUT"
  fi
}
web_ipv6_only

# The other half: Vite on 127.0.0.1 only, as preview.sh now starts it. The
# localhost probe falls back to 127.0.0.1 and the start prints the links.
web_ipv4_only() {
  preview_web_run 'ipv4 only' '127.0.0.1' || return
  if [ "$WEB_APPEARED" = 1 ] && [ "$WEB_MARKER" = 1 ] && [ "$WEB_LEAK" = 0 ]; then
    ok 'Vite on 127.0.0.1 only is accepted: the start prints the campus links'
  else
    fail "ipv4 only: appeared $WEB_APPEARED marker $WEB_MARKER leak $WEB_LEAK code $WEB_CODE after ${WEB_ELAPSED}s: $WEB_OUT"
  fi
}
web_ipv4_only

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
  # The start's minute, plus up to three 5 second probes, plus slack.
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
  # The start's minute, plus up to three probes, plus slack.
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

# The catalogue fetch is the same kind of hang, after the three probes have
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

# LLS-92. An env file may add only its allowlist to the server. stop ends the
# preview recorded for a lane port. list prints the ones that are still running.
header=$(sed -n '1,/^set -euo pipefail$/p' "$SCRIPT")
missing_names=
for key in INVITE_EMAILS SMTP_HOST SMTP_PORT SMTP_TLS SMTP_USERNAME SMTP_PASSWORD MAIL_FROM BIND_ADDR DATABASE_URL COURSES_DIR SITE_ORIGIN COOKIE_SECURE PATH HOME; do
  if ! grep -q -w "$key" <<<"$header"; then missing_names="$missing_names $key"; fi
done
if [ -z "$missing_names" ]; then
  ok 'the script header names the env file allowlist and the keys the preview sets'
else
  fail "the script header does not name:$missing_names"
fi

out=$(plan); code=$?
if [ "$code" = 0 ] && grep -qx 'env file: none' <<<"$out"; then
  ok 'a plan with no env file names no env file keys'
else
  fail "no env file: code $code: $out"
fi

GOOD_ENV=$(mktemp "${TMPDIR:-/tmp}/lls-env.XXXXXX")
cat >"$GOOD_ENV" <<'EOF'
# comment

INVITE_EMAILS=ada@example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_TLS=starttls
SMTP_USERNAME=postal
SMTP_PASSWORD=s3cretvalue
MAIL_FROM=Registrar <reg@example.com>
EOF
out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan --port "$HARNESS_PORT" --env-file "$GOOD_ENV" "$ROOT/courses" 2>&1); code=$?
envline=$(grep '^server environment:' <<<"$out" || true)
fileline=$(grep '^env file:' <<<"$out" || true)
want_env='server environment: BIND_ADDR COOKIE_SECURE COURSES_DIR DATABASE_URL HOME MEDIA_DIR PATH SITE_ORIGIN INVITE_EMAILS SMTP_HOST SMTP_PORT SMTP_TLS SMTP_USERNAME SMTP_PASSWORD MAIL_FROM'
want_file='env file: INVITE_EMAILS SMTP_HOST SMTP_PORT SMTP_TLS SMTP_USERNAME SMTP_PASSWORD MAIL_FROM'
if [ "$code" = 0 ] && [ "$envline" = "$want_env" ] && [ "$fileline" = "$want_file" ] && [[ "$out" != *s3cretvalue* ]] && [[ "$out" != *ada@example.com* ]] && [[ "$out" != *reg@example.com* ]] && [[ "$out" != *"Building the server"* ]]; then
  ok 'an env file adds its allowlisted keys to the plan and does not print their values'
else
  fail "env file plan: code $code env [$envline] file [$fileline]"
fi

# A bad env file is refused by name before the lock, the database or any process.
# The stale lock below is the same one a start would take over if it got that far.
assert_env_refused() { # $1 path passed to --env-file, $2 exact message, $3 label
  local lane tmp lock dead snapshot out code
  lane=$(free_lane 63700) || { fail "$3: no free port"; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-env.XXXXXX")
  lock="$tmp/lls-preview-$hash.lock"
  mkdir "$lock"
  sleep 0 &
  dead=$!
  wait "$dead"
  printf '%s\n' "$dead" >"$lock/pid"
  printf 'stale\n' >"$lock/note"
  snapshot=$(cksum "$lock/pid" "$lock/note")
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$lane" --env-file "$1" "$ROOT/courses" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [ "$out" = "$2" ] && [[ "$out" != *s3cretvalue* ]] && [[ "$out" != *"PREVIEW_DATABASE_URL"* ]] && [[ "$out" != *"Building the server"* ]] && [[ "$out" != *"Checking "* ]] && [ "$(cksum "$lock/pid" "$lock/note" 2>/dev/null)" = "$snapshot" ]; then
    ok "$3"
  else
    fail "$3: code $code: $out"
  fi
  rm -rf "$tmp"
}

BAD_ENV=$(mktemp "${TMPDIR:-/tmp}/lls-env.XXXXXX")
printf '%s\n' 'GOOGLE_CLIENT_ID=s3cretvalue' >"$BAD_ENV"
assert_env_refused "$BAD_ENV" "refused: env file key GOOGLE_CLIENT_ID is not allowed" 'an env file key outside the allowlist is refused by name'

for key in BIND_ADDR DATABASE_URL COURSES_DIR SITE_ORIGIN COOKIE_SECURE PATH HOME MEDIA_DIR; do
  printf '%s\n' "$key=s3cretvalue" >"$BAD_ENV"
  assert_env_refused "$BAD_ENV" "refused: env file key $key is set by the preview" "an env file cannot set $key, which the preview sets"
done

printf '%s\n' '# comment' '' 'SMTP HOST=s3cretvalue' >"$BAD_ENV"
assert_env_refused "$BAD_ENV" "refused: env file $BAD_ENV line 3 is malformed" 'a malformed env file line is refused by name and its value is not printed'

printf '%s\n' 'SMTP_PASSWORD="s3cretvalue"' >"$BAD_ENV"
assert_env_refused "$BAD_ENV" "refused: env file $BAD_ENV line 1 has a value that starts with a quote" 'an env file value that starts with a quote is refused by line number'

printf '%s\n' "SMTP_PASSWORD='s3cretvalue'" >"$BAD_ENV"
assert_env_refused "$BAD_ENV" "refused: env file $BAD_ENV line 1 has a value that starts with a quote" 'an env file value that starts with a single quote is refused by line number'

printf '%s\n' '# comment' '' 'SMTP_HOST=smtp.example.com ' >"$BAD_ENV"
assert_env_refused "$BAD_ENV" "refused: env file $BAD_ENV line 3 has a value that ends in whitespace" 'an env file value that ends in whitespace is refused by its line number'

MISSING_ENV="${TMPDIR:-/tmp}/lls-env-missing-$$.env"
rm -f "$MISSING_ENV"
assert_env_refused "$MISSING_ENV" "refused: env file $MISSING_ENV is missing" 'a missing env file is refused by name'
rm -f "$GOOD_ENV" "$BAD_ENV"

# The allowlisted values have to reach the server stand in, not only the plan.
# stop then drops the database the way Ctrl+C does, and frees both ports.
# list shows that preview and removes a stale record.
lls92_stand_in() {
  local f lane node_bin out_file pid i code live shell_pid server_pid vite_pid started folder port stale dead list_out line stop_out api
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-stand.XXXXXX")
  lane=$(free_lane 63720) || { fail 'env file stand in: no free port'; rm -rf "$f"; return; }
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  cat >"$f/env" <<'EOF'
# comment

INVITE_EMAILS=ada@example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_TLS=starttls
SMTP_USERNAME=postal # kept
SMTP_PASSWORD=oldsecret
SMTP_PASSWORD=s3cretvalue
MAIL_FROM=Registrar <reg@example.com>
EOF
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  node_bin=$(command -v node)
  cat >"$f/hold.js" <<'JS'
const net = require("net");
const fs = require("fs");
const mode = process.argv[2];
const port = Number(process.argv[3]);
const mark = process.argv[4];
const server = net.createServer();
server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
  if (mode === "server") {
    process.stdout.write("listening addr=" + process.env.BIND_ADDR + "\n");
  } else {
    process.stdout.write("ready in 1 ms\n");
  }
  fs.writeFileSync(mark, "up\n");
});
setInterval(() => {}, 1000);
JS
  cat >"$f/target/debug/lelastslice-server" <<EOS
#!/bin/bash
if [ "\$1" = db ]; then
  printf '%s\n' "\$*" >> "$f/db.log"
  exit 0
fi
umask 077
env > "$f/server.env"
exec $(printf '%q' "$node_bin") $(printf '%q' "$f/hold.js") server "\${BIND_ADDR##*:}" $(printf '%q' "$f/server.up")
EOS
  cat >"$f/apps/web/node_modules/.bin/vite" <<EOS
#!/bin/bash
port=
prev=
for arg in "\$@"; do
  if [ "\$prev" = --port ]; then port=\$arg; fi
  prev=\$arg
done
exec $(printf '%q' "$node_bin") $(printf '%q' "$f/hold.js") vite "\$port" $(printf '%q' "$f/vite.up")
EOS
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  # Stands in for env so the test can read the command line the preview passed.
  # ps -o command= of this process is that argv, before it execs the real env.
  real_env=$(command -v env)
  cat >"$f/bin/env" <<EOF
#!/bin/bash
ps -ww -o command= -p \$\$ >> $(printf '%q' "$f/env.argv")
exec $(printf '%q' "$real_env") "\$@"
EOF
  chmod +x "$f/bin/env"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" SENTINEL=fromtheshell bash "$f/deploy/preview.sh" --port "$lane" --env-file "$f/env" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  code=99
  for i in $(seq 1 100); do
    if grep -q '^Logs:' "$out_file" 2>/dev/null && [ -s "$f/server.up" ] && [ -s "$f/vite.up" ]; then
      code=0
      break
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid" || true
      code=98
      break
    fi
    sleep 0.1
  done
  if [ "$code" != 0 ]; then
    fail "env file stand in did not start (code $code): $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    rm -rf "$f"
    return
  fi
  if grep -qx 'INVITE_EMAILS=ada@example.com' "$f/server.env" \
    && grep -qx 'SMTP_HOST=smtp.example.com' "$f/server.env" \
    && grep -qx 'SMTP_PORT=587' "$f/server.env" \
    && grep -qx 'SMTP_TLS=starttls' "$f/server.env" \
    && grep -qx 'SMTP_USERNAME=postal # kept' "$f/server.env" \
    && grep -qx 'SMTP_PASSWORD=s3cretvalue' "$f/server.env" \
    && ! grep -q 'oldsecret' "$f/server.env" \
    && grep -qx 'MAIL_FROM=Registrar <reg@example.com>' "$f/server.env" \
    && grep -q '^BIND_ADDR=' "$f/server.env" \
    && ! grep -q '^SENTINEL=' "$f/server.env" \
    && ! grep -q 'fromtheshell' "$f/server.env" \
    && ! grep -q 's3cretvalue' "$out_file"; then
    ok 'allowlisted env file keys reach the server stand in, the last repeat wins, and a value is literal'
  else
    fail 'allowlisted env file keys did not reach the server stand in, or a value was printed'
  fi
  cmds=$(ps -ww -o command= -p "$pid" 2>/dev/null || true)
  # A stand in for env records its own command line if the preview calls
  # env. The launch does not have to call env. A value in that record, or
  # in the preview's own command line, is a failure either way.
  leaked=
  if [ -s "$f/env.argv" ] && grep -q -e 's3cretvalue' -e 'oldsecret' "$f/env.argv"; then
    leaked=1
  fi
  if [[ "$cmds" == *s3cretvalue* || "$cmds" == *oldsecret* ]]; then
    leaked=1
  fi
  if [ -z "$leaked" ]; then
    ok 'env file values never appear in ps command lines'
  else
    fail 'an env file value appeared on a command line'
  fi
  api=$((lane + 1))
  if port_busy "$lane" && port_busy "$api"; then
    ok 'the running preview holds the lane port and the server port'
  else
    fail "the running preview did not hold $lane and $api"
  fi
  live=
  for dir in "$f/tmp"/lls-preview-*.lock; do
    if [ -d "$dir" ]; then live=$dir; fi
  done
  if [ -z "$live" ]; then
    fail 'the preview did not record itself'
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    rm -rf "$f"
    return
  fi
  shell_pid=$(cat "$live/pid")
  server_pid=$(cat "$live/server_pid")
  vite_pid=$(cat "$live/vite_pid")
  started=$(cat "$live/started")
  cmds=$(ps -ww -o command= -p "$shell_pid" -p "$server_pid" -p "$vite_pid" 2>/dev/null || true)
  if [[ "$cmds" == *s3cretvalue* || "$cmds" == *oldsecret* ]]; then
    fail 'env file values appeared in ps command lines of the started processes'
  else
    ok 'ps command lines of the started processes have no env file value'
  fi
  folder=$(cat "$live/folder")
  port=$(cat "$live/port")
  stale="$f/tmp/lls-preview-deadbeef0001.lock"
  mkdir "$stale"
  sleep 0 &
  dead=$!
  wait "$dead"
  printf '%s\n' "$dead" >"$stale/pid"
  printf '%s\n' 11111 >"$stale/port"
  printf '%s\n' /stale/folder >"$stale/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$stale/started"
  list_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" list 2>&1)
  line="port $port folder $folder pids $shell_pid,$server_pid,$vite_pid started $started"
  if [ "$list_out" = "$line" ] && [[ "$started" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] && [ ! -e "$stale" ] && [[ "$list_out" != *11111* ]] && [[ "$list_out" != *s3cretvalue* ]]; then
    ok 'list shows the running preview and removes a stale record'
  else
    fail "list: [$list_out] wanted [$line] stale=$([ -e "$stale" ] && echo present || echo gone)"
  fi
  if grep -qx 'db drop' "$f/db.log" 2>/dev/null; then
    fail 'the database was dropped before stop'
  fi
  stop_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ "$stop_out" = "stopped: lane port $lane and server port $api are free" ] && ! port_busy "$lane" && ! port_busy "$api" && ! kill -0 "$pid" 2>/dev/null && grep -qx 'db ensure' "$f/db.log" && grep -qx 'db drop' "$f/db.log" && [[ "$stop_out" != *s3cretvalue* ]]; then
    ok 'stop ends the preview, drops its database and frees both ports'
  else
    fail "stop: code $code busy_lane=$(port_busy "$lane" && echo yes || echo no) busy_api=$(port_busy "$api" && echo yes || echo no) db=$(tr '\n' ' ' <"$f/db.log" 2>/dev/null): $stop_out"
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf "$f"
}
# GOOD_ENV was removed above; the stand in writes its own file.
lls92_stand_in

stop_free() {
  local lane tmp stale dead out code
  lane=$(free_lane 63840) || { fail 'stop on a free port: no free port'; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-free.XXXXXX")
  stale="$tmp/lls-preview-deadbeef0002.lock"
  mkdir "$stale"
  sleep 0 &
  dead=$!
  wait "$dead"
  printf '%s\n' "$dead" >"$stale/pid"
  printf '%s\n' "$lane" >"$stale/port"
  printf '%s\n' /old/folder >"$stale/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$stale/started"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ "$out" = "nothing runs on port $lane" ]; then
    ok 'stop on a free port says nothing runs there'
  else
    fail "stop free: code $code: $out"
  fi
  rm -rf "$tmp"
}
stop_free

stop_foreign() {
  local lane holder out code expect tmp
  lane=$(free_lane 63880) || { fail 'stop foreign: no free port'; return; }
  if ! occupy "$lane"; then
    release_held
    fail "stop foreign: could not occupy $lane"
    return
  fi
  holder=${HELD[${#HELD[@]}-1]}
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-foreign.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 1 ] && lsof_holder_ok "$out" "$lane" "$holder" ', which is not a preview' exact && kill -0 "$holder" 2>/dev/null && port_busy "$lane"; then
    ok 'stop refuses a process that is not a preview and does not kill it'
  else
    fail "stop foreign: code $code holder_alive=$(kill -0 "$holder" 2>/dev/null && echo yes || echo no): $out"
  fi
  release_held
  rm -rf "$tmp"
}
stop_foreign

# A record that names a live process other than this preview is not a preview.
# list marks it unproven, names stop, and does not remove its lock. stop
# refuses it and does not signal it.
m1_unrelated_pid() {
  local tmp lane dir sleep_pid stamp out code
  lane=$(free_lane 63020) || { fail 'unrelated pid: no free port'; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-unrelated.XXXXXX")
  sleep 300 &
  sleep_pid=$!
  stamp=$(lstart_of "$sleep_pid")
  dir="$tmp/lls-preview-deadbeef00aa.lock"
  mkdir "$dir"
  printf '%s\n' "$sleep_pid" >"$dir/pid"
  printf '%s\n' "$stamp" >"$dir/lstart"
  printf '%s\n' "$lane" >"$dir/port"
  printf '%s\n' /not/a/preview >"$dir/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$dir/started"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" list 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ "$out" = "port $lane folder /not/a/preview pids $sleep_pid started 2020-01-01T00:00:00Z unproven: run deploy/preview.sh stop --folder /not/a/preview" ] && [ -d "$dir" ] && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'list leaves a live pid'"'"'s lock alone, marks it unproven and names the way out'
  else
    fail "unrelated list: code $code alive=$(kill -0 "$sleep_pid" 2>/dev/null && echo yes || echo no) dir=$([ -e "$dir" ] && echo present || echo gone): [$out]"
  fi
  rm -rf "$dir"
  mkdir "$dir"
  printf '%s\n' "$sleep_pid" >"$dir/pid"
  printf '%s\n' "$stamp" >"$dir/lstart"
  printf '%s\n' "$lane" >"$dir/port"
  printf '%s\n' /not/a/preview >"$dir/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$dir/started"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [ "$out" = "refused: pid $sleep_pid is not a preview" ] && kill -0 "$sleep_pid" 2>/dev/null && [ ! -e "$dir" ]; then
    ok 'stop refuses a record naming an unrelated live process and leaves it alive'
  else
    fail "unrelated stop: code $code alive=$(kill -0 "$sleep_pid" 2>/dev/null && echo yes || echo no) dir=$([ -e "$dir" ] && echo present || echo gone): [$out]"
  fi
  kill "$sleep_pid" 2>/dev/null || true
  wait "$sleep_pid" 2>/dev/null || true
  rm -rf "$tmp"
}
m1_unrelated_pid

# While a long step is the current command, stop has to interrupt it at once.
# A foreground command would hold the TERM trap until that command exited.
l1_slow_step() {
  local f lane api node_bin out_file pid i t0 stop_out code elapsed
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-slow.XXXXXX")
  lane=$(free_lane 63140) || { fail 'slow step: no free port'; rm -rf "$f"; return; }
  api=$((lane + 1))
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  printf '%s\n' 'setInterval(() => {}, 1000);' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nexit 0\n' >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nexit 0\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  for i in $(seq 1 50); do
    if grep -q 'Checking ' "$out_file" 2>/dev/null; then break; fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 0.1
  done
  if ! grep -q 'Checking ' "$out_file" 2>/dev/null || ! kill -0 "$pid" 2>/dev/null; then
    fail "slow step did not reach the validator: $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  t0=$SECONDS
  stop_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  elapsed=$((SECONDS - t0))
  kill_pid_and_children "$pid"
  if [ "$code" = 0 ] && [ "$elapsed" -lt 8 ] && [ "$stop_out" = "stopped: lane port $lane and server port $api are free" ]; then
    ok 'stop interrupts a slow step at once and the ports stay free'
  else
    fail "slow step: code $code elapsed ${elapsed}s: $stop_out"
  fi
  rm -rf "$f"
}
l1_slow_step

# If the preview pid is still alive when stop's wait ends, the message names
# that cause. A slow db drop keeps the pid alive after the signal.
l1_still_finishing() {
  local f lane out_file pid i t0 stop_out code elapsed
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-finish.XXXXXX")
  lane=$(free_lane 63240) || { fail 'still finishing: no free port'; rm -rf "$f"; return; }
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nexit 0\n' >"$f/bin/curl"
  cat >"$f/target/debug/lelastslice-server" <<EOF
#!/bin/bash
if [ "\$1" = db ] && [ "\$2" = ensure ]; then
  touch "$f/ensure.started"
  sleep 60
  exit 0
fi
if [ "\$1" = db ]; then
  sleep 60
  exit 0
fi
exit 1
EOF
  printf '#!/bin/bash\nexit 1\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  for i in $(seq 1 80); do
    if [ -e "$f/ensure.started" ]; then break; fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 0.1
  done
  if [ ! -e "$f/ensure.started" ] || ! kill -0 "$pid" 2>/dev/null; then
    fail "still finishing did not reach db ensure: $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  t0=$SECONDS
  stop_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  elapsed=$((SECONDS - t0))
  kill_pid_and_children "$pid"
  pkill -f "$f/target/debug/lelastslice-server" 2>/dev/null || true
  if [ "$code" = 1 ] && [ "$elapsed" -ge 18 ] && [ "$elapsed" -le 30 ] && [ "$stop_out" = "refused: the preview pid $pid is still finishing" ]; then
    ok 'stop says the preview pid is still finishing when it outlasts the wait'
  else
    fail "still finishing: code $code elapsed ${elapsed}s: $stop_out"
  fi
  rm -rf "$f"
}
l1_still_finishing

# A preview killed with SIGKILL leaves its server and Vite. Stop ends those
# when they are still the recorded processes and still hold the ports, drops
# the recorded database, and removes the record. list calls that record orphaned.
l2_orphan() {
  local f lane api node_bin out_file pid i live shell_pid server_pid vite_pid
  local db_name list_out stop_out code
  # Orphan proof is lsof showing the recorded pid still listens. Without it
  # the tests must fail in the open, never pass and never skip.
  if ! command -v lsof >/dev/null 2>&1; then
    fail 'orphan list needs lsof, and lsof is not installed'
    fail 'orphan stop needs lsof, and lsof is not installed'
    return
  fi
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-orphan.XXXXXX")
  lane=$(free_lane 63340) || { fail 'orphan: no free port'; rm -rf "$f"; return; }
  api=$((lane + 1))
  node_bin=$(command -v node)
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/apps/web/node_modules/vite/bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nfor a in "$@"; do case "$a" in *catalogue) echo "{\\"schools\\":[]}";; esac; done\nexit 0\n' >"$f/bin/curl"
  cat >"$f/target/debug/lelastslice-server" <<EOF
#!${node_bin}
const fs = require("fs");
const net = require("net");
const dblog = "$f/db.log";
if (process.argv[2] === "db") {
  fs.appendFileSync(dblog, process.argv.slice(2).join(" ") + "\\n");
  fs.appendFileSync(dblog, (process.env.DATABASE_URL || "") + "\\n");
  process.exit(0);
}
const port = Number(String(process.env.BIND_ADDR || "").split(":").pop());
const server = net.createServer();
server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
  process.stdout.write("listening addr=" + process.env.BIND_ADDR + "\\n");
  fs.writeFileSync("$f/server.up", "up\\n");
});
setInterval(() => {}, 1000);
EOF
  cat >"$f/apps/web/node_modules/vite/bin/vite.js" <<EOF
#!${node_bin}
const fs = require("fs");
const net = require("net");
const args = process.argv.slice(2);
let port = 0;
for (let i = 0; i < args.length; i++) if (args[i] === "--port") port = Number(args[i + 1]);
const server = net.createServer();
server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
  process.stdout.write("ready in 1 ms\\n");
  fs.writeFileSync("$f/vite.up", "up\\n");
});
setInterval(() => {}, 1000);
EOF
  # The pnpm shim shape: .bin/vite is a shell script that execs node on
  # ../vite/bin/vite.js. The process command line then contains
  # vite/bin/vite.js, so a marker of node_modules/.bin/vite does not match.
  cat >"$f/apps/web/node_modules/.bin/vite" <<'EOS'
#!/bin/sh
basedir=$(dirname "$0")
exec node "$basedir/../vite/bin/vite.js" "$@"
EOS
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite" "$f/apps/web/node_modules/vite/bin/vite.js"
  out_file="$f/out"
  env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  code=99
  for i in $(seq 1 100); do
    if grep -q '^Logs:' "$out_file" 2>/dev/null && [ -s "$f/server.up" ] && [ -s "$f/vite.up" ]; then
      code=0
      break
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      wait "$pid" || true
      code=98
      break
    fi
    sleep 0.1
  done
  if [ "$code" != 0 ]; then
    fail "orphan stand in did not start (code $code): $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  live=
  for dir in "$f/tmp"/lls-preview-*.lock; do
    if [ -d "$dir" ]; then live=$dir; fi
  done
  shell_pid=$(cat "$live/pid")
  server_pid=$(cat "$live/server_pid")
  vite_pid=$(cat "$live/vite_pid")
  db_name=$(cat "$live/db_name")
  kill -9 "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  if ! kill -0 "$server_pid" 2>/dev/null || ! kill -0 "$vite_pid" 2>/dev/null; then
    fail 'orphan: the server or Vite died with the preview'
    kill -9 "$server_pid" "$vite_pid" 2>/dev/null || true
    rm -rf "$f"
    return
  fi
  # The checks run under a ps that cuts every line to 40 characters unless it
  # gets -ww, with COLUMNS=40: the markers sit past column 40 of these lines.
  mkdir -p "$f/fake"
  cat >"$f/fake/ps" <<EOF
#!/bin/bash
for a in "\$@"; do
  if [ "\$a" = -ww ]; then exec $(command -v ps) "\$@"; fi
done
$(command -v ps) "\$@" | cut -c1-40
EOF
  chmod +x "$f/fake/ps"
  list_out=$(env -i HOME="$HOME" COLUMNS=40 PATH="$f/fake:$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" list 2>&1)
  if [[ "$list_out" == *"port $lane "* ]] && [[ "$list_out" == *orphaned* ]] && [[ "$list_out" == *"$server_pid"* ]] && [ -d "$live" ] && kill -0 "$server_pid" 2>/dev/null && kill -0 "$vite_pid" 2>/dev/null; then
    ok 'list shows a killed preview whose server or Vite still holds the ports as orphaned'
  else
    fail "orphan list: dir=$([ -d "$live" ] && echo present || echo gone) server=$(kill -0 "$server_pid" 2>/dev/null && echo alive || echo dead): [$list_out]"
  fi
  stop_out=$(env -i HOME="$HOME" COLUMNS=40 PATH="$f/fake:$f/bin:$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ "$stop_out" = "stopped: lane port $lane and server port $api are free" ] && ! port_busy "$lane" && ! port_busy "$api" && ! kill -0 "$server_pid" 2>/dev/null && ! kill -0 "$vite_pid" 2>/dev/null && grep -q 'db drop' "$f/db.log" && grep -q "$db_name" "$f/db.log" && [ ! -e "$live" ]; then
    ok 'stop ends an orphaned server and Vite, drops the recorded database and removes the record'
  else
    fail "orphan stop: code $code busy_lane=$(port_busy "$lane" && echo yes || echo no) busy_api=$(port_busy "$api" && echo yes || echo no) db=$(tr '\n' ' ' <"$f/db.log" 2>/dev/null) dir=$([ -e "$live" ] && echo present || echo gone): $stop_out"
  fi
  kill -9 "$server_pid" "$vite_pid" 2>/dev/null || true
  rm -rf "$f"
}
l2_orphan

# With no preview record, a process on the server port is a foreign holder too.
l4_server_port() {
  local lane api holder out code expect tmp
  lane=$(free_lane 63440) || { fail 'stop server port: no free port'; return; }
  api=$((lane + 1))
  if ! occupy "$api"; then
    release_held
    fail "stop server port: could not occupy $api"
    return
  fi
  holder=${HELD[${#HELD[@]}-1]}
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-serverport.XXXXXX")
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 1 ] && lsof_holder_ok "$out" "$api" "$holder" ', which is not a preview' exact && kill -0 "$holder" 2>/dev/null && port_busy "$api"; then
    ok 'stop with no record refuses a foreign holder on the server port and leaves it alive'
  else
    fail "stop server port: code $code holder_alive=$(kill -0 "$holder" 2>/dev/null && echo yes || echo no): $out"
  fi
  release_held
  rm -rf "$tmp"
}
l4_server_port

# A stale record that sorts first must not hide a proven preview on the same port.
# Stop signals the proven one and removes the stale record.
l1_stale_shadow() {
  local tmp lane api stale live live_pid dead stamp cmd out code
  lane=$(free_lane 63640) || { fail 'stale shadow: no free port'; return; }
  api=$((lane + 1))
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-shadow.XXXXXX")
  mkdir -p "$tmp/deploy"
  cat >"$tmp/deploy/preview.sh" <<'EOF'
#!/bin/bash
trap 'exit 0' TERM
while true; do sleep 0.2; done
EOF
  chmod +x "$tmp/deploy/preview.sh"
  bash "$tmp/deploy/preview.sh" &
  live_pid=$!
  PREVIEW_PIDS+=("$live_pid")
  sleep 0.2
  stamp=$(lstart_of "$live_pid")
  cmd=$(ps -ww -o command= -p "$live_pid" 2>/dev/null | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' || true)
  sleep 0 &
  dead=$!
  wait "$dead"
  stale="$tmp/lls-preview-000000000000.lock"
  live="$tmp/lls-preview-ffffffff0000.lock"
  mkdir "$stale" "$live"
  printf '%s\n' "$dead" >"$stale/pid"
  printf '%s\n' dead >"$stale/lstart"
  printf '%s\n' "$lane" >"$stale/port"
  printf '%s\n' /stale/folder >"$stale/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$stale/started"
  printf '%s\n' "$live_pid" >"$live/pid"
  printf '%s\n' "$stamp" >"$live/lstart"
  printf '%s\n' "$cmd" >"$live/command"
  printf '%s\n' "$lane" >"$live/port"
  printf '%s\n' /live/folder >"$live/folder"
  printf '%s\n' '2024-01-01T00:00:00Z' >"$live/started"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ "$out" = "stopped: lane port $lane and server port $api are free" ] && [ ! -e "$stale" ] && ! kill -0 "$live_pid" 2>/dev/null; then
    ok 'stop follows the proven preview when a stale record for the same port sorts first'
  else
    fail "stale shadow: code $code alive=$(kill -0 "$live_pid" 2>/dev/null && echo yes || echo no) stale=$([ -e "$stale" ] && echo present || echo gone): $out"
    kill "$live_pid" 2>/dev/null || true
    wait "$live_pid" 2>/dev/null || true
  fi
  rm -rf "$tmp"
}
l1_stale_shadow

# A preview started as "cd deploy && bash preview.sh" has no deploy/preview.sh
# text in its command line. list shows it and leaves its lock, and stop ends it.
m2_started_inside_deploy() {
  local f lane api out_file pid i live shell_pid started folder port list_out line stop_out code elapsed t0
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-inside.XXXXXX")
  lane=$(free_lane 63680) || { fail 'inside deploy: no free port'; rm -rf "$f"; return; }
  api=$((lane + 1))
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  printf '%s\n' 'setInterval(() => {}, 1000);' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nexit 0\n' >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nexit 0\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  out_file="$f/out"
  (
    cd "$f/deploy" || exit 1
    exec env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash preview.sh --port "$lane" "$f/courses"
  ) >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  for i in $(seq 1 50); do
    if grep -q 'Checking ' "$out_file" 2>/dev/null; then break; fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 0.1
  done
  if ! grep -q 'Checking ' "$out_file" 2>/dev/null || ! kill -0 "$pid" 2>/dev/null; then
    fail "inside deploy did not reach the validator: $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  live=
  for dir in "$f/tmp"/lls-preview-*.lock; do
    if [ -d "$dir" ]; then live=$dir; fi
  done
  if [ -z "$live" ]; then
    fail 'inside deploy: the preview did not record itself'
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  shell_pid=$(cat "$live/pid")
  started=$(cat "$live/started")
  folder=$(cat "$live/folder")
  port=$(cat "$live/port")
  cmd=$(ps -ww -o command= -p "$shell_pid" 2>/dev/null || true)
  list_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" list 2>&1)
  line="port $port folder $folder pids $shell_pid started $started"
  if [ "$list_out" = "$line" ] && [ -d "$live" ] && [[ "$list_out" != *orphaned* ]]; then
    ok 'a preview started inside deploy/ is listed, and list leaves its lock alone'
  else
    fail "inside deploy list: dir=$([ -d "$live" ] && echo present || echo gone) cmd=[$cmd] [$list_out] wanted [$line]"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  t0=$SECONDS
  stop_out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  elapsed=$((SECONDS - t0))
  kill_pid_and_children "$pid"
  if [ "$code" = 0 ] && [ "$elapsed" -lt 8 ] && [ "$stop_out" = "stopped: lane port $lane and server port $api are free" ] && ! kill -0 "$shell_pid" 2>/dev/null; then
    ok 'a preview started inside deploy/ is stoppable'
  else
    fail "inside deploy stop: code $code elapsed ${elapsed}s alive=$(kill -0 "$shell_pid" 2>/dev/null && echo yes || echo no): $stop_out"
  fi
  rm -rf "$f"
}
m2_started_inside_deploy

# The orphan path is only for a dead preview pid. A live pid, even beside a
# recorded server that still listens, is not listed as orphaned and is not killed.
m2_live_shell_is_not_an_orphan() {
  local f lane api dir sleep_pid server_pid stamp out code up
  if ! command -v lsof >/dev/null 2>&1; then
    fail 'live shell orphan check needs lsof, and lsof is not installed'
    return
  fi
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-liveshell.XXXXXX")
  lane=$(free_lane 63940) || { fail 'live shell: no free port'; rm -rf "$f"; return; }
  api=$((lane + 1))
  up="$f/up"
  cat >"$f/lelastslice-server" <<'EOF'
const net = require("net");
const fs = require("fs");
const port = Number(process.argv[2]);
const mark = process.argv[3];
net.createServer().listen({ host: "127.0.0.1", port, exclusive: true }, () => {
  fs.writeFileSync(mark, "up\n");
});
setInterval(() => {}, 1000);
EOF
  node "$f/lelastslice-server" "$api" "$up" &
  server_pid=$!
  PREVIEW_PIDS+=("$server_pid")
  sleep 300 &
  sleep_pid=$!
  PREVIEW_PIDS+=("$sleep_pid")
  for i in $(seq 1 30); do
    if [ -s "$up" ]; then break; fi
    sleep 0.1
  done
  if [ ! -s "$up" ]; then
    fail 'live shell: the server stand in did not listen'
    kill "$server_pid" "$sleep_pid" 2>/dev/null || true
    wait "$server_pid" "$sleep_pid" 2>/dev/null || true
    rm -rf "$f"
    return
  fi
  stamp=$(lstart_of "$server_pid")
  dir="$f/lls-preview-deadbeef00bb.lock"
  mkdir "$dir"
  printf '%s\n' "$sleep_pid" >"$dir/pid"
  printf '%s\n' "$(lstart_of "$sleep_pid")" >"$dir/lstart"
  printf '%s\n' not-the-preview >"$dir/command"
  printf '%s\n' "$lane" >"$dir/port"
  printf '%s\n' /not/a/preview >"$dir/folder"
  printf '%s\n' '2020-01-01T00:00:00Z' >"$dir/started"
  printf '%s\n' "$server_pid" >"$dir/server_pid"
  printf '%s\n' "$stamp" >"$dir/server_lstart"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f" bash "$SCRIPT" list 2>&1)
  code=$?
  if [ "$code" = 0 ] && [[ "$out" == *"unproven: run deploy/preview.sh stop --folder /not/a/preview" ]] && [[ "$out" != *orphaned* ]] && [ -d "$dir" ] && kill -0 "$server_pid" 2>/dev/null && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'list does not call a live preview pid orphaned, and leaves its lock'
  else
    fail "live shell list: code $code dir=$([ -d "$dir" ] && echo present || echo gone) server=$(kill -0 "$server_pid" 2>/dev/null && echo alive || echo dead): [$out]"
    kill "$server_pid" "$sleep_pid" 2>/dev/null || true
    wait "$server_pid" "$sleep_pid" 2>/dev/null || true
    rm -rf "$f"
    return
  fi
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$f" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"refused: pid $sleep_pid is not a preview"* ]] && [[ "$out" != *"stopped:"* ]] && kill -0 "$server_pid" 2>/dev/null && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'stop does not take the orphan path while the preview pid is alive'
  else
    fail "live shell stop: code $code server=$(kill -0 "$server_pid" 2>/dev/null && echo alive || echo dead) sleep=$(kill -0 "$sleep_pid" 2>/dev/null && echo alive || echo dead): $out"
  fi
  kill "$server_pid" "$sleep_pid" 2>/dev/null || true
  wait "$server_pid" "$sleep_pid" 2>/dev/null || true
  rm -rf "$f"
}
m2_live_shell_is_not_an_orphan

# process.execve is required. A stand in node that lacks it is refused by name.
l2_no_execve() {
  local f lane real out code
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-noexecve.XXXXXX")
  lane=$(free_lane 63980) || { fail 'no execve: no free port'; rm -rf "$f"; return; }
  mkdir -p "$f/deploy" "$f/bin" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  echo 'process.exit(0)' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nexit 1\n' >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nexit 1\n' >"$f/apps/web/node_modules/.bin/vite"
  chmod +x "$f/bin/cargo" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite"
  real=$(command -v node)
  cat >"$f/bin/node" <<EOF
#!/bin/bash
if [ "\$1" = "--no-warnings" ] && [ "\$2" = "-e" ]; then
  script=\$3
  shift 3
  exec $(printf '%q' "$real") --no-warnings -e "delete process.execve; \$script" "\$@"
fi
exec $(printf '%q' "$real") "\$@"
EOF
  chmod +x "$f/bin/node"
  out=$(env -i HOME="$HOME" PATH="$f/bin:/usr/bin:/bin" TMPDIR="$f/tmp" bash "$f/deploy/preview.sh" --port "$lane" "$f/courses" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"refused: this Node has no process.execve; a preview needs Node 22.15 or Node 23.11 or later"* ]] && [[ "$out" != *"TypeError"* ]]; then
    ok 'a Node without process.execve is refused with a clear message'
  else
    fail "no execve: code $code: $(tr '\n' ' ' <<<"$out")"
  fi
  rm -rf "$f"
}
l2_no_execve


# L1. A record whose pid was reused by an unrelated process: the start refusal
# names the way out, and stop removes the record without signalling the pid.
l1_hint_start() {
  local tmp lane sleep_pid hash dir out code
  lane=$(free_lane 61700) || { fail 'hint start: no free port'; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-hint.XXXXXX")
  sleep 300 &
  sleep_pid=$!
  PREVIEW_PIDS+=("$sleep_pid")
  hash=$(printf '%s' "$(cd -P "$ROOT/courses" && pwd -P)" | shasum -a 256 | cut -c1-12)
  dir="$tmp/lls-preview-$hash.lock"
  mkdir "$dir"
  printf '%s\n' "$(lstart_of "$sleep_pid")" >"$dir/lstart"
  printf '%s\n' "$sleep_pid" >"$dir/pid"
  printf '%s\n' "$lane" >"$dir/port"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" PREVIEW_DATABASE_URL='postgres://u:p@db.example.com/x' bash "$SCRIPT" --port "$(free_lane 61760)" "$ROOT/courses" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"already running (pid $sleep_pid)"* ]] && [[ "$out" == *"deploy/preview.sh stop --folder $ROOT/courses"* ]] && [ -d "$dir" ] && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'a start refused by an unproven live pid names stop --folder FOLDER as the way out'
  else
    fail "hint start: code $code dir=$([ -d "$dir" ] && echo present || echo gone): $out"
  fi
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$ROOT/courses" 2>&1)
  if [ ! -e "$dir" ] && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'stop --folder FOLDER removes that record and leaves the unrelated pid alive'
  else
    fail "hint stop: dir=$([ -e "$dir" ] && echo present || echo gone): $out"
  fi
  kill "$sleep_pid" 2>/dev/null || true
  wait "$sleep_pid" 2>/dev/null || true
  rm -rf "$tmp"
}
l1_hint_start

# M1. ps cuts a command line to the terminal width unless it gets -ww, so the
# start and a later check can see different text. The preview starts with the
# real ps. list and stop then run with a ps on PATH that cuts every line to 40
# characters unless -ww is passed, and COLUMNS=40 set too. The long courses
# folder is on the command line, so a check without -ww sees less than the
# record holds. macOS ps does not cut without a terminal, so this stand in ps
# is the instrument on every host.
m1_columns_ww() {
  local f lane api real_ps out_file pid i live shell_pid list_out stop_out code started folder port line dir
  real_ps=$(command -v ps)
  f=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-columns.XXXXXX")
  lane=$(free_lane 61800) || { fail 'columns: no free port'; rm -rf "$f"; return; }
  api=$((lane + 1))
  mkdir -p "$f/deploy" "$f/bin" "$f/fake" "$f/packages/course-format/src" "$f/apps/web/node_modules/.bin" "$f/target/debug" "$f/courses" "$f/tmp"
  cp "$SCRIPT" "$f/deploy/preview.sh"
  echo '{}' >"$f/courses/campus.json"
  printf '%s\n' 'setInterval(() => {}, 1000);' >"$f/packages/course-format/src/cli.ts"
  printf '#!/bin/bash\nif [ "$1" = metadata ]; then echo "{\\"target_directory\\":\\"%s\\"}"; fi\nexit 0\n' "$f/target" >"$f/bin/cargo"
  printf '#!/bin/bash\nexit 0\n' >"$f/bin/curl"
  printf '#!/bin/bash\nexit 0\n' >"$f/target/debug/lelastslice-server"
  printf '#!/bin/bash\nexit 0\n' >"$f/apps/web/node_modules/.bin/vite"
  cat >"$f/fake/ps" <<EOF
#!/bin/bash
for a in "\$@"; do
  if [ "\$a" = -ww ]; then exec $real_ps "\$@"; fi
done
$real_ps "\$@" | cut -c1-40
EOF
  chmod +x "$f/bin/cargo" "$f/bin/curl" "$f/target/debug/lelastslice-server" "$f/apps/web/node_modules/.bin/vite" "$f/fake/ps"
  # The instrument must cut, or the test proves nothing.
  if [ "$(PATH="$f/fake:$PATH" ps -o command= -p $$ | wc -c)" -gt 41 ]; then
    fail 'columns: the stand in ps does not cut a command line without -ww'
    rm -rf "$f"
    return
  fi
  out_file="$f/out"
  (
    cd "$f/deploy" || exit 1
    exec env -i HOME="$HOME" PATH="$f/bin:$PATH" TMPDIR="$f/tmp" bash preview.sh --port "$lane" "$f/courses"
  ) >"$out_file" 2>&1 &
  pid=$!
  PREVIEW_PIDS+=("$pid")
  for i in $(seq 1 50); do
    if grep -q 'Checking ' "$out_file" 2>/dev/null; then break; fi
    sleep 0.1
  done
  live=
  for dir in "$f/tmp"/lls-preview-*.lock; do
    if [ -d "$dir" ]; then live=$dir; fi
  done
  if [ -z "$live" ] || ! grep -q 'Checking ' "$out_file" 2>/dev/null; then
    fail "columns: the preview did not start: $(tr '\n' ' ' <"$out_file" 2>/dev/null)"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  shell_pid=$(cat "$live/pid")
  started=$(cat "$live/started")
  folder=$(cat "$live/folder")
  port=$(cat "$live/port")
  list_out=$(env -i HOME="$HOME" COLUMNS=40 PATH="$f/fake:$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" list 2>&1)
  line="port $port folder $folder pids $shell_pid started $started"
  if [ "$list_out" = "$line" ] && [ -d "$live" ]; then
    ok 'list proves a preview with a long command line when ps would cut it (ps -ww)'
  else
    fail "columns list: dir=$([ -d "$live" ] && echo present || echo gone): [$list_out] wanted [$line]"
    kill_pid_and_children "$pid"
    rm -rf "$f"
    return
  fi
  stop_out=$(env -i HOME="$HOME" COLUMNS=40 PATH="$f/fake:$PATH" TMPDIR="$f/tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  kill_pid_and_children "$pid"
  if [ "$code" = 0 ] && [ "$stop_out" = "stopped: lane port $lane and server port $api are free" ]; then
    ok 'stop ends a preview with a long command line when ps would cut it (ps -ww)'
  else
    fail "columns stop: code $code: $stop_out"
  fi
  rm -rf "$f"
}
m1_columns_ww

# L2. A record is removed only if its pid and lstart files still hold what
# the caller read. drop_record is taken from the script and run on its own,
# with the record rewritten between the read and the removal.
l2_drop_record() {
  local tmp dir fn
  fn=$(sed -n '/^drop_record() {/,/^}/p' "$SCRIPT")
  if [ -z "$fn" ]; then fail 'drop_record is not in the script'; return; fi
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-drop.XXXXXX")
  dir="$tmp/lls-preview-aaaaaaaaaaaa.lock"
  mkdir "$dir"
  printf '%s\n' 222 >"$dir/pid"
  printf '%s\n' 'Mon Jan  1 00:00:00 2024' >"$dir/lstart"
  (eval "$fn"; drop_record "$dir" 111 'Mon Jan  1 00:00:00 2024')
  if [ -d "$dir" ] && [ "$(cat "$dir/pid")" = 222 ] && [ "$(find "$tmp" -mindepth 1 -maxdepth 1 | wc -l | tr -d ' ')" = 1 ]; then
    ok 'drop_record leaves a record whose pid changed since it was read'
  else
    fail "drop_record changed pid: dir=$([ -d "$dir" ] && echo present || echo gone) rest=$(find "$tmp" -mindepth 1 -maxdepth 1 | tr '\n' ' ')"
  fi
  printf '%s\n' 111 >"$dir/pid"
  (eval "$fn"; drop_record "$dir" 111 'Tue Jan  2 00:00:00 2024')
  if [ -d "$dir" ]; then
    ok 'drop_record leaves a record whose lstart changed since it was read'
  else
    fail 'drop_record removed a record whose lstart changed'
  fi
  (eval "$fn"; drop_record "$dir" 111 'Mon Jan  1 00:00:00 2024')
  if [ ! -e "$dir" ] && [ -z "$(find "$tmp" -mindepth 1 -maxdepth 1)" ]; then
    ok 'drop_record removes a record that still holds what was read, and leaves no tombstone'
  else
    fail "drop_record unchanged record: rest=$(find "$tmp" -mindepth 1 -maxdepth 1 | tr '\n' ' ')"
  fi
  rm -rf "$tmp"
}
l2_drop_record


# L1 round 4. stop --folder FOLDER removes only that folder's record, only when
# its pid is dead or not proven, and signals nothing. A proven preview is
# refused with the right command. The two folder case: a record that blocks
# folder A names the same lane port as folder B's proven preview, so
# stop --port ends B and leaves the blocker; stop --folder A clears it.
l1_stop_folder() {
  local tmp lane fa fb fc fd ha hb hc live_pid sleep_pid dead stamp cmd out code da db dc
  lane=$(free_lane 61900) || { fail 'stop folder: no free port'; return; }
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-folder.XXXXXX")
  mkdir -p "$tmp/deploy" "$tmp/a" "$tmp/b" "$tmp/c" "$tmp/d"
  fa=$(cd -P "$tmp/a" && pwd -P); fb=$(cd -P "$tmp/b" && pwd -P); fc=$(cd -P "$tmp/c" && pwd -P); fd=$(cd -P "$tmp/d" && pwd -P)
  ha=$(printf '%s' "$fa" | shasum -a 256 | cut -c1-12)
  hb=$(printf '%s' "$fb" | shasum -a 256 | cut -c1-12)
  hc=$(printf '%s' "$fc" | shasum -a 256 | cut -c1-12)
  da="$tmp/lls-preview-$ha.lock"; db="$tmp/lls-preview-$hb.lock"; dc="$tmp/lls-preview-$hc.lock"
  cat >"$tmp/deploy/preview.sh" <<'EOF'
#!/bin/bash
trap 'exit 0' TERM
while true; do sleep 0.2; done
EOF
  bash "$tmp/deploy/preview.sh" &
  live_pid=$!
  PREVIEW_PIDS+=("$live_pid")
  sleep 300 &
  sleep_pid=$!
  PREVIEW_PIDS+=("$sleep_pid")
  sleep 0.3
  cmd=$(ps -ww -o command= -p "$live_pid" 2>/dev/null | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' || true)
  mkdir "$db"
  printf '%s\n' "$(lstart_of "$live_pid")" >"$db/lstart"
  printf '%s\n' "$cmd" >"$db/command"
  printf '%s\n' "$live_pid" >"$db/pid"
  printf '%s\n' "$lane" >"$db/port"
  printf '%s\n' "$fb" >"$db/folder"
  mkdir "$da"
  printf '%s\n' "$(lstart_of "$sleep_pid")" >"$da/lstart"
  printf '%s\n' "$sleep_pid" >"$da/pid"
  printf '%s\n' "$lane" >"$da/port"
  printf '%s\n' "$fa" >"$da/folder"
  # A proven preview is refused, and the right command is named.
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$fb" 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"stop --port $lane"* ]] && [ -d "$db" ] && kill -0 "$live_pid" 2>/dev/null; then
    ok 'stop --folder refuses a proven preview, names stop --port, and signals nothing'
  else
    fail "stop folder proven: code $code alive=$(kill -0 "$live_pid" 2>/dev/null && echo yes || echo no): $out"
  fi
  # The unproven record of folder A goes; folder B and the unrelated pid stay.
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$fa" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ ! -e "$da" ] && [ -d "$db" ] && kill -0 "$sleep_pid" 2>/dev/null && kill -0 "$live_pid" 2>/dev/null; then
    ok 'stop --folder removes only that folder'"'"'s unproven record, and signals nothing'
  else
    fail "stop folder unproven: code $code a=$([ -e "$da" ] && echo present || echo gone) b=$([ -d "$db" ] && echo present || echo gone): $out"
  fi
  # A record that names a dead pid is stale and goes the same way.
  sleep 0 &
  dead=$!
  wait "$dead"
  stamp=$(lstart_of "$sleep_pid")
  mkdir "$dc"
  printf '%s\n' "$stamp" >"$dc/lstart"
  printf '%s\n' "$dead" >"$dc/pid"
  printf '%s\n' "$lane" >"$dc/port"
  printf '%s\n' "$fc" >"$dc/folder"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$fc" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [ ! -e "$dc" ] && [ -d "$db" ]; then
    ok 'stop --folder removes a record whose pid is dead'
  else
    fail "stop folder dead: code $code c=$([ -e "$dc" ] && echo present || echo gone): $out"
  fi
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$fd" 2>&1)
  code=$?
  if [ "$code" = 0 ] && [[ "$out" == *"nothing recorded"* ]]; then
    ok 'stop --folder with no record says so and exits 0'
  else
    fail "stop folder none: code $code: $out"
  fi
  # The reviewer's case: stop --port ends the proven preview and leaves the
  # blocking record; stop --folder then clears it.
  mkdir "$da"
  printf '%s\n' "$(lstart_of "$sleep_pid")" >"$da/lstart"
  printf '%s\n' "$sleep_pid" >"$da/pid"
  printf '%s\n' "$lane" >"$da/port"
  printf '%s\n' "$fa" >"$da/folder"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --port "$lane" 2>&1)
  code=$?
  if [ "$code" = 0 ] && ! kill -0 "$live_pid" 2>/dev/null && [ -d "$da" ] && kill -0 "$sleep_pid" 2>/dev/null; then
    ok 'stop --port ends the proven preview of another folder and leaves the blocking record'
  else
    fail "stop port two folders: code $code live=$(kill -0 "$live_pid" 2>/dev/null && echo alive || echo dead) a=$([ -d "$da" ] && echo present || echo gone): $out"
  fi
  kill "$sleep_pid" "$live_pid" 2>/dev/null || true
  wait "$sleep_pid" "$live_pid" 2>/dev/null || true
  rm -rf "$tmp"
}
l1_stop_folder

# L2 and L3 round 4. drop_record's tombstone path: the record changes after
# the first compare, between the compare and the rename. mv is wrapped in the
# extracted function's own shell so the record is rewritten at that instant.
l2_drop_record_tomb() {
  local tmp dir fn err tombs
  fn=$(sed -n '/^drop_record() {/,/^}/p' "$SCRIPT")
  if [ -z "$fn" ]; then fail 'drop_record is not in the script'; return; fi
  # Second compare fails, and the folder goes back.
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-tomb.XXXXXX")
  dir="$tmp/lls-preview-bbbbbbbbbbbb.lock"
  mkdir "$dir"
  printf '%s\n' 111 >"$dir/pid"
  printf '%s\n' S >"$dir/lstart"
  err=$( (
    eval "$fn"
    MVN=0
    # shellcheck disable=SC2329
    mv() { MVN=$((MVN + 1)); if [ "$MVN" = 1 ]; then printf '%s\n' 333 >"$1/pid"; fi; command mv "$@"; }
    drop_record "$dir" 111 S
    echo "rc=$?"
  ) 2>&1 )
  if [[ "$err" == *rc=1* ]] && [ -d "$dir" ] && [ "$(cat "$dir/pid")" = 333 ] && [ "$(find "$tmp" -mindepth 1 -maxdepth 1 | wc -l | tr -d ' ')" = 1 ]; then
    ok 'drop_record puts the folder back when the record changed after the first compare'
  else
    fail "drop_record put back: [$err] rest=$(find "$tmp" -mindepth 1 -maxdepth 1 | tr '\n' ' ')"
  fi
  rm -rf "$tmp"
  # The name is taken again before the put back: the tombstone is kept.
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-tomb.XXXXXX")
  dir="$tmp/lls-preview-bbbbbbbbbbbb.lock"
  mkdir "$dir"
  printf '%s\n' 111 >"$dir/pid"
  printf '%s\n' S >"$dir/lstart"
  err=$( (
    eval "$fn"
    MVN=0
    # shellcheck disable=SC2329
    mv() {
      MVN=$((MVN + 1))
      if [ "$MVN" = 1 ]; then
        printf '%s\n' 333 >"$1/pid"
        command mv "$@"
        mkdir "$1"
        printf '%s\n' 444 >"$1/pid"
        return 0
      fi
      command mv "$@"
    }
    drop_record "$dir" 111 S
    echo "rc=$?"
  ) 2>&1 )
  tombs=$(find "$tmp" -mindepth 1 -maxdepth 1 -name '*.tomb.*')
  if [[ "$err" == *rc=1* ]] && [[ "$err" == *warning* ]] && [ -n "$tombs" ] && [[ "$err" == *"$tombs"* ]] && [ "$(cat "$tombs/pid")" = 333 ] && [ "$(cat "$dir/pid")" = 444 ]; then
    ok 'drop_record keeps the tombstone, warns with its path, and fails when the folder name is taken again'
  else
    fail "drop_record blocked: [$err] tombs=[$tombs] dir_pid=$(cat "$dir/pid" 2>/dev/null)"
  fi
  rm -rf "$tmp"
}
l2_drop_record_tomb

# A tombstone left by a stop that died between the rename and the delete:
# list removes it once it is older than the grace period and its pid is not
# running. A young one, or one whose pid still runs, stays.
l2_tomb_cleanup() {
  local tmp old young live sleep_pid dead out
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-tombs.XXXXXX")
  sleep 0 &
  dead=$!
  wait "$dead"
  sleep 300 &
  sleep_pid=$!
  PREVIEW_PIDS+=("$sleep_pid")
  old="$tmp/lls-preview-aaaaaaaaaaaa.lock.tomb.1.2"
  young="$tmp/lls-preview-bbbbbbbbbbbb.lock.tomb.1.2"
  live="$tmp/lls-preview-cccccccccccc.lock.tomb.1.2"
  mkdir "$old" "$young" "$live"
  printf '%s\n' "$dead" >"$old/pid"
  printf '%s\n' "$dead" >"$young/pid"
  printf '%s\n' "$sleep_pid" >"$live/pid"
  touch -t 202001010000 "$old" "$live"
  out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" list 2>&1)
  if [ -z "$out" ] && [ ! -e "$old" ] && [ -d "$young" ] && [ -d "$live" ]; then
    ok 'list removes an old tombstone with a dead pid, and keeps a young one and one whose pid runs'
  else
    fail "tomb cleanup: old=$([ -e "$old" ] && echo present || echo gone) young=$([ -e "$young" ] && echo present || echo gone) live=$([ -e "$live" ] && echo present || echo gone): [$out]"
  fi
  kill "$sleep_pid" 2>/dev/null || true
  wait "$sleep_pid" 2>/dev/null || true
  rm -rf "$tmp"
}
l2_tomb_cleanup

# Guard, the partner of m1_columns_ww and l2_orphan under the cutting ps: every
# ps that reads a command line in the script carries -ww. A read is any ps line
# that names command, args or cmd, or lists with -f (as in ps -ef or ps -fp).
# ps_read_lines <file> prints those lines that are not comments.
ps_read_lines() {
  grep -nE '(^|[^[:alnum:]_./-])ps[[:space:]]+(.*(command|args|cmd)|(.*[[:space:]])?-[a-zA-Z]*f)' "$1" | grep -v '^[0-9]*:[[:space:]]*#' || true
}
ps_reads=$(ps_read_lines "$SCRIPT")
if [ -n "$ps_reads" ] && ! grep -v -- '-ww' <<<"$ps_reads" | grep -q .; then
  ok 'every ps that reads a command line in the script uses -ww'
else
  fail "a ps command read lacks -ww: $(grep -v -- '-ww' <<<"$ps_reads")"
fi
# Control for the guard: each way of reading a command line, with no -ww, is seen.
guard_tmp=$(mktemp "${TMPDIR:-/tmp}/lls-preview-guard.XXXXXX")
guard_seen=0
for guard_line in 'ps -o args= -p "$1"' 'ps -o cmd= -p "$1"' 'ps -o command= -p "$1"' 'ps -ef' 'ps -fp "$1"'; do
  printf '  x=$(%s)
' "$guard_line" >"$guard_tmp"
  if ps_read_lines "$guard_tmp" | grep -v -- '-ww' | grep -q .; then guard_seen=$((guard_seen + 1)); fi
done
rm -f "$guard_tmp"
if [ "$guard_seen" = 5 ]; then
  ok 'the ps guard sees args, cmd, command and -f style reads without -ww'
else
  fail "the ps guard saw only $guard_seen of 5 unguarded reads"
fi


# L1 round 5. The folder is normalised the same way at start (what is
# recorded) and in stop --folder: an existing folder by cd -P and pwd -P, a
# missing one by dropping trailing slashes and resolving its parent. A record
# made through a symlink is found by the real path and by the link with a
# trailing slash, and a deleted folder written with a trailing slash is found.
l1_folder_forms() {
  local tmp real link hash dir out code sleep_pid plan_out phys missing
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/lls-preview-forms.XXXXXX")
  mkdir -p "$tmp/real" "$tmp/gone"
  ln -s "$tmp/real" "$tmp/link"
  phys=$(cd -P "$tmp" && pwd -P)
  real="$phys/real"
  link="$tmp/link"
  echo '{}' >"$real/campus.json"
  sleep 300 &
  sleep_pid=$!
  PREVIEW_PIDS+=("$sleep_pid")
  # A start through the link records the physical path.
  plan_out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" --plan --port "$(free_lane 61960)" "$link/" 2>&1)
  if grep -qx "courses: $real" <<<"$plan_out"; then
    ok 'a start through a symlink with a trailing slash records the physical path'
  else
    fail "forms plan: $plan_out"
  fi
  hash=$(printf '%s' "$real" | shasum -a 256 | cut -c1-12)
  dir="$tmp/lls-preview-$hash.lock"
  for form in "$real" "$link/" "$link"; do
    mkdir "$dir"
    printf '%s\n' "$(lstart_of "$sleep_pid")" >"$dir/lstart"
    printf '%s\n' "$sleep_pid" >"$dir/pid"
    printf '%s\n' 61960 >"$dir/port"
    out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$form" 2>&1)
    code=$?
    if [ "$code" = 0 ] && [ ! -e "$dir" ] && [[ "$out" == removed* ]]; then
      ok "stop --folder finds the record by the form: $(basename "$form")$([ "${form%/}" != "$form" ] && echo ' with a trailing slash')"
    else
      fail "forms stop [$form]: code $code dir=$([ -e "$dir" ] && echo present || echo gone): $out"
      rm -rf "$dir"
    fi
  done
  # A deleted folder, written with a trailing slash, and under the link.
  rmdir "$tmp/gone"
  missing="$phys/gone"
  hash=$(printf '%s' "$missing" | shasum -a 256 | cut -c1-12)
  dir="$tmp/lls-preview-$hash.lock"
  for form in "$tmp/gone/" "$link/../gone/" "$tmp/gone"; do
    mkdir "$dir"
    printf '%s\n' "$(lstart_of "$sleep_pid")" >"$dir/lstart"
    printf '%s\n' "$sleep_pid" >"$dir/pid"
    printf '%s\n' 61960 >"$dir/port"
    out=$(env -i HOME="$HOME" PATH="$PATH" TMPDIR="$tmp" bash "$SCRIPT" stop --folder "$form" 2>&1)
    code=$?
    if [ "$code" = 0 ] && [ ! -e "$dir" ] && [[ "$out" == removed* ]]; then
      ok "stop --folder finds the record of a deleted folder written as $(basename "$form")$([ "${form%/}" != "$form" ] && echo '/')"
    else
      fail "forms deleted [$form]: code $code dir=$([ -e "$dir" ] && echo present || echo gone): $out"
      rm -rf "$dir"
    fi
  done
  kill "$sleep_pid" 2>/dev/null || true
  wait "$sleep_pid" 2>/dev/null || true
  rm -rf "$tmp"
}
l1_folder_forms

# N1. An empty --folder is refused; it never means the current directory.
n1_empty_folder() {
  local out code
  out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" stop --folder '' 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"--folder needs a folder"* ]]; then
    ok '--folder with an empty value is refused'
  else
    fail "empty folder: code $code: $out"
  fi
  out=$(env -i HOME="$HOME" PATH="$PATH" bash "$SCRIPT" stop --folder= 2>&1)
  code=$?
  if [ "$code" = 1 ] && [[ "$out" == *"--folder needs a folder"* ]]; then
    ok '--folder= with no value is refused'
  else
    fail "empty folder=: code $code: $out"
  fi
}
n1_empty_folder

if grep -q 'background process that the command replaces' "$SCRIPT" \
  && grep -q 'background process that the command replaces' "$ROOT/docs/specs/episode-pages.md" \
  && ! grep -q 'They are exported in' "$SCRIPT" \
  && ! grep -q 'The values are exported in a' "$ROOT/docs/specs/episode-pages.md"; then
  ok 'the header and the spec say the start launches in the background, and the subshell is only the database drop'
else
  fail 'the env launch wording does not match the code'
fi
if grep -q '22.15' <<<"$header" && grep -q '23.11' <<<"$header" && grep -q 'process.execve' <<<"$header" \
  && grep -q '22.15' "$ROOT/docs/specs/episode-pages.md" && grep -q '23.11' "$ROOT/docs/specs/episode-pages.md" \
  && grep -q 'process.execve' "$ROOT/docs/specs/episode-pages.md"; then
  ok 'the header and the spec state the Node that provides process.execve'
else
  fail 'the header or the spec does not state the minimum Node for process.execve'
fi
if grep -q 'is not removed. That proof needs lsof.' <<<"$header" \
  && grep -q 'is not removed. That proof needs lsof.' "$ROOT/docs/specs/episode-pages.md"; then
  ok 'the header and the spec say an orphan listing needs lsof'
else
  fail 'the header or the spec does not say an orphan listing needs lsof'
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
