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

Fetch and fast forward the main checkout: `git fetch origin`, confirm
`git branch --show-current` there prints `main`, then
`git merge --ff-only origin/main` in it. If `ci-local` has warned that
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
3. Commit the `backlog/` path only, push, and open the pull request.
4. When CI is green, merge it (doc-1 rule 3), confirm the merge is on
   `origin/main`, and remove the worktree and both branches.

## 3. Ready

Run the `ready-done` skill for the Definition of Ready. Research first,
then ask the founder every open question, one decision per turn, with
AskUserQuestion. Subagents cannot ask; questions stay in this thread.

## 4. Plan, and stop

Write the plan: the failing tests first, the files to change, and the
checks that prove it. Put it to the founder and wait. No code before the
plan is approved.

## 5. Build, test first

1. Make the worktree `.claude/worktrees/<id>-<slug>` on branch
   `<prefix>/<id>-<slug>` from `origin/main`. The prefix is feat, fix,
   docs or chore.
2. Record the approved plan on the ticket the way every board write
   lands (doc-1 rules 2 and 3): `backlog task edit <id> --plan "..."` on
   a `board/<id>-plan` branch, merged on green CI.
3. Delegate with the model named:
   - code to `lls-implementer` (sonnet), passing the worktree path;
   - story to `lls-story-drafter` (fable);
   - maths and facts to Opus;
   - test runs to `lls-test-runner` (haiku).

   Agents do not commit.
4. Every change starts with a failing test, seen to fail for the right
   reason. Every new rule gets a negative control.

## 6. Verify

1. Run the `ci-local` skill: every step must pass.
2. Run `lls-reviewer` on the diff, fix, and run it again until a pass
   finds nothing new.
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

1. Merge, and confirm the merge commit is on `origin/main`.
2. On a board branch, run
   `backlog task edit <id> -s Done --final-summary "PR #n, landed as <sha>"`.
3. Merge that board pull request on green CI.
4. Remove the worktrees and branches.
5. Update the handover memory.
