# Video flow plan: MATH 101 episode 7, And a Side Salad (Surprise)

LLS-141, reworked in LLS-140 for decision 47 item 5: the Order Wheel carries a
halving gauge on its stand. This plan was first drafted by Fable on 2026-12-19;
it is rewritten here for the gauge, the wedge laid from the pointer and the meal
read on episode 5's pile. Every sentence, number, count and placement is marked
for the Opus check; the maths is not this file's.

Governing rules: `episode-video-spec.md` ("Structure, in order", "Pace",
"Succinct on screen", "Fixed"); decision 47 item 5;
`courses/university/legend.md` rows "the Order Wheel", "the Surprise Meter"
(surprisal, read on a halving gauge fixed on the Order Wheel's stand, a teaching
instrument of ours), "the tally board", "the order book", "hatching" and "a
dashed chalk outline". The gauge is unsourced: every figure and scene that draws
it says it is our teaching instrument.

Panels are numbered P1 to P17 in `lecture.json` `/story` order: cold open P1 and
P2, the trick P3 to P12, the names P13 and P14, the formula P15, the catch P16,
next P17.

## How the 35 word limit is met

Each panel is cut into beats at sentence ends, every beat at most 35 words, and
one beat is one scene. A panel is still voiced as one take, word for word, so no
sentence is cut in the voice. P17, the season close, is voiced whole: "That
closes season 1. The season test is next." (9 words; `UNTOLD_LEAD` and
`UNTOLD_INSIDE` in `script.py` stay empty).

## New spoken text (all unapproved)

Intro, 3 sentences:

- **N1.** "Tonight's question: a caller asks for a side salad, the thinnest
  wedge on the wheel. How surprised should you be?" (20 words; unchanged)
- **N2.** "You will learn to turn a chance into a reading on the gauge, to find
  entropy, the surprise to expect, each surprise weighted by how often it comes,
  and to undo a surprise into perplexity." (35 words; the lesson in the gauge's
  words)
- **N3.** "It matters because a language model's loss at each step is this
  surprise, of the word that came." (18 words; P13's loss, one surprise to the
  word that came)

Recap, 3 lines, under the silent label REMEMBER:

- **R1.** "A chance becomes a reading on the gauge: the thinner the wedge, the
  more bits. That reading is the surprise." (20 words; P4 and the notes'
  takeaway)
- **R2.** "Entropy is the surprise to expect. When the agent scores with another
  row, the surprise to expect is cross entropy, and the extra surprise is the KL
  divergence." (28 words; P7, P8 and P9)
- **R3.** "Perplexity undoes the surprise into a count of equal wedges, in the
  unit that measured it: bits or natural units." (20 words; P11 and P12)

Closing, under the label THE SEASON TEST, which appears on the spoken word "test":

- **T1.** P17 whole, 9 words: "That closes season 1. The season test is next."

## Sequence

The pictures are drawn from the kit and from `scenes.py`; the figures in the
episode's `figures/` folder set the picture, the wheel matching
`spokes-make-the-wedges.svg`: each wedge filled hub to rim in its own colour, a
spoke on every seam, the pointer fixed at the top. Frame sizes are in scene
units, 1200 x 675.

Rules every row obeys:

- The number rule: a numeral shows only on the word that says it, and may stay
  while its object stays in frame inside the same panel. No exception.
- The unit rule: every log on screen names bits or natural units; a chance or a
  share names itself; a count of wedges says wedges. Two decimals for every in
  between log (0.41, 1.41, 2.41, 0.83, 1.32, 4.32); conversion factors keep four
  (0.6931).
- The gauge rule: marks at 1/32, 1/16, 1/8, 1/4 and 1/2 of a turn read 5, 4, 3,
  2 and 1 bits, the whole turn reads 0. A wedge is laid by turning the wheel by
  hand until a spoke is under the pointer; its far spoke ends at its share of
  360 degrees. Every frame that draws a wedge draws its spokes; every frame that
  draws the gauge draws the stand it is fixed on.
