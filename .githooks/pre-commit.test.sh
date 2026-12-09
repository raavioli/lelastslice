#!/bin/bash
# Test for .githooks/pre-commit (LLS-5.1). Builds throwaway repos armed with the real hooks and
# tries to commit Markdown that adds lint errors, by the plain form and by every bypass the old
# Claude hook let through. Asserts on the outcome: whether HEAD moved, not only the exit status.
# Run: bash .githooks/pre-commit.test.sh
HOOKS="$(cd "$(dirname "$0")" && pwd)"
command -v markdownlint-cli2 >/dev/null || { echo "FAIL  markdownlint-cli2 not installed, the hook cannot be tested"; exit 1; }
T=$(mktemp -d "${TMPDIR:-/tmp}/precommit-test.XXXX"); trap 'rm -rf "$T"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
long='This line is deliberately far longer than eighty characters so that MD013 fires on it.'
mid='This line is about sixty characters long, under eighty.'
fails=0

new_repo() {  # <dir>: an armed repo; HEAD exists only when the caller commits
  git init -q -b work "$1" && bash "$HOOKS/arm.sh" "$1" >/dev/null
}
base_repo() {  # <dir>: an armed repo with a config, doc.md (1 error) and docs/d.md (clean) at HEAD
  new_repo "$1"
  printf '{ "MD013": { "line_length": 80 } }\n' > "$1/.markdownlint.jsonc"
  mkdir -p "$1/docs"
  printf '# Doc\n\n%s\n\nShort line.\n' "$long" > "$1/doc.md"
  printf '# D\n\nShort.\n' > "$1/docs/d.md"
  git -C "$1" add .markdownlint.jsonc doc.md docs/d.md && git -C "$1" -c core.hooksPath=/dev/null commit -qm base
}
R="$T/repo"; base_repo "$R"
# back to the pinned base commit, so an allowed case does not change the next one's HEAD
pin() { BASE=$(git -C "$R" rev-parse HEAD); }
reset() { git -C "$R" reset -q --hard "$BASE"; git -C "$R" clean -qfd; }
pin

# expect <refused|allowed> <label> <repo> <command run in the repo>
# refused means HEAD did not move; allowed means HEAD moved.
expect() {
  local want=$1 label=$2 repo=$3 cmd=$4 before after got
  before=$(git -C "$repo" rev-parse -q --verify HEAD || echo none)
  (cd "$repo" && bash -c "$cmd") >/dev/null 2>&1
  after=$(git -C "$repo" rev-parse -q --verify HEAD || echo none)
  if [ "$before" = "$after" ]; then got=refused; else got=allowed; fi
  if [ "$got" = "$want" ]; then echo "ok    $want  $label"; else echo "FAIL  wanted $want, got $got:  $label"; fails=$((fails + 1)); fi
}
# one case on the shared repo: <refused|allowed> <label> <setup, run in the repo> <command>
case_() { (cd "$R" && bash -c "$3"); expect "$1" "$2" "$R" "$4"; reset; }
bad_edit() { printf '# Doc\n\n%s\n\n%s\n' "$long" "$long" > "$R/doc.md"; printf '# D\n\n%s\n' "$long" > "$R/docs/d.md"; }

expect allowed 'nothing Markdown staged' "$R" 'git commit --allow-empty -qm x'

case_ allowed 'staged edit keeps the error count (1 -> 1)' "printf '# Doc\n\n%s\n\nShort line, edited.\n' '$long' > doc.md; git add doc.md" 'git commit -qm x'
case_ refused 'staged edit adds a long line (1 -> 2)' "printf '# Doc\n\n%s\n\n%s\n' '$long' '$long' > doc.md; git add doc.md" 'git commit -qm x'
case_ allowed 'staged edit removes the error (1 -> 0)' "printf '# Doc\n\nShort line.\n' > doc.md; git add doc.md" 'git commit -qm x'
case_ allowed 'new clean file' "printf '# New\n\nClean.\n' > new.md; git add new.md" 'git commit -qm x'
case_ refused 'new file with an error' "printf '# New\n\n%s\n' '$long' > new.md; git add new.md" 'git commit -qm x'
case_ refused 'add then commit in one command' "printf '# Doc\n\n%s\n\n%s\n' '$long' '$long' > doc.md" 'git add doc.md && git commit -qm x'

