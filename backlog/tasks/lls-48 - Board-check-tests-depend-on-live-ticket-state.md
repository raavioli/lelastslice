---
id: LLS-48
title: Board check tests depend on live ticket state
status: Done
assignee:
  - '@claude'
created_date: '2026-11-15T08:13:00Z'
updated_date: '2026-11-27T14:38:24Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 62000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
bash .github/scripts/board-check.test.sh fails 2 of 13 cases on main 46a69cc. Its fixtures copy the real board and edit LLS-2 with sed s/^status: To Do$/.../, which silently matches nothing since 9504d80 moved LLS-2 to In Progress: "an unknown status fails" and "a Done ticket is exempt from the label rules" both go red. The class: a fixture edit that depends on live board data and does not assert it applied. Fix the status edits to match any status, and make every fixture edit assert its own result so drift fails loudly as "case was not built".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every case but "the real board passes" runs on a minimal board copy and its own fixture ticket, so no live ticket can move a verdict, and the suite passes on the live board
- [ ] #2 Every fixture edit in board-check.test.sh is followed by a guard that asserts it applied and reports a not built case otherwise, and --controls skips each edit in turn and asserts the guard after it fails
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Round 2 (after an Opus review found the suite still leaned on live tickets):

- Every case now writes its own fixture ticket, LLS-9001, into the scratch board copy and edits only that. No case reads, edits or needs LLS-1, LLS-2, LLS-5 or LLS-5.1. Every edit is followed by a guard, so an edit that did not apply reports "not built".
- The label cases run once per open status, read from backlog/config.yml (every status but Done: To Do, In Progress, Parked). Mutating a scratch copy of board-check.mjs from `ticket.status !== "Done"` to `ticket.status === "To Do"` turns 10 cases red (In Progress and Parked).
- The duplicate id case asserts "backlog doctor failed". A scratch mjs that skips the doctor call turns it red.
- Stderr of the guard greps, absent and the perl edits is silenced; output carries case lines only.
- Negative control per guard: `bash .github/scripts/board-check.test.sh --controls` skips edit number k of each case in turn (k = 1 to 3) and asserts the guard right after it fails, so the case reports "not built". Result: 53 ok lines, 0 FAIL, "controls: edits 1 to 3 skipped in turn", exit 0. It also checks absent, guard and guard_block against inputs they must reject. Broken on purpose (the guard after the duplicate copy deleted; the absent grep replaced by true) the controls print FAIL for exactly that guard.
- Mutation proof, scratch copies of board-check.mjs via BOARD_CHECK, cases picked via ONLY: dropping the status check reddens "an unknown status fails"; dropping the area rule reddens the 6 no area label cases; dropping the Done exemption reddens "a Done ticket is exempt from the label rules"; dropping the epic exemption reddens the 3 epic cases; dropping markdownlint reddens "a lint error fails"; skipping backlog doctor reddens "a duplicate id fails".

Round 3 (after a second Opus review):

- Every case but "the real board passes" now runs on a minimal board copy: backlog/config.yml, the lint config and its own fixture. Only that one case copies the live backlog. BOARD_ROOT aims it at another repo. Proof: with LLS-1, LLS-2, LLS-5 and LLS-5.1 deleted from a copied board and references left broken, BOARD_ROOT pointed at the copy fails only "the real board passes".
- One "an open feature labelled AREA passes" case per entry of AREAS, read from the repo board-check.mjs (not BOARD_CHECK). Proof: a scratch mjs without deploy fails only the deploy case.
- The lint case asserts "board check: markdownlint failed". A scratch mjs running markdownlint-cli3 fails it. The duplicate case needs LLS-9001 in the doctor output, in the problem after "backlog doctor failed". A scratch mjs with a stub doctor fails it.
- The fixture writes the file and pins its status in a separate edit, so --controls covers the id guard and the status guard. guard_controls and filtered cases reset edit_n, skipped, caught and pending_skip. `ONLY='Done ticket is exempt' bash .github/scripts/board-check.test.sh --controls` passes.

Round 4 (after a third Opus review, all low). Current counts supersede the round 2 and 3 figures above: the suite prints 31 ok lines and "all passed" (exit 0); `--controls` prints 103 ok lines, 0 FAIL, "controls: edits 1 to 4 skipped in turn" (exit 0).

- The minimal board now copies every `.markdownlint*` under backlog/ from the repo root, so fixtures lint as the real board does. New case "a long line is allowed as on the real board" (an 89 character line). Proof: with the lint config copy disabled in a scratch copy of the test, it fails on MD013 (Expected: 80; Actual: 89).
- config.yml for the minimal board and the open statuses both come from the repo root; BOARD_ROOT changes only the real board case.
- The lint, unknown status, dependency and parent cases pin an area label and assert "has no area label" is absent. Proof: a scratch board-check.mjs with the dependency check turned off (`if (false)`) now fails "a dependency on a missing ticket fails" with "expected a failure, got exit 0"; before, the missing area label failed it for a second reason and hid the loss.
- An ONLY that matches no case exits 1 with "ONLY matched no case". `--controls` checks it; with the exit disabled in a scratch copy the control prints FAIL.
- Header wording: the passing fixture cases are of four kinds (open epic, Done ticket, each area, long line); deleting live tickets reddens "the real board passes" only when references to them break; the `absent` comment says why it exists now.

Round 5 (after the fourth and fifth Opus reviews; neither found a correctness defect). The absent control now fails when its own fixture did not build, then clears that state before testing `absent`. Proof: a scratch copy with `absent` replaced by `true` and the fixture write emptied printed 2 FAIL lines; before, the control printed ok. Header and comment wording corrected (the duplicate case fails for two reasons, so its assert looks for LLS-9001 only inside the doctor's problem; the fixture carries every field the check reads except parent_task_id). Counts unchanged: 31 ok and 103 ok.

Follow up, for a new ticket (out of scope here, not tested): rules in board-check.mjs with no test yet. Archive and completed ids counting as on the board; dependency and parent checks on Done tickets; the founder, decision and review ban on epics; the scope of the markdownlint run; the "lists no statuses" check.
<!-- SECTION:NOTES:END -->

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
