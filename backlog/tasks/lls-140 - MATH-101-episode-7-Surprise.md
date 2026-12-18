---
id: LLS-140
title: 'MATH 101 episode 7: Surprise'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-18T11:10:29Z'
updated_date: '2026-12-18T12:20:33Z'
labels:
  - content
milestone: m-1
dependencies: []
priority: high
ordinal: 147000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MATH 101 episode 7 (decision-36 order: 7 Surprise). Episode 6 closes on its promise: the Order Wheel stops on the salad, which held 0.090 of the row; how surprised should you be? Its distance left on the natural tape, about 2.408, against about 0.408 for the cookie. The course plan (courses/ai-engineering/docs/math-101.md, section 7) sets the ideas: surprise is the log of one over the chance; entropy is the expected surprise; cross entropy is the expected surprise when you predict with one set of chances and the world follows another, the loss a language model lowers; the extra surprise is the KL divergence; perplexity is the exponential of the cross entropy, and the base must match the units. By the staged episode pipeline, drafted in its lane from the first draft, uncommitted. Fable designs the episode and writes its story from the whole pizza business as real chains run it, with a first image that reads as current (phones only as chains use them today, with a source; founder 2026-12-18); Opus drafts and checks the maths and facts; reviews go to Gemini via Antigravity and Grok via Cursor (founder ruling 2026-12-17). The founder picks a pitch and reviews the story before notes, figures or video are made. Under decision-43 it ships with notes in the Vectors reference format and its video, ticketed with it, in one pull request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Facts drafted and checked against cited and primary sources (Shannon 1948; Cover and Thomas, Elements of Information Theory), in our own words
- [ ] #2 Fable pitches the story; the founder picks one and approves the story before notes, figures or video are made
- [ ] #3 Lecture, handout, deck, test questions and figures pass the validator and review to no high or medium finding
- [ ] #4 Notes and cheat sheet are in the Vectors reference format (bold lead ins, term and kitchen marks, short paragraphs and bullets)
- [ ] #5 Lands in one pull request with its video ticket's work and a green hosted run on its head (decision-43)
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
2026-12-18 (session d615a209), state at close: lane .claude/worktrees/lls-140-ep7-surprise (branch feat/lls-140-ep7-surprise) holds courses/math-101/episodes/surprise/ticket.json, 24 sourced facts; course.json has no entry yet. Notes (git ignored): scratch/content-session/math101-ep7-surprise (settled.md 11 items; stage1 check-worked.py 103 checks, 0 failed; stage2 pitches, rating.md, pitch-v3.md; fix-list-pitch-v3.md 14 items). Founder chose one combined pitch, the voice agent leading, after a three model rating (Grok, Gemini, Opus). Pitch v3 review round 2: not ready (Gemini 2 HIGH, Grok 5 MEDIUM). Next: ask the founder fix item 14 (prep forecasts are per store, so the chain row prep beat is unsourced; recommended: cross entropy on the voice agent's brand wide settings), then pitch v4, review, founder approval, then the story. AC1 note: Cover and Thomas and Kullback and Leibler 1951 could not be read; no fact cites them.
<!-- SECTION:NOTES:END -->
