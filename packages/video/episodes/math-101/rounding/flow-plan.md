# Video flow plan: MATH 101 episode 3, Rounding

LLS-64. Drafted by Fable on 2026-12-10, before any render and before any
Python, and revised the same day from `fix-list-plan-1.md` (snapshot
before: `flow-plan.snap1.md`) from `fix-list-plan-2.md` (snapshot
before: `flow-plan.snap2.md`), from `fix-list-plan-3.md` (snapshot
before: `flow-plan.snap3.md`), from `fix-list-plan-4.md` (snapshot
before: `flow-plan.snap4.md`) and from `fix-list-plan-5.md` (snapshot
before: `flow-plan.snap5.md`). Nothing here is built. Every new
sentence, number and count is marked for the Opus check; I own the story
and the pictures, none of the maths.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); `v3/flow-review.md` sections 2 and 3
(the four moves); `courses/university/legend.md`, rows "an undressed
pizza cut into equal slices" (the grid a number can land on, never a
share), "the pass of pizzas" (the number line of a format), "the
weighing scale" (the fine scale is fp32, the coarse scale is bf16, fp16
is a second coarse scale; never a scale factor), "hatching" (what is
lost) and "the chalk practice strip" (8 slices to a pizza, a teaching
copy, never a real format and never a tally). No spec change is
needed. One legend change rides in this lane, for the founder's review,
and the plan follows it:
the row "the pass of pizzas" now reads "below the smallest pizza the
cuts keep that pizza's slice width down to zero, and under half of one
such cut is underflow"; row 30 draws exactly that. The plan asks for no
other legend change. Panels are numbered P1 to P23 in `lecture.json`
`/story` order: cold open P1 to P5, the trick P6 to P12, the names P13 to P16,
the formula P17, the catch P18 to P22, next P23. Their narration is word
for word, all 1,232 words, P23 included to its last sentence.

Target duration: 650 to 730 s, about 10:50 to 12:10, before the end
card; the estimate under "Pace" is about 723 s. Matrices ran 435 s on
725 fixed words; this episode has 1,232, so strict proportion would be
about 739 s. The plan runs a little leaner than that by keeping the new
text short and by having no door walks.

## New spoken text (all unapproved)

Intro, 4 sentences:

- **N1.** "Tonight's question: what happens to a number the scale has no
  mark for?"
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
  numbers sit on cuts that spread out as they grow." (the `summary`;
  fact `gap-doubles`)
- **R2.** "Rounding goes to the nearest cut, and a tie goes to the even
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

