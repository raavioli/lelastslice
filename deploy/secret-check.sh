#!/usr/bin/env bash
# The publish rule for the images (LLS-74.1): the server and web images go to a
# public registry (ghcr.io; the packages are made public, docs/deploy.md), so
# an image that holds a secret must never be pushed. Run:
#   bash deploy/secret-check.sh <image>
#   bash deploy/secret-check.sh --tar FILE --env-json FILE   (the scan alone)
# The image mode exports the image's filesystem and reads its configured
# environment, then scans both. It fails when the filesystem holds
#   - a .env file or .env.<anything> (not .example, .sample or .template);
#   - a *.key file, anywhere;
#   - any text file, a .pem or not, that holds a PRIVATE KEY block (BEGIN ...
#     PRIVATE KEY). The rule judges content, not place: a .pem that holds only
#     CERTIFICATE blocks passes, and so does a symlink (Alpine's
#     /etc/ssl/cert.pem links into the CA bundle); symlinks are not followed.
#     Not covered, as docs/deploy.md says: a binary file (grep -I skips it, so
#     a key inside one passes) and a PGP private key block (BEGIN PGP PRIVATE
#     KEY BLOCK), a format the pattern does not match;
#   - a private key file named id_rsa, id_dsa, id_ecdsa or id_ed25519;
#   - a .git folder;
#   - an .npmrc that holds an auth setting (_authToken, _auth, _password) or a
#     .netrc that holds a login or password;
# or when the image config sets an environment variable whose name holds
# TOKEN, SECRET, PASSWORD or KEY (any case) to a non empty value. Values are
# never printed. Exit 0 passes, 1 names each breach, 2 is a usage or docker
# error, or a tar that cannot be extracted (a scan of a tree it could not
# read is not a pass). Tests: deploy/secret-check.test.sh.
set -u
usage() { echo "usage: secret-check.sh <image> | --tar FILE --env-json FILE" >&2; exit 2; }
tarfile="" envjson="" image="" made=()
# shellcheck disable=SC2317,SC2329 # run by the trap below (SC2317 in shellcheck 0.9, SC2329 in 0.12)
cleanup() { [ "${#made[@]}" = 0 ] || rm -rf "${made[@]}"; }
trap cleanup EXIT
case "${1:-}" in
  --tar) if [ "$#" != 4 ] || [ "$3" != --env-json ]; then usage; fi; tarfile=$2; envjson=$4 ;;
  "" | -*) usage ;;
  *) [ "$#" = 1 ] || usage; image=$1 ;;
esac

if [ -n "$image" ]; then
  work=$(mktemp -d "${TMPDIR:-/tmp}/lls-secret-check.XXXXXX") || exit 2
  made+=("$work")
  tarfile=$work/fs.tar
  envjson=$work/env.json
  cid=$(docker create "$image" 2>&1) || { echo "secret-check: could not create a container from $image: $cid" >&2; exit 2; }
  docker export "$cid" >"$tarfile" 2>"$work/err"; rc=$?
  docker rm "$cid" >/dev/null 2>&1
  [ "$rc" = 0 ] || { echo "secret-check: could not export $image: $(cat "$work/err")" >&2; exit 2; }
  docker image inspect --format '{{json .Config.Env}}' "$image" >"$envjson" 2>"$work/err" \
    || { echo "secret-check: could not inspect $image: $(cat "$work/err")" >&2; exit 2; }
fi

[ -f "$tarfile" ] || { echo "secret-check: could not read $tarfile" >&2; exit 2; }
names=$(tar -tf "$tarfile" 2>/dev/null) || { echo "secret-check: could not read $tarfile as a tar" >&2; exit 2; }
jq -e 'type == "array" or . == null' "$envjson" >/dev/null 2>&1 || { echo "secret-check: could not read $envjson as a JSON list of NAME=value" >&2; exit 2; }

breaches=()
# in_tar <path>: print that file's content.
in_tar() { tar -xOf "$tarfile" "$1" 2>/dev/null; }

while IFS= read -r raw; do
  [ -n "$raw" ] || continue
  path=${raw#./}
  path=${path%/}
  if [ -z "$path" ] || [ "$path" = . ]; then continue; fi
  base=${path##*/}
  case "/$path/" in
    */.git/*) breaches+=("$path is inside a .git folder"); continue ;;
  esac
  case "$base" in
    .env.example | .env.sample | .env.template) ;;
    .env | .env.*) breaches+=("$path is a .env file") ;;
    *.key) breaches+=("$path is a .key file") ;;
    id_rsa | id_dsa | id_ecdsa | id_ed25519) breaches+=("$path is a private key") ;;
    .npmrc) in_tar "$raw" | grep -Eq '_authToken|_auth|_password' && breaches+=("$path holds an npm auth setting") ;;
    .netrc) in_tar "$raw" | grep -Eq 'password|login' && breaches+=("$path holds a netrc login") ;;
  esac
done <<<"$names"

# Content: the image's files are unpacked into a folder of ours and searched
# for a private key block; grep does not follow the symlinks it finds.
tree=$(mktemp -d "${TMPDIR:-/tmp}/lls-secret-tree.XXXXXX") || exit 2
made+=("$tree")
# An extraction that fails leaves files out of the scan, so it is an error, not
# a pass: the check stops and names it (exit 2).
tar -xf "$tarfile" -C "$tree" 2>"$tree.err" || { echo "secret-check: could not extract $tarfile for the content scan: $(head -c 300 "$tree.err")" >&2; rm -f "$tree.err"; exit 2; }
rm -f "$tree.err"
chmod -R u+rX "$tree" 2>/dev/null
while IFS= read -r hit; do
  [ -n "$hit" ] && breaches+=("${hit#"$tree"/} holds a PRIVATE KEY block")
done < <(grep -rIl -e '-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----' "$tree" 2>/dev/null)

# Names only: the value never leaves jq's test.
while IFS= read -r name; do
  [ -n "$name" ] && breaches+=("environment variable $name is set to a value and looks like a secret")
done < <(jq -r '(. // [])[] | select(test("^[^=]*(TOKEN|SECRET|PASSWORD|KEY)[^=]*=.+"; "i")) | split("=")[0]' "$envjson")

if [ "${#breaches[@]}" = 0 ]; then
  echo "secret-check: no secrets found in ${image:-$tarfile}"
  exit 0
fi
printf 'secret-check: %s holds secrets, and its registry is public:\n' "${image:-$tarfile}" >&2
printf '  %s\n' "${breaches[@]}" >&2
exit 1
