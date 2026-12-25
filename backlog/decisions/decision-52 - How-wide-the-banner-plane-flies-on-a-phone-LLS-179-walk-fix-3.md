---
id: decision-52
title: How wide the banner plane flies on a phone (LLS-179 walk fix 3)
date: '2026-12-24T20:57:17Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The plane that tows the campus banner is sized with clamp(least, share, most): its width is a share of the map width, but never under least and never over most. Today it is clamp(330px, 40cqw, 480px), where 40cqw means 40 in every 100 pixels of the map width.

Counting it out on a phone 390 px wide: 40 in every 100 of 390 is 156 px, which is under the least of 330, so the plane is 330 px, 85 in every 100 pixels of the screen. Plane and banner cover the campus edge to edge (measured by the Fable walk of 2026-12-25, shot 53). On a laptop 1280 wide: 40 in every 100 is 512, over the most of 480, so the plane is 480.

The banner text grows with the plane: it is 23 drawing units tall, about 4.8 px of text for every 100 px of plane (Fable, by calculation). So a 260 px plane gives about 12.5 px text, and a 272 px plane gives about 13 px. The smallest text elsewhere in the app is 13 px (.lbl-item) and 14 px (--text-xs), measured.

The walk proposed clamp(260px, 56cqw, 480px). Fable found that its 56 share makes the plane bigger than today between about 464 and 1200 px of map width (at 768: 330 px today, 430 px then), and that 260 px puts the text under the app minimum. LLS-179 built the other six walk fixes and held this one for the founder.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling, 2026-12-25 (platform session 9ec9d6de; answered before 07:35 IST, measured): alternative 1. The banner plane is clamp(272px, 40cqw, 480px). On a 390 px phone it is 272 px, 70 in every 100 pixels of the screen, with banner text of about 13 px, the same as the smallest text in the app. From 825 px of map width up it is unchanged.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
LLS-179 fix 3 is built to this clamp, test first, with a test at 390 px that fails on the old 330 px floor. The plane still covers most of a phone screen; a smaller plane would need smaller banner text than the rest of the app.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
1. clamp(272px, 40cqw, 480px), recommended: 272 px on a 390 phone (70 in every 100 pixels), 13 px text, the same as the app smallest; unchanged at 825 px of map width and above. Gives up: the plane is still most of a phone screen.
2. clamp(260px, 40cqw, 480px): 260 px on a phone (67 in every 100), 12.5 px text, under the app minimum. Gives up: banner text smaller than anything else.
3. clamp(260px, 56cqw, 480px), as the walk proposed: as option 2 on a phone, and a bigger plane than today on tablets. Gives up: tablets get more cover, the opposite of the aim.
4. Leave it at 330 px. Gives up: the plane keeps covering a phone campus edge to edge.
<!-- SECTION:ALTERNATIVES:END -->