# the eight bypasses of the old Claude hook
badsetup="printf '# Doc\n\n%s\n\n%s\n' '$long' '$long' > doc.md; printf '# D\n\n%s\n' '$long' > docs/d.md"
case_ refused 'bypass: git commit -a' "$badsetup" 'git commit -a -qm x'
case_ refused 'bypass: git commit <path>' "$badsetup" 'git commit -qm x doc.md'
case_ refused 'bypass: git -c k=v commit' "$badsetup; git add doc.md" 'git -c core.x=1 commit -qm x'
case_ refused 'bypass: FOO=1 git commit' "$badsetup; git add doc.md" 'FOO=1 git commit -qm x'
case_ refused 'bypass: env git commit' "$badsetup; git add doc.md" 'env git commit -qm x'
case_ refused 'bypass: git add docs && git commit' "$badsetup" 'git add docs && git commit -qm x'
case_ refused 'bypass: git add -u && git commit' "$badsetup" 'git add -u && git commit -qm x'
case_ refused 'bypass: git add "*.md" && git commit' "$badsetup" 'git add "*.md" && git commit -qm x'

# clean changes still go through by those routes
case_ allowed 'git commit -a with a clean change' "printf '# D\n\nShorter.\n' > docs/d.md" 'git commit -a -qm x'
case_ allowed 'git commit <path> with a clean change' "printf '# D\n\nShorter.\n' > docs/d.md" 'git commit -qm x docs/d.md'
# git commit <path> carries only that path: a bad file left unstaged elsewhere does not block it
case_ allowed 'git commit <path> ignores a bad file outside the path' "printf '# D\n\nShorter.\n' > docs/d.md; printf '# New\n\n%s\n' '$long' > new.md; git add new.md" 'git commit -qm x docs/d.md'

# folder configs, as the index carries them
mkdir -p "$R/wide/deep" "$R/narrow"
printf '{ "MD013": false }\n' > "$R/wide/.markdownlint.jsonc"
git -C "$R" add wide/.markdownlint.jsonc && git -C "$R" -c core.hooksPath=/dev/null commit -qm 'wide folder config'; pin
case_ allowed 'a folder config that turns a rule off covers files below it' "mkdir -p wide/deep; printf '# New\n\n%s\n' '$long' > wide/deep/new.md; git add wide/deep/new.md" 'git commit -qm x'
case_ refused 'a folder config does not reach a sibling folder' "mkdir -p narrow; printf '# New\n\n%s\n' '$long' > narrow/new.md; git add narrow/new.md" 'git commit -qm x'
case_ allowed 'a folder config staged in the same commit applies' "mkdir -p narrow; printf '{ \"MD013\": false }\n' > narrow/.markdownlint.jsonc; printf '# New\n\n%s\n' '$long' > narrow/new.md; git add narrow" 'git commit -qm x'
case_ refused 'an unstaged folder config is not part of the commit' "mkdir -p narrow; printf '{ \"MD013\": false }\n' > narrow/.markdownlint.jsonc; printf '# New\n\n%s\n' '$long' > narrow/new.md; git add narrow/new.md" 'git commit -qm x'

# tightening a rule compares both sides under the new rule
printf '# Doc\n\n%s\n\n%s\n' "$long" "$mid" > "$R/doc.md"; git -C "$R" add doc.md && git -C "$R" -c core.hooksPath=/dev/null commit -qm 'a sixty character line'; pin
case_ allowed 'tightening a rule while editing a doc compares both sides under the new rule' "printf '{ \"MD013\": { \"line_length\": 40 } }\n' > .markdownlint.jsonc; printf '# Doc\n\n%s\n\n%s\n\nShort.\n' '$long' '$mid' > doc.md; git add .markdownlint.jsonc doc.md" 'git commit -qm x'

