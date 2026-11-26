#!/usr/bin/env bash
# Tests for .github/scripts/pin-check.sh. Run: bash .github/scripts/pin-check.test.sh
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CHECK="$HERE/pin-check.sh"
ROOT="$(cd "$HERE/../.." && pwd)"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

T=$(mktemp -d "${TMPDIR:-/tmp}/pin-check-test.XXXXXX")
trap 'rm -rf "$T"' EXIT
sha=0123456789abcdef0123456789abcdef01234567

mkdir "$T/tag"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v7\n' >"$T/tag/ci.yml"
out=$(bash "$CHECK" "$T/tag" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:4"* ]]; then ok 'a uses: pinned by tag fails, naming the file and line'; else fail "tag: code $code: $out"; fi

mkdir "$T/sha"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@%s # v7\n' "$sha" >"$T/sha/ci.yml"
out=$(bash "$CHECK" "$T/sha" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'a uses: pinned by a 40 hex SHA passes'; else fail "sha: code $code: $out"; fi

mkdir "$T/short"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@%s\n' "${sha:0:39}" >"$T/short/ci.yml"
out=$(bash "$CHECK" "$T/short" 2>&1); code=$?
if [ "$code" = 1 ]; then ok 'a 39 character ref fails'; else fail "short: code $code: $out"; fi

mkdir "$T/upper"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@%s\n' "${sha}0" >"$T/upper/ci.yml"
out=$(bash "$CHECK" "$T/upper" 2>&1); code=$?
if [ "$code" = 1 ]; then ok 'a 41 character ref fails'; else fail "long: code $code: $out"; fi

mkdir "$T/local"
printf 'jobs:\n  a:\n    steps:\n      - uses: ./.github/actions/mine\n      - uses: actions/checkout@%s # v7\n' "$sha" >"$T/local/ci.yml"
out=$(bash "$CHECK" "$T/local" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'a local ./ action is not checked'; else fail "local: code $code: $out"; fi

mkdir "$T/mixed"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@%s # v7\n      - uses: actions/setup-node@v7\n' "$sha" >"$T/mixed/ci.yml"
out=$(bash "$CHECK" "$T/mixed" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:5"* ]] && [[ "$out" != *"ci.yml:4"* ]]; then ok 'only the tag pinned line is named'; else fail "mixed: code $code: $out"; fi

mkdir "$T/yaml"
printf 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v7\n' >"$T/yaml/evil.yaml"
out=$(bash "$CHECK" "$T/yaml" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"evil.yaml:4"* ]]; then ok 'an unpinned uses: in a .yaml file fails'; else fail "yaml: code $code: $out"; fi

mkdir "$T/flow"
printf 'jobs:\n  a:\n    steps:\n      - {uses: actions/checkout@v4}\n' >"$T/flow/ci.yml"
out=$(bash "$CHECK" "$T/flow" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:4"* ]]; then ok 'an unpinned uses: inside a flow mapping fails'; else fail "flow: code $code: $out"; fi

mkdir "$T/flowok"
printf 'jobs:\n  a:\n    steps:\n      - {name: x, uses: actions/checkout@%s}\n      - {uses: ./local}\n      # - {uses: actions/old@v1}\n' "$sha" >"$T/flowok/ci.yml"
out=$(bash "$CHECK" "$T/flowok" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'a pinned flow mapping, a local one and a comment pass'; else fail "flowok: code $code: $out"; fi

# a uses value that is not a plain string must not be skipped: an alias to an
# anchored ref, a custom tag, a binary tag (pass 3 review, 2026-11-11)
mkdir "$T/alias"
printf 'env: {REF: &u evil/x@v1}\njobs:\n  a:\n    steps:\n      - uses: *u\n' >"$T/alias/ci.yml"
out=$(bash "$CHECK" "$T/alias" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"evil/x@v1"* ]]; then ok 'a uses: that is an alias to an unpinned ref fails'; else fail "alias: code $code: $out"; fi
mkdir "$T/tagged"
printf 'jobs:\n  a:\n    steps:\n      - uses: !foo evil/x@v1\n      - uses: !!binary ZXZpbA==\n' >"$T/tagged/ci.yml"
out=$(bash "$CHECK" "$T/tagged" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:4"* ]] && [[ "$out" == *"ci.yml:5"* ]]; then ok 'a uses: with a custom or binary tag fails'; else fail "tagged: code $code: $out"; fi

mkdir "$T/quoted"
printf 'jobs:\n  a:\n    steps:\n      - uses: "actions/checkout@v4"\n' >"$T/quoted/ci.yml"
out=$(bash "$CHECK" "$T/quoted" 2>&1); code=$?
if [ "$code" = 1 ]; then ok 'a quoted unpinned uses: fails'; else fail "quoted: code $code: $out"; fi

mkdir "$T/nextline"
printf 'jobs:\n  a:\n    steps:\n      - uses:\n          actions/checkout@v4\n' >"$T/nextline/ci.yml"
out=$(bash "$CHECK" "$T/nextline" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:5"* ]]; then ok 'a uses: value on the next line fails'; else fail "nextline: code $code: $out"; fi

mkdir "$T/qkey"
printf 'jobs:\n  a:\n    steps:\n      - "uses": actions/checkout@v4\n' >"$T/qkey/ci.yml"
out=$(bash "$CHECK" "$T/qkey" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:4"* ]]; then ok 'a quoted "uses" key fails'; else fail "qkey: code $code: $out"; fi

mkdir "$T/spacecolon"
printf 'jobs:\n  a:\n    steps:\n      - uses : actions/checkout@v4\n' >"$T/spacecolon/ci.yml"
out=$(bash "$CHECK" "$T/spacecolon" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:4"* ]]; then ok 'a space before the colon fails'; else fail "spacecolon: code $code: $out"; fi

mkdir "$T/reusable"
printf 'jobs:\n  a:\n    uses: org/repo/.github/workflows/x.yml@main\n' >"$T/reusable/ci.yml"
out=$(bash "$CHECK" "$T/reusable" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"ci.yml:3"* ]]; then ok 'a job level reusable workflow call fails when unpinned'; else fail "reusable: code $code: $out"; fi

mkdir "$T/runtext"
printf 'jobs:\n  a:\n    steps:\n      - run: |\n          echo uses: actions/checkout@v4\n' >"$T/runtext/ci.yml"
out=$(bash "$CHECK" "$T/runtext" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'the words uses: inside a run script are not a uses key'; else fail "runtext: code $code: $out"; fi

mkdir "$T/broken"
printf 'jobs:\n  a: [\n    steps: {{{\n' >"$T/broken/ci.yml"
out=$(bash "$CHECK" "$T/broken" 2>&1); code=$?
if [ "$code" != 0 ] && [[ "$out" == *"ci.yml"* ]]; then ok 'unknown shape: a file yq cannot parse fails the check'; else fail "unknown shape: a file yq cannot parse: code $code: $out"; fi

mkdir "$T/empty"
out=$(bash "$CHECK" "$T/empty" 2>&1); code=$?
if [ "$code" = 2 ]; then ok 'a folder with no workflow is an error, not a pass'; else fail "empty: code $code: $out"; fi

out=$(cd "$ROOT" && bash "$CHECK" 2>&1); code=$?
if [ "$code" = 0 ]; then ok 'the real .github/workflows pass'; else fail "real tree: code $code: $out"; fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