- The pile rule: the meal is read on episode 5's pile of 20 baskets, never on a
  wheel: halving ticks at 10, 5, 2.5, 1.25 and 0.625; the kept counts 10, 4 and
  1.
- The screen rule: the Order Taker's screen face shows a feeling and never a
  number, a wheel or a chart.
- Keywords are at most 4 words, one on screen at a time.

| # | From | Narration | The viewer sees | Motion, in order | For the check | Words, s |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | title | none | title card with the lesson line, lifting to the empty phone desk | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 0, 0.0 |
| 2 | new | N1 | desk monitor with the Order Wheel on its stand, the gauge round it, the salad the thinnest wedge; the desk phone with a speech label | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 3 | new | N2 | three labels in turn: CHANCE BECOMES A READING over a wedge laid on the gauge; THE SURPRISE TO EXPECT over a strip of laid wedges; A SURPRISE UNDONE over equal wedges filling the turn | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 35, 14.9 |
| 4 | new | N3 | WHY AI CARES; a row of word tiles, one outlined; the outlined tile's share laid as a wedge, its far spoke on the gauge side; THE LOSS | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 18, 7.7 |
| 5 | P1, `and-a-side-salad` | "Friday. You phone your town's Le Last Slice from the car. The chain's voice agent answers: the Order Taker. It takes your whole order." | the caller in a parked car, the shop front, the Order Taker at the phone desk; name cards | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 24, 10.2 |
| 6 | P1 | ""Anything on the side?" "And a side salad." It reads everything back, then takes your card." | speech labels for the order; the order read back on the desk monitor | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 16, 6.8 |
| 7 | P1 | "In the kitchen your ticket lands on the screen: one salad under a column of cookies. The line cook raises an eyebrow." | the kitchen screen, a column of cookies and one salad; the line cook, one eyebrow raised | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 22, 9.4 |
| 8 | P2, `your-word-sets-the-pointer` | "In our story, the Order Taker's guess for that side question is the Order Wheel, the chain's row: cookie about 0.665, dip about 0.245, salad about 0.090." | phone desk, the Order Taker, the monitor with the wheel and the gauge on its stand; a tag with each share | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 27, 11.5 |
| 9 | P2 | "Nobody spins it tonight: your word sets the pointer, in the thinnest wedge. The same row is now the agent's guess at the caller's answer." | nobody spins: the caller's word sets the pointer in the salad wedge; the agent's guess | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 25, 10.6 |
| 10 | P2 | "On the stand, just outside the rim, sits the Surprise Meter: a halving gauge, our teaching instrument." | the gauge draws on the stand; tag THE SURPRISE METER, our teaching instrument | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 17, 7.2 |
| 11 | P2 | "Lay the salad's wedge from the pointer, and the two marks its far spoke ends between are the surprise. How many bits? First we learn to count them." | the salad's wedge turned by hand until its spoke is under the pointer; its far spoke ends between the 1/8 and 1/16 marks, a question mark; COUNT THE BITS; part card THE TRICK | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 28, 11.9 |
| 12 | P3, `one-halving-one-bit` | "The gauge, as this episode draws it: marks at 1/2, 1/4, 1/8, 1/16 and 1/32 of a turn, reading 1, 2, 3, 4 and 5 bits, and the whole turn reading 0 bits." | the gauge draws mark by mark: 1/2, 1 bit; 1/4, 2 bits; on to 1/32, 5 bits; whole turn, 0 bits; tag: our teaching instrument | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 33, 14.0 |
| 13 | P3 | "A regular rings. His usual nearly fills the wheel, so its far spoke ends just short of the whole turn mark, back near the pointer: barely any surprise." | the regular; his usual nearly fills the wheel, its far spoke just short of the whole turn; tag BARELY ANY SURPRISE | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 28, 11.9 |
| 14 | P3 | "Then: "Delivery or collection?" Two equal wedges. Lay one from the pointer: its far spoke ends on the 1/2 mark, 1 bit." | delivery or collection; two equal wedges; one laid, its far spoke on the 1/2 mark, 1 bit | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 22, 9.4 |
| 15 | P3 | "A chance of 0.25: the far spoke ends on the 1/4 mark, 2 bits. A chance of 1/8: 3 bits. A certain answer fills the whole turn: 0 bits." | three wheels: chance 0.25 on the 1/4 mark, 2 bits; chance 1/8 on the 1/8 mark, 3 bits; a certain answer, the whole turn, 0 bits | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 29, 12.3 |
| 16 | P4, `the-reading-not-the-share` | "The Shift Manager fills in a surprise column. She copies in each wedge's share: salad about 0.090, cookie about 0.665. By her column the cookie is the bigger surprise." | the Shift Manager and her clipboard; her surprise column copies the shares; the cookie ringed | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 29, 12.3 |
| 17 | P4 | "The surprise is the reading on the gauge, not the share: thinner wedge, more bits." | her column struck; the cookie wedge laid, under a half turn; the salad wedge laid; keyword THINNER WEDGE, MORE BITS | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 15, 6.4 |
| 18 | P5, `three-sides-on-the-gauge` | "Which unit for your salad? Episode 4 counted two ways. Halvings are bits: 1 bit each. Shrinks by e, about 2.718, are natural units: 1 natural unit each. One bit is about 0.6931 natural units." | which unit: halvings are bits, 1 bit each; shrinks by e, 1 natural unit each; 1 bit is about 0.6931 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 35, 14.9 |
| 19 | P5 | "The formula, which comes later, gives the three sides in natural units. The cookie's surprise is about 0.41 natural units, the dip's about 1.41 natural units, the salad's about 2.41 natural units." | episode 6's promise: three laid wedges, each tagged in natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 32, 13.6 |
| 20 | P5 | "On the gauge the salad's far spoke ends between the 1/8 and 1/16 marks: between 3 and 4 bits." | the salad's far spoke between the 1/8 and 1/16 marks, 3 and 4 bits | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 19, 8.1 |
| 21 | P5 | "Episode 6 scored them 2, 1 and 0. The surprises differ by the score gaps: salad to cookie, exactly 2 natural units." | score cards 2, 1 and 0 with the three sides; a bracket, exactly 2 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 22, 9.4 |
| 22 | P6, `meal-on-the-pile` | "Surprises add. Take episode 5's meal on its pile of 20 baskets. A pepperoni, chance 0.5, keeps 10: 1 bit. Garlic bread, chance 0.4 after it, keeps 4 of those 10: about 1.32 bits." | keyword SURPRISES ADD; episode 5's pile of 20 baskets with a ruler of halving ticks; the pepperoni keeps 10, 1 bit; the garlic bread keeps 4, about 1.32 bits; no wheel | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 34, 14.5 |
| 23 | P6 | "A cola, chance 0.25 after both, keeps 1 of those 4: 2 bits. Each item starts from what the last left, so multiplying chances is adding bits. No new wheel is made for the meal." | the pile again: ticks at 10, 5, 2.5, 1.25 and 0.625; three brackets ending at 10, 4 and 1; 1 bit, about 1.32 bits, 2 bits; running share 0.5; keyword MULTIPLY CHANCES, ADD BITS; no new wheel | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 35, 14.9 |
| 24 | P6 | "Page one of the order book reads 0.05; page two reads about 4.32 bits. The 1 basket left lies between a sixteenth of the pile, 4 bits, and a thirty second, 5 bits." | the order book, page one 0.05, page two about 4.32 bits; the 1 basket between the 4 bit and 5 bit ticks; keyword MULTIPLY CHANCES, ADD BITS | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 33, 14.0 |
| 25 | P7, `the-surprise-to-expect` | "How much surprise should the side question bring? The Shift Manager adds the three surprises and divides by 3: about 1.41 natural units, a plain average." | the Shift Manager's clipboard; three surprise bars and the plain average, about 1.41 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 26, 11.1 |
| 26 | P7 | "Wrong for this row. The small cookie surprise comes most often. The Shift Manager writes each call's surprise in a tally column and keeps the running average." | WRONG FOR THIS ROW; a strip of laid wedges, the cookie most often | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 27, 11.5 |
| 27 | P7 | "When callers order the way the wheel's wedges say, the tally column's running average counts each surprise as often as its wedge is wide, and settles at about 0.83 natural units." | a strip of laid wedges; the running average settles at about 0.83 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 31, 13.2 |
| 28 | P7 | "That is the wheel's entropy: the surprise to expect. A certain wheel gives 0 natural units. For three sides, equal thirds give the most: about 1.099 natural units." | entropy at 0.83; a certain wheel 0 natural units; equal thirds about 1.099 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 28, 11.9 |
| 29 | P8, `the-chains-row-at-the-gym-shop` | "One agent answers every shop, trained on the chain's full menu. In our story it expects the chain's row everywhere." | one agent, the shop fronts, the chain's row everywhere | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 30 | P8 | "A second shop sits beside a gym. Its tally board of tickets shows each side a third of the time." | the second shop, the gym sign, the tally board of thirds | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 31 | P8 | "Each answer is still read on the chain's wedges, but here each surprise comes equally often. So the Shift Manager's plain average is right for this shop: about 1.41 natural units." | a strip of laid wedges, each side equally often; plain average about 1.41 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 31, 13.2 |
| 32 | P8 | "That is the cross entropy: callers follow one row, the agent scores with another." | CROSS ENTROPY: callers follow the tally board; the agent scores with the wheel | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 14, 6.0 |
| 33 | P9, `hatch-in-the-tally-column` | "An agent that expected thirds would average about 1.099 natural units here, the least any row can. Write both averages in the tally column." | the tally column: thirds about 1.099 natural units; the chain's row about 1.41 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 24, 10.2 |
| 34 | P9 | "The difference, about 0.309 natural units, worked from the unrounded averages, is hatched: the extra surprise the chain's row costs at this shop. That is the KL divergence." | hatch in the tally column, about 0.309 natural units; THE KL DIVERGENCE | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 28, 11.9 |
| 35 | P9 | "It shrinks to 0 natural units only when the rows match. The gauge brackets one wedge at a time; it has no length for this difference." | rows match: 0 natural units; the gauge has no length for this difference | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 26, 11.1 |
| 36 | P10, `swap-the-rows` | "Back at Friday's town shop the tickets follow the chain's row. Picture an agent that learned nothing and expects thirds." | Friday's town shop: the tickets, the faint agent that learned nothing | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 37 | P10 | "Thirds make every surprise the same, about 1.099 natural units, so it averages that whatever the callers order." | thirds: every surprise the same, about 1.099 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 18, 7.7 |
| 38 | P10 | "The real agent averages the wheel's entropy, about 0.83 natural units. The hatch here is about 0.266 natural units, worked from the unrounded values." | the real agent about 0.83 natural units; the hatch about 0.266 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 24, 10.2 |
| 39 | P10 | "The Shift Manager drew one hatch for both shops. But a hatch is measured from what the callers really do, scored by what the agent expects. Swap the two and its length changes." | two tally columns, the hatches compared; swap the rows and the lengths change | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 33, 14.0 |
| 40 | P11, `equal-wedges-fill-the-turn` | "How hard is the side question? As hard as guessing among how many equal wedges? Undo the average, doubling where the surprise counted a halving. The count of equal wedges starts at 1." | an empty wheel outline; keyword UNDO THE AVERAGE; the count of equal wedges starts at 1 | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 33, 14.0 |
| 41 | P11 | "In bits each bit undone doubles it: the 2 bits of a 0.25 chance undo to 2, then 4 equal wedges. In natural units each natural unit undone multiplies it by e." | 2 bits undo to 2, then 4 equal wedges; each natural unit undone times e | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 32, 13.6 |
| 42 | P11 | "The wheel's entropy, about 0.832 natural units, undoes to about 2.30 equal wedges: fewer than 3, because the cookie comes so often. Equal thirds undo to 3. That is perplexity." | the entropy undoes to about 2.30 equal wedges, fewer than 3; thirds undo to 3; PERPLEXITY | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 30, 12.8 |
| 43 | P11 | "On the wheel, 2 bits is the quarter turn mark: 4 equal wedges fill the turn. The entropy's wedge is about 0.435 of a turn; about 2.30 fill it." | the quarter turn mark: 4 equal wedges fill the turn; the entropy's wedge about 0.435 of a turn; about 2.30 fill it | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 29, 12.3 |
| 44 | P12, `undo-in-its-own-unit` | "Those 2 bits are about 1.386 natural units: the same surprise. Undone in its own unit, each gives 4 wedges." | 2 bits and about 1.39 natural units, the same surprise, each undone in its own unit to 4 wedges | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 45 | P12 | "The Shift Manager undoes the natural reading, about 1.386 natural units, as bits: about 2.61 wedges. Then the 2 bits, undone as natural units: about 7.39 wedges." | wrong unit: about 2.61 and about 7.39 wedges on the Shift Manager's clipboard | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 27, 11.5 |
| 46 | P12 | "Undo a surprise in the unit that measured it." | keyword ITS OWN UNIT; the right undoing beside the wrong | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 9, 3.8 |
| 47 | P13, `the-loss-is-the-surprise` | "Surprise is the log of one over the chance. Entropy comes from Shannon, in 1948." | THE NAMES; surprise is the log of one over the chance; Shannon, 1948; the salad wedge on the gauge, no number | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 15, 6.4 |
| 48 | P13 | "The Order Taker's speech recognition gives every possible next word a chance, from the sounds and the words so far. It trains on cross entropy." | the Order Taker, the sound line, word tiles with their chances | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 25, 10.6 |
| 49 | P13 | "At each step the row of what happened puts its whole share on the word that came, so the average is one surprise, of that word. That surprise is the loss." | one hot row: the word that came; the loss is that one surprise, its wedge laid on the gauge | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 31, 13.2 |
| 50 | P13 | "On our side wheel, not the recognizer's own row, the loss for salad is about 2.41 natural units." | our side wheel; the loss for salad about 2.41 natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 18, 7.7 |
| 51 | P14, `two-readings-kept-apart` | "Keep two readings apart. The salad's rarity, read on the gauge, is high. The recognizer's reading is its doubt." | TWO READINGS: rarity on the gauge, doubt on the ink track | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 19, 8.1 |
| 52 | P14 | "Its confidence in a transcript often rests on a log likelihood, a negative number; minus it is the surprise of what it heard." | log likelihood card; minus it is the surprise of what it heard | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 23, 9.8 |
| 53 | P14 | "Heard clearly, the salad's doubt is low, so it is not asked about. Only high doubt, on a crackly line, brings "Did you say salad?" Perplexity began in speech recognition too: IBM, 1977." | clear line: doubt low, not asked; crackly line: doubt high, Did you say salad?; IBM, 1977 | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 33, 14.0 |
| 54 | P14 | "A task with a vocabulary of 250 words had a perplexity of 7.74: as hard as about 8 equally likely words." | the vocabulary of 250 words, perplexity 7.74, about 8 equally likely words | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 21, 8.9 |
| 55 | P15, `surprise-to-formula` | "The formula, beside the code. One log turns a chance into its surprise." | the formula: one log turns a chance into its surprise; a small wheel and gauge | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 13, 5.5 |
| 56 | P15 | "The code takes a row of chances and returns the surprise to expect, a weighted sum." | the code beside the formula; a weighted sum | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 16, 6.8 |
| 57 | P15 | "The base of the log names the unit: 2 for bits, e for natural units." | the base of the log names the unit: 2 for bits, e for natural units | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 15, 6.4 |
| 58 | P16, `where-the-picture-stops` | "Out of the kitchen." | OUT OF THE KITCHEN; a dashed chalk outline | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 4, 1.7 |
| 59 | P16 | "Real: chains let a voice agent take the whole order and the card, the ticket reaches the kitchen, and one agent, trained on the chain's full menu, can serve a whole chain." | REAL: the phone, the kitchen screen, the shop, the agent | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 32, 13.6 |
| 60 | P16 | "Made up: the wheel as the agent's guess for sides, the agent that learned nothing, the thirds, both shops, the regular, your car, the crackly line and the Shift Manager's mistakes." | MADE UP: the wheel with its gauge, the agent that learned nothing, thirds, both shops, the regular, the car, the crackly line, the Shift Manager | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 31, 13.2 |
| 61 | P16 | "The Surprise Meter and its gauge are our measuring props. A real recognizer weighs far more than one wheel." | the made up group settled; the real picture beside it; the gauge as our measuring prop; the recognizer | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 19, 8.1 |
| 62 | new, `the-reading-not-the-share` | R1 | REMEMBER; the cookie and salad wedges laid on the gauge; SURPRISE; no numeral | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 63 | new, `hatch-in-the-tally-column` | R2 | REMEMBER; a strip of laid wedges; entropy; the agent scores with another row; cross entropy; the hatch in the tally column | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 28, 11.9 |
| 64 | new, `undo-in-its-own-unit` | R3 | REMEMBER; equal wedges fill the turn, in bits or natural units; PERPLEXITY | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 20, 8.5 |
| 65 | P17 | "That closes season 1. The season test is next." | THE SEASON TEST on the word "test"; the Order Wheel with its gauge at rest and a closed order book beside it | each label and numeral on the spoken word that says it | numerals only after they are spoken; every log names bits or natural units | 9, 3.8 |

