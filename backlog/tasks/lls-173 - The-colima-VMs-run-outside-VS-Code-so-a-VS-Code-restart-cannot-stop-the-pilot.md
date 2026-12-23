---
id: LLS-173
title: The colima VMs run outside VS Code, so a VS Code restart cannot stop the pilot
status: To Do
assignee: []
created_date: '2026-12-22T14:28:49Z'
updated_date: '2026-12-23T06:57:27Z'
labels:
  - deploy
dependencies: []
priority: high
ordinal: 181000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reported by the control room session (claude-19) on 2026-12-22, investigating a VS Code hang: at 18:16:03 IST three Apple Virtualization VMs crashed in the same second with EXC_GUARD (GUARD_TYPE_MACH_PORT); the crash reports name VS Code as the owning app. They are lelastslice's colima profiles (pilot, testdb, ci), started from VS Code terminals or Claude sessions, so they sit in VS Code's resource group: they die when VS Code goes down, and they add 2 to 4 GiB and disk load to it. VS Code relaunched 4 times between 18:16 and 18:29; the pilot was down until the curriculum session restarted it at 19:26 on 8682771. A second candidate trigger the same afternoon was a test harness in the LLS-166 lane that sent kill -9 to every process (LLS-172); both fit the timing, and which one took VS Code down is not known. Run the colima profiles outside VS Code, as a launchd agent or a brew service started at login, so a VS Code restart cannot stop them; record how each profile starts and stops in docs/deploy.md; make deploy-local.sh, ci-local and the test database steps use them without starting colima themselves. Founder's choice, relayed by claude-19: ask the owner (the platform session) to move colima.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The pilot, testdb and ci colima profiles start at login from launchd or a brew service, not from a VS Code terminal or a Claude session
- [ ] #2 Quitting and reopening VS Code leaves all three running and the pilot answering its smoke check, shown in the same run
- [ ] #3 deploy-local.sh, ci-local and the test database steps find the running profiles and never start colima themselves; docs/deploy.md says how each starts and stops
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Curriculum session lelastslice-f1, 2026-12-23 (founder approved the temporary fix): after colima stop and start of the pilot profile (10:18 and 12:03 IST), the VM resolver 192.168.5.3 times out for every name (getent hosts ghcr.io fails; the Mac resolves fine), so deploy-local could not pull. A throwaway container with --dns 1.1.1.1 resolved ghcr.io, so only the colima host resolver is dead. Temporary fix: /etc/resolv.conf inside the pilot VM now reads nameserver 1.1.1.1 (colima original saved at /tmp/resolv.conf.colima in the VM); no colima config was changed, and colima rewrites the file at the next VM restart, when the fault will return. For the platform session: find why the lima host resolver stopped answering, or set a DNS server in the pilot profile.
<!-- SECTION:NOTES:END -->