# fail closed: markdownlint-cli2 absent. A PATH holding git, bash and the basic tools only.
NB="$T/nobin"; mkdir -p "$NB"
for tool in git bash sh env cat grep sed awk sort head tail tr wc cut dirname mktemp rm mkdir mv cp ls; do
  p=$(command -v "$tool") && ln -sf "$p" "$NB/$tool"
done
if PATH="$NB" command -v markdownlint-cli2 >/dev/null; then echo "FAIL  the stripped PATH still finds markdownlint-cli2"; fails=$((fails + 1)); fi
case_ refused 'markdownlint-cli2 absent from PATH is refused (fail closed)' "printf '# D\n\nShorter.\n' > docs/d.md; git add docs/d.md" "PATH='$NB' git commit -qm x"

# first commit in an empty repo (no HEAD)
E="$T/empty-bad"; new_repo "$E"; printf '# New\n\n%s\n' "$long" > "$E/a.md"; git -C "$E" add a.md
expect refused 'first commit with a bad file' "$E" 'git commit -qm x'
E="$T/empty-clean"; new_repo "$E"; printf '# New\n\nClean.\n' > "$E/a.md"; git -C "$E" add a.md
expect allowed 'first commit with a clean file' "$E" 'git commit -qm x'

# ---- review pass 1 fixes ----
# 1. blob reads are exact: a file named 0:d.md is not stage 0 of d.md, and a folder with glob
# characters in its name does not fall back to a pathspec
case_ refused 'a file named 0:d.md with an error is refused' "printf '# New\n\n%s\n' '$long' > '0:d.md'; git add -- '0:d.md'" 'git commit -qm x'
case_ allowed 'a clean file under a folder named with a space and brackets' "mkdir -p 'a b[1]'; printf '# New\n\nClean.\n' > 'a b[1]/new.md'; git add -- 'a b[1]/new.md'" 'git commit -qm x'
case_ refused 'a bad file under a folder named with a space and brackets' "mkdir -p 'a b[1]'; printf '# New\n\n%s\n' '$long' > 'a b[1]/new.md'; git add -- 'a b[1]/new.md'" 'git commit -qm x'

# 2. a symlink replaced by a regular file (type change)
(cd "$R" && ln -s docs/d.md link.md && git add link.md && git -c core.hooksPath=/dev/null commit -qm 'a symlink named link.md')
pin
case_ refused 'a symlink replaced by a file with errors (type change)' "rm link.md; printf '# New\n\n%s\n' '$long' > link.md; git add link.md" 'git commit -qm x'
case_ allowed 'a symlink replaced by a clean file (type change)' "rm link.md; printf '# New\n\nClean.\n' > link.md; git add link.md" 'git commit -qm x'

# 6. renames compare against the old path in HEAD
bigdoc() { printf '# Big\n\n%s\n\n' "$long"; for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do printf 'Paragraph number %s is short and clean.\n\n' "$i"; done; }
(cd "$R" && bigdoc > big.md && git add big.md && git -c core.hooksPath=/dev/null commit -qm 'a big doc with one error')
pin
case_ allowed 'a pure rename of a file with an error (1 -> 1)' "git mv big.md moved.md" 'git commit -qm x'
case_ refused 'a rename that adds an error (1 -> 2)' "git mv big.md moved.md; printf '\n%s\n' '$long' >> moved.md; git add moved.md" 'git commit -qm x'
case_ allowed 'a rename into another folder keeps the error count' "mkdir -p docs/sub; git mv big.md docs/sub/big.md" 'git commit -qm x'

# 7. a file name that starts with a dash
case_ allowed 'a clean -x.md' "printf '# New\n\nClean.\n' > ./-x.md; git add -- -x.md" 'git commit -qm x'
case_ refused 'a bad -x.md' "printf '# New\n\n%s\n' '$long' > ./-x.md; git add -- -x.md" 'git commit -qm x'