## Judgment calls for the review

- Panel 6 was recut to 100 words so its three beats are 34, 35 and 33; scene 22
  is the pile, the pepperoni and the garlic bread, scene 23 the cola and the
  rule, scene 24 the order book and the last basket.
- Panels 2, 5 and 11 are cut so that every beat is at most 35 words; their
  scenes follow the beats: scene 10 draws the gauge on the stand, scene 11 lays
  the salad wedge; scenes 18 to 21 take the unit, the three sides, the salad on
  the gauge and the score cards; scenes 40 to 43 take the count, the bits
  undone, the entropy undone and the quarter turn.
- N3 now reads "is this surprise, of the word that came"; the live text used a
  word the rework retires.
- The doubt marker is the old doubt pointer under a new name, for the same
  reason.
- Scene 23 shows the running share 0.5 and scene 24 the running share 0.05, each
  as it is spoken; 0.2 is never spoken in the story, so it is not drawn.

## What a video cannot show or say as written

- Every decimal is said digit by digit, with its closing zero: "0.090" is "zero
  point zero nine zero", "2.30" is "two point three zero", "1.32" is "one point
  three two". The whole parts are 0, 1, 2, 4 and 7.
- The fractions 1/2, 1/4, 1/8, 1/16 and 1/32 are "one half", "one quarter", "one
  eighth", "one sixteenth" and "one thirty second".
