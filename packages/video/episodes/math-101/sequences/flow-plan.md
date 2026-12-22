# Video flow plan: MATH 101 episode 5, The chance of a sequence

LLS-124. Drafted by Fable on 2026-12-15, before any render and before any
Python. Nothing here is built. Every new sentence, number and count is
marked for the Opus check; I own the story and the pictures, none of the
maths.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); `settled.md` of episode 5, points 6, 8
and 9 (no phones; the suggestion row at the kiosk or in the app; the
story approved as reviewed, 17 panels, 1,252 words);
LLS-159 (decision-47) rewrote P11: 102 words, so the story is 1,285 words.
`courses/university/legend.md`, rows "the order book" (the chance tally
of whoever scores; never a count of events), "the tally board" (counts
of what happened; never a model's score), decision-47 item 3, the pile
of baskets carries the count of halvings, "the Order
Wheel" (a distribution over options; never a pizza), "the temperature
dial on the wheel" (never an oven setting), "the joint table board"
(a chalkboard, so the bought together table is never drawn as it),
"hatching" (what is lost) and "a dashed chalk outline" (where the
picture stops being true). The episode's drawing rules bind every scene:
a row of shares is the suggestion row, each tile as wide as its share;
one next choice fills exactly one row, a basket's suggestion row need
not; the head office dashboard is a screen, never a chalkboard.

No spec change and no legend change is made in this stage; the brief
limits this lane to this one file. Two things are raised for the caller
under "Judgment calls": how the 35 word limit is met, and the objects of
this episode that have no legend row.

Panels are numbered P1 to P17 in `lecture.json` `/story` order: cold
open P1 and P2, the trick P3 to P8, the names P9 to P11, the formula
P12, the catch P13 to P16, next P17.

## How the 35 word limit is met

The approved panels run 51 to 102 words each, and their text is fixed.
So each panel is cut into beats at sentence ends (once at a semicolon,
in P16), every beat at most 35 words, and one beat is one scene: one
picture, one idea. A panel is still voiced as one take, word for word,
so no sentence is cut in the voice; the beats are picture cues inside
the take. P1 to P16 make 50 scenes. All new text is at most 35 words a
scene as well.

Two places where the video does not voice the approved text as written,
both for the caller to rule on:

- P3 carries the marker "[for the check]" inside its text, between
  "Take 20 baskets." and "10 of them contain". It is a working note, 3
  words, and is not voiced.
- P17 opens "Next: who sets a tile's size?". The brief says the closing
  scene asks nothing, so those 6 words are not voiced and no question
  mark is drawn. The tease starts at "A model scores every item". The
  build's `UNTOLD` drops words only from a panel's end, so this needs a
  way to drop leading words.

## New spoken text (all unapproved)

Intro, 3 sentences:

- **N1.** "Tonight's question: how likely is a whole order, when each
  item depends on the ones before it?" (17 words; from P2 and the
  `summary`)
- **N2.** "You will learn three things: what given means, why the
  chances along a sequence are multiplied, and when the plain product of
  last episode is still right." (27 words; from the `summary`, P4, P6
  and P13; number to check: three)
- **N3.** "It matters because a language model does this job: a chance
  for each next token, given all the tokens before." (20 words; from
  P10, which says token; facts `next-item-is-next-word`,
  `language-model-scores-a-sequence`)

No recap of episode 4 is added: P2 opens with it ("Last episode every
word got one chance").

Recap, 3 lines, under the silent label REMEMBER; no numeral in any:

- **R1.** "Given means throw away the rest, then take a share of what is
  left." (14 words; the handout's kitchen picture; fact
  `conditional-probability`)
- **R2.** "The chance of a sequence is the first chance, times each next
  chance given everything before it, as long as what came before can
  happen at all." (27 words; the `summary`, its condition kept; fact
  `chain-rule-of-probability`)
- **R3.** "Never add the tiles, and a longer meal is never likelier than
  its beginning." (14 words; the handout's kitchen picture; facts
  `chance-of-a-sequence-worked`, `longer-is-never-likelier`)

Closing, under the label COMING UP IN EPISODE 6:

- **T1.** P17 from "A model scores every item" to its last sentence, 45
  words, word for word.

Name card tags, new words, for `staging.json` and the check: THE
CUSTOMERS, building their baskets; THE SHIFT MANAGER, plans tonight's
prep; THE LINE COOK, waits on the answer; THE HEAD OFFICE ANALYST,
counts the chain's baskets; THE HEAD CHEF, the brilliant superstar (the
tag episode 3 used).

## Sequence

Stills are in the episode's `figures/` folder and set the layout; the
pieces are drawn from the kit, and the stills are never edited. No phone
is drawn in any scene: every order is placed at a kiosk, the analyst is
on a wall screen, and the callback to episode 4 in scene 8 shows words
only, never the phone desk.

Rules every row below obeys:

- The number rule: a numeral shows only on the word that says it. The
  stills print many numbers that their panel never speaks; the video
  leaves those off. A count that is not spoken is shown as baskets that
  can be counted, never as a numeral.
- The basket rule: the 20 baskets of P3 are one object from scene 12 to
  scene 16. Baskets thrown away go faint and are struck through; they
  are never deleted and never redrawn in a new place, so the viewer
  watches one pile thin. A basket may slide in view, to line up or to
  gather, and is never cut to a new place; scene 16's hold shows the
  same one pile, not three piles set side by side as the still has
  them. The rule ends at scene 16. Scenes 20, 24 and 25, like the
  recap's scene 55, are outside it and use their stills' layout: scene
  20 cuts back to the full grid, scenes 24 and 25 draw the baskets
  again in nested boxes and let some drop out, and scene 55 uses the
  still's three piles.
- The tile rule: a tile's width is its share. Where a share is counted
  on screen, the row's baskets line up edge to edge, the ones holding
  the item are bracketed, and the bracket's length becomes the tile's
  width. A suggestion row keeps gaps between its tiles and does not fill
  the screen's width. A row for one next choice (a next letter, a next
  word, a next token) is set edge to edge and fills its row exactly.
  Tile widths whose shares the text never states are taken from the
  still, not chosen by me.
- The screen rule: the dashboard has a bezel and a glow and is headed in
  type. Chalk appears only on the tally board (scenes 33 and 34) and on
  the dashed outline (scenes 51 to 54).
- Keywords are at most 4 words, one on screen at a time.

A "meet" is a silent hold spliced into the take at the point named,
with a name card; nobody appears before their card.

### Opening

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 1 | title | none | title card: "MATH 101, episode 5", "Because You Added That", lesson line small: "Sequences: multiply each chance given what came before"; then the shop counter behind the lifting card | held about 5 s; the card lifts to the shop counter | episode 5; title and lesson line from `course.json` |
| 2 | new | N1 | a kiosk screen close up: a basket, three item pictures that land in it, and under it a suggestion row of equal tiles | three items drop into the basket one at a time, drawn as pictures; the row under the basket reshuffles after each one; no numeral; join | none shown |
| 3 | new | N2 | three labels, one at a time, GIVEN, MULTIPLY THE CHANCES and WHEN PLAIN WORKS, each over a small picture from the episode: a pile with part of it faint, three tiles joined by times signs, rows of tiles that all match | GIVEN over a pile with part of it faint; MULTIPLY THE CHANCES over three tiles joined by times signs; WHEN PLAIN WORKS over rows that all match; join | "three things" |
| 4 | new | N3 | a strip of token tiles, each drawn as a word, with one empty slot, and over the slot one row of token tiles set edge to edge; the label WHY AI CARES | label WHY AI CARES; the row's tiles change width as one more token is added to the strip; the widest tile drops into the slot; no numeral; join | the row fills exactly, as one next choice |