# 5. the file is linted at its real path, so ignores in a cli2 config apply as in CI
case_ allowed 'a root config ignoring CHANGELOG.md lets a bad CHANGELOG.md through' "printf '{ \"ignores\": [\"CHANGELOG.md\"] }\n' > .markdownlint-cli2.jsonc; printf '# C\n\n%s\n' '$long' > CHANGELOG.md; git add .markdownlint-cli2.jsonc CHANGELOG.md" 'git commit -qm x'
case_ refused 'a root config ignoring CHANGELOG.md does not let other.md through' "printf '{ \"ignores\": [\"CHANGELOG.md\"] }\n' > .markdownlint-cli2.jsonc; printf '# C\n\n%s\n' '$long' > other.md; git add .markdownlint-cli2.jsonc other.md" 'git commit -qm x'
case_ refused 'a folder config ignoring **/check.md does not let n/new.md through' "mkdir -p n; printf '{ \"ignores\": [\"**/check.md\"] }\n' > n/.markdownlint-cli2.jsonc; printf '# C\n\n%s\n' '$long' > n/new.md; git add n" 'git commit -qm x'
case_ allowed 'a folder config ignoring **/check.md lets a bad n/check.md through' "mkdir -p n; printf '{ \"ignores\": [\"**/check.md\"] }\n' > n/.markdownlint-cli2.jsonc; printf '# C\n\n%s\n' '$long' > n/check.md; git add n" 'git commit -qm x'

# 3. a clean merge runs pre-merge-commit, not pre-commit
M="$T/merge"; new_repo "$M"
printf '{ "MD013": { "line_length": 80 } }\n' > "$M/.markdownlint.jsonc"; mkdir -p "$M/docs"
printf '# D\n\nP1.\n\nP2.\n\nP3.\n\nP4.\n\nP5.\n' > "$M/docs/d.md"
git -C "$M" add .markdownlint.jsonc docs/d.md && git -C "$M" commit -qm base
git -C "$M" switch -q -c two && printf '# D\n\nP1.\n\n## Notes\n\nB.\n\nP2.\n\nP3.\n\nP4.\n\nP5.\n' > "$M/docs/d.md" && git -C "$M" add docs/d.md && git -C "$M" commit -qm two
git -C "$M" switch -q work && git -C "$M" switch -q -c one && printf '# D\n\nP1.\n\nP2.\n\nP3.\n\nP4.\n\nP5.\n\n## Notes\n\nA.\n' > "$M/docs/d.md" && git -C "$M" add docs/d.md && git -C "$M" commit -qm one
if [ "$(git -C "$M" rev-list --count one)" = 2 ] && [ "$(git -C "$M" rev-list --count two)" = 2 ]; then echo "ok    each branch passes the hook on its own"
else echo "FAIL  a branch commit was refused"; fails=$((fails + 1)); fi
expect refused 'a clean merge whose result adds a lint error (pre-merge-commit)' "$M" 'git merge --no-edit two'
git -C "$M" merge --abort >/dev/null 2>&1

# a clean merge whose result adds no lint error must be let through, so a
# pre-merge-commit that refuses every merge does not pass this test
N="$T/merge-clean"; new_repo "$N"
printf '{ "MD013": { "line_length": 80 } }\n' > "$N/.markdownlint.jsonc"
printf '# A\n\nShort.\n' > "$N/a.md"; printf '# B\n\nShort.\n' > "$N/b.md"
git -C "$N" add .markdownlint.jsonc a.md b.md && git -C "$N" commit -qm base
git -C "$N" switch -q -c side && printf '# A\n\nShort, edited.\n' > "$N/a.md" && git -C "$N" add a.md && git -C "$N" commit -qm side
git -C "$N" switch -q work && printf '# B\n\nShort, edited.\n' > "$N/b.md" && git -C "$N" add b.md && git -C "$N" commit -qm work
expect allowed 'a clean merge whose result adds no lint error (pre-merge-commit)' "$N" 'git merge --no-edit side'

