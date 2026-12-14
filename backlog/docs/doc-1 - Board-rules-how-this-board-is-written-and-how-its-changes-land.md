---
id: doc-1
title: 'Board rules: how this board is written and how its changes land'
type: guide
created_date: '2026-11-10 05:08'
---

## What this board is

The Le Last Slice board holds every ticket for this repo, and only this repo.
It is a Backlog.md 1.57.4 board in `backlog/`, with ticket ids `LLS-n`.
The isogridz wiki board is for wiki work only (founder ruling 2026-11-07,
wiki commit 808cbe0e, which removed this repo's TASK-289 from it).

It holds code tickets (founder ruling 2026-11-11) and course content
tickets (founder ruling 2026-11-25, LLS-60). A ticket is code when its
work changes files that have a test, in one of five areas: `web`,
`server`, `deploy`, `packages` or `tooling` (CI, scripts and hooks). A
course content ticket is work on a course under `courses/` and carries
the sixth area label, `content`; the content itself still lives in its
course folder, and so does each episode's `ticket.json` of verified
facts, which is not a board ticket. Every open ticket carries at least one
of those six area labels; an epic that only groups subtasks is exempt.
Founder decisions, reviews and process work are not tickets (rules 8 and
12), and no open ticket carries the `founder`, `decision` or `review`
label.

The design copies the isogridz wiki board: the same statuses (To Do, In
Progress, Parked, Done), the same types, the same ticket shape and the same
landing pattern, a `board/` branch, which here lands by a direct push to
`main` (rule 3) rather than a pull request. Its Definition of Done is
this repo's own, in `backlog/config.yml`.

## The rules

1. **Write through the CLI.** Create, edit, claim and finish tickets with the
   `backlog` command, never by hand. The one exception is a document or
   decision body: `backlog doc create` and `backlog decision create` take no
   content, so the body is written by hand below the frontmatter the CLI
   made.
2. **A board write happens on a `board/` branch.** Make it in a worktree at
   `.claude/worktrees/board-<slug>` on a branch `board/<slug>` from
   `origin/main`, commit it there, and land it in the same session. Never
   write the board in the main checkout.
3. **A board change lands by a direct push to `main`, with no pull
   request** (founder ruling 2026-12-02, decision-33 item 5; LLS-66). Push
   the branch's commit with `git push origin HEAD:main`. The `pre-push` hook
   (`.githooks/pre-push`) lets it through only when it is a fast forward of
   `origin/main`, every changed path is docs or board, and markdownlint and
   `node .github/scripts/board-check.mjs` pass on the pushed commit; it
   refuses anything else, and code keeps its pull request. A claim or a
   close (rules 4 and 7) Claude pushes as soon as the board check passes,
   without asking (founder ruling 2026-11-10). Any other board change, and
   any change to `definition_of_done` in `backlog/config.yml`, is shown to
   the founder uncommitted and pushed on the founder's word. The plan
   record (`lls-ticket` section 5), whose text the founder approved at the
   plan gate, counts as approved. A change to
   this doc, or to anything under `backlog/docs/`, lands by pull request:
   the hook refuses it, since the scope map files those docs under tooling
   too. If the hook refuses a push as not a fast forward, rebase the
   `board/` branch on a fresh `origin/main`, run the board check again, and
   push again.
4. **Claim before work, and land the claim first.** Fetch `origin/main` and
   read the ticket's status there. If it is free, run
   `backlog task edit LLS-n -s "In Progress" -a @claude` on a `board/` branch
   and push it to `main` (rule 3) before the work starts, so every other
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
8. **The founder's open questions are decision records.** Anything that
   needs the founder and is not a pull request review becomes a
   `backlog decision create` record in `backlog/decisions/`, status
   `proposed`, never a chat question that ends with the session. When the
   founder chooses, Claude writes the choice into its Decision section and
   sets its `status` to `accepted`, on a `board/` branch, with
   `backlog decision edit <id> -s accepted` (Backlog.md 1.54 added it). A code
   ticket that waits on one names its decision id in its
   notes.
9. **Ideas start as drafts.** An idea nobody has accepted yet is a
   `backlog draft create`; it is promoted to a ticket when the founder
   accepts it.
10. **Done tickets are swept.** `backlog cleanup` moves Done tickets to
    `backlog/archive/tasks/` (Backlog.md 1.54 replaced `backlog/completed/`; old
    files there stay readable), as its own board push (rule 3).
11. **The CLI stays off git.** `auto_commit` and `bypass_git_hooks` stay
    false, and no MCP integration is wired.
12. **Reviews and process are not tickets.** Review is the last step of
    every code ticket's Definition of Done. A whole repo review pass runs on
    `main`, records what it read in doc-4, and turns each finding into a bug
    ticket. A process change with no code is a decision record (rule 8).

## What enforces these today

**The board check.** The `board` job in `.github/workflows/ci.yml` runs
only when a person starts the workflow by hand: `workflow_dispatch` is the
only trigger in `ci.yml` (LLS-18.1). The founder's request of 2026-11-10 was
every pull request and every push to `main`; that is not what runs today.
Since decision-39 (LLS-95), a dispatched run uses the GitHub hosted
`ubuntu-24.04-arm` runner; the self hosted runner is retired. The same
check also runs locally: the `pre-push` hook runs it on every board push to
`main` (rule 3).
It runs `.github/scripts/board-check.mjs`, which fails when:

1. a board file breaks markdownlint;
2. `backlog doctor` finds a problem, such as a duplicate id;
3. a ticket has a status `backlog/config.yml` does not list;
4. a dependency or parent names a ticket that is not on the board;
5. an open ticket that is not an epic has none of the six area labels;
6. an open ticket carries the `founder`, `decision` or `review` label;
7. `backlog/config.yml` cannot be read, or its statuses line is not JSON
    (a missing config is also caught by backlog itself).

The backlog CLI refuses some of problems 3 and 4 when it writes a ticket,
but not on every route, and its task list and its doctor accept a board file
that has them; nothing in the CLI checks labels. Once one of problems 3 to 6
is in a board file, the board check is the only thing that catches it
(measured 2026-11-27 with Backlog.md 1.57.4, LLS-60).
`.github/scripts/board-check.test.sh` proves each failure, and the same job
runs it first. The `board` job also runs `.github/scripts/board-scope.sh`
and its test, which fail when a `board/` branch changes a path outside
`backlog/` (LLS-7); that runs only in the manual CI, never on a direct
push, where the `pre-push` hook judges the paths instead. Both checks live in
`.github/scripts/`, which is code, so a change to them goes by pull request.

**The commit gate.** The git hooks `.githooks/pre-commit` and
`.githooks/pre-merge-commit` (LLS-5.1) lint the Markdown a commit carries,
including board files, against the index git is committing. They cover
`git commit` in all its forms and merge commits, except that
`git commit --no-verify` (or `-n`) skips pre-commit and
`git merge --no-verify` skips pre-merge-commit; the working rules forbid
both. A commit that
adds lint errors, or that markdownlint-cli2 cannot lint, or whose lint
reports 0 files, or no Linting line on an exit of 0 or 1, is refused. The
wrapper's own refusals exit 3, and the hook refuses on that before it
counts MD lines. Any other status is the linter's own (v0.24.0 exits 2
for an unparseable config) and that message reaches the committer.
`git rebase`,
`git am`, `git cherry-pick` and `git revert` commit without running
pre-commit, so they are not gated locally; the CI tooling job, which lints
every tracked Markdown file, is the backstop. `bash .githooks/arm.sh` arms the
hooks.

