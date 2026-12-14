---
id: decision-41
title: Hosted CI on the exact pull request head is the merge gate
date: '2026-12-14T09:46:34Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Through 2026-12-14 lls-ticket section 9 required a ci-local exit 0 at the pinned head before every merge, on top of the hosted CI run. On PR #147 the curriculum session ran ci-local before the PR, hosted CI on the PR, then ci-local again at the same head before the merge, all green, and the founder asked why. Since decision-39 every job runs on GitHub hosted runners by workflow_dispatch.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-14, relayed by the curriculum session and confirmed to the platform session the same day: a pull request merges when a hosted CI run whose head sha equals the pull request head is green in every job, and the merge is pinned to that sha with --match-head-commit. A ci-local exit 0 is no longer required before a merge. ci-local stays for runs before a push where a failure would be costly. Applies to lelastslice only.

Clarified by the founder the same day: a costly push is the first push of a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt). ci-local runs once, scoped to the changed paths, before that push, so lint and tests are green before review and approval; it does not run again before the merge.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
lls-ticket section 9 and the default Definition of Done item 3 change (LLS-118). The image build proof is the hosted images job, part of the same run. A failed job is read from its log before any rerun; a ticketed flake gets one rerun of the failed jobs, recorded on the pull request.
<!-- SECTION:CONSEQUENCES:END -->
