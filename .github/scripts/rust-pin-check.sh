#!/usr/bin/env bash
# Fail when the three places that name the Rust version disagree: the
# channel in rust-toolchain.toml (the one pin), the toolchain input of the
# dtolnay/rust-toolchain step in .github/workflows/ci.yml, and the tag of
# every rust image in deploy/server.Dockerfile (any case of FROM, --platform
# and other flags, a registry prefix, a tag with or without a digest; a digest
# alone or no tag fails as not pinned to a version). The version must be an exact
# x.y.z, so a floating "stable" or a minor only "1.99" cannot slip through.
# Each disagreement names its file. LLS-55.
# Usage: bash .github/scripts/rust-pin-check.sh [ROOT]   (default: the repo root)
# Test: bash .github/scripts/rust-pin-check.test.sh
set -euo pipefail
ROOT=${1:-"$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"}
command -v yq >/dev/null || { echo "rust-pin-check: yq is required and was not found" >&2; exit 2; }
TOML=$ROOT/rust-toolchain.toml
CI=$ROOT/.github/workflows/ci.yml
DOCKER=$ROOT/deploy/server.Dockerfile
bad=0
fail() { echo "rust-pin-check: $*" >&2; bad=$((bad + 1)); }
exact='^[0-9]+\.[0-9]+\.[0-9]+$'

pin=
if [ -f "$TOML" ]; then
  pin=$(sed -n 's/^[[:space:]]*channel[[:space:]]*=[[:space:]]*"\([^"]*\)".*/\1/p' "$TOML" | head -n1)
  [ -n "$pin" ] || fail "$TOML: no channel found"
else
  fail "$TOML: missing"
fi
if [ -n "$pin" ] && ! [[ "$pin" =~ $exact ]]; then
  fail "$TOML: channel \"$pin\" is not an exact x.y.z version"
  pin=
fi

if [ -f "$CI" ]; then
  if ! vers=$(yq '.jobs[].steps[] | select(.uses | test("^dtolnay/rust-toolchain@")) | .with.toolchain // "none"' "$CI" 2>&1); then
    fail "$CI: yq cannot parse this file: $vers"
  elif [ -z "$vers" ]; then
    fail "$CI: no dtolnay/rust-toolchain step"
  else
    while IFS= read -r v; do
      if [ -n "$pin" ] && [ "$v" != "$pin" ]; then fail "$CI: toolchain is \"$v\", rust-toolchain.toml pins \"$pin\""; fi
      if [ -z "$pin" ] && ! [[ "$v" =~ $exact ]]; then fail "$CI: toolchain \"$v\" is not an exact x.y.z version"; fi
    done <<<"$vers"
  fi
else
  fail "$CI: missing"
fi

if [ -f "$DOCKER" ]; then
  # Every FROM of a rust image, however written: any case of FROM, flags such
  # as --platform=..., an optional docker.io/library/ prefix, a tag, a digest.
  from_re='^[[:space:]]*[Ff][Rr][Oo][Mm][[:space:]]+(--[^[:space:]]+[[:space:]]+)*((docker\.io/)?(library/)?rust)([:@][^[:space:]]*)?([[:space:]]|$)'
  found=0
  while IFS= read -r line || [ -n "$line" ]; do
    [[ "$line" =~ $from_re ]] || continue
    found=$((found + 1))
    ref=${BASH_REMATCH[5]}
    case $ref in
      :*) tag=${ref#:}; v=${tag%%[-@]*} ;;
      *) tag=${ref:-"(no tag)"}; v= ;;
    esac
    if [ -z "$v" ]; then
      fail "$DOCKER: rust image \"$tag\" is not pinned to a version (a digest or no tag; use rust:x.y.z)"
    elif [ -n "$pin" ] && [ "$v" != "$pin" ]; then
      fail "$DOCKER: rust image is \"$tag\" (version \"$v\"), rust-toolchain.toml pins \"$pin\""
    elif [ -z "$pin" ] && ! [[ "$v" =~ $exact ]]; then
      fail "$DOCKER: rust image \"$tag\" is not an exact x.y.z version"
    fi
  done <"$DOCKER"
  [ "$found" != 0 ] || fail "$DOCKER: no FROM rust: image"
else
  fail "$DOCKER: missing"
fi

if [ "$bad" != 0 ]; then
  echo "rust-pin-check: $bad disagreements" >&2
  exit 1
fi
echo "rust-pin-check: rust-toolchain.toml, ci.yml and server.Dockerfile all pin $pin"
