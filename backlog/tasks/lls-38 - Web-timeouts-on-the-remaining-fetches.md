---
id: LLS-38
title: 'Web: timeouts on the remaining fetches'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-11T17:44:00Z'
updated_date: '2026-12-24T18:20:30Z'
labels:
  - web
dependencies: []
priority: medium
type: bug
ordinal: 52000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the LLS-5.16 review, 2026-11-11. roadmap.ts, catalogue.ts, getProviders, requestMagicLink and verifyMagicLink in apps/web/src have no timeout, so a hung request waits forever. Reuse REQUEST_TIMEOUT_MS from apps/web/src/auth/client.ts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Each of these fetches aborts after REQUEST_TIMEOUT_MS, shown by a test with a control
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
Claimed 2026-12-24 by the platform overnight run (b4a01711); lane lls-38-fetch-timeouts.

Founder ruling 2026-12-24, through the overnight run panel (asked after 21:04, answered by 22:42, both measured; the moment of the answer was not): widen LLS-38 to the five more unbounded requests its spec found (fetchEpisode, fetchTest, the two passkey POSTs, the bare ensureCsrf). Lands in one combined PR with LLS-143 and LLS-171 slice 2 (founder, about 21:10). The slow mail relay found in review is filed as LLS-178.

Merged 2026-12-24 as d602c76 (PR #200, combined with LLS-171 slice 2 and LLS-143 by founder ruling); hosted ci.yml green on head 2e2fe7a (run 51637698627). Full suites ran on hosted CI in place of ci-local by founder ruling 2026-12-24. Open low, in the PR body: the rule tool reads only the first tag on a line in auth/webauthn.test.ts.

Deployed to the pilot 2026-12-24 at d602c76 (cd.yml run 51641718466, deploy-local smoke 5 of 5).
<!-- SECTION:NOTES:END -->
