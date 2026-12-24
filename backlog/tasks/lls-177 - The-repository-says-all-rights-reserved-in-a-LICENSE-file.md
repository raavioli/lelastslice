---
id: LLS-177
title: The repository says all rights reserved in a LICENSE file
status: Done
assignee: []
created_date: '2026-12-24T08:27:46Z'
updated_date: '2026-12-24T08:49:56Z'
labels:
  - tooling
  - legal
dependencies: []
ordinal: 184000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add a LICENSE file at the repository root that states all rights reserved, per decision-51. Plain text, ASCII, no dash glyphs. It names the holder as Ravi Hindocha, 2026; says the repository is public to be read and grants no licence beyond GitHub's Terms of Service (viewing and forking on GitHub); covers code, courses, story world, artwork and the Le Last Slice name and brand; and says parts from others keep their own licences, naming .claude/skills/frontend-design/LICENSE.txt, the fonts under packages/video/fonts (SIL OFL 1.1) and the dependencies in pnpm-lock.yaml and Cargo.lock. Lands by pull request, since LICENSE is not Markdown.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 LICENSE at the root states all rights reserved, holder Ravi Hindocha, 2026
- [x] #2 It names the GitHub Terms of Service allowance and the third party parts that keep their own licences
- [x] #3 GitHub reports the repository licence as other or a custom licence, not none, after merge
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as b609444 (PR #198); hosted CI run 51546671602 green on the PR head df1a860. GitHub now reports the repository licence as Other (key other), measured after merge. LICENSE states copyright 2026 Ravi Hindocha, all rights reserved, the GitHub Terms of Service allowance, and the three third party parts that keep their own licences. The founder approved the text uncommitted on 2026-12-24.

Definition of Done left unchecked, with reasons: 1 and 2, no test or rule, since the change is one plain text file with no code path; 4, nothing to exercise in the running app; 5, no decision-32 review was run on a legal notice the founder approved word by word, and the wording is the founder's to have checked by a lawyer; 6, not course content; 7, docs/architecture.md lists only third party licences and was not changed; 8, the lanes are removed after this board commit lands.
<!-- SECTION:FINAL_SUMMARY:END -->
