#!/usr/bin/env bash
# Test for .claude/workflows/snapshot.sh: the lane snapshot of a worktree.
# Every block case sits beside a permit case. Run: bash .claude/workflows/test/snapshot.test.sh
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
snap="$here/../snapshot.sh"
fails=0
pass() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

tmp=$(mktemp -d "${TMPDIR:-/tmp}/snapshot-test.XXXXXX")
trap 'chmod -R u+rw "$tmp" 2>/dev/null; rm -rf "$tmp"' EXIT
repo="$tmp/repo"
mkdir -p "$repo"
git -C "$repo" init -q
git -C "$repo" config user.email t@example.com
git -C "$repo" config user.name t
echo one > "$repo/tracked.txt"
git -C "$repo" add tracked.txt
git -C "$repo" commit -q -m base
export SNAPSHOT_ROOT="$tmp/snaps"

# permit: a clean repo gives an empty patch, an empty tar and "snapshot ok"
bash "$snap" "$repo" clean > "$tmp/clean.out" 2>&1; st=$?
if [ "$st" = 0 ] && grep -q '^snapshot ok' "$tmp/clean.out" \
  && [ ! -s "$SNAPSHOT_ROOT/clean/diff.patch" ] && [ "$(tar -tf "$SNAPSHOT_ROOT/clean/untracked.tar" | wc -l | tr -d ' ')" = 0 ]
then pass "a clean repo gives an empty patch, an empty tar and snapshot ok"
else fail "a clean repo: exit $st: $(cat "$tmp/clean.out")"; fi

# block and permit: a tracked edit and untracked files, one with a space, one with a non ASCII name
echo two >> "$repo/tracked.txt"
echo a > "$repo/plain.txt"
echo b > "$repo/with space.txt"
echo c > "$repo/caf$(printf '\303\251').txt"
mkdir -p "$repo/dir"
echo d > "$repo/dir/nested.txt"
bash "$snap" "$repo" dirty > "$tmp/dirty.out" 2>&1; st=$?
mkdir -p "$tmp/x"
tar -xf "$SNAPSHOT_ROOT/dirty/untracked.tar" -C "$tmp/x"
[ "$st" = 0 ] && grep -q '^snapshot ok' "$tmp/dirty.out" && pass "a dirty repo snapshots and prints snapshot ok" || fail "dirty repo: exit $st: $(cat "$tmp/dirty.out")"
grep -q '^+two' "$SNAPSHOT_ROOT/dirty/diff.patch" && pass "the tracked edit is in the patch" || fail "tracked edit missing from diff.patch"
# Checked by extracting: a file system may store a name in another Unicode form than the one typed here.
for name in plain.txt 'with space.txt' "caf$(printf '\303\251').txt" dir/nested.txt; do
  if [ -f "$tmp/x/$name" ]; then pass "the tar holds $name"; else fail "the tar lacks $name"; fi # rule: snapshot holds every untracked file
done
[ "$(tar -tf "$SNAPSHOT_ROOT/dirty/untracked.tar" | wc -l | tr -d ' ')" = 4 ] && pass "the tar holds exactly the 4 untracked files" || fail "the tar entry count is not 4"

# block: a tar that silently drops every entry (exit 0) must be caught by the count check
realtar=$(command -v tar)
mkdir -p "$tmp/stub"
cat > "$tmp/stub/tar" <<STUB
#!/bin/sh
out=
for a in "\$@"; do
  if [ "\$prev" = -cf ]; then out=\$a; fi
  prev=\$a
done
if [ -n "\$out" ]; then exec "$realtar" -cf "\$out" -T /dev/null; fi
exec "$realtar" "\$@"
STUB
chmod +x "$tmp/stub/tar"
PATH="$tmp/stub:$PATH" bash "$snap" "$repo" lossy > "$tmp/lossy.out" 2>&1; st=$?
[ "$st" != 0 ] && grep -q 'snapshot FAILED' "$tmp/lossy.out" && pass "a tar that lost files makes the snapshot fail" || fail "a lossy tar passed: exit $st: $(cat "$tmp/lossy.out")"

# block: an unreadable untracked file must make the snapshot exit non zero
if [ "$(id -u)" = 0 ]; then
  echo "skip  an unreadable file (root reads anything)"
else
  echo secret > "$repo/locked.txt"
  chmod 000 "$repo/locked.txt"
  bash "$snap" "$repo" locked > "$tmp/locked.out" 2>&1; st=$?
  [ "$st" != 0 ] && pass "an unreadable untracked file makes it exit non zero" || fail "an unreadable file was snapshotted with exit 0"
  chmod 600 "$repo/locked.txt"
  bash "$snap" "$repo" unlocked > "$tmp/unlocked.out" 2>&1; st=$?
  [ "$st" = 0 ] && pass "the same file once readable snapshots" || fail "readable again: exit $st: $(cat "$tmp/unlocked.out")"
fi

# permit: an untracked nested git repo is one "sub/" entry in the list and many files in the tar
mkdir -p "$repo/sub"
git -C "$repo/sub" init -q
echo n1 > "$repo/sub/one.txt"
echo n2 > "$repo/sub/two.txt"
bash "$snap" "$repo" nested > "$tmp/nested.out" 2>&1; st=$?
[ "$st" = 0 ] && grep -q '^snapshot ok' "$tmp/nested.out" && pass "an untracked nested repo snapshots" || fail "a nested repo: exit $st: $(cat "$tmp/nested.out")"
mkdir -p "$tmp/n"; tar -xf "$SNAPSHOT_ROOT/nested/untracked.tar" -C "$tmp/n"
[ -f "$tmp/n/sub/one.txt" ] && [ -f "$tmp/n/sub/two.txt" ] && pass "the tar holds the files of the nested repo" || fail "the tar lacks the nested repo files"
# block: with a nested repo in the list, a tar that drops everything still fails
PATH="$tmp/stub:$PATH" bash "$snap" "$repo" nestedlossy > "$tmp/nl.out" 2>&1; st=$?
[ "$st" != 0 ] && grep -q 'snapshot FAILED' "$tmp/nl.out" && pass "a lossy tar fails the snapshot of a nested repo too" || fail "a lossy tar passed with a nested repo: exit $st"

# block: a name whose folder already exists is refused and the earlier snapshot is left as it was; permit: a new name
echo marker > "$SNAPSHOT_ROOT/dirty/keep.txt"
before=$(cksum < "$SNAPSHOT_ROOT/dirty/diff.patch")
bash "$snap" "$repo" dirty > "$tmp/again.out" 2>&1; st=$?
[ "$st" = 1 ] && grep -q 'already exists' "$tmp/again.out" && [ -f "$SNAPSHOT_ROOT/dirty/keep.txt" ] && [ "$(cksum < "$SNAPSHOT_ROOT/dirty/diff.patch")" = "$before" ] \
  && pass "an existing snapshot name is refused and the earlier snapshot is untouched" || fail "an existing name was not refused: exit $st: $(cat "$tmp/again.out")" # rule: no snapshot overwrites another
bash "$snap" "$repo" dirty2 > "$tmp/new.out" 2>&1; st=$?
[ "$st" = 0 ] && grep -q '^snapshot ok' "$tmp/new.out" && pass "a new name snapshots" || fail "a new name: exit $st: $(cat "$tmp/new.out")"

echo
[ "$fails" = 0 ] && echo "snapshot.test.sh: all passed" || echo "snapshot.test.sh: $fails failed"
[ "$fails" = 0 ]
