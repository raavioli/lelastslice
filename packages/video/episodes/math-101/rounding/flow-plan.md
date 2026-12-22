# Video flow plan: MATH 101 episode 3, Rounding

LLS-64. Drafted by Fable on 2026-12-10, before any render and before any
Python, and revised the same day from `fix-list-plan-1.md` (snapshot
before: `flow-plan.snap1.md`) from `fix-list-plan-2.md` (snapshot
before: `flow-plan.snap2.md`), from `fix-list-plan-3.md` (snapshot
before: `flow-plan.snap3.md`), from `fix-list-plan-4.md` (snapshot
before: `flow-plan.snap4.md`) and from `fix-list-plan-5.md` (snapshot
before: `flow-plan.snap5.md`). LLS-157 redrew the picture as a ruled
bar at true length. Every new sentence, number and count is marked for
the Opus check; I own the story and the pictures, none of the maths.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); `v3/flow-review.md` sections 2 and 3
(the four moves); `courses/university/legend.md`, rows for the ruled
bar (the number line of a format), "the weighing scale" (the fine
scale is fp32, the coarse scale is bf16, fp16 is a second coarse
scale; never a scale factor), "hatching" (what is lost) and the chalk
practice scale (8 clicks to a stretch, a teaching copy, never a real
format and never a tally). Panels are numbered P1 to P23 in
`lecture.json` `/story` order: cold open P1 to P5, the trick P6 to
P12, the names P13 to P16, the formula P17, the catch P18 to P22, next
P23. Their narration is word for word, P23 included to its last
sentence.

Target duration: 620 to 700 s, set round the measured build.

## New spoken text (all unapproved)

Intro, 4 sentences:

- **N1.** "Tonight's question: what happens to a number the scale has no
  place for?"
- **N2.** "You will learn three things: where a format keeps its
  numbers, how rounding picks one, and why a small step can vanish."
  (from the lecture's `summary`; number to check: three)
- **N3.** "By the end you will see what an AI model saves by keeping its
  numbers in 16 bits, and what that can cost." (ticket facts
  `significant-bits`, `update-rounds-away`; P16 says the same; number
  to check: 16)
- **N4.** "The Space Saver wants everything smaller; you, the new cook,
  check what gets lost."

Recap of episode 2, 1 sentence:

- **E1.** "In episode 2 a conversion chart was a matrix: a recipe card
  went under the flavour chart, and three scores came out, sweet, salty
  and fresh." (numbers to check: episode 2, three scores)

Bridges, 1 of the 4 allowed:

- **B1.** "Every cell of a chart is a number, and the scale must hold
  each one." (before P3; no numeral; the claim that a chart is stored
  cell by cell is for the Opus check)

Recap, 3 lines, under the silent label REMEMBER; no numeral in any:

- **R1.** "A format keeps a fixed number of significant bits, so its
  numbers sit on clicks that spread out as they grow." (the `summary`;
  fact `gap-doubles`)
- **R2.** "Rounding goes to the nearest click, and a tie goes to the even
  one." (facts `round-to-nearest`, `ties-to-even`)
- **R3.** "A small step added to a big number can vanish." (the
  `summary`; fact `toy-count-sticks`)

Closing, under the label COMING UP IN EPISODE 4:

- **T1.** P23 voiced whole, through "Count the steps instead." Nothing
  is dropped, so the script's `UNTOLD` is empty. The still's question
  mark is left off; the spoken question is answered by the sentence
  after it, so the tease still tells what comes next.

## Sequence

Stills are in the episode's `figures/` folder and set the layout; the
pieces are drawn from the kit, and the stills are never edited. At most
two characters in a frame. The whole episode stays in the kitchen, so
there is no door walk.

