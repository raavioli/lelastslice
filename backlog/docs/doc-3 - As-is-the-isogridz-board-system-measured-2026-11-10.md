---
id: doc-3
title: 'As is: the isogridz board system, measured 2026-11-10'
type: specification
created_date: '2026-11-10 05:18'
---

## How to read this

The design this board copies, recorded as it stood on 2026-11-10. Each
section says how it was established: **measured** means the main session
read the file or ran the command; **agent read** means a research agent
read it and the main session did not re-read it.

## 1. Where it lives

| Part | Path |
| --- | --- |
| The board | `/Users/luceferin/dev/projects/isogridz-stack/isogridz-wiki/backlog/` |
| Agent instructions | `/Users/luceferin/dev/projects/isogridz-stack/isogridz/AGENTS.md`, in the product repo; the wiki has no AGENTS.md |
| Product repo rules | `/Users/luceferin/dev/projects/isogridz-stack/isogridz/.claude/CLAUDE.md`, sections "Board process" and "Development workflow" |
| Wiki rules | `/Users/luceferin/dev/projects/isogridz-stack/isogridz-wiki/CLAUDE.md` |
| Board process docs | `backlog/docs/` in the wiki: doc-2, doc-3, doc-7, doc-10 |

The board moved from the product repo to the wiki on 2026-10-16 (TASK-231).
Measured.

## 2. Tooling and config

Backlog.md CLI 1.50.1 at `/opt/homebrew/bin/backlog`, configured by
`backlog/config.yml`. Measured:

- Statuses: To Do, In Progress, Parked, Done. Parked is custom.
- Types: initiative, epic, feature, story, plus the six Backlog.md defaults.
- `task_prefix: task`, so ids are TASK-n and subtasks TASK-n.m, nested to
  four levels.
- `auto_commit: false`, `bypass_git_hooks: false`,
  `check_active_branches: true` over 30 days.
- `definition_of_done`: 8 items, copied into every new ticket by the CLI.
  They cover TDD, a demo on Podman and k3d, the Kyverno admission gate,
  founder review, a vault entry, a clean session end, reproducibility and
  the docs set.
- The Backlog.md MCP server is deliberately not wired (doc-2).

## 3. Layout and ticket shape

Agent read:

- `tasks/` holds 255 files, `completed/` 54, `drafts/` 2,
  `decisions/` 11, `docs/` 11, `milestones/` 7, and `archive/` is empty.
- File names are `task-<id> - <Title>.md`.
- Frontmatter: id, title, status, assignee, created_date, labels,
  milestone, dependencies, parent_task_id, priority, ordinal, references,
  type.
- Body sections are managed by the CLI: Description, Acceptance Criteria
  as `- [ ] #n`, Implementation Plan, Definition of Done, Implementation
  Notes, Final Summary.
- Decisions carry a status the founder flips from proposed to accepted or
  rejected.

## 4. Lifecycle

Agent read, from doc-10 and doc-2:

1. An idea is captured as a draft.
2. It is routed, then reviewed for its blast radius.
3. A decision record is proposed.
4. Only an accepted decision is promoted to a task.
5. The task gets a milestone and an owner.
6. A claim sets it to In Progress.
7. The plan follows a question round and is approved before code.
8. The work lands as one pull request.
9. `backlog cleanup` moves Done tasks to `completed/`.

## 5. The instruction files

**AGENTS.md** (41 lines, measured) has two parts.

The first is the generated Backlog.md block at instruction schema 1.50.1:

- run `backlog instructions overview` before every request;
- read the task creation, execution and finalization guides before each
  of those acts;
- never edit board markdown by hand.

The second is the five isogridz process gates, adopted 2026-08-28:

1. A question round before the plan, and the plan approved before code.
2. The final summary names the pull request and the landing commit.
3. What the work taught is written back into the governing spec.
4. One ticket, one context window, one pull request.
5. A success ledger row in doc-3 at close.

**Product repo CLAUDE.md**, "Board process" (measured):

- `backlog/` must not return to the product repo.
- No tool may write CLAUDE.md or AGENTS.md (ruling 2026-08-19); hand
  written pointers are allowed.
- The AGENTS.md version marker is the instruction schema, not the
  installed CLI.
- Where the Definition of Done reaches a product repo agent is an open
  question.

**Product repo CLAUDE.md**, "Development workflow" (measured):