- The letter e is said as its name with a short pause after it; "KL" is two
  letters; 1948 and 1977 are years; 250 is "two hundred and fifty"; IBM is three
  letters; "2, 1 and 0" takes a comma pause after the 2 and the 1; "0 bits" and
  "0 natural units" are "zero bits" and "zero natural units"; "minus it" runs
  together.

## Cast and prop map

| Piece | Kit piece or new | Note |
| --- | --- | --- |
| The Order Taker | new, three faces | scenes 5, 6, 8, 29, 38, 48, 53 |
| The Order Wheel | drawn in `scenes.py` | filled wedges, spokes on the seams, fixed pointer from `wheel-pointer` |
| The halving gauge | new `halving-gauge` | a ring of six tomato marks on the stand; the stand is drawn lines |
| The pile of baskets | new `pile-row` | 20 baskets in one row, edge to edge |
| The doubt marker, the doubt track | new | scenes 51 to 53 |
| Sides, the meal | episode 6 and 5 item pieces | in wedges, on cards and on the pile |
| The caller, the car, the phone desk, the desk phone, the monitor, the kitchen screen, the line cook | new | scenes 2, 5 to 9 |
| The sound line, the shop front, the gym sign, the counter card | new | scenes 29, 30, 40 to 43, 48, 53 |
| Hatch, tally board, order book, score card, dashed chalk outline | earlier kit pieces | the hatch only in the tally column, scenes 34, 35, 38, 39 and 63 |

