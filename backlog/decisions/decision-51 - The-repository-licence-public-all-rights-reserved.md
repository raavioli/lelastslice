---
id: decision-51
title: 'The repository licence: public, all rights reserved'
date: '2026-12-24T08:27:46Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The repository raavioli/lelastslice is public on GitHub and carries no licence: no LICENSE file on main 448345c, GitHub reports none, and neither package.json nor Cargo.toml sets a licence field. With no licence the default is all rights reserved, but nothing says so, and the code, courses, story world and studio method can all be read. The founder asked on 2026-12-24 how to keep Le Last Slice uniquely placed.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-24, about 13:55 IST (platform session 9ec9d6de): the repository stays public, and a LICENSE file at the root states all rights reserved, held by Ravi Hindocha. It grants nothing beyond what GitHub's Terms of Service allow (viewing and forking on GitHub), and parts from others keep their own licences. LLS-177 adds the file.

The founder first chose to make the repository private, then chose to stay public once two costs were measured: CI moves to paid minutes on half the cores, and the pilot's ghcr.io images, which hold the built courses, must stay public for the anonymous pull in deploy/deploy-local.sh.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
CI stays free, on the 4 core public ARM runners. A notice protects the text and art only; ideas, the story world and the studio method stay readable by anyone. A later move to private would need the ghcr.io packages made private and a registry login in deploy/deploy-local.sh, as a code ticket. Third party parts are unchanged: dependencies are MIT, Apache-2.0, MPL-2.0 and OFL, none of which constrains this choice.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
1. Private repository plus the notice (chosen first, then dropped): hides the method and unreleased courses; measured 107 CI runs in 30 days at about 48 job minutes each, so an estimated 7,000 to 10,000 billed minutes a month on 2 core private runners, about 25 to 45 US dollars a month (inference), and the public images still expose the built courses.
2. Public with a split licence: platform code under a source available licence (FSL or BSL), courses, art and brand all rights reserved. Not chosen for now; can follow later.
<!-- SECTION:ALTERNATIVES:END -->
