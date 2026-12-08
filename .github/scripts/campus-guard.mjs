#!/usr/bin/env node
// Campus guard (LLS-63, decision 26).
// Usage: node .github/scripts/campus-guard.mjs <base ref> <head ref|WORKTREE> <branch>
// Test: bash .github/scripts/campus-guard.test.sh
//
// A branch whose name starts with content/ may change courses/campus.json
// only by adding its own new course slug to the courses list of a school
// that already exists. The name is the short branch name. content-foo,
// Content/x and refs/heads/content/x do not start with content/. A full
// ref is not rewritten. The caller passes GITHUB_HEAD_REF when it is set,
// which is only on pull_request and pull_request_target and is the source
// branch, and otherwise GITHUB_REF_NAME. GITHUB_REF_NAME is the short
// branch or tag name that triggered the run. On a pull_request run only,
// that value is <pr_number>/merge, and it is not used as the branch name.
//
// Its own slug is a courses/<slug>/course.json directly in that folder,
// not a nested course.json. The change adds that file since the merge
// base, and the file is absent at the tip of the base ref. The slug is
// listed once in the whole file. The base campus.json is the file at the
// merge base of the base ref and the head, not at the tip of the base
// ref. For every school, the courses list on the head with those slugs
// removed must equal the base list, and the rest of the file must be
// deeply equal. Any other change is named and refused. A campus.json that
// is not JSON, a deleted campus.json, and a head with no merge base are
// refused. When git rev-parse --is-shallow-repository prints true, the no
// merge base message adds "(shallow clone; fetch full history)". The exit
// stays 2.
//
// A branch that does not start with content/ is skipped before the process
// looks for a repository, so a run outside a repository on such a branch
// is skipped too. A content/ branch outside a repository is an error.
// When the branch is checked, the process changes to the repository root
// from git rev-parse --show-toplevel, so a run from a subfolder reads the
// same paths.
//
// Pass WORKTREE as the head ref to read the working tree. Untracked
// course.json files count as added. A course file that git ignores does
// not. A commit ref is read with git show.
// Added course files for a commit come from
// git diff --name-only --diff-filter=A <base>...<head>.
// For WORKTREE they come from git diff against the merge base, plus
// untracked files that git does not ignore.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const [baseRef, headRef, branch] = process.argv.slice(2);
if (!baseRef || !headRef || !branch) {
  console.error("usage: node .github/scripts/campus-guard.mjs <base ref> <head ref|WORKTREE> <branch>");
  process.exit(2);
}
if (!isContentBranch(branch)) {
  console.log(`campus guard: skipped, branch ${branch} is not a content/ branch`); // rule: campus-skips-other-branches
  process.exit(0);
}
enterRepoRoot();

const headCommit = headRef === "WORKTREE" ? "HEAD" : headRef;
const merged = git(["merge-base", baseRef, headCommit]);
if (merged.status !== 0 || !merged.stdout.trim()) {
  const probe = readCampus(baseRef);
  if (!probe.ok) failRead(baseRef, probe.error);
  const error = (merged.stderr || merged.stdout || "no merge base").trim();
  const shallowProbe = git(["rev-parse", "--is-shallow-repository"]);
  const shallowNote = shallowProbe.stdout.trim() === "true" ? " (shallow clone; fetch full history)" : ""; // rule: campus-shallow-clone-says-so
  console.error(`campus guard: no merge base between ${baseRef} and ${headCommit}: ${error}${shallowNote}`);
  process.exit(2); // rule: campus-no-merge-base-is-error
}
const baseRev = merged.stdout.trim(); // rule: campus-base-campus-at-merge-base

const baseFile = readCampus(baseRev);
if (!baseFile.ok) failRead(baseRev, baseFile.error);
const headFile = readCampus(headRef);
if (!headFile.ok) failRead(headRef, headFile.error);
if (baseFile.text === headFile.text) {
  console.log("campus guard: ok");
  process.exit(0);
}
if (baseFile.text === null || headFile.text === null) {
  const side = (text) => (text === null ? "absent" : "present");
  console.error(`campus guard: courses/campus.json: base ${side(baseFile.text)}, head ${side(headFile.text)}`);
  process.exit(1); // rule: campus-refuses-deleted-campus
}

