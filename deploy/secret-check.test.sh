#!/usr/bin/env bash
# Tests for deploy/secret-check.sh (LLS-74.1): the images are published to a
# public registry, so a secret in one is a leak. The scan itself is tested
# offline on fabricated tar listings and environment files; the docker mode
# is tested on small images built here (a planted .env must fail) when a
# docker daemon is reachable. With SECRET_CHECK_REQUIRE_DOCKER=1 an
# unreachable daemon is a failure, not a skip (CI sets it).
# Needs tar, jq. Run: bash deploy/secret-check.test.sh
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECK="$ROOT/deploy/secret-check.sh"
fails=0
built=()
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-secret-test.XXXXXX")
cleanup() { [ "${#built[@]}" = 0 ] || docker rmi "${built[@]}" >/dev/null 2>&1; rm -rf "$TMP"; }
trap cleanup EXIT

# tarball <name> <file spec...>: a tar of a new folder holding the files,
# each spec "path" (empty file) or "path=content".
tarball() {
  local name=$1; shift
  local d="$TMP/tree-$name" spec p c
  rm -rf "$d"; mkdir -p "$d"
  for spec in "$@"; do
    if [[ "$spec" == *'->'* ]]; then
      # "link->target": a symlink, as Alpine ships /etc/ssl/cert.pem.
      p=${spec%%->*}
      mkdir -p "$d/$(dirname "$p")"
      ln -s "${spec#*->}" "$d/$p"
      continue
    fi
    p=${spec%%=*}
    c=""; [[ "$spec" == *=* ]] && c=${spec#*=}
    mkdir -p "$d/$(dirname "$p")"
    printf '%s' "$c" >"$d/$p"
  done
  tar -cf "$TMP/$name.tar" -C "$d" .
}
echo '["PATH=/usr/bin","MEDIA_DIR=/media"]' >"$TMP/env-clean.json"

# expect <label> <want code> <text> <script> <tar> <env json file>
expect() {
  local label=$1 want=$2 text=$3 script=$4 t=$5 e=$6 out code
  out=$(bash "$script" --tar "$TMP/$t.tar" --env-json "$e" 2>&1); code=$?
  if [ "$code" = "$want" ] && [[ "$out" == *"$text"* ]]; then ok "$label"; else fail "$label: code $code (want $want): $out"; fi
}

CERT='-----BEGIN CERTIFICATE-----
MIIBfake
-----END CERTIFICATE-----
'
PRIV='-----BEGIN PRIVATE KEY-----
MIIEfake
-----END PRIVATE KEY-----
'
tarball clean usr/bin/app courses/c/ep.md=hello etc/ssl/certs/ca-certificates.crt="$CERT" etc/ssl/certs/ca.pem="$CERT" srv/chain.pem="$CERT" etc/ssl/cert.pem-\>certs/ca-certificates.crt etc/ssl1.1/cert.pem-\>../ssl/certs/ca-certificates.crt id_rsa.pub .env.example=A=1 .npmrc="registry=https://registry.npmjs.org/" .netrc=
expect 'a clean image passes: certificate only .pem files and Alpine style cert.pem links' 0 'secret-check: no secrets' "$CHECK" clean "$TMP/env-clean.json"

tarball dotenv app/.env=A=1
expect 'a .env file fails' 1 'app/.env' "$CHECK" dotenv "$TMP/env-clean.json"
tarball dotenvprod .env.production=A=1
expect 'a .env.production file fails' 1 '.env.production' "$CHECK" dotenvprod "$TMP/env-clean.json"
tarball pem srv/cert.pem="$PRIV"
expect 'a .pem file holding a PRIVATE KEY block fails' 1 'srv/cert.pem' "$CHECK" pem "$TMP/env-clean.json"
tarball pemca etc/ssl/certs/server.pem="$PRIV"
expect 'a .pem with a private key fails even under the CA folder' 1 'etc/ssl/certs/server.pem' "$CHECK" pemca "$TMP/env-clean.json"
tarball anyfile app/notes.txt="$PRIV"
expect 'any file holding a PRIVATE KEY block fails' 1 'app/notes.txt' "$CHECK" anyfile "$TMP/env-clean.json"
tarball rsablock app/k.dat='-----BEGIN RSA PRIVATE KEY-----'
expect 'an RSA PRIVATE KEY block fails' 1 'app/k.dat' "$CHECK" rsablock "$TMP/env-clean.json"
tarball key srv/tls.key
expect 'a .key file fails' 1 'srv/tls.key' "$CHECK" key "$TMP/env-clean.json"
tarball keyca etc/ssl/certs/x.key
expect 'a .key file is a breach even under the CA folder' 1 'etc/ssl/certs/x.key' "$CHECK" keyca "$TMP/env-clean.json"
for k in id_rsa id_dsa id_ecdsa id_ed25519; do
  tarball "ssh-$k" "root/.ssh/$k"
  expect "a $k private key fails" 1 "root/.ssh/$k" "$CHECK" "ssh-$k" "$TMP/env-clean.json"
done
tarball git app/.git/config=x
expect 'a .git folder fails' 1 'app/.git' "$CHECK" git "$TMP/env-clean.json"
tarball npmauth home/.npmrc='//registry.npmjs.org/:_authToken=abc'
expect 'an .npmrc with an auth token fails' 1 'home/.npmrc' "$CHECK" npmauth "$TMP/env-clean.json"
tarball netauth home/.netrc='machine x login a password b'
expect 'a .netrc with a password fails' 1 'home/.netrc' "$CHECK" netauth "$TMP/env-clean.json"

for e in 'GITHUB_TOKEN=tok-9f3a1c' 'DB_PASSWORD=hunter2' 'API_KEY=key-77c0de' 'CLIENT_SECRET=sec-4b1d' 'api_key=lower-5e5e'; do
  printf '["PATH=/usr/bin","%s"]' "$e" >"$TMP/env.json"
  expect "environment $e fails" 1 "${e%%=*}" "$CHECK" clean "$TMP/env.json"
  out=$(bash "$CHECK" --tar "$TMP/clean.tar" --env-json "$TMP/env.json" 2>&1)
  if [[ "$out" != *"${e#*=}"* ]]; then ok "  and the value of ${e%%=*} is not printed"; else fail "  the value of ${e%%=*} was printed: $out"; fi
done
echo '["PATH=/usr/bin","GITHUB_TOKEN="]' >"$TMP/env-empty.json"
expect 'a secret looking name with an empty value passes' 0 'no secrets' "$CHECK" clean "$TMP/env-empty.json"
echo 'null' >"$TMP/env-null.json"
expect 'an image with no environment at all passes' 0 'no secrets' "$CHECK" clean "$TMP/env-null.json"
echo 'not json' >"$TMP/env-bad.json"
expect 'an environment file that is not JSON is an error' 2 'could not read' "$CHECK" clean "$TMP/env-bad.json"
# A tar that lists but cannot be extracted (a file "srv", then a member under
# "srv/") would leave a file out of the content scan: the check fails, named,
# rather than say "no secrets" for a tree it did not read (review L5).
python3 -I - "$TMP/unextractable.tar" <<'PY'
import io, sys, tarfile
with tarfile.open(sys.argv[1], "w") as t:
    for name, data in (("srv", b"a file"), ("srv/key.dat", b"-----BEGIN PRIVATE KEY-----\n")):
        i = tarfile.TarInfo(name); i.size = len(data); t.addfile(i, io.BytesIO(data))
PY
expect 'a tar that lists but cannot be extracted fails, named' 2 'could not extract' "$CHECK" unextractable "$TMP/env-clean.json"
out=$(bash "$CHECK" --tar "$TMP/missing.tar" --env-json "$TMP/env-clean.json" 2>&1); code=$?
if [ "$code" = 2 ]; then ok 'a missing tar is an error, not a pass'; else fail "missing tar: code $code: $out"; fi
out=$(bash "$CHECK" 2>&1); code=$?
if [ "$code" = 2 ] && [[ "$out" == *usage:* ]]; then ok 'no argument is a usage error'; else fail "no argument: code $code: $out"; fi

# Negative controls: break one rule on a copy; its case must now pass.
mutant() { # <name> <sed expression> <tar> <env json>
  local m="$TMP/mutant.sh" out code
  sed -E "$2" "$CHECK" >"$m"
  if cmp -s "$CHECK" "$m"; then fail "control edit ($1) did not change the copy"; return; fi
  out=$(bash "$m" --tar "$TMP/$3.tar" --env-json "$4" 2>&1); code=$?
  if [ "$code" = 0 ]; then ok "control: breaking the $1 rule lets its case through, so its test catches it"; else fail "control $1 still refused: $out"; fi
}
printf '["PATH=/usr/bin","GITHUB_TOKEN=abc"]' >"$TMP/env.json"
mutant '.env' 's/\.env \| \.env\.\*\)/.envx | .envx.*)/' dotenv "$TMP/env-clean.json"
mutant 'private key block' 's/PRIVATE KEY-----/PRIVATE KEYX-----/' pem "$TMP/env-clean.json"
mutant 'private key block in any file' 's/grep -rIl/grep -rIl --include=*.pem/' anyfile "$TMP/env-clean.json"
mutant '.key' 's/\*\.key\)/*.keyx)/' key "$TMP/env-clean.json"
mutant 'private key name' 's/id_rsa \|/idx_rsa |/' ssh-id_rsa "$TMP/env-clean.json"
mutant '.git' 's/\*\/\.git\/\*\)/*\/.gitx\/*)/' git "$TMP/env-clean.json"
mutant '.npmrc auth' 's/_authToken\|_auth\|_password/_nothing/' npmauth "$TMP/env-clean.json"
mutant '.netrc auth' 's/password\|login/nothing/' netauth "$TMP/env-clean.json"
mutant 'secret environment name' 's/TOKEN\|SECRET/NOTOKEN|SECRET/' clean "$TMP/env.json"

# Control: with the extraction status ignored again (the old line), the same tar passes.
m="$TMP/mutant-extract.sh"
sed -E 's/^tar -xf "\$tarfile" -C "\$tree" 2>[^ ]+ \|\| .*$/tar -xf "$tarfile" -C "$tree" 2>\/dev\/null/' "$CHECK" >"$m"
if cmp -s "$CHECK" "$m"; then fail 'control edit (extraction status) did not change the copy'; else
  out=$(bash "$m" --tar "$TMP/unextractable.tar" --env-json "$TMP/env-clean.json" 2>&1); code=$?
  if [ "$code" = 0 ]; then ok 'control: ignoring the extraction status lets a tar that cannot be extracted pass, so its test catches it'; else fail "extraction control: code $code: $out"; fi
fi

# The empty value rule runs the other way: without it the empty case fails.
m="$TMP/mutant-empty.sh"
sed -E 's/\)\[\^=\]\*=\.\+"/)[^=]*="/' "$CHECK" >"$m"
if cmp -s "$CHECK" "$m"; then fail 'control edit (non empty value) did not change the copy'; else
  out=$(bash "$m" --tar "$TMP/clean.tar" --env-json "$TMP/env-empty.json" 2>&1); code=$?
  if [ "$code" = 1 ]; then ok 'control: dropping the non empty value rule makes an empty value fail, so its test catches it'; else fail "non empty control: code $code: $out"; fi
fi

# Docker mode: small images built from debian:trixie-slim, the server image's base.
docker_ok=no
if docker info >/dev/null 2>&1; then docker_ok=yes; fi
if [ "$docker_ok" = no ]; then
  if [ "${SECRET_CHECK_REQUIRE_DOCKER:-}" = 1 ]; then fail 'no docker daemon is reachable and SECRET_CHECK_REQUIRE_DOCKER=1'; else echo 'skip  docker mode tests: no docker daemon is reachable'; fi
else
  image() { printf 'FROM debian:trixie-slim\n%s\n' "$2" | docker build --load -q -t "$1" - >/dev/null || { fail "could not build $1"; return 1; }; built+=("$1"); }
  dexpect() { # label tag want text
    local out code
    out=$(bash "$CHECK" "$2" 2>&1); code=$?
    if [ "$code" = "$3" ] && [[ "$out" == *"$4"* ]]; then ok "$1"; else fail "$1: code $code: $out"; fi
  }
  image lls-secret-check-good 'ENV MEDIA_DIR=/media
RUN mkdir /courses && echo hello >/courses/c.md' && dexpect 'docker: a clean image passes' lls-secret-check-good 0 'no secrets'
  image lls-secret-check-dotenv 'RUN mkdir /app && echo A=1 >/app/.env' && dexpect 'docker: an image with a planted .env fails' lls-secret-check-dotenv 1 'app/.env'
  image lls-secret-check-env 'ENV DB_PASSWORD=hunter2' && dexpect 'docker: an image with a secret in its environment fails' lls-secret-check-env 1 'DB_PASSWORD'
  image lls-secret-check-git 'RUN mkdir -p /src/.git && echo x >/src/.git/HEAD' && dexpect 'docker: an image with a .git folder fails' lls-secret-check-git 1 'src/.git'
  dexpect 'docker: an image that does not exist is an error' lls-secret-check-no-such-image 2 'could not'
fi

if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$CHECK" 2>&1); then ok 'shellcheck passes on secret-check.sh'; else fail "shellcheck fails on secret-check.sh: $sc_out"; fi
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