**The main guard.** Two git hooks in `.githooks/` (LLS-15).
`bash .githooks/arm.sh` copies them into git's default hooks folder in the
clone's shared git folder, once per clone and again when they change, so
removing a worktree or moving the clone cannot disarm them. It also copies
`.github/scripts/lint-markdown.sh` beside those hooks, and fails when that
wrapper is missing. It keeps a hook
of the same name that is not ours as `<name>.pre-lls`, refuses to replace a
second one, and fails if any `core.hooksPath`, even an empty one, would
stop the hooks running in any worktree of the clone.

- `reference-transaction` refuses any move of the local `main` except to
  the commit of the remote `main` it tracks (`origin` unless
  `branch.main.remote` says otherwise), so a fork's `main` is refused.
  Deletes are allowed, because `gc` deletes the loose copy of `main` and
  refusing a rename onto `main` would lose the renamed branch.
- `pre-push` judges every push that changes `main` on any remote. It
  refuses a delete, a push that is not a fast forward, and any changed path
  that the scope map on `main` does not file as docs or board only, or that
  neither ends in `.md` nor sits under `backlog/`. It also refuses a change
  to a markdownlint config or a `.gitattributes`, a path holding a newline,
  and a Markdown path that is not a regular file; then it runs markdownlint and the
  board check on an extract of the pushed commit. A push that passes all of
  this lands, and that is how docs and board reach `main` (rule 3).

Git runs them whatever porcelain command or wrapper started the change.
What still gets past, or is refused:

- a `core.hooksPath` set after arming, including `-c core.hooksPath=` for
  one command, gets past both; `--no-verify` and the plumbing command
  `git send-pack` get past `pre-push`. `ci-local` warns about a lasting
  `core.hooksPath` in the worktree it runs in;
