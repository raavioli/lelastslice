---
name: ci-local
description: Run every step of the Le Last Slice CI (.github/workflows/ci.yml) locally and report pass or fail per step. Use before reporting work done, before opening a pull request, and whenever asked to run all the tests.
---

# Run CI locally

The runner `.claude/skills/ci-local/ci-local.sh` holds every run step of
`.github/workflows/ci.yml`, in CI order, and the environment variables CI
sets, pointed at the local test containers. Its test, `ci-local.test.sh`,
fails when CI gains a run step or an env variable the runner does not
mirror (the drift test), and when ci.yml or any other workflow has a
trigger other than `workflow_dispatch` (the trigger check). It does not
compare services, runner images or conditions, so those can still differ
from CI.

Only the steps a change can affect run (LLS-22). `ci-scope.sh` maps the
files changed since the merge base with origin/main, committed or not, to
groups of steps, and the runner prints every skipped step with its reason.
A docs or board only change skips cargo and Playwright; a path the map does
not know runs everything. The lint of the lines tagged `// rule:`
(`rule-control.mjs lint`) has its own group, `rules`: it reads `apps`,
`packages` and `server`, so a change under `apps/web`, `packages` or
`server` runs it, as does a change to `.github/scripts`, where the lint
lives (LLS-45). The campus guard (LLS-63) has its own group, `campus`.
A change to `courses/campus.json` or `.github/scripts/campus-guard.mjs`
runs that step. A local run reads the working tree of the current branch
against the merge base with `origin/main`. An uncommitted
`courses/campus.json` counts, and an untracked `courses/<slug>/course.json`
counts as a course the branch adds. A course file that git ignores does
not. The step prefers `GITHUB_HEAD_REF` when it is set and falls back to
`GITHUB_REF_NAME`, then to the current branch. `GITHUB_REF_NAME` is the
short branch or tag name that triggered the run (the branch name for a
`workflow_dispatch` run). On a `pull_request` run only, `GITHUB_REF_NAME`
is `<pr_number>/merge`. `GITHUB_HEAD_REF` is set only on `pull_request`
and `pull_request_target`, and is the source branch, so
`<pr_number>/merge` is never the branch name.
Force the full run with `--full` or
`CI_LOCAL_FULL=1`, which a merge train run or a pull request check should
use; `--plan` prints what would run and runs nothing. Each worktree keeps
its own cargo `target/`: a target folder shared across worktrees let cargo
reuse test binaries built in another worktree, which then read that
worktree's files.

1. Run the copy in the worktree under test, in the background, because
   cargo test and Playwright take several minutes. It tests the repo it
   lives in, whatever directory it is called from:
   `bash <worktree>/.claude/skills/ci-local/ci-local.sh`
2. Exit 2 means something is not ready, and the message says what:
   - the services are down: the script prints the exact commands to start
     them, and the one time commands to create them, bound to 127.0.0.1
     only. Run those; never switch the global docker context;
   - a pinned tool version differs from CI: install the pinned version.
3. Exit 1 means a step failed: the table names it and its log. Read the log
   and report the failing tests verbatim; never call the run green.
4. Exit 0 means every step passed. Quote the table in the report.
5. Uncommitted changes, new or modified, are listed before the run. CI
   sees only committed files, so each one listed must be committed with
   the change. A warning that the git hooks are not armed, or are stale,
   names the command to run: the main checkout's `arm.sh`. Hooks are armed
   from the main checkout only, never from a feature worktree, whose copies
   may be older.
6. When finished, stop Mailpit if you like:
   `docker --context colima-testdb stop lelastslice-mail-1`. It listens on
   127.0.0.1 only.

Skipped steps are printed with their reason: the Playwright system
install and the global npm installs, whose versions the runner checks.
The images job builds Docker images and has no run step. `ci-local` itself
does not build the images; a local build with
`docker --context colima-testdb build` (lls-ticket rule 9.1 (a)) or a
started CI run checks them.
