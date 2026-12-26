---
name: ci-local
description: Run every step of the Le Last Slice CI (.github/workflows/ci.yml) locally and report pass or fail per step. Use once before the first push of a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt), and whenever asked to run all the tests; it is not the merge gate, which is the hosted run on the exact pull request head (decision-41).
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

`ci-hosted.test.sh` enforces the hosted runner rules in `ci.yml`: every
job runs on `ubuntu-24.04-arm`, every job pins Node with the shared
`actions/setup-node` step before its first run step, except a job on the
allowlist (today `images` and `video`) while that job has no run step naming
node, npm, npx, pnpm or corepack. An exempt job that gains such a step
is refused. No job sets a job level container. The server job installs
lsof before `cargo test` and before `deploy/preview.test.sh`, because
the hosted image does not guarantee lsof and the preview test needs it.
`ci-local.test.sh` checks triggers: every workflow file, and only
`workflow_dispatch`.

Only the steps a change can affect run (LLS-22). `ci-scope.sh` maps the files
changed since the merge base with origin/main, committed or not, to groups of
steps, and the runner prints every skipped step with its reason. A docs or
board only change skips cargo and Playwright; a path the map does not know runs
everything. The lint of the lines tagged `// rule:` (`rule-control.mjs lint`)
has its own group, `rules`: it reads `apps`, `packages` and `server`, so a
change under `apps/web`, `packages` or `server` runs it, as does a change to
`.github/scripts`, where the lint lives (LLS-45). The campus guard (LLS-63) has
its own group, `campus`. A change to `courses/campus.json` or
`.github/scripts/campus-guard.mjs` runs that step. The video builder (LLS-97)
has its own group, `video`: a change under `packages/video` runs its fast tests
(`uv run --locked --project packages/video pytest packages/video`), plus the
`rules` and Markdown lints. A change under `courses/<course>/episodes` runs the
server, web, e2e and video steps and the Markdown lint, not the `rules` lint. A
local run reads the working tree of the current branch against the merge base
with `origin/main`. An uncommitted `courses/campus.json` counts, and an
untracked `courses/<slug>/course.json` counts as a course the branch adds. A
course file that git ignores does not. The step prefers `GITHUB_HEAD_REF` when
it is set and falls back to `GITHUB_REF_NAME`, then to the current branch.
`GITHUB_REF_NAME` is the short branch or tag name that triggered the run (the
branch name for a `workflow_dispatch` run). On a `pull_request` run only,
`GITHUB_REF_NAME` is `<pr_number>/merge`. `GITHUB_HEAD_REF` is set only on
`pull_request` and `pull_request_target`, and is the source branch, so
`<pr_number>/merge` is never the branch name. Force the full run with `--full`
or `CI_LOCAL_FULL=1`, which a merge train run or a pull request check should
use; `--plan` prints what would run and runs nothing. Each worktree keeps its
own cargo `target/`: a target folder shared across worktrees let cargo reuse
test binaries built in another worktree, which then read that worktree's files.

The runner takes the lane lock in this worktree's own git dir
(`git rev-parse --git-dir`) for the whole run, and releases it when the
run exits, including a failed step and Ctrl+C. A second ci-local, or a
writing run of `run-agent.sh`, refuses to start while that lock is held
and names the holder: kind, pid, start time and worktree. That refusal
is exit 3. A run in another worktree has its own lock and is not
blocked. `--list` and `--plan` do not take the lock. A lock whose pid
is still running, but whose process start time is not the one recorded
at take, is stale: the pid was reused. That start time is read from
`/proc/<pid>/stat` on Linux, and otherwise from `ps -o lstart=` with
the C locale and UTC, so a different locale or time zone does not make
a live lock look stale. When the start time cannot be read, the lock
stays live. A lock left behind is cleared by removing both
folders, the lock and the takeover folder:
`rm -rf "$(git rev-parse --git-dir)/lls-lane.lock"`
and
`rm -rf "$(git rev-parse --git-dir)/lls-lane.lock.takeover"`.

`lane-lock.sh run` is the way to launch any writer that is not
`run-agent.sh`, such as a Cursor drafter or a fix round started with
`cursor-agent`. It takes the lock with its own pid, runs the command,
and returns the command's exit code. The lock stays until the command
has exited. On SIGINT, SIGTERM or SIGHUP, run forwards the signal when
the command is in its own process group, waits until the command has
exited, then exits with 128 plus the signal number, and only then
releases the lock. When run has a controlling terminal, the command
runs in the foreground, in the same process group as run, with no job
control. Ctrl+C reaches the command directly. A signal sent to run
alone is not forwarded. Run waits for the command to finish, and the
lock is held until then. The shell runs its trap only after the
command has exited. When run has no controlling terminal, the command
has its own process group, so a kill aimed at run's process group does
not reach the command. A command that forks a daemon and then exits
releases the lock when it exits, while the daemon is still running.
While a live holder has the lane, run exits 3 and names the holder.
An exit status of 3 from the command itself is passed on and can look
like that refusal. The message on stderr tells them apart. The same is
true of `run-agent.sh`: its lane refusal exits 3, and an exit status
of 3 from the runtime is passed on.

    bash <worktree>/.claude/bin/lane-lock.sh run --kind writer --worktree <worktree> -- cursor-agent -p --trust --sandbox enabled --workspace <worktree> --output-format json