# unknown shape: a staged config that markdownlint-cli2 cannot parse is refused, by commit and by
# merge (pre-merge-commit hands the merge result to the same gate)
(cd "$R" && printf '{ not json' > .markdownlint.jsonc && printf '# D\n\nShorter.\n' > docs/d.md && git add .markdownlint.jsonc docs/d.md)
expect refused 'unknown shape: a staged config that does not parse (pre-commit)' "$R" 'git commit -qm x'
reset
U="$T/merge-unknown"; new_repo "$U"
printf '{ "MD013": { "line_length": 80 } }\n' > "$U/.markdownlint.jsonc"; printf '# A\n\nShort.\n' > "$U/a.md"; printf '# B\n\nShort.\n' > "$U/b.md"
git -C "$U" add .markdownlint.jsonc a.md b.md && git -C "$U" commit -qm base
git -C "$U" switch -q -c side && printf '{ not json' > "$U/.markdownlint.jsonc" && printf '# A\n\nShort, edited.\n' > "$U/a.md" && git -C "$U" add .markdownlint.jsonc a.md && git -C "$U" -c core.hooksPath=/dev/null commit -qm side
git -C "$U" switch -q work && printf '# B\n\nShort, edited.\n' > "$U/b.md" && git -C "$U" add b.md && git -C "$U" commit -qm work
expect refused 'unknown shape: a merge result whose config does not parse (pre-merge-commit)' "$U" 'git merge --no-edit side'
git -C "$U" merge --abort >/dev/null 2>&1

# arming twice must not mistake our own pre-commit for a foreign hook
A="$T/armed-twice"; new_repo "$A"; bash "$HOOKS/arm.sh" "$A" >/dev/null 2>&1
common=$(git -C "$A" rev-parse --path-format=absolute --git-common-dir)
if [ ! -e "$common/hooks/pre-commit.pre-lls" ] && cmp -s "$HOOKS/pre-commit" "$common/hooks/pre-commit"; then echo "ok    arm.sh run twice keeps pre-commit in place"
else echo "FAIL  arm.sh run twice moved our own pre-commit aside"; fails=$((fails + 1)); fi

# The header and doc-1 name every way a commit lands without this hook, as measured below:
# cherry-pick and revert commit with no pre-commit run, like rebase and am.
case_ allowed 'git cherry-pick commits a lint error with no pre-commit run' \
  "git switch -q -c side && printf '# Doc\n\n$long\n\n$long\n' > doc.md && git add doc.md && git -c core.hooksPath=/dev/null commit -qm side && git switch -q work" 'git cherry-pick side'
case_ allowed 'git revert commits a lint error with no pre-commit run' \
  "printf '# Doc\n\nShort.\n' > doc.md && git add doc.md && git -c core.hooksPath=/dev/null commit -qm fix" 'git revert --no-edit HEAD'
DOC1=$(ls "$HOOKS"/../backlog/docs/doc-1\ -\ *.md)
for cmd in 'git rebase' 'git am' 'git cherry-pick' 'git revert'; do
  if grep -qF "$cmd" "$HOOKS/pre-commit" && tr '\n' ' ' < "$DOC1" | sed 's/  */ /g; s/`//g' | grep -qF "$cmd"; then echo "ok    the header and doc-1 name $cmd as not gated"
  else echo "FAIL  the pre-commit header or doc-1 does not name $cmd as not gated"; fails=$((fails + 1)); fi
done

# git commit --no-verify skips pre-commit (measured here), and the header and doc-1 say so and that it is forbidden
case_ allowed 'git commit --no-verify commits a lint error with no hook run' "printf '# Doc\n\n$long\n\n$long\n' > doc.md; git add doc.md" 'git commit --no-verify -qm x'
if grep -qF -- '--no-verify' "$HOOKS/pre-commit" && grep -qF -- '--no-verify' "$DOC1"; then echo "ok    the header and doc-1 name --no-verify"
else echo "FAIL  the pre-commit header or doc-1 does not name --no-verify"; fails=$((fails + 1)); fi

