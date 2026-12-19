#!/usr/bin/env bash
# Never publishes over a tag that already exists (LLS-74.1): the images of a
# sha are published once, so what the last good state recorded stays what is
# in the registry. A partial publish (the server pushed, the web push failed)
# is resumable without moving a tag: an image whose tag exists is skipped, and
# only the missing one is pushed. Run, after the login, before any push:
#   bash deploy/tag-free.sh IMAGE:TAG...
# docker manifest inspect answers an existing tag with exit 0 (taken). A tag
# or package that does not exist answers "manifest unknown", "no such manifest",
# "not found" or "denied" (ghcr.io says denied for a package it has never
# held; the run is logged in with a token that can write the package, so a
# package that exists is visible to it): free. Any other failure, a network
# error for one, is not a yes: exit 2.
# It names each taken image on stderr, and, when GITHUB_OUTPUT is set, appends
# one line per image, NAME=free or NAME=taken, where NAME is the image's last
# path segment before the tag with every hyphen turned into an underscore
# (ghcr.io/raavioli/lelastslice-server:SHA gives lelastslice_server=taken);
# cd.yml pushes only the images marked free.
# Exit 0 when at least one image is free, 1 when every image is taken (nothing
# to publish), 2 usage or could not tell. Test: deploy/tag-free.test.sh.
set -u
if [ "$#" -lt 1 ]; then echo "usage: tag-free.sh IMAGE:TAG..." >&2; exit 2; fi
free=0
lines=()
for image in "$@"; do
  out=$(docker manifest inspect "$image" 2>&1); rc=$?
  name=${image%:*}
  name=${name##*/}
  name=${name//-/_}
  if [ "$rc" = 0 ]; then
    echo "tag-free: $image is already published; skipping it, a tag is never overwritten" >&2
    lines+=("$name=taken")
    continue
  fi
  if ! printf '%s' "$out" | grep -Eqi 'manifest unknown|no such manifest|not found|denied'; then
    echo "tag-free: could not tell whether $image exists: $out" >&2
    exit 2
  fi
  free=$((free + 1))
  lines+=("$name=free")
done
[ -z "${GITHUB_OUTPUT:-}" ] || printf '%s\n' "${lines[@]}" >>"$GITHUB_OUTPUT"
if [ "$free" = 0 ]; then
  echo "tag-free: every image is already published; refusing to publish anything" >&2
  exit 1
fi
echo "tag-free: ${lines[*]}"