## Pace

The planning rate is about 2.35 words a second. The spoken total is 1539 words;
the first narration pass measures the true length, and `DURATION_RANGE` in
`script.py` follows it.

Beats per panel, in words: P1 24, 16, 22; P2 27, 25, 17, 28; P3 33, 28, 22, 29;
P4 29, 15; P5 35, 32, 19, 22; P6 34, 35, 33; P7 26, 27, 31, 28; P8 20, 20, 31,
14; P9 24, 28, 26; P10 20, 18, 24, 33; P11 33, 32, 30, 29; P12 20, 27, 9; P13
15, 25, 31, 18; P14 19, 23, 33, 21; P15 13, 16, 15; P16 4, 32, 31, 19; P17 9.

| Silence | Kind | Count | Seconds |
| --- | --- | --- | --- |
| Title card | title | 1 | 5.0 |
| Joins, 0.6 each (after N1, N2, N3, P1, P3, P4, P5, P6, P8, P10, P13, P15) | join | 12 | 7.2 |
| Meets, 1.5 each (caller, Order Taker, line cook, regular, Shift Manager) | meet | 5 | 7.5 |
| Holds (after P2, P7, P9, P11, P12, P14 at 1.5; after P16 at 2.0; tease in 1.0, out 1.5) | hold | 9 | 13.5 |
| Recap holds, 1.0 each | recap | 3 | 3.0 |
| Silence total | | 30 | 36.2 |

