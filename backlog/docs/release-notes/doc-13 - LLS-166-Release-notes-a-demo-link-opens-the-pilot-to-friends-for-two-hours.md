---
id: doc-13
title: 'LLS-166 Release notes: a demo link opens the pilot to friends for two hours'
type: other
created_date: '2026-12-22 21:44'
---

## Who it is for

The founder. This is a back end tool with nothing new on screen, so it
gets this note and no demo walk.

## What changed

One script, `deploy/demo-link.sh`, lets friends open the pilot from
anywhere through a Tailscale Funnel (decision-48). It has three words:

- `on` runs its checks, then opens the link and prints the address and the
  product page.
- `status` says closed, open with the minutes left, or unknown.
- `off` closes it and checks that it closed.

The link closes by itself after 2 hours at most. It also ends with a reboot
or a Tailscale restart, and nothing reopens it on its own. Friends can look
but cannot sign in yet (LLS-75).

## How to see it

There is nothing to see on the front end. When you want a friend to look,
ask Claude to open the link; Claude runs `on`, sends you the address, and
runs `off` after.

## What did NOT change

- The pilot itself, its address on this Mac, and the app.
- Nothing opens at start or after a reboot.

## Claude's call, founder to review

- Tool missing: when Tailscale or jq is not installed, every command says
  so and stops, and `on` also needs gh and curl. The gh and curl cases
  each have a test; the Tailscale and jq cases do not. You did not ask
  for it.
- `on` refuses a time limit it cannot read, and the timer is refused
  without a deadline. The address is printed as OPEN only after the timer
  has started, so a printed address always has a clock behind it.
- A test only switch, `LLS_DEMO_TEST_TERM_AT_START`, ships inside
  `deploy/demo-link.sh`. It acts only when set to exactly `yes`, which
  nothing sets on this Mac outside the tests.

## Your rulings of 2026-12-22, built as you decided

- `on` refuses to open while the comment card has no address, so friends
  never see a page that cannot take their feedback.
- When a Funnel is still showing, the script clears every Tailscale Serve
  and Funnel setting on this Mac without asking, and says so. That is
  `tailscale funnel reset`. `off` does it, and so does any command that
  closes a leftover or failed link: `on` and `status` sweep first, and an
  aborted `on` closes what it opened.

## Known gaps

- It has never run against the real Tailscale. The tests use a stand in
  for it: 102 checks pass on this Mac at the working tree after
  e841d43. The first real use needs these from you: the feedback address,
  Funnel allowed once in the Tailscale admin console, and HTTPS
  certificates enabled there if they are off.
- A test helper written for this ticket once stopped every process on the
  Mac. It was fixed before any push to main; LLS-172 sweeps the same
  mistake everywhere else.

Ticket: LLS-166.
