---
id: LLS-92
title: >-
  One demo path: preview.sh takes server settings from a file and stops by lane
  port
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T11:40:46Z'
updated_date: '2026-12-09T18:08:25Z'
labels:
  - deploy
dependencies:
  - LLS-87
priority: medium
ordinal: 104000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the 2026-12-08 learning log review (founder approved): demos that need extra server settings (the invite list, real mail) are started by hand outside preview.sh, which left orphaned servers and on 2026-12-08 a stop command that matched nothing. Builds on LLS-87 (fixed lane ports).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 deploy/preview.sh --env-file FILE adds KEY=VALUE lines to the server environment, accepting only keys on a stated allowlist (INVITE_EMAILS, SMTP_HOST, SMTP_PORT, SMTP_TLS, MAIL_FROM and any the spec names) and refusing any other key by name
- [x] #2 deploy/preview.sh stop --port N stops the preview on that lane port by the pids it recorded, drops its database, and confirms both ports are free, or says nothing runs there
- [x] #3 deploy/preview.sh list prints each running preview: lane port, folder, pids and start time
- [x] #4 Each rule has a test and a negative control; docs/specs/episode-pages.md Previewing a draft states all three
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #136 (aebe299) on 2026-12-09: deploy/preview.sh --env-file (allowlisted keys, literal values, values never on a command line via process.execve, Node 22.15 or 23.11 and later), stop --port N (signals only a preview proven by start time and exact ps -ww command line; stops orphans; drops the recorded database; refuses a foreign holder on N or N+1), stop --folder F (removes only a stale record, never signals), list (live, orphaned, unproven with the way out); compare then rename record removal. Opus 5 rounds plus a narrow pass; Composer cross pass; ci-local 36 of 36; hosted CI run 48367853450 server green on Linux with lsof (lsof names Node 26 node-Main there; tests match the node prefix and exact pid). Known limit: a preview started by the old script cannot be proven by the new one.
<!-- SECTION:FINAL_SUMMARY:END -->