const base = parseCampus(baseFile.text, baseRev);
const head = parseCampus(headFile.text, headRef);
const added = addedSlugs(baseRef, headRef, baseRev);
if (!added.ok) {
  console.error(`campus guard: cannot list added course files: ${added.error}`);
  process.exit(2);
}
const problems = problemsOf(base, head, added.slugs);
if (problems.length > 0) {
  for (const problem of problems) console.error(`campus guard: ${problem}`);
  process.exit(1);
}
console.log("campus guard: ok");

function isContentBranch(name) {
  return name.startsWith("content/"); // rule: campus-checks-content-prefix
}

function failRead(ref, error) {
  console.error(`campus guard: cannot read courses/campus.json at ${ref}: ${error}`); // rule: campus-unreadable-is-an-error
  process.exit(2);
}

function enterRepoRoot() {
  const found = git(["rev-parse", "--show-toplevel"]);
  if (found.status !== 0 || !found.stdout.trim()) {
    const error = (found.stderr || found.stdout || "git rev-parse failed").trim();
    console.error(`campus guard: cannot find the repository root: ${error}`);
    process.exit(2); // rule: campus-outside-repo-is-error
  }
  process.chdir(found.stdout.trim()); // rule: campus-runs-from-repo-root
}

function git(args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.error) return { status: 127, stdout: "", stderr: result.error.message };
  return result;
}

function readCampus(ref) {
  if (ref === "WORKTREE") {
    try {
      return { ok: true, text: readFileSync("courses/campus.json", "utf8") };
    } catch (error) {
      if (error && error.code === "ENOENT") return { ok: true, text: null };
      return { ok: false, error: error.message };
    }
  }
  const result = git(["show", `${ref}:courses/campus.json`]);
  if (result.status === 0) return { ok: true, text: result.stdout };
  const error = (result.stderr || result.stdout || "git show failed").trim();
  if (error.includes("does not exist in")) return { ok: true, text: null };
  return { ok: false, error };
}

function parseCampus(text, ref) {
  try {
    return JSON.parse(text);
  } catch (error) {
    console.error(`campus guard: courses/campus.json at ${ref} is not JSON: ${error.message}`);
    process.exit(1); // rule: campus-refuses-non-json
  }
}

function addedRange(base, head) {
  return `${base}...${head}`; // rule: campus-added-files-use-merge-base
}

function ownSlugFromPath(line) {
  return /^courses\/([^/]+)\/course\.json$/.exec(line)?.[1] ?? null; // rule: campus-own-course-file-is-direct
}

function courseExistsAtTip(ref, slug) {
  return git(["cat-file", "-e", `${ref}:courses/${slug}/course.json`]).status === 0;
}

function addedSlugs(base, head, baseRev) {
  const diffFilter = "A"; // rule: campus-own-slug-is-added-file
  const range = head === "WORKTREE" ? [baseRev] : [addedRange(base, head)];
  const result = git(["diff", "--name-only", `--diff-filter=${diffFilter}`, ...range]);
  if (result.status !== 0) {
    return { ok: false, error: (result.stderr || result.stdout || "git diff failed").trim() };
  }
  let untrackedOut = "";
  if (head === "WORKTREE") {
    const listed = git(["ls-files", "--others", "--exclude-standard"]); // rule: campus-ignores-gitignored-untracked
    if (listed.status !== 0) {
      return { ok: false, error: (listed.stderr || listed.stdout || "git ls-files failed").trim() };
    }
    untrackedOut = listed.stdout; // rule: campus-worktree-counts-untracked-courses
  }
  const slugs = new Set();
  for (const line of `${result.stdout}\n${untrackedOut}`.split("\n")) {
    const slug = ownSlugFromPath(line);
    if (!slug) continue;
    if (courseExistsAtTip(base, slug)) continue; // rule: campus-refuses-course-already-on-base
    slugs.add(slug);
  }
  return { ok: true, slugs };
}