The bar rule, which every row below obeys: a click on the practice
scale is a bare chalk line until its number is spoken; the number is
chalked in on the word that says it and then stays for the rest of the
episode, because the bar is one object. The stills print the click
numbers; the video never does. A pencilled number that is not a click
(17, 19, 257, 2,049, 65,520) is written on its word and cleared at the
end of its row, with one carry: row 10's pencilled 17 stays into row 11
and fades there, as the cell becomes 16. A bare pencil mark with no
numeral (row 18's midpoint mark) follows the same rule: the mark clears
at the end of the row. Row 12's pencilled 64 over the plate is a note,
not a click, and clears at the end of the row.
The camera pushes in to the stretch a row is about, since at true
length the first stretch is half as long as the second and a quarter as
long as the third.

| # | Narration | The viewer sees | Motion, in order |
| --- | --- | --- | --- |
| 1 | none | title card: "MATH 101, episode 3", "Rounding", lesson line small | held about 5 s; card lifts to the kitchen |
| 2 | N1 | `oven.svg` wall, the counter, `scale-fine-bar`, the flavour chart pinned to the wall | one chart cell lifts off as a paper cell and drifts to the fine scale; the needle slides along its bar and settles on a click, steady, because the fine scale holds every cell of this chart; the cell stays lit through the question; no numeral |
| 3 | E1 | the flavour chart, `card-flat-margherita.svg`, `score-card-margherita.svg` | card slides under the chart; the three rows light on sweet, salty, fresh; the score card of three bars comes out; no numeral |
| 4 | N2, N3 | labels: WHERE NUMBERS LIVE, ROUNDING, A STEP CAN VANISH; then a row of `blank-chart.svg` | one label at a time; on "an AI model" the row of blank charts with a clear gap between each, no dot; on "16 bits" the numeral 16 shows over the row, which keeps its width (the half width comparison belongs to row 22); on "cost" one cell flickers |
| 5 | N4, after two silent meets | the Space Saver alone, then the cook alone, a name card each | silent hold: the Space Saver walks in pulling the tape measure, name card THE SPACE SAVER, wants everything smaller, card clears; silent hold: the cook walks in, name card YOU, the new cook, card clears; N4: the Space Saver measures the counter on its clause, the cook steps up on its own; then the part card SUNDAY, THE PROBLEM, alone |
| 6 | P1 | still `space-saver-swap`; the Space Saver | tape measure runs along the kitchen; bubble "Do we need all 32?", the 32 on its word; the fine scale is lifted into the cupboard, door shut; the coarse scale set down, dough coloured, with a bar front; camera pushes to its bar, heavy marks and grey bands, no numeral |
| 7 | P2 | still `practice-scale`, every click bare; the Space Saver, then the slate alone | beat 1: close on the coarse scale's bar, stretches doubling in length, clicks a grey blur. Beat 2: the Space Saver chalks `chalk-bar` on the slate, left to right; on "three stretches" the three heavy marks pulse; on "8 clicks to a stretch" the clicks of 8 to 16 are ruled one by one and the count 8 shows above the stretch, then clears. Beat 3: the needle slides along the bar from 8, stopping only on clicks; push in to 8 to 16: 8, 9, 10 chalked as spoken, the needle sweeps four bare clicks on "up to", 15 chalked. Beat 4: pan left, the crumb clicks pulse, 0 and 7 chalked as spoken; pan right to the end, 60 chalked on its word, the plate pulses and "over" is chalked on its word |
| 8 | B1 | the flavour chart, its cells faint; the slate beside it | the cells lift a little off the chart as paper cells, one by one; a thin line runs from the chart to the bar's needle on the slate |
| 9 | P3 | still `cell-seventeen`; the Space Saver; the bin | a paper cell is carried to the needle, the needle rests on a click, the cell goes in the bin; then the cells 1, 2, 3 in turn: the needle rests on the crumb clicks 1, 2, 3, each chalked as spoken, each cell back as a tick beside its chart cell; then the chart corner, RICH and 17 as now |
| 10 | P4 | still `needle-between-clicks`; the slate alone | the cell with 17 travels along the bar into 16 to 32; 16, 18, 20 chalked as spoken; on "no click at 17" the bar between 16 and 18 flashes bare; pencilled 17 at the needle, halfway; it trembles; on "Snap" it slides back; 16 pulses; hold |
| 11 | P5 | still `chart-cell-now-16`; the Space Saver, then the cook | the bar from 16 to the pencilled 17 is hatched; the pencilled 17 fades and the paper cell drops in the bin; the chart cell now reads 16 on "is 16 now"; the Space Saver walks off without a look; the cook steps in with `menu.svg` on "You do"; on the question the clicks 15 and 16 pulse, then the bare bar where 17 was; hold, THE TRICK over it |
| 12 | P6 | still `gaps-one-two-four` | a chalk trace runs along the bar from 8 to 16; both ends pulse as spoken; the clicks tick by and the count 8 shows above the stretch on "8 clicks", then clears; the first gap is tinted, bracket 1 on "the gap between clicks is 1"; pan right, the stretch 16 to 32 shown twice as long, 32 chalked on its heavy mark on its word, first gap tinted, bracket 2; third stretch: 32 pulses; on "32 to 64" the trace runs to the plate and a pencilled 64 shows over the plate (not a click; it clears at the end of the row); bracket 4 on "gaps of 4" |
| 13 | P7 | still `one-gap-each`, drawn without 1, 2, 4 | the three tinted gaps lift off the bar and stand side by side at one scale, each twice the last, with no numerals; then the stretch 16 to 32 comes forward and the pencilled 17 drops into its first gap, halfway, on its word |
| 14 | P8 | still `same-click-next-stretch`; `recipe-card-margherita.svg`, `score-card-margherita.svg` | part label NOW THE PARTY rides in; the score card's sweet bar lights, 10 on its word; the needle slides two clicks from 8 to 10; the card gains a pencilled x 2 on "times 2"; 20 on its word, the needle two clicks into the next stretch; on "doubles it once more" a second arrow with no label; the click two on from 32 glows bare; 40 written in the air on its word; hold |
| 15 | P9 | still `clicks-doubled`, staged on the bar, not as a table | the needle lands; 40 chalked; a ghost of the stretch 8 to 16 stretches to twice its length and settles on 16 to 32, click on click; 8, 9, 10, then 16, 18, 20, then 32, 36, 40 pulse as spoken (36 chalked here); the needle hops stretch to stretch at the same click; on "until the bar ends" an arrow leaves 40, runs past 60 and lands on the plate; the needle goes onto the plate and "over" pulses on its word |
| 16 | P10 | still `count-to-sixteen`; the Maitre D' | silent hold: the Maitre D' walks in, name card THE MAITRE D', wants the job done; the needle starts on the click 0; "+ 1" arrow on "one point at a time"; the needle steps to the crumb clicks 1, 2, 3 as spoken, then a dot lands on every click up to 16 and the needle rests on 16 on its word; "+ 1" on "16 plus 1"; pencilled 17; "Snap": back to 16 |
| 17 | P11 | still `stuck-at-sixteen`; the Maitre D' alone, alarmed | one arrow labelled + 1 leaves 16 on "16 plus 1" and curls back; the arrows after it are bare, no label; then a blur of bare arrows, "1,000 points" on "A thousand points"; the 16 pulses on "still reads 16"; bracket 2 on "the gap is 2"; its half bracketed, 1 on "1 is only half"; hold on the needle at 16 |
| 18 | P12 | still `bigger-step-lands` | one + 4 arrow from 16 to 20, tick on "it lands"; then the walk starts again at 16: + 2 arrows step to 18 and to 20 as spoken, on along the bar to 32 on its word; bracket 4 on "widen to 4"; + 2 reaches halfway, a bare pencil mark, curls back to 32; the mark clears at the end of the row; on the last sentence two replays, drawn as bare arrows with no + label, each starting on a stretch's first click; hold, THE MATHS NAMES over it |
| 19 | P13 | still `names-on-the-bar` | labels land as spoken on the bar: the whole bar outlined, NUMBER FORMAT, FLOATING POINT; the stretch 16 to 32 outlined, EXPONENT; its clicks tick and the four bit boxes appear, SIGNIFICANT BITS, "3 stored bits", then "8 clicks"; one click glows, A NUMBER IT CAN STORE |
| 20 | P14 | still `rounding-error-sliver` | replay of the snap from 17 to 16 on the stretch 16 to 32; ROUNDING; the bar from 16 to 17 hatched, ROUNDING ERROR; a half gap bracket closes over the hatch on "half a gap"; a sum lands, snaps, and the next arrow starts from the click; hold |
| 21 | P15 | still `clicks-per-stretch`, drawn without the significant bits 4, 8, 11, 24 | beat 1: four `ink-bar-run` pieces of one length placed as the still (practice, bf16, fp16, fp32), lit in narration order: the practice one, 8; fp32, solid band, 8,388,608; fp16, grey band, 1,024; bf16, lines, 128. Beat 2: the printed bf16 bar; push in to its stretch from 16 to 32, where 17 finds a click, tick; pull along to the heavy mark 256, written on its word; push in on the first gap; 257 pencilled at its midpoint; it snaps back to 256; the next click stays bare |
| 22 | P16 | no still: a line of `blank-chart.svg`, a clear gap between each; the Space Saver, pleased | slides in under WHY AI CARES; cells light across the charts; on "16 bits" a shelf of charts shows, marked 16; on "half the room of 32" a second shelf twice as long appears beside it, marked 32; the Space Saver ticks the tape by the short one; then one fp16 stretch of bar, the needle on the stretch's first click, WEIGHT; push in on the first gap; a nudge arrow reaches the midpoint, "2,048 times smaller"; it snaps back; the half gap is hatched |
| 23 | P17 | still `bar-to-formula`, drawn without e = 4, p = 4 and the worked sum | the stretch 16 to 32 with one gap bracketed, no numeral; the formula builds as spoken: "2 to the power e" marks the stretch's first click, "the next power of two" the next heavy mark, "gap" the bracket; then IN PYTHON on an fp16 piece of bar: 2,049 pencilled at the midpoint of a gap, snaps to the even click, 2,048 on its word; hold, THE CATCH over it |
| 24 | P18 | still `tie-to-even`; the slate alone | the pencilled 17 dead centre between 16 and 18; TIE TO EVEN on "the even click"; click numbers inside the bar, 0 on "first click as 0", then 0 and 1 by 16 and 18; even clicks heavier; 17 falls to 16; pencilled 19 on its word, 1 and 2 as spoken; it goes up; 20 pulses; then on "the bottom of the bar" switch to the crumb clicks; a pencilled 1/2 between the clicks 0 and 1 on "a half"; it falls to 0; 0 pulses on "reads 0"; hold |
| 25 | P19 | still `end-of-the-bar` | beat 1, on the slate: the practice bar's right end; 60 pulses on its word; pencilled 62 at the end of the blank half gap on its word; a dashed mark over the plate on "a click 0 the bar does not have"; the needle at 62 goes onto the plate, "over" on its word. Beat 2: `ink-bar-end`, label fp16 on its word; 65,504 on the last click; bracket 32; the half gap is tinted and stops at a line, 65,520 on its word; a needle inside the tint snaps back on "snaps back"; a needle on the line goes onto the plate; the infinity sign shows beside the plate on "infinity"; paper cells drift past carrying the infinity sign; hold |
| 26 | P20 | still `two-coarse-scales` | beat 1: two printed bars one above the other: upper fp16, 1,024, short, ending in the plate; lower bf16, 128, running off the frame. Beat 2 on the lower bar: 32,768, 65,536, bracket 256, 65,280, the needle snaps up to 65,536, the next gap bracketed 512; at most three numbers on screen |
| 27 | P21 | still `box-with-scoop-label`; the Space Saver; no scale in frame | a row of paper cells is boxed; the label is stuck on, "1 scoop = 0.01" on its words; a cell turns over, 1.27, and its tag, 127; a second, 0.004, a bar under half a scoop, tag 0; the gap hatched; the middle cell of the three, the still's -0.6, stays face down; QUANTIZATION on its word |
| 28 | P22 | still `no-weight-behind`; the cook | OUT OF THE KITCHEN over the start; the dashed outline round the coarse scale with flour; beside it a fresh `chalk-bar`, no numbers, the needle on a click, THE CLICK IS THE NUMBER; on "below zero" the click at the bar's left end pulses and 0 shows under it; on "a minus sign" a small tag with a minus sign inks in beside the needle; hold, fade |
| 29 | R1 to R3 | three pictures, no numeral | one picture per line, each held about 1.5 s after its line: three tinted gaps widening along the bar; the snap and the hatched bar; bare arrows curling back |
| 30 | T1 | still `next-down-the-bar`; the Order Taker | silent hold: the Order Taker walks in, name card THE ORDER TAKER, the phone ordering AI; `ink-bar-left`; one small arrow per chance, the needle slides left with each, stretch after stretch, into the crumb clicks, snapping to a click each time, and ends on the click at the bar's left end; on "to zero" the numeral 0 shows beside it; on "Count the steps instead" the arrows lift off and line up, uncounted; hold |

Judgment calls for the review:

- The bar rule above is my reading of "numbers appear only when
  spoken" for an object that carries many printed numbers. Its cost:
  on the first stretch 11 to 14 are never chalked, on the second 22 to
  30, on the third 44 to 56. Row 7's "up to 15" sweeps bare clicks.
- Row 9 chalks the crumb clicks 1, 2 and 3 as spoken, because P3 now
  says those cells each find a click. Row 16 starts the needle on 0
  and steps the crumb clicks as spoken.
- Row 21 lights the four bars in narration order; their places on
  screen keep the still's order.
- Row 12 leaves off the stills' run labels; the runs are spoken, so
  their end numbers land on the bar itself. The pencilled 64 over the
  plate is a note, not a click.
- Row 5 meets the Space Saver, not the Order Taker: the Order Taker is not
  in this story until P23, and is met there in a silent hold. The
  Overseer is named in P3 and never drawn, so needs no name card.
- Row 15 stages `clicks-doubled` on the bar itself; the still's table
  of numbers would break the bar rule. The switch to a printed dial is
  gone: the needle goes to the plate.
- Row 23 shows no code: P17 says "In Python" and gives two numbers.
- Row 27 keeps the still's third cell, -0.6, face down: it is unspoken.
- Row 28 draws a fresh copy of the bar, not the slate wiped, and no
  mirror: P22 now says the format keeps a minus sign as a separate
  mark, and the bar reads only the size.
- Rows 19 and 23 show four empty bit boxes and no numeral 4, so the
  spoken "3 stored bits" cannot be taken for p. Row 21 shows no bit
  count at all.
- Row 30 uses the printed bar in ink, `ink-bar-left`.
- Part labels: SUNDAY, THE PROBLEM stands alone; THE TRICK, THE MATHS
  NAMES and THE CATCH play over a hold; WHY AI CARES, NOW THE PARTY and
  OUT OF THE KITCHEN play over the start of their rows and repeat words
  the fixed narration says.

What I think will not read well on screen, for the reviewer:

- P2 carries four ideas (the coarse bar, the practice scale, how the
  needle moves, the first numbers and the plate). Row 7 splits it into
  four beats with no pause between.
- P19 and P20 speak many numerals. Row 26 keeps at most three on
  screen at once, but the ear is still crowded.
- Episode 2's tease showed the kit's coarse scale with a round dial;
  P1 says the coarse scale has a long ruled bar. Episode 3 uses
  `scale-bar`.
- The spec says the tease never asks the viewer a question. P23 asks
  one and answers it; it is kept spoken by instruction, with no
  question mark drawn.

## Cast and prop map

| Piece | Kit file or NEW | Note |
| --- | --- | --- |
| Space Saver | `space-saver.svg`, plus NEW | "wants everything smaller"; the kit pose holds the tape measure; NEW: chalk in hand, pleased |
| You, the cook | `new-cook.svg` | "the new cook"; holds the menu in row 11 |
| Maitre D' | `maitre-d.svg`, `maitre-d-alarmed.svg` | "wants the job done"; rows 16, 17 |
| Order Taker | NEW `order-taker` | the brick coloured phone ordering robot, store cap and headset, "the phone ordering AI"; row 30 only (the Head Chef multiplies nothing here: episode 4 gives the multiplying to the Order Taker) |
| Fine scale | NEW `scale-fine-bar` | fp32; rows 2, 6, 21; a ruled bar of very fine clicks, never a round dial |
| Coarse scale with a bar front | NEW `scale-bar` | dough coloured, bf16 by the legend; the front is a long ruled bar and one needle, no numeral |
| Printed bars | NEW | `ink-bar-left`, `ink-bar-end`, `ink-bar-run-eight`, `ink-bar-run-lines`, `ink-bar-run-grey`, `ink-bar-run-solid` |
| Cupboard | NEW | open and shut; row 6 |
| Slate | NEW | leans by the chart wall; holds the chalk bar |
| Chalk bar | NEW `chalk-bar` | the practice scale at true length, no numbers |
| Needle | NEW | tomato tip; stays upright and slides |
| Paper cell, crumpled cell, bin | NEW | row 9, 11; a cell face down for row 27 |
| Flavour chart | ep2 chart pieces, plus NEW | the 3 by 4 chart of episode 2; NEW: a fourth row in fresh ink for rich, only its mozzarella cell shown |
| Cards | `card-flat-margherita.svg`, `recipe-card-margherita.svg`, `score-card-margherita.svg` | rows 3, 14 |
| Menu | `menu.svg` | the party menu; row 11 |
| Blank charts | `blank-chart.svg` | rows 4, 22 |
| Pizza box, scoop label, tags | NEW | row 27; the label's words are an overlay |
| Bag of flour | NEW | on the coarse scale's pan; row 28 |
| Rooms and marks | `oven.svg`, `chalk-outline-dashed.svg`, `pin.svg` | kit |

Labels, captions, numbers, brackets, arrows, bubbles, the infinity sign
and the formula are video overlays, not kit drawings.

## Pace

Kokoro speed about 0.85, about 2.35 words a second, the rate Matrices
held (plan 438.1 s, built 435.23 s). Hand counts, one word per numeral.
Seconds are words divided by 2.35.

| Part | Words | Seconds |
| --- | --- | --- |
| Intro N1 to N4 (13, 22, 23, 14) | 72 | 30.6 |
| Episode 2 recap E1 | 26 | 11.1 |
| Bridge B1 | 15 | 6.4 |
| P1 to P5 | recount after the LLS-157 story | |
| P6 to P12 | recount after the LLS-157 story | |
| P13 to P17 | recount after the LLS-157 story | |
| P18 to P22 | recount after the LLS-157 story | |
| Recap R1 to R3 (21, 14, 10) | 45 | 19.1 |
| Tease T1, P23 whole | recount after the LLS-157 story | |

| Silence | Count | Seconds |
| --- | --- | --- |
| Title card | 1 | 5.0 |
| Joins, 0.8 each (after 2, 3, 4, 6, 7, 8, 9, 12, 13, 15, 16, 19, 21, 22, 27) | 15 | 12.0 |
| Meets in row 5 (Space Saver 2.0, cook 2.0) | 2 | 4.0 |
| Part card alone (SUNDAY, THE PROBLEM) | 1 | 1.5 |
| Holds (10, 14, 17, 20, 24 and 26 at 1.5; 11, 18, 23 and 25 at 2.0; 16 in 2.0; 28 at 2.3; 30 in 2.0; 30 out 2.0) | 14 | 25.3 |
| Recap holds in row 29, 1.5 each | 3 | 4.5 |
| Door walks | 0 | 0.0 |
| Silence total | 36 | 52.3 |

The first narration run measures the true figure; if it runs over,
the levers are the joins and the 1.5 s holds, never the panel text.
`DURATION_RANGE` is reset round the measurement if the build leaves
620 to 700.

## Fix list 1 applied

- High 1: row 18 shows + 1 landing on the first pizza and curling back
  on the second, + 2 landing on the second and curling back on the
  third; the + 4 is dropped. Corrected later: fix list 2 medium 2 set
  the start cuts, and fix list 3 low 3 removed the "+ 1" and "+ 2"
  labels from these replay arrows.
- Medium 1: row 22 rests the weight on the fp16 pizza's first cut; the
  nudge is exactly half a slice, hatched, a tie that snaps back to the
  even cut; the overlay reads "2,048 times smaller".
- Medium 2: row 13 drops 17 into the span from 16 to 18 on the second
  pizza.
- Medium 3: I chose the P10 still: no pizza below 8 is drawn, and the
  dot trail starts at 8 (rows 7, 9, 16; reason under the judgment
  calls).
- Medium 4: row 2's fine scale settles on a mark; nothing trembles
  before the swap in P1.
- Medium 5: row 26 names the lower strip's bf16 pizza.
- Medium 6: row 25's tint ends at 65,520, drawn as the boundary where
  the swing to infinity starts.
- Low 1: long numerals recounted, 155 extra words, 66.0 s; target range
  raised to 650 to 730 s; P20 holds 8 long numerals.
- Low 2: the P3 bullet cites `toy-format` and the P22 still.
- Low 3: row 30 draws equal cuts below the smallest pizza to the 0
  mark; the printed pass piece gains that end.
- Low 4: row 27's face down cell is the middle one.
- Low 5: rows 7 and 12 put the slice count 8 at the pizza's centre.
- Low 6: row 21 lights in narration order and keeps the still's places.
- Pace: no word, hold or join changed; 1,390 words by the one word
  rule, 591.5 s; silence 52.3 s; 643.8 s before the numeral recount.

## NEW kit pieces needed

All go in `packages/video/kit/gen/`, in a new `ep3.mjs` beside
`ep2.mjs`; no words and no numerals inside any drawing.

1. The coarse scale with a bar front.
2. The printed bars: `ink-bar-left`, `ink-bar-end`, and `ink-bar-run`
   in four fills (eight, lines, grey, solid).
3. The slate.
4. The chalk bar of the practice scale, with click lines, heavy marks,
   a blank half gap and a plate.
5. The needle with a tomato tip, chalk and ink.
6. The cupboard, open and shut.
7. The paper cell, the crumpled cell, the face down cell and the bin.
8. The flavour chart's fourth row in fresh ink.
9. The pizza box, its blank label and blank tags.
10. The bag of flour.
11. Space Saver variants: chalk in hand, pleased.

## Fix list 2 applied

- High 1: row 25 keeps infinity on the printed fp16 strip; the pull back
  to a scale is gone, and the Space Saver's tray variant with it. The
  cast map says the dough scale is bf16 and never reads infinity.
- Medium 1: row 22 cues the 16 shelf first, then the 32 shelf twice as
  long.
- Medium 2: row 18's curling + 1 starts at 16 and its curling + 2 at
  32; the "always half a slice" note is deleted.
- Medium 3: row 22 has the needle on the first cut and the overlay word
  WEIGHT; no object behind the needle.
- Medium 4: row 19 puts NUMBER FORMAT and FLOATING POINT on the chalk
  strip; no scale in the frame.
- Medium 5: rows 21 and 23 pencil 257 and 2,049 at the midpoint of
  their slice and call each a tie; 258 and 2,050 are never chalked; 17
  ticks on the bf16 pizza from 16 to 32.
- Low 1: row 30, the cast map and the kit list say one slice of the
  smallest pizza wide.
- Low 2: row 26 names the fade order that keeps three numerals at most.
- Low 3: format names add about 20 words, 8.5 s; estimate 718.3 s.
- Low 4: row 16's counter clears before the needle enters.
- Low 5: row 28's pizzas halve, unnumbered, toward the 0 mark.
- Low 6: row 12 chalks 32 on the third pizza's first cut and 64 on the
  right rim.
- Pace: no word, hold or join changed; silence stays 52.3 s in 36.

## Fix list 3 applied

- Correction to fix list 2 low 6: undone; 64 is no longer on the right
  cut off rim (medium 1).
- High 1: row 15's dough scale strip runs off the frame; a stopped end
  shows only on the printed fp16 strip in row 25. Corrected later: fix
  list 5 medium 1 has the dough dial reach a plain end after a long
  pan.
- Medium 1: row 12 chalks 64 at the third pizza's far seam. Corrected
  later: fix list 4 medium 1 replaced it with a leader note; 64 is
  never chalked.
- Medium 2: row 26 frames both bf16 pizzas; 65,536 sits on the next
  pizza's first cut, and the 512 bracket on that pizza.
- Medium 3: rows 19 and 23 show four bit boxes, the leading one inked,
  three bracketed "3 stored bits"; no new numeral.
- Medium 4: the governing rules cite the legend row as it now reads.
- Medium 5: row 18's + 2 walk starts again at 16.
- Low 1: estimate 723.4 s; the recap's 23.6 s is noted, not trimmed.
- Low 2: row 26 says beat 1's 1,024 and 128 clear with the upper strip.
- Low 3: the replay arrows of rows 18 and 21 carry no label.
- Low 4: rows 21 and 22 push in close on the half slice.
- Low 5: row 28 is a fresh copy of the strip, not a wiped slate.
- Low 6: the P19 and P20 bullet reads 5 and 12, times spoken.
- Low 7: row 4 no longer shrinks the chart row.
- Pace: no word, hold or join changed; silence stays 52.3 s in 36.
- Stills: the figures refreshed at 14:16 were read again for every
  label this plan names; none of the cited labels changed.

## Fix list 4 applied

- Medium 1: 64 is never chalked on the crust; row 12 shows the leader
  note "on to 64, next pizza" and clears it; the strip rule lists it;
  row 23 points "the next power of two" at the next pizza's first cut.
- Medium 2: row 25's cells pass on carrying the infinity sign; none
  waits.
- Medium 3: row 30 keeps the stretch below the smallest pizza, backed
  by the legend row; 0 is the ruler's last cut, no numeral on the
  ruler; each arrow jumps part of the way left and the needle snaps to
  a cut.
- Low 1: row 7 and the cast map draw the rims by the halving rule.
- Low 2: rows 14, 17 and 29 label only the arrow whose number is
  spoken.
- Low 3: the P19 and P20 bullet reads 6 and 12.
- Pace: nothing moved; 723.4 s; silence 52.3 s in 36.

## Fix list 5 applied

- Medium 1: row 15 pans fast along the dough dial to a plain end, with
  no numeral and no infinity sign; the printed pass piece gains that
  end.
- Low 1: row 30's ruler is as long as the smallest pizza's crust and
  has as many cuts as that pizza has slices; no numeral; the camera
  pushes in until both are seen. The cast map and kit list say the
  same.
- Low 2: the strip rule names the carry of the pencilled 17 from row 10
  into row 11.
- Low 3: row 12 widens the frame on "32".
- Low 4: row 18 reads "a bare pencil mark at the midpoint, no numeral".
- Low 5: rows 21 and 26 say "written" for 256 and 65,280.
- Low 6: correction lines added to the logs of fix lists 1 and 3.
- Pace: nothing moved; 723.4 s; silence 52.3 s in 36.

## Plan lows fixed at the build

- Low 1: row 15's pan lands by "ends" and the plain end holds through
  the 0.8 s join; no pace change.
- Low 2: row 12 frames the top of the third pizza and the 32 above it.
- Low 3: row 18 and the strip rule say the bare pencil mark clears at
  the end of the row.
- Pace: nothing moved; 723.4 s; silence 52.3 s in 36.

## Fix list 6 applied

Founder 2026-12-12, legend rows "the pass of pizzas" and "the chalk
practice strip": both are drawn as equal width bays, one per doubling.

- The chalk strip: bays 800 strip units wide on a slate of 3600 by
  2028 units; pizzas of radius 50, 100 and 200 at the centres of three
  bays, the same drawing at half size and at twice the size of the
  third in the half bays at the strip's two ends, each cut off at its
  centre; dashed dividers between bays; no end and no tray. The
  cameras of the rows that show it zoom to the bay or bays in view,
  and the needle lifts over a divider to cross into the next bay.
- The printed pass: bays 160 wide at scale 1, each with one pizza,
  the biggest 64 in radius and each to its left half that, dashed
  dividers, in rows 6, 7, 15, 21, 25, 26 and 30 and on the coarse
  scale's dial.
- Row 30: the ruler becomes the crumb tray, one bay wide, left of the
  smallest bay, with 8 equal scratches and no numeral.
- Row 12 cues its two traces on "follow" and "its" (the redrawn
  narration has no "runs").
- Tests: tests/test_rounding_bays.py.

## Review fixes, round 2 (LLS-157)

- One rule for every printed bar: x is linear in the value; a stretch holds
  8 clicks and is twice as long as the one to its left; ties go to the even
  click at both ends; past the last click is over.
- Row 30: `ink-bar-left` is closed at click 0 (sprite x 120) with no line to
  its left. The needle stops on the first click of each stretch (sprite x
  600, 360, 240, 180), then on crumb click 4 (150) and on click 0 (120).
- Rows 25 and 26: the plate starts half a gap after the last click (kit
  `ink-bar-end`: clicks at 500 and 700, plate at 800). Row 25 tints 65,504 to
  65,520 only, and the stop line and the needle sit at 65,520. Row 26 draws
  both bars on one x scale (a run of 600 px from 32,768 to 65,536; the next
  stretch twice as long), and its close view at 65,536 draws the clicks 65,280,
  65,536 (heavy) and 66,048 at 0.7 px a unit, 65,520 a sixteenth of a gap short.
- Row 21, beat 2: the close view at 256 draws a gap of 1 and a gap of 2 at 200
  px a unit, 257 half a gap along the gap of 2. Rows 22 and 23 push in to
  one gap (400 px) so the half gap shows.
- Tests: tests/test_rounding_round2.py (frame tests and the figure checks).
