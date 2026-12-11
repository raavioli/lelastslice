#!/usr/bin/env bash
# The deploy rule for the server image (LLS-99): the server reads courses and
# episode video but never owns or writes them. Run:
#   bash deploy/image-check.sh <image>
# It runs the image as its own user, with no network, and mounts at /media,
# read only as compose does, the folder named by
# IMAGE_CHECK_MEDIA (default: a new empty folder). It fails unless the user is
# app, MEDIA_DIR is /media, and nothing under /courses or /media is owned by
# app or writable by it; a folder it cannot scan fails too. Writable is judged
# by the mount it is given, so the read only flag on the deployed mount is
# compose.test.sh's check of the compose file, not this one. Exit 0 passes,
# 1 names each breach, 2 is a usage or docker error.
# Tests: deploy/image-check.test.sh.
set -u
if [ -z "${1:-}" ]; then
  echo "usage: image-check.sh <image>" >&2
  exit 2
fi
image=$1
media=${IMAGE_CHECK_MEDIA:-}
if [ -z "$media" ]; then
  # An empty folder of our own: -v creates it on the docker host if needed.
  # mktemp makes it 0700, which app cannot read on a Linux docker host (the
  # CI runner); a real media folder is readable to app, so this one is too.
  media=$(mktemp -d "${TMPDIR:-/tmp}/lls-image-media.XXXXXX") || exit 2
  trap 'rmdir "$media" 2>/dev/null' EXIT
  chmod 755 "$media" || exit 2
  mount=(-v "$media:/media:ro")
else
  # A named folder must be an absolute path that exists on the docker host:
  # a bind --mount fails on a missing source, where -v would make an empty
  # folder (or, for a bare name, a new volume) and the check would pass.
  if [[ "$media" != /* ]]; then
    echo "image-check: IMAGE_CHECK_MEDIA must be an absolute path to a folder on the docker host: $media" >&2
    exit 2
  fi
  mount=(--mount "type=bind,source=$media,target=/media,readonly")
fi

# shellcheck disable=SC2016 # the script runs inside the container
out=$(docker run --rm --network none "${mount[@]}" --entrypoint sh "$image" -c '
  bad=0
  u=$(id -un)
  [ "$u" = app ] || { echo "runs as $u, not app"; bad=1; }
  [ "${MEDIA_DIR:-}" = /media ] || { echo "MEDIA_DIR is ${MEDIA_DIR:-unset}, not /media"; bad=1; }
  for d in /courses /media; do
    if [ ! -d "$d" ]; then echo "$d is missing"; bad=1; continue; fi
    # -H follows the starting point if it is a link; a find error (a folder
    # app cannot read) is a failure, never an empty, clean answer.
    if ! o=$(find -H "$d" -user app -print -quit 2>&1); then echo "could not scan $d: $o"; bad=1; continue; fi
    [ -z "$o" ] || { echo "$o is owned by app"; bad=1; }
    if ! w=$(find -H "$d" -writable -print -quit 2>&1); then echo "could not scan $d: $w"; bad=1; continue; fi
    [ -z "$w" ] || { echo "$w is writable by app"; bad=1; }
  done
  exit "$bad"' 2>&1)
code=$?
case $code in
  0) echo "image-check: $image keeps /courses and /media read only to app, MEDIA_DIR=/media" ;;
  1) printf 'image-check: %s breaks the deploy rule:\n%s\n' "$image" "$out" >&2 ;;
  *) printf 'image-check: could not run %s (code %s):\n%s\n' "$image" "$code" "$out" >&2; code=2 ;;
esac
exit "$code"