- the local `main` can move unseen by renaming or copying a branch onto
  it, by deleting it and recreating it the same way, or by rewriting a
  remote copy of `main` by hand and fast forwarding to it. `pre-push`
  judges each push of that `main` like any other: only docs and board
  pass;
- a clone where `arm.sh` was never run. `ci-local` warns when the hooks
  are not armed, or the armed copies are stale. When the main checkout has
  `.github/scripts/lint-markdown.sh`, `ci-local` also warns when the armed
  copy of that wrapper is missing, not executable, or different from the
  main checkout's copy. A checkout that predates the wrapper is not warned
  about it, because `arm.sh` cannot copy a file the checkout does not have;
- `git fetch origin main:main`, and a fast forward from a bare URL, are
  refused: run `git fetch`, then a fast forward to the remote `main`.

**What is still prose.** Rules 1 to 11 themselves. CI also cannot block a
merge: GitHub refuses branch protection on this private repo on the free
plan (measured 2026-11-10, HTTP 403). So the board check on a board push
holds only because the armed `pre-push` hook runs it, and a code pull request
is green only because Claude merges it only on a green hosted CI run at its
exact head (decision-41).

## A content pull request and campus.json

A content branch, one whose name starts with `content/`, may change
`courses/campus.json` only by adding its own new course slug to the
`courses` list of a school that already exists (decision 26). The name is
the short branch name. `content-foo`, `Content/x` and
`refs/heads/content/x` do not start with `content/`, so they are not
content branches. The guard does not strip a `refs/heads/` prefix.

`GITHUB_REF_NAME` is the short branch or tag name that triggered the run
(the branch name for a `workflow_dispatch` run). On a `pull_request` run
only, `GITHUB_REF_NAME` is `<pr_number>/merge`. `GITHUB_HEAD_REF` is set
only on `pull_request` and `pull_request_target` events, and is the pull
request source branch. The ci.yml step and the `ci-local` step prefer
`GITHUB_HEAD_REF` when it is set and fall back to `GITHUB_REF_NAME`, so a
value such as `12/merge` is never used as the branch name.

Its own course is a `courses/<slug>/course.json` directly in that folder
(not a file under a further subfolder) that the change adds. The file is
absent at the merge base, and it is also absent at the tip of the base
ref, so a file another lane already added on the base is not its own even
when this branch adds an identical copy. The slug is listed once in the
whole file. Listing it twice in one school, or once in each of two
schools, is refused.

The base `courses/campus.json` is the file at the merge base of the base
ref and the head, the same merge base `board-scope.sh` uses, not the tip
of the base ref. A course another lane added on the base after this
branch was cut stays on the base and is not charged to this branch. For
every school, the courses list on the head with this branch's own added
slugs removed must equal that merge base list, and the rest of the file
must be deeply equal. A new or removed school, a changed school slug,
title, slot or other school field, a reordered schools list, a removed
or reordered course, a `formatVersion` change, any other top level field,
a file that is not JSON, a deleted campus file, a head with no merge
base, and a slug this branch does not own are refused. When
`git rev-parse --is-shallow-repository` prints true, that no merge base
message also says `(shallow clone; fetch full history)`. The exit stays 2.

`.github/scripts/campus-guard.mjs` enforces this in the board job of
`.github/workflows/ci.yml`. CI starts when a person starts it
(`workflow_dispatch`), and then `GITHUB_REF_NAME` is that branch. On a
`pull_request` run only, `GITHUB_REF_NAME` is `<pr_number>/merge`. The
step uses `GITHUB_HEAD_REF` when that variable is set. The base is
`origin/$GITHUB_BASE_REF` when `GITHUB_BASE_REF` is set, and otherwise
`origin/main`. A local `ci-local` run checks the working tree of the
current branch against the merge base with `origin/main`, and an
untracked `courses/<slug>/course.json` counts as added. A course file
that git ignores does not. A branch that does not start with `content/`
is not checked: the guard prints that it skipped that branch, and a
platform pull request may change `courses/campus.json` freely. That
decision is made before the guard looks for a repository, so a run
outside a repository on such a branch is skipped the same way. A
`content/` branch run outside a repository is an error. When the branch
is checked, the guard changes to the repository root, the output of
`git rev-parse --show-toplevel`, so a run from a subfolder reads the
same paths.

## What was left out of the isogridz design

The vault gate and its ledger, the vault entry per ticket, the Kubernetes
and Kyverno items in its Definition of Done, the PMO coordinator and its
departments, quarterly milestones and spec-kit. None of them exists in this
repo.
