# Video flow plan: MATH 101 episode 2, Matrices

This is the reviewed plan the episode was built from, copied from scratch
on 2026-12-09; no other content changed.

LLS-94. Drafted by Fable on 2026-12-09, before any render, and revised
the same day from `fix-list-1.md` (snapshot before: `flow-plan.snap1.md`)
and from fix list 2 (snapshot before: `flow-plan.snap2.md`).
Nothing here is built. Every new sentence, number and count is marked
for the Opus check; I own none of the maths.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); `v3/flow-review.md` sections 2 and 3
(the four moves); `courses/university/legend.md`, rows "a conversion
chart" (a matrix, never a table of data) and "the weighing scale" (a
number format, never a scale factor). No spec or legend change is
needed. Panels are numbered P1 to P20 in `lecture.json` `/story` order:
cold open P1 to P5, the trick P6 to P13, the names P14 to P16, the
formula P17, the catch P18 and P19, next P20. Their narration is word
for word.

## New spoken text (all unapproved)

Intro, 4 sentences:

- **N1.** "Tonight's question: how does one recipe card become three
  scores?"
- **N2.** "You will learn three things: what a matrix is, how it
  multiplies a vector, and why the shapes must fit."
- **N3.** "By the end the funghi's scores come out right, and you will
  see that an AI model is a long chain of layers, each one a matrix."
  (ticket facts `dense-layer`, `product-chains-matrices`)
- **N4.** "The Head Chef, a robot, sounds sure even when wrong; you,
  the new cook, check its work."

Recap of episode 1, 1 sentence:

- **E1.** "In episode 1 a recipe card was a vector, and the dot product
  scored one card against another: multiply line by line, then add."

Bridges, 3 of the 4 allowed, each one or two short sentences except B3,
which is three short ones as the fix list words it:

- **B1.** "Every recipe card has four lines: tomato, mozzarella, basil
  and mushroom." (before P3)
- **B2.** "A card cannot be cut to fit the chart." (before P6)
- **B3.** "The margherita reads 3, 4, 1, 0. Salty reads 0, 1, 0, 1.
  Fresh reads 1, 0, 3, 0." (before P8; ticket fact
  `worked-flavour-chart`)

Recap, 3 lines, under the silent label REMEMBER:

- **R1.** "A matrix is a grid of numbers; its size names rows first,
  3 by 4."
- **R2.** "Matrix times vector: one dot product per row."
- **R3.** "Columns in, rows out: the shapes must fit."

Closing, under the label COMING UP IN EPISODE 3:

- **T1.** P20 voiced up to "ruled bar." The last sentence, "Which way
  does the needle snap?", is dropped in the video only, as v3's T1 did;
  the still's question mark is left off. `grok-review-1.md` allows it.

## Sequence

Stills are in the episode's `figures/` folder and set the layout; the
pieces are drawn from the kit. At most two characters in a frame. A
room change is always the kitchen door. Row numbers are kept from
snapshot 1 so that the fix list still points at them; the one new row
is 14b.

