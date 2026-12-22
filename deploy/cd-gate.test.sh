#!/usr/bin/env bash
# Tests for deploy/cd-gate.sh (LLS-74.1): the gate that decides whether the
# cd.yml workflow may publish images, run with stubbed git and gh so no
# GitHub and no repository is needed. Each refusal has a case, and each rule
# has a negative control: the script is broken on a copy, the case that
# guards the rule is run again, and it must now wrongly pass.
# Needs jq. Run: bash deploy/cd-gate.test.sh
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GATE="$ROOT/deploy/cd-gate.sh"
fails=0
ok() { echo "ok    $1"; }
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lls-cd-gate-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

SHA=0123456789abcdef0123456789abcdef01234567
OTHER=fedcba9876543210fedcba9876543210fedcba98

# The stubs. git answers from STUB_* variables and logs each call to
# $STUB_LOG; gh does the same and prints STUB_GH_JSON for a run list.
mkdir -p "$TMP/bin"
cat >"$TMP/bin/git" <<'STUB'
#!/usr/bin/env bash
echo "git $*" >>"$STUB_LOG"
case "$1 $2" in
  "fetch "*) exit 0 ;;
  "rev-parse --is-shallow-repository") echo "${STUB_SHALLOW:-false}"; exit 0 ;;
  "rev-parse --verify") [ "${STUB_COMMIT:-yes}" = yes ]; exit $? ;;
  "merge-base --is-ancestor") [ "${STUB_ANCESTOR:-yes}" = yes ]; exit $? ;;
esac
echo "git stub: unexpected call: $*" >&2
exit 99
STUB
cat >"$TMP/bin/gh" <<'STUB'
#!/usr/bin/env bash
echo "gh $*" >>"$STUB_LOG"
[ "${STUB_GH_FAIL:-no}" = no ] || { echo "gh: HTTP 500" >&2; exit 1; }
if [ "$1 $2" = "run list" ]; then printf '%s\n' "${STUB_GH_JSON:-[]}"; exit 0; fi
echo "gh stub: unexpected call: $*" >&2
exit 99
STUB
chmod +x "$TMP/bin/git" "$TMP/bin/gh"

green_run() { printf '[{"databaseId":1,"headSha":"%s","conclusion":"success","status":"completed"}]' "$1"; }

# run_gate <script> <args...>: run the gate with the stubs first on PATH, the
# environment holding only what each case sets before calling. The output is
# in $out, the exit code in $code, the stub call log in $log.
run_gate() {
  local script=$1; shift
  : >"$TMP/log"
  out=$(PATH="$TMP/bin:$PATH" STUB_LOG="$TMP/log" bash "$script" "$@" 2>&1); code=$?
  log=$(cat "$TMP/log")
}
# expect <label> <want code> <text the output must hold> <script> <args...>
expect() {
  local label=$1 want=$2 text=$3; shift 3
  run_gate "$@"
  if [ "$code" = "$want" ] && [[ "$out" == *"$text"* ]]; then ok "$label"; else fail "$label: code $code (want $want), output: $out"; fi
}
reset() { unset STUB_SHALLOW STUB_COMMIT STUB_ANCESTOR STUB_GH_JSON STUB_GH_FAIL; export STUB_GH_JSON; STUB_GH_JSON=$(green_run "$SHA"); }

reset
expect 'a main commit with a green ci.yml run on it passes' 0 "cd-gate: $SHA may be published" "$GATE" "$SHA"
case $log in
  *"gh run list"*"--workflow ci.yml"*"--commit $SHA"*) ok 'the run list asks for ci.yml runs on that commit' ;;
  *) fail "gh was not asked for ci.yml runs on the commit: $log" ;;
esac
case $log in *"merge-base --is-ancestor $SHA origin/main"*) ok 'the ancestor check is against origin/main' ;; *) fail "no ancestor check against origin/main: $log" ;; esac

# Input shape (a): refused before git or gh is called.
for bad in "" abc "${SHA:0:39}" "${SHA}0" "${SHA:0:39}g" "$(printf '%s' "$SHA" | tr a-f A-F)" "HEAD" "main" "$SHA; echo hi" '$(id)'; do
  reset
  expect "input '$bad' is refused as not a full 40 hex sha" 1 'not a full 40 hex commit sha' "$GATE" "$bad"
  [ -z "$log" ] && ok "  and nothing was called for '$bad'" || fail "  git or gh was called for '$bad': $log"
done
reset; expect 'no argument is a usage error' 2 'usage:' "$GATE"
reset; expect 'two arguments is a usage error' 2 'usage:' "$GATE" "$SHA" "$SHA"

