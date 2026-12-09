---
id: decision-38
title: Where episode video files live
date: '2026-12-07T12:07:29Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
decision-37 adds one MP4 per episode: about 3 to 4 MB a minute measured on the prototype; an 18 panel episode ran 3 minutes 40 seconds. Across 67 courses of 6 to 12 episodes this is hundreds of files, and gigabytes over time.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-09: option (c). Episode MP4s live outside git; the course format holds a link to each episode's video, and the server serves it from a media folder: local disk for the local first pilot (decision-34), object storage once hosted. The video builder moves from the git ignored scratch/ into the repo, so every MP4 is a build output rebuilt from tracked source. Measured at the ruling: the Matrices MP4 is 39.6 MB for 7 min 13 s, and the builder sits in scratch/content-session/math101-ep2-matrices/video/src, which git ignores.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The choice decides how LLS-82 stores and validates video and how LLS-83 serves it.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Decide later, keep MP4s in scratch until the pilot is approved.
<!-- SECTION:ALTERNATIVES:END -->
