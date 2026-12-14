#!/bin/bash
# Close out sweep for one Le Last Slice clone (LLS-111). Prints one table row
# per check and exits 1 when any row has leftovers, 0 when all are clean.
#
#   bash sweep.sh [--repo DIR] [--memory-dir DIR]
#
# DIR defaults to the git top level of the current directory. The memory folder
# defaults to Claude project memory for that repo root ($HOME/.claude/projects/
# <root with / and . as ->>/memory).
# Rows: lanes, branches, previews, listeners (processes listening on the campus
# and server ports of this clone's previews, from `deploy/preview.sh list`;
# needs lsof), databases, memory.
# Test: bash .claude/bin/sweep.test.sh
set -euo pipefail

REPO=$PWD
MEMORY_DIR=
while [ $# -gt 0 ]; do
  case $1 in
    --repo)
      [ $# -ge 2 ] || { echo "sweep: --repo needs a directory" >&2; exit 2; }
      REPO=$2
      shift 2
      ;;
    --memory-dir)
      [ $# -ge 2 ] || { echo "sweep: --memory-dir needs a directory" >&2; exit 2; }
      MEMORY_DIR=$2
      shift 2
      ;;
    *)
      echo "sweep: unknown option: $1" >&2
      exit 2
      ;;
  esac
done

GIT=${SWEEP_GIT:-git}

if ! "$GIT" -C "$REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "sweep: $REPO is not a git worktree" >&2
  exit 2
fi
ROOT=$("$GIT" -C "$REPO" rev-parse --show-toplevel)
repo_abs=$(CDPATH='' cd -- "$REPO" && pwd -P)
root_abs=$(CDPATH='' cd -- "$ROOT" && pwd -P)
if [ "$repo_abs" != "$root_abs" ] || { [ ! -e "$REPO/.git" ] && [ ! -d "$REPO/.git" ]; }; then  # // rule: repo-must-be-checkout-root
  echo "sweep: $REPO is not a git checkout root" >&2
  exit 2
fi
if [ -z "$MEMORY_DIR" ]; then
  enc=$(printf '%s' "$ROOT" | sed 's#[/.]#-#g')
  MEMORY_DIR="$HOME/.claude/projects/$enc/memory"
fi

DATABASE_URL=${DATABASE_URL:-postgres://lelastslice:lelastslice@127.0.0.1:55432/lelastslice}
PREVIEW_SH=${SWEEP_PREVIEW_SH:-$ROOT/deploy/preview.sh}

rows=() # name|state|detail
dirty=0
add_row() { # name state detail
  rows+=("$1|$2|$3")
  if [ "$2" != clean ]; then dirty=1; fi
}

git_() { "$GIT" -C "$ROOT" -c credential.helper= "$@"; }

# locate_server: set SERVER to the debug lelastslice-server binary.
locate_server() {
  if [ -n "${SWEEP_SERVER:-}" ]; then
    SERVER="$SWEEP_SERVER"
    if [ -x "$SERVER" ]; then return 0; fi
    return 1
  fi
  local dir target
  for dir in "$HOME/.cargo/bin" /opt/homebrew/opt/rustup/bin; do
    if ! command -v cargo >/dev/null 2>&1 && [ -x "$dir/cargo" ]; then PATH="$dir:$PATH"; fi
  done
  if ! command -v cargo >/dev/null 2>&1; then return 1; fi
  if ! target=$(cargo metadata --format-version 1 --no-deps --manifest-path "$ROOT/Cargo.toml" | node -e '
    let s = ""
    process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).target_directory))'); then
    return 1
  fi
  SERVER="$target/debug/lelastslice-server"
  [ -x "$SERVER" ]
}

# // rule: fetch-origin-main-before-merge-check
if git_ remote get-url origin >/dev/null 2>&1; then
  git_ fetch -q origin main 2>/dev/null || true
fi

merged_into_main() { # ref
  git_ merge-base --is-ancestor "$1" origin/main 2>/dev/null
}

# --- lanes
lane_left=
checked_out=
while IFS= read -r line; do
  [ -n "$line" ] || continue
  wt=${line%% *}
  br=
  # git marks a worktree " locked" or " prunable" after the branch.
  line=${line% prunable}
  line=${line% locked}
  if [[ "$line" == *'['*']' ]]; then
    br=${line##*\[}
    br=${br%\]}
  fi
  [ -n "$br" ] || continue
  checked_out="${checked_out:+$checked_out }$br"
  if [ "$br" = main ] || [ "$br" = '(detached' ]; then continue; fi
  # A lane with any uncommitted or untracked change is active, never leftover.
  if merged_into_main "$br" && [ -z "$("$GIT" -C "$wt" status --porcelain 2>/dev/null || echo unknown)" ]; then
    lane_left="${lane_left:+$lane_left, }$wt ($br)"
  fi
done < <(git_ worktree list 2>/dev/null || true)
if [ -n "$lane_left" ]; then
  add_row lanes leftover "$lane_left"
else
  add_row lanes clean "none"
fi

# --- branches
branch_left=
while IFS= read -r b; do
  case $b in '+ '*) continue ;; esac
  b=${b#"${b%%[![:space:]]*}"}
  [ "$b" = main ] && continue
  case " $checked_out " in *" $b "*) continue ;; esac
  branch_left="${branch_left:+$branch_left, }local:$b"
done < <(git_ branch --merged origin/main 2>/dev/null | grep -v '^\*' || true)
while IFS= read -r b; do
  b=${b#origin/}
  [ "$b" = main ] && continue
  case $b in
    HEAD*) continue ;;
  esac
  branch_left="${branch_left:+$branch_left, }origin/$b"
