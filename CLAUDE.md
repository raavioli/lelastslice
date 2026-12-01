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

- Every change goes on a branch and lands by pull request; never commit to
  `main`.
- The founder never runs git. Branching, committing, pushing, opening the
  PR and merging it after approval are Claude's job.
- Stage explicit paths only; never `git add -A` or `git add .`.

## Quality first

- Fable drafts the story and its kitchen analogies.
- Fable builds the UI: every change to what the learner sees or does
  (pages, components, layout, styles, wording, accessibility), through the
  `lls-ui-builder` agent.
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

## Writing

- Prose is ASCII with no dash glyphs: no em dash, no en dash, and no hyphen
  joining two words in a sentence.
- Markdown passes `markdownlint-cli2` with the root `.markdownlint.jsonc`,
  plus a folder's own config where one exists.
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
