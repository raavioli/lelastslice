---
id: doc-9
title: 'LLS-43 Release notes: a window you tab into comes to the front'
type: other
created_date: '2026-11-16 18:05'
---

## Who it is for

Learners using the campus with the keyboard, and the founder, who reviews it.

## What changed

All of this compares with main.

1. When two windows are open and you press Tab into the one behind, that window now comes to the front. On main it stayed behind while it held focus. Pressing Escape then closes the window you are looking at. On main, Escape could act on a window hidden behind another, so the key seemed to do nothing or closed the wrong one.
2. That raise replaces the address in the address bar and adds no step to history. On main, Tab into a covered window added nothing, because nothing was raised. The cost now: the next Back can land on the same address and change nothing.
3. Marking a part of an episode done now raises the Episode window if another window covers it, and replaces the address. On main, the late move of focus to the "marked done" line put focus in a covered Episode window without raising it.
4. When a Meditation Room session ends while another window is in front of the room, the room now leaves focus alone. On main, if focus was on the bare page or already inside the covered room, the Start button took focus inside the covered room, so focus was hidden and the next Escape closed the room. On main the address was left alone too, and it still is.
5. When a window closes, focus goes to the window or page element that opened it only in two cases: the opener sits in the window now in front, or no window is left. Otherwise focus goes to the window now in front. On main, focus first landed on the opener and then moved to the window in front, so a screen reader could announce the opener. Now focus goes straight to the window in front; where it ends is unchanged for the usual close of the front window. The rule was needed because, with raise on focus, focus on an opener in a covered window would bring that window forward.
6. Raise on focus, which this diff adds, would have opened a race: when F6 lands while a newly opened window, or the window coming forward after a close, is still being drawn, a late focus step could pull the window F6 left back to the front and rewrite the address. Each focus step now asks which window is in front when it runs, so the window F6 chose keeps focus and the address. This is a fault the lane introduced and fixed, not a change from main: on main, after F6, focus already ended in the F6 window, in front and matching the address.

## How to see it

1. Open the running app and go to /notes. The Notes window opens.
2. Click Sign in. Registration opens over Notes.
3. Press Tab until focus is inside Notes. In the check I measured, with Registration not maximised and sitting over Notes, that took 7 Tabs; with Registration maximised it takes 5. Notes comes to the front and the address becomes /notes.
4. Press Escape. Notes closes, Registration comes back to the front, takes focus, and the address returns to /registrar.

## What did NOT change

The signed in Registration view behaves as on main. The Close button adds the same history steps as on main and leaves focus in the same place; the one change, that focus no longer passes through the opener on the way, is item 5. The Back button is unchanged except after a raise by focus, by Tab (item 2) or by the marked done line (item 3): the next Back can land on the same address and change nothing. On main, the marked done raise did not exist, so that Back brought the covered Episode window to the front.

## Claude's call, founder to review

1. Escape from a field in a covered window now closes the front window at once, rather than moving focus to the covered window, which would have raised it.
2. The close button of a window behind adds two history steps, as on main. The spec now says so and a test pins it. I did not change it; one step would be a ticket of its own.
3. The F6 race, item 6 of "What changed", is a fault this lane's raise on focus would have introduced, not one on main. It is held in the browser test by a simulated slow draw, not seen on a real slow device.

## Known gaps

1. Phone sheet mode was reasoned about, not run.
2. Other closes, such as the stale Episode window and the Back to the campus link, are covered by construction only.
3. Marking a part done can still raise the Episode window late: a learner who switches to another window before the save finishes sees it come back in front. It is listed in docs/specs/episode-pages.md.
4. The spec now says focus can sit in a covered window for a moment while a window is drawn, but never stays there, so its two added sentences agree. Both are new in this diff; main has neither.

Ticket: LLS-43.
