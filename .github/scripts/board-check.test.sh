#!/usr/bin/env bash
# Tests for board-check.mjs.
#   bash board-check.test.sh             run the cases
#   bash board-check.test.sh --controls  run the negative controls
# Three environment variables aim a run: BOARD_CHECK is the board-check.mjs
# to test, BOARD_ROOT is the repo whose backlog/ the real board case alone
# copies (the repo root by default; every other case reads the repo root), and
# ONLY keeps the cases whose name matches that extended regex (the rest are
# skipped without a line). An ONLY that matches no case exits 1 with "ONLY
# matched no case".
#
# Every case but one runs on a minimal board copy: backlog/config.yml, every
# markdownlint config under backlog/, the root lint config, plus its own
# fixture ticket (LLS-9001, an id no live ticket uses), and edits only that
# ticket. So no live ticket can move a verdict. Deleting live tickets turns
# red the one case that reads the live board, "the real board passes", and
# only when references to them break. Every edit is followed by a guard, so an
# edit that did not apply reports the case as not built instead of a
# misleading verdict. Each fixture case writes the fixture, pins its status,
# pins the fields it varies (type, labels, dependencies, parent), makes its
# one breaking edit where it has one (a lint error, a long line, a duplicate
# copy), then asserts the check fails, or passes, for one named reason: the lint, unknown
# status, dependency and parent cases pin an area label and assert "has no
# area label" is absent. The duplicate case is the exception: both the doctor
# and the task list fail on it, so its assert looks for LLS-9001 only inside
# the doctor's problem. The label cases run once for every
# open status in backlog/config.yml (any status but Done), and one case per
# area in the AREAS list of board-check.mjs shows an open feature with that
# label passes. The fixture cases that pass are of four kinds: an open epic
# needs no area label (once per open status), a Done ticket is exempt from the
# label rules, each area label is accepted, and a long line is allowed as on
# the real board. The content label also has its own pinned case, not read
# from AREAS, so removing it from the repo board-check.mjs fails (LLS-60).
#
# --controls is the negative control per edit: for each case it skips the
# edit number k in turn (every k), and asserts the guard right after that edit
# fails, so the case reports "not built"; it also checks the guards that
# follow no edit (absent, an unmatched pattern, a missing file) and that an
# unmatched ONLY exits 1. Each edit is covered by the guard that follows it;
# the fixture's id guard follows the write and its status guard follows the
# status edit.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
check=${BOARD_CHECK:-$here/board-check.mjs}
mode=${1:-run}
case "$mode" in
  run | --controls) ;;
  *) echo "usage: board-check.test.sh [--controls], not '$mode'" >&2; exit 2 ;;
esac
failures=0

# Controls state. SKIP_NTH is the edit to skip in this pass (0 skips none);
# edit_n counts the edits of the current case; skipped marks a case whose
# edit was skipped; pending_skip makes the next guard the one under test;
# caught records that guard failed, as it must.
SKIP_NTH=0
edit_n=0
skipped=
pending_skip=0
caught=0
skipped_cases=0
# Cases that ran past the ONLY filter.
matched=0

# The repo whose backlog the real board case copies.
board_root=${BOARD_ROOT:-$root}

# A scratch repo holding a minimal board: the config, every markdownlint
# config under backlog/ (as the real board check sees them) and an empty task
# list. All from the repo root, the same source open_statuses reads.
scratch() {
  local dir f
  dir=$(mktemp -d)
  mkdir -p "$dir/backlog/tasks"
  cp "$root/backlog/config.yml" "$dir/backlog/config.yml"
  while IFS= read -r f; do
    mkdir -p "$dir/$(dirname "$f")"
    cp "$root/$f" "$dir/$f"
  done < <(cd "$root" && find backlog -name '.markdownlint*' -type f)
  cp "$root/.markdownlint.jsonc" "$dir/.markdownlint.jsonc"
  git -C "$dir" init -q
  printf '%s\n' "$dir"
}

# A scratch repo holding a full copy of the live board, for the one case that
# reads it.
scratch_live() {
  local dir
  dir=$(mktemp -d)
  cp -R "$board_root/backlog" "$dir/backlog"
  cp "$root/.markdownlint.jsonc" "$dir/.markdownlint.jsonc"
  git -C "$dir" init -q
  printf '%s\n' "$dir"
}

