---
id: LLS-166
title: One script switches the pilot demo link on and off (Tailscale Funnel)
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T09:38:08Z'
updated_date: '2026-12-22T11:21:28Z'
labels:
  - deploy
dependencies: []
priority: high
ordinal: 174000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-12-22 (decision-48): show the pilot to friends and the pilot group through Tailscale Funnel, switched on only for a demo and off after. The pilot web port 127.0.0.1:8181 also serves /api and the videos, so one Funnel target carries the whole app. Tailscale is installed and signed in on the founder's machine; Funnel is off today. Add one script, deploy/demo-link.sh, with on, off and status, and a test with tailscale and gh stubbed on PATH. The on step refuses while the feedback address is missing (founder ruling 2026-12-22 on LLS-162, the product page: the check sits at the demo switch, never in the image build), and while the pilot fails its smoke check (deploy/smoke.sh). Facts on the CLI come from the Tailscale docs via context7 (2026-12-22): tailscale funnel --bg PORT, the same command with off appended, tailscale funnel status --json, tailscale funnel reset. Friends still cannot sign in (no real mail, LLS-75); the product page says so. Filed at the founder's request 2026-12-22; Fable writes the spec at pick up (decision-46).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 deploy/demo-link.sh on opens a Funnel to 127.0.0.1:8181 in the background and prints the https address; off closes it; status says open or closed; after off, tailscale funnel status shows no Funnel, asserted in the same run
- [ ] #2 on refuses, naming the reason, when the repository variable FEEDBACK_ADDRESS is empty or the served web bundle does not contain that address, and when deploy/smoke.sh fails on the pilot
- [ ] #3 deploy/demo-link.test.sh covers on, off, status and each refusal with tailscale, gh and curl stubbed on PATH, each refusal with a negative control; it runs in CI beside the other deploy tests
- [ ] #4 A walk on the real machine: on, the address opens the product page from a phone off the home network, off, the address no longer answers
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
