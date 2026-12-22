# Video flow plan: MATH 101 episode 6, Softmax and temperature

LLS-160. The Order Wheel is built from strips of rim. The founder
approved the story. All 24 figures are drawn. This plan follows those
figures.

Governing rules: `episode-video-spec.md`; decision-47 item 4; the
Order Wheel row of `courses/university/legend.md`. Always write "the
temperature dial" in full. Every in between log is two decimals: 2.41,
1.41 and 0.41.

Panels are numbered P1 to P17 in `lecture.json` `/story` order.

## How the 35 word limit is met

Each panel is cut into beats at sentence ends, every beat at most 35
words, and one beat is one scene. P17's last sentence is 45 words, so
it is cut at the colon. The 17 panels and the new spoken text make 61
scenes.

P17 opens "Next:" and asks "How surprised should you be?". Those words
are not voiced. The question sits in the middle of the panel.

## New spoken text (all unapproved)

Intro, 3 sentences:

- **N1.** "Tonight's question: a model scores every item with any number
  at all. How do scores become shares that fill one row?" (21 words)
- **N2.** "You will learn how scores become strips of rim, why only the gaps
  count, and how the temperature dial flattens or sharpens the wheel." (24
  words)
- **N3.** "It matters because a language model turns scores into
  chances for each next token this way, and the temperature setting on
  an AI tool is this temperature dial." (28 words)

Recap, 3 lines, under the silent label REMEMBER:

- **R1.** "Softmax is two moves: e to each score makes a strip of rim, then spokes
  from the seams make the wedges." (21 words)
- **R2.** "Adding the same number to every score changes no share. Only
  the gaps count." (14 words)
- **R3.** "The temperature dial divides every score first: above 1 the wheel is
  flatter, below 1 it is sharper, and the order never changes." (23 words)

Closing, under the label COMING UP IN EPISODE 7:

- **T1.** P17 without "Next:" and without its question.

Name card tags: THE CUSTOMER, about to pay; THE HEAD CHEF, the
brilliant superstar; THE SHIFT MANAGER, tries the obvious rule; THE
MENU DEVELOPER, wants her salad seen; THE HEAD OFFICE ANALYST, turns
the temperature dial.

## Sequence

Stills are in the episode's `figures/` folder and set the layout. No
phone is drawn.

Rules every row below obeys:

- The number rule: a numeral shows only on the word that says it, and
  may stay inside the same panel. A score that is not spoken shows as
  point marks on its card, never as a numeral.
- The one piece rule: an item keeps one colour as strip, tile and
  wedge. Each wedge is filled hub to rim in that strip colour.
- The strip rule: a strip is as long as 10 cm times e for each score
  point. Length on screen is linear in centimetres.
- The ring rule: strips join end to end into a ring. Joining does no
  dividing. Spokes run from the seams to the hub. A wedge's width is
  its strip's length along the rim.
- The row rule: tiles edge to edge, each its share of the row, filling
  the frame exactly.
- The wheel rule: wedges from the shares, pictures outside the rim,
  share inside its wedge, and the temperature dial drawn only by
  wheel(), so it is never apart from the wheel. The wheel has no crust
  and no topping.
- The screen rule: chalk only on the dashed outline. Hatching only past
  a strip a format cannot hold.
- Keywords are at most 4 words, one on screen at a time.

A "meet" is a silent hold spliced into the take at the point named,
with a name card; nobody appears before their card.

### Opening

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 1 | title | none | title card: MATH 101, episode 6; One Last Offer; lesson line; then the shop counter | held about 5 s; the card lifts to the shop counter | episode 6 |
| 2 | new | N1 | three item pictures, a scribbled score card over each, an empty row frame, a plain arrow | cards scribble one at a time; arrow toward the frame; join | none shown |
| 3 | new | N2 | three labels over small pictures: STRIPS OF RIM over strips and a ring; ONLY THE GAPS COUNT over three strips with equal gaps; THE TEMPERATURE DIAL over a small Order Wheel | strips join into a ring; gaps stay; the temperature dial turns and the wheel flattens then sharpens; join | the temperature dial is on its wheel |
| 4 | new | N3 | the sentence two large with one empty slot; scribbled cards; one row of word tiles; the Order Wheel with its temperature dial; WHY AI CARES | cards become the row; the temperature dial turns; one spin; the token drops into the slot; join | no numeral |

