#!/usr/bin/env bash
# Tests for campus-guard.mjs (LLS-63).
# Each case builds a scratch git repo. Nothing here reads the real history.
# Run: bash .github/scripts/campus-guard.test.sh
#
# A content branch may change courses/campus.json only by adding its own new
# course slug to an existing school. Own means a courses/<slug>/course.json
# added since the merge base, absent at the tip of the base ref, and listed
# once in the whole file. The base campus is the file at that merge base.
# A branch name that does not start with content/ is skipped. content-foo,
# Content/x and refs/heads/content/x are not content branches. A full ref
# is not rewritten. The ci step passes GITHUB_HEAD_REF when it is set
# (pull_request and pull_request_target only, the source branch) and
# otherwise GITHUB_REF_NAME. GITHUB_REF_NAME is the short branch or tag
# name that triggered the run. On a pull_request run only, it is
# <pr_number>/merge. A shallow clone with no merge base, one where
# git rev-parse --is-shallow-repository prints true, adds
# "(shallow clone; fetch full history)" and still exits 2. A branch that
# does not start with content/ is skipped even outside a repository. A
# content/ branch outside a repository is an error.
# The last cases run the ci.yml command itself.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
script="$here/campus-guard.mjs"
failures=0

base_campus() {
  cat <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
}

# The line a skipped branch prints. Not the ok line of a checked pass.
skipped() {
  printf 'campus guard: skipped, branch %s is not a content/ branch' "$1"
}

# Campus that inserts math-101 into Mathematics, plus the course file.
# The file stays untracked until a later commit.
write_own_math() {
  cat >"$1/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "math-101", "linear-algebra"]
    }
  ]
}
JSON
  mkdir -p "$1/courses/math-101"
  printf '%s\n' '{}' >"$1/courses/math-101/course.json"
}

# What main gained after the branch was cut: its own course, not the branch's.
write_main_physics() {
  cat >"$1/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "physics-101", "linear-algebra"]
    }
  ]
}
JSON
  mkdir -p "$1/courses/physics-101"
  printf '%s\n' '{}' >"$1/courses/physics-101/course.json"
}

write_new_school() {
  cat >"$1/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    },
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": ["physics"]
    }
  ]
}
JSON
}

# start <branch>: a repo on that branch, one commit ahead of nothing, with
# the base campus on main and the branch pointed at that same commit.
start() {
  local dir
  dir=$(mktemp -d)
  git -C "$dir" init -q -b main
  git -C "$dir" config user.email t@t
  git -C "$dir" config user.name t
  git -C "$dir" config commit.gpgsign false
  git -C "$dir" config core.hooksPath /dev/null
  mkdir -p "$dir/courses"
  base_campus >"$dir/courses/campus.json"
  git -C "$dir" add courses/campus.json
  git -C "$dir" -c core.hooksPath=/dev/null commit -q -m base
  git -C "$dir" switch -q -c "$1"
  printf '%s\n' "$dir"
}

commit_change() {
  git -C "$1" add -A
  git -C "$1" -c core.hooksPath=/dev/null commit -q -m change
}

# A --depth 1 clone whose merge base with main is not in the clone.
# file:// so --depth is honoured: a local path uses --local and copies the
# whole object store.
shallow_clone() {
  local origin shallow
  origin=$(start content/shallow)
  git -C "$origin" checkout -q main
  printf '%s\n' more >"$origin/README.md"
  commit_change "$origin"
  git -C "$origin" checkout -q content/shallow
  printf '%s\n' side >"$origin/NOTE.md"
  commit_change "$origin"
  shallow=$(mktemp -d /tmp/campus-shallow.XXXXXX)
  git clone -q --depth 1 --branch content/shallow "file://${origin}" "$shallow"
  git -C "$shallow" fetch -q --depth 1 origin main:refs/heads/main
  rm -rf "$origin"
  printf '%s\n' "$shallow"
}