### Cold open, P1 and P2

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 5 | P1, `same-screen-two-rows` | "You have seen this row. At the checkout of a pizza app, or at the kiosk by the counter, it says under your basket: Add garlic bread?" | the counter of the shop, a kiosk; then its screen close up: an empty basket, the row under it headed "Add to your order", tiles all one size, a garlic bread tile among them | push in from the counter to the screen; the row lights on "this row"; the garlic bread tile pulses on "Add garlic bread?" | no numeral |
| 6 | P1 | "Tonight at a Le Last Slice kiosk a customer puts a large pepperoni in the basket, and the row offers garlic bread first." | meet, spliced after "bread?": two customers walk up to two kiosks, name card THE CUSTOMERS, building their baskets; then the left kiosk and its customer, its screen with the basket, a large pepperoni, and the suggestion row with tiles for garlic bread, cola and wings | the customer taps; a large pepperoni lands in the basket; the row deals itself again: garlic bread first, then cola, then wings | tile order from the still |
| 7 | P1 | "The next puts in a tub of ice cream, and the row offers something else. Same screen, two rows. The row has read the basket, as rows on big delivery platforms do." | the right kiosk and its customer, its screen with the basket, a tub of ice cream and the suggestion row; then both screens side by side, each basket and its row, a bracket with the words SAME SCREEN, TWO ROWS, and a thin line from each basket to its row | a tub of ice cream lands; the same row, in the same place, deals other tiles, garlic bread not first; split screen, a bracket joins the two rows, SAME SCREEN, TWO ROWS; on "read the basket" a thin line runs from each basket to its row; join | facts `pizza-kiosks-suggest-extras`, `suggestions-follow-the-basket`; no numeral |
| 8 | P2, `each-item-leans` | "Last episode every word got one chance, as if it stood alone." | a line of word tiles, each standing apart with a clear gap, each the same every time it is shown | each tile is lit on its own, in turn, and nothing near it moves; no phone, no desk, words only | no numeral; the callback to episode 4 |
| 9 | P2 | "But garlic bread is far likelier after a pizza than after ice cream, as "pepperoni" is far likelier after "two large" than after "good night". Each item leans on the items before it." | a garlic bread tile between a pizza and a tub of ice cream; then the word tile "pepperoni" between "two large" and "good night"; then the basket of the still on the kiosk screen, its three items one under the other, with curved arrows between them | the garlic bread tile slides beside the pizza and widens, slides beside the ice cream and narrows; the word tile does the same; then three items stand one under the other in the basket and curved arrows grow from the pizza to the bread, and from both to the cola, on "leans" | widths are relative only, no numeral; "far likelier" is the text's |
| 10 | P2 | "The Shift Manager has a question for tonight's prep. How likely is this whole meal: a large pepperoni, garlic bread and a cola?" | meet, spliced after "before it.": behind the counter the Shift Manager walks in with a clipboard, name card THE SHIFT MANAGER, plans tonight's prep; the line cook waits at the prep table with a tray of garlic bread, name card THE LINE COOK, waits on the answer; the kiosk beside them with its basket of three items; a question mark on the clipboard; then the part label THE TRICK | the Shift Manager looks from the tray to the kiosk; the three items light in the basket as they are named; a question mark on the clipboard; join, then THE TRICK | the order of the three items is the order of adding |

