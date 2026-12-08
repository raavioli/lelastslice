---
id: decision-38
title: Where episode video files live
date: '2026-12-07T12:07:29Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
decision-37 adds one MP4 per episode: about 3 to 4 MB a minute measured on the prototype; an 18 panel episode ran 3 minutes 40 seconds. Across 67 courses of 6 to 12 episodes this is hundreds of files, and gigabytes over time.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, founder to decide. Options: (a) plain git, simplest, grows every clone; (b) Git LFS, keeps clones small, needs LFS storage and its quota; (c) object storage with the course format holding a link, the repo holds only the source (storyboard, figures, staging), and video is rebuilt from source; (d) build video at deploy from source. Recommendation (inference): (c) or (d), since the video is fully rebuilt from tracked source in about 2 minutes per episode, so the MP4 is a build output, not source.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The choice decides how LLS-82 stores and validates video and how LLS-83 serves it.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Decide later, keep MP4s in scratch until the pilot is approved.
<!-- SECTION:ALTERNATIVES:END -->
