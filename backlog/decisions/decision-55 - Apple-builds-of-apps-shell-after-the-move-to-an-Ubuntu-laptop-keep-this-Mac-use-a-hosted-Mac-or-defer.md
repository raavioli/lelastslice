---
id: decision-55
title: >-
  Apple builds of apps/shell after the move to an Ubuntu laptop: keep this Mac,
  use a hosted Mac, or defer
date: '2026-12-26T19:50:52Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Founder ruling 2026-12-27: the new laptop runs Ubuntu Linux only, and the founder moves to it at the end of the laptop move (LLS-186). docs/architecture.md plans apps/shell as a Tauri 2 project that wraps apps/web for macOS, Windows, Linux, iOS and Android, "planned, M4; not created yet"; measured on main db53cd0, there is no apps/shell folder. Building and signing for iOS needs Xcode, which runs only on macOS; the macOS desktop bundle and its signing need macOS too (inference: Apple's tools are macOS only). Linux and Android builds can run on the Ubuntu laptop (inference, to confirm when M4 starts). This Mac stays on through the move as the pilot's rollback, so nothing breaks now whichever way this goes.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, founder to decide. Recommendation: (c) defer. Nothing in this repo builds for Apple today, so no build path is lost by the move; decide when M4 starts, with this Mac as the default if it is still in service then.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
With (c), the laptop move does not install Xcode or Apple signing anywhere and LLS-186 closes without an Apple build path. What (c) gives up: the first iOS build would be proven later, at M4, and if this Mac is retired before then, the choice becomes (b) by default. No code ticket waits on this decision.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
(a) Keep this Mac as the Apple build machine: Xcode and signing stay where they are; costs a second machine kept updated, signed in and reachable over the tailnet.
(b) A hosted Mac for Apple builds, such as GitHub hosted macOS runners dispatched by hand like every workflow here: no machine to keep, but paid runner minutes, and signing certificates held as repository secrets.
(c) Defer until M4 (recommended).
<!-- SECTION:ALTERNATIVES:END -->