The PreToolUse hook covers Write, Edit and MultiEdit. A path that git
ignores stays writable while ci-local holds the lane, so node_modules,
target and scratch can still be written. NotebookEdit is not covered,
and a Bash write such as `sed -i` is not covered either.
A holder killed by SIGKILL can leave its children running after the
lock is gone, because that signal cannot be caught and the release
does not run.

1. Run the copy in the worktree under test, in the background, because
   cargo test and Playwright take several minutes. It tests the repo it
   lives in, whatever directory it is called from:
   `bash <worktree>/.claude/skills/ci-local/ci-local.sh`
2. Exit 2 means something is not ready, and the message says what:
   - the services are down: the script prints the exact commands to start
     them, and the one time commands to create them, bound to 127.0.0.1
     only. Run those; never switch the global docker context;
   - a pinned tool version differs from CI: install the pinned version.
3. Exit 3 means the lane lock is held. The message names the holder
   (kind, pid, start time and worktree). Report it and do not start
   the run.
4. Exit 1 means a step failed: the table names it and its log. Read the log
   and report the failing tests verbatim; never call the run green.
5. Exit 0 means every step passed. Quote the table in the report.
6. Uncommitted changes, new or modified, are listed before the run. CI
   sees only committed files, so each one listed must be committed with
   the change. A warning that the git hooks are not armed, or are stale,
   names the command to run: the main checkout's `arm.sh`. That warning
   covers the armed `lint-markdown.sh` beside those hooks when the main
   checkout has `.github/scripts/lint-markdown.sh`. A checkout that
   predates that file is not warned about the wrapper, because `arm.sh`
   cannot copy a file it does not have. Hooks are armed from the main
   checkout only, never from a feature worktree, whose copies may be older.
7. When finished, stop Mailpit if you like:
   `docker --context colima-testdb stop lelastslice-mail-1`. It listens on
   127.0.0.1 only.

Skipped steps are printed with their reason: the Playwright system
install, the lsof install (macOS has lsof), and the global npm installs,
whose versions the runner checks.
The images job builds the server and web Docker images and has run steps
that need a docker daemon: `deploy/image-check.test.sh`,
`deploy/image-check.sh lls-server:ci`, `SECRET_CHECK_REQUIRE_DOCKER=1 bash
deploy/secret-check.test.sh`, and the secret scan of each built image
(`deploy/secret-check.sh lls-server:ci` and `lls-web:ci`, LLS-74.1). `ci-local`
skips all of them, each with its reason, because this Mac reaches docker only
through a Colima context and the images exist only in that job; the hosted CI
run that gates the merge runs them (lls-ticket section 9, decision-41). The
tooling job's `deploy/secret-check.test.sh` runs here with its docker half
skipped when the active context has no daemon; run it with
`DOCKER_CONTEXT=colima-testdb SECRET_CHECK_REQUIRE_DOCKER=1` to run that half.
Before a push, a local build with `docker --context colima-testdb build` can
check the images early.

## A check with its control (LLS-156)

Read this before reporting any check as clean, including a ci-local step, a
lint, a landing check or a width check. A check is evidence only when it can
fail. Run it on a known bad case, the control, and compare:

    bash <worktree>/.claude/bin/check-with-control.sh -- CHECK ARGS... --control -- CONTROL ARGS...

Both commands run from the current directory as argument lists, with no
evaluation of a joined string. Their output (stdout and stderr together) and
exit codes are printed. Exit 0 means the two differ, so the check's result
stands. Exit 1 prints `dead control: the control gave the same answer as the
check`: the pass proved nothing, so do not report it. Exit 2 is a usage error,
or a check or control that cannot run (command not found); it is never a
pass. Examples: a lint of the real files against a lint of a planted bad file
(a lint that read 0 files gives the same answer for both), and
`git merge-base --is-ancestor` on the real commit against one known not to be
on `origin/main`. A check argument that is literally `--control` cannot be
passed; wrap it in `sh -c`. Its test is `bash .claude/bin/check-with-control.test.sh`.