| # | Narration | The viewer sees | Motion, in order |
| --- | --- | --- | --- |
| 1 | none | title card: "MATH 101, episode 2", "Matrices", lesson line small | held about 5 s; card lifts to the kitchen |
| 2 | N1 | `oven.svg` wall, `pizza-margherita-personal.svg`, its card, `menu.svg` | card lights; three empty boxes pulse in turn |
| 3 | E1 | margherita and funghi cards | four lines light; cards pair line by line; one score spot pulses, no numeral |
| 4 | N2, N3 | labels: A MATRIX, MATRIX TIMES VECTOR, SHAPES MUST FIT; then `recipe-card-funghi.svg` | one label at a time; the funghi card on "the funghi's scores"; on "long chain" a row of blank charts with a clear gap between each, no dot |
| 5 | N4, after two silent meets | Head Chef alone, then the cook alone, a name card each | silent hold: Head Chef walks in, name card, card clears; silent hold: cook walks in, name card, card clears; N4: Head Chef waves on its clause, cook steps up on its own; then the part card SATURDAY, THE PROBLEM, alone |
| 6 | P1 | still `menu-three-boxes`; Maitre D', Head Chef | silent hold: Maitre D' walks in, name card; boxes pulse on sweet, salty, fresh; one box fills, two stay empty |
| 7 | P2 | still `chart-three-columns`; Overseer | silent hold: Overseer walks in, name card; chart unrolls and is pinned; rows, then columns light; mushroom mark drops away; one cell ringed |
| 8 | B1 | cook, margherita card | card comes off the shelf; four topping marks light |
| 9 | P3 | still `card-past-the-edge`; cook | card turns flat, chart never moves; lines snap under columns; mushroom line overhangs, ringed; hold |
| 10 | P4 | still `torn-line`; Head Chef, cook | bubble; tear; strip falls; 10, 4, 6 as spoken; "Bellissimo!" bubble |
| 11 | P5 | still `menu-torn-scores`; Maitre D', then the regular | beat 1: funghi card torn; 10, 4, 3 as spoken; the kitchen scores fade. Beat 2, silent: door walk with the menus; the regular's name card. Beat 3: bubble with the quote; both 4s ringed; two strips; hold, THE FIX over it |
| 12 | B2, after a silent walk | the kitchen door; then the strip on the floor, alone | silent: walk back through the kitchen door, about 1.5 s; then B2, strip stays lit |
| 13 | P6 | still `fourth-column`; Overseer, cook | picks up strip; bubble; column ruled on; 0, 1, 0; whole card slides under; edges level |
| 14 | P7 | still `row-is-a-card`; silent caption FRIDAY: EPISODE 1 | sweet row outlined, its 2, 1, 0, 0 lit as read; row lifts off, stands beside the margherita card; caption comes in on "you already know" and stays |
| 14b | B3 | the chart with the margherita card under it; the FRIDAY: EPISODE 1 caption stays up from row 14 | card's four numbers light as read; salty row's cells, then fresh row's cells, each as spoken |
| 15 | P8 | still `sweet-row-score`; the caption FRIDAY: EPISODE 1, carried from row 14 | caption still up from row 14, clears after "Friday's score"; arrow down each column with its product as spoken, then across; 10; hold |
| 16 | P9 | still `three-scores-out` | salty, then fresh; totals move into the NEW score card of three bars; torn scrap flashes; 0 line pulses; funghi slides under; hold |
| 17 | P10 | still `funghi-under-chart`; then the regular | 8 lands; the two 4s meet; 10, 8, 3; scrap struck through; door; regular pleased, bubble; walk back |
| 18 | P11 | still `columns-in-rows-out` | card slides out; top bracket IN, side bracket OUT; hold |
| 19 | P12 | still `menu-chart`; Maitre D', Overseer; the NEW score card | second chart pinned; the margherita's score card carried under it; 20; the funghi's 10, 8, 3 slides under the menu chart; then 21 as spoken |
| 20 | P13 | still `joined-chart` | pair shrinks under a brace; column sums drop into one row; card under; 20; hold, THE MATHS NAMES over it |
| 21 | P14 | still `names-on-the-chart`, drawn without "4 entries", "3 entries" and 10, 4, 6 | labels land one at a time, each as spoken: MATRIX, then "3 by 4" with the rows lit first, VECTOR, MATRIX TIMES VECTOR; dot product loop last, one loop per row; no other numeral |
| 22 | P15 | still `chart-is-a-function`, no numerals | three cards pass under the fixed chart, one NEW score card each; hold |
| 23 | P16 | no still: a line of `blank-chart.svg`, a clear gap between each | slides in under WHY AI CARES; one row lights; light steps from chart to chart across the gaps; no dot and no link drawn between charts |
| 24 | P17 | still `chart-to-formula` | chart with the card under it; the formula comes in on "entry i of the answer", row i lit on "row i", the card lights on "dotted with the card"; one loop per row on "one dot product per row"; the sums come in faint and stay faint; last, 10, 4, 6 each lit as spoken |
| 25 | P18 | still `cells-below-zero`; cook | dashed outline drawn; cook steps out; minus signs ink in |
| 26 | P19 | still `wrong-order`, drawn with no numerals and no labels; the NEW single bar card | menu chart pinned first, flavour chart after it; the single bar card comes out on "one number"; the flavour chart's four columns light on "four columns"; the one line slides under, three columns ringed empty as spoken; cross; swap; on "rows must feed the second's columns" the first chart's rows light, then the second's columns, tick; no numeral on screen; hold, fade |
| 27 | R1 to R3 | `names-on-the-chart`, `sweet-row-score`, `columns-in-rows-out` | one picture per line, each held about 1.5 s after its line |
| 28 | T1 | still `next-the-coarse-scale`, no question mark; Space Saver | silent hold: walks in, name card; fine scale swapped for the coarse scale `scale-bar`, a ruled bar with a few clicks, each stretch twice as long as the last; the chart's corner pinned to the scale's pan, no digit; needle rests between two clicks; hold |