### The trick, P3 to P8

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 11 | P3, `ten-baskets-in-twenty` | "Start with what a chance is. Head office counts the chain's baskets and works out what is bought together, as ordering platforms do from past orders." | from the first word, the head office dashboard alone, a wall screen headed "baskets counted", so "Start with what a chance is." plays over it; then the meet, spliced after "is.": the analyst steps beside the screen, name card THE HEAD OFFICE ANALYST, counts the chain's baskets; on the screen, small shop fronts along its edge and baskets streaming in from them | baskets stream in from small shop fronts along the screen's edge and settle; two items that share one basket, drawn in it, glow together from "together" to the scene's end | fact `bought-together-from-order-history`; no numeral |
| 12 | P3 | "Take 20 baskets. 10 of them contain a large pepperoni. 10 out of 20 is half. That share is the chance, written 0.5." | 20 baskets in a grid of four rows of five on the dashboard, the analyst beside it; the baskets with a pizza lit; under the grid a line of words and numerals, each as it is spoken | the grid settles, 20 on its word; the baskets with a pizza light, 10 on its word; "10 out of 20" under the grid; the lit baskets slide to one side so the grid shows two equal halves on "half"; 0.5 on its word | 20, 10, half, 0.5; the marker "[for the check]" is not voiced |
| 13 | P3 | "A chance is a share: 0 means never and 1 means always." | the dashboard with its grid and the lit half kept from the scene before; a short ruler at the foot of the screen with a word at each end; the keyword CHANCE: A SHARE; a mark on the ruler | keyword CHANCE: A SHARE; the ruler draws, 0 with "never", 1 with "always", each on its word; the lit half of the grid drops onto the ruler as a mark exactly on its middle tick (0.5), settled well before the scene's last frame, no new numeral; join | 0 and 1; the mark's place is the 0.5 of scene 12 |
| 14 | P4, `the-pile-thins-twice` | "Now look only at those 10. That is all "given" means: throw away every basket without the pizza, then take a share of what is left." | the same grid on the dashboard; the numeral on its word; the baskets with no pizza, faint and struck through; the baskets left, in one row; the keyword GIVEN | the 10 on "those 10"; the baskets with no pizza go faint and are struck through; the ones left line up edge to edge in one row; keyword GIVEN | 10; fact `conditional-probability` |
| 15 | P4 | "Of the 10, 4 also contain garlic bread. 4 out of 10 is 0.4: the chance of garlic bread, given the pizza." | the row of pizza baskets on the dashboard, the struck baskets faint behind; garlic bread in some of the row; a bracket with its words; a tile of the bracket's length; the tag GIVEN THE PIZZA | garlic bread shows in some of them and they gather at one end, 4 on its word; a bracket over them, "4 out of 10"; the bracket becomes a tile of that length, 0.4 on its word; tag GIVEN THE PIZZA beside the tile's garlic bread picture, to stay inside 4 words | 10, 4, 0.4; the tile is four tenths of the row |
| 16 | P4 | "Of those 4, 1 also contains a cola. 1 out of 4 is 0.25: the chance of a cola, given both." | the baskets with bread, in a row on the dashboard; the baskets without bread, faint and struck through; a cola in one basket; a bracket with its words; a tile; the tag GIVEN BOTH; then the whole dashboard, the one pile thinned twice | the baskets without bread go faint and are struck through; the ones left line up; a cola shows in one, 1 on its word; bracket, "1 out of 4", tile, 0.25 on its word; tag GIVEN BOTH; the frame widens to the whole dashboard and nothing is redrawn: the one pile, thinned twice, every struck basket faint where it stopped, so the pile's three sizes are seen inside it, each smaller; hold | 4, 1, 0.25 |
| 17 | P5, `your-basket-picks-the-row` | "Head office's dashboard shows a bought together table: a row for each basket so far, a column for each item it could also contain, a count in each cell." | the dashboard, headed "bought together"; a plain table, its rows labelled by small pictures of a basket so far, its columns headed by item pictures, a dot in each cell | the rows draw, each labelled by a small picture of a basket so far; the columns draw, each headed by an item's picture; a dot lands in each cell for "a count"; no numeral | the table is on a screen, never the joint table board |
| 18 | P5 | "The pizza's row holds 10 baskets, 4 of them under garlic bread. Divide by 10 and the counts become shares: garlic bread, 0.4." | the same table on the dashboard, the pizza's row lit with its two counts; under the table a copy of that row as a row of shares, a number on the garlic bread tile only | the pizza's row lights; 10 at its head and 4 under garlic bread, each on its word; on "Divide by 10" the row is copied under the table as a row of shares; the garlic bread tile reads 0.4 on its word; the other tiles carry no number | 10, 4, 10, 0.4; the other cells stay without numbers, as in the still |
| 19 | P5 | "Your basket picks the row. That row of shares is the suggestion row you saw, each tile as wide as its share. Add the garlic bread and you get a new row." | the dashboard with its table and the row of shares; the kiosk of scene 6 beside it, with its basket holding the pizza and its suggestion row; a pointer from the basket to the table; garlic bread, added to the basket; a second row of shares | a pointer runs from the kiosk's basket to the pizza's row of the table; the row of shares travels to the kiosk and lands as the suggestion row; on "as wide as its share" the equal tiles of scene 6 are redrawn at their shares' widths, gaps kept, the row not filled; every tile of every row of shares carries its item's picture; garlic bread leaves the offered row as it drops into the basket (an item in the basket is never offered), the pointer steps to the row labelled by pizza and garlic bread, and a new row lands; no numeral; join | widths from the still; the second row's numbers are not spoken here and not shown |
| 20 | P6, `three-tiles-one-product` | "So how likely is the whole meal? Count: 1 basket in 20, which is 0.05." | the grid of scene 12 again on the dashboard, every basket back at full strength; the one basket that holds all three items, glowing; under the grid a line of words and then the decimal, each as it is spoken | the one basket holding all three items glows; "1 basket in 20" under the grid, each numeral on its word; 0.05 on its word | 1, 20, 0.05 |
| 21 | P6 | "Or read three tiles and multiply: 0.5 times 0.4 is 0.2, and 0.2 times 0.25 is 0.05. The same number, because each tile is a share of what the tile before it left." | three rows of shares, one under the other, one tile outlined on each; beside them the order book open at page one, held by the analyst; times signs between the outlined tiles; and, kept in frame from the scene before, the dashboard's grid with the 0.05 under it | each outlined tile's number on its word, a times sign between; the first 0.5 is also written at the top of page one on its word, then 0.2 under it, then 0.05 under that, so the page reads the running product from its first line; on "The same number" the 0.05 on the page and the 0.05 under the grid pulse together; on "a share of what the tile before it left" the grid replays the thinning in one move: half kept, then the bracket of scene 15, then the one basket | 0.5, 0.4, 0.2, 0.25, 0.05; facts `chance-of-two-in-a-row`, `chain-rule-of-probability` |
| 22 | P6 | "It runs backwards too: 0.2 divided by 0.5 gives back 0.4, and 0.05 divided by 0.2 gives back 0.25." | page one of the order book, its three lines 0.5, 0.2 and 0.05 kept from scene 21; beside it the three outlined tiles of scene 21, still in frame; two arrows back up the page | an arrow runs back up the page from 0.2 to the 0.5 above it; the garlic bread tile pulses, 0.4; a second arrow back up from 0.05 to the 0.2 above it; the cola tile pulses, 0.25; every numeral pulses on its word; hold | 0.2, 0.5, 0.4, 0.05, 0.2, 0.25 |
| 23 | P7, `out-of-how-many` | "The Shift Manager adds the three tiles instead and gets 1.15. "More than every basket there is?"" | the back office; the Shift Manager with the clipboard; the ruler of scene 13 at the foot, drawn with bare end marks and no numeral, since this panel says neither end; on the clipboard three tile pictures with plus signs between and the circled total; a speech label; a mark on the ruler | the three tiles drop onto the clipboard as pictures with plus signs between; 1.15 on its word, circled; the speech label on its words; a mark runs along the ruler and stops past its right hand end | 1.15; the three tile numbers are not spoken here and not shown |
| 24 | P7 | "On a video call the head office analyst asks: "Out of how many?" Each share was out of a smaller pile, so the shares cannot be added." | a wall screen with a video call window on it and the analyst, at a desk, inside that window; no phone; the clipboard stands clear of the screen; the Shift Manager's clipboard with its three tile pictures and plus signs; a speech label; under the screen four nested boxes of baskets | the speech label OUT OF HOW MANY? on its words; under the screen four nested boxes are drawn: all the baskets of scene 12, inside them the baskets with a pizza, inside those the ones with garlic bread too, inside those the one with a cola too; each tile on the clipboard flies to the box it is a share of: the pizza's tile to the outermost box, the garlic bread's tile to the box of pizza baskets, the cola's tile to the box of bread baskets; the plus signs fall off | the boxes nest as 20, then 10, then 4, then 1, shown as countable baskets with no numeral; the shares are 0.5 of 20, 0.4 of 10 and 0.25 of 4, none of them written here |
| 25 | P7 | "And a pile only shrinks. One more item can keep baskets or throw them away, never add one. A longer meal is never likelier than its own beginning." | the nested boxes of baskets; two items, added one after the other; a basket from outside the box; under the boxes a strip of the meal, and a bar over the strip | an item is added: some baskets drop out of the box and none come in; a second item is added that every basket left already holds, and every basket stays, the box unchanged; a basket from outside tries the box's edge and is turned back; under it a strip of the meal grows by one item at a time while a bar over it stays as it is at one step and gets shorter at the others, and never grows; hold | fact `longer-is-never-likelier`: the chance stays the same or shrinks; no numeral |
| 26 | P8, `what-one-showing-is-worth` | "Which extra gets the first tile? Not the dearest, nor the likeliest. Say a side is worth 6 and half of these baskets add it." | a kiosk screen, its suggestion row with the first tile an empty outline; a tile with a large blank price label and a wide tile; a side with a price label; six baskets under the screen | a tile with a large price label (the label stands above the tile, never over the picture on it) and a wide tile each try the first place and are set aside; a side with a price label, 6 on its word, no currency; under the screen six baskets, and the side lands in three of them on "half" | 6; six baskets and three are the still's, drawn and not written |
| 27 | P8 | "One showing is worth 0.5 times 6, plus 0.5 times nothing: 3. No customer ever pays 3. It is the average over many showings, each amount weighted by its chance." | the six baskets; a line of working over them, with a basket that has no side added standing in it; the kiosk and a customer; the worth, hanging between what is paid and nothing; a run of showings and a bar | the line builds on its words: 0.5 times 6, plus 0.5 times a basket with no side added, its other items still in it, for "nothing"; 3; a customer at the kiosk pays the 6 or pays nothing, and the 3 hangs between the two with nobody under it; many showings flick past and a bar settles on the 3 | 0.5, 6, 0.5, 3, 3; fact `expected-value` |
| 28 | P8 | "The plain average, (6 + 0) / 2, is also 3, but only because the chances are equal. Where one basket in six adds the side, a showing is worth 1, not 3." | the working, with the plain average written as spoken; the first kiosk's six baskets under the keyword EQUAL CHANCES; then a second kiosk beside the first, its six baskets with the side in one; a strike through the plain average's result | "(6 + 0) / 2" is written as spoken, then 3; keyword EQUAL CHANCES over the three and three baskets; the second kiosk's six baskets, the side in one; 1 on its word; the plain 3 is struck through on "not 3" | 6, 0, 2, 3, one in six, 1, 3 |
| 29 | P8 | "Our head office ranks the row by that number, an idea from published research." | the dashboard between the two kiosks, on it a list of extras drawn as bars; each kiosk's suggestion row with its first tile outlined; the tags OUR STORY'S RANKING and PUBLISHED RESEARCH; then the part label THE MATHS NAMES | a list of extras sorts itself, bars and no numerals; the first tile of each kiosk row is outlined; tag OUR STORY'S RANKING; a small tag PUBLISHED RESEARCH shown from its spoken phrase to the end of the narration; the join, then THE MATHS NAMES (not before the join) | fact `rank-suggestions-by-expected-value`; the ranking is the story's |

