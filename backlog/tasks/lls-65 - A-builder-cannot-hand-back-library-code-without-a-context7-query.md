---
id: LLS-65
title: A builder cannot hand back library code without a context7 query
status: Done
assignee: []
created_date: '2026-11-30T13:55:58Z'
updated_date: '2026-12-01T06:18:15Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 78000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder direction 2026-11-30: use context7 for every library fact, enforced by a hook if necessary. Measured that day: the observe only SubagentStop hook .claude/hooks/subagent-stop/library-facts.mjs logged 25 builder runs in scratch/hooks/library-facts.jsonl; lls-implementer was flagged in 14 of 18 runs (edited files import packages, and its transcript shows no context7 call and no installed source read), lls-ui-builder in 0 of 7. The flag is already measured; nothing acts on it. A SubagentStop block comes too late: since Claude Code v2.1.271 a subagent delivers its report through the SubagentHandback tool before it stops (context7 /websites/code_claude, hooks, SubagentStop), so blocking the stop would leave the parent holding a report the builder then keeps changing. A PreToolUse hook sees agent_type inside a subagent and can deny a call with permissionDecision deny and a reason, which goes back to the agent as the tool result (same source). Add a PreToolUse hook matched on SubagentHandback for the builders (lls-implementer, lls-ui-builder, lls-story-drafter): it measures the run the way library-facts.mjs does and, when the verdict is flag, denies the hand back with a reason naming the packages and asking for context7 queries (resolve-library-id, then query-docs) and labelled facts. Installed source reads count only as library-facts.mjs already counts them. It must never trap a builder: after one denial in a run, a second hand back is allowed and logged as overridden. The SubagentStop observer keeps logging.

After the first Opus review (2026-11-30): builders started by a workflow never call SubagentHandback (111 of 111 workflow builder transcripts on disk), so the SubagentStop hook also blocks once, with decision block, a run that edited library code without context7 evidence and never handed back; a run that handed back is never blocked at stop. Evidence counts only a context7 query-docs call with a result that is not an error; a brief carrying context7 answers also counted until decision-31 below dropped it.

After the second Opus review and two live workflow runs (2026-11-30): most workflow builders deliver through StructuredOutput before they stop (83 of 111), so the gate also covers StructuredOutput (matcher SubagentHandback|StructuredOutput) with the same once per run rule. The gate marks every builder delivery it sees, and the stop hook never blocks a marked run; the stop block remains for a run that delivers at stop (no schema, or outside auto mode). A workflow builder's transcript is resolved at `<session>/subagents/workflows/*/agent-<id>.jsonl`. After the fourth Opus review: brief evidence is dropped (decision-31, accepted by the founder 2026-12-01); evidence is only the builder's own successful context7 query-docs call or its read of an installed source, and a context7 id cited in the brief, or in a file the brief names, is not evidence. Not covered: a builder run as the top level session (claude -p --agent), which has no agent_id.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A builder hand back is denied with a reason naming the packages when its run edited files that import packages and shows no successful context7 query-docs call or installed source read, shown by a test with a fixture transcript
- [x] #2 A hand back is allowed when the run shows a successful context7 query-docs call or an installed source read, when the edits import no package, for an agent type that is not a builder, and for a second hand back after one denial in the same run (logged as overridden)
- [x] #3 The hook never blocks on its own failure: a missing or unreadable transcript, a missing baseline or bad input allows the hand back and logs why
- [x] #4 The hook is wired in .claude/settings.json, its test runs in ci.yml and ci-local, and the ci-local drift test passes
- [x] #5 Each new rule has a negative control
- [x] #6 A workflow builder that edited library code without context7 evidence is denied once at StructuredOutput, or blocked once at SubagentStop when it delivers at stop; a run the gate saw deliver is never blocked at stop; shown live for StructuredOutput
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured 2026-12-01: ci-local --full 47 of 47 (after guard-tests conformance); guard-tests 18 of 18 guards; all 6 hook tests pass; rule controls alive except one duplicate (errored-result-not-evidence against the gate test, alive against the stop test). Opus reviews rounds 1 to 9 (round 9: doc nits, fixed) and Cursor rounds 1 to 8 (rounds 7 and 8 nothing new or the same Read finding). Replay of 95 real runs that queried context7: 95 clean. Live, from the lane: a direct lls-implementer hand back denied then allowed (2026-11-30 and again 2026-12-01 on the final hooks); a workflow StructuredOutput denied then clean after a context7 transcript path fix (2026-11-30). Evidence rule per decision-31 (accepted 2026-12-01): own successful query-docs or a Read of installed source with content; a Grep and brief ids never count.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #115, merge commit 7c7f035 (head 6329a95), on the founder merge and push 2026-12-01. A builder delivery (SubagentHandback or StructuredOutput) is refused once per run when it edited library code without its own successful context7 query-docs call or a Read of installed source with content (decision-31, accepted 2026-12-01); the SubagentStop hook blocks once a builder that delivers at stop. Verified live for direct and workflow builders. Opus 9 and Cursor 8 review rounds; guard-tests 18 of 18; ci-local --full 48 of 48 combined with LLS-61. DoD 6 does not apply. Worktree and branch removed. Known gaps: a top level claude -p --agent run is not gated; a workflow block at stop not yet seen live.
<!-- SECTION:FINAL_SUMMARY:END -->
