---
id: LLS-81
title: Library facts hook refuses a hand back that edited only JSON and Markdown
status: Parked
assignee:
  - '@claude'
created_date: '2026-12-07T11:55:53Z'
updated_date: '2026-12-14T10:14:45Z'
labels:
  - tooling
dependencies: []
priority: high
type: bug
ordinal: 94000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Bug reported 2026-12-07 by the curriculum session (Fable): the LLS-65 library facts hook (.claude/hooks/subagent-stop/library-facts.mjs) refused a hand back that edited only JSON and Markdown files, saying the edited files import axum, serde and tokio. It may be reading dirty files across worktrees rather than the files that agent edited.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A test reproduces the refusal: a hand back that edits only JSON and Markdown, while another worktree has dirty Rust files, is refused today
- [ ] #2 After the fix the hook judges only the files that agent edited in its own worktree, and the reproducing test passes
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-14 by a Sonnet planner (read at origin/main 2233071) and approved by the founder the same day as recommended.

1. Findings. The hook is .claude/hooks/subagent-stop/library-facts.mjs, with library-facts.test.sh, and edit-baseline.mjs records the baseline at SubagentStart. measure() already limits working tree changes to checkouts the transcript names (about line 585), and namedRoots() (about line 535) counts a checkout as named when any absolute path in any tool input falls inside it, the deepest root winning. So a Read of the main checkout's CLAUDE.md or docs names the main checkout. The likely refusing condition is the ref loop (about lines 613 to 624): `const attributed = !anyNamed || holders.length === 0 || holders.some((c) => named.has(c.real)) || (primary && named.has(primary.real))`. Refs are shared by every worktree, so when the main checkout is named, or nothing is named, every ref that moved since the baseline is attributed to the builder, including another lane's branch with Rust commits, whose diff is then read for axum, serde and tokio imports. A ref no checkout holds is attributed unconditionally, and so are stash entries (about lines 628 to 636). Confirmed by reading only; step 4a must prove it, and the failing test decides the real clause.

2. The change. Attribute an edit only to the builder's own checkout. Drop the `!anyNamed` and `holders.length === 0` free passes and the "main checkout named means every ref" clause. A moved ref counts only when a checkout holding it is named, and only that ref's diff. Stash entries count only when they touch a named checkout's branch. Keep failing closed on unreadable baselines.

3. Files. library-facts.mjs (the attributed rule, the stash rule, the header comments); library-facts.test.sh (new cases); docs or CLAUDE.md only where they assert the old rule (search first).

4. Tests first, with the newrepo, start_hook, expect and edited_has helpers, and a Rust import such as `use sea_orm::Database;` in a second worktree:
a. JSON and Markdown only, another lane dirty: the transcript names only the builder's worktree; expect allowed, no second lane path in the edited set.
b. Another lane commits Rust while the builder also Reads a main checkout file: the builder edits JSON and Markdown only; expect allowed, and the second lane's Rust file absent. Fails today through the main checkout clause.
c. Transcript names nothing, the same commit on the second lane: expect allowed (today refused).
d. Positive control: the builder commits Rust on its own branch: expect refused.
e. Existing cases still pass, including the one where the main checkout is named and its edit counts.
Negative controls: restore the main checkout clause, case b fails; restore `!anyNamed ||`, case c fails.

5. Founder answers (2026-12-14, as recommended). With no path in the transcript the hook allows. A builder that names and edits the main checkout is still judged on the main checkout's working tree.

6. Risks. A builder committing through a branch no named checkout holds is missed, a weaker guard; keep counting a ref the transcript's own git commands name, or document the limit. A builder's own stash is no longer always counted; test it. Update the dense header comment in the same change.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-14, parked under the focus rule (decision-42, founder): one tooling lane at a time, and LLS-81 blocks no M1 row. Phase 1 test draft by Grok 4.7 xhigh in a Cursor lane (library-facts.test.sh, 88 lines added), not yet run red by Claude: saved on the founder machine at scratch/LLS-81/phase1-tests.patch (152 lines, verified to reverse apply onto its lane at 5c70649). Resume: new lane from origin/main, git apply the patch, run the test and see it fail for the planned reason, then phase 2.
<!-- SECTION:NOTES:END -->
