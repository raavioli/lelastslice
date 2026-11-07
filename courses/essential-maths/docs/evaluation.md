# Evaluation: episodes 1.1, 1.2 and the 2.1 draft

Written 2026-11-06 by the story and visual lane, as the first of three
documents; the other two are [story-bible.md](story-bible.md) and
[visual-spec.md](visual-spec.md). This one judges what exists. It changes
nothing.

## What was judged, and against what

Read in full: the landed `lecture.json`, `handout.json` and `deck.json` of
`episodes/logs-turn-products-into-sums` (1.1) and
`episodes/floating-point-and-quantization` (1.2); the 2.1 draft
`vectors-and-cosine-similarity` with its two figures, in the worktree
`.claude/worktrees/agent-a3e0228b152962771`; the kit README and the cast
sheet in `.claude/worktrees/agent-a6f9c27b9e6baf2a6/brand/illustrations/kit`;
the rendered images in `/tmp/lls-research/visuals`; and the app
screenshots of each lecture and cheat sheet.

Two yardsticks:

1. The founder's bar, from their rewrite of 1.2: each image maps to the
   maths structurally, so that following the kitchen gives the right
   answer; concrete, sensory, a little stakes or humour.
2. The research file `/tmp/lls-research/learning-design-research.md`, its
   "Top 12 design principles", cited below by name: map relations not
   looks (Gentner), concreteness fading, mark the break (Glynn),
   coherence, produce then reveal, space and interleave, direct
   manipulation, a fixed legend, worked then faded examples, one idea and
   a fact check, a running ticket with stakes, second person and rare
   absurd images.

The verdict in one line: the maths in these three episodes is careful and
correct, the prose is clean, and the pizzeria is a backdrop. Nothing in
the kitchen behaves like the maths, so there is nothing for a learner to
picture and nothing to retrieve by a week later.

## What all three share

- **Zero figures where the thinking happens.** 1.1 and 1.2 have no
  figure at all. The 2.1 draft has two stills and two interactive plots,
  all in the trick, the worked example and the catch; its cold open, its
  "what this really is" steps and its formula beat are text. The app
  screenshots show it plainly: every lecture opens as a column of text
  cards, and the first screen of each cheat sheet is prose. Mayer's
  coherence and contiguity findings say pictures help when the label sits
  on the thing; here there is no thing.
- **The kitchen is a set, not a mechanism.** Gentner's test is whether
  the relations in the pizzeria carry over to the maths. In 1.1 nothing
  in the kitchen turns multiplying into adding. In 1.2 nothing shows why
  the step doubles at each power of two; the text says it does. 2.1 is
  the exception: the arrows on the prep table are a real mechanism, and
  it is the one place a learner can see an idea.
- **No prediction before any reveal.** Every number arrives finished.
  The research's generation effect and retrieval practice both need a
  moment where the learner commits to a guess: how many slices, which
  pizza is nearest, what the scale will read. None of the nine files asks
  for one before telling.
- **No marked breaking point.** The catches are correct maths (the zero
  vector, the late log, the shared scale factor) but no beat says "here
  the pizza stops helping". Glynn's finding is that unmarked breaks seed
  misconceptions; for instance a learner of 1.2 may leave believing a
  scale factor is a kind of scale, because the handout has to say "a
  multiplier, not the weighing scale" in a parenthesis.
- **Flash cards cued by words, not pictures.** All 36 cards are cued by
  text alone: a definition question ("What is ln(y)?", "What is machine
  epsilon, and what is it for bf16?", "What is a vector, and how do you
  picture one?"), a why question, a list to put in order or a line of
  code. Picture superiority and dual coding need a distinct image per
  concept to cue the recall; there is no image to put on the card, and
  the platform's figure spec takes none on a card today (the founder
  decided on 2026-11-06 that it will).
- **One running ticket, almost.** 1.1's banquet ticket and 2.1's regular
  who "has had the personal margherita all week" are the seeds of the
  running thread the research recommends (Alammar's one example through
  everything), but 1.2 drops both for a bowl and a pinch.
- **Definitions interrupt the story.** The pipeline's rule to define each
  term where it first appears has been applied inside story scenes:
  "swaps the fine scale, fp32, 32 bits a reading (bits are binary digits,
  0 or 1), for a coarse one, bf16, at 16". The story voice and the notes
  voice are the same voice. The app offers a Story and a Notes toggle,
  which is the right split; the files do not use it.