### Cold open, P1 and P2

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 5 | P1, `one-last-offer` | "You have seen this card. At a Le Last Slice kiosk a customer opens the basket to check out, and a card slides up over it: One last thing. Add a cookie?" | the offer card alone; then the kiosk; meet the customer after card.; the card slides up | card alone; kiosk; customer taps; card slides up; words light | no numeral |
| 6 | P1 | "Big pizza chains put one more offer there, just before you pay. The card has one slot. Tonight three items want it: a cookie, a dip and a new salad." | kiosk close up; one slot; cookie, dip and salad try it in turn; ONE SLOT | card pulses; slot lights; items try the slot | fact last-offer-before-paying |
| 7 | P1 | "Across many customers the showings are shared out. Draw the shares as tiles and they fill one row, edge to edge." | customers pass; one item each; the row under the kiosk; ONE SLOT, ONE ROW | showings land on tiles; dividers drift; join | no numeral |
| 8 | P2, `a-score-is-not-a-share` | "Who sets the shares? The Head Chef, our model, writes a score card for each item, as a real chain can let a model choose what to offer. Cookie 2, dip 1, salad 0." | meet the Head Chef; three blank cards; one item to the small kiosk; 2, 1, 0 | cards written; 2, 1, 0 on their words | 2, 1, 0 |
| 9 | P2 | "The Shift Manager divides each score by the total, 3: two thirds, one third and nothing. The salad never shows." | meet the Shift Manager; total 3; her row has no salad tile; NEVER SHOWS | she writes 3; two thirds, one third; salad outside | 3 |
| 10 | P2 | "Tomorrow's cards read 0, minus 1 and minus 2: the same order. Her rule now gives the cookie nothing and the salad two thirds. Upside down. A score is not a share." | tomorrow's cards; her second row; UPSIDE DOWN; NOT A SHARE; THE TRICK | tomorrow written; second row; join; THE TRICK | 0, minus 1, minus 2 |

