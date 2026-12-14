#!/bin/bash
# Test for .claude/bin/sweep.sh (LLS-111). Git and the server binary are faked on PATH.
# Run: bash .claude/bin/sweep.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
script="$here/sweep.sh"
ROOT=$(cd "$here/../.." && pwd)
REPO=$ROOT
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
[ -f "$script" ] || { echo "FAIL  sweep.sh is not there yet"; exit 1; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/sweep-test.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
make_fake_git() {
  local mode=$1
  local bin="$tmp/git-bin-$mode"
  mkdir -p "$bin"
  {
    printf '%s
' '#!/bin/bash'
    printf 'root=%q
' "$ROOT"
    printf 'mode=%q
' "$mode"
    cat <<'GITEOF'
args=()
cdir=
while [ $# -gt 0 ]; do
  case $1 in
    -C) cdir=$2; shift 2 ;;
    -c) shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done
joined=$(printf '%s ' "${args[@]}")
case "$joined" in
  *"rev-parse --is-inside-work-tree"*) exit 0 ;;
  *"rev-parse --show-toplevel"*) printf '%s
' "$root"; exit 0 ;;
  *"remote get-url origin"*) exit 0 ;;
  *fetch*) exit 0 ;;
  *"status --porcelain"*)
    case "$cdir" in *lane-active) printf '%s
' ' M file.txt' ;; esac
    exit 0 ;;
  *"worktree list"*)
    if [ "$mode" = active ]; then
      printf '%s
' "$root/lane-merged  abc1234 [merged-feature]" "$root/lane-active  abc1234 [active-feature]"
    elif [ "$mode" = dirty ]; then
      printf '%s
' "$root/lane-merged  abc1234 [merged-feature]"
    elif [ "$mode" = locked ]; then
      printf '%s
' "$root/lane-merged  abc1234 [merged-feature] locked"
    elif [ "$mode" = prunable ]; then
      printf '%s
' "$root/lane-merged  abc1234 [merged-feature] prunable"
    else
      printf '%s
' "$root $root [main]"
    fi
    exit 0 ;;
  *"merge-base --is-ancestor merged-feature"*) exit 0 ;;
  *"merge-base --is-ancestor active-feature"*) exit 0 ;;
  *"merge-base --is-ancestor"*) exit 1 ;;
  *"branch --merged origin/main"*)
    if [ "$mode" = dirty ]; then printf '%s
' '  leftover'; fi
    if [ "$mode" = active ]; then printf '%s
' '+ active-feature' '  stray-merged'; fi
    exit 0 ;;
  *"branch -r --merged origin/main"*)
    if [ "$mode" = dirty ]; then printf '%s
' '  origin/old-merged'; fi
    if [ "$mode" = head ]; then printf '%s
' '  origin/HEAD -> origin/main' '  origin/main'; fi
    exit 0 ;;
