#!/bin/bash
# Test for lint-markdown.sh (LLS-91). markdownlint-cli2 v0.24.0 prints
# "Linting: N files" (pluralize in markdownlint-cli2.mjs). A clean file still
# says "Summary: 0 issues in 0 files", so the check is the Linting line, not
# every "0 files". An empty file list is not an error.
# Run: bash .github/scripts/lint-markdown.test.sh
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
script="$here/lint-markdown.sh"
fails=0
T=$(mktemp -d "${TMPDIR:-/tmp}/lint-markdown.XXXX")
trap 'rm -rf "$T"' EXIT
command -v markdownlint-cli2 >/dev/null || { echo "FAIL  markdownlint-cli2 is not installed"; exit 1; }

run() { # <step> [args...]: sets out and rc
  out=$(bash "$script" "$@" 2>&1)
  rc=$?
}
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; printf '%s\n' "$out" | sed 's/^/      /' | head -8; fails=$((fails + 1)); }

run pre-commit
if [ "$rc" -eq 0 ]; then ok 'an empty file list passes'; else bad "an empty file list exited $rc"; fi

printf '# Title\n\nShort.\n' > "$T/a.md"
run sample "$T/a.md"
if [ "$rc" -eq 0 ]; then ok 'a real file that lints clean passes'; else bad "a clean file exited $rc"; fi

out=$(cd "$T" && bash "$script" ci-markdown 'no-such-*.md' 2>&1)
rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qF 'ci-markdown' && printf '%s\n' "$out" | grep -qx 'Linting: 0 files'; then
  ok 'a non empty list that lints 0 files fails and names the step'
else
  bad "0 files: wanted exit 3 naming ci-markdown, got exit $rc"
fi

long='This line is deliberately far longer than eighty characters so that MD013 fires on it.'
printf '# Title\n\n%s\n' "$long" > "$T/bad.md"
run sample "$T/bad.md"
if [ "$rc" -eq 1 ] && printf '%s\n' "$out" | grep -q 'MD013'; then
  ok 'a lint error is still a failure and the linter text is kept'
else
  bad "lint error: wanted MD013 and exit 1, got exit $rc"
fi

# unknown shape: no step name is a wrapper refusal, so it exits 3.
# Exit 2 is reserved for the linter (an unparseable config).
out=$(bash "$script" 2>&1); rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qF 'missing step'; then
  ok 'unknown shape: a missing step name is refused'
else
  echo "FAIL  unknown shape: a missing step name is refused (wanted exit 3, got exit $rc)"
  printf '%s\n' "$out" | sed 's/^/      /' | head -8
  fails=$((fails + 1))
fi

# A non empty list that produces no Linting line at all fails. noProgress
# and --format both suppress that line (markdownlint-cli2.mjs showProgress).
# A stand in plays the linter.
mkdir -p "$T/bin"
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Summary: 0 issues in 1 file"
exit 0
EOF
chmod +x "$T/bin/markdownlint-cli2"
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qF 'produced no Linting line'; then
  ok 'a non empty list with no Linting line fails'
else
  bad "no Linting line: wanted exit 3 naming that, got exit $rc"
fi
# An MD line beside a missing Linting line is still the wrapper's refusal.
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "a.md:1:81 error MD013/line-length Line length [Expected: 80; Actual: 90]"
exit 1
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qF 'produced no Linting line' && printf '%s\n' "$out" | grep -qF 'MD013'; then
  ok 'an MD line and no Linting line exits 3'
else
  bad "MD line and no Linting line: wanted exit 3, got exit $rc"
fi
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Linting: 1 file"
echo "a.md:1:81 error MD013/line-length Line length [Expected: 80; Actual: 90]"
exit 1
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 1 ] && printf '%s\n' "$out" | grep -qF 'MD013' && ! printf '%s\n' "$out" | grep -qF 'produced no Linting line'; then
  ok 'control: an MD line with a Linting line keeps the linter exit 1'
else
  bad "control: MD line with a Linting line wanted exit 1, got exit $rc"
