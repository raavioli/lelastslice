---
id: decision-53
title: >-
  How LLS-168 proves the window tests no longer fail under load, now that full
  suites run on hosted CI
date: '2026-12-24T20:57:30Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-168 (the window unit tests stop failing under machine load) has acceptance criterion 2: ten consecutive full web unit runs pass while the machine is loaded, with a load average above the core count recorded per run. The founder ruled on 2026-12-24 (about 16:50 IST) that full suites run on GitHub hosted CI, not on this Mac, and earlier that day (11:28) that only one heavy job runs at a time. Ten full runs on the Mac under load are both heavy and local, so the criterion cannot be met as written without a new word from the founder.

Measured on 2026-12-24 and 25: the same flake class hit three gates in one day. names.edge.world, content and plannedSeason failed in sub slice A to C builds under a load of 14 to 60. windows.test.tsx failed on hosted CI run 51655636055, because the LLS-38 roadmap timers were created after vi.useFakeTimers when the catalogue answered late; that one was fixed in PR #201 by waiting for the requests to settle. That builder reproduced it on a quiet Mac with 8 to 10 busy loop processes, 3 failures in 6 runs, and showed the fix held 8 of 8 under the same load.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling, 2026-12-25 (platform session 9ec9d6de; answered before 07:37 IST, measured): alternative 2. LLS-168 acceptance criterion 2 becomes ten hosted CI runs of the web job on the pull request head, each passing. No full suite runs on the Mac for it.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Hosted runners are not loaded, so these ten passes show the tests are stable on a quiet machine, not that they survive load; the founder chose this knowing that. A builder may still reproduce a failure locally on one named file under synthetic load while fixing it, within the one heavy job rule. LLS-168 criterion 2 is reworded to match.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
1. Recommended: synthetic load on the named files. For each test the ticket names, run its file 10 times alone on the Mac under 8 to 10 busy loop processes (the method measured in PR #201), before and after the fix, and record each run; then 3 hosted CI runs on the PR head. Light enough for the one heavy job rule, and it reproduces the failure on demand. Gives up: it proves the named files, not the whole suite at once.
2. Ten hosted CI runs of the web job on the PR head. Gives up: hosted runners are not loaded, so a pass there says little about load.
3. Keep the criterion as written and run ten full local suites in a window the founder sets aside. Gives up: about an hour of a loaded Mac, against the one heavy job rule.
<!-- SECTION:ALTERNATIVES:END -->