The strip rule, which every row below obeys: a cut on the practice
strip is a bare chalk line until its number is spoken; the number is
chalked in on the word that says it and then stays for the rest of the
episode, because the strip is one object. The stills print all 24 cut
numbers; the video never does. A pencilled number that is not a cut
(17, 19, 257, 2,049, 65,520) is written on its word and cleared at the
end of its row, with one carry: row 10's pencilled 17 stays into row 11
and fades there, as the cell becomes 16. A bare pencil mark with no
numeral (row 18's midpoint mark) follows the same rule: the mark clears
at the end of the row. A leader note off a seam is
cleared the same way: row 12's "on to 64, next pizza" is a note, not a
crust number, and 64 is never chalked on the strip, because its cut
lies on a pizza the slate does not draw.
The camera pushes in to the pizza a row is about, since at true size
the first pizza is a quarter as wide as the third.

| # | Narration | The viewer sees | Motion, in order |
| --- | --- | --- | --- |
| 1 | none | title card: "MATH 101, episode 3", "Rounding", lesson line small | held about 5 s; card lifts to the kitchen |
| 2 | N1 | `oven.svg` wall, the counter, `scale-fine.svg`, the flavour chart pinned to the wall | one chart cell lifts off as a paper cell and drifts to the fine scale; the needle swings and settles on a mark, steady, because the fine scale holds every cell of this chart; the cell stays lit through the question; no numeral |
| 3 | E1 | the flavour chart, `card-flat-margherita.svg`, `score-card-margherita.svg` | card slides under the chart; the three rows light on sweet, salty, fresh; the score card of three bars comes out; no numeral |
| 4 | N2, N3 | labels: WHERE NUMBERS LIVE, ROUNDING, A STEP CAN VANISH; then a row of `blank-chart.svg` | one label at a time; on "an AI model" the row of blank charts with a clear gap between each, no dot; on "16 bits" the numeral 16 shows over the row, which keeps its width (the half width comparison belongs to row 22); on "cost" one cell flickers |
| 5 | N4, after two silent meets | the Space Saver alone, then the cook alone, a name card each | silent hold: the Space Saver walks in pulling the tape measure, name card THE SPACE SAVER, wants everything smaller, card clears; silent hold: the cook walks in, name card YOU, the new cook, card clears; N4: the Space Saver measures the counter on its clause, the cook steps up on its own; then the part card SUNDAY, THE PROBLEM, alone |
| 6 | P1 | still `space-saver-swap`; the Space Saver | tape measure runs along the kitchen; bubble "Do we need all 32?", the 32 on its word; the fine scale is lifted into the cupboard, door shut; the coarse scale set down, dough coloured; camera pushes to its dial, a long printed strip, no numeral |
| 7 | P2 | still `strip-of-pizzas`, every cut bare; the Space Saver, then the slate alone | beat 1: close on the dial, the pass of pizzas doubling, cuts a grey blur. Beat 2: the Space Saver chalks the strip on the slate, three pizzas; on "only 8 slices" the first pizza's cuts are drawn one by one and the count 8 shows at the pizza's centre, away from the crust, then clears before any cut is numbered. Beat 3: the needle rides the crust of the first pizza clockwise from the top, through the seam and on to the second, stopping only on cuts; the cut off rim lights at the left edge, then the one at the right, each drawn by the halving rule and not traced from the still (the left rim is the pizza of half the size, its cuts reaching its crust; the right rim is the pizza of twice the size and carries its cuts), and no pizza below 8 is drawn whole; push in to the first pizza: 8, 9, 10 chalked as spoken, the needle sweeps four bare cuts on "up to", 15 chalked |
| 8 | B1 | the flavour chart, its cells faint; the slate beside it | the cells lift a little off the chart as paper cells, one by one; a thin line runs from the chart to the strip's needle |
| 9 | P3 | still `cell-seventeen`; the Space Saver; the bin | a paper cell is carried to the needle, the needle rests on a cut, the cell is crumpled into the bin; then three cells in turn, their numerals lit as spoken: 1, 2, 3; each is carried off past the left rim, where the smaller pizzas lie out of frame, and comes back as a tick beside its chart cell; push in to the chart's mozzarella corner; a new row ruled in fresh ink, label RICH on its word; its mozzarella cell outlined; 17 on its word |
| 10 | P4 | still `needle-between-cuts`; the slate alone | the cell with 17 travels past the first pizza to the second; 16, 18, 20 chalked as spoken; on "no cut at 17" the crust between them flashes bare; a pencilled 17 on the needle halfway; the needle trembles; on "Snap" it jumps back; the 16 pulses on "reads 16"; hold |
| 11 | P5 | still `chart-cell-now-16`; the Space Saver, then the cook | the crust from 16 to the pencilled 17 is hatched; the pencilled 17 fades and the paper cell drops in the bin; the chart cell now reads 16 on "is 16 now"; the Space Saver walks off without a look; the cook steps in with `menu.svg` on "You do"; on the question the cuts 15 and 16 pulse, then the bare crust where 17 was; hold, THE TRICK over it |
| 12 | P6 | still `slices-one-two-four`, no run labels under the pizzas | a chalk trace follows the first crust from 8 round through the seam to 16, the second pizza's first cut; both ends pulse as spoken; its slices tick by and the count 8 shows at the pizza's centre, away from the crust and from the cut chalked 8, on "8 slices", then clears; one slice tinted, bracket 1 on "1 wide"; pan to the second pizza: its first cut, 16, pulses; on "32" the frame widens until the top of the third pizza and the 32 above it are in view, and 32 is chalked there, on the third pizza's first cut, where the run ends; one slice tinted, bracket 2; third pizza: 32 pulses; on "32 to 64" a leader note comes off the third pizza's seam, "on to 64, next pizza", the 64 on its word, like the still's "on to 16, next pizza"; 64 is not chalked as a crust number, and the note clears at the end of this row; bracket 4 on "slices of 4" |
| 13 | P7 | still `one-slice-each`, drawn without 1, 2, 4 and the runs | the three tinted slices lift out and stand side by side, points down, each twice the last; above each, its whole pizza; a short span between cuts on the small pizza, a long one on the big; then the second pizza, the one from 16 to 32, comes forward and the pencilled 17 drops into its span from 16 to 18, halfway, on its word |
| 14 | P8 | still `same-cut-next-pizza`; `recipe-card-margherita.svg`, `score-card-margherita.svg` | part label NOW THE PARTY rides in; the score card's sweet bar lights, 10 on its word; the needle steps two cuts from the top of the first pizza to 10; the card gains a pencilled x 2 on "times 2"; 20 on its word, the needle two cuts on, one pizza along; on "doubles it once more" a second arrow with no label, since no number is spoken; the third pizza's cut at the same place glows bare; 40 written in the air on its word, not yet on the strip; hold |
| 15 | P9 | still `cuts-doubled`, staged on the pizzas, not as a table | the needle lands; 40 chalked; a ghost of the first pizza grows to twice its size and settles on the second, cut on cut; 8, 9, 10, then 16, 18, 20, then 32, 36, 40 pulse as spoken (36 chalked here); the needle hops pizza to pizza at the same place on the clock; the slate's strip runs off to the right with no end; on "a real pass ends" cut to the dough scale's printed dial and pan fast along it, pizzas growing and cuts blurring, a long way, until the strip stops at a plain end; the pan lands by "ends" and the plain end holds through the 0.8 s join; no numeral and no infinity sign there, so the long pass of bf16 is kept and the dough scale never reads infinity |
| 16 | P10 | still `count-to-sixteen`; the Maitre D', the Space Saver | silent hold: the Maitre D' walks in, name card THE MAITRE D', wants the job done; a + 1 arrow on "one point at a time"; a counter beside the arrow, off the strip, reads 1, 2, 3 as spoken and clears; only then does the needle come in from past the left rim, so no counter numeral ever sits over the cut chalked 8 and the counter never reads as a tally; the dot trail starts at 8, as in the still: a dot on every cut of the first pizza, through the seam, and the needle lands on 16 on its word; + 1 on "16 plus 1"; the pencilled 17; "Snap": back to 16 |
| 17 | P11 | still `stuck-at-sixteen`; the Maitre D' alone, alarmed | one arrow labelled + 1 leaves 16 on "16 plus 1" and curls back; the arrows after it are bare, no label; then a blur of bare arrows, "1,000 points" on "A thousand points"; the 16 pulses on "still reads 16"; bracket 2 on "2 wide"; its half bracketed, 1 on "1 is only half"; hold on the needle at 16 |
| 18 | P12 | still `bigger-step-lands` | one + 4 arrow from 16 to 20, tick on "it lands"; then the walk starts again at 16: + 2 arrows step to 18 and to 20 as spoken, on over the bare cuts round the crust, through the seam, to 32 on its word; third pizza: bracket 4 on "widen to 4"; + 2 reaches halfway, a bare pencil mark at the midpoint, no numeral; curls back to 32; the mark clears at the end of the row; on the last sentence two replays, drawn as bare arrows with no + label, since the words say no number, and with no arrow of 4: the short arrow leaves 8 and lands on the next cut, then the same arrow leaves 16, on the second pizza, and curls back to 16; the longer arrow leaves 16 and lands on the next cut, then leaves 32, on the third pizza, and curls back to 32; every replay starts on a pizza's first cut; hold, THE MATHS NAMES over it |
| 19 | P13 | still `names-on-the-strip`, drawn without "16 is 2 to the power 4" and without "cut 1, bits 001" | labels land one at a time, each as spoken: the whole chalk strip outlined, NUMBER FORMAT, then FLOATING POINT, both on the strip as in the still, with no scale in this frame; the second pizza outlined, EXPONENT; its slices fan and four bit boxes appear, empty, the leading one inked solid as fixed, SIGNIFICANT BITS over all four; a bracket under the other three, "3 stored bits" on its words, then "8 cuts" on its words; no numeral 4; one cut glows, A NUMBER IT CAN STORE; one keyword on screen at a time |
| 20 | P14 | still `rounding-error-sliver`, no "slice: 2", no "1" | replay of the snap from 17 to 16, both numbers on their words; ROUNDING on its word; the sliver from 16 to 17 hatched, ROUNDING ERROR; a half slice bracket closes over the hatch on "half a slice"; a sum lands, snaps, and the next arrow starts from the cut; hold |
| 21 | P15 | still `slices-per-pizza`, drawn without the significant bits 4, 8, 11, 24 | beat 1: four pizzas of one size, placed left to right as in the still (strip, bf16, fp16, fp32) but lit in the order the narration names them: the chalk pizza, 8; the fine scale beside its pizza, a solid band, label fp32, then 8,388,608; fp16, a grey band, 1,024; bf16, a fan of cuts, 128; an unnamed pizza is a faint outline until its turn. Beat 2: the printed bf16 pass; push in to its pizza from 16 to 32, where 17 finds a cut, tick; pull along the pass to the pizza whose first cut is 256, written on its word; push in close on that first slice, until half of it is plain to see, since at true size it is far too thin; an arrow with no label reaches its midpoint, 257 pencilled there on its word; dead centre, a tie, so it snaps back to 256, the even cut; the next cut stays bare |
| 22 | P16 | no still: a line of `blank-chart.svg`, a clear gap between each; the Space Saver, pleased | slides in under WHY AI CARES; cells light across the charts; on "16 bits" a shelf of charts shows, marked 16; on "half the room of 32" a second shelf twice as long appears beside it, marked 32; the Space Saver ticks the tape by the short one; then one fp16 pizza, label fp16 on its word, the needle resting on the pizza's first cut, nothing behind it, and the overlay word WEIGHT beside the needle; push in close on the first slice, as row 23 does, until half of it is plain to see; a nudge arrow reaches exactly half a slice, to the midpoint before the next cut, "2,048 times smaller" on its words; a tie, so it snaps back to the first cut, the even one; the half slice is hatched; no other numeral |
| 23 | P17 | still `strip-to-formula`, drawn without e = 4, p = 4 and the worked sum | the second pizza with one slice bracketed, no numeral; the formula builds as spoken: "2 to the power e" marks the pizza's first cut, "the next power of two" points at the next pizza's first cut, past the seam, "gap" names the bracket, then the exponent (e minus p plus 1), then "p counts the significant bits" under it, beside the same four bit boxes of row 19, the leading one inked, no numeral; then the label IN PYTHON, an fp16 pizza close up: 2,049 pencilled at the midpoint of a slice, dead centre between two cuts, a tie; it snaps to the even cut, 2,048 on its word; the other cut stays bare; hold, THE CATCH over it |
| 24 | P18 | still `tie-to-even`; the slate alone | the pencilled 17 dead centre between 16 and 18, a balance of two equal arcs, one each way, no question mark; TIE TO EVEN on "the even cut"; cut numbers inside the crust, 0 on "first cut as 0", then 0 and 1 beside 16 and 18 as spoken; the even cuts drawn heavier, no further numeral; 17 falls to 16; pencilled 19 on its word, 1 and 2 as spoken; it goes up; 20 pulses; hold |
| 25 | P19 | still `end-of-the-pass`, drawn without 65,472; the printed fp16 strip alone, no scale and no character | the camera runs right along a printed strip, label fp16 on its word, to its edge; 65,504 on the last cut; bracket 32; past it the crust is tinted for half a slice and the tint stops short at a boundary line, 65,520 on its word, the line itself outside the tint; a needle set inside the tint snaps back, on "snaps back"; a needle set on the boundary line or past it swings off the end of the strip to a mark, the infinity sign on "infinity"; the frame stays on the printed fp16 strip, with no pull back to a scale: the needle rests on the infinity sign past the strip's end while more paper cells drift in and pass on without a pause, each now carrying the infinity sign; none waits and nothing stops; hold |
| 26 | P20 | still `two-coarse-scales`, drawn without "16 below" | beat 1: two printed strips, one above the other; upper fp16, 1,024, short, ends at the infinity sign; lower bf16, long, runs off the frame, 128; each label and number on its word. Beat 2: 65,520 pencilled on the lower strip; the upper fp16 strip clears and takes beat 1's 1,024 and 128 with it; push in to the lower strip, framing the end of one bf16 pizza and the start of the next, as the still does; 32,768 on the first pizza's first cut, then 65,536 on the next pizza's first cut, past the seam, as spoken; every number in this beat is bf16's, and at most three show at once: 32,768 fades as the bracket 256 lands on the first pizza's last slice; the bracket 256 fades as 65,280 is written on that pizza's last cut, leaving 65,520, 65,280 and 65,536; the needle snaps up across the seam; 65,520 and 65,280 clear, and the first slice of the next pizza, from 65,536, is bracketed 512; hold |
| 27 | P21 | still `box-with-scoop-label`; the Space Saver; no scale in frame | a row of paper cells is boxed; the label is stuck on, "1 scoop = 0.01" on its words; a cell turns over, 1.27, and its tag, 127; a second, 0.004, a bar under half a scoop, tag 0; the gap hatched; the middle cell of the three, the still's -0.6, stays face down; QUANTIZATION on its word |
| 28 | P22 | still `no-weight-behind`; the cook | OUT OF THE KITCHEN over the start; the dashed chalk outline is drawn round the coarse scale with a bag of flour on its pan; beside it a fresh chalk copy of the strip, alone, with no number on it and nothing behind the needle, the needle on a cut, THE CUT IS THE NUMBER; a minus sign inks in; the whole strip mirrors across a mark; on both sides the pizzas halve, unnumbered, toward that mark, which sits where they shrink to nothing and not at a cut off rim; 0 on "below zero"; no other numeral; hold, fade |
| 29 | R1 to R3 | `slices-one-two-four`, `rounding-error-sliver`, `stuck-at-sixteen`, each drawn with no numeral | one picture per line, each held about 1.5 s after its line: the three tinted slices widening; the snap and the hatched sliver; bare arrows, no label, curling back |
| 30 | T1 | still `next-down-the-pass`, no question mark and no "times a bit"; the Head Chef | silent hold: the Head Chef walks in, name card THE HEAD CHEF, the brilliant superstar; the printed pass seen at its left end, pizzas halving; one small arrow per chance, the needle slides left with each; left of the smallest pizza's bay lies a crumb tray, one bay wide, ruled with 8 equal scratches, as the legend row "the pass of pizzas" has it; the pass is equal width bays, one pizza to a bay, each twice the one to its left; the tray carries no numeral; the camera pushes in until the smallest pizza and the tray's scratches are seen; the tray's first scratch, at the far left, is 0 and carries no numeral; the needle does not step one cut per chance: each arrow jumps it part of the way that is left and it snaps to a scratch, until it ends on the last scratch; on "to zero" the numeral 0 shows beside that scratch, off the tray; on "Count the steps instead" the arrows lift off the pass and line up in a row, uncounted, no numeral; hold |

Judgment calls for the review:

- The strip rule above is my reading of "numbers appear only when
  spoken" for an object that carries 24 printed numbers. Its cost: on
  the first pizza 11 to 14 are never chalked, on the second 22 to 30,
  on the third 44 to 60. Row 7's "up to 15" sweeps bare cuts.
- Rows 7, 9 and 16 never draw a pizza below 8. Fix list medium 3 asked
  me to say which: I follow the P10 still and start the dot trail at 8.
  Reason: the still is the reviewed layout; pizzas from 1 to 8 would be
  an eighth to a half the size of the first one, too small to read, and
  would put cut positions on screen that no panel states. The spoken
  1, 2 and 3 show as numerals on the paper cells (row 9) and on a
  counter that clears before the needle enters (row 16), with the small
  pizzas out of frame past the left rim, where P2 says they run.
- Row 21 lights the four pizzas in narration order, because a number is
  cued on the word that says it; their places on screen keep the
  still's order, so the recap of the still is not lost. Fix list low 6
  asked me to say which.
- Row 12 leaves off the stills' run labels under the pizzas; the runs
  are spoken, so their end numbers land on the strip itself. Row 18
  does not show 34, because P12 never says it, and shows no + 4 curling
  back. The replays start only at 8, 16 and 32, each a pizza's first cut.
- Row 5 meets the Space Saver, not the Head Chef: the Head Chef is not
  in this story until P23, and is met there in a silent hold. The
  Overseer is named in P3 and never drawn, so needs no name card.
- Row 15 stages `cuts-doubled` on the pizzas themselves; the still's
  table of 24 numbers would break the strip rule.
- Row 23 shows no code: P17 says "In Python" and gives two numbers, and
  the text has no line of code to type. The worked e = 4, p = 4 of the
  still is unspoken and left off.
- Row 27 keeps the still's third cell, -0.6, face down: it is unspoken.
- Row 28 draws a fresh copy of the strip, not the slate wiped. Fix list
  3 low 5 asked me to say which. Reason: the strip rule keeps chalked
  numbers for the episode, and wiping the slate would read as the
  numbers being lost; the still also draws its strip with no numbers.
- Rows 19 and 23 show four empty bit boxes and no numeral 4, so the
  spoken "3 stored bits" cannot be taken for p. Row 21 shows no bit
  count at all.
- Row 30 uses the printed pass in ink, not the chalk strip: P23 has a
  smallest pizza and the practice strip has none.
- Part labels: SUNDAY, THE PROBLEM stands alone; THE TRICK, THE MATHS
  NAMES and THE CATCH play over a hold; WHY AI CARES, NOW THE PARTY and
  OUT OF THE KITCHEN play over the start of their rows and repeat words
  the fixed narration says.

What I think will not read well on screen, for the reviewer:

- P2 is 100 words and carries four ideas (the dial, the practice strip,
  how the needle moves, the first numbers). Row 7 splits it into three
  beats with no pause between; an inner pause after "so every cut
  shows" would help and is not in the pace table yet.
- P3 tries cells of 1, 2 and 3; the flavour chart also holds zeros, and
  the video never shows where a 0 lands. The ticket's `toy-format` fact
  lists the strip's numbers and 0 is not among its cuts, and the P22
  still, `no-weight-behind`, draws 0 as a mark that is not a cut. Row 9
  stages only the three spoken cells.
- P19 and P20 speak 6 and 12 numerals, counted as times spoken, in 70
  and 73 words. Row 26
  keeps at most three on screen at once, in the order its row gives,
  but the ear is still crowded.
- Episode 2's tease showed the kit's coarse scale with a round dial of
  five ticks; P1 says the dial is a long strip. Episode 3 needs a NEW
  coarse scale, and the round dial one cannot appear here.
- The spec says the tease never asks the viewer a question. P23 asks
  one and answers it; it is kept spoken by instruction, with no
  question mark drawn.

## Cast and prop map

| Piece | Kit file or NEW | Note |
| --- | --- | --- |
| Space Saver | `space-saver.svg`, plus NEW | "wants everything smaller"; the kit pose holds the tape measure; NEW: chalk in hand, pleased |
| You, the cook | `new-cook.svg` | "the new cook"; holds the menu in row 11 |
| Maitre D' | `maitre-d.svg`, `maitre-d-alarmed.svg` | "wants the job done"; rows 16, 17 |
| Head Chef | `head-chef.svg` | "the brilliant superstar"; row 30 only |
| Fine scale | `scale-fine.svg` | fp32; rows 2, 6, 21 |
| Coarse scale with a strip dial | NEW | dough coloured, bf16 by the legend; the dial is a long printed strip and one needle, no numeral; replaces `scale-coarse.svg`, whose round dial P1 contradicts; never shown reading infinity; fp16 appears only as a printed strip with no scale body |
| Printed pass | NEW | the dial's strip in ink: pizzas doubling, cuts too fine to see; variants: a right end (fp16), a run off the frame (bf16), a plain far end with no mark for the dough dial of row 15, a left end with halving pizzas, one to an equal width bay, and, left of the smallest bay, a crumb tray one bay wide ruled with equal scratches down to 0; every printed pass is equal width bays with a dashed divider between two bays |
| Cupboard | NEW | open and shut; row 6 |
| Slate | NEW | leans by the chart wall; holds the chalk strip |
| Chalk pizza | NEW | undressed, seen from above, 8 slices cut through the centre, chalk line, a seam just before twelve; one drawing scaled by halves and doubles; the cut off rims at the strip's ends are that same drawing at half and at twice the size, cuts and all, by the halving rule, not copied from the still |
| Needle | NEW | tomato tip; rides the crust |
| Slice and tint | NEW | one slice lifted out, point down; a tinted slice in place |
| Hatched sliver | NEW | a stretch of crust in the kit's `lls-hatch`, length set |
| Fine cut pizzas | NEW | one size: a fan of 128 cuts, a grey band, a solid band; row 21 |
| Paper cell, crumpled cell, bin | NEW | row 9, 11; a cell face down for row 27 |
| Flavour chart | ep2 chart pieces, plus NEW | the 3 by 4 chart of episode 2; NEW: a fourth row in fresh ink for rich, only its mozzarella cell shown |
| Cards | `card-flat-margherita.svg`, `recipe-card-margherita.svg`, `score-card-margherita.svg` | rows 3, 14 |
| Menu | `menu.svg` | the party menu; row 11 |
| Blank charts | `blank-chart.svg` | rows 4, 22; gaps, no dot |
| Pizza box, scoop label, tags | NEW | row 27; the label's words are an overlay |
| Bag of flour | NEW | on the coarse scale's pan; row 28 |
| Rooms and marks | `oven.svg`, `chalk-ring.svg`, `chalk-outline-dashed.svg`, `pin.svg` | kit; `tally-board.svg` stays off the wall, since the strip is never a tally |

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
| P1 to P5 (46, 100, 49, 39, 55) | 289 | 123.0 |
| P6 to P12 (55, 53, 53, 52, 48, 50, 52) | 363 | 154.5 |
| P13 to P17 (50, 42, 54, 51, 45) | 242 | 103.0 |
| P18 to P22 (58, 70, 73, 51, 49) | 301 | 128.1 |
| Recap R1 to R3 (21, 14, 10) | 45 | 19.1 |
| Tease T1, P23 whole | 37 | 15.7 |
| Spoken total | 1,390 | 591.5 |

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

Estimated runtime: 591.5 + 52.3 = 643.8 s, about 10:44, before the end
card. The fixed narration is 1,232 words against 725 in Matrices, so it
alone takes about 524.3 s.

Long numerals, recounted as spoken words (fix list low 1). The tables
above count one word per numeral, which undercounts this episode. Each
numeral below is counted as Kokoro would say it, with "and", less the
one word already counted:

| Numeral, times spoken | Extra words |
| --- | --- |
| 8,388,608, once (P15) | 11 |
| 65,536, 4 times (P20) | 28 |
| 65,520, 4 times (P19 twice, P20 twice) | 24 |
| 65,504, 3 times (P19) | 18 |
| 32,768 and 65,280, once each (P20) | 13 |
| 2,048 twice (P16, P17), 2,049 once (P17) | 12 |
| 1,024 twice (P15, P20) | 8 |
| 256, 3 times (P15 twice, P20), and 257 once (P15) | 16 |
| 128 twice (P15, P20), 127 once (P21), 512 once (P20) | 15 |
| 0.01, 1.27 and 0.004, once each (P21) | 10 |
| Total | 155 |

155 words at 2.35 a second is 66.0 s, inside the 59 to 71 s the Opus
pass found. The format names add more (fix list 2, low 3): fp16 is
spoken 5 times, bf16 4 times and fp32 once in the panels, each about 3
spoken words against the 1 counted, so about 20 more words, 8.5 s.
Small numerals add a last piece (fix list 3, low 1): 32 is spoken 9
times, 36 and 64 once each, and fp32 runs to about 4 words, 12 more
words, 5.1 s. Estimated runtime with all three: 643.8 + 66.0 + 8.5 +
5.1 = 723.4 s, about 12:03. The target range is 650 to 730 s.

The recap runs 19.1 s of speech plus 4.5 s of holds, 23.6 s, against
the spec's 15 to 20 s. I note it and do not trim: the holds are the 1.5
s each that Matrices settled on after its fix list 1, and R1 carries
the lesson's one sentence summary. If the reviewer wants it inside 20
s, the lever is the three holds at 0.3 s less each and a shorter R1,
which would need its own check. The first narration pass
measures the true figure; if it runs over, the levers are the joins and
the 1.5 s holds, never the panel text. Every count in this table is
mine and is for the Opus check.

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

1. The coarse scale with a strip dial.
2. The printed pass: the strip in ink, with a right end, a left end of
   halving pizzas that runs on as a crumb tray of equal scratches, one
   bay wide, to the 0 scratch, a plain far end with no mark, and a
   plain run; every pizza of the pass in an equal width bay.
3. The slate.
4. The chalk pizza of 8 slices with its seam; the cut off rims are
   the same pizza at half and at twice the size, with their cuts.
5. The needle with a tomato tip.
6. One slice lifted out, and the tint for a slice in place.
7. The hatched crust sliver.
8. Three fine cut pizzas: a fan of cuts, a grey band, a solid band.
9. The cupboard, open and shut.
10. The paper cell, the crumpled cell, the face down cell and the bin.
11. The flavour chart's fourth row in fresh ink.
12. The pizza box, its blank label and blank tags.
13. The bag of flour.
14. Space Saver variants: chalk in hand, pleased.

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
