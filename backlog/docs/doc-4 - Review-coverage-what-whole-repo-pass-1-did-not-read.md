---
id: doc-4
title: 'Review coverage: what whole repo pass 1 did not read'
type: other
created_date: '2026-11-11 06:53'
---

This replaces board ticket LLS-5.7 (whole repo review, passes 2 and 3).
Since 2026-11-11 the board holds code tickets only (doc-1), so a review
pass is not a ticket. A pass is run on `main`, and each finding it makes
becomes a bug ticket under LLS-5, the way LLS-5.6 produced LLS-5.8 to
LLS-5.15.

## What pass 1 did not cover

1. concepts internals
2. payments provider details
3. SMTP config parsing
4. entities and down migrations
5. `world.ts` geometry
6. `VectorPlot` maths
7. several windows
8. most unit test bodies
9. svg and figures tests

## How the next passes run

1. Passes 2 and 3 use reviewers not anchored on pass 1: they are given
   the code, not pass 1's findings.
2. A pass that finds nothing new ends the review.
3. Each pass records here which of the areas above it read, with the
   commit it read.

## Passes run

None yet after pass 1 (2026-11-10).
