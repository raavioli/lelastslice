---
id: LLS-74.1
title: >-
  Local CD: a dispatched deploy of a main commit runs on this Mac, and a smoke
  test passes
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-18T11:34:22Z'
updated_date: '2026-12-18T12:24:33Z'
labels:
  - deploy
  - ci
milestone: m-1
dependencies: []
parent_task_id: LLS-74
priority: high
ordinal: 150000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The first CD slice of LLS-74, founder 2026-12-18: local first (decision-34, host ruling 2026-12-08), dispatched like CI (every workflow stays workflow_dispatch only). Domain, HTTPS and real mail wait on decision-34 items 2 to 6. Plan: (1) .github/workflows/cd.yml, dispatched with a full main commit sha: refuses a sha that is not on main or has no green hosted CI run on it (decision-41), builds the server and web images for linux/arm64 and pushes them to GitHub Container Registry tagged with that sha. (2) deploy/compose.prod.yaml: Postgres, the server and the web front end from those images, pinned by sha, ports bound to 127.0.0.1 only, no Mailpit and no Ollama. (3) `deploy/deploy-local.sh SHA`: pulls the images, runs the production compose under its own Colima profile (not testdb, which the tests own), waits for the health check, runs the smoke script, and on any failure goes back to the last good sha and says so. (4) `deploy/smoke.sh URL`: the campus answers, the catalogue lists the real courses, an episode cheat sheet loads, a server health check passes. Each script gets a test with a negative control, as deploy/preview.test.sh does. (5) docs: docs/architecture.md, Server, and a deploy runbook. Known limit, stated in docs/deploy.md: going back to the last good sha cannot undo a database migration (the server exits at start when the database holds a migration its binary lacks), so a rollback past a migration fails and the script says to restore from backup (LLS-77). Out of scope: sign in on staging (needs real mail, LLS-75), backups (LLS-77), auto deploy on merge (would need a new decision on the dispatch-only rule).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 cd.yml, dispatched with a main commit sha that has a green hosted CI run, publishes the server and web images tagged with that sha; dispatched with a sha not on main or without a green run, it refuses and publishes nothing
- [ ] #2 deploy/compose.prod.yaml runs Postgres, the server and the web front end from the published images, without Mailpit or Ollama, on 127.0.0.1 only
- [ ] #3 `deploy-local.sh SHA` runs that commit on this Mac and smoke.sh passes against it; a deploy whose smoke fails goes back to the last good sha
- [ ] #4 Demo: the founder opens the locally deployed app at its address on this Mac and a cheat sheet prints on one page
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
State at session 1ebd1cc1 close, 2026-12-18, founder ruling: the lane stays uncommitted for the next session. Lane /Users/luceferin/dev/lelastslice/.claude/worktrees/lls-74.1-local-cd, branch ci/lls-74.1-local-cd, base a297c56, 20 paths uncommitted, not yet read by the founder. Built by lls-implementer test first: cd.yml (dispatch only, gate on a green ci.yml run at the exact main sha, environment pilot, scripts from main, tag never overwritten, both images secret checked before push), deploy/cd-gate.sh, tag-free.sh, secret-check.sh, smoke.sh, deploy-local.sh, compose.prod.yaml (ports 8180 and 8181, 127.0.0.1 only), docs/deploy.md. Tests at close, rerun by the parent: cd-gate 43, cd-workflow 30, tag-free 10, smoke 26, deploy-local 35, compose 61, ci-local 111, ci-hosted 17, ci-scope 60, secret-check 47 with its docker half on colima-testdb; both real images built and scanned clean, planted .env and private key caught. Review pass 1 (Opus 1 high 4 medium 6 low; Grok 4.7 High 3 high 1 medium 2 low): all fixed except Grok high 3 (server image lacks bash), rejected by measurement (debian:trixie-slim has bash and grep). Founder decisions 2026-12-18: local CD dispatched, images in GHCR and PUBLIC (repo is public; a GITHUB_TOKEN package inherits it), GitHub environment pilot created with a main only branch policy (read back). Next, in order: review pass 2 (Opus) until no high or medium; ci-local; founder read in VS Code; commit, PR, hosted CI, merge on the founder word; then the first deploy: create the Colima profile pilot (colima start --profile pilot --activate=false), dispatch ci.yml on main, dispatch cd.yml with that sha, make both GHCR packages public once (docs/deploy.md, First publish: make the packages public), read the environment pilot branch policy back with gh api (docs/deploy.md, First deploy's check; one policy, main, type branch) and dispatch cd.yml from a branch as a check of the job if only, run deploy-local.sh, smoke, demo to the founder. Review files: scratch/LLS-74.1/.
<!-- SECTION:NOTES:END -->
