---
id: LLS-44
title: 'Agents: spec first and context7 in every builder and reviewer'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-12 06:11'
updated_date: '2026-11-12 18:57'
labels:
  - tooling
  - agents
dependencies: []
priority: high
ordinal: 58000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-11-12. The project agents (.claude/agents: lls-implementer, lls-ui-builder, lls-reviewer, lls-story-drafter, lane-verifier) mention context7 0 times and have no spec step. In session f27714a4 no context7 query was made for four landed PRs, and reviewers found stale spec lines in four separate passes. Add to each definition: (1) spec first: before code, name the docs/specs sections (for content, the course docs story-bible.md, visual-spec.md, pipeline.md) that state the behaviour, and change the spec in the same change; the reviewer checks code against spec; (2) library facts: use context7 when the agent can reach it, else read the installed package source and label the claim as such; the parent session puts its context7 answers into the brief; the reviewer flags any library claim with neither source. context7 can lag the installed version (react-router: docs to 7.13, installed 8.5.1), so a version specific claim is checked in the installed source.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Each listed agent definition carries both rules, and a test or guard script checks that every agent definition names context7 and the spec step (negative control: remove one, see it fail)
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
Scope, 2026-11-12 (session 92616494): the founder asked for the rules in every builder and reviewer agent in .claude/agents. lane-verifier is not in this repo; it is the user level file ~/.claude/agents/lane-verifier.md, which a repo guard cannot see, so it is out of this ticket. The guard covers every .claude/agents/*.md in the repo, default deny, with lls-test-runner exempt (it runs tests and neither builds nor reviews).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #92, landed as 0d00eb6 on 2026-11-13. Four builder and reviewer agents carry Spec first and Library facts (context7) rules; tools grant mcp__context7__*; lls-ticket SKILL.md puts spec sections in the plan and context7 answers in the brief; .github/scripts/agent-rules.sh (251 test cases) enforces both in ci.yml tooling and ci-local. 15 Opus review passes; 81 of 83 mutants killed.
<!-- SECTION:FINAL_SUMMARY:END -->
