#!/usr/bin/env bash
# Usage: snapshot.sh <worktree> <name>   e.g. snapshot.sh .../lls-45-campus-a4 LLS-45-r3
# Saves git diff (tracked) and a tar of untracked files under
# $SNAPSHOT_ROOT/<name> (default: /Users/luceferin/dev/lelastslice/scratch/snapshots),
# then asserts both exist and that the tar holds every entry (a nested untracked
# repo is one "dir/" entry in the list and holds every file below it in the tar).
# The untracked list is NUL separated (git ls-files -z, tar --null -T): without
# -z git quotes a non ASCII name and tar then cannot find the file.
# Refuses (exit 1) a name whose folder already exists, so no later run replaces an earlier snapshot.
# Tested by .claude/workflows/test/snapshot.test.sh.
set -euo pipefail
wt="$1"; name="$2"
d="${SNAPSHOT_ROOT:-/Users/luceferin/dev/lelastslice/scratch/snapshots}/$name"
# rule: no snapshot overwrites another. A name that already has a folder is refused (a relaunched lane must pass a fresh name).
if [ -e "$d" ]; then echo "snapshot FAILED: $d already exists, pick another name" >&2; exit 1; fi
mkdir -p "$d"
git -C "$wt" diff > "$d/diff.patch"
git -C "$wt" ls-files -z --others --exclude-standard > "$d/untracked.list"
if [ -s "$d/untracked.list" ]; then
  tar -C "$wt" --null -cf "$d/untracked.tar" -T "$d/untracked.list"
else
  tar -cf "$d/untracked.tar" -T /dev/null
fi
test -f "$d/diff.patch" && test -f "$d/untracked.tar" || { echo "snapshot FAILED: $d" >&2; exit 1; }
want=$(tr -cd '\0' < "$d/untracked.list" | wc -c | tr -d ' ')
# A plain count would not do: git lists an untracked nested repo as one "sub/" entry while tar stores
# every file below it. So count the plain file entries against the tar entries outside the listed
# folders, and require each listed folder to hold at least one tar entry. (Names are not compared:
# macOS may store a non ASCII name in another Unicode form than git printed it.)
tr '\0' '\n' < "$d/untracked.list" > "$d/want.names"
tar -tf "$d/untracked.tar" > "$d/have.names"
problem=$(awk 'NR == FNR { if ($0 ~ /\/$/) dir[$0] = 0; else files++; next }
  { inside = 0; for (p in dir) if (index($0, p) == 1) { dir[p]++; inside = 1 } if (!inside) have++ }
  END { for (p in dir) if (dir[p] == 0) print "folder " p " is empty in the tar"
        if (files + 0 != have + 0) print "the list holds " files + 0 " files, the tar " have + 0 }' "$d/want.names" "$d/have.names")
rm -f "$d/want.names" "$d/have.names"
[ -z "$problem" ] || { echo "snapshot FAILED: $problem: $d" >&2; exit 1; } # rule: snapshot holds every untracked file
echo "snapshot ok: $d ($(wc -l < "$d/diff.patch" | tr -d ' ') diff lines, $want untracked files)"
