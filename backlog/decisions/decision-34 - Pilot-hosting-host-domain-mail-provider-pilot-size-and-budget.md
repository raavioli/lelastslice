---
id: decision-34
title: 'Pilot hosting: host, domain, mail provider, pilot size and budget'
date: '2026-12-07T09:40:22Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
M1 ends with a pilot launch to the pilot group and friends (decision-33). deploy/ has images and a local compose only: no production compose, no TLS, no host, no image publish, and no production mail provider (docs/architecture.md, Server). Tickets LLS-74 to LLS-77 wait on this. Measured 2026-12-07 on main c545c34.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-08 on item (1), the host: hosting is done locally first, on our own machine, before any cloud host. Items (2) to (6) stay open.

Proposed, founder to decide: (1) the host, (2) the domain name, (3) the mail provider, (4) how many pilot users, (5) a monthly budget ceiling, (6) whether Ollama runs in the pilot (it sets the machine's memory). Recommendation (inference, prices not yet researched): one small virtual machine running the production compose from the CI images, HTTPS by an automatic certificate, Ollama off for the pilot.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Hosting has calendar lead time (accounts, DNS, mail verification), so it starts in week 1 beside the code work. A managed container host stays the launch plan in docs/architecture.md; the pilot machine is a stepping stone.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
A managed container host now (closer to launch, more setup). The founder's own machine exposed by a tunnel (cheapest, not always on).
<!-- SECTION:ALTERNATIVES:END -->
