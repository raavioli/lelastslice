---
id: LLS-5.7
title: 'Whole repo review, passes 2 and 3'
status: To Do
assignee: []
created_date: '2026-11-10 05:11'
labels:
  - review
dependencies: []
parent_task_id: LLS-5
priority: medium
type: chore
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The global rule reviews until a pass finds nothing new. Pass 1 did not cover: concepts internals, payments provider details, SMTP config parsing, entities and down migrations, world.ts geometry, VectorPlot maths, several windows, most unit test bodies, svg and figures tests. Each new pass gets reviewers not anchored on pass 1.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Pass 2 and pass 3 run on main; a pass that finds nothing new ends the review
- [ ] #2 New findings become subtasks of LLS-5
<!-- AC:END -->
