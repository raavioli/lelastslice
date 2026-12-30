---
id: decision-58
title: >-
  The job runner of LLS-189: build it or not, pay for a Gemini route or not, and
  run Claude on the founder subscription
date: '2026-12-30T04:53:20Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-189 proposes `packages/runner`, a small program that takes a finished or planned lane through review, ci-local and later the build, and proves each result from exit codes and git. No code starts until the founder has answered three questions.

1. Build it at all? Today `.claude/workflows/lane-continue.js` says in its own header that an agent reports the exit codes it relies on, `.claude/bin/run-agent.sh` has no time limit, and nothing writes the ledger decision-46 asks for (read on main 5d0091c).
2. Pay for a Gemini route? None works on the present accounts, measured 2026-12-30. The gemini command line tool refuses a personal Google sign in. `cursor-agent` with `gemini-4-argon-high` exits 1: "Gemini Argon is not included in your weekly usage. Buy credits or switch to a Grok model to continue". The other Gemini names in Cursor were not tried, because a call could spend money. The Google Gen AI SDK needs an API key.
3. May the runner drive Claude on the founder's subscription? Anthropic says plan limits "assume ordinary, individual usage of Claude Code and the Agent SDK", and that developers building products or services should use an API key (code.claude.com/docs/en/legal-and-compliance, read 2026-12-30). It does not name a private tool run by the account owner.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, founder to decide. Recommendation:

1. Build slice 1 only (LLS-189.1): ci-local, review and cross family review of a finished lane, writing no lane files. Decide on slice 2 after it has run on three real tickets. Gives up: no build step, escalation or Agent SDK until then, and a new package to own for a part of the gain.
2. Pay nothing for Gemini now. Grok, through Cursor, is the one review family beside Claude. Gives up: a third view on a change, and any fallback when the Cursor allowance runs out. It also means Grok cannot build in the runner, because nobody would be left to review its work across families.
3. Yes, on the founder's own sign in, for this repo only, never offered to anyone else. Gives up: certainty. That this counts as ordinary individual use is inference from the page, not a ruling, and runner jobs draw on the same limits as the founder's own sessions.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
With the recommendation, LLS-189.1 can go to its plan gate, LLS-189.2, LLS-189.3 and LLS-189.5 wait for the three tickets, and LLS-189.4 stays unbuilt. No money is spent. When the Cursor allowance is used up, a job pauses until it resets.

Answer 2 is the wrong choice if Grok reviews start missing what a later pass finds, or if its limit stops lanes often. The records of slice 1 would show both.

A risk that stands whatever is chosen: the Claude Code docs say `--bare` "will become the default for `-p` in a future release" (code.claude.com/docs/en/headless, read 2026-12-30). Bare mode skips project agents and hooks and does not use the subscription sign in, so `.claude/bin/run-agent.sh`, which calls `claude -p --agent`, would stop working as it does now. Read the release notes before each Claude Code update. No ticket holds this yet.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Question 1, the runner:
(a) Slice 1 only, then decide (recommended).
(b) All five slices: the full chain sooner, on an unproven base.
(c) Only add a time limit and a ledger to `run-agent.sh`: cheapest, and exit codes stay reported by a model.
(d) Build nothing and keep routing by hand.

Question 2, Gemini:
(a) Pay nothing (recommended).
(b) Buy Cursor credits: no new code, and the cost per review is unknown. `.claude/bin/cursor-models.sh` sends a test prompt to every model Cursor lists apart from Claude and auto, so with credits on the account it must first be limited to the models we use.
(c) A paid Gemini API key with a monthly cap: needs LLS-189.4 and a place to keep the key.

Question 3, Claude:
(a) The founder's subscription (recommended).
(b) An API key: clearly within the terms, and every run costs money.
(c) Ask Anthropic first: certain, and slice 1 waits for the reply.
<!-- SECTION:ALTERNATIVES:END -->
