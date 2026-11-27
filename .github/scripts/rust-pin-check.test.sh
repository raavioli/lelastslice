#!/usr/bin/env bash
# Tests for .github/scripts/rust-pin-check.sh. Run: bash .github/scripts/rust-pin-check.test.sh
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CHECK="$HERE/rust-pin-check.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

T=$(mktemp -d "${TMPDIR:-/tmp}/rust-pin-check-test.XXXXXX")
trap 'rm -rf "$T"' EXIT

# make_tree <dir> <toolchain file version> <ci version> <docker tag version>
make_tree() {
  mkdir -p "$1/.github/workflows" "$1/deploy"
  printf '[toolchain]\nchannel = "%s"\ncomponents = ["rustfmt", "clippy"]\n' "$2" >"$1/rust-toolchain.toml"
  printf 'jobs:\n  server:\n    steps:\n      - uses: actions/checkout@0123456789abcdef0123456789abcdef01234567 # v7\n      - uses: dtolnay/rust-toolchain@0123456789abcdef0123456789abcdef01234567 # stable\n        with:\n          toolchain: %s\n          components: rustfmt, clippy\n' "$3" >"$1/.github/workflows/ci.yml"
  printf 'FROM rust:%s-slim-trixie AS build\nRUN true\nFROM debian:trixie-slim\n' "$4" >"$1/deploy/server.Dockerfile"
}
run() { out=$(bash "$CHECK" "$1" 2>&1); code=$?; }

make_tree "$T/agree" 1.99.1 1.99.1 1.99.1
run "$T/agree"
if [ "$code" = 0 ]; then ok 'three agreeing versions pass'; else fail "agree: code $code: $out"; fi

make_tree "$T/file" 1.99.2 1.99.1 1.99.1
run "$T/file"
if [ "$code" = 1 ] && [[ "$out" == *'ci.yml: toolchain is "1.99.1", rust-toolchain.toml pins "1.99.2"'* ]]; then ok 'a different rust-toolchain.toml fails, with the version mismatch message'; else fail "file: code $code: $out"; fi

make_tree "$T/ci" 1.99.1 1.98.0 1.99.1
run "$T/ci"
if [ "$code" = 1 ] && [[ "$out" == *'ci.yml: toolchain is "1.98.0", rust-toolchain.toml pins "1.99.1"'* ]]; then ok 'a different ci.yml toolchain fails, with the version mismatch message'; else fail "ci: code $code: $out"; fi

make_tree "$T/docker" 1.99.1 1.99.1 1.99
run "$T/docker"
if [ "$code" = 1 ] && [[ "$out" == *'server.Dockerfile: rust image is "1.99-slim-trixie"'* ]]; then ok 'a different Dockerfile tag fails, with the version mismatch message'; else fail "docker: code $code: $out"; fi

make_tree "$T/loose" stable stable stable
run "$T/loose"
if [ "$code" = 1 ] && [[ "$out" == *"exact"* ]]; then ok 'a channel that is not an exact x.y.z fails'; else fail "loose: code $code: $out"; fi

make_tree "$T/nostep" 1.99.1 1.99.1 1.99.1
printf 'jobs:\n  a:\n    steps:\n      - run: true\n' >"$T/nostep/.github/workflows/ci.yml"
run "$T/nostep"
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml: no dtolnay/rust-toolchain step"* ]]; then ok 'a ci.yml with no toolchain step fails, saying so'; else fail "nostep: code $code: $out"; fi

make_tree "$T/nofile" 1.99.1 1.99.1 1.99.1
rm "$T/nofile/rust-toolchain.toml"
run "$T/nofile"
if [ "$code" = 1 ] && [[ "$out" == *"rust-toolchain.toml"* ]]; then ok 'a missing rust-toolchain.toml fails'; else fail "nofile: code $code: $out"; fi

make_tree "$T/nodocker" 1.99.1 1.99.1 1.99.1
printf 'FROM debian:trixie-slim\n' >"$T/nodocker/deploy/server.Dockerfile"
run "$T/nodocker"
if [ "$code" = 1 ] && [[ "$out" == *"server.Dockerfile"* ]]; then ok 'a Dockerfile with no rust image fails'; else fail "nodocker: code $code: $out"; fi

make_tree "$T/nochannel" 1.99.1 1.99.1 1.99.1
printf '[toolchain]\ncomponents = ["rustfmt", "clippy"]\n' >"$T/nochannel/rust-toolchain.toml"
run "$T/nochannel"
if [ "$code" = 1 ] && [[ "$out" == *"rust-toolchain.toml: no channel found"* ]]; then ok 'unknown shape: a rust-toolchain.toml with no channel line fails, saying so'; else fail "unknown shape: no channel line: code $code: $out"; fi

# docker_case <name> <Dockerfile text> <want exit> <want message or empty>
docker_case() {
  make_tree "$T/$1" 1.99.1 1.99.1 1.99.1
  printf '%s\n' "$2" >"$T/$1/deploy/server.Dockerfile"
  run "$T/$1"
  if [ "$code" = "$3" ] && { [ -z "$4" ] || [[ "$out" == *"$4"* ]]; }; then ok "$5"; else fail "$1: code $code: $out"; fi
}
docker_case platform_ok 'FROM --platform=linux/arm64 rust:1.99.1-slim-trixie AS build' 0 '' 'a FROM with --platform passes when the version agrees'
docker_case platform_bad 'FROM --platform=$BUILDPLATFORM rust:1.98.0-slim AS build' 1 'rust image is "1.98.0-slim"' 'a FROM with --platform is still compared'
docker_case lower_bad 'from rust:1.98.0-slim as build' 1 'rust image is "1.98.0-slim"' 'a lowercase from is still compared'
docker_case digest_only 'FROM rust@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef AS build' 1 'is not pinned to a version' 'a digest with no tag fails as not pinned to a version'
docker_case untagged 'FROM rust AS build' 1 'is not pinned to a version' 'an untagged rust image fails as not pinned to a version'
docker_case tag_digest_ok 'FROM rust:1.99.1-slim-trixie@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef AS build' 0 '' 'a tag plus digest passes when the version agrees'
docker_case registry_bad 'FROM docker.io/library/rust:1.98.0 AS build' 1 'rust image is "1.98.0"' 'a registry qualified rust image is still compared'
docker_case second_stage_bad "$(printf 'FROM rust:1.99.1 AS a\nFROM rust:1.98.0 AS b')" 1 'rust image is "1.98.0"' 'every rust stage is compared'

# the repo's own files agree
run "$(cd "$HERE/../.." && pwd)"
if [ "$code" = 0 ]; then ok 'the repo files agree'; else fail "repo: code $code: $out"; fi

[ "$fails" = 0 ] || { echo "$fails failed"; exit 1; }
echo "all passed"