# expect <name> <pass|fail> <text> <dir> <base> <head> <branch>
expect() {
  local name=$1 want=$2 text=$3 dir=$4 out status=0 sub=${EXPECT_SUB:-.}
  shift 4
  out=$(cd "$dir/$sub" && node "$script" "$@" 2>&1) || status=$?
  rm -rf "$dir"
  if [ "$want" = pass ]; then
    if [ "$status" -ne 0 ] || [ "$out" != "$text" ]; then
      echo "FAIL  $name: expected '$text', got exit $status"
      printf '%s\n' "$out" | sed 's/^/      /'
      failures=$((failures + 1))
    else
      echo "ok    $name"
    fi
  elif [ "$status" -eq 0 ]; then
    echo "FAIL  $name: expected a failure, got exit 0"
    failures=$((failures + 1))
  elif ! printf '%s\n' "$out" | grep -qF -- "$text"; then
    echo "FAIL  $name: output does not mention '$text'"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    $name"
  fi
}

# --- refusals ---

dir=$(start content/new-school)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    },
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": ["physics"]
    }
  ]
}
JSON
mkdir -p "$dir/courses/physics"
echo '{}' >"$dir/courses/physics/course.json"
commit_change "$dir"
expect "a content PR that adds a school is refused" fail \
  'new school physics: base ["sample-school","mathematics"], head ["sample-school","mathematics","physics"]' \
  "$dir" main HEAD content/new-school

dir=$(start content/slot)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 2 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that changes a slot is refused" fail \
  'school mathematics slot: base {"i":0,"j":1}, head {"i":0,"j":2}' \
  "$dir" main HEAD content/slot

dir=$(start content/reorder-schools)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    },
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that reorders schools is refused" fail \
  'schools reordered: base ["sample-school","mathematics"], head ["mathematics","sample-school"]' \
  "$dir" main HEAD content/reorder-schools

dir=$(start content/remove-course)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that removes a course is refused" fail \
  'school mathematics removed course linear-algebra: base ["essential-maths","linear-algebra"], head ["essential-maths"]' \
  "$dir" main HEAD content/remove-course

dir=$(start content/reorder-courses)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["linear-algebra", "essential-maths"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that reorders courses is refused" fail \
  'school mathematics courses reordered: base ["essential-maths","linear-algebra"], head ["linear-algebra","essential-maths"]' \
  "$dir" main HEAD content/reorder-courses

dir=$(start content/title)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Maths",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that changes a school title is refused" fail \
  'school mathematics title: base "Mathematics", head "Maths"' \
  "$dir" main HEAD content/title

dir=$(start content/foreign)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra", "not-mine"]
    }
  ]
}
JSON
mkdir -p "$dir/courses/math-101"
echo '{}' >"$dir/courses/math-101/course.json"
commit_change "$dir"
expect "a content PR that adds a slug it does not own is refused" fail \
  'school mathematics foreign slug not-mine: base ["essential-maths","linear-algebra"], head ["essential-maths","linear-algebra","not-mine"]' \
  "$dir" main HEAD content/foreign

dir=$(start content/remove-school)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that removes a school is refused" fail \
  'removed school sample-school: base ["sample-school","mathematics"], head ["mathematics"]' \
  "$dir" main HEAD content/remove-school

dir=$(start content/version)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 2,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a content PR that changes formatVersion is refused" fail \
  "formatVersion: base 1, head 2" \
  "$dir" main HEAD content/version

dir=$(start content/missing-base)
expect "a content PR whose base campus cannot be read is an error" fail \
  "cannot read courses/campus.json at no-such-ref" \
  "$dir" no-such-ref HEAD content/missing-base

# --- allowed, skipped, untouched ---

dir=$(start content/math-101)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "math-101", "linear-algebra"]
    }
  ]
}
JSON
mkdir -p "$dir/courses/math-101"
echo '{}' >"$dir/courses/math-101/course.json"
commit_change "$dir"
expect "a content PR may insert its own new course slug into an existing school" pass \
  "campus guard: ok" "$dir" main HEAD content/math-101

dir=$(start feature/x)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    },
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": ["physics"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a branch whose name does not start with content/ is not checked" pass \
  "$(skipped feature/x)" "$dir" main HEAD feature/x

dir=$(start content/untouched)
echo note >"$dir/README.md"
commit_change "$dir"
expect "a content PR that leaves campus.json untouched passes" pass \
  "campus guard: ok" "$dir" main HEAD content/untouched

# Working tree head: the campus edit is not committed. The new course file
# is staged, because git diff lists added files it already tracks.
dir=$(start content/work)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "math-101", "linear-algebra"]
    }
  ]
}
JSON
mkdir -p "$dir/courses/math-101"
echo '{}' >"$dir/courses/math-101/course.json"
git -C "$dir" add courses/math-101/course.json
expect "a content PR working tree may add its own course slug" pass \
  "campus guard: ok" "$dir" main WORKTREE content/work

