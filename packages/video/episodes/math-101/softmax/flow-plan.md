# Video flow plan: MATH 101 episode 6, Softmax and temperature

LLS-136. Drafted by Fable on 2026-12-17, before any render and before any
Python. Nothing here is built. Every new sentence, number and count is
marked for the Opus check; I own the story and the pictures, none of the
maths.

Fix round 1, 2026-12-17: the findings of `fix-list-storyboard-1.md` and
of the two storyboard reviews are worked in. N3 is reworded, so the
word counts and the planned length under "Pace" have changed. Every
change is marked for the Opus check.

Fix round 2, 2026-12-17: the findings of the two round 2 storyboard
reviews are worked in. N2 is 4 words shorter, so the word counts and
the planned length under "Pace" have changed again. Every change is
marked for the Opus check.

Frame fix round 1, 2026-12-17: the findings of `fix-list-frames-1.md`
and of the two frame reviews of the first build are worked into the
scenes. No narration, row or rule below is reworded. What the frames now
hold, each read off the drawn frames by
`packages/video/tests/test_softmax_frames1.py`:

1. A picture that names a card sits on that card, centred, clear of its
   clip and of its numeral (scene 22).
2. No label lies over an item's picture, and no two item pictures
   overlap: where narrow wedges would stack two pictures on the wheel's
   rim, both move apart round the rim (scenes 20, 32, 33 and 42).
3. Scene 38 shows the cookie's flag and its faint copy alone, as its row
   says. The dip's and the salad's flags stand again in the scene's last
   third of a second, so scene 39 opens on all three.
4. A sliver is at least 2 pixels wide in the 960 wide frame and keeps a
   thin outline, so its colour shows. Scene 43's row is drawn at a
   temperature of 0.5, where the third tile, as wide as its share, is
   still that wide.
5. Nobody is drawn before the first name card, so scene 1 shows the
   counter and its kiosk alone; nobody's feet are below the frame (scene
   11); the picture over a passing customer shows once they are past
   the kiosk, never on it (scene 7).
6. In scene 23 the frame pushes in as the line shrinks, so the line is
   never a speck: on screen it only ever shrinks, from its pulled back
   width to the row's.
7. In scene 37 a dashed outline stays where the line lay, the bracket
   stays over it, and the tag "about 11.107" sits on that bracket.
8. In scene 22 the five strides start on "takes", so the fifth lands
   before the scene ends.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); `settled.md` of episode 6, points 6, 8,
9 and 10 (no phones; a tile is as wide as its share and one next choice
fills exactly one row; episode 4's pass kept as episode 4 drew it, with
the crumb tray left of the last bay; the story approved as read, 17
panels, 1,209 words); `settled.md` of the episode 5 video, points 4 and
5 (the look of the Vectors v3 video; the drawing rules); and the
founder's findings on episode 5's scene 38 (a flag off its arrow's tip,
labels lying on lines, no item on the arrows), which this plan avoids by
rule, under "the landing rule" below.

From `courses/university/legend.md`: rows "the pass of pizzas" (equal
width bays, one per halving; a multiplication is a stride; a crumb tray
left of the last bay; past the large end is overflow; never a batch of
orders, never a bay as an equal amount), "a paper tape along the pass"
(the unit of a log; a natural tape reads natural logs; never the tape
line, the crate tape or a tape measure), "the Order Wheel" (a
distribution over options, unequal wedges, a pointer, a spin is a draw;
never a pizza), "the temperature dial on the wheel" (softmax
temperature; never an oven setting), "a knob" (one parameter; never a
dial on the wheel, so the dial is not drawn as the knob), "hatching"
(what is lost; never where the picture stops being true) and "a dashed
chalk outline" (where the picture stops being true; never what is
lost).

No spec change and no legend change is made in this stage; the brief
limits this lane to this one file. Things the caller must rule on are
under "Judgment calls for the review".

Panels are numbered P1 to P17 in `lecture.json` `/story` order: cold
open P1 and P2, the trick P3 to P10, the names P11 and P12, the formula
P13, the catch P14 to P16, next P17.

## How the 35 word limit is met

The approved panels run 40 to 89 words each, and their text is fixed.
So each panel is cut into beats at sentence ends, every beat at most 35
words, and one beat is one scene: one picture, one idea. A panel is
still voiced as one take, word for word, so no sentence is cut in the
voice; the beats are picture cues inside the take. P1 to P16 make 47
scenes. All new text is at most 35 words a scene as well.

One place where the video does not voice the approved text as written,
for the caller to rule on:

- P17 opens "Next:" and its third sentence is "How surprised should you
  be?". The spec says the closing tease never asks the viewer a
  question, and the label COMING UP IN EPISODE 7 already says "next". So
  those 6 words (1 and 5) are not voiced and no question mark is drawn.
  The question sits in the middle of the panel, so the build needs a way
  to drop words from inside a take, not only from its end.

## New spoken text (all unapproved)

Intro, 3 sentences:

- **N1.** "Tonight's question: a model scores every item with any number
  at all. How do scores become shares that fill one row?" (21 words;
  from the `summary`, episode 5's closing panel and the notes step "A
  score is not a count")
- **N2.** "You will learn the two moves of softmax, why only the gaps
  count, and how a temperature flattens or sharpens the row." (22
  words; from the `summary`, P7 and the notes' takeaway; number to
  check: two)
- **N3.** "It matters because a language model turns scores into
  chances for each next token this way, and the temperature setting on
  an AI tool is this dial." (27 words; from P11 and the notes step "Why
  AI cares", where softmax makes the chances and a token is then drawn;
  facts
  `one-next-choice-given-everything-before`,
  `temperature-divides-the-scores`)

No recap of episode 5 is added: N1 carries its closing promise.

Recap, 3 lines, under the silent label REMEMBER:

- **R1.** "Softmax is two moves: strides, e to each score, then shrink
  to fit, each size out of the total." (19 words; the handout's kitchen
  picture and its takeaway; fact `softmax-defined`; number to check:
  two)
- **R2.** "Adding the same number to every score changes no share. Only
  the gaps count." (14 words; P7 and the handout's step "Only the gaps
  count"; fact `adding-one-number-changes-nothing`)
- **R3.** "The dial, temperature, divides every score first: above 1 the
  row is flatter, below 1 it is sharper, and the order never changes."
  (23 words; the handout's step on temperature and its figure caption;
  facts `temperature-divides-the-scores`, `temperature-worked`; numbers
  to check: 1, 1)

Closing, under the label COMING UP IN EPISODE 7:

- **T1.** P17 without "Next:" and without its question, 34 words, every
  voiced word as approved.

