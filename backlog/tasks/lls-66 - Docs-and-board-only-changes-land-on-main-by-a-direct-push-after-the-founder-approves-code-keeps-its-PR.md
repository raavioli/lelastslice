---
id: LLS-66
title: >-
  Docs and board only changes land on main by a direct push after the founder
  approves; code keeps its PR
status: Done
assignee: []
created_date: '2026-12-02T10:54:05Z'
updated_date: '2026-12-07T13:01:18Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 79000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-12-02 (decision-33, item 5): docs and board changes do not need a pull request; only code does. Today .githooks/pre-push refuses every push to main (LLS-15) and CLAUDE.md "How work lands" and doc-1 rules 2 and 3 require a PR for every change, so a docs or board change cannot land without one.

Change the pre-push hook so a push to main is allowed when it is a fast forward of origin/main and every changed path is docs or board (the ci-local scope map groups md and board only, .claude/skills/ci-local/ci-scope.sh), and still refused otherwise. Update CLAUDE.md "How work lands", doc-1 rules 2 and 3, and the lls-ticket skill to match. Founder approval is still required before the push (the global gate 2), and markdownlint and the board check must pass at the pushed commit.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The pre-push hook lets through a fast forward push to main whose changed paths all map to the md or board groups of ci-scope.sh, and refuses any other push to main
- [x] #2 The hook test (.githooks/hooks.test.sh) covers: a docs only push allowed, a board only push allowed, a push with one code path refused, a non fast forward refused, and a negative control that breaks the rule and sees the test fail
- [x] #3 CLAUDE.md "How work lands", doc-1 rules 2 and 3 and the lls-ticket skill say docs and board land by direct push after founder approval, code by pull request (CLAUDE.md edit approved by the founder)
- [x] #4 markdownlint-cli2 and the board check run at the pushed commit before a docs or board push
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed by PR #125 (merge f85e16a). pre-push now lets a fast forward push to main through when every changed path is docs or board (scope map on main plus a name rule), no lint config or .gitattributes changes, and markdownlint and the board check pass on an extract of the pushed commit; everything else is refused, naming the rule. CLAUDE.md, doc-1 and the lls-ticket skill updated. ci-local 32 of 32 in scope passed. Drafted by Grok 4.7 via Cursor, five Opus rounds to no high or medium; no third family for the cross pass. Hooks rearmed in the main checkout; the armed hook refused a real code commit (LLS-69) naming its 6 paths, and this board update is the first direct push.
<!-- SECTION:FINAL_SUMMARY:END -->
