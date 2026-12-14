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

1. Run the `ci-local` skill: it runs only the step groups that
   `.claude/skills/ci-local/ci-scope.sh` maps the changed paths to
   (LLS-22), and every step it runs must pass. Nothing runs the full CI
   unless the map calls for it (founder 2026-12-01).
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

1. Run the `ci-local` skill (not `ci-local.sh` bare, so its final step
   runs too) in the pull request's worktree with `git status --short`
   empty, at the head commit the merge is pinned to with
   `--match-head-commit`. It runs only the steps the changed paths can
   affect (section 6, step 1). Exit 0 is the only `ci-local` result that
   allows a merge, and a pull request touching the image paths below must
   also prove the images build, unless it changes only docs, board files
   or course content. The other results:
   - Exit 2 (services down, or a wrong tool version): fix the environment
     per step 2 of `.claude/skills/ci-local/SKILL.md` and rerun. The
     approved code is unchanged, so the merge goes ahead once it exits 0.
   - Exit 1 (a step failed): do not merge. The fix is new code. It goes
     through the review loop (section 6, step 2) and back to the founder
     as uncommitted work (section 7) before it merges. If the failing
     step is a test already ticketed as flaky, rerun the `ci-local`
     skill once and record the rerun in the pull request; a second
     failure means new code.
   - Any other code (124, 130, 137, 143, a killed or interrupted run):
     rerun, and draw no conclusion from it.
   - `ci-local` cannot prove the Docker images build: it never runs the
     `images` job, nor the root only `playwright install --with-deps`.
     A pull request that changes anything the images depend on must prove
     they build before it merges, unless it changes only docs, board files
     or course content. Those paths are `Cargo.toml`,
     `Cargo.lock`, `package.json`, `pnpm-lock.yaml`,
     `pnpm-workspace.yaml`, `server/`, `apps/web/`,
     `packages/course-format/`, `courses/`, `deploy/nginx.conf`, the
     Dockerfiles in `deploy/`, `/.dockerignore`, and the `images` job of
     `.github/workflows/ci.yml` itself. Until the merge train of LLS-18.2
     exists, either of these counts, and (a) comes first because the
     founder has asked for no GitHub CI runs for now:
     - (a) Build both images on the Colima testdb VM, from the pull
       request's worktree root with `git status --short` empty, with the
       context and arguments of the `images` job (context `.`, no build
       arguments, no push):
       `docker --context colima-testdb build -f deploy/server.Dockerfile .`
       and
       `docker --context colima-testdb build -f deploy/web.Dockerfile .`
       Both must exit 0.
     - (b) A started CI run. Once this change is on main, ci.yml runs
       only when started, so `gh workflow enable ci.yml` is safe. Then
       `gh workflow run ci.yml --ref <branch>`, and merge only when that
       run is green.

   When step 1 allows it (exit 0, and a proven image build where one is
   required), merge. End every merge, this one and the board push in step
   3, by confirming the landed commit is on `origin/main` and running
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