done < <(git_ branch -r --merged origin/main 2>/dev/null | sed 's/^[[:space:]]*//' | grep -v -- ' -> ' | grep '^origin/' || true)
if [ -n "$branch_left" ]; then
  add_row branches leftover "$branch_left"
else
  add_row branches clean "none"
fi

# --- previews
preview_left=
preview_lines=
# A set SWEEP_PREVIEW_LIST_LINES counts as given even when empty.
if [ -n "${SWEEP_PREVIEW_LIST_LINES+x}" ]; then
  preview_lines=$SWEEP_PREVIEW_LIST_LINES
  while IFS= read -r pl; do
    [ -n "$pl" ] || continue
    preview_left="${preview_left:+$preview_left; }$pl"
  done <<<"$SWEEP_PREVIEW_LIST_LINES"
elif [ -x "$PREVIEW_SH" ] || [ -f "$PREVIEW_SH" ]; then
  preview_lines=$(bash "$PREVIEW_SH" list 2>/dev/null || true)
  while IFS= read -r pl; do
    [ -n "$pl" ] || continue
    preview_left="${preview_left:+$preview_left; }$pl"
  done <<<"$preview_lines"
fi
if [ -n "$preview_left" ]; then
  add_row previews leftover "$preview_left"
else
  add_row previews clean "none"
fi

# --- listeners: processes listening on the lane ports (campus port and the
# server port after it) of this clone's previews, read from the preview list.
# SWEEP_LISTENERS_LINES, when set (even empty), replaces lsof: one
# "PORT PID COMMAND" line per listener.
listen_left=
listen_err=
while IFS= read -r pl; do
  [ -n "$pl" ] || continue
  case $pl in
    "port "*" folder $ROOT/"* | "port "*" folder $ROOT "*) ;;
    *) continue ;;
  esac
  lane=${pl#port }
  lane=${lane%% *}
  case $lane in '' | *[!0-9]*) continue ;; esac
  for lport in "$lane" "$((lane + 1))"; do
    if [ -n "${SWEEP_LISTENERS_LINES+x}" ]; then
      found=$(printf '%s\n' "$SWEEP_LISTENERS_LINES" | awk -v p="$lport" '$1 == p { print "port " $1 " pid " $2 " " $3 }')
    elif command -v lsof >/dev/null 2>&1; then
      found=$(lsof -nP -iTCP:"$lport" -sTCP:LISTEN 2>/dev/null | awk -v p="$lport" 'NR > 1 { print "port " p " pid " $2 " " $1 }' || true)
    else
      listen_err="lsof is not installed"
      found=
    fi
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      listen_left="${listen_left:+$listen_left; }$f"
    done <<<"$found"
  done
done <<<"$preview_lines"
if [ -n "$listen_left" ]; then
  add_row listeners leftover "$listen_left"
elif [ -n "$listen_err" ]; then
  add_row listeners not_clean "$listen_err"
else
  add_row listeners clean "none"
fi

# --- databases
db_left=
if ! locate_server; then
  add_row databases not_clean "server not built: cargo build -p lelastslice-server"
else
  # // rule: idle-test-and-preview-databases
  orphans_rc=0
  if [ -n "${SWEEP_SERVER:-}" ]; then
    orphans_out=$("$SERVER" db orphans 2>&1) || orphans_rc=$?
  else
    orphans_out=$(env -i \
      BIND_ADDR=127.0.0.1:9 \
      COOKIE_SECURE=false \
      COURSES_DIR="$ROOT/courses" \
      DATABASE_URL="$DATABASE_URL" \
      HOME="$HOME" \
      PATH=/usr/bin:/bin \
      SITE_ORIGIN=http://localhost \
      "$SERVER" db orphans 2>&1) || orphans_rc=$?
  fi
  if [ "$orphans_rc" != 0 ] && [[ "$orphans_out" == usage:* ]]; then
    add_row databases not_clean "server binary predates db orphans: cargo build -p lelastslice-server"
  elif [ "$orphans_rc" != 0 ]; then
    add_row databases not_clean "could not connect: $(printf '%s' "$orphans_out" | tr '\n' ' ')"
  else
    while IFS= read -r name; do
      [ -n "$name" ] || continue
      db_left="${db_left:+$db_left, }$name"
    done <<<"$orphans_out"
    if [ -n "$db_left" ]; then
      add_row databases leftover "$db_left"
    else
      add_row databases clean "none"
    fi
  fi
fi
# --- memory
mem_left=
if [ ! -d "$MEMORY_DIR" ]; then
  add_row memory not_clean "memory folder not found: $MEMORY_DIR"
else
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    base=$(basename "$f")
    [ "$base" = MEMORY.md ] && continue
    mem_left="${mem_left:+$mem_left, }$base"
  done < <(find "$MEMORY_DIR" -maxdepth 1 -type f -size +16k 2>/dev/null || true)
  if [ -f "$MEMORY_DIR/MEMORY.md" ]; then
  # // rule: memory-md-line-cap
    n=$(wc -l <"$MEMORY_DIR/MEMORY.md" | tr -d ' ')
    if [ "${n:-0}" -gt 150 ]; then
      mem_left="${mem_left:+$mem_left, }MEMORY.md (${n} lines)"
    fi
  fi
fi
if [ -d "$MEMORY_DIR" ]; then
  if [ -n "$mem_left" ]; then
    add_row memory leftover "$mem_left"
  else
    add_row memory clean "none"
  fi
fi

printf '%s\n' 'check    state    detail'
printf '%s\n' '------   -----    ------'
for row in "${rows[@]}"; do
  IFS='|' read -r name state detail <<<"$row"
  printf '%-8s %-8s %s\n' "$name" "$state" "$detail"
done

if [ "$dirty" = 1 ]; then exit 1; fi
exit 0