# Main added its own course after the branch was cut. The branch adds a
# different course. Compared with the merge base, that is allowed.
dir=$(start content/math-101)
git -C "$dir" checkout -q main
write_main_physics "$dir"
commit_change "$dir"
git -C "$dir" checkout -q content/math-101
write_own_math "$dir"
commit_change "$dir"
expect "a branch passes when main added another course after the branch was cut" pass \
  "campus guard: ok" "$dir" main HEAD content/math-101

# The course file exists at the merge base. Main later deletes it, so it is
# not on the base tip. The branch only modifies the file and lists the slug.
dir=$(start content/modify-owned)
git -C "$dir" checkout -q main
mkdir -p "$dir/courses/math-101"
printf '%s\n' '{"title":"Old"}' >"$dir/courses/math-101/course.json"
commit_change "$dir"
git -C "$dir" checkout -q content/modify-owned
git -C "$dir" merge -q --ff-only main
git -C "$dir" checkout -q main
git -C "$dir" rm -q courses/math-101/course.json
commit_change "$dir"
git -C "$dir" checkout -q content/modify-owned
printf '%s\n' '{"title":"New"}' >"$dir/courses/math-101/course.json"
write_own_math "$dir"
commit_change "$dir"
expect "a slug whose course.json already existed and is only modified is foreign" fail \
  'school mathematics foreign slug math-101: base ["essential-maths","linear-algebra"], head ["essential-maths","math-101","linear-algebra"]' \
  "$dir" main HEAD content/modify-owned

# The same file is added on the base tip and on the branch. The three dot
# diff calls the branch copy added. It is still not this branch's own course.
dir=$(start content/on-tip)
git -C "$dir" checkout -q main
mkdir -p "$dir/courses/math-101"
printf '%s\n' '{}' >"$dir/courses/math-101/course.json"
commit_change "$dir"
git -C "$dir" checkout -q content/on-tip
write_own_math "$dir"
commit_change "$dir"
expect "a slug whose course.json already exists at the base tip is foreign" fail \
  'school mathematics foreign slug math-101: base ["essential-maths","linear-algebra"], head ["essential-maths","math-101","linear-algebra"]' \
  "$dir" main HEAD content/on-tip

# The file was on the merge base and the branch never changed it. Main
# deleted it. A two dot diff from the base tip would call that an add.
dir=$(start content/not-added)
git -C "$dir" checkout -q main
mkdir -p "$dir/courses/legacy"
printf '%s\n' '{}' >"$dir/courses/legacy/course.json"
commit_change "$dir"
git -C "$dir" checkout -q content/not-added
git -C "$dir" merge -q --ff-only main
git -C "$dir" checkout -q main
git -C "$dir" rm -q courses/legacy/course.json
commit_change "$dir"
git -C "$dir" checkout -q content/not-added
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "legacy", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a course file the branch did not add is foreign even if the base tip deleted it" fail \
  'school mathematics foreign slug legacy: base ["essential-maths","linear-algebra"], head ["essential-maths","legacy","linear-algebra"]' \
  "$dir" main HEAD content/not-added

dir=$(start content/nested)
mkdir -p "$dir/courses/not-mine/sub"
printf '%s\n' '{}' >"$dir/courses/not-mine/sub/course.json"
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra", "not-mine"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a nested course.json does not make the slug its own" fail \
  'school mathematics foreign slug not-mine: base ["essential-maths","linear-algebra"], head ["essential-maths","linear-algebra","not-mine"]' \
  "$dir" main HEAD content/nested

dir=$(start content/extra-key)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "note": "hello",
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a top level key change is named" fail \
  'note: base absent, head "hello"' \
  "$dir" main HEAD content/extra-key

dir=$(start content/school-extra)
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "motto": "think",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a school field other than slug, title, slot and courses is named" fail \
  'school mathematics motto: base absent, head "think"' \
  "$dir" main HEAD content/school-extra