# A linter that reports Linting: 0 files must not count as clean (LLS-91).
SBIN="$T/zerobin"
mkdir -p "$SBIN"
cat > "$SBIN/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "markdownlint-cli2 v0.24.0 (markdownlint v0.42.0)"
echo "Linting: 0 files"
echo "Summary: 0 issues in 0 files"
exit 0
EOF
chmod +x "$SBIN/markdownlint-cli2"
Z="$T/zero-files"
new_repo "$Z"
printf '# D\n\nShort.\n' > "$Z/docs.md"
git -C "$Z" add docs.md
before=$(git -C "$Z" rev-parse -q --verify HEAD || echo none)
out=$(cd "$Z" && PATH="$SBIN:$PATH" git commit -qm x 2>&1) || true
after=$(git -C "$Z" rev-parse -q --verify HEAD || echo none)
if [ "$before" = "$after" ] \
  && printf '%s\n' "$out" | grep -qF 'linted 0 files from a non empty list' \
  && ! printf '%s\n' "$out" | grep -qF 'a bad .markdownlint config or a crash'; then
  echo "ok    refused  a non empty list that lints 0 files, with the wrapper reason"
else
  echo "FAIL  wanted the wrapper reason, not a bad config or a crash"
  printf '%s\n' "$out" | sed 's/^/      /' | head -12
  fails=$((fails + 1))
fi

# The hook lints with the armed copy beside this hook, in the git common
# dir hooks folder, which arm.sh copies there from .github/scripts.
if grep -qF 'armed copy beside this hook' "$HOOKS/pre-commit" \
  && grep -qF 'git common dir hooks folder' "$HOOKS/pre-commit" \
  && ! grep -qF '(.github/scripts/lint-markdown.sh' "$HOOKS/pre-commit"; then
  echo "ok    the header says the armed copy beside this hook, in the git common dir hooks folder, is what runs"
else
  echo "FAIL  the header does not say the armed copy beside this hook in the git common dir hooks folder is what runs"
  fails=$((fails + 1))
fi
A2="$T/armed-wrapper"
new_repo "$A2"
mkdir -p "$A2/.github/scripts"
printf '#!/bin/bash\necho "lint-markdown: repo copy" >&2\nexit 1\n' > "$A2/.github/scripts/lint-markdown.sh"
chmod +x "$A2/.github/scripts/lint-markdown.sh"
printf '# New\n\nClean.\n' > "$A2/a.md"
git -C "$A2" add a.md
expect allowed 'a clean commit uses the armed wrapper, not a refusing repo copy' "$A2" 'git commit -qm x'
common=$(git -C "$A2" rev-parse --path-format=absolute --git-common-dir)
printf '#!/bin/bash\necho "lint-markdown: armed copy refuses" >&2\nexit 1\n' > "$common/hooks/lint-markdown.sh"
chmod +x "$common/hooks/lint-markdown.sh"
printf '# New\n\nAlso clean.\n' > "$A2/b.md"
git -C "$A2" add b.md
before=$(git -C "$A2" rev-parse -q --verify HEAD || echo none)
out=$(cd "$A2" && git commit -qm y 2>&1) || true
after=$(git -C "$A2" rev-parse -q --verify HEAD || echo none)
if [ "$before" = "$after" ] && printf '%s\n' "$out" | grep -qF 'armed copy refuses'; then
  echo "ok    a commit runs the armed wrapper"
else
  echo "FAIL  the armed wrapper was not the one that ran"
  printf '%s\n' "$out" | sed 's/^/      /' | head -8
  fails=$((fails + 1))
fi
MISS="$T/no-armed"
new_repo "$MISS"
common=$(git -C "$MISS" rev-parse --path-format=absolute --git-common-dir)
rm -f "$common/hooks/lint-markdown.sh"
printf '# New\n\nClean.\n' > "$MISS/c.md"
git -C "$MISS" add c.md
before=$(git -C "$MISS" rev-parse -q --verify HEAD || echo none)
out=$(cd "$MISS" && git commit -qm x 2>&1) || true
after=$(git -C "$MISS" rev-parse -q --verify HEAD || echo none)
if [ "$before" = "$after" ] && printf '%s\n' "$out" | grep -qF 'armed markdown lint wrapper'; then
  echo "ok    a missing armed wrapper is refused"
else
  echo "FAIL  a missing armed wrapper was not refused"
  printf '%s\n' "$out" | sed 's/^/      /' | head -8
  fails=$((fails + 1))
fi

