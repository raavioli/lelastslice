#!/bin/bash
# A check is evidence only when it can fail (LLS-156). This runs a check and a
# control, a known bad case of the same check, and refuses the check's result
# when the control gave the same answer. Both commands run from the current
# directory, as argument lists: nothing is joined into a string or evaluated.
#
#   check-with-control.sh -- CHECK ARGS... --control -- CONTROL ARGS...
#
# The first argument is "--", the check runs up to the first argument that is
# exactly "--control", and the control follows its own "--". A check argument
# that is literally "--control" cannot be passed; wrap it in sh -c.
# stdout and stderr of each command are captured together as its output.
# The script prints each one's output and exit code, then:
#   exit 0  the outputs or the exit codes differ: the check's result stands
#   exit 1  both match: "dead control: the control gave the same answer as the
#           check". The pass proved nothing.
#   exit 2  a usage error, or the check or the control cannot run at all
#           (command not found, or not executable). Never a pass.
# The check's own exit code is printed, not returned: exit 0 means the check
# can tell good from bad, and the caller reads the printed code and output.
# Test: bash .claude/bin/check-with-control.test.sh
set -uo pipefail

usage() {
  echo "usage: check-with-control.sh -- CHECK ARGS... --control -- CONTROL ARGS..." >&2
  exit 2
}

[ "${1:-}" = "--" ] || usage
shift
check=()
while [ $# -gt 0 ] && [ "$1" != "--control" ]; do
  check+=("$1")
  shift
done
[ "${1:-}" = "--control" ] || usage
shift
[ "${1:-}" = "--" ] || usage
shift
control=("$@")
[ "${#check[@]}" -gt 0 ] || usage
[ "${#control[@]}" -gt 0 ] || usage

# A command that cannot run gives 127 or 126 from a shell, which would look
# like an answer. Refuse it up front.
for cmd in "${check[0]}" "${control[0]}"; do
  if ! command -v -- "$cmd" >/dev/null 2>&1; then
    echo "check-with-control: cannot run '$cmd': command not found" >&2
    exit 2  # rule:cannot-run
  fi
done

out_check=$("${check[@]}" 2>&1)
rc_check=$?
out_control=$("${control[@]}" 2>&1)
rc_control=$?

echo "== check: ${check[*]}"
echo "$out_check"
echo "exit code: $rc_check"
echo "== control: ${control[*]}"
echo "$out_control"
echo "exit code: $rc_control"

if [ "$out_check" != "$out_control" ] || [ "$rc_check" != "$rc_control" ]; then
  echo "control is live: the check's result stands"
  exit 0
fi
echo "dead control: the control gave the same answer as the check"
exit 1  # rule:dead
