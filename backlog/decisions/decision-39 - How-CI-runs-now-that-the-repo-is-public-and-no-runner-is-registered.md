---
id: decision-39
title: How CI runs now that the repo is public and no runner is registered
date: '2026-12-08T15:57:36Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Measured 2026-12-08: the repository is public, and GitHub lists 0
self-hosted runners for it (the Mac runner that was registered is gone).
Every job in `.github/workflows/ci.yml` runs on `[self-hosted, linux,
arm64]`, so no GitHub CI run can start; the one run queued today was
cancelled. PRs #127 to #130 were merged on ci-local results alone.
`ci.yml` starts only by `workflow_dispatch`, which an existing test
enforces.

GitHub's billing page (checked 2026-12-08, "GitHub Actions" product
billing) says standard GitHub-hosted runners are free in public
repositories, and self-hosted runners are free too. The risk of a
self-hosted runner on a public repository is that a workflow started from
a fork would run outside code on that machine; that is our reasoning, not
quoted from GitHub, and `workflow_dispatch` only already blocks it today.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, for the founder. Options:

1. Move ci.yml to standard GitHub-hosted runners (`ubuntu-latest`),
   with Postgres and Mailpit as service containers, keeping
   `workflow_dispatch` only. Free for a public repository; nothing runs on
   the laptop. Recommended. Gives up: the arm64 runner image and its
   pinned toolchain would move to the hosted image, so the pins and the
   ci-local drift test must follow.
2. Register a self-hosted runner again (the laptop or a small server),
   keeping `workflow_dispatch` only. Same jobs as today; the machine must
   be online for CI to run.
3. Stay on ci-local only. No change; GitHub never checks a PR.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Option 1 needs one platform ticket (runs-on, service containers, pins,
drift test) and a first dispatched run as its demo. Option 2 needs the
runner registered and kept online. Under any option, `ci.yml` keeps
`workflow_dispatch` only while the repository is public.
<!-- SECTION:CONSEQUENCES:END -->
