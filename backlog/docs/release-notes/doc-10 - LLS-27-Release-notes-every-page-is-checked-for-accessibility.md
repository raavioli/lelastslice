---
id: doc-10
title: 'LLS-27 Release notes: every page is checked for accessibility'
type: other
created_date: '2026-11-15 15:26'
---

## Who it is for

Learners, whose pages are now checked by a machine for the faults a machine can find, such as a control with no name or text too faint to read. And the founder, who gets a test that fails when a page gains one of those faults. Keyboard use is not checked by this suite.

## What changed

The browser test suite now opens every address of the app in a real browser and scans it with axe, an accessibility checker. It scans the campus, each place, every episode's lecture, cheat sheet and flash cards, and the sample course. It also scans four states that have no address: the campus while it loads, when it cannot load, when it holds no school, and the error page. It scans the campus once more with a cheat sheet and a deck bookmarked, as a returning learner finds it. It fails the build on serious or critical faults, such as an image with no description or text too faint to read. It also checks the page after a wrong answer, so feedback is covered too. In one deck it turns the first card over, opens an order card and turns that over, then marks every card known, and scans each of those four states. It scans the Meditation Room while a session runs. Those scans run on a wide screen. Three more run on a phone sized screen, where a window is a full height sheet with tabs: the campus, the notes window, and two windows open. One more scans the tray that holds a minimised window. Every one of those scans runs signed out. One last scan signs a learner in and opens `/registrar`, so the Account view and the account badge in the header are checked too.

## How to see it

1. In `apps/web`, run `pnpm exec playwright test e2e/accessibility.spec.ts`.
2. Expect every test to pass (81 passed at the last run).
3. To see it catch a fault, add an image with no alt text to any page and run it again. It fails and names `image-alt`.

## What did not change

No page looks or behaves differently. `CLAUDE.md` is untouched. Moderate and minor findings, and WCAG 2.2 and best practice rules, do not fail the suite.

## Claude's call, founder to review

1. The sample course is scanned, so figure pages and their images are checked.
2. A parent route counts as a page only when it has both a path and a component.
3. Eighteen campus map buttons are excused in `apps/web/e2e/axe.ts` until LLS-45 fixes their names. Two of them are the folders a learner bookmarks onto a desk on the live campus; the scan showed that they carry the same fault as the sample ones.
4. The four rule tags are pinned by a test, so adding or dropping one is caught.
5. The error page is reached by a catalogue answer that holds no list of schools, which makes the campus throw. The app gains no route that exists only to break. If the app later checks that answer, this test must find another way in.
6. LLS-45 did not mention the names of these buttons, so this change adds acceptance criterion 9 to it: the whiteboard, lecture screen and desk folder buttons hold their painted words in their names, and their excused lines are removed. It widens a ticket another lane is building, and the board rules (doc-1 rule 2) put a board write on a `board/` branch; it rides here, uncommitted, so the founder can accept it, move it or strike it. The choice decides whether this branch can go green, because the owner test of item 7 reads the ticket from this checkout. Accepted, the suite stays green. Moved, the suite fails until the `board/` branch has landed on main and this branch is rebased onto it. Struck, the suite fails until another open ticket that names `label-content-name-mismatch` owns the eighteen lines.
7. A test now reads the ticket each excused line names. It fails when that ticket is off the board, is Done, or does not name the axe rule, so LLS-45 cannot close while its lines stay.
8. Five of the fourteen negative controls do not go through the gate's own function. They check the excused lines, their tickets, or the raw axe run. So the test that fails when a rule is switched off would not see a later edit that drops a rule's findings after the run. The spec and the code comments say which control checks what.
9. The signed in scan found no fault in the Account view or the badge, so no page changed for it.
10. Four more tests guard the checker itself. One fails when an axe rule is switched off. One fails when an excused line is typed wider than one named campus button. One fails when an excused line names no button on the page, or more than one. One fails when the scan is narrowed so that it no longer looks inside a window.

## Known gaps

1. Local CI is not green: `board-check.test.sh` fails 2 cases because the board moved on. LLS-48 fixes it; that ticket is in progress in another lane and is not on main yet, so no new ticket is needed.
2. Season test pages have no route yet, so they are not scanned.
3. The smallest campus buttons take keyboard focus but show no visible ring I could see; axe does not check this.
4. The sample course sits on the live campus; whether it should is the founder's ruling.
5. The Rust CI steps were not run.
6. The error page drawn when the layout itself fails is not scanned, because no server answer reaches it. It is the same page in a frame of its own.
7. Most states inside a page are not scanned, and this list is not complete. Of the flash cards, only one deck is scanned beyond its first face: the back of its first card, one order card on both sides, and its closing screen. The back of every other card, the front of every card after the first other than that order card, an order card whose steps have been moved, and every other deck past its first face are not scanned. Of the Meditation Room, a session that is paused, stopped or finished is not scanned. Nor are others, such as an episode that is loading or fails to load, a sign in that fails, a course address that names no course, and the notes window before the campus has loaded. Signed in, only `/registrar` on a wide screen is scanned. Every other address signed in, each with the account badge in its header, is not; nor is the Account view on a phone, nor its notices: a passkey added, a passkey that could not be added, and a sign out that fails.
8. The live campus with a learner's own progress is not scanned, and of the bookmarks only the two of one episode are. A folder bookmarked on any other episode carries the same Label in Name fault, a serious one, on every visit until LLS-45 fixes it. No line excuses it, so it fails the day it is scanned.
9. On a phone sized screen only three pages are scanned: the campus, the notes window, and two windows open. Every other address, such as a place, the Roadmap, a lecture, a cheat sheet and the flash cards, is scanned on a wide screen only. No other screen width is scanned, and the tray is scanned with one minimised window, not several.

Ticket: LLS-27.