### The names, P9 to P11

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 30 | P9, `next-item-next-word` | "Everything here has a maths name. A share of what is left is a conditional probability: the chance of both together, divided by the chance of the first." | the dashboard's one grid of all the baskets, every basket at full strength; inside it two highlighted groups, the baskets with a pizza and, within those, the baskets with pizza and garlic bread; the tile of scene 15 with the name tag CONDITIONAL PROBABILITY; two new tiles and a dividing line between them | name tag CONDITIONAL PROBABILITY pins to the tile of scene 15; on "the chance of both together" the group with pizza and bread lights inside the whole grid, and a tile is drawn for it whose width is that group's share of the whole grid; on "the chance of the first" the pizza group lights inside the same grid, and a second, wider tile is drawn for its share of the whole grid; the first tile is set over the second with a dividing line; both are shares of the same grid, so the rest of the grid fades out from under both at once, and what stays is the small group measured against the large one: the tile of scene 15; no numeral | fact `conditional-probability`; both chances are shares of all the baskets, never counts, so the whole cancels, as the notes' step on the formula says; no numeral |
| 31 | P9 | "Tile times tile times tile is the chain rule of probability. The side's 3 is an expected value." | the three outlined tiles of scene 21 with times signs and the name tag THE CHAIN RULE; then the side of scene 27 with a blank price label, the settled bar of scene 27 with its number, and the name tag EXPECTED VALUE | name tag THE CHAIN RULE across the three tiles; they clear; the side comes back with its price label blank, and beside it scene 27's bar, settled; the 3 shows on the bar on its word, never on the side; name tag EXPECTED VALUE on the bar | 3, the only numeral in the scene; the price is not spoken here, so the label carries no number |
| 32 | P9 | "And predicting the next item from the basket so far is the same job as predicting the next word from the words so far. That job is a language model's." | two strips drawn to match: a basket strip (pizza, bread, an empty slot) and a sentence strip ("two", "large", an empty slot); over the basket's slot a suggestion row with gaps that offers only items the basket does not hold (cola, wings, ice cream, never pizza or bread); over the sentence's slot a row of word tiles; a bracket with the words THE SAME JOB; the keyword A LANGUAGE MODEL | over the basket's slot a suggestion row with gaps; over the sentence's slot a row of word tiles edge to edge, "pepperoni" the widest; a bracket joins the strips, THE SAME JOB; keyword A LANGUAGE MODEL; join | fact `next-item-is-next-word`; the word row fills, the basket row need not; no numeral |
| 33 | P10, `counted-from-text` | "Where do a model's chances come from? From text, the way head office's came from baskets." | the dashboard and its baskets on one side; on the other, pages of text and the tally board, a chalkboard on the kitchen wall, seen here for the first time, blank, with the tag THE TALLY BOARD | baskets flow into the dashboard as in scene 11; the tally board is shown blank and tagged, the board for counts of what really happened; pages of text flow toward it the same way the baskets flowed | no numeral |
| 34 | P10 | "The simplest language model counts: how often one word is followed by another, out of how often the first appears. In one textbook's three sentences, "am" follows "I" 2 times in 3." | the tally board, in chalk, with the three sentences of the still chalked one under the other; a ring on every "I", arrows to the "am" after two of them, a chalk line under the sentences; beside the board the order book open at page one, and an arrow from the chalk line to its entry | every "I" is ringed; an arrow from two of the rings to the "am" after it; a chalk line "am after I", then 2 and 3 on their words; an arrow carries the line to the order book, open at page one, where an entry is written with no new numeral | 2 in 3; three rings; fact `language-model-learns-next-step-chances`; the count sits on the tally board, the chance in the order book |
| 35 | P10 | "A large language model does not count. It is trained on huge amounts of text to give every possible next token a chance, given all the tokens before." | meet, spliced after "3.": the Head Chef walks in, name card THE HEAD CHEF, the brilliant superstar; the tally board slides out of frame; a strip of token tiles with an empty slot, and over the slot one row of tiles; the keyword TRAINED, NOT COUNTED | keyword TRAINED, NOT COUNTED; the Head Chef reads along a strip of token tiles to an empty slot and writes over it one row of tiles edge to edge, a tile for every candidate, the row filled exactly | fact `language-model-scores-a-sequence`; no numeral |
| 36 | P10 | "The chance of a whole reply is those chances multiplied." | the Head Chef; the strip of tokens growing; over each new slot its row of tiles, one tile taken from each; times signs between the taken tiles; the order book open at page one, with a line of crumbs for each step | at each new slot one tile is taken from that slot's row and a times sign joins it to the last; page one of the order book shows a line of crumbs under each step, each the same as the last or smaller and never bigger; one step in the run keeps the line as it was; join | no numeral; stays the same or shrinks |
| 37 | P11, `halvings-for-one-meal` | "The product still shrinks: a long basket's share heads toward zero. So the order book's page two counts each item's halvings, from the baskets left for it down to the baskets it keeps." | page one of the order book with its three lines of crumbs; the pile row all lit on the dashboard headed baskets counted; a long ticket beside the book; then page two of the book headed halvings each item adds | opens on page one with its three lines of crumbs and the pile row all lit; on shrinks the crumb lines shorten, line by line; on heads, over 4 s, the lit run of the row shortens from the right: 20 lit, then 10, then 4, then 1, the rest going faint, and the long ticket beside the book grows; on page the book turns to page two, headed halvings each item adds; on halves all 20 baskets light again and the first tick (10 baskets) draws on the rule | no numeral |
| 38 | P11 | "The pizza keeps 10 baskets of 20: 1 halving. The garlic bread keeps 4 of those 10. One halving leaves 5, two leave 2.5: between 1 and 2, about 1.32 by last episode's formula." | the pile of 20 baskets in one row on the dashboard; a rule above the row; ticks where halvings end; brackets from the left end for what each item keeps; the order book open at page two, headed halvings each item adds | opens with all 20 lit and the rule bare; on 10 baskets 11 to 20 go faint, the pizza bracket draws over the left 10, numeral 10 under the bracket's middle; on 20 the numeral 20 at the row's right end; on 1 the tick at 10 baskets draws and page two writes 1 with the pepperoni icon; on 4 baskets 5 to 10 go faint, the garlic bread bracket draws over the left 4, numeral 4; on the second 10 the pizza bracket pulses; on 5 the tick at 5 baskets draws with 5 over it; on 2.5 the tick at 2.5 baskets draws with 2.5 over it; on between the garlic bread bracket's right end pulses between those two ticks and the tag BETWEEN shows, with no numeral; on 1.32 page two writes + 1.32 with the garlic bread icon | 10, 20, 1, 4, 5, 2.5, 1.32; ticks only at halvings |
| 39 | P11 | "The cola keeps 1 of those 4: 2 halvings. Added: 1 plus about 1.32 plus 2, about 4.32 halvings. In bits, the log of 0.05 is minus that, and each item's halvings are its loss." | the pile row as scene 38 ended, without the numerals 5, 2.5, 10 and 20 and without the tag; a cola in basket 1; the cola bracket; page two with its total; the tag HALVINGS COUNT BITS; a log note hanging from page two's total; a LOSS tag beside each of page two's three lines | opens as scene 38 ended, without those numerals and without the tag; on 1 a cola lands in basket 1 and the numeral 1 shows; on 4 the garlic bread bracket pulses and the numeral 4 shows; on 2 baskets 3 and 4 go faint, then 0.4 s later basket 2, two steps, 4 then 2 then 1, the cola bracket draws over the 1 basket left, and page two writes + 2 with the cola icon; on 4.32 the ticks at 1.25 and 0.625 baskets draw, without numerals, the cola bracket's right end pulses between them, and page two draws its line and writes about 4.32; on 0.05 the numeral 0.05 sits beside the one lit basket; on counted the tag HALVINGS COUNT BITS; on minus the log note hangs by a string from page two's total and a minus sign inks into the note, while page two itself stays positive; on each, the second count, and loss, a LOSS tag beside each of page two's three lines in turn; hold | 1, 4, 2, 4.32, 0.05, base 2; fact `log-of-a-sequence-is-a-sum` |

