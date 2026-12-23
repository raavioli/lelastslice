---
id: LLS-16
title: 'CI minutes: cut what the ci workflow spends per push, about 20 minutes today'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10T10:28:00Z'
updated_date: '2026-12-23T05:54:04Z'
labels:
  - tooling
dependencies: []
priority: high
type: chore
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-11-10: the ci workflow is spending most of the raavioli account allowance of GitHub Actions minutes. Cut it without adding a vendor.

Founder measurement, 2026-11-10, from the isogridz-wiki session (each job start and end from /actions/runs/{id}/jobs, each rounded up to a whole minute, the way GitHub bills; the /timing endpoint reports 0 and cannot measure this): the account has used 1,802 of 2,000 included minutes this cycle, 198 left, reset most likely 2026-12-01. The ci workflow spent 1,821 billable minutes, 87% of the account, over 96 runs and 378 jobs on ubuntu-latest. Average per push: images 6.7 min, e2e 5.7, server 4.4, web 2.9, about 20 minutes. Burst: 688, 559 and 225 minutes on 2026-11-04 to 06, then 202 on 2026-11-10. When minutes run out, jobs stop starting until the reset.

Claude measurement, 2026-11-10, gh run list over the same 96 runs (first run 2026-11-03): 44 were pushes to main, which rerun the full suite after the pull request already ran it, and 52 were pull request pushes. 13 of 96 were superseded by a newer push on the same branch while still running. 8 of 96 changed only docs or backlog/ files and still ran every job; 59 of 96 did not touch the server and 30 of 96 did not touch the web or packages.

Levers the founder named, in order: (1) a concurrency group per branch that cancels a superseded run; (2) build images only on main and on tags; (3) path filters, so a job runs only when its files change; (4) a self hosted runner on the founder Mac for images and e2e. The plan picks among them and is approved by the founder before code (doc-1 rule 5).

Overlap: LLS-15 adds a ci-local runner whose test fails when ci.yml gains a step it does not mirror; a change to the shape of ci.yml must keep that test true.

This ticket landed with [skip ci], founder choice 2026-11-10, with the board check run locally, so that filing it spent no minutes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The ticket names each lever taken and each lever left, with the reason
- [ ] #2 A newer push to a branch cancels the ci run still in progress for that branch
- [ ] #3 Image builds no longer run on every pull request push
- [ ] #4 A job runs only when files it checks change: a backlog only change runs only the board job, and a change to the workflow itself runs every job
- [ ] #5 Minutes per push are re-measured after the change the same way, from each job start and end rounded up to a whole minute, over a named count of pushes, and compared with the 20 of 2026-11-10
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Approved by the founder 2026-11-10 ("Approve as written").

1. Lever 1, concurrency: one group per pull request branch (github.head_ref, falling back to github.run_id) with cancel-in-progress, so a newer push cancels the older run; each push to main has its own group and is never cancelled, so every merge keeps its board check.
2. Lever 2, images: on pushes to main and on v tags (a new trigger, no tags yet); on a pull request only when a Dockerfile, deploy/nginx.conf, .dockerignore or the workflow changes. Gives up: a pull request that breaks an image through app code is caught on main, after the merge.
3. Lever 3, path filters: a changes job runs .github/scripts/ci-changes.sh (our own git diff, no third party action) and each job runs only when its area changed; board always runs. By exclusion: a job is skipped only when every changed file is known not to matter to it, so an unknown path runs everything. Costs one billed minute per run.
4. Lever 4, a self hosted runner, left: this Mac has no Docker (a shared podman machine, often stopped), e2e installs its browser with apt (Linux only), and a sleeping Mac would leave jobs queued. Revisit if the re-measure falls short.
5. Not taken: dropping the full suite rerun on merges to main (44 of 96 runs), which would leave two pull requests merged back to back untested together.
6. Tests first: .github/scripts/ci-changes.test.sh for the gate and the ci.yml wiring, .github/scripts/ci-minutes.test.sh for the minutes count, each rule with a negative control.
7. LLS-15 lands first; LLS-16 then rebases and extends ci-local to accept a job level if, and gives the tooling job a filter.
8. Re-measure with .github/scripts/ci-minutes.mjs over the first 10 pushes after the merge, against 19.0 minutes per run (1,821 over 96, reproduced by that script 2026-11-10).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Built 2026-11-10 on main ce5314f (after LLS-15, PR #49). Changes to the approved plan, each from a review pass or a founder answer:

1. Concurrency groups by pull request number, not head_ref: two forks with the same branch name cannot cancel each other (review pass 1).
2. On main the gate diffs from the newest main commit whose ci push run succeeded, found with gh and the job token (actions: read), not from the previous push: founder choice 2026-11-10, so a [skip ci] merge or a failed main run stays covered until main is green (review pass 2).
3. A gated job also runs when the gate job did not succeed, so a failed gate runs everything rather than nothing (review pass 3).
4. The LLS-15 tooling job stays ungated, like board: it reads every Markdown file, .claude/, .githooks/ and ci.yml, so a filter would save under a minute per run and add a reader list that can drift. Plan item 7 said it would get a filter; it does not.
5. On main, images build when something the Dockerfiles copy changed, not on every push.
6. ci-local mirrors the three gate steps, accepts a job condition (it runs every step, so a condition only makes CI run less), and lists GH_TOKEN as CI only.

Found by review and fixed: the brand kit, which packages/course-format/test/kit.test.ts checks, was called unread (pass 1; a drift guard now fails on a test naming an unread folder); renames now list both paths (--no-renames); actionlint and yq, which the hosted runner may lack, are skipped out loud in CI and required locally.

Left: a weekly scheduled run to catch toolchain or base image drift on pushes that skip a job (review pass 3); a PR changing only Cargo.lock or pnpm-lock.yaml builds no image, though the Dockerfiles install from them, so a lock file that breaks an image shows on main. The filter=all on the jobs endpoint in ci-minutes.mjs is unverified: no run of this repo has been re-run.

Parked 2026-11-10. Founder ruling, verbatim: "github ci switched off immediately lets co ordinate with the other window work on the local development til lthen". The ci workflow was disabled the same day (gh workflow disable ci.yml; its state went from active to disabled_manually; gh workflow enable ci.yml reverses it). Local CI is owned by session lelastslice-33 and its own ticket.

The built work is kept uncommitted, on purpose, in .claude/worktrees/lls-16-ci-minutes (branch feat/lls-16-ci-minutes, on main ce5314f): .github/scripts/ci-changes.sh and its test (the gate, 66 cases), .github/scripts/ci-minutes.mjs and its test, the ci.yml wiring, and the ci-local changes (the gate steps mirrored, job conditions accepted, CI_ONLY_ENV). The local CI ticket may take ci-changes.sh and the ci-local job condition change. Do not delete that worktree without asking lelastslice-33. At the park: 23 of 23 local CI steps passed; review passes 1 to 4 each found new defects, all fixed; pass 5 was stopped when CI was switched off, so the review loop did not reach a clean pass. Acceptance criterion 5, the re-measure, is moot while GitHub CI is off.

Learning log entries owed to LLS-14: the reader search missed paths built from join segments (the brand kit, caught by review pass 1); several negative controls were dead (matched the passing wording, or a PATH that still held the tools); the mutation harness exposed four redundant guards, which were removed.

Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): closed, overtaken by decision-39: standard GitHub hosted runners are free in public repositories; ci.yml is dispatch only.
<!-- SECTION:NOTES:END -->
