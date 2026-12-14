---
id: decision-40
title: >-
  Episode video is kept in a local Garage bucket now, and moves to a hosted S3
  compatible store later
date: '2026-12-14T08:47:21Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
decision-38 keeps episode MP4s outside git, on local disk for the local first pilot. In practice each MP4 lives only in the media folder of the lane that built it and is copied to the main checkout by hand, so removing a lane loses its video. Measured 2026-12-14: three episodes, 137.6 MB in all, the largest 53.7 MB (rounding, 657 s).

Options checked against current documentation on 2026-12-14: GitHub warns on a file above 50 MiB and refuses one above 100 MiB; Git LFS on the free plan includes 10 GiB of storage and 10 GiB of downloads a month, then turns off until the next month; Cloudflare R2 includes 10 GB a month free with free egress, but needs an account; the MinIO community repository is no longer maintained and ships as source only; Garage publishes a single node Docker image.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-14: a self hosted, S3 compatible bucket on our own machine for now; move to a hosted S3 compatible store when the product is ready for it.

- Garage, single node, on the colima-testdb Docker context, bound to 127.0.0.1 only, its data on a named volume.
- The bucket is the store of record for episode MP4s. A manifest tracked in git names each MP4 with its SHA-256 and size.
- One command uploads an MP4 when its episode lands; another fills any media folder from the bucket and refuses a file whose checksum does not match.
- The server keeps reading video from MEDIA_DIR on local disk; nothing in the server changes.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The bucket sits on the same disk as the repository, so it does not protect against losing this machine; every MP4 can still be rebuilt from tracked source, at about 11 minutes and new narration per episode. Founder 2026-12-14: no off machine copy for now; this machine is trusted to hold it. Moving to a hosted store later changes the endpoint and the keys, not the manifest or the commands. This amends decision-38 where it says local disk for the pilot.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Plain git (refused above 100 MiB, and every clone carries every version). Git LFS (free quota runs out with lanes and CI). Cloudflare R2 (free to 10 GB, needs an account; the likely hosted home later). MinIO (unmaintained). Google Drive (not S3 compatible, cannot serve video).
<!-- SECTION:ALTERNATIVES:END -->