Judgment calls for the review:

- Chart cells stay faint until spoken (the spec's "numbers appear only
  when spoken"). The same rule covers the sums in row 24, which stay
  faint. P19 speaks no shape label and no 3, so row 26 shows no numeral
  at all: its "one", "four" and "three" are staged as lit pieces. Row
  21 shows "3 by 4" only, the one size P14 speaks.
- The caption FRIDAY: EPISODE 1 comes in on P7's "you already know" in
  row 14, stays through B3 in row 14b, and clears after "Friday's
  score" in row 15. If it crowds B3's numbers, it can clear at the end
  of row 14 and return for "Friday's score"; no seconds change.
- Row 5: I read fix list medium 1 as both meets silent, then N4, then
  the part card alone at the end of row 5. If the part card was meant
  to sit between rows 4 and 5, only its place moves; the seconds hold.
- Row 4's chain of charts takes the same gap and no dot as row 23, so
  the two pictures of a model agree.
- Rows 16 and 22 take the same new score card as row 19, so flavour
  scores never sit on a topping coloured card.

## Cast and prop map

| Piece | Kit file or NEW | Note |
| --- | --- | --- |
| Head Chef | `head-chef.svg`, proud, caught out | "the brilliant superstar" |
| You, the cook | `new-cook.svg`, `cook-hand-pencil.svg` | "the new cook" |
| Maitre D' | `maitre-d.svg`, triumphant | "wants the job done" |
| The regular | `regular.svg`, let down, pleased | "wants the margherita" |
| Overseer | `overseer.svg` | "pins up the charts" |
| Space Saver | `space-saver.svg` | tag "wants everything smaller", from P20 |
| Margherita pizza | `pizza-margherita-personal.svg` | row 2 |
| Recipe cards | `recipe-card-margherita.svg`, `recipe-card-funghi.svg`, `recipe-card-loaded.svg` | NEW: laid flat variant; torn variant |
| Torn strip | NEW | one card line, ragged edge |
| Score card of three bars | NEW | sweet, salty, fresh; not topping coloured; bar lengths set; rows 16, 19, 22; replaces `recipe-card.svg`, whose bars read as toppings |
| Single bar card | NEW | one bar, the one number out; row 26; same style as the score card |
| Conversion chart | `blank-chart.svg`, plus NEW | NEW: ruled grid with set rows and columns (3 by 3, 3 by 4, 1 by 3, 1 by 4), fresh ink column, minus cell |
| P14's still | NEW version of `names-on-the-chart` | no "4 entries", no "3 entries", no 10, 4, 6; "3 by 4" as an overlay; row 21 (row 27 reuses it) |
| P15's still | NEW version of `chart-is-a-function` | no numerals unless spoken; row 22 |
| P19's still | NEW version of `wrong-order` | no numerals and no labels at all: no "1 out", no "4 in", no cell numbers; row 26 |
| P20's still | NEW version of `next-the-coarse-scale` | no "?" and no digit; chart corner pinned to the pan; row 28 |
| Menu, stack, strip | `menu.svg`, `menu-stack.svg`, `menu-strip.svg` | NEW: three score boxes per pizza |
| Scales | `scale-fine.svg`, `scale-coarse.svg` | tease only |
| Rooms and marks | `oven.svg`, `kitchen-door.svg`, `dining-table.svg`, `pizza-funghi.svg`, `chalk-ring.svg`, `chalk-outline-dashed.svg`, `pinned-scrap.svg`, topping marks | kit |

Labels, captions, numbers, brackets, arrows, bubbles and the formula
are video overlays, not kit drawings.

## Pace

Kokoro speed about 0.85, about 2.35 words a second, the rate measured
in `../../video/v3/NOTES.md`. Hand counts, one word per numeral.
Seconds are words divided by 2.35.

| Part | Words | Seconds |
| --- | --- | --- |
| Intro N1 to N4 (10, 20, 27, 17) | 74 | 31.5 |
| Episode 1 recap E1 | 24 | 10.2 |
| Bridges B1, B2, B3 (11, 9, 19) | 39 | 16.6 |
| P1 to P5 (28, 41, 30, 29, 55) | 183 | 77.9 |
| P6 to P13 (37, 31, 26, 66, 33, 31, 34, 39) | 297 | 126.4 |
| P14 to P17 (34, 21, 41, 35) | 131 | 55.7 |
| P18, P19 (26, 58) | 84 | 35.7 |
| Recap R1 to R3 (15, 8, 8) | 31 | 13.2 |
| Tease T1 | 30 | 12.8 |
| Spoken total | 893 | 380.0 |

| Silence | Count | Seconds |
| --- | --- | --- |
| Title card | 1 | 5.0 |
| Joins, 0.8 each (after 2, 3, 4, 6, 7, 8, 10, 12, 13, 14, 14b, 19, 21, 23, 24, 25) | 16 | 12.8 |
| Meets in row 5 (Head Chef 2.0, cook 2.0) | 2 | 4.0 |
| Part card alone (SATURDAY, THE PROBLEM) | 1 | 1.5 |
| Holds (6 in 2.0, 7 in 2.0, 9, 15, 16, 18 and 22 at 1.5, 11 and 20 at 2.0, 26 at 2.3, 28 in 2.0, 28 out 2.0) | 12 | 21.8 |
| Recap holds in row 27, 1.5 each | 3 | 4.5 |
| Door walks (11 at 3.0, 12 in at 1.5, 17 at 1.5 and 2.5) | 4 | 8.5 |
| Silence total | 39 | 58.1 |

The join after row 27 is gone, because that row now ends on a hold; row
14b gains one, so the count stays 16.

Estimated runtime: 380.0 + 58.1 = 438.1 s, about 7:18, before the end
card. The fixed narration is 725 words against 578 in Vectors, so it
alone takes about 308.5 s.

Against snapshot 1 at the same rate: 865 words is 368.1 s, plus 47.1 s
of silence, 415.2 s, the 6:55 both reviewers reached. Fix list 1 adds
28 words (N3 4, B3 19, R1 5), 11.9 s, and 11.0 s of silence (title 1.0,
row 5 meets 4.0, recap holds 4.5, walk back 1.5; joins unchanged). The
lever of dropping N4 and E1 is reversed by decision: both stay.

## Fix list 1 applied

- Decision: N4 and E1 kept; the rate is now 2.35 words a second.
- High 1: N3 says "a long chain of layers, each one a matrix".
- High 2: B3 added as row 14b, before P8; 3 bridges of the 4 allowed.
- Medium 1: row 5 meets each in a silent hold; funghi card on N3.
- Medium 2: row 15 carries the silent caption FRIDAY: EPISODE 1.
- Medium 3: row 12 opens on the walk back through the door, 1.5 s.
- Medium 4: rows 24 and 26 keep every unspoken number faint.
- Medium 5: rows 23 and 4 show gaps between the charts and no dot.
- Medium 6: row 11 runs in three beats.
- Medium 7: new score card in rows 16, 19, 22; 10, 8, 3 before 21.
- Low 1: R1 reworded, 15 words.
- Low 2: recap pictures held 1.5 s each; title card 5.0 s.
- Low 3: prop map gains the five pieces named.
- Low 4: row 22's motion ends on a hold, matching the table.
- Low 5: T1 pins the chart corner to the pan; no digit, no mark.
- Pace: 893 words, 380.0 s; silence 58.1 s; runtime 438.1 s, 7:18.

## Fix list 2 applied

Rule for every item: a number is on screen only while it is spoken, or
after it has been spoken.

- Medium 1: the caption FRIDAY: EPISODE 1 moves to row 14 and comes in
  on P7's "you already know"; it clears after "Friday's score" in row
  15.
- Medium 2: row 26 loses "4 in, 3 out", "3 in, 1 out" and the 3s; it
  stages only what P19 says, with no numeral on screen.
- Medium 3: row 24 brings the formula in first, as P17 speaks it, then
  10, 4, 6.
- Low 4: N3 cites the ticket fact `dense-layer` only.
- Low 5: the prop map marks NEW versions of `chart-is-a-function` and
  `next-the-coarse-scale`, and of the two stills changed here.
- Low 6: row 21 shows "3 by 4" only; "4 entries", "3 entries" and
  10, 4, 6 are absent.
- Pace: no word, hold, join or walk changed, so the pace tables stand:
  893 words, 380.0 s; silence 58.1 s; runtime 438.1 s, 7:18.
