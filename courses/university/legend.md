# University legend

One kitchen object, one meaning, for the whole university. Every course
appends its new objects here; no course may reuse an object for a second
meaning unless the story announces the change. The "Never means" column
names the tempting second meaning that is forbidden, and every new
picture in any course is checked against it.

Founder ruling 2026-11-30: the first 57 rows of this table, before any
retirement, were the legend of the Essential Maths
[story bible](../essential-maths/docs/story-bible.md),
promoted so that every course shares it; the rows after them are the
objects of AI Engineering. The bible keeps its notes on colour and on where a
meaning changes on purpose; a row that says "see below" points to the bible's
section "Where a meaning changes on purpose"
([story-bible.md](../essential-maths/docs/story-bible.md)).

In "First seen", a bare number such as 1.2 is an Essential Maths episode;
a course code such as LANG 203 is an AI Engineering course, and a section
number names a section of
[curriculum-design.md](../ai-engineering/docs/curriculum-design.md),
where the AI Engineering courses and their objects are designed. The
colours of the AI Engineering objects are set when their courses are
drafted.

| Object | Means | Never means | First seen | Colour or mark |
| --- | --- | --- | --- | --- |
| a dough ball | one quantity that is scaled: a chance, a size; what multiplies lives on the dough | a distribution; a vector; on the dough scale of 4.3 and 4.4 a ball is an outcome whose weight is read, a change the story announces (see below) | 1.1 | dough `#E8C07D` |
| a cut of the dough | multiplying by a fraction; the number of cuts is minus the log, which is 5.1's surprisal | a slice of pizza | 1.1 | ink cut line |
| rising dough with a clock | the exponential: proof time adds, size multiplies; the log is signed proof time, a rise counting up and a cut counting down | growth of anything else | 1.1 | dough, with the clock in ink |
| the order book | the chance tally for one order, kept by whoever scores it (the Head Chef, the Order Taker): page one in crumbs (the product), page two in marks down the page, a count of the steps (cuts of the dough in 1.1; halvings in MATH 101, of one pizza's flour in Logarithms and of the pile of baskets in Sequences; that count is the loss), and the log is minus that count; the model's score | a count of events | 1.1 | paper light |
| the tally board | counts of what actually happened: frequencies, outcomes, data | a model's score | 4.1 | chalkboard |
| a station | a function: one input in, one output out; a line of stations is a composition | a person | 1.1 | ink outline |
| the oven | the station whose function is the whole forward pass; a small oven is a small model | a loss or a judge | 1.1 | oven dome |
| the weighing scale | a number format, read on a ruled bar of clicks drawn at true length like a ruler: every stretch from a power of two to the next has the same count of clicks while the gap between clicks doubles; below the smallest stretch a crumb end of equal clicks runs down to 0; the needle rests only on a click and a tie goes to the even click, at both ends of the bar (exactly half of the first crumb click reads 0); past the top click the bar ends in a plate marked "over", the format's infinity; the fine scale is fp32 and the coarse scale is bf16; fp16, when it appears, is a second coarse scale with more clicks to a stretch and a shorter bar; the practice scale of MATH 101 Rounding is ours and not a machine's, the Space Saver's chalk copy with 8 clicks to a stretch (4 significant bits), stretches 8 to 16, 16 to 32 and 32 to 64, crumb clicks 0 to 7 and a top click of 60 | a scale factor; a chance; a count of halvings, which is the flour row; a tally | 1.2 (redrawn as a ruled bar in MATH 101, Rounding) | basil (fine), dough (coarse); the practice scale in chalk on the slate, its needle's tip in tomato |
| the chili flake | the smallest increment: a tiny addition, the h of a derivative | salt or spice in general | 1.2 | tomato |
| a pizza box with a scoop label | one group of numbers sharing one scale factor; items inside are counted in whole scoops | a delivery | 1.2 | dough, label in paper light |
| a scoop | a whole unit count of one ingredient: a vector entry, an int8 value | a continuous amount | 1.2 | steel |
| a dressed pizza | a recipe: a vector whose entries are scoops of each topping; its size is its length | a number grid | 2.1 | the pizza's own colours |
| a recipe card | one vector, drawn as bars, one bar per topping | a function | 2.1 | bars in topping colours |
| the chalk arrow on the prep table | the same vector as an arrow from the table's corner; the table top is the plane | a direction of travel | 2.1 | tomato for the one you move, basil for the reference, olive for a comparison |
| the lamp of the Light Rig | the dot product: it throws one chalk arrow's shadow onto another chalk arrow, or that arrow carried on past its tip; shadow length times arrow length is the score | illumination of a scene | 2.1 | cheese light |
| the Pantry Ledger | the set of stored vectors; it files by cosine | a cookbook | 2.1 | wood |
| a conversion chart | a matrix: each row is a recipe for one output from all inputs | a table of data | 2.2 | paper light grid |
| a tray of cards | a batch: the same chart applied to every card | a group with a scoop label | 2.2 | steel |
| a turntable with a clock face | a rotation; the hand's angle is set by the seat number | a wheel of chance | 2.3 | ink |
| the master cookbook | the big weight matrix | the recipe of one dish | 2.4 | soot |
| sticky strips | a low rank update: two thin strips whose product is the change | a note to self | 2.4 | tomato, the change being made |
| the spice rack of eight jars | a basis: everything on the shelf is a blend of the jars; the number of jars needed is the rank | ingredients of a dish | 2.4 | olive |
| the pasta roller | a stretch along one direction: a singular value | an oven | 2.5 | steel |
| a knob | one parameter; turning it is changing the parameter | a dial on the wheel | 3.1 | ink, with a tomato pointer |
| the tasting spoon | one evaluation of the function at the current knobs | a sample | 3.1 | steel |
| a pinch card | the slope at the current recipe, per pinch | a recipe | 3.1 | paper light |
| the dough relief | a sheet of dough moulded into the loss landscape over two knobs, contours chalked on it; it really slopes | a map of the room; a flat drawing on a flat counter | 3.2 | the dough ramp (visual spec), ink contours |
| the sauce spill | the direction of steepest descent at the point it is poured, minus the gradient; its later path is not the arrow | a mistake | 3.2 | tomato |
| the complaint slip | the derivative of the loss with respect to a station's output, passed back | a bad review | 3.3 | tomato |
| the Order Wheel | a distribution over options, built and not asserted: one strip of rim per option (in MATH 101 Softmax, 10 cm times e for each score point), the strips joined into a ring, a spoke from each seam to the hub; each piece is a wedge, and a wedge's share of the turn is its strip's share of the rim, its chance; a pointer, and a spin is a draw | a pizza | 4.3 (previewed 1.1; built from strips in MATH 101, Softmax) | wedges in cheese, the Head Chef's colour |
| the temperature dial on the wheel | softmax temperature | an oven setting | 4.6 | ink |
| the dough scale | a measurement that varies: a random variable, the reading for whichever ball is picked up | a number format | 4.3 | basil |
| the pin board | one identical pin per outcome at its value: the distribution of a reading (4.3), a board of nights' statistics (7.2, 7.4, 7.5); the balance point of the pins is the mean, and the share of pins between two marks is the probability | a pile of dough, which would let a heavy ball pull twice | 4.3 | ink pins |
| the joint table board | a joint distribution; its margins are the marginals; one row rescaled is a conditional | a seating chart | 4.5 | chalkboard |
| the blindfold | the causal mask: the Head Chef cannot see toppings not yet placed | secrecy | 4.5 | ink |
| the Surprise Meter | surprisal, minus the log of a probability, read on a halving gauge fixed on the Order Wheel's stand, a teaching instrument of ours: marks at 1/2, 1/4, 1/8, 1/16 and 1/32 of a turn read 1, 2, 3, 4 and 5 bits, and the whole turn reads 0; a wedge is laid from the pointer, and the two marks its far spoke ends between are its surprise in bits; its average over a long night is entropy when the orders are spun from the wheel it reads, and 5.2's cross entropy when they are not | a mood; a ruler for the in between part of a log | 5.1 (a halving gauge in MATH 101, Surprise) | tomato marks |
| the Critic's clipboard | a total of shocks read off the Critic's own wheel: cross entropy | a menu; a bracketed score, which belongs to the bracket board | 5.2 | paper light |
| the bungee leash | KL divergence between the copy and the original: elastic, so its pull grows with every step away and is never slack | discipline; a rope of fixed length | 5.3 | olive |
| the delivery board | a scatter of examples: one pin per delivery | a tally | 6.1 | wood, pins in ink |
| the ruler across the board | a linear model fitted by vertical misses | a measuring tool; the long axis of a cloud of points, which is the skewer | 6.1 | basil |
| the skewer through the cigar | the first principal direction: the line through the centre whose squared perpendicular misses add up smallest | a regression line, which is always flatter | 2.5 | ink |
| a square tile glued to a miss | a squared error; total tile area is the loss | a floor tile | 6.1 | hatched |
| the flexible wire | a model too free: variance; its stiffness is a curvature penalty, not the L2 tax | a cable; an L2 penalty | 6.6 | tomato |
| springs to the zero marks | an L2 penalty: every tilt and bend knob pulled toward zero, the height knob (the intercept) left free, so a fit pushed hard flattens to a line at the average; spring the height knob too and it flattens to zero | stiffness | 6.6 | olive |
| the bowl and the muffin tin | a convex loss and one with local minima | serving dishes | 6.3 | steel |
| a spoonful from one of many pots | a random sample: a minibatch, a taster, a plate | a single evaluation | 6.4 | steel |
| the correction pot | an exponential moving average: ladle a tenth out, top up with tonight | a sauce | 6.5 | tomato |
| the sealed envelope | the test set: opened once | a letter | 6.6 | paper light, sealed in tomato |
| the ticket rail sorted by wait | a sample in order: the middle ticket is the median, the ninth of ten is p90 | a queue of customers | 7.1 | ink |
| the bracket | a confidence interval drawn around a score | a parenthesis | 7.3 | ink, two ticks and a bar |
| the tray of plates | tonight's sample; drawing with each plate put back is the bootstrap | a batch of cards | 7.4 | steel |
| the coin at the door | randomisation | a tip | 7.6 | ink |
| the four piles at the door | the confusion matrix; the Guard's line is the threshold | a queue | 7.7 | stopped piles outlined in tomato, admitted in ink; the two error piles hatched |
| hatching | what is lost: rounding error, a squared miss, an error pile, a wasted region | shade; where the picture stops being true | 1.2 | the kit's `lls-hatch` |
| a dashed chalk outline | the region where the picture stops being true, in the "Out of the kitchen" figure | what is lost | 1.1 | ink dashes |
| the tape line | the zone the robot is trusted to act in on its own; each school retapes it wider | the bungee leash, which is the pull between a copy and its original; the record kept for automatic differentiation, which is the spike of receipts; the Guard's line at the door, which is the threshold; the Space Saver's tape measure, which measures what can be made smaller | section 1 of the AI Engineering design | not yet set |
| the spike of receipts | the record each station stabs as it works, read from the top down to write the complaint slips: the record that reverse mode differentiation keeps of every operation | the passport, which traces a ticket for people to read | ML 203 | not yet set |
| the hotel pans | the prep made once for each earlier item on the ticket (its keys and values) and reused by every later step: the KV cache | a cache of finished pizzas, whole answers; the Pantry Ledger, which is searched by nearness and hands back only the nearest few, while at each new step the lamps score the keys in the pans and mix in their values | LANG 203 | not yet set |
| the phone pad | the form by the phone: the caller's rambling words go in, once they have been heard and written down, and one clean ticket comes out, its blanks filled a little more each time the caller adds something | the sound, which the pianola roll draws | LANG 205 | not yet set |
| the pianola roll | sound as a grid: a roll ruled in small squares and inked, not punched, with frequency across from low to high, time along, and each square darker the stronger that band of frequencies is at that moment (darker means a larger number, the opposite of the tiled window, where a brighter tile is the larger number); a spectrogram | notes to be played; sheet music; the tally board's frequencies, which are counts of what happened | MEDIA 202 | not yet set |
| the appliance rack | the tools the chef may call, each plugged into the one cable every tool shares, with a register of what was approved | a station, which is a function, one input in and one output out, and a step on the chef's own line (an appliance stands off the line, is asked, and may refuse or fail); the flexible wire, which is a model too free; the spice rack of eight jars, which is a basis | APP 203 | not yet set |
| the passport | a trace: one ticket signed in and out at every point it passes, the chef's own turns and the appliances alike, so a failure shows where the time and the fault went | the spike of receipts, which the maths reads | PROD 204 | not yet set |
| the tiled window | a picture as a grid of numbers: a pizza on the counter seen through small square tiles, each tile only a number for how bright it is; a pixel grid of a grey picture (a colour picture keeps three numbers per tile) | a squared error, which is the square tile glued to a miss; a dressed pizza, which is a recipe; sound, which is the pianola roll; the undressed pizza cut into equal slices, which is the grid a number can land on; the lamp's light, which is a dot product | MEDIA 201 | not yet set |
| the crate tape | a tape found in the robot's crate, labelled "How you were made": the robot's origin story, which is how a model is trained, told across the ML courses and LANG 202 | the tape line, which is trust; the record kept for automatic differentiation, which is the spike of receipts; the Space Saver's tape measure, which measures what can be made smaller | section 1 of the AI Engineering design | not yet set |
| the key ring | the owner's trust in you, counted in keys: one key goes on your ring for each course you finish (section 4, "The key"), and a capstone door opens only to the keys its Requires column names | the keys and values of attention, which are prep in the hotel pans; the Secret Key Stamp of the show guide, which is a watermark; the robot's trust, which is the tape line and the keys the robot is handed as it earns trust; the Guard's door, which admits or stops orders at a threshold | section 1 of the AI Engineering design, step 8 ("you get yours"), for the keys; section 2 (the CAP row) for the ring | not yet set |
| the dumbwaiter | a recommended link: a small lift from a recommended course's kitchen that sends up a single bite, the short version, until that course is taken, and the whole dish afterwards | a prerequisite, which is the object carried from one door to the next (section 4, "The carry"), or at a capstone door the keys on the key ring | section 4 of the AI Engineering design | not yet set |
| a positive number pencilled in the corner of a recipe card, such as "x 2" | scaling a vector by a positive number: every line of the card is multiplied by it, so the chalk arrow keeps its direction and its length is multiplied by the same number | a line of the card, which is an entry; a count of pizzas on a ticket; a price | MATH 101 (Vectors) | pencil, in ink |
| the chalk arc on the prep table | the unit vectors: an arc chalked one step from the table's corner; the mark where a chalk arrow crosses it is that arrow's unit vector, the drawn arrow divided by its own length (the table draws only two lines of a card, so this is the unit vector of those two lines) | an amount set out in scoops, a recipe card or a dressed pizza (a scoop is never a continuous amount); a slice or a share; a path that anything travels | MATH 101 (Vectors); the story bible's 2.1 chalks the same circle round the corner | chalk in ink, the mark in the colour of its card |
| the flour row | a log as a count of halvings or doublings of one pizza's flour: one pizza's flour (125 g) is 1, doublings run up to the 16 kg sack and halvings down to one grain's flour; flour only, and a place with no kitchen name says so | a number format, which is the weighing scale; a chance | MATH 101 (Logarithms) | not yet set |
| the pile of baskets | head office's count of what happened: a chance is a share of the pile; given throws baskets away and takes a share of what is left; the number of halvings of the pile down to a share is minus that share's log | a model's score, which is the order book; a batch of orders being made | MATH 101 (Sequences) | the kit's small baskets |

## Retired objects

Retired by decision-47 (2026-12-21). No new picture may use them; a retired row
is kept so that older episodes can still be read.

| Object | Meant | Retired | Replaced by |
| --- | --- | --- | --- |
| the pass of pizzas | the number line of a float format, drawn as equal width bays, one per halving: each bay holds a pizza half the size of the one in the bay to its right, every pizza cut alike, and the needle rests on its cut lines; a multiplication is a stride of bays; left of the last bay a crumb tray ruled with equal scratches down to 0 (the subnormals), and under half a scratch is underflow (exactly half ties to the even neighbour, 0); past the large end of the pass is overflow | decision-47 | the weighing scale's ruled bar |
| a paper tape along the pass | the unit of a log, its base: laid along the same walk, the bays read bits, a decimal tape reads decimal places and a natural tape reads natural logs, with one fixed factor between any two tapes | decision-47 | the flour row |
| the chalk practice strip | a teaching format, ours and not a machine's: the Space Saver's chalk copy of the coarse scale's dial, a pass of pizzas with only 8 slices to a pizza (4 significant bits) so that every cut shows, and no last pizza; it is drawn as equal width bays like the pass, each pizza half the one in the bay to its right, so that a bigger pizza has bigger slices is seen in the pizza's size in its bay, not in its width along the strip; its needle rests only where a cut meets the crust, and the cut the needle rests on is the number; the same place on the next pizza is twice that number | decision-47 | the practice scale, in the weighing scale row |
| an undressed pizza cut into equal slices | the grid a number can land on: the pizza is one stretch between powers of two (its size is the exponent), the slices are the significant bits, a cut line is a representable value | decision-47, for MATH 101; Essential Maths 1.2 still draws it | the weighing scale's ruled bar |