fi
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Linting: 1 file"
echo "Summary: 0 issues in 1 file"
exit 0
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 0 ]; then ok 'a stand in that prints a Linting line passes'
else bad "stand in with a Linting line exited $rc"; fi
# A status other than 0 or 1 is the linter's own, even with no Linting line.
# markdownlint-cli2 v0.24.0 exits 2 on an unparseable config
# (markdownlint-cli2-bin.mjs sets exitCode 2) before it prints Linting.
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Error: Unable to parse '.markdownlint.jsonc'"
exit 2
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 2 ] && printf '%s\n' "$out" | grep -qF 'Unable to parse' && ! printf '%s\n' "$out" | grep -qF 'produced no Linting line'; then
  ok 'an exit other than 0 or 1 passes through with its output'
else
  bad "other status: wanted exit 2 and the linter text, got exit $rc"
fi
# The same pass through holds when that other status printed
# "Linting: 0 files". The 0 files refusal applies only on exit 0 or 1.
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Linting: 0 files"
exit 2
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 2 ] && printf '%s\n' "$out" | grep -qx 'Linting: 0 files' && ! printf '%s\n' "$out" | grep -qF 'linted 0 files'; then
  ok 'an exit 2 that prints Linting: 0 files keeps exit 2 and its text'
else
  bad "exit 2 with Linting: 0 files: wanted exit 2 and that line, got exit $rc"
fi
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Linting: 0 files"
exit 0
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qx 'Linting: 0 files' && printf '%s\n' "$out" | grep -qF 'linted 0 files'; then
  ok 'control: exit 0 that prints Linting: 0 files is still the wrapper refusal'
else
  bad "control: exit 0 with Linting: 0 files wanted exit 3, got exit $rc"
fi
cat > "$T/bin/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Summary: 0 issues in 1 file"
exit 0
EOF
out=$(PATH="$T/bin:$PATH" bash "$script" sample "$T/a.md" 2>&1); rc=$?
if [ "$rc" -eq 3 ] && printf '%s\n' "$out" | grep -qF 'produced no Linting line'; then
  ok 'control: exit 0 with no Linting line is still the wrapper refusal'
else
  bad "control: exit 0 with no Linting line wanted exit 3, got exit $rc"
fi
if grep -qF 'ignores can make' "$script"; then
  echo "FAIL  the header still claims a config with ignores can report 0 files"
  fails=$((fails + 1))
else
  ok 'the header does not claim ignores make one file report 0 files'
fi

# Code must run the wrapper. A comment that names lint-markdown.sh while the
# command is markdownlint-cli2 does not count, and neither does naming the
# wrapper path beside a direct markdownlint-cli2 call.
runs_wrapper() { # <file>
  local code
  code=$(grep -vE '^[[:space:]]*#' "$1" || true)
  printf '%s\n' "$code" | grep -qE 'bash "\$lint_md"|bash \.github/scripts/lint-markdown\.sh' || return 1
  if printf '%s\n' "$code" | grep -qE '(^|[;&|`])[[:space:]]*markdownlint-cli2([[:space:]]|$)|\$\([[:space:]]*markdownlint-cli2([[:space:]]|$)'; then
    return 1
  fi
  return 0
}
for f in \
  .github/workflows/ci.yml \
  .claude/skills/ci-local/ci-local.sh \
  .githooks/pre-commit
do
  if runs_wrapper "$root/$f"; then ok "$f calls lint-markdown.sh"
  else echo "FAIL  $f does not call lint-markdown.sh"; fails=$((fails + 1)); fi
done
printf '%s\n' '# calls lint-markdown.sh' 'out=$(cd "$box" && markdownlint-cli2 ":$4" 2>&1)' > "$T/pointed"
if runs_wrapper "$T/pointed"; then
  echo "FAIL  pointing pre-commit back at markdownlint-cli2 was accepted"
  fails=$((fails + 1))
else ok 'pointing pre-commit back at markdownlint-cli2 is refused'; fi
printf '%s\n' 'lint_md=.github/scripts/lint-markdown.sh' 'out=$(cd "$box" && markdownlint-cli2 ":$4" 2>&1)' > "$T/pointed"
if runs_wrapper "$T/pointed"; then
  echo "FAIL  a direct markdownlint-cli2 call beside the wrapper path was accepted"
  fails=$((fails + 1))