## 1.1 The Order Book That Ran Out of Zeros

**Where the kitchen decorates instead of explains.** The incident is
good: "At topping 324 the tally reads 0.0, and it stays there to the end.
By its own order book, this order could never happen. It just did; the
ticket is right there on the rail." That is stakes and humour in three
sentences. Then the trick: "The Head Chef turns to a clean page of the
order book and writes down the log of each chance instead (the log is a
rule that turns multiplying into adding; more in a moment)." The kitchen
has stopped. A rule is announced in a parenthesis and the reader is asked
to wait. From there the episode is a maths lesson with a chef's hat on:
"A function is a rule: one input in, exactly one output out. The
exponential, e^x, is one such rule, where e is a fixed number about
2.718." No station, no dough, no oven does anything a function does.

**Missed images.** The whole episode is about one fact: multiplying many
fractions shrinks a quantity past weighing, while counting how many times
it was shrunk stays a small number. A kitchen has exactly this: a dough
ball cut to a tenth, again and again. Four hundred cuts leave a crumb
lighter than an atom, and no scale reads it; the number of cuts is 400,
and anyone can chalk it. The log is minus the count of cuts. The exponential is
the dough rising, where proof time adds and size multiplies. The order
book should have two pages, crumbs and cut counts, and the trick is
turning the page. None of this is in the episode, and all of it is the
maths.

