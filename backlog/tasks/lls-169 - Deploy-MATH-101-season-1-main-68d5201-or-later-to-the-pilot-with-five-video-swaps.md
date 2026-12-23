---
id: LLS-169
title: >-
  Deploy MATH 101 season 1 (main 68d5201 or later) to the pilot, with five video
  swaps
status: Done
assignee:
  - '@claude-curriculum'
created_date: '2026-12-22T13:08:54Z'
updated_date: '2026-12-23T07:23:39Z'
labels:
  - deploy
dependencies: []
ordinal: 177000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
All seven MATH 101 season 1 episodes are on main: episodes 4 and 5 (PR 177, 178), 6 (PR 180), 2 and 3 (PR 181), 7 (PR 182, merge 68d5201). The pilot still runs 8682771. Videos are not in git: before or at deploy, copy each new MP4 from its lane into /Users/luceferin/dev/lelastslice/media/math-101/ and check its length with ffprobe against lecture.json on main. The curriculum session keeps lanes lls-140-ep7-surprise, lls-157-ep3-scale and lls-160-ep6-wheel until this ticket is done, then removes them. Order per the founder: after LLS-162, LLS-163 and LLS-167.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 sequences.mp4 in the shared media folder is 654.90 s (already copied)
- [x] #2 softmax.mp4 copied from the lls-160-ep6-wheel lane: 712.17 s
- [x] #3 rounding.mp4 copied from the lls-157-ep3-scale lane: 679.93 s
- [x] #4 matrices.mp4 copied from the lls-157-ep3-scale lane: 436.13 s
- [x] #5 surprise.mp4 copied from the lls-140-ep7-surprise lane: 736.40 s
- [x] #6 The pilot runs main at or after 68d5201 and the smoke test passes
- [x] #7 Episodes 1 to 7 open on the pilot and each video plays with captions in step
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
Founder ruling 2026-12-22 (curriculum session f4346d67, panel): if this ticket is still open when the next curriculum session starts, that session may run the deploy itself (deploy-local for main, the five video copies, the smoke test, a live check of episodes 1 to 7), so the season 1 demo meet is not blocked. The platform session's UI tickets LLS-162, LLS-163 and LLS-167 stay its own.

Curriculum session lelastslice-10, 2026-12-22, measured: the pilot VM crashed at 18:15:53 IST (probable cause per the platform session: a test cleanup in lane lls-166 that killed every process, since fixed). Hosted ci.yml 51070041105 on main 301fbe5 green 7 of 7. cd.yml for 301fbe5 failed twice (runs 51072461293, 51073462063) at "Push the server image": docker push answers "unknown blob"; no image published; no GitHub incident; deploy files unchanged since 8682771. Handed to the platform session (CD is its work). The pilot is back on the last good 8682771, smoke all 5 checks passed, 19:27 IST. The five videos match lecture.json on main by ffprobe and wait in their lanes until a publish works.

Curriculum session lelastslice-f1, 2026-12-23, recorded 12:26 IST: deployed main 5e9577d (code as 4cece9a: LLS-139, LLS-161, LLS-174) after ci.yml run 51264346286 (7 of 7) and cd.yml run 51265829795 (gate and publish) on that sha; softmax.mp4 replaced by the LLS-174 rebuild (712.166667 s, equal to lecture.json; the previous file kept as a hard link at scratch/content-session/demo/old-media-d036da5/math-101/softmax.mp4). Smoke 5 of 5; live check 75 of 75 (every episode, every cheat sheet one page on A4 and Letter). Needed the temporary DNS fix noted on LLS-173.

Curriculum session lelastslice-f1, 2026-12-23, recorded 12:52 IST: deployed main c9c3562 (LLS-175) after ci.yml run 51272581587 and cd.yml run 51274574333 on that sha, with the LLS-175 surprise.mp4 (736.4 s, equal to lecture.json); smoke 5 of 5; live check 75 of 75 at 12:53 IST.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Deployed main 301fbe5 at 20:04:20 IST: deploy-local exit 0, smoke all 5 checks passed, recorded as last good. Images: hosted ci.yml 51070041105 green 7 of 7; cd.yml 51073462063 attempt 2 success (two earlier attempts failed at the server push with "unknown blob", registry side per the platform session). Videos copied into media/math-101 and checked with ffprobe against lecture.json: sequences 654.90, softmax 712.17, rounding 679.93, matrices 436.13, surprise 736.40 s; the old three kept as hard links in scratch/content-session/demo/old-media-8682771. Live check of episodes 1 to 7 on 8181: 47 of 49 checks pass; the 2 misses are episode 6 cheat sheet on 2 pages, LLS-139. Lanes lls-157 and lls-160 removed by this session (their video build caches kept in scratch/content-session/demo/build-cache); lls-140 stays while an audit of its episode 7 stills runs.
<!-- SECTION:FINAL_SUMMARY:END -->
