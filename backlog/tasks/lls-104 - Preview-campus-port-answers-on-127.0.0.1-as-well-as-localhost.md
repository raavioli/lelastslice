---
id: LLS-104
title: Preview campus port answers on 127.0.0.1 as well as localhost
status: Done
assignee:
  - '@claude'
created_date: '2026-12-11T12:25:00Z'
updated_date: '2026-12-12T07:17:42Z'
labels:
  - deploy
milestone: m-1
dependencies: []
priority: high
type: bug
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
deploy/preview.sh starts Vite with --host localhost, which binds the one address Node resolves (::1 on this Mac). Measured 2026-12-11 on a preview at port 60720: localhost and [::1] answered 200, 127.0.0.1 gave no answer. Safari tries 127.0.0.1 for localhost, so a founder demo in Safari fails. Reported by the curriculum session on its previews at ports 60700 and 60710.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A preview answers on `http://127.0.0.1:PORT` and on `http://localhost:PORT`, held by a test in deploy/preview.test.sh that fails first
- [x] #2 The addresses the preview prints, and docs/specs/episode-pages.md, name an address that opens in Safari
- [x] #3 The campus still reaches the server through the Vite proxy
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
PR #143, landed as dcdb173 (2026-12-12). Vite binds 127.0.0.1; the readiness wait probes 127.0.0.1 and localhost; sign in stays on localhost. Founder opened the preview in Safari 2026-12-12.
<!-- SECTION:FINAL_SUMMARY:END -->
