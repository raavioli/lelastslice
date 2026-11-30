---
id: doc-11
title: 'LLS-2 Release notes: desk notes follow you between devices'
type: other
created_date: '2026-11-29 14:03'
---

## Who it is for

Learners who write desk notes while they study, and the founder, who reviews
the account rules.

## What changed

Desk notes now belong to your account. Write a note on one device and it
appears on your other devices once they are signed in: a sync runs on focus,
without a reload. Deleting a note on one device deletes it everywhere. The Notes
window lets you add and remove notes, not edit them. Signing out wipes the notes
from that device, and signing in again brings them back from the server. Nothing
is wiped when the last push failed, or when a note is refused or still unsent.

After you sign in on a device that still holds another account's notes, the
Notes list is empty and the new note box and its Add button are disabled until
your first sync has run; that sync removes the other account's notes from the
device and brings yours. It is usually a moment. Before it touches the device
the sync asks the server who is signed in, and for as long as that question
gets no answer, for example with no network, the list stays empty and the box
disabled. Anything typed in the
new note box and not yet added is emptied when that happens, and when the
device is wiped at sign out, so the next account never sees it. Bookmarks and
reminders stay usable throughout.

The same empty, disabled Notes section also shows for a moment on every page
load, on any device that has an owner, while the page finds out whether anyone
is signed in (the session check, a different question from the sync's above).
That includes your own device, and a device where nobody is signed in but an
account's notes are still held (an expired session, cleared cookies, or a sign
out whose wipe was blocked by a failed last push). It ends when the session
check answers that the device's own account is signed in, or that nobody is.
If the session check fails, the page treats you as signed out and the notes on
the device show again. If it answers with a different account from the
device's owner, the section stays empty and disabled until that account's
first sync has run, as described above. Only a device that no account owns
never shows it.

## How to see it

1. Sign in by email on two browsers and open Notes in both.
2. Add a note in the first. Focus the second; the note appears.
3. Sign out in the first and open Notes: it is empty.
4. Sign in again: the note is back.

## What did NOT change

Bookmarks and reminders stay on the device; only notes sync in this slice.

## Claude's call, founder to review

- Claude's call, founder to review: notes written signed out and not yet
  uploaded go up to the account that signs in when the device has no owner. They
  are wiped only when the device still belongs to the previous account (for
  example its last push failed at sign out). Decision 10 says they upload to
  whichever account signs in; the spec states the cost.
- Claude's call, founder to review: a lone surrogate character in a note is
  sent as U+FFFD, so the server copy differs by that character.
- Claude's call, founder to review: changes dated more than a day ahead are
  set aside on the device and not sent.
- Claude's call, founder to review: the sign out wipe keeps only the fields
  this build knows and drops unknown top level and course level fields that a
  newer build wrote, although a normal save carries them. Open for the founder:
  privacy against forward compatibility.

## Known gaps

- The Notes window subtitle still says notes stay on this device. It is now
  false and needs the founder's wording, built by lls-ui-builder. Slice 1
  should not land while it stands.
- A device more than a day fast with more than 25 future dated changes lands
  none until its clock is right (the 26th refusal stops the run).
- The editor has no 20000 character limit and shows no notice for a refused
  note.
- There is no Sign out control on /demo.

Ticket: LLS-2.