### The trick, P3 to P10

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 11 | P3, `score-to-a-strip` | "First, turn each score into a size. Every item starts with a strip of rim 10 cm long; any length would do." | three score cards; three start strips of 10 cm; the Head Chef | cards; each item gets a 10 cm strip; 10 on its word | 10 |
| 12 | P3 | "Each point on its score card multiplies the strip by e, about 2.718. A score of 0 leaves the strip as it is. A point below 0 is one cut by e." | a strip growing by e for each point; a cut by e for a point below 0; 2.718 | times e on its words; 2.718; a cut shortens the strip | 2.718, 0 |
| 13 | P3 | "Salad, 0: the strip stays 10 cm. Dip, 1: 27.2 cm. Cookie, 2: 73.9 cm." | finished strips: salad 10 cm, dip 27.2 cm, cookie 73.9 cm | each length on its word; join | 0, 10, 1, 27.2, 2, 73.9 |
| 14 | P4, `strips-of-rim` | "Now the numbers. The salad's strip is 10 cm. The dip's is 10 times e, 27.2 cm." | the three lengths again: 10 cm, 27.2 cm | salad 10; dip 10 times e, 27.2 | 10, 27.2 |
| 15 | P4 | "The cookie's is 10 times e times e, 73.9 cm. Tomorrow's minus 2 is two cuts by e: 10 divided by e twice, 1.35 cm." | cookie 73.9 cm; tomorrow 1.35 cm after two cuts by e | 73.9; two cuts; 1.35 | 73.9, 1.35 |
| 16 | P4 | "Small, but still above zero. Dividing by e shortens a strip and never reaches zero. Every score gets a strip longer than zero." | a strip shortened by cuts of e, still there; STILL ABOVE ZERO | cuts shorten the strip; it never goes; join | no numeral of 0 |
| 17 | P5, `strips-joined-into-a-ring` | "The strips are not chances yet. Lay them end to end and join them into a ring: that ring is the rim, 111.1 cm around. Joining makes one whole; it does no dividing." | strips end to end; join into a ring; rim 111.1 cm; joining does no dividing | end to end; ring; 111.1; note no dividing | 111.1 |
| 18 | P5 | "Set the ring on its stand and mark the hub at its centre. From each of the three seams, where two strips meet, draw a straight spoke to the hub." | the ring on its stand; hub; three spokes from the seams | stand; hub; spokes | no numeral |
| 19 | P5 | "The spokes cut the face into three pieces. Each piece is a wedge: two spokes with one item's strip as its outer edge." | three wedges; each wedge two spokes and one strip of rim | spokes cut the face; wedges fill hub to rim | no numeral |
| 20 | P5 | "A wedge's width is the length of its strip along the rim, never its reach from the hub." | wedge width as strip length along the rim, never reach from the hub | a strip lights along the rim; hold | no numeral |
| 21 | P6, `spokes-make-the-wedges` | "One customer sees one item. The pointer is fixed on the stand. A fair spin stops with any centimetre of rim under the pointer as readily as any other." | pointer on the stand; one spin; any centimetre of rim equally likely | pointer; spin; THE ORDER WHEEL | no numeral |
| 22 | P6 | "The cookie's strip is 73.9 of the 111.1 cm, so its wedge takes 0.665 of the turn, about two thirds of the way round." | cookie strip 73.9 of 111.1; wedge 0.665 of the turn | 73.9, 111.1, 0.665 on their words; share inside the wedge | 73.9, 111.1, 0.665 |
| 23 | P6 | "The dip's share is 0.245 and the salad's is 0.090. Those shares are the chances. Why not always show the cookie?" | dip 0.245; salad 0.090; those shares are the chances; why not always the cookie | shares inside their wedges; kiosks | 0.245, 0.090 |
| 24 | P6 | "Because an item never shown is an item nobody learns about. That idea comes from research on recommendation systems, not from a pizza chain. Our shop borrows it." | never shown, never learned; research, not a chain; our shop borrows it | salad unseen then shown; tags; join | no numeral |
| 25 | P7, `friday-same-wedges` | "Friday. The crowd wants more of everything, so every card reads 5 higher: 7, 6 and 5." | FRIDAY; crowd; clips of 5; cards 7, 6 and 5 | clips; cards turn; pictures sit on their cards | 5, 7, 6, 5 |
| 26 | P7 | "Every strip grows by the same factor, e five times over: about 148 times, and the rim with it, to about 165 m around, a wheel no counter holds." | strips about 148 times longer; rim about 165 m; same wedges | strips grow; wheel too big for the counter; same turns | 148, 165 |
| 27 | P7 | "The spokes still fall at the same shares of the turn: 0.665, 0.245 and 0.090." | spokes at the same shares 0.665, 0.245, 0.090 | same wheel; shares on their words | 0.665, 0.245, 0.090 |
| 28 | P7 | "Tomorrow's 0, minus 1 and minus 2 give the same shares. Adding the same number to every score changes no share. Only the gaps between scores count." | tomorrow 0, minus 1, minus 2; same shares; only the gaps count | tomorrow cards; same wedges; ONLY THE GAPS COUNT; join | 0, minus 1, minus 2 |
| 29 | P8, `strips-the-scale-cannot-hold` | "Suppose the cards read 1000, 999 and 998. A computer holds each length as a number on a scale like episode 3's, and a number that big reads over." | cards 1000, 999, 998; strips a format cannot hold; episode 3's scale reads over; hatch; EPISODE 3 | cards; long strips; scale over; hatch | 1000, 999, 998, 3 |
| 30 | P8 | "So take the top score off all three first. They read 0, minus 1 and minus 2. The strips are 10 cm, 3.68 cm and 1.35 cm, and the wedges are the same." | take 1000 off; 0, minus 1, minus 2; strips 10, 3.68, 1.35 cm; same wedges | scores drop; short strips; same wheel | 0, minus 1, minus 2, 10, 3.68, 1.35 |
| 31 | P8 | "Computers work softmax out this way. At the other end, a 32 bit format reads 0 when a score is far enough below the top, though in the maths no strip has length zero." | 32 bit format reads 0; maths strip still there | scale reads 0; faint strip remains; hold | 32, 0 |
| 32 | P9, `the-temperature-dial-divides` | "The menu developer wants her new salad seen. "Give the new one a go." She turns the temperature dial on the wheel to 2." | meet the menu developer; GIVE THE NEW ONE A GO; temperature dial to 2 | meet; speech; dial turns to 2 | 2 |
| 33 | P9 | "The temperature dial divides every score by 2. The cards act as 1, 0.5 and 0." | temperature dial divides every score by 2; cards act as 1, 0.5 and 0 | notes divided by 2; 1, 0.5, 0 | 2, 1, 0.5, 0 |
| 34 | P9 | "The strips are closer in length, so the wedges are closer in width, and the shares are 0.506, 0.307 and 0.186. A flatter wheel. The salad shows more often." | strips closer; wedges 0.506, 0.307, 0.186; flatter wheel; salad more often | strips; shares; flatter wheel; join | 0.506, 0.307, 0.186 |
| 35 | P10, `temperature-dial-below-one` | "The head office analyst turns the temperature dial to 0.5. Dividing by a half doubles every score: 4, 2 and 0." | meet the analyst; temperature dial to 0.5; scores 4, 2 and 0 | meet; dial; 4, 2, 0 | 0.5, 4, 2, 0 |
| 36 | P10 | "The strips are further apart in length, so the shares are 0.867, 0.117 and 0.016. A sharper wheel. Adding kept the gaps; dividing changes them." | strips further apart; 0.867, 0.117, 0.016; sharper wheel | shares; sliver still there | 0.867, 0.117, 0.016 |
| 37 | P10 | "The order never changes: the cookie leads at every setting. At 100 the three get about a third each. The number on the temperature dial is called the temperature." | gaps kept then changed; cookie leads; 100 about a third each; TEMPERATURE | wheel and rows; 100; TEMPERATURE tag and pin; hold | 100 |