Name card tags, new words, for `staging.json` and the check: THE
CUSTOMER, about to pay; THE HEAD CHEF, the brilliant superstar (the tag
episodes 3 and 5 used); THE SHIFT MANAGER, tries the obvious rule (the
notes' words); THE MENU DEVELOPER, wants her salad seen; THE HEAD
OFFICE ANALYST, turns the dial (P10's words; episode 5's tag named a
job this episode never shows).

## Sequence

Stills are in the episode's `figures/` folder and set the layout; the
pieces are drawn from the kit, and the stills are never edited. No phone
is drawn in any scene: the offer is on a kiosk, and the analyst sits at
a desk with a wall screen behind.

Rules every row below obeys:

- The number rule: a numeral shows only on the word that says it, and
  may stay while its object stays in frame inside the same panel. In a
  later panel it shows only if it is spoken again. The stills print many
  numbers that their panel never speaks; the video leaves those off. A
  count that is not spoken is shown as things that can be counted: a
  score card whose number is not spoken in its panel shows its score as
  stride arcs (two arcs, one arc, none), never as a numeral.
- The one piece rule: an item is one piece from start to end. Its needle
  plants a flag, the flag's size is cut as a paper strip, the strip
  becomes a tile, the tile bends into a wedge. Each change happens in
  view; nothing is cut to a new place or redrawn. Each item keeps one
  colour, taken from the stills, as flag, strip and tile and on its
  picture outside the wheel's rim. The wedge itself is in cheese, as
  the wheel rule and the legend have it.
- The stride rule: once the tape is pinned, a stride is one mark of the
  natural tape, never one bay. The one hop of scene 11, made before the
  tape is laid, is the pass's own stride of one bay, as the legend's
  pass row has it. The tape's marks fall between the bay dividers, as
  the still for P3 draws them. Every needle starts at the pin, at the
  mark 1; a stride right multiplies, a stride left divides.
- The strip rule: a strip is as long as the item's size, never as long
  as its needle's walk. The three strips stand in the proportions of the
  three sizes, the salad's the shortest and never of no length.
- The row rule: the card's row is one next choice, so its tiles are set
  edge to edge and fill the row exactly, each as wide as its share. The
  line of strips shrinks as one piece, by one factor, and is never
  squeezed tile by tile. Widths the text never states are taken from the
  still, not chosen by me.
- The landing rule, from the findings on episode 5's scene 38: a flag's
  foot stands exactly on the tick where its needle or arrow ends. An
  arrow's tip ends exactly on that tick, or, where arrows lie in tiers
  clear of the tape (scenes 38, 39 and 56), exactly above or below it,
  joined by a short plumb line. Above the tape (scenes 38 and 39) the
  plumb line stops at the top of the flag's pole, which stands on the
  tick, and never runs down over the flag, as the still for P12 draws
  it. Below the tape (scene 56) it runs to the tick. No plumb line
  crosses an arrow: one that would is taken up before the lower arrow
  grows, and its arrowhead stays exactly above its flag's pole. Where
  sets of needles share a tape (scene 24), each set stands on its own
  tier line with its own brackets. Every needle, arrow, flag,
  strip, tile and wedge that stands for an item carries its item's
  picture, so no item's piece is anonymous. Pieces that stand for no
  item carry none: the strides of scenes 11 and 12, the needle of the
  maths in scene 16 and both needles in scene 27, the tied cards of
  scene 43, and plain arrows that join whole rows or cards. The pieces
  of scenes 45 to 48 carry their button. A label never lies on a line:
  it sits on its own tag, clear of every arrow, bracket, tape edge and
  tile edge, joined to its object by a short pin.
- The wheel rule: the wheel's wedges are drawn from the row's shares,
  one wedge for each tile, in cheese, with a pointer at the top. Item
  pictures sit outside the rim, and the wheel has no crust and no
  topping, so it never reads as a pizza. One spin is one draw for one
  customer. The dial is on the wheel, in ink, with no flame, no degree
  sign and no thermometer, and it is not the legend's knob. It is never
  drawn apart from the wheel: where a scene needs only the dial, the
  wheel is still in frame, small, with the dial on it, and the dial's
  scale is an arc on the wheel, never a bar. A sketch of the dial, as
  on the clipboard of scene 44, is a sketch of the wheel with the dial
  on it.
- The screen rule: the kiosk and the analyst's wall screen have a bezel
  and a glow. Chalk appears only on the dashed outline (scenes 49 to
  51). Hatching appears only on the overflow region (scene 25).
- Keywords are at most 4 words, one on screen at a time.

A "meet" is a silent hold spliced into the take at the point named,
with a name card; nobody appears before their card.

The move marker: two small picture pegs in a top corner, a needle on
the first and a shrinking strip on the second, with no word and no
numeral. The first is lit from scene 11 to scene 16, the second from
scene 17 to scene 19. It is how the storyboard keeps "two moves" in
view; see the judgment calls.

### Opening

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 1 | title | none | title card: "MATH 101, episode 6", "One Last Offer", lesson line small: "Softmax and temperature: scores become shares of one row"; then the shop counter behind the lifting card | held about 5 s; the card lifts to the shop counter | episode 6; title and lesson line from `course.json` |
| 2 | new | N1 | three item pictures (a cookie, a dip, a salad), a scribbled score card over each, and under them an empty row frame; a plain arrow from the cards toward the frame | the cards are scribbled one at a time, one long, one short, one with a minus sign, no figure on any; a plain arrow runs from the cards toward the row frame and stops short of it; the frame stays empty; no numeral, no question mark; join | none shown |
| 3 | new | N2 | three labels, one at a time, each over a small picture from the episode: SOFTMAX: TWO MOVES over needles on a tape and strips shrinking into a row; ONLY THE GAPS COUNT over three needles with equal brackets between them; TEMPERATURE over a small Order Wheel with its dial on it and a row | SOFTMAX: TWO MOVES, the needles stride and then the strips shrink into the row; ONLY THE GAPS COUNT, the three needles shift together and the brackets do not change; TEMPERATURE, the dial on the small wheel turns and the row evens out, then sharpens; no numeral; join | "two moves"; the three things are three labels, counted and not numbered; the dial is on its wheel |
| 4 | new | N3 | the sentence of the still for P11, "two large", with one empty slot; a line of scribbled score cards; over the slot one row of word tiles set edge to edge, "pepperoni" the only one lettered, as in the still; beside it the Order Wheel with its dial; the label WHY AI CARES | label WHY AI CARES; the scribbled cards, no figure on any, become the one row of word tiles, and the wheel's wedges match the row; the dial on the wheel turns and the tiles and wedges change width together; then one spin, and the token the pointer rests on, a drawn token, drops into the slot; no numeral; join | scores become chances first and a token is then drawn; the dial turns before the spin; the row fills exactly, as one next choice; no cast in the intro |

### Cold open, P1 and P2

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 5 | P1, `one-last-offer` | "You have seen this card. At a Le Last Slice kiosk a customer opens the basket to check out, and a card slides up over it: One last thing. Add a cookie?" | the offer card alone, large, as the still letters it; then the kiosk at the counter, its screen on the basket page, a pizza in the basket; then the meet, spliced after "card.": a customer walks up, name card THE CUSTOMER, about to pay; the offer card, with its words "One last thing. Add a cookie?", one cookie in its one slot, and two buttons, Add and No thanks | the offer card is in frame alone on "this card"; it drops out of sight as the kiosk and its basket page draw; the customer taps the basket; the offer card slides up over it; its words light as they are spoken; the cookie sits in the card's one slot | no numeral; the card's words are an overlay, as the still letters them |
| 6 | P1 | "Big pizza chains put one more offer there, just before you pay. The card has one slot. Tonight three items want it: a cookie, a dip and a new salad." | the kiosk screen close up: the offer card above the pay button; the card's one slot, outlined; a cookie, a dip and a salad waiting in a line beside the card; the keyword ONE SLOT | the card pulses above the pay button on "just before you pay"; the slot empties and its outline lights, keyword ONE SLOT; the cookie, the dip and the salad arrive one at a time as they are named and each tries the slot in turn; only one fits at a time | fact `last-offer-before-paying`; "three items" shown as three pictures, no numeral |
| 7 | P1 | "Across many customers the showings are shared out. Draw the shares as tiles and they fill one row, edge to edge." | the kiosk, with a line of customers passing it; over each customer the one item that customer was shown; under the kiosk the card's row, drawn large: three tiles set edge to edge, a cookie tile, a dip tile and a salad tile; the label ONE SLOT, ONE ROW | customers pass one by one and each sees one item in the slot; each showing drops into the row under the kiosk and lands on its item's tile; the tiles close up edge to edge and the row's ends meet the frame's ends; the two dividers drift left and right and do not settle; label ONE SLOT, ONE ROW; join | no numeral; the widths are not settled yet, shown by the drifting dividers, with no question mark |
| 8 | P2, `a-score-is-not-a-share` | "Who sets the shares? The Head Chef, our model, writes a score card for each item, as a real chain can let a model choose what to offer. Cookie 2, dip 1, salad 0." | the row of scene 7, its dividers still drifting; then the meet, spliced after "shares?": the back office, the Head Chef walks in, name card THE HEAD CHEF, the brilliant superstar; three blank score cards, one under each item's picture; a small kiosk at the edge of the frame | the Head Chef writes one card under each item; on "a real chain" one item's picture, not a score card, goes to the small kiosk and fills its slot; the three numbers are written on their words: 2 on the cookie's card, 1 on the dip's, 0 on the salad's | 2, 1, 0; fact `a-model-scores-the-candidates` |
| 9 | P2 | "The Shift Manager divides each score by the total, 3: two thirds, one third and nothing. The salad never shows." | meet, spliced after "0.": the Shift Manager walks in with a clipboard, name card THE SHIFT MANAGER, tries the obvious rule; the three score cards of scene 8; on the clipboard a total, three dividing lines, one under each card, and a row of tiles; the salad's picture, left outside the row; the tag NEVER SHOWS | she adds the cards and writes 3 on its word; a dividing line is drawn under each of the three cards and the total goes under each line; her row draws on the clipboard: a cookie tile with the words "two thirds", a dip tile with the words "one third", and no salad tile at all; the salad's picture stays outside the row, tag NEVER SHOWS | 3; "two thirds" and "one third" are written as words, as spoken; the two tiles fill her row; fact `softmax-worked` |
| 10 | P2 | "Tomorrow's cards read 0, minus 1 and minus 2: the same order. Her rule now gives the cookie nothing and the salad two thirds. Upside down. A score is not a share." | today's cards and her row, kept from scene 9; under them a second line of cards labelled "tomorrow", and her second row; a small mark on the cookie's card in each line; a plain arrow from today's row down to tomorrow's; the tag UPSIDE DOWN; the keyword NOT A SHARE; then the part label THE TRICK | tomorrow's three cards are written on their words; a small mark shows the cookie's card is still the highest in both lines, on "the same order"; her second row draws: no cookie tile, a dip tile, and a salad tile with the words "two thirds"; a plain arrow runs from today's row down to tomorrow's, and neither row moves or turns; tag UPSIDE DOWN beside tomorrow's row; it clears; keyword NOT A SHARE in clear space above the score cards, on no card's face; join, then THE TRICK | 0, minus 1, minus 2, written on the cards in words, "minus 1" and "minus 2", as the still writes them; "upside down" is the order of the shares, not a turned row, so the two thirds stays on the salad; the dip's tile is a third by width and carries no words, since its share is not spoken here; fact `softmax-worked` |

### The trick, P3 to P10

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 11 | P3, `a-score-is-a-count-of-strides` | "First, turn each score into a size. Remember the pass of pizzas, where a multiplication is a stride. The Head Chef lays its natural tape along it, pinned at the mark 1." | the move marker, its first peg lit; a score card with a plain arrow to an empty outline for a size; a stretch of the pass of pizzas, equal bays, each pizza half the size of the one to its right, every pizza cut alike; one stride arc over one bay; the Head Chef with a roll of paper tape; a pin; the tag "mark 1" | the card's arrow points at the empty outline; the pass draws; one stride hops one bay along it on "a multiplication is a stride", the pass's own stride, before any tape is laid; it clears; the Head Chef unrolls the tape along the pass and pins it; the tag "mark 1" on its words, on the pass at the pin where the still writes it, clear of the tape | 1, shown as "mark 1", the still's words, never a bare 1 on the tape; the one hop is a bay and every later stride is a tape mark; the tape's marks fall between the bay dividers; the tape's own numbers are not spoken and its marks stay bare |
| 12 | P3 | "Which tape? The natural one: each mark to the right multiplies by a number called e, each mark to the left divides by it. A score is a count of strides." | the pass with the tape pinned; the tag NATURAL TAPE; one stride arc to the right of the pin and one to the left, each with its own tag; a scribbled score card beside the tape, no figure on it, and two stride arcs; the keyword A COUNT OF STRIDES | tag NATURAL TAPE; a stride arc hops one mark right, its tag "times e" on its words; a stride arc hops one mark left, its tag "divide by e"; both tags sit clear of the arcs; they clear; a scribbled score card, no figure on it, comes beside the tape and two stride arcs hop from it along the tape, one after the other, as a count; keyword A COUNT OF STRIDES | the letter e is shown as spoken; no numeral, on the card or anywhere; fact `softmax-defined` |
| 13 | P3 | "The needle starts at 1. Salad, 0: it stays. Dip, 1: one stride right. Cookie, 2: two strides. Where the needle stops is the item's size." | the pass and the tape; three needles above the tape, each with its item's picture and its score card beside it; the pin's tag "mark 1", kept from scene 11; three bare flags | the three needles stand at the pin, and the 1 of the tag "mark 1" lights on its word; the salad's card reads 0 and its needle does not move; the dip's card reads 1 and its needle takes one stride right; the cookie's card reads 2 and its needle takes two; a flag plants where each needle stops, its foot on the tick, with the item's picture and no number yet; join | 1, 0, 1, 2; the needles stop at the pin, one mark right and two marks right; the sizes are not spoken here, so the flags are bare |
| 14 | P4, `every-score-gets-a-size` | "Now the numbers. e is about 2.718. The salad's size is 1. The dip's is about 2.718. The cookie's is e times e, about 7.389." | the pass, the tape and the three flags of scene 13; one stride arc with its tag; the cookie's two stride arcs; a number tag pinned to each flag in turn | the stride tag "times e" comes back and gains "about 2.718" on its words; the salad's flag reads 1 on its word; the dip's flag reads "about 2.718"; on "e times e" the cookie's two stride arcs light one after the other; the cookie's flag reads "about 7.389" | 2.718, 1, 2.718, 7.389; fact `softmax-worked` |
| 15 | P4 | "And tomorrow's minus 2? Two strides left: divide by e twice. Small, but still above zero." | the pass and the tape, the three flags faint; tomorrow's score card for the salad, with the salad's picture; a fourth needle, faint, with the salad's picture, left of the pin, over a small pizza; two stride arcs; a small flag with the salad's picture; the keyword STILL ABOVE ZERO | tomorrow's card reads minus 2 on its word; the faint needle takes two strides left of the pin, each arc tagged "divide by e"; it stops over a small pizza, and the small flag plants there, its foot on the tick; keyword STILL ABOVE ZERO, in words | minus 2; "zero" is spoken as a word, so no numeral 0 is drawn; "twice" is two arcs |
| 16 | P4 | "In the maths, dividing by e shrinks a size and never reaches zero. Every score gets a size above zero." | the pass and the tape running on to the left with no end in frame; a plain needle that stands for no item; under it a size bar; then all the needles of scenes 13 and 15 with their flags; the keyword EVERY SIZE ABOVE ZERO | the plain needle sets off from the salad's small flag and takes stride after stride left; the size bar under it gets shorter at each stride and never goes; the frame pushes in on the bar and it is still there; the frame pulls back to all four flags, each with its foot on its tick, and the pass still holds a pizza left of the furthest flag; keyword EVERY SIZE ABOVE ZERO; join | no numeral; the crumb tray is kept out of frame until scene 27, since this beat is "in the maths"; fact `softmax-defined` |
| 17 | P5, `strips-shrunk-to-one-row` | "Sizes are not shares yet. Cut each item a paper strip as long as its size and lay the three end to end. The line is about 11.107 long." | the move marker, its second peg lit; the prep table; the three flags, brought down from the tape; three paper strips, a long cookie strip, a dip strip and a short salad strip, each with its item's picture; a bracket under the whole line with its tag | the three flags come down to the prep table and each is cut a strip in its own colour; the strips lie end to end, cookie, dip, salad; a bracket under the whole line, its tag "about 11.107 long" hung below the bracket on its word | 11.107; the strips stand in the proportions of the sizes, not of the walks; the three sizes are not spoken here and are not written on the strips |
| 18 | P5 | "The card's row is 1 wide. So shrink the whole line to fit. Each strip is now a tile: its size out of the total. Cookie 0.665, dip 0.245, salad 0.090." | the line of strips at the top of the prep table; under it the card's empty row frame of scene 7, with a bracket and its tag; the three tiles; a number tag over each tile in turn | the row frame's bracket, "1 wide", 1 on its word; the whole line of strips shrinks as one piece, by one factor, until its ends meet the frame's ends; the strips are now tiles, edge to edge; each tile's share on its word: 0.665, 0.245, 0.090 | 1, 0.665, 0.245, 0.090; the tiles keep the strips' proportions; facts `softmax-worked`, `softmax-defined` |
| 19 | P5 | "The row is full. The bigger score has the bigger tile, the salad still shows, and one tile can widen only if another narrows. That is softmax." | the full row with its three numbers, kept; over each tile its score card, showing its score as stride arcs; the keyword SOFTMAX | the row's two ends light where they meet the frame; the cards settle over their tiles, two arcs, one arc, none, and the tiles under them are seen widest, middle, narrowest; the salad's thin tile pulses; one divider nudges, so one tile widens as its neighbour narrows, and returns to its place; keyword SOFTMAX; hold | the cards show arcs, not numerals, since the scores are not spoken in P5; the nudged divider ends where it began |
| 20 | P6, `the-row-bent-into-a-wheel` | "One customer sees one item. Bend the row into a ring and you have the Order Wheel: one spin per customer, and the widest wedge wins most often." | one kiosk and its customer, the card's slot empty; the row of scene 19, with no numbers; then the row half bent, its two ends about to meet; then the Order Wheel, three wedges, a pointer at the top, the tag THE ORDER WHEEL; then two more kiosks beside the first, three in all | the row bends into a ring, its two ends meet, and each tile is now a wedge of the same share; a pointer drops in at the top; tag THE ORDER WHEEL; one spin for the first kiosk's customer, and its empty slot fills with the item the pointer rests on; two more kiosks come in, three in all, with one spin for each; the cookie's wedge pulses on "widest" | no numeral; the three screens show two cookies and one salad, as the still does; the wedges match the tiles |
| 21 | P6 | "Why not always show the cookie? Because an item never shown is an item nobody learns about. That idea comes from research on recommendation systems, not from a pizza chain. Our shop borrows it." | the wheel; the three kiosks of scene 20 and a customer; beside the wheel, faint, a wheel that is all cookie, and the salad standing off the card with nobody looking at it; the tags NEVER SHOWN, NEVER LEARNED, then RESEARCH, NOT A CHAIN, then OUR SHOP BORROWS IT | the faint all cookie wheel spins and every kiosk shows a cookie; the salad stands unseen, tag NEVER SHOWN, NEVER LEARNED; the faint wheel goes; the real wheel spins and lands on the salad, and a customer looks at it; tag RESEARCH, NOT A CHAIN; then tag OUR SHOP BORROWS IT; one tag at a time; join | facts `showing-a-lower-score-to-learn`, `new-items-need-showing`; no numeral |
| 22 | P7, `five-more-strides-same-row` | "Friday. The crowd wants more of everything, so every card reads 5 higher: 7, 6 and 5. Every needle takes five more strides." | the label FRIDAY; the counter with a crowd of customers at the kiosks; the three score cards, showing stride arcs and no numeral, each with a small clip; the pass and the tape, the frame wide, with the three needles | label FRIDAY; the cards show two arcs, one arc and none; a clip lands on every card, 5 on its word; the cards turn over to 7, 6 and 5 on their words; every needle takes five more strides right, five arcs each, and the three stay one mark apart, as before | 5, 7, 6, 5; "five more strides" is five arcs, counted, not written; the bays under the tape are not counted; before the clip the cards carry arcs, since P7 does not speak 2, 1 and 0 |
| 23 | P7 | "Every size is multiplied by the same factor, so the line of strips is longer by that factor too. Shrink it to fit and it is the same row: 0.665, 0.245, 0.090." | the prep table: the line of three strips of scene 17, growing; the row frame under it, with a faint outline of the row of scene 18 inside it | the three strips stretch together, in step, and run off the edge of the frame, their proportions unchanged; the frame pulls back; the whole line shrinks as one piece into the row frame; its dividers land exactly on the faint outline; each tile's share on its word | 0.665, 0.245, 0.090; the factor is never stated and never written |
| 24 | P7 | "Tomorrow's 0, minus 1 and minus 2 give it as well. Adding the same number to every score changes no share. Only the gaps between scores count." | tomorrow's three cards; their needles at the pin and left of it; their line of three strips, shorter than today's line and still longer than the row; the same row; then the one tape, the frame wide, and above it three thin tier lines, each ticked in line with the tape's marks, with one faint line rising from the pin through all three; one set of needles on each tier, tomorrow's on the lowest, today's on the middle one and Friday's on the top one, each needle with its item's picture; on each tier, brackets between that set's own neighbours; the keyword ONLY THE GAPS COUNT | tomorrow's cards on their words; the needles stop at the pin, one mark left and two marks left; their line of three strips, in the same proportions, shorter than today's line and still longer than the row, shrinks as one piece to the same row, its dividers on the same outline; then the three tier lines draw above the one tape and each set of needles stands on its own tier, above its own marks of the tape; today's salad and tomorrow's cookie both stand above the pin, one on the middle tier and one on the lowest, and never on the same line; each bracket is drawn on its set's tier, between two needles of that set, and all the brackets are one length; no bracket joins two sets; keyword ONLY THE GAPS COUNT; join | 0, minus 1, minus 2; the tiers keep the two needles above the pin apart, and Friday's set stands five marks right of today's; the shorter line shrinks to fit, by one factor, as today's does, and never grows; that it is longer than the row is for the Opus check; fact `adding-one-number-changes-nothing` |
| 25 | P8, `off-the-large-end` | "Suppose the cards read 1000, 999 and 998. A thousand strides right walks off the large end of the pass: overflow, as in episode 3." | three score cards, each with its item's picture; the pass drawn in pieces, the natural tape along it: the bays around the pin, a zigzag break, the large end where the bays stop, and past it a hatched region with the tag OVERFLOW; three needles, each with its item's picture; a small tag EPISODE 3 | the cards read 1000, 999 and 998 on their words; the three needles run right, cross the break, pass the last bay and go off the end into the hatched region; tag OVERFLOW; small tag EPISODE 3 on its words | 1000, 999, 998, 3; hatching here is what is lost, as the legend's pass row says of the large end; fact `softmax-without-overflow` |
| 26 | P8 | "So take the top score off all three first. They read 0, minus 1 and minus 2, no needle moves right at all, and the row is unchanged. Computers work softmax out this way." | the three cards of scene 25; the bays around the pin, with the natural tape; the three needles; their three strips; the row frame with its faint outline; the tag HOW COMPUTERS DO IT | the top card's number is lifted off all three cards at once; they read 0, minus 1 and minus 2 on their words; the needles stand at the pin, one mark left and two marks left, and none is right of the pin; their strips make the row, its dividers on the faint outline, with no number on any tile; tag HOW COMPUTERS DO IT | 0, minus 1, minus 2; the row's shares are not spoken here and not written; fact `softmax-without-overflow` |
| 27 | P8 | "At the other end, a 32 bit format's pass stops at the crumb tray: a landing far enough left snaps to 0, though in the maths no size is zero." | the pass, panned left across a second zigzag break to its last bay and the crumb tray, ruled with equal scratches, as episode 4 drew it; the tag 32 BIT; a needle; beside it, faint, a second needle with a size bar | the frame pans left to the tray; tag 32 BIT on its words; a needle lands under half a scratch and snaps to the tray's end, 0 on its word; beside it the faint needle of the maths does not snap, and its size bar is short and still there; hold | 32, 0; the tray as the legend's pass row has it; "zero" at the end is a word, so only one numeral 0 shows; fact `softmax-underflow` |
| 28 | P9, `the-dial-divides` | "The menu developer wants her new salad seen. "Give the new one a go." She turns the dial on the wheel to 2." | meet, spliced before the first word: the menu developer walks in with a head office lanyard and a salad bowl, name card THE MENU DEVELOPER, wants her salad seen; the Order Wheel of scene 20 with its thin salad wedge; a speech label; the temperature dial on the wheel, in ink | she looks at the thin salad wedge; the speech label GIVE THE NEW ONE A GO on its words; the dial on the wheel is shown; she turns its pointer, 2 on its word, on a tag beside the pointer | 2; the dial's other marks stay bare |
| 29 | P9 | "The dial divides: every stride count is divided by 2. The cards act as 1, 0.5 and 0." | the wheel, small, with the dial on it at its setting; the three score cards, each showing its stride arcs; a pencilled note on each card; the keyword THE DIAL DIVIDES | keyword THE DIAL DIVIDES; a pencilled note "divided by 2" lands on each card, 2 on its word; the arcs on each card halve: two arcs become one, one becomes a half arc, none stays none; the cards read 1, 0.5 and 0 on their words | 2, 1, 0.5, 0; the cards' own scores are not spoken in P9, so they show as arcs; fact `temperature-divides-the-scores` |
| 30 | P9 | "The needles land closer together, so the tiles are closer in width: 0.506, 0.307 and 0.186. A flatter row. The salad shows more often." | the tape with the three needles at their old landings, faint, and at their new ones; the three strips; under the tape the old row, faint, with no numbers, and the new row; the keyword A FLATTER ROW; the wheel | the needles move to their new landings: the cookie's one mark right of the pin, the dip's half a mark right, the salad's at the pin; their strips shrink into the new row under the old one; each share on its word; keyword A FLATTER ROW; the wheel's wedges follow the row; the salad's tile, wider than the same tile in the faint row, pulses with its wedge on "more often"; no spin; join | 0.506, 0.307, 0.186; the salad's tile is wider than in the faint row and is still the narrowest of the three; no spin, since one landing on the salad would read as the salad being the item shown; facts `temperature-worked`, `new-items-need-showing` |
| 31 | P10, `below-one-sharper` | "The head office analyst turns it to 0.5. Dividing by a half doubles every count: 4, 2 and 0." | meet, spliced before the first word: the analyst at a desk, a wall screen behind, name card THE HEAD OFFICE ANALYST, turns the dial; the Order Wheel of scene 28 beside the desk, the dial on it; the three score cards with their stride arcs and a pencilled note on each | the analyst turns the pointer of the dial on the wheel, 0.5 on its word; a pencilled note "divided by 0.5" on each card; the arcs on each card double: two become four, one becomes two, none stays none; the cards read 4, 2 and 0 on their words | 0.5, 4, 2, 0; no phone; fact `temperature-divides-the-scores` |
| 32 | P10 | "The needles land further apart: 0.867, 0.117 and 0.016. A sharper row." | the tape with the three needles at their first landings, faint, and at their new ones; the three strips; under the tape the row; the keyword A SHARPER ROW | the needles move to their new landings: the cookie's four marks right of the pin, the dip's two marks right, the salad's at the pin; their strips shrink into the row; each share on its word; the salad's tile is a thin sliver and is still there; keyword A SHARPER ROW | 0.867, 0.117, 0.016; fact `temperature-worked` |
| 33 | P10 | "Adding kept the gaps; dividing changes them. The order never changes: the cookie leads at every setting. At 100 the three get about a third each. The dial is called temperature." | two small tapes side by side, Friday's needles and the dial's needles, brackets between neighbours on each; then the Order Wheel with the dial on it, and one row that changes as the dial turns, leaving a faint copy at each stop; the name tag TEMPERATURE on the dial | on the first tape the brackets keep their length as the needles shift; on the second they stretch and shrink as the dial turns; the tapes clear; the dial on the wheel sweeps and the one row reshapes, the cookie's tile first at every stop; the pointer goes to 100 on its word and the three tiles come out almost equal; name tag TEMPERATURE pins to the dial; hold | 100; "about a third each" is words, and the three tiles are nearly, not exactly, equal; the faint copies carry no numbers; on the second tape the brackets stretch as the dial goes below 1 and shrink as it goes above, with no numeral on the dial there; fact `adding-one-number-changes-nothing` |

### The names, P11 and P12

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 34 | P11, `next-token-on-the-wheel` | "The names. The scores are logits. Strides, then shrink to fit, is softmax, named by John Bridle in 1989." | the part label THE NAMES; the kitchen strip of the still: three score cards, a plain arrow, the row of three tiles, the Order Wheel with its dial; the name tags LOGITS and SOFTMAX; a line of plain type | label THE NAMES from the first word; name tag LOGITS pins to the score cards; it clears; name tag SOFTMAX pins beside the arrow, on its own tag and not on the arrow's line; under it, in plain type, JOHN BRIDLE, 1989, the year on its word | 1989; fact `softmax-named`; the cards and tiles carry no numeral |
| 35 | P11 | "A language model does this for words. It scores every possible next token, softmax turns the scores into chances for one next choice, and one spin picks the token. Then it scores again." | the language model strip of the still, under the kitchen strip: a sentence, "two large", and an empty slot; the Head Chef; a line of scribbled score cards, one for each possible next token; a plain arrow; one row of word tiles edge to edge; a wheel; a looping arrow; the keyword A LANGUAGE MODEL | keyword A LANGUAGE MODEL; the Head Chef scribbles a card for every candidate token, no figure on any; the arrow carries them into one row of word tiles, edge to edge, "pepperoni" the widest; the row bends into a wheel; one spin, the pointer rests on "pepperoni", and that word tile leaves the wheel and rides the looping arrow back into the sentence's slot; the sentence is one token longer, with a new empty slot, and the cards are scribbled again | fact `one-next-choice-given-everything-before`; the row fills exactly; the other word tiles and their widths are the still's; no numeral; the slot is an empty outline with no question mark |
| 36 | P11 | "Temperature is this dial: low keeps to the likeliest token, high lets the others in." | the word wheel and its row; the dial on the wheel, its two ends marked with the words "low" and "high"; the sentence's empty slot beside the wheel | the dial's pointer goes to "low": the row sharpens and "pepperoni" takes most of it, as does its wedge; one spin, and the pointer rests on "pepperoni", as in the still; the pointer goes to "high": the row flattens and the other tiles widen, blank as the still draws them; one spin rests on one of them; no run of spins and no count of results; join | fact `one-dial-explores-and-samples`; no numeral; low favours the top token and is never shown choosing it every time; no word but "pepperoni" is lettered |
| 37 | P12, `the-log-slides-the-landings` | "And the log undoes the e. Shrinking to fit divided every size by the total, about 11.107." | the pass and the natural tape, with the three flags at the landings of scene 13; under the tape the line of strips with its bracket and tag, and the row; the keyword THE LOG UNDOES E | keyword THE LOG UNDOES E; the line of strips shrinks into the row once more, and the bracket's tag reads "about 11.107" on its word; a small divide sign and the tag hang by each strip as it shrinks | 11.107; fact `the-log-of-a-share` |
| 38 | P12 | "On the tape, dividing is a slide left: by the natural log of 11.107, about 2.408 marks." | the tape and the cookie's flag; a faint copy of the flag left at its landing; one arrow, with the cookie's picture on it, in a tier above the flags, a short plumb line at each end, each stopping at the top of a flag's pole; a note on a tag above the arrow | the cookie's flag slides left along the tape, its foot on the tape all the way, leaving a faint copy where it stood, and stops with its foot on its tick; an arrow with the cookie's picture grows in the top tier above the flags, a plumb line dropping from its tail to the top of the faint flag's pole and from its tip to the top of the solid flag's pole, each in line with its tick and neither running down over a flag; a tag hung clear above the arrow reads "natural log of 11.107" and then "about 2.408 marks", each on its words | 11.107, 2.408; the slide is a little under two and a half marks, and ends left of the pin; the plumb lines stop at the pole tops, as the still draws them |
| 39 | P12 | "So the natural logs of the three shares are the three landings, all slid left by that much, still exactly 1 apart, like the scores." | the tape; three faint flags at the landings and three solid flags to their left; three equal arrows in three tiers above the flags, each with its item's picture; plumb lines that stop at the flags' pole tops and cross no arrow; brackets between neighbouring flags; one tag | the dip's flag slides left the same way, its foot on the tape; the cookie's tip plumb line is taken up, and the dip's arrow grows in the middle tier, under the cookie's, with a plumb line from its tail and from its tip; then the salad's flag slides, the dip's tip plumb line is taken up, and the salad's arrow grows in the lowest tier with both its plumb lines; so three equal arrows lie one above the other, none on the tape and none over a flag, and each arrow's tail and tip stand exactly above its faint and its solid flag's pole; at the hold there are four plumb lines, one from each arrow's tail and one from the salad's tip, as in the still, each stopping at a pole top and none crossing an arrow; all three solid flags stand on the tape left of the pin; a bracket between neighbouring solid flags, and the same bracket between neighbouring faint ones; the tag "1 apart", 1 on its word, pinned beside one bracket; hold | 1; the three arrows are equal; the solid flags' own readings are not spoken and not written; the cookie's and the dip's tips would send a plumb line across a lower arrow, so those two lines are taken up, and each of those arrowheads is paired to its flag by standing above its pole and by its item's picture |

### The formula, P13

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 40 | P13, `strides-and-strips-to-formula` | "Softmax in one line: the share of an item is e to its score, divided by the total of e to every score. With a dial, divide each score by the temperature first." | above, small, the needles on the tape and the strips shrinking into the row; under them the formula, built as spoken in the still's words, with the words "a stride count" on a tag beside the powers and "shrink to fit" under the dividing line; the Order Wheel, small, with the dial on it, the dial tagged T | the formula builds as spoken: the share of item i, equals e to the power of its score, a dividing line, the sum of e to the power of every score; the tag "a stride count" sits clear to the side, joined by a short pin to each power, and "shrink to fit" is written under the line; on "divide each score by the temperature" the wheel with its dial comes beside the formula, the dial is tagged T, and inside each power the score becomes a small fraction, the score over T; the stride count tag does not move and nothing lies over it | the finished line is the formula of `/notes/formulaBesideCode/formula`, e to the power of (score divided by T), in the still's words; T is the notes' letter for the temperature and has one place, inside the power, and one label, on the dial; its condition "when T > 0" is not spoken here and is added in scene 42; no numeral; facts `softmax-defined`, `temperature-divides-the-scores` |
| 41 | P13 | "In code: three scores in, three shares out, 0.665, 0.245 and 0.090, adding to 1." | the label IN CODE; three score cards with their items' pictures, showing stride arcs; the printed result line of the lecture's own code; under the result the row of three tiles with its "1 wide" bracket | label IN CODE; the three score cards, showing arcs and no numeral, go in on "three scores in"; the printed line `0.665 0.245 0.090` comes out, each share on its word; the three tiles drop under the three numbers; the bracket of scene 18 closes over the row, 1 on its word; hold | 0.665, 0.245, 0.090, 1; the printed line is copied from the result comment in `/notes/formulaBesideCode/code`, nothing typed new; the call line is not shown, since its 2, 1 and 0 are not spoken here; fact `softmax-worked` |

### The catch, P14 to P16

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 42 | P14, `the-dial-has-no-zero` | "The catch. Turn the dial to 0 and you divide by zero: no row at all. Near 0 is fine. At 0.1 the cookie holds about 0.99995 of the row." | the part label THE CATCH; the Order Wheel with the dial on it, the dial's scale running along its arc and stopping short of a gap where 0 would be; the formula of scene 40, small; the row of scene 18 in its frame, with no numbers | label THE CATCH from the first word; the pointer is turned along the arc toward the gap, 0 on its word, on a tag beside the gap; the T inside each power of the formula flashes and "when T > 0" is written beside the formula; the row's tiles go and the frame stays empty; the pointer is turned back to just short of the gap, 0.1 on its word; the row comes back, almost all cookie; "about 0.99995" on its word | 0, 0, 0.1, 0.99995; "zero" in "divide by zero" is a word; no hatch at the gap; the scale is an arc on the wheel, not a bar, so it never reads as a thermometer; fact `temperature-zero-is-undefined` |
| 43 | P14 | "Two cards tied at the top, 2, 2 and 0, never hand the row to one: near 0 they hold about 0.5 each." | three score cards with no item picture; the wheel, small, with the dial on it, its pointer just short of the gap; a row of two equal tiles and one sliver; a bracket over the two equal tiles | the three cards read 2, 2 and 0 on their words; the dial's pointer moves along the arc toward the gap, 0 on its word; the row sharpens and the two top tiles stay equal the whole way; the third is a sliver and is still there; a bracket over the two, its tag "about 0.5 each" on its word | 2, 2, 0, 0, 0.5; the text names no items here, so the cards carry none; the sliver has no number |
| 44 | P14 | "And the Shift Manager multiplies by the dial where she should divide. Her rows for 2 and 0.5 come out swapped." | the Shift Manager with her clipboard; on it the stride arcs, a small sketch of the Order Wheel with its dial on it, no numeral on it, and a times sign between the arcs and the sketched wheel; her two rows, one labelled 2 and one labelled 0.5; a pair of crossing arrows; the tags SWAPPED, then DIVIDE, NEVER MULTIPLY | she writes a times sign where the divide sign goes, and it pulses; her two rows draw, 2 and 0.5 on their words: the one for 2 is the sharp row and the one for 0.5 is the flat row, where the dial's 2 should flatten and its 0.5 sharpen; a pair of crossing arrows is drawn between the two rows, clear of both rows and both labels, and no tile moves; tag SWAPPED, held and readable until the times sign is struck; then SWAPPED clears and a divide sign is written in the times sign's place; tag DIVIDE, NEVER MULTIPLY; her two rows stay as she drew them, still wrong; hold | 2, 0.5; the picture ends on the mistake and the right rule, and the arrows mark the swap without repairing it; her row for 2 is the row of scene 32 and her row for 0.5 the row of scene 30, with no tile numbers; the clipboard's dial is sketched on its wheel, never alone; fact `temperature-worked` |
| 45 | P15, `two-buttons-on-the-tape` | "Now the card's own two buttons. Will this customer tap Add or No thanks? Add scores 2. No thanks is fixed at 0." | the kiosk and its customer; the offer card close up, its two buttons, Add and No thanks; a score card under each button; a pin through the second card | the two buttons light in turn as they are named; the customer's hand hovers between them; a score card drops under each button: Add reads 2 on its word; No thanks reads 0 on its word and a pin fixes it | 2, 0; "two buttons" are the two drawn; fact `two-options-give-the-sigmoid` |
| 46 | P15 | "Two strides and none: sizes about 7.389 and 1, tiles 0.881 and 0.119." | the tape with two needles, each carrying its button's picture; two flags; two strips end to end; a row of two tiles | the needle for Add takes two strides right and the needle for No thanks stays at the pin; the flags read "about 7.389" and 1 on their words; the two strips are cut and shrink as one line into a row of two tiles, edge to edge; the tiles read 0.881 and 0.119 on their words | 7.389, 1, 0.881, 0.119; the moves are the ones of scenes 13, 17 and 18, replayed at speed; fact `softmax-worked` |
| 47 | P15 | "Cards reading 5 and 3 give the same row, since only the gap counts. Equal cards give 0.5 each." | the row of two tiles, with a faint outline of itself; a second pair of cards; the natural tape, their needles and a bracket over their gap; a third pair of cards, showing equal stride arcs, and their needles on the tape; a row split in half | a second pair of cards reads 5 and 3 on their words; their needles stand two marks apart under a bracket, the same gap as between the first pair's needles in scene 46; their row lands on the faint outline; it clears; a third pair of cards with equal arcs; their needles stop together; their row splits exactly in half, "0.5 each" on its word | 5, 3, 0.5; the equal cards carry arcs, no numeral, since no score is spoken for them |
| 48 | P15 | "That 0.881 has a name, the sigmoid of 2: softmax with two options, the curve logistic regression uses for yes or no." | the offer card with its two buttons; under it the row of two tiles; the name tag THE SIGMOID OF 2 on the Add tile; then the tags SOFTMAX, TWO OPTIONS and LOGISTIC REGRESSION, one at a time | the Add tile reads 0.881 on its word; name tag THE SIGMOID OF 2 pins to it, 2 on its word; it clears; tag SOFTMAX, TWO OPTIONS over the two tiles; it clears; the two buttons light as "yes" and "no" in turn, tag LOGISTIC REGRESSION; join | 0.881, 2; facts `two-options-give-the-sigmoid`, `sigmoid-is-logistic-regression`; no curve is drawn, see the judgment calls |
| 49 | P16, `where-the-wheel-stops` | "Out of the kitchen. Le Last Slice, its three items, their scores, the Friday 5, the paper strips, the spin, the menu developer and the dial at head office are made up." | label OUT OF THE KITCHEN; the shop sign, the three items, three score cards showing stride arcs, the Friday clip, three paper strips, the wheel with the dial on it and the menu developer; a dashed chalk outline round them; the tag MADE UP | label OUT OF THE KITCHEN from the first word; a dashed chalk outline is drawn round each thing as it is named, and the outlines join into one; 5 on the Friday clip on its word; tag MADE UP | 5; the score cards carry arcs, no numeral; the outline is where the picture stops being true, never what is lost |
| 50 | P16 | "Real: chains do put one last offer before you pay, and a model can pick it; a delivery platform scores every item on a menu." | the outline and what it holds, at the left; outside it, to its right, the tag REAL and three picture tags: an offer card above a pay button; an item being chosen for the offer card's slot from a line of items, each with a scribbled score card; a menu with a scribbled score card beside every item | tag REAL; the three picture tags land one at a time, each on its clause; no company name and no logo | facts `last-offer-before-paying`, `a-model-scores-the-candidates`; no numeral |
| 51 | P16 | "Showing a lower score on purpose, to learn, and softmax with a temperature for it, come from research on learning systems." | the outline at the left; outside it the three tags of scene 50 and a fourth picture tag: a wheel with its dial, its pointer resting on a narrow wedge; the words RESEARCH ON LEARNING SYSTEMS | the fourth tag lands; its wheel spins once and rests on the narrow wedge; RESEARCH ON LEARNING SYSTEMS on its words; hold | facts `showing-a-lower-score-to-learn`, `one-dial-explores-and-samples`; no numeral |

### Recap and coming up

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 52 | new, `strips-shrunk-to-one-row` | R1 | label REMEMBER; three needles on the natural tape, their three flags, three paper strips end to end and the row, each piece with its item's picture; no numeral | the needles stride on "strides" and plant their flags; the strips are cut from the flags and shrink as one line into the row on "shrink to fit"; held about 1.5 s | "two moves"; none shown |
| 53 | new, `five-more-strides-same-row` | R2 | label REMEMBER; the natural tape; the three needles, each with its item's picture, with brackets between neighbours; under them the row; no numeral | the three needles shift together, right and then left; the brackets keep their length and the row does not change; held about 1.5 s | none shown |
| 54 | new, `below-one-sharper` | R3 | label REMEMBER; the Order Wheel with the dial on it, one mark on the dial's scale; the one row, the cookie's tile first | the mark reads 1 on its first word; the pointer goes above it and the row flattens; the pointer goes below it and the row sharpens; the cookie's tile stays first throughout; held about 1.5 s | 1, shown once, on the dial's mark |
| 55 | P17, `next-how-far-left` | "The wheel stops on the salad. It held only 0.090 of the row." | label COMING UP IN EPISODE 7; the Order Wheel, a kiosk and its customer; under the wheel the row, with the salad's tile lit | a silent hold of 1.5 s on the label before the narration; the wheel spins and its pointer rests on the narrow salad wedge; the kiosk's card shows the salad and the customer looks at it; the salad's tile lights in the row, 0.090 on its word | 7, 0.090; "Next:" is not voiced |
| 56 | P17 | "Episode 7, Surprise: a share's distance left on the tape, about 2.408 for the salad and about 0.408 for the cookie." | the word SURPRISE; under the wheel the natural tape running left from its pin; two flags, a near one with the cookie's picture and a far one with the salad's; two arrows on two tracks below the tape, each with its item's picture; one plumb line down from the pin, which both arrows start on, and one from each flag's tick down to its arrow's tip; a tag by each arrow; then the end card | SURPRISE on its word; the tape draws left from the pin, the pin bare; the two flags stand with their feet on their ticks; one plumb line drops from the pin to the lower track; the salad's arrow grows on the lower track, from that line to under the salad's flag, a plumb line joining its tip to the flag's tick, its tag "about 2.408" hung clear below it, further left than the cookie's tip; then the cookie's shorter arrow on the upper track, between the tape and the salad's arrow, from the pin's plumb line to under the cookie's flag, a plumb line joining its tip to its tick; its tag "about 0.408" sits to the right of the pin's plumb line, level with the cookie's arrow, where no arrow runs, joined to the arrow's tail by a short pin; neither arrow lies on the tape or on the other, and no plumb line crosses an arrow; no question mark and no minus sign; hold, end card | 7, 2.408, 0.408; the question is not voiced; both are distances, so they are written with no sign; the cookie's tag stands off the salad's arrow, so 0.408 never reads as a mark along it |

## Judgment calls for the review

- The 35 word limit and the spec's "narration word for word" pull
  against each other, as in episode 5. I kept the approved words and cut
  the pictures, not the text: 47 beats, the longest 34 words (scenes 8,
  21 and 26). If the caller meant new, shorter narration, that is a
  rewrite of approved text and a different plan.
- "Two moves" against three numbered items. The notes say the trick has
  two moves, then number three items; items 1 and 2 are both the first
  move (strides right, then strides left for a score below 0). No story
  panel says "two moves", so nothing voiced from the panels clashes. The
  storyboard never numbers three steps. It shows the move marker, two
  pegs: the first lit for P3 and P4 (scenes 11 to 16), where scene 15
  plays the score below 0 as the same needle on the same tape, walking
  the other way; the second lit for P5 (scenes 17 to 19). N2 and R1 say
  "two moves", from the notes' takeaway. No approved text is changed;
  whether the notes' list should be renumbered is for the caller.
- P17: "Next:" and "How surprised should you be?" are not voiced (see
  "How the 35 word limit is met"). The still's arrow with a question
  mark is drawn as a plain arrow.
- Scene 42 and hatching. The still for P14 hatches the place on the
  dial where 0 would be. The legend keeps hatching for what is lost and
  says it never means where the picture stops being true. Dividing by
  zero loses nothing; there is simply no row. So the dial's scale stops
  at a bare gap and the row frame empties, with no hatch. Scene 25 keeps
  the still's hatch, since the legend's pass row names overflow.
- The number rule takes numbers off the stills. The natural tape's own
  marks (the still prints 0 at the pin and 1, 2, minus 1, minus 2) are
  bare, and only the pin's "mark 1" is written. The strips of scene 17
  carry no sizes. The flags of scenes 38 and 39 carry no readings. The
  dial's scale is bare but for the setting spoken. The video therefore
  shows less arithmetic than the stills do.
- Stride arcs for a score not spoken. Where a score card is in frame in
  a panel that never speaks its number (scenes 19, 22 before the Friday
  clip, 29, 31, 41, 47, 49), the card shows that many arcs. In scenes
  29 and 31 this is also the picture of the dial dividing: the arcs
  halve, or double. A half arc stands for 0.5 in scene 29.
- Scene 40 holds back "when T > 0". The approved formula carries that
  condition, but P13 does not speak it and it holds a numeral. It is
  written beside the formula in scene 42, on "divide by zero".
- Scene 41 shows only the printed result, `0.665 0.245 0.090`, copied
  from the lecture's code. The beat says only "three scores in", so the
  call line, which holds 2, 1 and 0, stays off screen, and the scores go
  in as three cards of stride arcs.
- Scene 40 writes the letter T, which P13 never speaks: the panel says
  "the temperature". T is the notes' letter, it sits inside each power
  as the score over T, and the dial carries the one tag T.
- Scene 36 shows one spin at "low" and one at "high", never a run. A
  run of the top token at "low" would read as always picking the top,
  which the text keeps for a temperature near 0.
- Scene 44 ends with her two rows still wrong, the crossing arrows over
  them, and the rule DIVIDE, NEVER MULTIPLY. Nothing in the picture
  repairs her rows.
- Scenes 38, 39 and 56 lift the arrows off the tape into tiers, so no
  arrow lies on another or on the tape and every flag keeps its foot on
  its tick. In scenes 38 and 39 a plumb line stops at a flag's pole top,
  as the still for P12 draws it. In scene 39 the cookie's and the dip's
  tip lines would cross a lower arrow, so each is taken up before that
  arrow grows; the hold shows the still's four lines. Those two
  arrowheads are paired to their flags by position and picture only.
- Scene 24 stands the three sets of needles on three tier lines above
  the one tape, each ticked in line with the tape's marks. The still
  for P7 shows no needles for tomorrow, so the tiers are the video's
  own; they keep today's salad and tomorrow's cookie, both above the
  pin, apart.
- Scene 30 has no spin. One landing on the salad, the narrowest tile,
  would read as the salad being the item shown; the wider tile and
  wedge carry "shows more often".
- Scene 43: the text ties two cards at 2 and names no item, so the
  three cards and their tiles carry no item picture. The landing rule
  lists this with its other pieces that stand for no item.
- Scene 48: P15 says "the curve", and the still draws no curve. I draw
  none: a curve needs axes and a shape that no approved picture has. If
  the caller wants one, the honest way is to slide Add's score up and
  down and let the divider between the two tiles trace it, which is a
  new figure for the Opus check.
- Scene 7 drops the still's question marks on the tiles; the dividers
  drift instead, so the opening does not look like a quiz either.
- Scene 16 keeps the crumb tray out of frame. P4 speaks "in the maths",
  where the pass has no left end; the tray, where a 32 bit format snaps
  to 0, waits for scene 27, which shows both needles side by side.
- Scene 20: the three kiosk screens show two cookies and one salad, as
  the still does. It is three spins, not a claim about how often.
- Scene 46 is crowded: 13 words carry strides, sizes, strips and tiles.
  It replays known moves at speed. If it reads as rushed in the first
  build, scenes 46 and 47 can merge into one beat of 32 words.
- The offer card, the score card, the paper strip, the needle's flag,
  the kiosk and the card's row of tiles have no row in the university
  legend, though the approved episode rests on them. The move marker is
  new and is the video's only. The Shift Manager's clipboard is not the
  legend's "the Critic's clipboard", and a row tile is not the legend's
  "a square tile glued to a miss". Adding rows is outside this brief's
  one file; I raise it and add nothing.
- Meets: the Head Chef is met in scene 8, the Shift Manager in scene 9,
  the menu developer in scene 28 and the analyst in scene 31, each at
  the sentence that first names them. The analyst's tag is new, "turns
  the dial", from P10. The line of customers in scene 7 and the crowd
  in scene 22 get no second card: the customer is met in scene 5 and
  they are the same character drawn many times.
- Part labels: THE TRICK plays over the join after scene 10. THE NAMES,
  THE CATCH and OUT OF THE KITCHEN play from the first word of scenes
  34, 42 and 49 and repeat words the narration says.
- The intro runs about 29.8 s of speech, inside the spec's 20 to 30 s
  since N2 lost 4 words in fix round 2: "three things:" and "between
  scores". The spec asks for "you will learn" with 3 items at most, and
  N2 keeps both. The recap runs about 23.8 s, over the spec's 15 to
  20 s, as episode 5's recap was.

## What a video cannot show or say as written

- P17's "Next:" and its question (above).
- The letter e. It is spoken 9 times in the panels as a bare letter
  (P3 once, P4 five times, P12 once, P13 twice) and once more in R1, so
  10 times in the video. A voice may swallow it
  or say it as a sound. Its spoken form is the letter's name, said with
  a short pause after it; the first narration pass must be listened to
  for every one.
- "0.090" ends in a zero. Aloud it is "zero point zero nine zero", so
  the ear hears three places, as the text writes them. The same goes
  for the other shares.
- "0.99995" is seven words aloud. It can be voiced; it will not be
  heard. Scene 42 holds it on screen.
- "1000, 999 and 998" is ten words aloud in a row of three numbers, and
  the next sentence says "A thousand". Scene 25 writes each on its card.
- "minus 1" and "minus 2" are words in the panels and are written on
  the cards in words, with no minus sign, as the stills write them. The
  captions keep the panels' words.
- "the mark 1" may be heard as "the mark one" with no sense of a place.
  Scene 11 puts the tag "mark 1" at the pin as it is said.
- "1989" in P11 is a year. Its spoken form is "nineteen eighty nine",
  never "one thousand nine hundred".
- "32 bit" in P8 is spoken "thirty two bit".
- "2, 2 and 0" in P14 may run together as "twenty two and zero". The
  spoken form puts a full comma pause after each 2, and scene 43 writes
  each on its own card.
- R1 stacks short phrases. Its spoken form pauses after "two moves",
  after "strides", after "e to each score" and after "shrink to fit".
  Its words are not changed.
- P1 quotes the card and P9 quotes the menu developer. A single
  narrator's voice carries no quotation marks, so scene 5 letters the
  card's words on the card and scene 28 puts hers in a speech label.
- P5, P7, P9, P10 and P13 each speak three decimals in a row. The
  narration script puts a comma pause between them; the pause is in the
  spoken form only.
- "two thirds", "one third" and "about a third each" are words, not
  numerals, so scenes 9, 10 and 33 write them as words or not at all.
- Many numerals printed on the stills are never spoken (see the number
  rule's judgment call). By the spec they stay off the screen.

## Cast and prop map

Checked on disk: only `brand/illustrations/kit/` in the lane. Pieces
made for episodes 3 to 5 by the video generators were not looked at, so
"NEW" below means not in that folder.

| Piece | Kit file or NEW | Note |
| --- | --- | --- |
| The customer, and a crowd of customers | NEW | people; scenes 5 to 7, 20 to 22, 45, 55 |
| The Head Chef | `head-chef.svg` | the robot chef in cheese; scenes 8, 11, 35 |
| The Shift Manager | NEW | a person in the store's cap, with a clipboard; scenes 9, 10, 44 |
| The menu developer | NEW | a person in a head office lanyard with a salad bowl; scenes 28, 49 |
| The head office analyst | NEW | a person at a desk, a wall screen behind; scene 31 |
| Kiosk | NEW | a standing screen at the counter: basket page, pay button, the offer card over it |
| Offer card | NEW | one slot, two buttons (Add, No thanks); its words are overlays |
| Items | NEW | a cookie, a dip, a salad, and a pizza for the basket; one colour each, from the stills |
| Score card | NEW | blank, scribbled, or showing stride arcs; a clip and a pin for it |
| Pass of pizzas | episode 3's or 4's printed pass if it fits, else NEW | the bays round the pin, the large end, the crumb tray, zigzag breaks |
| Natural tape, pin, needle, flag | NEW unless episode 4's tape fits | bare marks; a needle and a flag for each item |
| Paper strip | NEW | one drawing whose length is set per use |
| Tile and row frame | NEW unless episode 5's tile fits | one drawing whose width is set per use; item and word faces |
| Order Wheel and temperature dial | NEW unless episode 5's fits | wedges from the row's shares; the dial in ink |
| Prep table, counter, back office | `prep-table.svg`, NEW | rooms |
| Hatch | the kit's `lls-hatch` | scene 25 only |
| Dashed chalk outline | episode 5's if it exists, else NEW | scenes 49 to 51 |

Labels, name cards, numbers, brackets, arrows, tags, speech labels, the
move marker, the formula and the code line are video overlays, not kit
drawings.

## Pace

The rate is the planning rate episode 5's plan used, about 2.35 words a
second. Counts are mine, by splitting on spaces, one word per numeral,
and are for the Opus check.

| Part | Words | Seconds |
| --- | --- | --- |
| Intro N1 to N3 (21, 22, 27) | 70 | 29.8 |
| P1 and P2 (83, 86) | 169 | 71.9 |
| P3 to P10 (89, 61, 87, 62, 82, 89, 65, 62) | 597 | 254.0 |
| P11 and P12 (67, 59) | 126 | 53.6 |
| P13 | 48 | 20.4 |
| P14 to P16 (74, 77, 78) | 229 | 97.4 |
| Recap R1 to R3 (19, 14, 23) | 56 | 23.8 |
| Tease T1 (34 voiced of P17's 40) | 34 | 14.5 |
| Spoken total | 1,329 | 565.5 |

The 17 panels add to 1,209 words, the figure in `settled.md`; 1,203 of
them are voiced. The seconds of each row are rounded; the total is 1,329
divided by 2.35. Scenes are unchanged by both fix rounds: 56 in all, 47
of them beats of P1 to P16.

Beats per panel, in words: P1 32, 30, 21; P2 34, 20, 32; P3 32, 31, 26;
P4 25, 16, 20; P5 29, 31, 27; P6 28, 34; P7 23, 32, 27; P8 25, 34, 30;
P9 23, 18, 24; P10 19, 12, 31; P11 19, 33, 15; P12 17, 17, 25; P13 33,
15; P14 30, 23, 21; P15 23, 13, 19, 22; P16 32, 25, 21; P17 13, 21.

| Silence | Count | Seconds |
| --- | --- | --- |
| Title card | 1 | 5.0 |
| Joins, 0.8 each (after N1, N2, N3, P1, P2, P3, P4, P6, P7, P9, P11, P15) | 12 | 9.6 |
| Meets, 2.0 each (customer, Head Chef, Shift Manager, menu developer, analyst) | 5 | 10.0 |
| Holds (after P5, P8, P10, P12, P13, P14 at 1.5; after P16 at 2.0; tease in 1.5, out 2.0) | 9 | 14.5 |
| Recap holds, 1.5 each | 3 | 4.5 |
| Silence total | 30 | 43.6 |

The joins are marked in scenes 2, 3, 4, 7, 10, 13, 16, 21, 24, 30, 36
and 48; the holds in scenes 19, 27, 33, 39, 41, 44, 51, 55 and 56. If
the build's speech check needs a quiet tail after each beat, as episode
5's did, those breaths are outside these 30 rows.

Decimals, years and large numbers take more words aloud than the one
counted. My estimate is about 147 extra words, about 62.6 s: P4 12, P5
16, P7 12, P8 10, P9 14, P10 15, P11 2, P12 12, P13 12, P14 12, P15
18, P17 12.

Planned length: 565.5 + 43.6 + 62.6 = 671.7 s, about 11:12, before the
end card. Episode 5's target range was 600 to 690 s and this plan sits
inside it; the caller sets this episode's own target. Episode 5's plan
records that episode 3 was planned at 723.4 s by this method and
measured 657.07 s, so this one may also come in under; the first
narration pass measures the true figure. If it runs over, the levers
are the joins and the holds, never the panel text.

## NEW kit pieces needed

No words and no numerals inside any drawing.

1. The customer (and a crowd made of the same body plan), the Shift
   Manager, the menu developer with her lanyard and salad bowl, and the
   head office analyst seated at a desk, where episode 5's build does
   not already have them.
2. The kiosk, with its basket page and pay button.
3. The offer card, with one slot and two buttons.
4. The items: a cookie, a dip, a salad.
5. The score card, in three faces: blank, scribbled, and with room for
   stride arcs; its clip and its pin.
6. The natural tape with bare marks, its pin, the needle and the flag.
7. The paper strip, at any length.
8. The tile and the row frame, at any width, where episode 5's do not
   fit.
9. The Order Wheel, drawn from a list of shares, with its pointer, and
   the temperature dial with a bare scale and a gap at its low end.
10. The pass's large end, its crumb tray and the zigzag break, where
    episodes 3 and 4 do not already have them.
11. The wall screen behind the analyst's desk.
