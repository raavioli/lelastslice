---
id: LLS-127
title: 'Notes text: author edge cases left after LLS-122'
status: To Do
assignee: []
created_date: '2026-12-17T02:23:42Z'
labels:
  - web
  - packages
dependencies: []
priority: low
type: bug
ordinal: 136000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow up to LLS-122 (formatted lecture notes). The founder timeboxed LLS-122's review rounds on 2026-12-17: findings after the fourth fix round land here. All are author only (course text written by us), never learner input; none breaks a page.

1. An unknown mark right after a colon with a space after its own colon (`==careful:==yellow: foo====`) still closes the outer mark (Gemini, confirming pass).
2. A bare address inside nested bold and a mark (`==term:See **http://example.com**==`) swallows the inner closing sign; trailing signs other than the listed stops mask `**` or `==`.
3. A bare address ending in `**` or `==` with nothing open reports a false problem (`See http://example.com/**b**`).
4. An unclosed link address swallows a closing `**` or `==` (`**See [docs](https://example.com**`).
5. `>` before a digit at a line or item start (`- >5 orders an hour`) is refused as a quote with no space; allow it like `<` before a digit (Opus).
6. Two caption cue readers remain (packages/course-format/src/captions.ts and apps/web/src/episode/vtt.ts); a parity test keeps their cue text in step only. Have the web import captionCues from the course format (Opus).
7. test.json practice bank questions are not covered by the plain prose rule (the founder scoped it to the lecture practice check on 2026-12-15).
8. Nobody has checked how screen readers announce the term (dfn) and kitchen (em) marks.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Items 1 to 5 are refused or accepted as the README states, each with a test that fails first
- [ ] #2 One caption cue reader serves the validator and the web
- [ ] #3 The founder decides items 7 and 8
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