### The names, P11 and P12

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 38 | P11, `next-token-on-the-wheel` | "The names. The scores are logits. A strip of rim for each score, joined into a ring with spokes from the seams that make the wedges, is softmax, named by John Bridle in 1989." | THE NAMES; LOGITS; strips, ring, wedges; SOFTMAX; JOHN BRIDLE, 1989 | tags; year on its word | 1989 |
| 39 | P11 | "A language model does this for words. It scores every possible next token, softmax turns the scores into chances for one next choice, and one spin picks the token. Then it scores again." | language model; cards; word row; one spin; token rides back | as the still for P11 | no numeral |
| 40 | P11 | "Temperature is the temperature dial: low keeps to the likeliest token, high lets the others in." | temperature is the temperature dial; low and high; one spin each | dial low then high; join | no numeral |
| 41 | P12, `log-of-a-share` | "And the log undoes the e. Each share is its strip out of the rim. The rim is 11.1 times the salad's strip, or 11.107 before rounding." | log undoes e; each share is its strip out of the rim | strips and rim; THE LOG UNDOES E | no numeral |
| 42 | P12 | "So the salad's share is 1 over 11.107, and its natural log is minus the natural log of 11.107, about minus 2.41." | rim 11.107 start strips; log of 11.107 about 2.41 | 11.107; 2.41 | 11.107, 2.41 |
| 43 | P12 | "The natural logs of the three shares are about minus 0.41, minus 1.41 and minus 2.41, still exactly 1 apart, like the scores. Episode 7 builds on this." | logs minus 0.41, minus 1.41, minus 2.41; 1 apart | three logs; brackets 1 apart; hold | 0.41, 1.41, 2.41, 1 |