# edit <command...>: run one fixture edit, stderr silenced. In a controls pass
# edit number SKIP_NTH of a case is skipped instead, and the guard that
# follows it is the one under test.
edit() {
  edit_n=$((edit_n + 1))
  if [ "$edit_n" -eq "$SKIP_NTH" ]; then
    skipped=1
    pending_skip=1
    return 0
  fi
  "$@" 2>/dev/null || true
}

# A guard that fails sets unbuilt unless an earlier guard already did; under
# test it also records that it caught the skipped edit.
unbuilt=
guard_result() {
  local failed=$1 message=$2
  if [ "$failed" -ne 0 ]; then
    [ -n "$unbuilt" ] || unbuilt=$message
    [ "$pending_skip" -ne 1 ] || caught=1
  fi
  pending_skip=0
}

# guard <extended regex> <file>: the edit applied, or the next expect reports
# the case as not built instead of a misleading verdict.
guard() {
  local failed=0
  grep -qE -- "$1" "$2" 2>/dev/null || failed=1
  guard_result "$failed" "'$1' is not in $(basename "$2")"
}

# guard_block <perl regex> <file>: like guard, but matches across lines, so a
# whole block can be pinned (for example a labels list with nothing after it).
# A missing or empty file fails it too: perl reads no record then and would
# otherwise exit 0.
guard_block() {
  local failed=0
  RE=$1 perl -0ne '$seen = 1; exit(/$ENV{RE}/m ? 0 : 1); END { $? = 1 unless $seen }' "$2" 2>/dev/null || failed=1
  guard_result "$failed" "block '$1' is not in $(basename "$2")"
}

# missing_file <file>: the path is gone, so a skipped delete is caught.
missing_file() {
  local failed=0
  [ ! -e "$1" ] || failed=1
  guard_result "$failed" "$(basename "$1") is still there"
}

# absent <id> <dir>: the id is on no ticket in the board copy, so the
# dependency or parent the case points at really is missing.
absent() {
  local failed=0
  ! grep -rqE -- "^id: $1\$" "$2/backlog" 2>/dev/null || failed=1
  guard_result "$failed" "$1 is on the board"
}

# write_fixture <file>: the fixture ticket, with every front matter field the
# board check reads except parent_task_id (pin_parent adds it), its status
# unset. A feature with a placeholder label (no
# area) and no dependencies; every case that needs a label pins it.
write_fixture() {
  cat >"$1" <<FIX
---
id: LLS-9001
title: A fixture ticket
status: UNSET
assignee: []
created_date: '2026-11-15 08:00'
labels:
  - unset
dependencies: []
priority: medium
type: feature
---

## Description

A fixture ticket for the board check tests.
FIX
}

# set_field <file> <key> <value>: rewrite one front matter line.
set_field() {
  KEY=$2 VAL=$3 perl -0pi -e 's/^\Q$ENV{KEY}\E: .*$/$ENV{KEY}: $ENV{VAL}/m' "$1"
}

# pin_field <file> <key> <value>: set the line, then guard it applied.
pin_field() {
  edit set_field "$1" "$2" "$3"
  guard "^$2: $3\$" "$1"
}

# fixture <dir> [status]: write the fixture into the board copy and set f to
# it, then pin its status (To Do unless told). The write is guarded by the id,
# the status edit by its own guard, so a skipped write or a skipped status
# edit each fails a guard.
fixture() {
  f="$1/backlog/tasks/lls-9001 - a-fixture-ticket.md"
  edit write_fixture "$f"
  guard '^id: LLS-9001$' "$f"
  pin_field "$f" status "${2:-To Do}"
}

