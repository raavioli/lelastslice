---
id: decision-48
title: 'The pilot demo link: Tailscale Funnel, on only during a demo'
date: '2026-12-22T09:37:58Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Founder request 2026-12-22: share the product page (LLS-162) and the pilot with friends and the pilot group, then gather feedback. The hosted pilot (LLS-74, 75, 77) waits on the domain name (decision-34, proposed). The pilot runs on the founder machine at 127.0.0.1:8181.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
The pilot is shown to friends and the pilot group through Tailscale Funnel: an https ts.net address pointed at the pilot's web port 127.0.0.1:8181, switched on only while a demo runs and off after it. This lifts the founder's 2026-12-19 ruling of no temporary tunnel, which was given in a platform session and recorded only in that session's handover, for this use alone. The switch is one script with a test (LLS-166), and it refuses to open the link while the product page's feedback address is missing or the pilot fails its smoke check.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The demo works only while the founder machine is on and the link is switched on. Friends cannot sign in until real mail exists (LLS-75). The hosted pilot of decision-34 is unchanged and still the route to launch.
<!-- SECTION:CONSEQUENCES:END -->