# (b) on main.
reset; export STUB_ANCESTOR=no
expect 'a commit that is not an ancestor of origin/main is refused' 1 'is not on main' "$GATE" "$SHA"
reset; export STUB_COMMIT=no
expect 'a sha that is no commit in this repository is refused' 1 'is not a commit here' "$GATE" "$SHA"
reset; export STUB_SHALLOW=true
expect 'a shallow clone is refused, since the ancestor check would be unsound' 1 'shallow' "$GATE" "$SHA"

# (c) a green hosted CI run on exactly that sha.
reset; export STUB_GH_JSON='[]'
expect 'no ci.yml run on the commit is refused' 1 'no successful ci.yml run' "$GATE" "$SHA"
reset; export STUB_GH_JSON='[{"headSha":"'$SHA'","conclusion":"failure","status":"completed"}]'
expect 'a failed run is refused' 1 'no successful ci.yml run' "$GATE" "$SHA"
reset; export STUB_GH_JSON='[{"headSha":"'$SHA'","conclusion":"","status":"in_progress"}]'
expect 'a run still going is refused' 1 'no successful ci.yml run' "$GATE" "$SHA"
reset; export STUB_GH_JSON='[{"headSha":"'$SHA'","conclusion":"cancelled","status":"completed"}]'
expect 'a cancelled run is refused' 1 'no successful ci.yml run' "$GATE" "$SHA"
reset; STUB_GH_JSON=$(green_run "$OTHER"); export STUB_GH_JSON
expect 'a green run on another commit is refused' 1 'no successful ci.yml run' "$GATE" "$SHA"
reset; export STUB_GH_JSON='[{"headSha":"'$SHA'","conclusion":"failure","status":"completed"},{"headSha":"'$SHA'","conclusion":"success","status":"completed"}]'
expect 'a failed run beside a green run on the same commit passes' 0 'may be published' "$GATE" "$SHA"
reset; export STUB_GH_FAIL=yes
expect 'a gh failure is a refusal, not a pass' 1 'could not read' "$GATE" "$SHA"
reset; export STUB_GH_JSON='not json'
expect 'gh output that is not JSON is a refusal' 1 'could not read' "$GATE" "$SHA"

# Negative controls: break one rule on a copy, run the case that guards it.
# The copy must differ from the original, and the case must now pass the gate
# (exit 0), where the original refuses it.
mutant() { # <name> <sed expression> <setup function> <expected original text>
  local name=$1 expr=$2 setup=$3 text=$4
  local m="$TMP/mutant.sh"
  sed -E "$expr" "$GATE" >"$m"
  if cmp -s "$GATE" "$m"; then fail "control edit ($name) did not change the copy"; return; fi
  reset; "$setup"
  run_gate "$GATE" "$SHA"; local orig=$code
  run_gate "$m" "$SHA"
  if [ "$orig" = 1 ] && [ "$code" = 0 ]; then ok "control: breaking the $name rule lets its case through, so its test catches it"; else fail "control $name: original code $orig, broken copy code $code: $out"; fi
}
case_not_main() { export STUB_ANCESTOR=no; }
case_other_sha() { STUB_GH_JSON=$(green_run "$OTHER"); export STUB_GH_JSON; }
case_failed() { export STUB_GH_JSON='[{"headSha":"'$SHA'","conclusion":"failure","status":"completed"}]'; }
case_no_runs() { export STUB_GH_JSON='[]'; }
case_shallow() { export STUB_SHALLOW=true; }
mutant 'on main' 's/git merge-base --is-ancestor/true/' case_not_main 'is not on main'
mutant 'headSha equals the sha' 's/\.headSha == \$sha and //' case_other_sha 'no successful'
mutant 'conclusion is success' 's/ and \.conclusion == "success"//' case_failed 'no successful'
mutant 'at least one run' 's/-gt 0/-ge 0/' case_no_runs 'no successful'
mutant 'full history' 's/= true/= nope/' case_shallow 'shallow'

# The input rule: a copy that accepts any text must let a short sha through.
m="$TMP/mutant-input.sh"
sed -E 's/\[\[ "\$sha" =~ \^\[0-9a-f\]\{40\}\$ \]\]/true/' "$GATE" >"$m"
if cmp -s "$GATE" "$m"; then fail 'control edit (40 hex) did not change the copy'; else
  reset; run_gate "$m" abc
  if [ "$code" != 1 ] || [[ "$out" != *'not a full 40 hex'* ]]; then ok 'control: breaking the 40 hex rule lets a short sha past that refusal'; else fail "40 hex control still refused: $out"; fi
fi

# The script itself is clean under shellcheck, when it is installed.
if command -v shellcheck >/dev/null; then
  if sc_out=$(shellcheck "$GATE" 2>&1); then ok 'shellcheck passes on cd-gate.sh'; else fail "shellcheck fails on cd-gate.sh: $sc_out"; fi
fi

if [ "$fails" = 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