# rewrite_list <file> <key> <replacement>: replace the front matter list
# under key, items included, with the replacement text.
rewrite_list() {
  KEY=$2 REPL=$3 perl -0pi -e 's/^\Q$ENV{KEY}\E:(?: \[\])?\n(?:[ \t]*- .*\n)*/$ENV{REPL}/m' "$1"
}
# pin_list <file> <key> [item...]: rewrite the front matter list under key to
# exactly these items (an empty list when none), then guard that the block is
# the whole list.
pin_list() {
  local f=$1 key=$2 repl item re
  shift 2
  if [ $# -eq 0 ]; then
    repl="$key: []"$'\n'
    re="^$key: \\[\\]\\n(?![ \t]*- )"
  else
    repl="$key:"$'\n'
    re="^$key:\\n"
    for item in "$@"; do
      repl+="  - $item"$'\n'
      re+="  - $item\\n"
    done
    re+='(?![ \t]*- )'
  fi
  edit rewrite_list "$f" "$key" "$repl"
  guard_block "$re" "$f"
}

# add_parent <file> <id>: add a parent_task_id line before priority.
add_parent() {
  P=$2 perl -0pi -e 's/^priority:/parent_task_id: $ENV{P}\npriority:/m' "$1"
}
pin_parent() {
  edit add_parent "$1" "$2"
  guard "^parent_task_id: $2\$" "$1"
}

# duplicate <dir> <file>: a second ticket file with the same id.
duplicate() {
  edit cp "$2" "$1/backlog/tasks/lls-9001 - a-copy.md"
  guard '^id: LLS-9001$' "$1/backlog/tasks/lls-9001 - a-copy.md"
}

# add_long_line <file>: a paragraph line of 89 characters, over MD013's 80.
long_line=$(printf 'word %.0s' $(seq 17))long
add_long_line() {
  printf '\n%s\n' "$long_line" >>"$1"
}

# add_lint_error <file>: a heading that skips levels.
add_lint_error() {
  printf '\n## a lint fixture\n\n#### a heading that skips levels\n' >>"$1"
}

# expect <name> <pass|fail> <text the output must hold> <dir> [second text]
#        [text the output must not hold]
# A second text must sit in the same problem as the first: after its line and
# before the next "board check:" line. An empty second text skips that check.
expect() {
  local name=$1 want=$2 text=$3 dir=$4 text2=${5:-} nottext=${6:-}
  local out status=0
  if [ -n "${ONLY:-}" ] && ! printf '%s' "$name" | grep -qE -- "$ONLY"; then
    unbuilt= skipped= caught=0 edit_n=0 pending_skip=0
    rm -rf "$dir"
    return 0
  fi
  matched=$((matched + 1))
  if [ "$mode" = --controls ]; then
    if [ -n "$skipped" ]; then
      skipped_cases=$((skipped_cases + 1))
      if [ -n "$unbuilt" ] && [ "$caught" -eq 1 ]; then
        echo "ok    control $SKIP_NTH: $name reports not built"
      else
        echo "FAIL  control $SKIP_NTH: $name did not report not built"
        failures=$((failures + 1))
      fi
    fi
    unbuilt= skipped= caught=0 edit_n=0 pending_skip=0
    rm -rf "$dir"
    return 0
  fi
  if [ -n "$unbuilt" ]; then
    echo "FAIL  $name: the case was not built, $unbuilt"
    unbuilt=
    edit_n=0
    rm -rf "$dir"
    failures=$((failures + 1))
    return 0
  fi
  edit_n=0
  out=$(node "$check" "$dir" 2>&1) || status=$?
  rm -rf "$dir"
  if [ "$want" = pass ] && [ "$status" -ne 0 ]; then
    echo "FAIL  $name: expected a pass, got exit $status"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  elif [ "$want" = fail ] && [ "$status" -eq 0 ]; then
    echo "FAIL  $name: expected a failure, got exit 0"
    failures=$((failures + 1))
  elif ! printf '%s' "$out" | grep -qF -- "$text"; then
    echo "FAIL  $name: output does not mention '$text'"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  elif [ -n "$nottext" ] && printf '%s' "$out" | grep -qF -- "$nottext"; then
    echo "FAIL  $name: the output also holds '$nottext', a second reason"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  elif [ -n "$text2" ] && ! printf '%s\n' "$out" |
    awk -v t="$text" 'index($0, t) { on = 1; next } /^board check: / { on = 0 } on' |
    grep -qF -- "$text2"; then
    echo "FAIL  $name: the output after '$text' does not mention '$text2'"
    echo "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    $name"
  fi
}

# The open statuses: every status in backlog/config.yml but Done.
open_statuses=()
while IFS= read -r s; do
  [ "$s" = Done ] || open_statuses+=("$s")
done < <(sed -n 's/^statuses: *//p' "$root/backlog/config.yml" |
  node -e 'JSON.parse(require("fs").readFileSync(0, "utf8")).forEach((s) => console.log(s))')
if [ "${#open_statuses[@]}" -eq 0 ]; then
  echo "FAIL  backlog/config.yml lists no open status"
  exit 1
fi

# The count a fixture pass reports: the fixture is the only ticket, so a
# fixture lost to an unparsable edit is told apart from a pass.
passed="board check passed: 1 tickets"

# The area labels, read from the repo board-check.mjs (not BOARD_CHECK) so a
# new area gets a case.
# A file with no AREAS list fails here. Do not exit: the cases below still
# run, so a stub that exits 0 is still judged by them. This line must not
# say "unknown shape:". guard-tests reads a FAIL line with that prefix as
# the unknown shape case, and a stub always hits this line.
areas=()
while IFS= read -r a; do
  [ -n "$a" ] && areas+=("$a")
done < <(sed -n 's/^const AREAS = *//p' "$here/board-check.mjs" |
  node -e 'JSON.parse(require("fs").readFileSync(0, "utf8").replace(/;\s*$/, "")).forEach((a) => console.log(a))' 2>/dev/null || true)
if [ "${#areas[@]}" -eq 0 ]; then
  echo "FAIL  board-check.mjs lists no area"
  failures=$((failures + 1))
fi

cases() {
  local dir status label area

  if [ "$mode" != --controls ]; then
    dir=$(scratch_live)
    expect "the real board passes" pass "board check passed" "$dir"
  fi

  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels server
  edit add_lint_error "$f"
  guard '^#### a heading that skips levels$' "$f"
  expect "a lint error fails" fail "board check: markdownlint failed" "$dir" "" "has no area label"

  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels server
  edit add_long_line "$f"
  guard_block "^$long_line\\n" "$f"
  expect "a long line is allowed as on the real board" pass "$passed" "$dir"

  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels server
  duplicate "$dir" "$f"
  expect "a duplicate id fails" fail "backlog doctor failed" "$dir" "LLS-9001"

  dir=$(scratch)
  fixture "$dir" Bogus
  pin_list "$f" labels server
  expect "an unknown status fails" fail "LLS-9001 has status 'Bogus'" "$dir" "" "has no area label"

  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels server
  pin_list "$f" dependencies LLS-99
  absent LLS-99 "$dir"
  expect "a dependency on a missing ticket fails" fail "LLS-9001 depends on LLS-99" "$dir" "" "has no area label"

  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels server
  pin_parent "$f" LLS-98
  absent LLS-98 "$dir"
  expect "a missing parent fails" fail "LLS-9001 has parent LLS-98" "$dir" "" "has no area label"

  # doc-1 board rules: an open non epic ticket needs an area label, and no
  # open ticket carries founder, decision or review.
  for status in "${open_statuses[@]}"; do
    dir=$(scratch)
    fixture "$dir" "$status"
    pin_list "$f" labels
    expect "a $status ticket with no area label fails" fail "LLS-9001 has no area label" "$dir"

    dir=$(scratch)
    fixture "$dir" "$status"
    pin_list "$f" labels process
    expect "a $status ticket with only a non area label fails" fail "LLS-9001 has no area label" "$dir"

    for label in founder decision review; do
      dir=$(scratch)
      fixture "$dir" "$status"
      pin_list "$f" labels server "$label"
      expect "a $status ticket labelled $label fails" fail "LLS-9001 carries the $label label, which marks work that is not a ticket (doc-1)" "$dir"
    done

    dir=$(scratch)
    fixture "$dir" "$status"
    pin_field "$f" type epic
    pin_list "$f" labels
    expect "a $status epic with no label passes" pass "$passed" "$dir"
  done

  if [ "${#areas[@]}" -gt 0 ]; then
  for area in "${areas[@]}"; do
    dir=$(scratch)
    fixture "$dir"
    pin_list "$f" labels "$area"
    expect "an open feature labelled $area passes" pass "$passed" "$dir"
  done
  fi

  # Pinned, not read from AREAS: the content label is a founder ruling
  # (2026-11-25, LLS-60), so dropping it from board-check.mjs must fail here.
  dir=$(scratch)
  fixture "$dir"
  pin_list "$f" labels content
  expect "an open content ticket labelled content alone passes" pass "$passed" "$dir"

  dir=$(scratch)
  fixture "$dir" Done
  pin_list "$f" labels founder
  expect "a Done ticket is exempt from the label rules" pass "$passed" "$dir"

  # Input the check cannot parse is a failure, never a pass and never a crash.
  dir=$(scratch)
  edit perl -pi -e 's/^statuses:.*$/statuses: [not json]/' "$dir/backlog/config.yml"
  guard '^statuses: \[not json\]$' "$dir/backlog/config.yml"
  expect "unknown shape: a statuses line that is not JSON fails" fail "statuses line cannot be parsed" "$dir"

  dir=$(scratch)
  edit rm -f "$dir/backlog/config.yml"
  missing_file "$dir/backlog/config.yml"
  expect "unknown shape: a missing backlog/config.yml fails" fail "cannot be read" "$dir"
}

# Controls outside the per edit pass: the guards that follow no edit, each
# fed a case it must reject (after checking that their own fixture built),
# and an ONLY that matches no case.
guard_controls() {
  local dir
  dir=$(scratch)
  fixture "$dir"
  if [ -n "$unbuilt" ]; then
    echo "FAIL  control: the fixture for the absent control was not built, $unbuilt"
    failures=$((failures + 1))
  fi
  unbuilt=
  absent LLS-9001 "$dir"
  if [ -n "$unbuilt" ]; then echo "ok    control: absent reports an id that is on the board"; else
    echo "FAIL  control: absent let an id on the board through"; failures=$((failures + 1)); fi
  unbuilt=
  guard '^no such line$' "$f"
  if [ -n "$unbuilt" ]; then echo "ok    control: guard reports a pattern that is not there"; else
    echo "FAIL  control: guard let a missing pattern through"; failures=$((failures + 1)); fi
  unbuilt=
  guard_block 'no such block' "$f"
  if [ -n "$unbuilt" ]; then echo "ok    control: guard_block reports a block that is not there"; else
    echo "FAIL  control: guard_block let a missing block through"; failures=$((failures + 1)); fi
  unbuilt=
  guard_block 'id' "$dir/backlog/tasks/no-such-file.md"
  if [ -n "$unbuilt" ]; then echo "ok    control: guard_block reports a missing file"; else
    echo "FAIL  control: guard_block let a missing file through"; failures=$((failures + 1)); fi
  unbuilt= pending_skip=0 caught=0 edit_n=0
  rm -rf "$dir"
  if out=$(ONLY='no case is named this' bash "$0" 2>&1) || ! printf '%s' "$out" | grep -qF 'ONLY matched no case'; then
    echo "FAIL  control: an ONLY that matches no case did not exit 1 with 'ONLY matched no case'"
    failures=$((failures + 1))
  else echo "ok    control: an ONLY that matches no case exits 1"; fi
  rc=0
  bash "$0" --control >/dev/null 2>&1 || rc=$?
  if [ "$rc" -ne 2 ]; then
    echo "FAIL  control: a mistyped mode (--control) did not exit 2"
    failures=$((failures + 1))
  else echo "ok    control: a mistyped mode exits 2 instead of running the plain suite"; fi
}

if [ "$mode" = --controls ]; then
  guard_controls
  k=1
  while :; do
    SKIP_NTH=$k
    skipped_cases=0
    cases
    [ "$skipped_cases" -gt 0 ] || break
    k=$((k + 1))
  done
  echo "controls: edits 1 to $((k - 1)) skipped in turn"
else
  cases
fi

if [ -n "${ONLY:-}" ] && [ "$matched" -eq 0 ]; then
  echo "ONLY matched no case: $ONLY"
  exit 1
fi
if [ "$failures" -ne 0 ]; then
  echo "$failures failed"
  exit 1
fi
echo "all passed"