# JSON text writes negative zero as 0, so the named school checks pair the
# two schools. Deep equality still sees the difference.
dir=$(start content/unclassified)
git -C "$dir" checkout -q main
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": 0,
      "title": "T",
      "slot": { "i": 0, "j": 1 },
      "courses": ["a"]
    }
  ]
}
JSON
commit_change "$dir"
git -C "$dir" checkout -q content/unclassified
git -C "$dir" merge -q --ff-only main
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": -0,
      "title": "T",
      "slot": { "i": 0, "j": 1 },
      "courses": ["a"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a change the named checks do not classify is refused" fail \
  "unclassified change to courses/campus.json" \
  "$dir" main HEAD content/unclassified

dir=$(start content/twice)
write_own_math "$dir"
python3 -c 'import json,sys; p=sys.argv[1]; d=json.load(open(p)); d["schools"][1]["courses"]=["essential-maths","math-101","math-101","linear-algebra"]; json.dump(d, open(p,"w"), indent=2); open(p,"a").write("\n")' "$dir/courses/campus.json"
commit_change "$dir"
expect "an own slug listed twice in one school is refused" fail \
  "own slug math-101 is listed 2 times" \
  "$dir" main HEAD content/twice

dir=$(start content/two-schools)
write_own_math "$dir"
python3 -c 'import json,sys; p=sys.argv[1]; d=json.load(open(p)); d["schools"][0]["courses"]=["sample","math-101"]; json.dump(d, open(p,"w"), indent=2); open(p,"a").write("\n")' "$dir/courses/campus.json"
commit_change "$dir"
expect "an own slug listed in two schools is refused" fail \
  "own slug math-101 is listed 2 times" \
  "$dir" main HEAD content/two-schools

# The guard reads the branch argument, not the git branch, so these names
# are not created as refs. An illegal campus change must be skipped.
for name in content-foo Content/x refs/heads/content/x; do
  dir=$(start content/holder)
  write_new_school "$dir"
  commit_change "$dir"
  expect "branch $name is not checked as a content branch" pass \
    "$(skipped "$name")" "$dir" main HEAD "$name"
done

# Working tree: the course file is not staged and not committed.
dir=$(start content/untracked)
write_own_math "$dir"
expect "a content branch working tree counts an untracked course.json as added" pass \
  "campus guard: ok" "$dir" main WORKTREE content/untracked

# Working tree against a base tip that deleted a course file the branch
# still has. That file was not added by the branch.
dir=$(start content/wt-not-added)
git -C "$dir" checkout -q main
mkdir -p "$dir/courses/legacy"
printf '%s\n' '{}' >"$dir/courses/legacy/course.json"
commit_change "$dir"
git -C "$dir" checkout -q content/wt-not-added
git -C "$dir" merge -q --ff-only main
git -C "$dir" checkout -q main
git -C "$dir" rm -q courses/legacy/course.json
commit_change "$dir"
git -C "$dir" checkout -q content/wt-not-added
cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "sample-school",
      "title": "Sample School",
      "slot": { "i": -1, "j": 0 },
      "courses": ["sample"]
    },
    {
      "slug": "mathematics",
      "title": "Mathematics",
      "slot": { "i": 0, "j": 1 },
      "courses": ["essential-maths", "legacy", "linear-algebra"]
    }
  ]
}
JSON
commit_change "$dir"
expect "a working tree does not treat a file the base tip deleted as added" fail \
  'school mathematics foreign slug legacy: base ["essential-maths","linear-algebra"], head ["essential-maths","legacy","linear-algebra"]' \
  "$dir" main WORKTREE content/wt-not-added

# --- unknown shape: a campus the guard cannot read, and a head it cannot compare ---

dir=$(start content/bad-json)
printf '%s\n' 'not json' >"$dir/courses/campus.json"
commit_change "$dir"
expect "unknown shape: a campus.json that is not JSON is refused" fail \
  "courses/campus.json at HEAD is not JSON" \
  "$dir" main HEAD content/bad-json

dir=$(start content/deleted-campus)
git -C "$dir" rm -q courses/campus.json
commit_change "$dir"
expect "unknown shape: a deleted campus.json is refused" fail \
  "courses/campus.json: base present, head absent" \
  "$dir" main HEAD content/deleted-campus

