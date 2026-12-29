---
name: lls-ticket
description: Pick up one Le Last Slice board ticket end to end, from claim to a reviewed, uncommitted change. Founder invoked only.
argument-hint: "[LLS-n]"
disable-model-invocation: true
---

# Pick up a ticket: $ARGUMENTS

The board rules are `backlog/docs/doc-1`; follow them. Every step below
ends where the founder must act, and goes no further.

## 1. Read the ticket on main

Fast forward the main checkout with
`bash .claude/skills/lls-ticket/ff-main.sh` (from any worktree of the
clone; it fetches, then runs `git merge --ff-only origin/main`, and refuses
when that checkout is dirty or not on `main`). If `ci-local` has warned that
the git hooks guarding `main` are not armed or are stale, run
`bash .githooks/arm.sh` there first. Then run
`backlog task view $ARGUMENTS --plain`. Stop and tell the founder if the
ticket is Done, or In Progress with an assignee other than `@claude`.

## 2. Claim it (doc-1 rule 4)

Unless it is already In Progress for `@claude`:

1. Make the worktree `.claude/worktrees/board-<id>-claim` on branch
   `board/<id>-claim` from `origin/main`.
2. Run `backlog task edit <id> -s "In Progress" -a @claude`, then
   `node .github/scripts/board-check.mjs`.
3. Commit the `backlog/` path only.
4. When `node .github/scripts/board-check.mjs` passes in that worktree
   with `git status --short` empty, push the commit straight to main with
   `git push origin HEAD:main` (doc-1 rule 3; the `pre-push` hook checks it
   again; if it refuses the push as not a fast forward, rebase on a fresh
   `origin/main`, rerun the board check and push again). Confirm
   `origin/main` is that commit, remove the worktree and its branch, then
   run `bash .claude/skills/lls-ticket/ff-main.sh`.

## 3. Ready

Run the `ready-done` skill for the Definition of Ready. Research first,
then ask the founder every open question, one decision per turn, with
AskUserQuestion. Subagents cannot ask; questions stay in this thread.

## 4. Plan, and stop

Write the plan: the failing tests first, the files to change, and the
checks that prove it. It also names the docs/specs sections (and
docs/architecture.md where it applies; for content, the course's docs:
story-bible.md, visual-spec.md, pipeline.md where the course has them, or
its own story guide and product rules, such as show-guide.md and
product.md, and for every course courses/university/legend.md) that
state the behaviour and
how each changes; for repo tooling (CI, hooks, skills, scripts) the spec
is the tool's own SKILL.md or script header. Where no spec states it, the
plan adds the section. Put it to the founder and wait. No code before the
plan is approved.

## 5. Build, test first

1. Make the worktree `.claude/worktrees/<id>-<slug>` on branch
   `<prefix>/<id>-<slug>` from `origin/main`. The prefix is feat, fix,
   docs or chore.
2. Record the approved plan on the ticket the way every board write
   lands (doc-1 rules 2 and 3): `backlog task edit <id> --plan "..."` on
   a `board/<id>-plan` branch, committed with the `backlog/` path only and
   pushed with `git push origin HEAD:main` once
   `node .github/scripts/board-check.mjs` passes there with
   `git status --short` empty.
3. Delegate with the model named:
   - UI, any change to what the learner sees or does in apps/web, to
     `lls-ui-builder` (fable), passing the worktree path;
   - other code to `lls-implementer` (sonnet), passing the worktree path;
   - story to `lls-story-drafter` (fable), passing the worktree path;
   - maths and facts to Opus;
   - test runs to `lls-test-runner` (haiku).

   The parent queries context7 for every library the plan touches and
   puts the answers in the brief. It reads the installed source where
   context7 is unreachable or lags the installed version, and always for a
   version specific claim, and it labels each claim with its source.
   Agents do not commit.
4. Every change starts with a failing test, seen to fail for the right
   reason. Every new rule gets a negative control.

## 6. Verify

1. Once, before the first push of a pull request branch that carries
   code, `.claude/` or `backlog/docs/` (course text alone is exempt), run
   the `ci-local` skill, so lint and tests are green before review
   (decision-41, founder 2026-12-14). It runs only the step groups that
   `.claude/skills/ci-local/ci-scope.sh` maps the changed paths to
   (LLS-22), and every step it runs must pass. Nothing runs the full CI
   unless the map calls for it (founder 2026-12-01). It is not run again
   before a merge: the merge gate is the hosted run on the exact head
   (section 9).
2. Review by decision-32 in full: run the deterministic checks first
   (step 1's checks, the ASCII and dash scan, a copied text check where
   text was moved, and the legend clash check once it exists); run
   `lls-reviewer` on the diff, with a Cursor pass on a model family other
   than the drafter's and the reviewer's beside the first pass, and give
   every pass the settled points list; fix and rerun until a pass finds
   no high or medium finding; fix the remaining lows once, each verified
   by a labelled check; and give a low fix that states a mechanism one
   more pass, on that fix only.