esac
exit 0
GITEOF
  } >"$bin/git"

  chmod +x "$bin/git"
  printf '%s' "$bin"
}
make_fake_server() {
  local bin="$tmp/server-bin"
  mkdir -p "$bin"
  cat >"$bin/lelastslice-server" <<'SRVEOF'
#!/bin/bash
if [ "$1" = db ] && [ "$2" = orphans ]; then
  if [ "${SWEEP_TEST_SERVER_MODE:-}" = old ]; then echo 'usage: lelastslice-server   serve the API'; exit 2; fi
  if [ "${SWEEP_TEST_SERVER_MODE:-}" = databases ]; then
    echo 'lls_preview_facedead00001'
    echo 'lls_test_sweep_fixture'
  fi
  exit 0
fi
exit 1
SRVEOF
  chmod +x "$bin/lelastslice-server"
  printf '%s' "$bin"
}
build_memory_fixture() {
  local md="$tmp/memory"
  mkdir -p "$md"
  printf 'x%.0s' $(seq 1 $((17 * 1024))) >"$md/big.md"
  echo small >"$md/small.md"
  mkdir -p "$md/archive"
  printf 'x%.0s' $(seq 1 $((17 * 1024))) >"$md/archive/old-big.md"
  seq 10 >"$md/MEMORY.md"
  printf '%s' "$md"
}
run_sweep() {
  local gmode=$1 smode=$2 prev=$3 mdir=$4 gbin sbin fake
  gbin=$(make_fake_git "$gmode")
  sbin=$(make_fake_server)
  fake="$sbin/lelastslice-server"
  local margs=()
  [ -z "$mdir" ] || margs=(--memory-dir "$mdir")
  env SWEEP_GIT="$gbin/git" SWEEP_TEST_SERVER_MODE="$smode" SWEEP_SERVER="$fake" \
    SWEEP_PREVIEW_LIST_LINES="${prev:-}" SWEEP_LISTENERS_LINES="${SWEEP_TEST_LISTENERS:-}" \
    SWEEP_PREVIEW_SH="$tmp/never-run-preview.sh" PATH="$gbin:$PATH" \
    HOME="${SWEEP_TEST_HOME:-$HOME}" \
    bash "$script" --repo "$REPO" "${margs[@]+"${margs[@]}"}"
}
printf '#!/bin/bash\ntouch "%s/preview-was-run"\n' "$tmp" >"$tmp/never-run-preview.sh"
mem_clean="$tmp/mem-clean"
mkdir -p "$mem_clean"
echo ok >"$mem_clean/MEMORY.md"
out=$(run_sweep clean empty '' "$mem_clean" 2>&1); code=$?
if [ "$code" = 0 ] && [[ "$out" == *lanes*clean* ]]; then ok 'a clean table exits 0'; else fail "clean: code $code: $out"; fi
mem=$(build_memory_fixture)
out=$(run_sweep dirty databases 'port 60100 folder /courses orphaned' "$mem" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *lanes*leftover*merged-feature* ]]; then ok 'lanes row reports merged worktree'; else fail "lanes: $out"; fi
if [[ "$out" == *branches*leftover*leftover* ]]; then ok 'branches row reports merged branches'; else fail "branches: $out"; fi
if [[ "$out" == *memory*leftover*big.md* ]]; then ok 'memory row reports large files'; else fail "memory: $out"; fi
if [[ "$out" == *databases*leftover*lls_preview_facedead00001* ]]; then ok 'databases row lists idle databases'; else fail "databases: $out"; fi
if [[ "$out" == *previews*leftover*orphaned* ]]; then ok 'previews row reports orphans'; else fail "previews: $out"; fi
long_mem="$tmp/memory-long"
mkdir -p "$long_mem"
seq 151 >"$long_mem/MEMORY.md"
out=$(run_sweep clean empty '' "$long_mem" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *MEMORY.md* ]]; then ok 'negative control memory-md-line-cap'; else fail "memory cap control: $out"; fi
out=$(run_sweep head empty '' "$mem_clean" 2>&1); code=$?
if [ "$code" = 0 ] && [[ "$out" == *branches*clean* ]]; then ok 'origin/HEAD -> origin/main is not a leftover branch'; else fail "origin/HEAD: code $code: $out"; fi
if [ ! -e "$tmp/preview-was-run" ]; then ok 'an empty given preview list never runs the real preview script'; else fail 'sweep ran the preview script although the list was given'; fi
out=$(SWEEP_TEST_LISTENERS=$'60100 4242 node\n60101 4243 server' run_sweep clean empty "port 60100 folder $ROOT/courses pids 1 started now" "$mem_clean" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *listeners*leftover*"port 60100 pid 4242 node"* ]] && [[ "$out" == *"port 60101 pid 4243 server"* ]]; then ok 'listeners row names listeners on a preview lane and its server port'; else fail "listeners: code $code: $out"; fi
out=$(SWEEP_TEST_LISTENERS=$'60100 4242 node' run_sweep clean empty "port 60100 folder /elsewhere/courses pids 1 started now" "$mem_clean" 2>&1); code=$?
if [[ "$out" == *listeners*clean* ]]; then ok 'listeners row ignores previews of another clone'; else fail "listeners other clone: $out"; fi
out=$(run_sweep clean empty '' "$mem_clean" 2>&1)
if [[ "$out" == *listeners*clean* ]]; then ok 'listeners row is clean with no previews'; else fail "listeners none: $out"; fi
out=$(run_sweep active empty '' "$mem_clean" 2>&1); code=$?
lanes_line=$(printf '%s\n' "$out" | grep '^lanes')
if [[ "$lanes_line" == *lane-merged* ]] && [[ "$lanes_line" != *lane-active* ]]; then ok 'a lane with uncommitted changes is never a leftover'; else fail "active lane: $lanes_line"; fi
br_line=$(printf '%s\n' "$out" | grep '^branches')
if [[ "$br_line" == *stray-merged* ]] && [[ "$br_line" != *active-feature* ]]; then ok 'branches row skips branches checked out in a worktree'; else fail "branches checked out: $br_line"; fi
out=$(run_sweep dirty databases '' "$mem" 2>&1)
if [[ "$out" == *memory*big.md* ]] && [[ "$out" != *old-big.md* ]]; then ok 'memory row skips the archive subfolder'; else fail "memory archive: $out"; fi
out=$(run_sweep clean old '' "$mem_clean" 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$out" == *"predates db orphans: cargo build -p lelastslice-server"* ]] && [[ "$out" != *"could not connect"* ]]; then ok 'databases row names an old server binary'; else fail "old binary: code $code: $out"; fi
# Claude names a project folder by replacing both "/" and "." with "-".
home="$tmp/home"
enc=$(printf '%s' "$ROOT" | sed 's#[/.]#-#g')
mkdir -p "$home/.claude/projects/$enc/memory"
printf 'x%.0s' $(seq 1 $((17 * 1024))) >"$home/.claude/projects/$enc/memory/big.md"
out=$(SWEEP_TEST_HOME="$home" run_sweep clean empty '' '' 2>&1)
if [[ "$out" == *memory*leftover*big.md* ]]; then ok 'default memory folder replaces "." and "/" with "-"'; else fail "default memory folder ($enc): $out"; fi
out=$(SWEEP_TEST_HOME="$tmp/no-home" run_sweep clean empty '' '' 2>&1); code=$?
if [ "$code" = 1 ] && [[ "$(printf '%s\n' "$out" | grep '^memory')" == "memory   not_clean memory folder not found:"* ]]; then ok 'a missing memory folder is reported, not clean'; else fail "missing memory: code $code: $out"; fi
out=$(run_sweep locked empty '' "$mem_clean" 2>&1)
if [[ "$out" == *lanes*leftover*lane-merged* ]]; then ok 'lanes row parses a worktree line ending in locked'; else fail "locked: $out"; fi
out=$(run_sweep prunable empty '' "$mem_clean" 2>&1)
if [[ "$out" == *lanes*leftover*lane-merged* ]]; then ok 'lanes row parses a worktree line ending in prunable'; else fail "prunable: $out"; fi
if [ "$fails" = 0 ]; then echo all passed; else echo "$fails failed"; exit 1; fi