dir=$(start content/holder)
git -C "$dir" switch -q --orphan content/orphan
mkdir -p "$dir/courses"
base_campus >"$dir/courses/campus.json"
commit_change "$dir"
out=$(cd "$dir" && node "$script" main HEAD content/orphan 2>&1) && status=0 || status=$?
rm -rf "$dir"
if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF -- "no merge base"; then
  echo "FAIL  unknown shape: a head with no merge base is an error, not a pass"
  printf '%s\n' "$out" | sed 's/^/      /'
  echo "      exit $status"
  failures=$((failures + 1))
elif printf '%s\n' "$out" | grep -qF -- "shallow clone"; then
  echo "FAIL  unknown shape: a head with no merge base is an error, not a pass"
  echo "      an orphan message must not say shallow clone"
  printf '%s\n' "$out" | sed 's/^/      /'
  failures=$((failures + 1))
else
  echo "ok    unknown shape: a head with no merge base is an error, not a pass"
fi

dir=$(shallow_clone)
if [ "$(git -C "$dir" rev-parse --is-shallow-repository)" != "true" ]; then
  echo "FAIL  shallow clone fixture: git rev-parse --is-shallow-repository did not print true"
  rm -rf "$dir"
  failures=$((failures + 1))
else
  out=$(cd "$dir" && node "$script" main HEAD content/shallow 2>&1) && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -ne 2 ] || ! printf '%s\n' "$out" | grep -qF -- "no merge base" || ! printf '%s\n' "$out" | grep -qF -- "(shallow clone; fetch full history)"; then
    echo "FAIL  unknown shape: a shallow clone with no merge base says to fetch full history"
    printf '%s\n' "$out" | sed 's/^/      /'
    echo "      exit $status"
    failures=$((failures + 1))
  else
    echo "ok    unknown shape: a shallow clone with no merge base says to fetch full history"
  fi
fi

# The branch is an argument. These folders are not inside a repository.
dir=$(mktemp -d /tmp/campus-outside.XXXXXX)
if git -C "$dir" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "FAIL  outside repository fixture is inside a work tree"
  rm -rf "$dir"
  failures=$((failures + 1))
else
  expect "outside a repository, a branch that does not start with content/ is skipped" pass \
    "$(skipped feature/x)" \
    "$dir" main HEAD feature/x
fi

dir=$(mktemp -d /tmp/campus-outside.XXXXXX)
if git -C "$dir" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "FAIL  outside repository fixture is inside a work tree"
  rm -rf "$dir"
  failures=$((failures + 1))
else
  expect "unknown shape: outside a repository is an error" fail \
    "cannot find the repository root" \
    "$dir" main HEAD content/outside
fi

# A hand run from courses/ must see the same files as a run from the root.
dir=$(start content/from-sub)
write_own_math "$dir"
EXPECT_SUB=courses
expect "a run from a subfolder passes" pass \
  "campus guard: ok" "$dir" main WORKTREE content/from-sub
EXPECT_SUB=

dir=$(start content/ignored)
printf '%s\n' 'courses/math-101/course.json' >"$dir/.gitignore"
write_own_math "$dir"
expect "a gitignored untracked course.json does not count as added" fail \
  'school mathematics foreign slug math-101: base ["essential-maths","linear-algebra"], head ["essential-maths","math-101","linear-algebra"]' \
  "$dir" main WORKTREE content/ignored

# --- the command ci.yml runs ---

ci_run=$(yq '.jobs[].steps[] | select(has("run")) | .run | select(test("campus-guard[.]mjs"))' \
  "$root/.github/workflows/ci.yml")
if [ -z "$ci_run" ]; then
  echo "FAIL  ci.yml has no campus-guard.mjs step"
  failures=$((failures + 1))