else ok 'a direct markdownlint-cli2 call beside the wrapper path is refused'; fi

command -v yq >/dev/null || { echo "FAIL  yq is not installed"; exit 1; }
ci_test_step=$(yq '.jobs[].steps[] | select(.run == "bash .github/scripts/lint-markdown.test.sh") | .run' "$root/.github/workflows/ci.yml")
runner_test_step=$(bash "$root/.claude/skills/ci-local/ci-local.sh" --list | grep -xF 'bash .github/scripts/lint-markdown.test.sh' || true)
if [ "$ci_test_step" = "bash .github/scripts/lint-markdown.test.sh" ]; then ok 'ci.yml runs lint-markdown.test.sh'
else echo "FAIL  ci.yml does not run lint-markdown.test.sh"; fails=$((fails + 1)); fi
if [ "$runner_test_step" = "bash .github/scripts/lint-markdown.test.sh" ]; then ok 'ci-local runs lint-markdown.test.sh'
else echo "FAIL  ci-local does not run lint-markdown.test.sh"; fails=$((fails + 1)); fi

# The CI step and the ci-local step are the same command. An empty git list
# fails in both, and so does a git ls-files that fails after printing a path.
from_ci=$(yq '.jobs[].steps[] | select(has("run")) | .run | select(test("git ls-files"))' "$root/.github/workflows/ci.yml")
from_runner=$(bash "$root/.claude/skills/ci-local/ci-local.sh" --list | grep -F 'git ls-files' || true)
if [ -n "$from_ci" ] && [ "$from_ci" = "$from_runner" ]; then ok 'ci.yml and ci-local use the same markdown lint step'
else
  echo "FAIL  ci.yml and ci-local markdown lint steps differ"
  printf '      CI: %s\n      runner: %s\n' "$from_ci" "$from_runner"
  fails=$((fails + 1))
fi
step_rc() { # <dir> <step>: the step as written, with no pipefail wrapped around it
  (cd "$1" && bash -c "$2" >/dev/null 2>&1)
}
E="$T/empty-repo"
git init -q "$E"
mkdir -p "$E/.github/scripts"
cp "$script" "$E/.github/scripts/lint-markdown.sh"
for side in ci local; do
  step=$from_ci; [ "$side" = local ] && step=$from_runner
  step_rc "$E" "$step"; rc=$?
  if [ "$rc" -ne 0 ]; then ok "an empty list fails ($side)"
  else echo "FAIL  an empty list passed ($side)"; fails=$((fails + 1)); fi
done
G="$T/good-repo"
git init -q "$G"
mkdir -p "$G/.github/scripts"
cp "$script" "$G/.github/scripts/lint-markdown.sh"
printf '# T\n\nShort.\n' > "$G/ok.md"
git -C "$G" add ok.md
step_rc "$G" "$from_ci"; rc=$?
if [ "$rc" -eq 0 ]; then ok 'a list with one clean file passes'
else echo "FAIL  a list with one clean file exited $rc"; fails=$((fails + 1)); fi
B="$T/bad-ls"
git init -q "$B"
mkdir -p "$B/.github/scripts" "$B/bin"
cp "$script" "$B/.github/scripts/lint-markdown.sh"
printf '# T\n\nShort.\n' > "$B/ok.md"
realgit=$(command -v git)
cat > "$B/bin/git" << EOF
#!/bin/sh
if [ "\$1" = ls-files ]; then printf '%s\\0' ok.md; exit 1; fi
exec $realgit "\$@"
EOF
chmod +x "$B/bin/git"
for side in ci local; do
  step=$from_ci; [ "$side" = local ] && step=$from_runner
  out=$(cd "$B" && PATH="$B/bin:$PATH" bash -c "$step" 2>&1); rc=$?
  if [ "$rc" -ne 0 ]; then ok "a failing ls-files fails ($side)"
  else bad "a failing ls-files passed ($side)"; fi
done

[ "$fails" -eq 0 ] && echo all passed || echo "$fails failed"
exit "$fails"