**Where a visual is needed and missing.** Six places: the cold open (the
400 topping ticket beside the order book's 0.0, and the crumb); the trick
(four cuts of a dough ball with the cut count beside each, then the 400);
exp and log (rising dough with a clock: hours add, size multiplies);
the product and sum signs (one column of counts on a page, one dough cut
by each fraction in turn); the catch (the crumb on the scale reading 0
with no cut count recoverable from it); and the worked example (three
cuts at 0.5, 0.2 and 0.1, both ways). The handout has no figure to
redraw from memory.

**What a learner remembers a week later.** Probably "0.1 to the 400 is
0.0 in Python" and maybe "-921". They will not remember why the log of a
product is the sum of the logs, because the only support for it is the
algebra "write a = e^s and b = e^t", which is correct and unmemorable.
Retrieval needs a cue; the cue here would be a Python error.

**What to keep.** The incident and its numbers; the ValueError beat, which
is a real trap; "two things do turn back", which is the kind of catch an
engineer needs; the clean code listings; the chain rule aside.

## 1.2 The Scale That Rounded the Salt to Nothing

**Where the kitchen decorates instead of explains.** The founder's own
rewrite of this episode is the bar, so the gap is easy to measure. The
landed text: "The coarse scale keeps only 8 significant bits, the digits
that carry the value. From 1 kilogram up to 2 it reads in steps of 1/128
kilogram, about 7.8 grams, snapping to the nearest." Correct, and a
sentence a learner cannot picture, because "8 significant bits" has no
kitchen shape. Then: "The steps double at each power of two: bf16 steps
by 2^-7 from 1 to 2, by 2^-6 from 2 to 4." Asserted, not caused. The
founder's version supplies the cause: a pizza always cut into the same
number of slices, so a pizza twice as wide has slices twice as wide. The
slice count is the significant bits; the pizza's size is the exponent;
the step doubles because the pizza does. That image makes the learner
able to answer "what is the step from 4 to 8" without being told. The
landed episode cannot.

The scale factor beat has the same shape. Landed: "gives each tray a
label, its scale factor: whole number times scale factor gives the amount
back." Founder: one scoop label per pizza box. The scoop does work the
word "scale factor" cannot: a scoop is a unit you count in, a label says
how big one scoop is, and a flake smaller than half a scoop counts as
none. The landed handout has to fight its own vocabulary: "a multiplier,
not the weighing scale".

**Missed images.** The 1 kg dough ball beside the 0.001 kg chili flake,
which the founder asked for and which makes the thousandfold gap visible
before any number is read. A row of pizzas doubling in size along the
pass, each with the same cuts: the number line of a float format. The
needle snapping to the nearest cut, with the sliver it skipped hatched:
rounding error. The end of the pass with no bigger pizza: overflow as a
flag, not a crash. Pizza boxes with scoop labels, one box holding a 12.7
kg sack and three crumbs: the shared factor flattening the crumbs.

**Where a visual is needed and missing.** Everywhere. The thousand pinch
beat ("the coarse scale still reads 1; the fine one, about 2.00005") is
the most memorable sentence in the three episodes and it has no picture
of a scale that will not move. The format table (fp32 1, 8, 23; fp16 1,
5, 10; bf16 1, 8, 7) is three pizzas with different cut counts and
different pass lengths, and would be understood in one glance as a small
multiple; it is a list. The worked example with two trays is the founder's
two boxes.

**What a learner remembers a week later.** "A pinch added to 1 kg reads 1
on the cheap scale", and perhaps "a thousand pinches still read 1". Not
the exponent, not machine epsilon, not why fp16 overflows at 65,504, not
what int8 stores. The coarse scale in the kit has five ticks and the fine
one many, which is a start, but a dial with ticks does not show the ticks
spreading as the weight grows, which is the one idea.

**What to keep.** The thousand pinches; the two tray example and its
numbers; the storage cost catch (8 + 32/B bits), which is exactly the
kind of fact the kitchen cannot carry and should be stated plainly; the
`struct` listing in the practice check.

**A correction the outline needs.** The founder's rewrite retitled the
episode "The Scale That Rounded the Chili Flake to Nothing" and replaced
the salt pinch with a chili flake. The outline and the landed files still
say salt. The kit has `salt-pinch.svg` and no flake. The bible adopts the
flake; the outline title and the kit should follow when the founder says
so.

## 2.1 Two Pizzas, One Flavour (draft)

**Where the kitchen explains.** Credit first. "The ledger keeps each
recipe as its amounts: the personal margherita is 3 scoops of tomato and 4
of cheese, written (3, 4)" is concrete and structural: scoops are entries.
The failed first attempt, "Nearest: the bianca, about 3.16 away. The
family margherita, the same recipe made three times over, sits 10 away,
last. The table gets a pizza with no tomato", is a proper incident with a
wrong answer the learner can feel. "A new cook chalks each recipe on the
prep table as an arrow from one corner" is the one true kitchen mechanism
in the three episodes: the table top is the plane, the arrow is the
vector, and the plot carries it. The draggable plot is right in kind: the
caption "Stretch the personal arrow along its line: at (6, 8) its length
is 10, at (9, 12) it is 15 and lies on top of the family arrow. All the
way, the angle with the family stays 0 degrees" is direct manipulation
with linked readouts, as Victor and Batra do it.

**Where it decorates.** The dot product: "The dot product multiplies
matching entries and adds: (3, 4) . (0, 5) = 3 times 0 + 4 times 5 = 20."
Nothing in the kitchen multiplies matching entries, so the learner gets a
recipe for a number with no meaning attached. The unit circle: "The
cosine comes from the unit circle, radius 1 around (0, 0). Start at (1, 0)
and turn counterclockwise by an angle" has no figure, and the unit circle
is the most drawable object in mathematics. "Flavour lives in the
direction, the proportions; the pizza's size lives in the length" is the
thesis of the episode and it is asserted: the kit's recipe card has three
flavour bars, and two cards whose bars have the same shape at different
heights would show it without a word. The two pizzas themselves, the
personal and the family margherita with 4 and 3 against 8 and 6 toppings,
exist in the kit with exactly the right proportions and appear in no
figure.

**Missed images.** The shadow. A lamp held square to the personal arrow
throws every other arrow's shadow onto its line; the family arrow's
shadow is its whole length, the bianca's is 0.8 of its length. Shadow
length over arrow length is the cosine, and shadow length times the
line's length is the dot product. The kitchen has a Prep Light Rig in the
show guide, defined as the thing that scores items against each other,
which is what a dot product does; this episode is where it should first
shine. The second missed image is the view from the corner of the table:
from where the chef stands, every pizza on one ray is the same pizza; the
cosine is how far apart two of them look from there.

**Where a visual is needed and missing.** The cold open (the three recipe
cards with their bars, and the ledger pulling the wrong one); the
distance versus direction comparison as two panels on the same axes; the
unit circle; the worked example's ranking as three shadows on one line;
the fading strip from pizzas to cards to arrows to the formula.

**The legend problem.** In the first plot the personal arrow is tomato,
the family is ink, the bianca olive and the marinara basil. In the second
the change is tomato and the opposite change basil. No rule decides these
colours, so a learner cannot learn one. The bible fixes a colour legend;
this draft would change two colours to comply.

**The catch's second plot.** Correct maths, weak story: "three more
tomato and four fewer cheese, (3, -4), against the opposite change made
twice, (-6, 8)" is a change nobody in a kitchen would describe this way.
It is the right place to mark the break (amounts are never negative, so
recipes never score below 0) and it should be marked as a break, in the
"out of the kitchen" voice, rather than offered as one more example.

**What a learner remembers a week later.** "Same direction, same flavour"
and the two pizzas, probably; that is the one picture. The dot product
formula will not survive, and neither will the unit circle, because
neither was pictured. The cheat sheet figure helps a little: the formula
beside the arrows, with the two scores. It is still three arrows and a
formula, which is where the research says picture superiority fails: all
the figures of this episode look alike.

## The existing visuals, one by one

**The cast sheet.** The style is right: bold ink, flat palette fills,
tremble, no gradients, no stereotype, a robot Head Chef. As a legend it
is incomplete and in places decorative. The order book reading 0.0 is a
maths object; the recipe card with three bars is a maths object; the two
margheritas with the same proportions are a maths object; the fine and
coarse scales are halfway there. The tally board, the prep table, the
oven and the toppings mean nothing in the maths yet. Nothing in the kit
can show a slice, an exponent, a scoop, a probability wedge, a knob, a
slope, a sample or an error bar, and those are the course.

**The sample scene.** The Head Chef reads the banquet ticket at the prep
table, a tomato and a cheese wedge beside it, a pizza to the right, the
oven lit, and a tally board on the wall showing seventeen strokes. A
learner can infer nothing about logarithms from it, and the seventeen
strokes contradict the story, which has 400 calls. By the coherence
principle every object here that carries no maths costs attention. It is
a fine proof that the kit composes; it must not be the model for an
episode figure.

**Two margheritas, one line.** The one honest figure so far: two arrows
on one line and a third at an angle, with a dashed arc. Faults: the axes
have no scale marks, so (3, 4) and (9, 12) cannot be checked by eye; the
arc has no number; the pizzas exist only as labels; the colours follow no
rule. It shows direction versus length and nothing else, which is correct
for one figure. It needs a sibling for the shadow.

**The cosine cheat sheet.** The same arrows, with the formula and the two
scores beside them. The formula is near enough to the arrows for
contiguity, but nothing connects 0.8 to the arc it describes, so the
number floats. The text is set in a device font, which the kit README
itself warns against for stills; a cheat sheet may need words, and the
bible proposes a drawn numeral set so load bearing numbers stay in the
kit's hand.

**The app screenshots.** The lecture window is about 800 pixels wide, so
figures work at about 720 pixels of content width, and the cheat sheet
prints at most 8 cm wide. Every first screen is text. The 2.1 lecture
adds a "Before this one" box above the story, pushing the first figure
further down. The campus behind the window is more drawn than the lesson
in front of it, which is the founder's complaint in one image.

## What was done well, and must survive the rewrite

- Every number is computed and sourced; the review logs are real.
- The incidents are good: the order that "could never happen", the
  thousand pinches that never move the needle, the table that gets a
  pizza with no tomato.
- The six beat structure, the worked example, the practice checks with a
  `predict-output` kind, and the Python listings that run.
- The draggable vector plot and its schema: the right kind of figure,
  built once and reusable.
- The kit's discipline: palette, line weights, accessibility text, the
  checker.

## Summary table

| Episode | Figures | Kitchen mechanisms that carry maths | Prediction prompts | Breaks marked | Picture cued cards |
| --- | --- | --- | --- | --- | --- |
| 1.1 | 0 | 0 (the order book records; it does not explain) | 0 | 0 | 0 of 10 |
| 1.2 | 0 | 0 (the scale is a label for a format) | 0 | 0 | 0 of 11 |
| 2.1 draft | 4 (2 stills, 2 plots) | 1 (arrows on the prep table) | 0 | 0, one implied in the catch | 0 of 15 |

The counts above were taken from the JSON files named at the top, by
reading every passage for a `figure` key and every card front.