### The formula, P12

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 40 | P12, `tiles-to-formula` | "The meal in one line: the chance of pizza, bread and cola is the chance of pizza, times the chance of bread given pizza, times the chance of cola given both." | the three outlined tiles joined by times signs; under them the formula, with the word "given" under each upright bar | the formula builds under them as spoken: P of pizza, bread and cola, equals P of pizza, times P of bread given pizza, times P of cola given pizza and bread; each upright bar has the word "given" written under it; no numeral | the formula as in `/notes/formulaBesideCode`; "given both" is written "pizza, bread" |
| 41 | P12 | "In code that is three numbers multiplied, 0.05, or three logs added: about minus 2.995732 in natural units, the log of 0.05." | label IN CODE; two lines from the lecture's own code, each with its result as spoken, and a note under the second; the three outlined tiles, one over each name of the first line; three separate tags: on the bread the tag GIVEN THE PIZZA; on the cola a second tag, GIVEN BOTH; on the second line's name a third tag, NATURAL UNITS; then the part label THE CATCH | the three outlined tiles of the scene before drop into the first line, one to each name, so the names are known before the line is read; the line `meal = pizza * bread * cola`; under `bread` the tag GIVEN THE PIZZA and under `cola` the tag GIVEN BOTH, as the lecture code's own comments say, no numeral; then 0.05 on its word; the line that adds the three `math.log` terms, its name `nats` tagged NATURAL UNITS on "natural units", then "about minus 2.995732" on its words; "log of 0.05" under it; hold, then THE CATCH | 0.05, 2.995732, 0.05; both lines copied from `/notes/formulaBesideCode/code`, nothing typed new |

