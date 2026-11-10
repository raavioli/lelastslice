---
id: doc-1
title: 'Board rules: how this board is written and how its changes land'
type: guide
created_date: '2026-11-10 05:08'
---

## What this board is

The Le Last Slice board holds every ticket for this repo, and only this repo.
It is a Backlog.md 1.50.1 board in `backlog/`, with ticket ids `LLS-n`.
The isogridz wiki board is for wiki work only (founder ruling 2026-11-07,
wiki commit 808cbe0e, which removed this repo's TASK-289 from it).

The design copies the isogridz wiki board: the same statuses (To Do, In
Progress, Parked, Done), the same types, the same ticket shape and the same
landing pattern, `board/` branch pull requests. Its Definition of Done is
this repo's own, in `backlog/config.yml`.

## The rules

1. **Write through the CLI.** Create, edit, claim and finish tickets with the
   `backlog` command, never by hand. The one exception is a document body:
   `backlog doc create` takes no content, so a doc's body is written by hand
   below the frontmatter the CLI made.
2. **A board write happens on a `board/` branch.** Make it in a worktree at
   `.claude/worktrees/board-<slug>` on a branch `board/<slug>`, then push it
   and open its pull request in the same session. Never write the board in
   the main checkout: this repo never commits to `main`.
3. **A board only pull request is merged by Claude.** A pull request that
   changes only files under `backlog/` is merged by Claude as soon as CI
   passes, without asking (founder ruling 2026-11-10). A pull request that
   changes any other path waits for the founder's "merge and push". Bound,
   proposed with this doc for the founder to accept: a change to this doc or
   to `definition_of_done` in `backlog/config.yml` changes the rules, so it
   is shown to the founder before it is committed.
4. **Claim before work, and land the claim first.** Fetch `origin/main` and
   read the ticket's status there. If it is free, run
   `backlog task edit LLS-n -s "In Progress" -a @claude` on a `board/` branch
   and merge that pull request before the work starts, so every other
   session sees the claim on `main`.
5. **A ticket comes first.** Code work needs a ticket before its first edit.
   At creation a ticket holds intent and acceptance criteria only. The
   session that picks it up asks its questions, writes the plan, and has the
   plan approved by the founder before any code.
6. **One ticket, one session, one pull request.** Work too big for that is
   split into subtasks with `--parent`.
7. **Close with the evidence.** The final summary names the pull request and
   the commit it landed as. Setting the ticket to Done may ride in the code
   pull request; that pull request then waits for the founder like any other.
8. **The founder's open questions live here.** Anything that needs the
   founder and is not a pull request review becomes a ticket labelled
   `founder`, never a chat question that ends with the session.
9. **Ideas start as drafts.** An idea nobody has accepted yet is a
   `backlog draft create`; it is promoted to a ticket when the founder
   accepts it.
10. **Done tickets are swept.** `backlog cleanup` moves Done tickets to
    `backlog/completed/`, as its own board pull request.
11. **The CLI stays off git.** `auto_commit` and `bypass_git_hooks` stay
    false, and no MCP integration is wired.

## What enforces these today

**The board check.** The `board` job in `.github/workflows/ci.yml` runs on
every pull request and every push to `main` (founder request 2026-11-10).
It runs `.github/scripts/board-check.mjs`, which fails when:

1. a board file breaks markdownlint;
2. `backlog doctor` finds a duplicate id;
3. a ticket has a status `backlog/config.yml` does not list;
4. a dependency or parent names a ticket that is not on the board.

The CLI and its doctor accept checks 3 and 4, so the board check is the only
thing that catches them. `.github/scripts/board-check.test.sh` proves each
failure, and the same job runs it first. The check lives outside
`backlog/`, so a change to it waits for the founder under rule 3.

**The commit gate.** `.claude/hooks/md-commit-gate.sh` lints the board
files Claude commits, with the gaps LLS-5.1 lists.

**What is still prose.** Rules 1 to 11 themselves. CI also cannot block a
merge: GitHub refuses branch protection on this private repo on the free
plan (measured 2026-11-10, HTTP 403). So "green CI" in rule 3 holds only
because Claude checks it before merging. Nothing guards `main` locally
either, since there are no git hooks. A guard on `main`, and a check that a
`board/` pull request touches only `backlog/`, are LLS-7.

## What was left out of the isogridz design

The vault gate and its ledger, the vault entry per ticket, the Kubernetes
and Kyverno items in its Definition of Done, the PMO coordinator and its
departments, quarterly milestones and spec-kit. None of them exists in this
repo.