### The formula, P13

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 44 | P13, `strips-and-wedges-to-formula` | "Softmax in one line: the share of an item is e to its score, divided by the total of e to every score. With the temperature dial, divide each score by the temperature first." | formula from strips and wedges; temperature dial divides first | formula builds; T on the temperature dial | no numeral |
| 45 | P13 | "In code: three scores in, three shares out, 0.665, 0.245 and 0.090, adding to 1." | IN CODE; 0.665, 0.245, 0.090; adding to 1 | code line; row; hold | 0.665, 0.245, 0.090, 1 |

### The catch, P14 to P16

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 46 | P14, `the-temperature-dial-has-no-zero` | "The catch. Turn the temperature dial to 0 and you divide by zero: no row at all. Near 0 is fine. At 0.1 the cookie holds about 0.99995 of the turn." | THE CATCH; temperature dial to 0; no row; at 0.1 about 0.99995 | dial to the gap; row gone; 0.1; 0.99995 | 0, 0.1, 0.99995 |
| 47 | P14 | "Two cards tied at the top, 2, 2 and 0, never hand the wheel to one: near 0 they hold about 0.5 each." | tied cards 2, 2 and 0; about 0.5 each; sliver | cards; row sharpens; sliver stays | 2, 2, 0, 0.5 |
| 48 | P14 | "And the Shift Manager multiplies by the temperature dial where she should divide. Her rows for 2 and 0.5 come out swapped." | Shift Manager multiplies by the temperature dial; rows swapped | times sign; swapped rows; DIVIDE, NEVER MULTIPLY; hold | 2, 0.5 |
| 49 | P15, `two-buttons-on-the-wheel` | "Now the card's own two buttons. Will this customer tap Add or No thanks? Add scores 2. No thanks is fixed at 0." | two buttons; Add scores 2; No thanks fixed at 0 | buttons; cards; pin | 2, 0 |
| 50 | P15 | "The strips are 73.9 cm and 10 cm. Join them into a ring and draw a spoke from each seam: two wedges. Add takes 0.881 of the turn and No thanks takes 0.119." | strips 73.9 cm and 10 cm; two wedges; 0.881 and 0.119 | strips; ring; two wedges; shares | 73.9, 10, 0.881, 0.119 |
| 51 | P15 | "Cards reading 5 and 3 give the same wedges, since only the gap counts. Equal cards give 0.5 each." | cards 5 and 3 same wedges; equal cards 0.5 each | same gap; half and half | 5, 3, 0.5 |
| 52 | P15 | "That 0.881 has a name, the sigmoid of 2: softmax with two options, the curve logistic regression uses for yes or no." | 0.881 is the sigmoid of 2; two options; logistic regression | tags; join | 0.881, 2 |
| 53 | P16, `where-the-wheel-stops` | "Out of the kitchen. Le Last Slice, its three items, their scores, the Friday 5, the strips of rim, the spin, the menu developer and the temperature dial at head office are made up." | OUT OF THE KITCHEN; made up outline: strips of rim, temperature dial | outlines join; MADE UP | 5 |
| 54 | P16 | "Real: chains do put one last offer before you pay, and a model can pick it; a delivery platform scores every item on a menu." | REAL: last offer; a model can pick it; a platform scores a menu | three picture tags | no numeral |
| 55 | P16 | "Showing a lower score on purpose, to learn, and softmax with a temperature for it, come from research on learning systems." | research on learning systems; wheel on a narrow wedge | fourth tag; hold | no numeral |

### Recap and coming up