The joins are marked in scenes 2, 3, 4, 7, 15, 17, 21, 24, 32, 39, 50 and 57;
the holds in scenes 11, 28, 35, 43, 46, 54, 61 and twice in 65; the meets in
scenes 5 (two), 7, 13 and 16. Breaths, outside those 30 rows: a beat cut from
the middle of a panel takes 0.25 s of silence after it.

The second fix list added 13 spoken words (N2 from 25 to 32, R2 from 22 to 28),
about 5.5 s. To stay inside the range, 4.9 s of silence came out: the 12 joins
went from 0.8 s to 0.6 s, the 3 recap holds from 1.5 s to 1.0 s, and the tease
holds from 1.5 s and 2.0 s to 1.0 s and 1.5 s. The holds on the panels' reveals
and the meets are untouched.

## New kit pieces needed

No words and no numerals inside any drawing.

1. The Order Taker, with three faces (listening, sure, unsure); the agent that
   learned nothing is the same piece at low opacity (0.35).
2. The halving gauge: a ring of marks for the stand, no numerals.
3. The pile row: 20 baskets as episode 5 draws them, no numerals.
4. The doubt marker and its bare track.
5. The parked car, a seated caller and a phone for the regular's hand.
6. The phone desk, the desk phone and the desk monitor.
7. The kitchen screen and the line cook's raised eyebrow face.
8. The sound line, clean and jagged.
9. The shop front with a small monitor, and the gym's sign.
10. The counter card, for scenes 40 to 43 only.