### The catch, P13 to P16

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 42 | P13, `one-row-for-everyone` | "The catch: does the basket always matter? The kiosk menu opens with the best sellers, the same list for every customer." | a kiosk menu opening on a best sellers list, above the suggestion row; then two kiosks with the two customers of scene 6, their baskets different, the same list on both; the tag THE SAME FOR EVERYONE | the two customers of scene 6 stand at two kiosks with different baskets; the best sellers list is the same on both, tag THE SAME FOR EVERYONE | fact `popular-row-is-the-same-for-everyone`; no numeral |
| 43 | P13 | "If every row of the table came out the same, that one list would be all the kiosk needs. The given would change nothing." | the dashboard; the bought together table as rows of shares, a basket label beside each row; then the one list the rows fold into; the kiosk, keeping only that list | every row's tiles slide to the same sizes; the rows stack and fold into one list; on "change nothing" the basket label beside the row is swapped again and again and no tile moves; the grey connector to the kiosk stops outside its bezel | no numeral |
| 44 | P13 | "That is called independence, and then you may multiply plain chances, as last episode did." | the one list; faint beside it the table whose rows differ; the keyword INDEPENDENCE; three tiles from the list joined by times signs; the standalone word tiles of scene 8 | keyword INDEPENDENCE; three tiles are taken from the one list and joined by times signs; the standalone word tiles of scene 8 come back beside them; join | facts `independence`, `independence-is-the-special-case` |
| 45 | P14, `shannons-letters-as-rows` | "In 1948 Claude Shannon tried both on letters. First, five letters with one row for all: A is 0.4 whatever came before, so A, A, A is 0.4 times 0.4 times 0.4, or 0.064." | label SHANNON, 1948; one row of five letter tiles, A to E, edge to edge, filling the row; a "letter before" card beside the row; three draw marks on the A tile with times signs between; each decimal as it is spoken | the A tile reads 0.4 on its word; a "letter before" card beside the row flips through letters and the row does not change; three draws land on A, each 0.4 on its word, times signs between; 0.064 | 1948, five, 0.4 four times, 0.064; the other four widths are the still's and carry no number |
| 46 | P14 | "Then three letters: on their own, A is 9/27, B is 16/27 and C is 2/27. But each has its own row, and the row after A has no A tile." | one shared row of three letter tiles; under it three rows labelled after A, after B, after C; a stacked fraction on each tile of the shared row; a pointer at the place in the row after A where an A tile would be | the three fractions land on their tiles as spoken, written as stacked fractions; the row after A is drawn in full, a B tile and a C tile filling it, no A tile; the place an A tile would take is pointed at from just outside the row, a dashed "?" box to its left that touches no tile, and is not there; the other two rows stay faint | 9/27, 16/27, 2/27; fact `shannon-dependent-letters` |
| 47 | P14 | "A then A has chance 0, where one shared row would say 9/27 times 9/27, or 1 in 9. And B fills 4/5 of that row, against 16/27 on its own." | the shared row and the row after A; two draw marks; beside them, faint, a pair of draws from the shared row with its product, struck through; a bracket and a fraction on each of the two B tiles | a draw lands on A; the next draw goes to the row after A and finds no A, 0 on its word; beside it, drawn faint, two draws from the shared row, 9/27 times 9/27, "1 in 9", then struck through, all on the wall above the floor line; the B tile of the row after A is bracketed, 4/5; the B tile of the shared row above it, 16/27; hold | 0, 9/27 twice, 1 in 9, 4/5, 16/27 |
| 48 | P15, `more-rows-than-baskets` | "How many rows does a real menu need? One for every basket anyone could build: far more than head office has baskets to count." | the bought together table on the dashboard, its rows labelled by longer and longer baskets; beside it the pile of counted baskets | the table grows taller, its rows labelled by longer and longer baskets, until it runs off the top and bottom of the screen; beside it the pile of counted baskets stays the size it was | no numeral |
| 49 | P15 | "Most piles are empty, and you cannot take a share of nothing. A simple model keeps one row per last item added, an approximation." | the tall table on the dashboard, most rows blank; an empty pile behind one blank row, with the tag NO SHARE OF NOTHING; then a short table, one row for each last item, with the tag AN APPROXIMATION | most rows go blank; one blank row opens onto an empty pile, tag NO SHARE OF NOTHING; the tall table folds into a short table with one row for each last item added, tag AN APPROXIMATION | facts `conditional-probability`, `chain-rule-for-words` |
| 50 | P15 | "A large model keeps no table. It writes the row it needs, from everything so far." | the short table, fading until no table is left; the Head Chef; a whole basket laid out from its first item to its last; one fresh row of tiles | the short table fades; the Head Chef reads a whole basket from its first item to its last and writes out one fresh row of tiles of unequal width, set edge to edge with no gaps, the row filled exactly; join | a row for one next choice, so it fills its row exactly (the drawing rule) |
| 51 | P16, `where-the-tiles-stop` | "Out of the kitchen. Le Last Slice, its head office, the three tidy chances and the 20 baskets are made up." | label OUT OF THE KITCHEN; the shop sign, the dashboard, three tiles and the grid, with its numeral on its word; a dashed chalk outline round them; the tag MADE UP | a dashed chalk outline is drawn round them one by one as each is named; 20 on its word; tag MADE UP | 20; the three tiles carry no number here |
| 52 | P16 | "In real life, rows that follow the basket, and mining what is bought together, are the work of ordering platforms and technology partners such as Tillster, Koala and Delivery Hero;" | the outline and what it holds, at the left; outside it, to its right, the tag REAL, two picture tags (a row following a basket, baskets being mined) and three company names in plain type | tag REAL; two tags land, a row following a basket and baskets being mined; the three names appear as plain type on their words, no logo | the three names and what each is credited with, against the ticket's facts |
| 53 | P16 | "ranking by expected value is from published research." | the outline at the left; outside it the tags of the scene before, and a third tag showing the sorted list of scene 29, with the words PUBLISHED RESEARCH | a third tag: the sorted list of scene 29, PUBLISHED RESEARCH | fact `rank-suggestions-by-expected-value` |
| 54 | P16 | "And a basket has no fixed order. The rule works in any order. The app takes the order of adding, and a language model takes the order of the text." | a basket with its three items loose; two lines of item cards, all one size, with an equals sign between the lines; the tags APP: ORDER OF ADDING and MODEL: ORDER OF TEXT | the items tumble in the basket; they are set out in two orders, each a line of item cards all the same size, not tiles, with an equals sign between the two lines; tags APP: ORDER OF ADDING and MODEL: ORDER OF TEXT, one at a time, 4 words each; hold | equal cards, so no share width is drawn that the text never gives; no numeral; fact `chain-rule-of-probability` |

### Recap and coming up

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 55 | new, `the-pile-thins-twice` | R1 | label REMEMBER; the three piles, the thrown away baskets faint and struck through; no numeral | the piles thin twice, the thrown away baskets faint and struck through; held about 1.5 s | none shown |
| 56 | new, `three-tiles-one-product` | R2 | label REMEMBER; three outlined tiles and the times signs that join them; no numeral | times signs join them one at a time; held about 1.5 s | none shown |
| 57 | new, `out-of-how-many` | R3 | label REMEMBER; the clipboard with its three tile pictures and plus signs; the nested boxes of baskets; under them the strip of the growing meal, and the bar over the strip; no numeral | the plus signs fall off; the bar over the growing meal stays as it is at one step and gets shorter at the others, and never grows; held about 1.5 s | none shown; stays the same or shrinks |
| 58 | P17, `next-scores-into-one-row` | "A model scores every item with any number at all. Episode 6, Softmax and temperature: scores become shares for one next choice." | label COMING UP IN EPISODE 6; a line of loose score cards, one for each menu item, scribbled; the words SOFTMAX AND TEMPERATURE; a plain arrow leading down; one row of tiles set edge to edge | a silent hold of 1.5 s on the label before the narration; the cards are scribbled, some long, some short, some with a minus sign, no figure on any; SOFTMAX AND TEMPERATURE on its words; a plain arrow, with no question mark, leads down to one row of tiles set edge to edge | 6; the cards show no numeral |
| 59 | P17 | "Those fill exactly one row; a basket can hold several items, so tonight's need not. A dial flattens or sharpens that one row." | the one row; under it, small and faint, tonight's suggestion row with its gaps; the Order Wheel with the temperature dial, the dial's pointer and its two marks, "flatter" and "sharper"; then the end card | the upper row's ends meet the row's ends exactly; the faint row is seen not to; the dial's pointer moves toward "flatter" and the upper row's tiles even out, toward "sharper" and one tile takes most of the row; the wheel does not spin, but its wedges are drawn from the row's shares, one wedge for each tile, so they follow the row as the dial moves it; hold, end card | the wheel's wedges match the row's tiles; no numeral |

## Judgment calls for the review

- The 35 word limit and the spec's "narration word for word" pull
  against each other on this episode. I kept the approved words and cut
  the pictures, not the text: 50 beats, the longest 34 words (scene 45).
  If the caller meant new, shorter narration, that is a rewrite of
  approved text and a different plan.