# An MD line and no Linting line is the wrapper's refusal, not a counted
# lint result. The file keeps one long line, so a counted result would be
# 1 -> 1 and the commit would be allowed.
SBIN2="$T/nolintline"
mkdir -p "$SBIN2"
cat > "$SBIN2/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "doc.md:3:81 error MD013/line-length Line length [Expected: 80; Actual: 90]"
exit 1
EOF
chmod +x "$SBIN2/markdownlint-cli2"
reset
before=$(git -C "$R" rev-parse HEAD)
out=$(cd "$R" && PATH="$SBIN2:$PATH" bash -c "printf '# Doc\n\n%s\n\nShort line, edited.\n' '$long' > doc.md && git add doc.md && git commit -qm x" 2>&1) || true
after=$(git -C "$R" rev-parse HEAD)
if [ "$before" = "$after" ] \
  && printf '%s\n' "$out" | grep -qF 'produced no Linting line' \
  && ! printf '%s\n' "$out" | grep -qF 'a bad .markdownlint config or a crash' \
  && ! printf '%s\n' "$out" | grep -qF 'adds Markdown lint errors'; then
  echo "ok    refused  an MD line and no Linting line is the wrapper refusal"
else
  echo "FAIL  an MD line and no Linting line was not the wrapper refusal"
  printf '%s\n' "$out" | sed 's/^/      /' | head -12
  echo "      HEAD ${before} -> ${after}"
  fails=$((fails + 1))
fi
reset
cat > "$SBIN2/markdownlint-cli2" << 'EOF'
#!/bin/sh
echo "Linting: 1 file"
echo "doc.md:3:81 error MD013/line-length Line length [Expected: 80; Actual: 90]"
exit 1
EOF
expect allowed 'control: an MD line with a Linting line keeps the error count' "$R" \
  "printf '# Doc\n\n%s\n\nShort line, edited.\n' '$long' > doc.md && git add doc.md && PATH=\"$SBIN2:\$PATH\" git commit -qm x"
reset

# An unparseable .markdownlint.jsonc makes markdownlint-cli2 v0.24.0 exit 2
# with "Unable to parse" and no Linting line (measured). That parse error
# must reach the committer, not be replaced by the wrapper refusal.
before=$(git -C "$R" rev-parse HEAD)
out=$(cd "$R" && bash -c "printf '{ not json\n' > .markdownlint.jsonc && printf '# D\n\nShorter.\n' > docs/d.md && git add .markdownlint.jsonc docs/d.md && git commit -qm x" 2>&1) || true
after=$(git -C "$R" rev-parse HEAD)
if [ "$before" = "$after" ] \
  && printf '%s\n' "$out" | grep -qF 'Unable to parse' \
  && printf '%s\n' "$out" | grep -qF '.markdownlint.jsonc' \
  && printf '%s\n' "$out" | grep -qF 'exited 2' \
  && ! printf '%s\n' "$out" | grep -qF 'produced no Linting line'; then
  echo "ok    refused  an unparseable .markdownlint.jsonc shows the parse error"
else
  echo "FAIL  an unparseable .markdownlint.jsonc hid the parse error"
  printf '%s\n' "$out" | sed 's/^/      /' | head -16
  echo "      HEAD ${before} -> ${after}"
  fails=$((fails + 1))
fi
reset
before=$(git -C "$R" rev-parse HEAD)
out=$(cd "$R" && bash -c "printf '# D\n\nShorter.\n' > docs/d.md && git add docs/d.md && git commit -qm x" 2>&1) || true
after=$(git -C "$R" rev-parse HEAD)
if [ "$before" != "$after" ] \
  && ! printf '%s\n' "$out" | grep -qF 'Unable to parse' \
  && ! printf '%s\n' "$out" | grep -qF 'exited 2'; then
  echo "ok    control: a parseable config lets a clean edit commit"
else
  echo "FAIL  control: a parseable config did not let a clean edit commit"
  printf '%s\n' "$out" | sed 's/^/      /' | head -12
  echo "      HEAD ${before} -> ${after}"
  fails=$((fails + 1))
fi
reset

[ "$fails" -eq 0 ] && echo "all passed" || echo "$fails failed"
exit "$fails"
