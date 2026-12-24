# Le Last Slice

A university on one app for the web, desktop and phones, hosting many
courses, each in its own folder under `courses/`. The approved plan is
[docs/architecture.md](docs/architecture.md): layout, stack, course format
and the order of slices. Read it before changing the structure.

## Layout

```text
apps/web                  the one front end (TypeScript)
apps/shell                Tauri 2 project that wraps apps/web for macOS,
                          Windows, Linux, iOS and Android
server/                   Rust: axum API, yrs sync, SeaORM with Postgres
packages/course-format    the course contract: JSON schemas, validator, tests
packages/studio           the drafting pipeline
courses/<slug>            one course: plan, story guide, rules, episodes
courses/university        shared by every course: the university legend
brand/                    the Le Last Slice kit (to be reworked)
deploy/                   Dockerfiles, local compose; Kubernetes later
docs/
```

TypeScript packages share one pnpm workspace; Rust crates share one cargo
workspace.

## How work lands

- Code goes on a branch and lands by pull request, where CI and the tests
  run; never commit code to `main`.
- Docs and board changes land on `main` by a direct fast forward push once
  the founder approves them uncommitted; a ticket claim or close Claude
  pushes as soon as the board check passes (doc-1 rule 3). Docs and board
  means Markdown at the root, under `docs/`, and under `brand/` apart from
  `brand/illustrations/kit/`, and `backlog/` apart from `backlog/docs/`.
  Everything else goes by pull request, `backlog/docs/`, course content and
  `.claude/` included. The `.githooks/pre-push` hook refuses any push to
  `main` that carries another path, is not a fast forward, or fails
  markdownlint or the board check.
- The founder never runs git. Branching, committing, pushing, opening the
  PR and merging it after approval are Claude's job.
- Stage explicit paths only; never `git add -A` or `git add .`.

## Quality first

- Fable designs each episode and writes its details: the story, its
  analogies and the realism of its world, drawn from the whole pizza
  business as real chains run it (kitchen, pantry, suppliers, counter,
  phone and app orders, delivery, customers, head office). A picture the
  business never really performs is not enough.
- The founder reviews an episode's story before its notes, figures or video
  are made.
- The right model for each job (decision-46): Fable writes each ticket's
  spec in advance on the board, as concise build instructions, and reviews
  all the work before the founder reads it. The build goes to the model
  that fits the job, not the cheapest one (Cursor's Composer or Grok,
  Sonnet, Haiku, or Opus), and moves up a tier only after it fails at its
  level. Learner facing UI too, through the `lls-ui-builder` agent.
- Opus drafts and reviews the maths, the fact tickets and every
  correctness check, and reviews all course content before it lands.
- Never trade clarity or correctness for cost.

## Testing

- TDD, always: every change starts with a failing test, run and seen to
  fail for the right reason, then the code that makes it pass.
- A bug fix starts with a test that reproduces the bug.
- Every new rule gets a negative control: break it, see its test fail,
  restore it, see it pass.
- Nothing is done until the unit tests, typecheck, build and the browser
  suite (Playwright, where one exists) all pass.

## Rust

- Rust follows docs/rust-practices.md (Canonical and Apollo best practices);
  the workspace lints in the root Cargo.toml enforce what can be enforced.

## Courses

- A course folder holds content only: its plan, story guide, rules, tickets
  and finished episodes. It can carry its own `CLAUDE.md` for rules that
  apply to that course alone.
- Facts come from the course's cited sources plus primary sources, written
  in our own words.
- An episode is drafted in its ticket's lane from the first draft,
  uncommitted, so every stage shows in Source Control; scratch/ holds only
  working notes (briefs, reviews, fix lists, ledgers), never the episode's
  own files.

## Writing

- Prose is ASCII with no dash glyphs: no em dash, no en dash, and no hyphen
  joining two words in a sentence.
- Markdown passes `markdownlint-cli2` with the root `.markdownlint.jsonc`,
  plus a folder's own config where one exists. A step given files fails
  when the linter reports `Linting: 0 files`, and says so. CI,
  ci-local and pre-commit share that check.
  The git hooks `.githooks/pre-commit` and `.githooks/pre-merge-commit`
  refuse a commit or a merge that adds lint errors; arm them with
  `bash .githooks/arm.sh` and test them with
  `bash .githooks/pre-commit.test.sh`. Rebase, cherry-pick, revert,
  `git am` and `--no-verify` skip them; the CI Markdown lint is the
  backstop.

## Learning log

- Log every break and every approach that proved good with the
  `lls-learning-log` skill, into `docs/learning-log/`; never the global
  `learning-log` skill or an isogridz wiki clone in this repo.