function show(value) {
  return value === undefined ? "absent" : JSON.stringify(value);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function count(list) {
  const map = new Map();
  for (const item of list) map.set(item, (map.get(item) ?? 0) + 1);
  return map;
}

function unique(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

function slugOf(school) {
  return isRecord(school) && typeof school.slug === "string" ? school.slug : show(school);
}

// Slugs in head whose count is higher than in base, in head order.
function extras(headList, baseList) {
  const baseCount = count(baseList);
  const headCount = count(headList);
  const out = [];
  for (const item of unique(headList)) {
    if ((headCount.get(item) ?? 0) > (baseCount.get(item) ?? 0)) out.push(item);
  }
  return out;
}

function multisetDiff(headList, baseList) {
  const left = count(baseList);
  const added = [];
  for (const item of headList) {
    const n = left.get(item) ?? 0;
    if (n > 0) left.set(item, n - 1);
    else added.push(item);
  }
  const removed = [];
  for (const item of baseList) {
    const n = left.get(item) ?? 0;
    if (n > 0) {
      removed.push(item);
      left.set(item, n - 1);
    }
  }
  return { added, removed };
}

function overlap(a, b) {
  const cb = count(b);
  const out = new Map();
  for (const [item, n] of count(a)) out.set(item, Math.min(n, cb.get(item) ?? 0));
  return out;
}

function take(list, allowed) {
  const left = new Map(allowed);
  const out = [];
  for (const item of list) {
    const n = left.get(item) ?? 0;
    if (n <= 0) continue;
    left.set(item, n - 1);
    out.push(item);
  }
  return out;
}

function withoutOwn(campus, ownSlugs) {
  const copy = structuredClone(campus);
  if (!Array.isArray(copy?.schools)) return copy;
  for (const school of copy.schools) {
    if (!isRecord(school) || !Array.isArray(school.courses)) continue;
    school.courses = school.courses.filter((course) => !ownSlugs.has(course));
  }
  return copy;
}

function repeatedOwn(campus, ownSlugs) {
  const found = new Map();
  if (!isRecord(campus) || !Array.isArray(campus.schools)) return [];
  for (const school of campus.schools) {
    if (!isRecord(school) || !Array.isArray(school.courses)) continue;
    for (const course of school.courses) {
      if (!ownSlugs.has(course)) continue;
      found.set(course, (found.get(course) ?? 0) + 1);
    }
  }
  return [...found.entries()].filter(([, n]) => n > 1);
}

function problemsOf(base, head, ownSlugs) {
  const problems = [];
  if (!isRecord(base) || !isRecord(head)) {
    problems.push(`courses/campus.json: base ${show(base)}, head ${show(head)}`);
    return finish(problems, base, head, ownSlugs);
  }
  if (!isDeepStrictEqual(base.formatVersion, head.formatVersion)) {
    problems.push(`formatVersion: base ${show(base.formatVersion)}, head ${show(head.formatVersion)}`); // rule: campus-refuses-format-version
  }
  for (const key of new Set([...Object.keys(base), ...Object.keys(head)])) {
    if (key === "formatVersion" || key === "schools") continue;
    if (!isDeepStrictEqual(base[key], head[key])) {
      problems.push(`${key}: base ${show(base[key])}, head ${show(head[key])}`); // rule: campus-refuses-extra-key
    }
  }
  if (!Array.isArray(base.schools) || !Array.isArray(head.schools)) {
    problems.push(`schools: base ${show(base.schools)}, head ${show(head.schools)}`);
    return finish(problems, base, head, ownSlugs);
  }
  const baseSlugs = base.schools.map(slugOf);
  const headSlugs = head.schools.map(slugOf);
  const { added, removed } = multisetDiff(headSlugs, baseSlugs);
  for (const slug of unique(added)) {
    problems.push(`new school ${slug}: base ${show(baseSlugs)}, head ${show(headSlugs)}`); // rule: campus-refuses-new-school
  }
  for (const slug of unique(removed)) {
    problems.push(`removed school ${slug}: base ${show(baseSlugs)}, head ${show(headSlugs)}`); // rule: campus-refuses-removed-school
  }
  if (added.length === 0 && removed.length === 0 && !isDeepStrictEqual(baseSlugs, headSlugs)) {
    problems.push(`schools reordered: base ${show(baseSlugs)}, head ${show(headSlugs)}`); // rule: campus-refuses-school-reorder
  }
  const pool = base.schools.slice();
  for (const headSchool of head.schools) {
    const index = pool.findIndex((school) => slugOf(school) === slugOf(headSchool));
    if (index === -1) continue;
    compareSchool(pool.splice(index, 1)[0], headSchool, ownSlugs, problems);
  }
  return finish(problems, base, head, ownSlugs);
}

function compareSchool(baseSchool, headSchool, ownSlugs, problems) {
  const slug = slugOf(headSchool);
  if (!isRecord(baseSchool) || !isRecord(headSchool)) {
    problems.push(`school ${slug}: base ${show(baseSchool)}, head ${show(headSchool)}`);
    return;
  }
  if (!isDeepStrictEqual(baseSchool.title, headSchool.title)) {
    problems.push(`school ${slug} title: base ${show(baseSchool.title)}, head ${show(headSchool.title)}`); // rule: campus-refuses-title-change
  }
  if (!isDeepStrictEqual(baseSchool.slot, headSchool.slot)) {
    problems.push(`school ${slug} slot: base ${show(baseSchool.slot)}, head ${show(headSchool.slot)}`); // rule: campus-refuses-slot-change
  }
  const known = new Set(["slug", "title", "slot", "courses"]);
  for (const key of new Set([...Object.keys(baseSchool), ...Object.keys(headSchool)])) {
    if (known.has(key)) continue;
    if (!isDeepStrictEqual(baseSchool[key], headSchool[key])) {
      problems.push(`school ${slug} ${key}: base ${show(baseSchool[key])}, head ${show(headSchool[key])}`); // rule: campus-refuses-school-extra-key
    }
  }
  if (!Array.isArray(baseSchool.courses) || !Array.isArray(headSchool.courses)) {
    problems.push(`school ${slug} courses: base ${show(baseSchool.courses)}, head ${show(headSchool.courses)}`);
    return;
  }
  const kept = headSchool.courses.filter((course) => !ownSlugs.has(course));
  if (isDeepStrictEqual(kept, baseSchool.courses)) return;
  for (const course of extras(kept, baseSchool.courses)) {
    problems.push(`school ${slug} foreign slug ${course}: base ${show(baseSchool.courses)}, head ${show(headSchool.courses)}`); // rule: campus-refuses-foreign-slug
  }
  for (const course of extras(baseSchool.courses, kept)) {
    problems.push(`school ${slug} removed course ${course}: base ${show(baseSchool.courses)}, head ${show(headSchool.courses)}`); // rule: campus-refuses-course-removal
  }
  const shared = overlap(baseSchool.courses, kept);
  if (!isDeepStrictEqual(take(baseSchool.courses, shared), take(kept, shared))) {
    problems.push(`school ${slug} courses reordered: base ${show(baseSchool.courses)}, head ${show(headSchool.courses)}`); // rule: campus-refuses-course-reorder
  }
}

function finish(problems, base, head, ownSlugs) {
  for (const [slug, n] of repeatedOwn(head, ownSlugs)) {
    problems.push(`own slug ${slug} is listed ${n} times`); // rule: campus-refuses-repeated-own-slug
  }
  if (problems.length === 0 && !isDeepStrictEqual(base, withoutOwn(head, ownSlugs))) {
    problems.push("unclassified change to courses/campus.json"); // rule: campus-refuses-unclassified
  }
  return problems;
}
