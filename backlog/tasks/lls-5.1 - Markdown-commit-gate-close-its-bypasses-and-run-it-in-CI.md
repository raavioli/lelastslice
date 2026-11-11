---
id: LLS-5.1
title: 'Markdown commit gate: close its bypasses, and run it in CI'
status: Done
assignee: []
created_date: '2026-11-10 05:10'
updated_date: '2026-11-11 14:19'
labels:
  - tooling
dependencies: []
parent_task_id: LLS-5
priority: high
type: bug
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pass 1 findings on .claude/hooks/md-commit-gate.sh and ci.yml. (1) The file list comes only from git diff --cached plus literal git add paths, so git commit -a, git commit with a path, git -c k=v commit, FOO=1 git commit and env git commit skip the lint. (2) In git add ... && git commit, only literal .md arguments are seen, so git add docs, git add -u and quoted globs slip through. (3) The gate counts MDnnn lines and ignores the linter exit status, so a linter crash or a bad .markdownlint.jsonc reads as clean (PLAUSIBLE, not run). (4) CI runs neither markdownlint nor md-commit-gate.test.sh.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A failing test reproduces each of the three bypasses before the fix
- [x] #2 The gate fails closed when markdownlint-cli2 exits with an error it did not count
- [x] #3 ci.yml runs markdownlint-cli2 over tracked Markdown and the gate self test
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC#3 was already met on main before this work: the ci.yml tooling job ran the gate self test and markdownlint-cli2 over every tracked .md file (LLS-15). Founder chose 2026-11-11 to move the gate to a git pre-commit hook (plus pre-merge-commit for merges). Rebase and git am are not gated locally; the CI lint over tracked Markdown is the backstop. Landed in the tooling stack PR.
<!-- SECTION:NOTES:END -->
