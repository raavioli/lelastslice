#!/usr/bin/env bash
# Tests for deploy/image-check.sh (LLS-99): a small image built like the
# server image passes, and each way the deploy rule can break fails with its
# own message. Needs docker. Run: bash deploy/image-check.test.sh
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECK="$ROOT/deploy/image-check.sh"
fails=0
built=()
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
cleanup() { [ "${#built[@]}" = 0 ] || docker rmi "${built[@]}" >/dev/null 2>&1; }
trap cleanup EXIT

# image <tag> <dockerfile body>: build a test image from debian:trixie-slim,
# the server image's base, with no build context.
# --load: the CI images job's buildx builder (docker-container driver) keeps
# a build in its own cache unless told to load it into docker.
image() {
  printf 'FROM debian:trixie-slim\n%s\n' "$2" | docker build --load -q -t "$1" - >/dev/null || { fail "could not build $1"; return 1; }
  built+=("$1")
}

user='RUN useradd --system --uid 10001 --no-create-home app && mkdir -p /courses/c && touch /courses/c/f'

# expect <label> <tag> <want code> [text the output must hold]
expect() {
  local out code
  out=$(bash "$CHECK" "$2" 2>&1); code=$?
  if [ "$code" = "$3" ] && { [ -z "${4:-}" ] || [[ "$out" == *"$4"* ]]; }; then ok "$1"; else fail "$1: code $code: $out"; fi
}

image lls-image-check-good "$user
ENV MEDIA_DIR=/media
USER app" && expect 'an image built like the server image passes' lls-image-check-good 0

image lls-image-check-owned "$user && chown app /courses/c/f
ENV MEDIA_DIR=/media
USER app" && expect 'a course file owned by app fails' lls-image-check-owned 1 '/courses/c/f is owned by app'
image lls-image-check-writable "$user && chmod 777 /courses/c
ENV MEDIA_DIR=/media
USER app" && expect 'a course folder writable by app fails' lls-image-check-writable 1 '/courses/c is writable by app'
image lls-image-check-nomedia "$user
USER app" && expect 'an image with no MEDIA_DIR fails' lls-image-check-nomedia 1 'MEDIA_DIR is unset, not /media'
image lls-image-check-root "$user
ENV MEDIA_DIR=/media" && expect 'an image that runs as root fails' lls-image-check-root 1 'runs as root, not app'
image lls-image-check-nocourses 'RUN useradd --system --uid 10001 --no-create-home app
ENV MEDIA_DIR=/media
USER app' && expect 'an image with no /courses fails' lls-image-check-nocourses 1 '/courses is missing'
image lls-image-check-unreadable "$user && mkdir -m 700 /courses/hidden
ENV MEDIA_DIR=/media
USER app" && expect 'a course folder the check cannot read fails, not passes' lls-image-check-unreadable 1 'could not scan /courses'
expect 'no image named fails with usage' '' 2 'usage: image-check.sh <image>'

# The /media half: the check mounts IMAGE_CHECK_MEDIA (the folder a deploy
# mounts) at /media read only. A folder owned by app (uid 10001) is a breach
# the scan must name; read only on the mount itself is compose.test.sh's check
# of the compose file. The folder is made, owned and removed by a root
# container on the docker host, in its /tmp, so this needs no root here.
media_app=lls-image-check-media-app
as_root() { docker run --rm --network none -v /tmp:/host debian:trixie-slim sh -c "$1"; }
if as_root "rm -rf /host/$media_app && mkdir /host/$media_app && chown 10001 /host/$media_app"; then
  out=$(IMAGE_CHECK_MEDIA=/tmp/$media_app bash "$CHECK" lls-image-check-good 2>&1); code=$?
  if [ "$code" = 1 ] && [[ "$out" == *'/media is owned by app'* ]]; then ok 'a media folder owned by app fails'; else fail "media owned by app: code $code: $out"; fi
  as_root "rm -rf /host/$media_app" || fail "could not remove /tmp/$media_app on the docker host"
else
  fail 'could not make a media folder owned by app'
fi
# A media folder app cannot read (0700, owned by another user, as mktemp
# makes one on the CI runner) is a deploy error: the server could not serve it.
media_hidden=lls-image-check-media-hidden
if as_root "rm -rf /host/$media_hidden && mkdir -m 700 /host/$media_hidden && chown 1001 /host/$media_hidden"; then
  out=$(IMAGE_CHECK_MEDIA=/tmp/$media_hidden bash "$CHECK" lls-image-check-good 2>&1); code=$?
  if [ "$code" = 1 ] && [[ "$out" == *'could not scan /media'* ]]; then ok 'a media folder app cannot read fails'; else fail "unreadable media: code $code: $out"; fi
  as_root "rm -rf /host/$media_hidden" || fail "could not remove /tmp/$media_hidden on the docker host"
else
  fail 'could not make a media folder app cannot read'
fi

# A named media folder must exist on the docker host and be absolute: a typo
# or a bare name must not mount a new empty folder or volume and pass.
for bad in /tmp/lls-image-check-no-such-media media; do
  out=$(IMAGE_CHECK_MEDIA=$bad bash "$CHECK" lls-image-check-good 2>&1); code=$?
  if [ "$code" = 2 ]; then ok "a media folder that does not exist is an error, not a pass: $bad"; else fail "media $bad: code $code: $out"; fi
done

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
