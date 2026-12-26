---
id: LLS-186
title: >-
  Move all work and the self hosted pilot from this Mac to the Ubuntu laptop,
  driven from this Mac over Tailscale
status: To Do
assignee: []
created_date: '2026-12-26T19:49:57Z'
updated_date: '2026-12-26T19:50:01Z'
labels: []
dependencies: []
type: epic
ordinal: 193000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Move all of the founder's work, and the self hosted pilot website, from this Mac (Apple M1 Max, macOS) to the new laptop, an ASUS ROG Zephyrus Duo 15 (x86_64, NVIDIA RTX GPU) that runs Ubuntu Linux only (founder ruling 2026-12-27). Founder update 2026-12-27: the whole move is driven FROM THIS MAC over Tailscale; this board keeps the tickets; the founder moves to the laptop only at the end. Migrations always drop something, so every subtask names its check, written as run from this Mac (`ssh "$LLS_LAPTOP" '...'`), and a negative control that must fail.

Conventions for every subtask: `$LLS_LAPTOP` is the laptop's tailnet name, set in this Mac's shell profile by the root session, never in this repo. The laptop clone is `~/dev/lelastslice` on the laptop. Long jobs run through `.claude/bin/laptop.sh` (subtask 1), so a dropped SSH link never kills them. Private machine detail (sign ins, other repos, the tailnet) lives only in the root session's spec, outside this public repo.

Facts this rests on, from the 2026-12-27 inventory of this Mac (measured where marked): the pilot images are published for linux/arm64 only (measured: cd.yml `platforms: linux/arm64`), so the pilot sha running now (a064611) cannot run on the laptop and the first laptop deploy needs a sha published after subtask 3; the Colima VM, its launch agent watchdog, the VM DNS fix, `.git/lls-pilot/last-good` and `media/` are carried by nothing; four lane branches are not on origin (measured: 0 of 4); the docker context `colima-pilot` is hard coded in `deploy/deploy-local.sh` (measured); three `.claude/workflows` files default to `/Users/luceferin/dev/lelastslice` (measured); `apps/shell` does not exist yet (measured on main db53cd0), so iOS is a future question (decision record).

Phases, in order:

0. Founder answers the root spec's questions (Ubuntu release, user name, auth key); root session commits its repos and fixes its bootstrap.
1. Root session builds the hands off Ubuntu install stick on this Mac; the founder boots the laptop from it (the only physical step).
2. Subtask 1: the control channel from this Mac is proven, with its job runner.
3. Root session runs its idempotent setup script over SSH until its check reports zero gaps. On this Mac meanwhile: subtask 3 (amd64 images), subtask 5 (Mac paths in code), subtask 4 (setup doc and pins).
4. On the laptop, driven from here: subtask 7 (carry media and scratch), subtask 4 verified, subtask 9 (parity proof), subtask 8 (video).
5. Subtask 6 (the pilot on Ubuntu, private), then subtask 10 (cutover of the public demo link, this Mac kept as the rollback).
6. Subtask 2 (the four lanes landed or carried) and subtask 11 (retire this Mac's pilot, final sweep); the founder moves to the laptop.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every subtask is Done, each with its check and its negative control recorded in its final summary
- [ ] #2 The iOS decision record is answered by the founder
- [ ] #3 The founder works on the laptop, and the final sweep (subtask 11) finds nothing on this Mac that the laptop or origin lacks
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Epic: groups the subtasks, holds no code. Tier 1 (Fable) wrote every subtask spec; tier 2 (Opus) dispatches and verifies each one and keeps this order. The root session's spec (outside this repo) gates phases 0, 1 and 3. A subtask starts only when its dependencies are Done. The epic closes when subtask 11 is Done and the founder confirms the move.
<!-- SECTION:PLAN:END -->
