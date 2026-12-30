---
id: decision-59
title: >-
  HyperFrames replaces decision 38 for the MATH 101 videos, built and rendered
  on the Zephyrus
date: '2026-12-30T11:44:58Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Decision 38 makes each episode video from skia pictures of kit SVG pieces, Kokoro narration and ffmpeg. The LLS-183 trial on the Mac showed HyperFrames, given the episode text and the kit (run 3), telling the story in 17 minutes of building against days of hand written skia scenes. The founder liked that result.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-12-30: every MATH 101 episode video (vectors, matrices, rounding, sequences, softmax, surprise) is rebuilt with HyperFrames 0.10.75, locally on the Zephyrus, offline, with Cursor building and Claude orchestrating and checking facts. LLS-185 is withdrawn; LLS-191 and docs/specs/hyperframes-video.md carry the work.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The skia path of packages/video stops for new films once each HyperFrames film is approved. The reviewed narration and captions are reused, so pacing stays as it is. Where the HyperFrames source lives in git is settled at the LLS-191 pilot gate.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Keep decision 38 until a whole episode trial is reviewed (LLS-185 as written), rejected by the founder in favour of converting all videos.
<!-- SECTION:ALTERNATIVES:END -->