- The order book never holds a count (legend, "never a count of
  events"). The still for P6 writes "1 basket in 20" on page one; scenes
  20 and 21 keep that count under the dashboard's grid and write only
  the running product on the page. In scene 34 the count stays on the
  tally board and only the entry moves to the book.
- Who holds the order book: the legend says "whoever scores it". The
  stills lay it beside the dashboard with nobody holding it. I put it in
  the analyst's hands in scenes 21 and 22, and beside the Head Chef in
  scene 36.
- The Head Chef is met in scene 35, the first time a large language
  model is spoken of, not in P15 where the still first draws it. No
  panel names the Head Chef aloud, so the meet adds no claim.
- The still for P7 hatches the stretch past 1 on the ruler. The legend
  keeps hatching for what is lost, and nothing is lost there, so scene
  23 marks 1.15 past the ruler's end with no hatch.
- Scene 9 moves tiles wider and narrower with no number. It shows "far
  likelier" as a comparison only; the widths mean nothing beyond more
  and less, and the tile rule's exact widths start at scene 15.
- Scene 19 redraws the kiosk tiles at their shares' widths; it does not
  stretch a row to fill, which the still's alt forbids ("Nothing is
  stretched").
- Scene 50: the Head Chef's row is a row for one next choice, so it is
  set edge to edge and fills its row exactly, with no gaps (fix list 1,
  item 9). The still says only "tiles of unequal width", which this
  keeps.
- Scene 27 draws "nothing" as a basket with no side added, since the
  word spoken is not a numeral; the still writes 0. The basket is not
  empty: the customer bought the rest and left the side.
- The suggestion row, the kiosk, the basket pile, the bought together
  table and the head office dashboard have no row in the university
  legend, though the approved episode rests on them. Adding rows is
  outside this brief's one file; I raise it and add nothing.
- Scenes 52 and 53 split one sentence at its semicolon so that the
  named companies and the research claim are two pictures.
- Part labels: THE TRICK, THE MATHS NAMES and THE CATCH play over a
  join or a hold; OUT OF THE KITCHEN plays over the start of scene 51
  and repeats words the narration says.

## What a video cannot show or say as written

- P3's "[for the check]" marker (above). It also reads as a defect in
  the approved text.
- P17's opening question (above).
- P8 says "(6 + 0) / 2". A voice has no brackets and no slash; left
  alone it may be read as "six plus zero slash two". Its spoken form,
  from fix list 1, is "six plus nothing, all divided by two"; without
  "all" the ear takes only the nothing as divided and hears 6. The
  panel's written words stay as approved, for the captions.
- P14 says "9/27", "16/27", "2/27" and "4/5", seven fractions spoken in
  two beats. A voice may read them as dates or as "nine slash twenty
  seven". Their spoken forms, from fix list 1, are "nine out of twenty
  seven", "sixteen out of twenty seven", "two out of twenty seven" and
  "four fifths", with the written form kept for the captions.
- A spoken product runs together: "0.5 times 0.4 times 0.25". The
  narration script puts a comma before each "times" in a spoken product
  (P6, P8, P12, P14), so each factor is heard; the comma is in the
  spoken form only.
- P12's "2.995732" is seven digits after one breath of formula. It can
  be voiced; it will not be heard. Scene 41 holds it on screen.
- P2 and P7 quote speech. A single narrator's voice carries no
  quotation marks, so scenes 9, 23 and 24 put the quoted words on
  screen as tiles or speech labels.
- Many numerals printed on the stills are never spoken (the 0.25 and
  the second row's 4 in `your-basket-picks-the-row`, the three tile
  numbers in `out-of-how-many`, four of Shannon's five widths). By the
  spec they stay off the screen, so the video shows less arithmetic
  than the stills do.
- P6 speaks 13 decimals in 67 words. Scene 21 shows at most five at
  once and scene 22 at most three, but the ear is crowded.

## Cast and prop map

Checked on disk: only `brand/illustrations/kit/` in the lane. Pieces
made for episodes 3 and 4 by the video generators were not looked at,
so "NEW" below means not in that folder.

| Piece | Kit file or NEW | Note |
| --- | --- | --- |
| The customers, two | NEW | people; scenes 6, 7, 27, 42 |
| The Shift Manager | NEW | a person in the store's cap, badge, clipboard; scenes 10, 23 |
| The line cook | NEW | a person in an apron with a tray of garlic bread; scene 10 |
| The head office analyst | NEW | a person; beside the dashboard, and at a desk in a video call window; scenes 11 to 24 |
| The Head Chef | `head-chef.svg` | the robot chef in cheese; scenes 35, 36, 50 |
| Kiosk | NEW | a standing screen at the counter: basket area, suggestion row, a menu view with a best sellers list |
| Basket and items | NEW, plus kit pizzas | large pepperoni (NEW topping set), garlic bread, cola, wings, tub of ice cream, a side with a blank price label |
| Tile | NEW | one drawing whose width is set per use; item, letter and word faces |
| Head office dashboard | NEW | a wall screen with bezel and glow; views: baskets counted, bought together, rows of shares, sorted list |
| Basket grid and struck basket | NEW | 20 small baskets, lit, plain, faint and struck through |
| Ruler from 0 to 1 | NEW | scenes 13, 23 |
| Video call window | NEW | on the wall screen; no handset anywhere |
| Order book | `order-book.svg` | page one and page two |
| Tally board | `tally-board.svg` | scenes 33 and 34 only |
| Pile row, halving ticks, log note | kit baskets, overlays | 20 baskets in one row; ticks where each halving ends; the note carries the minus |
| Order Wheel and temperature dial | NEW | scene 59 |
| Score cards | NEW | scribbled, no figure; scene 58 |
| Prep table, counter, back office | `prep-table.svg`, NEW | rooms |
| Dashed chalk outline | episode 3's if it exists, else NEW | scenes 51 to 54 |

Labels, name cards, numbers, brackets, arrows, speech labels, the
formula and the code lines are video overlays, not kit drawings.

## Pace

The rate is episode 3's planning rate, about 2.35 words a second. Counts
are mine, by splitting on spaces, one word per numeral, and are for the
Opus check.

| Part | Words | Seconds |
| --- | --- | --- |
| Intro N1 to N3 (17, 27, 20) | 64 | 27.2 |
| P1 and P2 (82, 68) | 150 | 63.8 |
| P3 to P8 (61 voiced of 64, 69, 84, 67, 72, 102) | 455 | 193.6 |
| P9 to P11 (76, 86, 102) | 264 | 112.2 |
| P12 | 53 | 22.6 |
| P13 to P16 (60, 96, 64, 89) | 309 | 131.5 |
| Recap R1 to R3 (14, 27, 14) | 55 | 23.4 |
| Tease T1 (45 voiced of P17's 51) | 45 | 19.1 |
| Spoken total | 1,395 | 592.8 |

The 17 panels add to 1,285 words; 1,276 of them are voiced.

Beats per panel, in words: P1 27, 23, 32; P2 12, 33, 23; P3 26, 23, 12;
P4 26, 22, 21; P5 29, 23, 32; P6 15, 33, 19; P7 17, 27, 28; P8 25, 30,
33, 14; P9 28, 18, 30; P10 16, 32, 28, 10; P11 33, 34, 35; P12 31, 22;
P13 21, 24, 15; P14 34, 31, 31; P15 24, 24, 16; P16 21, 30, 8, 30; P17
22, 23.

| Silence | Count | Seconds |
| --- | --- | --- |
| Title card | 1 | 5.0 |
| Joins, 0.8 each (after N1, N2, N3, P1, P2, P3, P5, P8, P9, P10, P13, P15) | 12 | 9.6 |
| Meets (customers 2.0, Shift Manager 2.0, line cook 1.5, analyst 2.0, Head Chef 2.0) | 5 | 9.5 |
| Holds (after P4, P7, P11, P12, P14 at 1.5; after P6 and P16 at 2.0; tease in 1.5, out 2.0) | 9 | 15.0 |
| Recap holds, 1.5 each | 3 | 4.5 |
| Silence total | 30 | 43.6 |

The build's speech check needs a quiet tail after every narration,
so each beat that would end with its segment takes a 0.25 s breath,
named `breath` in `script.py`; the breaths are outside these 30 rows.

Decimals and fractions take more words aloud than the one counted. My
estimate is about 97 extra words, about 41.3 s: P3 2, P4 5, P5 2, P6
31, P7 3, P8 5, P11 9, P12 13, P14 27.

Planned length: 579.6 + 43.6 + 41.3 = 664.5 s, about 11:05, before the
end card. The spoken forms of fix list 1 (fractions said as "out of",
"all divided by") are inside the 41.3 s estimate only roughly; the
first narration pass measures them. Target range 600 to 690 s. Episode
3 was planned at 723.4 s by this method and measured 657.07 s, so this
one may also come in under; the first narration pass measures the true
figure. If it runs over, the levers are the joins and the holds, never
the panel text.

## Fix list 1 applied

- 1: scene 23's ruler has bare end marks, no numeral.
- 2: R2 keeps "as long as what came before can happen at all"; 27
  words; recap 55 words, spoken total 1,362, planned length 664.5 s.
- 3: scenes 25, 36 and 57 each show one step that keeps every basket,
  and say the bar or the crumbs never grow.
- 4: scene 24 nests four boxes, 20, 10, 4, 1, and flies each tile to
  the box it is a share of.
- 5: every one of the 12 joins is marked in its scene (2, 3, 4, 7, 10,
  13, 19, 29, 32, 36, 44, 50), and the tease's hold in is marked in
  scene 58.
- 6: the two tags of scene 54 are 4 words each.
- 7: P8's spoken form is "six plus nothing, all divided by two".
- 8: N3 says token; scene 4 draws token tiles.
- 9: scene 50's row is edge to edge and fills exactly.
- 10: the four spoken fraction forms and the comma before each "times"
  are under "What a video cannot show or say as written".
- No approved panel word changed.

## NEW kit pieces needed

No words and no numerals inside any drawing.

1. Two customers, the Shift Manager, the line cook, the head office
   analyst (standing, and seated at a desk).
2. The kiosk, with its basket area, suggestion row and menu view.
3. The basket, and the items: large pepperoni, garlic bread, cola,
   wings, tub of ice cream, a side, a blank price label.
4. The tile, in item, letter and word faces, at any width.
5. The dashboard wall screen and its video call window.
6. The small basket in four states: lit, plain, faint, struck through.
7. The ruler from 0 to 1.
8. The clipboard.
9. The Order Wheel with the temperature dial.
10. The score card, scribbled.
11. The log note, and the dashed outline where episodes 3 and 4 do not
    already have it.
12. The item card, one size for every item, for scene 54.

## Fix list 2 applied

- 1: scene 21 writes 0.5 at the top of page one, then 0.2, then 0.05;
  scene 22 keeps the three tiles in its picture and its arrows point at
  the line above.
- 2: superseded by LLS-159.
- 3: scene 54 sets the two orders out as equal item cards, not sized
  tiles.
- 4: superseded by LLS-159.
- 5: superseded by LLS-159.
- 6: scene 27 shows "nothing" as a basket with no side added.
- 7: scene 31 shows the side with a blank price label and the 3 on
  scene 27's bar, never on the side. The price 6 is not spoken in P9,
  so it is not shown; the 3 is the scene's only numeral (corrected
  after the number check).
- No approved panel word changed; no spoken word count changed.

## Fix list 3 applied

- 1: scene 30 shows both chances as shares of the one grid of all the
  baskets, two highlighted groups and a tile for each, set one over the
  other; the rest of the grid fades from under both, so the viewer sees
  the whole cancel. No numeral.
- 2: "The viewer sees" now lists every object its motion moves, in all
  59 scenes. Scene 33 introduces the tally board, blank, with the tag
  THE TALLY BOARD, before scene 34 chalks on it.
- No approved panel word changed and no numeral was added.

## Fix list 4 applied, lows, fixed once

- 1: scene 11 shows the dashboard headed "baskets counted" from the
  first word, before the meet.
- 2: scene 16's hold keeps the one thinned pile; the basket rule now
  says a basket may slide and is never cut to a new place.
- 3: scene 41 drops the three tiles onto the names of the first line,
  tags `bread` and `cola` with their givens, and tags `nats` NATURAL
  UNITS.
- 4: the prop map and the screen rule say the tally board is in scenes
  33 and 34.
- No approved panel word changed and no numeral was added.

## Frame rules applied, round 1 (the first Gemini frame review)

The review of the first build's 177 check frames found 9 high and 4
medium findings and some lows. Each finding a test can see has one in
`tests/test_sequences_findings.py`, measured on what the real scene
draws; the rules that hold for every scene are in
`tests/test_sequences_frames.py`, which records the shapes a scene draws
(`tests/frames.py`) at the three moments `build final` pulls a frame.

- Every scene but the title card: no word runs outside the frame; nothing
  sits on a screen's bezel or crosses it; no label (keyword, tag, part
  card, name card, bubble) lies over another label, a word or a screen.
  The dashboard now hangs at y 90 so a keyword above it never touches its
  bezel, and a heading sits on its header strip.
- A times sign sits in the gap between two tiles, never on one (scenes 3,
  21, 31, 36, 40, 44, 45, 56).
- The four nested boxes of baskets end mid gap, so no box edge cuts a
  basket (scenes 24, 25, 57); the second box holds ten.
- A keyword or part card named in a row stays up until its scene ends
  (EQUAL CHANCES, OUT OF THE KITCHEN, REMEMBER); a tag clears before a
  part card comes.
- Scene 22 shows the three outlined tiles of scene 21, in its order and at
  its widths. Scene 24 seats the analyst in the call window. Scene 59
  draws the Order Wheel from the row's shares.
- No page of text is drawn half faded; a tile's word or picture stands
  beside it or on its face as the row says, never half hidden.
- No approved panel word changed and no numeral was added.

## Frame rules applied, round 4 (the fourth Gemini frame review)

Round 4 fixes whole classes across every scene, each measured in
`tests/test_sequences_round4.py` on what the real scene draws:

- Every share tile in every scene (the dashboard row of scene 18, the
  kiosk rows, the three rows of scene 21, the tiles on the clipboard and
  the nested boxes of scene 24, and the rows of scenes 3, 26, 30, 32, 43,
  44, 51 to 53) carries its item's picture, centred in its oval and
  inside the tile, at the tile's own share width. A tile is drawn as
  vector shapes (`K.tile`), so its border keeps one width at any tile
  width; no sprite is stretched. Scene 18's 0.4 sits on the garlic bread
  tile, left of its picture.
- A row has one tile per item it offers: scene 21's third row offers the
  three items left after the pizza and the garlic bread; an item in a
  basket is never offered on that kiosk's row (scene 2's row loses each
  item as it drops; scene 43's rows offer items other than the baskets
  its labels name).
- A silent part card (THE TRICK in scene 10, THE MATHS NAMES in scene 29,
  THE CATCH in scene 41) comes in only after the narration ends; the
  spoken openers (OUT OF THE KITCHEN, REMEMBER) start at 0. Scene 41's
  tags clear before THE CATCH.
- Scene 40: each "given" is centred under its upright bar. Scene 43: the
  grey connector runs from outside the dashboard's bezel to outside the
  kiosk's bezel.
- No approved panel word changed and no numeral was added.

## Rework LLS-159 applied

P11 reads the pile; spoken total 1,395 words; the measured length after
the build is 654.90 s.