- Board first: a ticket before the branch.
- Branches are named from the ticket.
- No direct commits to main, enforced by hooks.

**Wiki CLAUDE.md** (measured): only the Definition of Done vault entry
item touches the board.

## 6. Rules, and what enforces each

| Rule | Source | Enforced by |
| --- | --- | --- |
| Board read and written only through the CLI | AGENTS.md; doc-2 rule 5 | Nothing |
| Board writes in the wiki main checkout, or a `board/` worktree and pull request in the same session when another session holds main | doc-7 and its two amendments | Nothing |
| Ticket holds intent; question round; plan approved before code | AGENTS.md gate 1; doc-2 | Nothing |
| One ticket, one context window, one pull request | AGENTS.md gate 4; doc-2 | Nothing |
| Final summary names the pull request and landing commit | AGENTS.md gate 2 | Partly: a product repo session close script |
| Spec writeback; ledger row | AGENTS.md gates 3 and 5 | Nothing |
| Definition of Done | config.yml | The CLI inserts it; ticking is by hand |
| Draft before task; decisions as records; WIP cap of 3 | doc-10 | Nothing; the cap is configured nowhere |
| Duplicate ids | doc-10 | `backlog doctor`, run by hand |
| Auto commit and hook bypass off, no MCP, no app code imports Backlog.md | doc-2 | `scripts/fitness/backlog-firewall.mjs` in the product repo |
| `backlog/` never returns to the product repo | product CLAUDE.md | `scripts/fitness/board-reintroduction.mjs` |
| Vault pages naming a TASK must resolve to a real ticket | wiki gate scripts | The vault gate on pre-push |
| No commit to main, no move of main | product and wiki CLAUDE.md | Git hooks, section 7 |

Of 13 rules, 2 are fully enforced by the wiki itself (the vault gate and
the main guard) and 3 by product repo scripts, one of them only partly. Board content (status,
claims, the Definition of Done) is policed by nothing. The rule sources
were agent read; the enforcement column was measured for the hooks and
both product repo scripts.

## 7. Hooks

Measured. The wiki arms `.githooks/` through `core.hooksPath` at
`.git/isogridz-hooks`; the armed copies match the tracked ones.

- `pre-commit` refuses a commit on main.
- `reference-transaction` refuses any move of main, including a fast
  forward. Its override variable announces itself and is never silent.
- `pre-push` runs `scripts/gate/vault_gate.sh`; it is the only hook that
  refuses on content.

The product repo has 6 hooks plus `lib.sh` in `.githooks/`. Its CLAUDE.md
says they carry the same main guard and a push lane classifier; that is
read from the CLAUDE.md, not from the hooks. No hook in `~/.claude/hooks` concerns the board.

## 8. Landing mechanics

Measured: the four latest board commits on the wiki reached main through
`board/` branch pull requests (#251, #252, #254, #255), not through the
main checkout. So the exception in doc-7 is how the board actually lands.

Agent read: `scripts/lane/land.py`, run from a linked worktree after the
founder's review, does the following:

1. Runs the vault gate.
2. Checks the changed path count against `--expect`.
3. Stages exact paths, commits, pushes and opens the pull request.
4. With `--merge`, on the founder's word, merges and verifies the merge
   reached `origin/main`.
5. Removes the worktree and both branches.

## 9. Defects found in the as is system

Measured, and left for the isogridz board because that repo is not this
board's to edit:

1. The product CLAUDE.md says "The CLI resolves the board in the wiki". Run
   from the product repo root, `backlog task view TASK-288` returns "No
   Backlog.md project found"; the same command from the wiki finds it.
2. `board-reintroduction.mjs` is on the product repo's `origin/main`
   (9d6d803) but not in its local checkout, whose main (f0d09c9) is behind.
3. Agent read: 188 of 190 board files fail markdownlint line length
   (draft-2, open since 2026-10-16).

## 10. What this board copies, and what it does not yet have

**Copied:**

- the statuses, types and ticket shape;
- `board/` branch pull requests;
- the CLI only rule;
- drafts, and `backlog cleanup`.

**Left out:**

- the vault gate;
- vault entries;
- Kubernetes and Kyverno;
- the PMO coordinator;
- quarterly milestones;
- spec-kit.

**Not yet here:**

- an AGENTS.md with the Backlog.md block and the process gates;
- a board section in CLAUDE.md;
- a guard on main (LLS-7);
- a success ledger.

LLS-13 tracks them.