| # | From | Narration | The viewer sees | Motion, in order | For the check |
| --- | --- | --- | --- | --- | --- |
| 56 | new, `strips-joined-into-a-ring` | R1 | REMEMBER; strips of rim, ring, wedges | strips join; spokes; hold 1.5 s | none shown |
| 57 | new, `friday-same-wedges` | R2 | REMEMBER; gaps on the rim; row unchanged | strips shift together; gaps stay; hold 1.5 s | none shown |
| 58 | new, `temperature-dial-below-one` | R3 | REMEMBER; the temperature dial at 1; wheel flattens and sharpens | 1 on its word; flatten; sharpen; hold 1.5 s | 1 |
| 59 | P17, `next-the-salad-wedge` | "The wheel stops on the salad. It held only 0.090 of the turn." | COMING UP IN EPISODE 7; wheel stops on the salad; 0.090 of the turn | hold 1.5 s; spin; salad; 0.090 | 7, 0.090 |
| 60 | P17 | "Episode 7, Surprise: lay the salad's wedge from the pointer against a gauge of marks on the stand, and the two marks its far spoke ends between are the surprise:" | Episode 7 Surprise; salad wedge laid from the pointer | SURPRISE; wedge from the pointer | 7 |
| 61 | P17 | "for the salad, between 3 and 4 bits, which is about 2.41 natural units; for the cookie, under 1 bit, about 0.41 natural units." | salad between 3 and 4 bits, about 2.41; cookie under 1 bit, about 0.41; end card | marks; 2.41; 0.41; hold; end card | 3, 4, 2.41, 1, 0.41 |

## Judgment calls for the review

- P5, P6, P7 and P17 cannot keep the old beat counts under the 35 word
  limit, so the plan has 61 scenes. Keep scene content is preserved
  under the new ids.
- The wheel matches the figures: each wedge filled hub to rim in its
  strip colour, spokes from the seams, share inside its wedge.

## What a video cannot show or say as written

- P17's "Next:" and its question.
- The letter e is said as its name, with a short pause after it.
- Decimals are said digit by digit, with the closing zero.
- "1989" is a year: nineteen eighty nine.
- "2, 2 and 0" keeps each card as its own token.
- Three decimals in a row take a comma pause.

## Cast and prop map

Customers, the Shift Manager, the Head Chef, the seated analyst, the
menu developer, the kiosk, the offer card, the items, the score card,
its clip and pin, the row frame and tiles, the Order Wheel, its
pointer, the temperature dial, the wall screen, the weighing scale.

## Pace

| Part | Words |
| --- | --- |
| Intro N1 to N3 | 73 |
| P1 and P2 | 169 |
| P3 to P10 | 668 |
| P11 and P12 | 160 |
| P13 | 49 |
| P14 to P16 | 253 |
| Recap R1 to R3 | 58 |
| Tease T1 | 67 |
| Spoken total | 1497 |

Beats per panel, in words: P1 32, 30, 21; P2 34, 20, 32; P3 22, 32, 15;
P4 17, 25, 23; P5 33, 30, 23, 18; P6 29, 24, 21, 28; P7 17, 29, 15, 27;
P8 29, 33, 34; P9 24, 16, 29; P10 21, 25, 29; P11 34, 33, 16; P12 27,
22, 28; P13 34, 15; P14 31, 23, 22; P15 23, 33, 19, 22; P16 34, 25, 21;
P17 13, 30, 24.

| Silence | Count | Seconds |
| --- | --- | --- |
| Title card | 1 | 5.0 |
| Joins, 0.8 each | 12 | 9.6 |
| Meets, 2.0 each | 5 | 10.0 |
| Holds | 9 | 14.5 |
| Recap holds, 1.5 each | 3 | 4.5 |
| Silence total | 30 | 43.6 |

The joins sit in scenes 2, 3, 4, 7, 10, 13, 16, 24, 28, 34, 40 and 52;
the holds in scenes 20, 31, 37, 43, 45, 48, 55, 59 and 61.

## NEW kit pieces needed

No words and no numerals inside any drawing.

1. The customer, the Shift Manager, the menu developer, and the head
   office analyst seated at a desk.
2. The kiosk, with its basket page and pay button.
3. The offer card, with one slot and two buttons.
4. The items: a cookie, a dip, a salad.
5. The score card, blank; its clip and its pin.
6. A strip of rim, at any length, in the item colour.
7. The ring, the spoke and the stand of the Order Wheel.
8. The tile and the row frame, at any width.
9. The Order Wheel, drawn from a list of shares, with its pointer, and
   the temperature dial with a bare scale and a gap at its low end.
10. The hatch past a strip a format cannot hold, and the weighing scale.
11. The wall screen behind the analyst's desk.

## Fix list

The dated notes of the first build stay here as history. They named
the retired devices of that build. This rework does not follow them.
