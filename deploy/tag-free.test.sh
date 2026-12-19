#!/usr/bin/env bash
# Tests for deploy/tag-free.sh (LLS-74.1 review fix): cd.yml must not overwrite
# an image tag that is already published, so a sha's images stay what they were
# when first published and the last good digest stays true. A stubbed docker
# answers manifest inspect. Run: bash deploy/tag-free.test.sh
# Single quoted sed programs hold literal $; SC2016 is intended.
# shellcheck disable=SC2016
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$ROOT/deploy/tag-free.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-tag-free-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"
# docker stub: "manifest inspect IMAGE" answers by what the image name holds.
cat >"$TMP/bin/docker" <<'STUB'
#!/usr/bin/env bash
[ "$1 $2" = "manifest inspect" ] || { echo "docker stub: unexpected call: $*" >&2; exit 99; }
case "$3" in
  *:taken*) echo '{"schemaVersion": 2}'; exit 0 ;;
  *:unknown*) echo "manifest unknown" >&2; exit 1 ;;
  *:nomanifest*) echo "no such manifest: $3" >&2; exit 1 ;;
  *:denied*) echo "Get \"https://ghcr.io/v2/x\": denied" >&2; exit 1 ;;
  *:net*) echo "dial tcp: lookup ghcr.io: no such host" >&2; exit 1 ;;
esac
exit 99
STUB
chmod +x "$TMP/bin/docker"
run() { out=$(PATH="$TMP/bin:$PATH" bash "$1" "${@:2}" 2>&1); code=$?; }
expect() { # label want text script images...
  local label=$1 want=$2 text=$3; shift 3
  run "$@"
  if [ "$code" = "$want" ] && [[ "$out" == *"$text"* ]]; then ok "$label"; else fail "$label: code $code (want $want): $out"; fi
}
S=ghcr.io/raavioli/lelastslice-server
W=ghcr.io/raavioli/lelastslice-web
expect 'a tag that does not exist (manifest unknown) is free' 0 'free' "$SCRIPT" "$S:unknown1"
expect 'a tag that does not exist (no such manifest) is free' 0 'free' "$SCRIPT" "$S:nomanifest1"
expect 'a package that does not exist yet (denied) is free' 0 'free' "$SCRIPT" "$S:denied1"
expect 'a tag that already exists is refused' 1 "$S:taken1 is already published" "$SCRIPT" "$S:taken1"
expect 'every tag taken is refused, and each is named' 1 "$W:taken2 is already published" "$SCRIPT" "$S:taken1" "$W:taken2"
expect 'a network error is an error, not free' 2 'could not tell' "$SCRIPT" "$S:net1"
expect 'no image is a usage error' 2 'usage:' "$SCRIPT"

# A partial publish is resumable without moving a tag (LLS-74.1 review, L3):
# an image whose tag exists is skipped, the missing one is still free to push.
# GITHUB_OUTPUT gets one line per image, lelastslice_server=free|taken.
partial() { # <label> <script> <want code> <want outputs> images...
  local label=$1 script=$2 wantcode=$3 wantout=$4 got; shift 4
  : >"$TMP/gh-output"
  out=$(GITHUB_OUTPUT="$TMP/gh-output" PATH="$TMP/bin:$PATH" bash "$script" "$@" 2>&1); code=$?
  got=$(tr '\n' ' ' <"$TMP/gh-output")
  if [ "$code" = "$wantcode" ] && [ "$got" = "$wantout" ]; then ok "$label"; else fail "$label: code $code (want $wantcode), outputs '$got' (want '$lines'): $out"; fi
}
partial 'neither image published: both are free to push' "$SCRIPT" 0 'lelastslice_server=free lelastslice_web=free ' "$S:unknown1" "$W:unknown1"
partial 'only the server published: the web image alone is free to push' "$SCRIPT" 0 'lelastslice_server=taken lelastslice_web=free ' "$S:taken1" "$W:unknown1"
partial 'only the web published: the server image alone is free to push' "$SCRIPT" 0 'lelastslice_server=free lelastslice_web=taken ' "$S:unknown1" "$W:taken1"
partial 'both published: refused, nothing is free to push' "$SCRIPT" 1 'lelastslice_server=taken lelastslice_web=taken ' "$S:taken1" "$W:taken1"
expect 'a taken tag is named even when the other is free' 0 "$S:taken1 is already published; skipping it" "$SCRIPT" "$S:taken1" "$W:unknown1"

mutant() { # <name> <sed> <args...>: the broken copy must wrongly pass
  local m="$TMP/mutant.sh" name=$1 expr=$2; shift 2
  sed -E "$expr" "$SCRIPT" >"$m"
  if cmp -s "$SCRIPT" "$m"; then fail "control edit ($name) did not change the copy"; return; fi
  run "$m" "$@"
  if [ "$code" = 0 ]; then ok "control: breaking the $name rule lets its case through, so its test catches it"; else fail "control $name still refused (code $code): $out"; fi
}
mutant 'existing tag' 's/if \[ "\$rc" = 0 \]; then/if false; then/;s/if ! printf.*; then/if false; then/' "$S:taken1"
mutant 'unknown error' 's/exit 2/exit 0/' "$S:net1"

# Controls for the partial publish rules: a copy that breaks one must get the
# wrong answer on the case that guards it.
broken() { # <name> <sed> <want code> <want outputs> images...: the copy must NOT give the right answer
  local name=$1 expr=$2 want=$3 wantout=$4 got; shift 4
  local m="$TMP/mutant-partial.sh"
  sed -E "$expr" "$SCRIPT" >"$m"
  if cmp -s "$SCRIPT" "$m"; then fail "control edit ($name) did not change the copy"; return; fi
  : >"$TMP/gh-output"
  out=$(GITHUB_OUTPUT="$TMP/gh-output" PATH="$TMP/bin:$PATH" bash "$m" "$@" 2>&1); code=$?
  got=$(tr '\n' ' ' <"$TMP/gh-output")
  if [ "$code" != "$want" ] || [ "$got" != "$wantout" ]; then ok "control: breaking the $name rule gives the wrong answer, so its test catches it"; else fail "control $name still gave the right answer: $out"; fi
}
broken 'skip a taken tag and go on' 's/^    continue$/    exit 1/' 0 'lelastslice_server=taken lelastslice_web=free ' "$S:taken1" "$W:unknown1"
broken 'refuse when every tag is taken' 's/^if \[ "\$free" = 0 \]; then$/if false; then/' 1 'lelastslice_server=taken lelastslice_web=taken ' "$S:taken1" "$W:taken1"
broken 'mark the free image' 's/lines\+=\("\$name=free"\)/lines+=("$name=taken")/' 0 'lelastslice_server=free lelastslice_web=free ' "$S:unknown1" "$W:unknown1"

if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$SCRIPT" 2>&1); then ok 'shellcheck passes on tag-free.sh'; else fail "shellcheck fails on tag-free.sh: $sc_out"; fi
fi
if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
