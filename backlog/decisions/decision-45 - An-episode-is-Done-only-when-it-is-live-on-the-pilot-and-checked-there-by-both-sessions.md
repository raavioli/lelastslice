---
id: decision-45
title: >-
  An episode is Done only when it is live on the pilot and checked there by both
  sessions
date: '2026-12-19T10:17:02Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
On 2026-12-19 the founder asked whether MATH 101 was on the portal, to send friends links that day. Measured at 15:44 IST: the pilot runs on this Mac only, at 127.0.0.1 with no domain or HTTPS (decision-34; docs/deploy.md, "Out of scope"); it was not running (the Docker daemon was off); sign in is off until LLS-75; a cd.yml run for eeb78c0 was in progress. The founder held the links and asked the platform session to propose public hosting as a decision. The founder also asked that curriculum and platform work together so that finished content reaches the platform. Until now an episode ticket closed at merge, and nothing tied a merge to a deploy or to a check of the live episode.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-19, for every course episode from episode 7 on: an episode is Done only when it is live on the pilot and checked there.

1. Curriculum merges the episode's pull request (decision-43: notes and video in one pull request).
2. Curriculum hands the platform session a deploy request: a message to that session and a note on the episode ticket naming the merge sha.
3. The platform session dispatches ci.yml on main at that sha, then cd.yml with it (docs/deploy.md, "Deploy a main commit"), brings the stack up, and smoke tests the episode's page.
4. Curriculum opens the live episode on the pilot (story, notes, handout, deck and video play) and only then ticks the ticket's last Definition of Done item and moves it to Done.

The video ticket closes with its episode.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
What is on main and what is live cannot drift apart unnoticed for an episode. An episode ticket stays In Progress after its merge until a deploy runs, and deploys run only when a person dispatches them (docs/deploy.md: no workflow runs on a push or a merge). The pilot is reachable only on this Mac until the public hosting decision the platform session is to propose; this rule does not depend on it, and applies to the public site once it exists.
<!-- SECTION:CONSEQUENCES:END -->