else
  # lay <dir>: the command calls node on a path inside the repo it runs in.
  lay() {
    mkdir -p "$1/.github/scripts"
    cp "$script" "$1/.github/scripts/campus-guard.mjs"
  }
  # run_ci <dir> [env assignments...]: a clean environment, so a variable
  # from this shell cannot pretend to be GitHub.
  run_ci() {
    local dir=$1 out status=0
    shift
    lay "$dir"
    out=$(cd "$dir" && env -i PATH="$PATH" HOME="${HOME:-/}" TMPDIR="${TMPDIR:-/tmp}" "$@" bash -c "$ci_run" 2>&1) || status=$?
    printf '%s\n' "$out"
    return "$status"
  }

  dir=$(start content/add)
  cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": []
    }
  ]
}
JSON
  commit_change "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  sha=$(git -C "$dir" rev-parse HEAD)
  out=$(run_ci "$dir" GITHUB_BASE_REF=main GITHUB_SHA="$sha" GITHUB_HEAD_REF=content/add GITHUB_REF_NAME=1/merge) && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF 'new school physics:'; then
    echo "FAIL  the pull request command refuses a new school and reads github.head_ref"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    the pull request command refuses a new school and reads github.head_ref"
  fi

  # On a pull_request run only, GITHUB_REF_NAME is <pr_number>/merge. The
  # source branch is GITHUB_HEAD_REF. 12/merge must not be used as the
  # branch name.
  dir=$(start content/twelve)
  cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": []
    }
  ]
}
JSON
  commit_change "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  sha=$(git -C "$dir" rev-parse HEAD)
  out=$(run_ci "$dir" GITHUB_BASE_REF=main GITHUB_SHA="$sha" GITHUB_HEAD_REF=content/twelve GITHUB_REF_NAME=12/merge) && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF 'new school physics:'; then
    echo "FAIL  12/merge is not the branch name when GITHUB_HEAD_REF is a content branch"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    12/merge is not the branch name when GITHUB_HEAD_REF is a content branch"
  fi

  dir=$(start content/add)
  cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": []
    }
  ]
}
JSON
  commit_change "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  sha=$(git -C "$dir" rev-parse HEAD)
  out=$(run_ci "$dir" GITHUB_BASE_REF=main GITHUB_SHA="$sha" GITHUB_HEAD_REF=feature/x GITHUB_REF_NAME=content/add) && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -ne 0 ] || [ "$out" != "$(skipped feature/x)" ]; then
    echo "FAIL  github.head_ref wins over the merge ref name"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    github.head_ref wins over the merge ref name"
  fi

  dir=$(start content/add)
  cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": []
    }
  ]
}
JSON
  commit_change "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  sha=$(git -C "$dir" rev-parse HEAD)
  out=$(run_ci "$dir" GITHUB_SHA="$sha" GITHUB_REF_NAME=content/add) && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF 'new school physics:'; then
    echo "FAIL  a manual run uses GITHUB_REF_NAME when head ref is unset"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    a manual run uses GITHUB_REF_NAME when head ref is unset"
  fi

  dir=$(start content/add)
  cat >"$dir/courses/campus.json" <<'JSON'
{
  "formatVersion": 1,
  "schools": [
    {
      "slug": "physics",
      "title": "Physics",
      "slot": { "i": 1, "j": 1 },
      "courses": []
    }
  ]
}
JSON
  commit_change "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  out=$(run_ci "$dir") && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF 'new school physics:'; then
    echo "FAIL  a local run checks origin/main against the current branch"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    a local run checks origin/main against the current branch"
  fi

  dir=$(start content/add)
  write_new_school "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  out=$(run_ci "$dir") && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -eq 0 ] || ! printf '%s\n' "$out" | grep -qF 'new school physics:'; then
    echo "FAIL  a local run checks the working tree, not only the committed HEAD"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    a local run checks the working tree, not only the committed HEAD"
  fi

  dir=$(start content/math-101)
  write_new_school "$dir"
  commit_change "$dir"
  write_own_math "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  out=$(run_ci "$dir") && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -ne 0 ] || [ "$out" != "campus guard: ok" ]; then
    echo "FAIL  a local run counts an untracked course.json and the working tree campus"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    a local run counts an untracked course.json and the working tree campus"
  fi

  dir=$(start content/math-101)
  git -C "$dir" checkout -q main
  write_main_physics "$dir"
  commit_change "$dir"
  git -C "$dir" checkout -q content/math-101
  write_own_math "$dir"
  git -C "$dir" update-ref refs/remotes/origin/main main
  out=$(run_ci "$dir") && status=0 || status=$?
  rm -rf "$dir"
  if [ "$status" -ne 0 ] || [ "$out" != "campus guard: ok" ]; then
    echo "FAIL  a local run compares campus.json with the merge base"
    printf '%s\n' "$out" | sed 's/^/      /'
    failures=$((failures + 1))
  else
    echo "ok    a local run compares campus.json with the merge base"
  fi

fi

if [ "$failures" -ne 0 ]; then
  echo "$failures failed"
  exit 1
fi
echo "all passed"