3. For anything a learner sees, run the app and exercise the path a
   learner would take.

## 7. Stop for review

Leave everything uncommitted in the worktree, then report:

- the worktree path and the changed files;
- the test evidence: the counts, and the failure seen before each fix;
- the review passes;
- the steps for the founder to try it.

End the turn.

## 8. After the founder approves

1. Stage explicit paths, commit, and push with `git push -u origin <branch>`.
2. Open the pull request, naming the ticket by its id and title.
3. Report the PR and wait.

## 9. On "merge and push"

1. The merge gate is a hosted CI run on the pull request's exact head
   (decision-41, founder 2026-12-14). A `ci-local` exit 0 is not required
   before a merge. Read the head with `gh pr view <n> --json headRefOid`.
   Before starting the run, note the largest `databaseId` in
   `gh run list --workflow ci.yml --branch <branch> --json databaseId,headSha`
   (0 when there is none). Start the run with
   `gh workflow run ci.yml --ref <branch>` (CI runs only when started,
   decision-39) and take its id from the run URL that command prints.
   With no URL, take the run in that same list whose `databaseId` is
   larger than the one noted and whose `headSha` equals the head. Wait
   with `gh run watch <id> --exit-status` (in the background when it may
   outlast the shell's time limit) and read the result with
   `gh run view <id> --json headSha,status,conclusion,attempt,jobs`. The gate
   holds when `headSha` equals the head, `conclusion` is `success`, every
   job is green, and the jobs are all of `server`, `web`, `e2e`, `board`,
   `tooling`, `video`, `images-arm64` and `images-amd64` (the two legs of
   the `images` matrix, named by `name:` in `ci.yml` so the gate can name
   them; a pull request that drops or renames
   one of them is judged with that named, not by a smaller run). The
   hosted `images-arm64` and `images-amd64` jobs are part of the run, so
   they are the proof that the Docker images build on both platforms. Otherwise:
   - A failed job: read its log with `gh run view <id> --log-failed`
     before anything else. If the failure is a test already ticketed as
     flaky, rerun the failed jobs once with `gh run rerun <id> --failed`
     and judge the run only once its `attempt` has gone up; record the
     rerun on the pull request. A second failure means new code. Any
     other failure is new code: it goes through the review loop
     (section 6, step 2) and back to the founder as uncommitted work
     (section 7) before it merges.
   - A push after the run makes it stale: start a new run on the new head.
   - A cancelled run proves nothing: start a new one, once.
   - Every wait here has one limit: when a list, a watch or a rerun has
     not produced a run to judge after 3 tries about 10 seconds apart, or
     a command fails (a non zero exit from `gh run watch --exit-status` is
     not by itself a command failure: judge the run with `gh run view`,
     and while its `status` is not `completed` the watch has not produced
     a run to judge), or the run ends in any other way (a second cancel, `startup_failure`,
     `timed_out`, `action_required`), the gate fails and the founder gets
     the run id and what happened.

   When the gate holds, merge with
   `gh pr merge <n> --merge --match-head-commit <headSha>`. End every
   merge, this one and the board push in step 3, by confirming the landed
   commit is on `origin/main` and running
   `bash .claude/skills/lls-ticket/ff-main.sh`, which fast forwards
   the main checkout and refuses when it is dirty or not on `main`.
2. On a board branch, run
   `backlog task edit <id> -s Done --final-summary "PR #n, landed as <sha>"`.
3. Once `node .github/scripts/board-check.mjs` passes in the board
   worktree with `git status --short` empty, push it straight to main with
   `git push origin HEAD:main` (doc-1 rule 3), then run
   `bash .claude/skills/lls-ticket/ff-main.sh`.
4. Remove the worktrees and branches.
5. Run `bash .claude/bin/sweep.sh` from the main checkout (or
   `bash .claude/bin/sweep.sh --repo PATH` for that clone). Do not report
   the session closed until it exits 0. When a row is not clean, clear it
   before you run the sweep again:
   - **lanes**: remove worktrees whose branch is already on `origin/main`
     (`git worktree remove`, then delete the branch).
   - **branches**: delete local or remote branches that are fully merged into
     `origin/main` apart from `main`.
   - **previews**: run `deploy/preview.sh stop --port PORT` or
     `deploy/preview.sh stop --folder FOLDER` for each running or orphaned
     line from `deploy/preview.sh list`.
   - **listeners**: a process still listens on the campus port or the
     server port (the next one) of one of this clone's previews; stop that
     preview as above, or end the process the row names (pid and command).
   - **databases**: a report. Remove only a database you created and know
     is your own (`db drop` with `DATABASE_URL` naming the `lls_preview_`
     database you started). Report any other leftover to the founder
     instead of dropping it, and do not wait for the row to be clean when
     the leftovers are not yours.
   - **memory**: rewrite `MEMORY.md` under 150 lines and shrink or remove
     memory files larger than 16 KiB (rewrite handover, do not append).
6. Update the handover memory.
