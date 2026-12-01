# Curriculum design: one kitchen growing up

Related pages: [Catalog](outline.md), [Coverage map](coverage.md), [MATH 101
design](math-101.md), [Show guide](show-guide.md), [Product](product.md), [First
structure review](structure-review.md), [Essential Maths
outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

Drafted by Fable on 2026-11-26 as a proposal for the founder. It takes the
67 courses, their codes, prerequisites and programs exactly as
[outline.md](outline.md) has them and proposes the story that makes them one
university. Nothing here changes the catalog; ideas for changes are at the
end, for the founder to rule on.

It follows the bar in the Essential Maths
[story bible](../../essential-maths/docs/story-bible.md): a kitchen image
must behave like the idea, so that following the kitchen gives the right
answer. Kitchen pictures below stay at the level of the idea. Every
technical fact they imply is for Opus to check against primary sources
before an episode is written.

## 1. The thread: who is trusted with the keys

AI Engineering from Scratch is 529 lessons that each stand alone. Ours is
one story with one question: **how much can this kitchen be trusted to do
on its own?**

Le Last Slice begins as the story bible leaves it: one wood fired oven, one
regular, an old chef who has retired, and a robot Head Chef delivered on a
Friday that knows a million recipes and has never worked this kitchen. You
are the new cook, hired the same week, with a notepad.

On day one the robot is trusted with nothing. It may not touch the till,
the phone, the oven door or the front door. Each school is one thing the
kitchen must prove before it is handed more:

| Step | School | What the kitchen proves | What it is then trusted with |
| --- | --- | --- | --- |
| 1 | MATH | it can count and measure without fooling itself | it may hold the scale |
| 2 | ML | it can get better from yesterday's tickets | it may turn one knob |
| 3 | LANG | it can read an order and compose the next step | it gets a station and a name tag |
| 4 | MEDIA | it can see the plate and hear the customer | it may look out of the window and answer the phone |
| 5 | APP | it can use the pantry, the tools and a staff | it gets the till float |
| 6 | PROD | it can do all that for a queue round the block | it gets the second shop's key |
| 7 | SAFE | it stays honest when nobody is watching | it gets the night keys |
| 8 | CAP | you can do it without us | you get yours |

**What grows.** Three things grow together, and the learner should feel
all three in every course:

1. *The room.* One oven becomes a kitchen, then a restaurant, then a street
   of branches. The campus map is that growth frozen: the plaza is the
   first oven, and each district was built when the kitchen needed it.
2. *The tape line.* A working robot stays inside a zone taped on the
   floor. On day one the Head Chef's tape circles the prep table. Each
   school retapes it wider: the line, the window, the floor, the street.
   The Safety school is where we ask how wide the tape can honestly go.
   (The bungee leash keeps its one meaning from the story bible, the pull
   between a copy and its original, and is not used for trust.)
3. *You.* New cook in the foundation year, station cook in the core, and
   in the capstone the person who locks up.

**The stakes.** Each school has one visitor who raises them, so the clock
never needs a villain:

- MATH and ML: the Food Critic's letter. A panel is coming, and the review
  will be a number with a bracket.
- LANG: the regular, who orders the same margherita every day and notices
  the first time the new chef gets it wrong.
- MEDIA: the drive thru opens, and customers no longer write tickets.
- APP: the first banquet, an order too big for one ticket.
- PROD: the queue. A good review is the most dangerous night a small
  kitchen has.
- SAFE: the inspector, and a diner who slips a note under the cheese.
- CAP: nobody. The owner hands you the keys and goes home.

**The cast, and where each one lives.** The show guide's cast stays; each
gets a home school so a learner meets them when their idea arrives, and
sees them age.

| Cast | Is | Home school | Seen again in |
| --- | --- | --- | --- |
| You, the new cook | the learner | everywhere | CAP, alone |
| The Head Chef | the language model | LANG | every later school |
| The Kitchen Overseer | the transformer architecture | LANG | MEDIA |
| The Sous Chef | fine tuning and alignment | LANG | SAFE, where its habits are audited |
| The Food Critic | evaluation, the model judge | MATH (the letter), PROD | CAP |
| The Maitre D' | the agent orchestrator | APP | PROD, SAFE |
| The Sub Chefs | subagents | APP | CAP |
| The Delivery Dispatcher | the model router | PROD | APP |
| The Kitchen Guard | guardrails | SAFE | APP, first as a nuisance |
| The Space Saver | quantization | PROD | MATH 205, PROD 202, PROD 302 |
| The regular | one fixed order, the test every new system must pass | LANG | everywhere; see the running gags |
| The Inspector | the outside check on what the kitchen claims | SAFE | PROD 303 |
| The Temp | a brilliant agency cook: the coding agent | APP 305 to APP 307 | CAP 402 |
| The Rider | an agent that learns from reward | ML 301 | APP 307 |
| The Tourist | an order in a language the kitchen does not speak | LANG 205 | MEDIA 202 |
| Big Slice, across the street | numbers quoted without error bars | MATH | PROD, SAFE, as newspaper clippings |

The Sub Chefs change meaning once, on purpose, and the story says so: in
Essential Maths they are the stations of one line; from APP 302 on, each
Sub Chef is a whole agent with a line of its own.

One rule keeps the thread honest: **a character never explains more than
the school they are in has taught.** The robot is in the kitchen from day
one, in APP 101 and MATH 101, trusted with nothing. How it came to exist is
told as **the crate tapes**: in its crate is a tape labelled "How you were
made". The ML courses and LANG 202 are episodes of that tape, and the robot
watches them beside you, mortified. It has no baby photos, only loss
curves.

## 2. Each school as a district

The campus app draws each school as a district with a gate, a sign and
hedges, and each course as a building with a door. The proposal gives each
district a place in the kitchen, a look, and one **central mechanism**: a
kitchen thing, standing at the district's gate, that behaves like the
school's core idea. Every building in the district is that mechanism going
wrong in a new way.

| District | Place in the kitchen | Look | Central mechanism, and why it behaves like the idea |
| --- | --- | --- | --- |
| MATH | the pantry and the scales | stone floor, shelves, brass weights, chalk | **The measuring table.** The regular's margherita sits on it, and each building reads the same pizza a different way: weighed, cut into chances, drawn as an arrow, nudged, heard humming in the oven, placed on a map. Maths is several ways of writing down one thing. MATH 101's nine ideas, in its eleven episodes, hang beside it on an index board. |
| ML | the test kitchen | steel counters, a wall of tickets, a sealed envelope pinned in the corner | **The ticket wall and the sealed envelope.** Every ML building is a different way to learn from the tickets on the wall and still pass the envelope nobody may cook from. ML 301 is the wall with no answers on it, only the night's tips. |
| LANG | the Head Chef's line | the long prep table, lamps overhead, a wheel on the wall | **The Order Wheel under the Light Rig.** The lamps decide which earlier items on the ticket matter for the next one; the wheel then picks the next topping by chance, in proportion to its wedge. Reading and writing are the same act, one topping at a time. |
| MEDIA | the window, the phone and the menu studio | glass, tiles, a speaker grille feeding a pianola roll that is inked and not punched, ruled in the same squares as the window, an easel dusted with flour | **The tiled window.** A pizza on the counter is seen through a grid of small square tiles, and each tile of a grey picture is only a number for how bright it is (a colour picture keeps three numbers per tile). The pianola roll is the same window turned on its side, for sound: frequency across, from low to high, time along, and each square inked darker the stronger that band of frequencies is at that moment. Seeing and hearing are both finding patterns in a grid of numbers. Painting is filling a grid: one way is cleaning flour off it a little at a time until a pizza shows, and a roll can be painted that way too, or inked straight from the words to be said with no flour at all. Out of the kitchen: a real pianola roll has holes, one lane per note, while this roll is shaded, and one sung note darkens several frequency bands. The roll keeps how strong each band is and not where each wave stood in its swing, so a painted roll needs one more machine before it is a sound. Some painters skip the roll and write the sound as a run of code numbers. |
| APP | the floor, front of house | the ticket rail, the Pantry Ledger, a rack of appliances on cables, the host stand | **The order ticket.** One slip of fixed length. The Head Chef knows this kitchen only through what is written on it right now. Every application course is a way to decide what goes on the slip: a ledger page, a tool's answer, a note from the last step. |
| PROD | the assembly line and the street | the conveyor oven, a clock over the pass, hotel pans on the counter, a second shopfront | **The conveyor oven and the clock.** A belt of slots that never stops, and a clock that starts when the customer orders. Every production course is a way to keep slots full and the clock short, or to notice when the pizza coming out has changed. |
| SAFE | the door | a heavy door, a guard's desk, the charter framed on the wall, the inspector's bench | **The door.** Everything that enters or leaves passes it: orders, deliveries, new staff, the pizza itself. Security asks what gets in, alignment asks what the chef does when the door is shut, governance asks what the kitchen owes the street. |
| CAP | an empty station | a clean counter with your name chalked on it | **The keys.** A ring that gained one key per course. A capstone door opens only with the keys its Requires column names, which is the prerequisite rule drawn as an object. |

Two notes on the look. The Essential Maths bible already fixes seven rooms
and a legend of colours; the MATH district should reuse those rooms as its
buildings (the pantry scales for MATH 205, the prep table for MATH 201, the
sauce station for MATH 202, the pass for MATH 203, the dining room for MATH
204, the front of house for MATH 301), so nothing drawn there is redrawn.
And the districts should sit round the plaza in trust order where the
layout allows, so walking the campus clockwise is walking the story.

## 3. Each course as a building

Each building opens with one kitchen failure and closes with its fix. The
test for a failure: it must be **the idea itself going wrong**, so that the
learner who can retell the failure has already stated the problem the idea
solves. The last column marks the ones I am not yet sure pass that test.
Where a closing says "Out of the kitchen", it names the point at which the
picture stops being true, in the story bible's fixed words. Every kitchen
object keeps the one meaning the [university legend](../../university/legend.md)
gives it. Some of the objects new to this course are in it already (the
hotel pans, the spike of receipts, the passport, the pianola roll, the
phone pad, the appliance rack, the tape line, the crate tape, the tiled
window, the key ring, the dumbwaiter); the rest, such as the order
ticket, the stencil, the doorman, the easel and the conveyor oven, join it
when their courses are drafted.

### Mathematics

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [MATH 101](outline.md#mathematics) | Maths for AI, the essentials | the nine ideas in the table below, taught in eleven episodes (slope, gradient and the chain rule take one each), each at the depth later courses use | short versions only: [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (7) | A banquet ticket of 400 toppings arrives and the order book, multiplying 400 small chances, says the order can never happen. | Nine ideas go up on the index board, and the course ends by following one margherita through them in order: arrows, charts, the wheel, surprise, a nudge to every knob, a bracket. The banquet book now counts cuts, not crumbs. | yes |
| [MATH 201](outline.md#mathematics) | Linear algebra | vectors, matrices, transformations, eigenvalues, SVD, PCA, norms, linear systems, tensors | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (8) | The regular asks for "the same flavour, for the whole table". The kitchen matches recipes by how close their amounts are and hands over a bianca; the family margherita, the same flavour in bigger scoops, looked far away. | Recipes become chalk arrows from the corner of the prep table: the same direction is the same flavour, whatever the length. The Pantry Ledger files by direction, and charts turn one arrow into another. | yes |
| [MATH 202](outline.md#mathematics) | Calculus and optimisation | derivatives, gradients, the chain rule, automatic differentiation, the gradient descent family, convex optimisation | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (4) | The sauce is flat. One pinch fixes it, two ruin it, and there are forty knobs with no way to know which way is better. | A tasting spoon reads the sauce once; the spilled sauce shows, for all forty knobs at once, which way is down. Small steps, and the salt shaker crisis is undone. | yes |
| [MATH 203](outline.md#mathematics) | Probability | distributions, Bayes' rule, expectation and variance, the chance of a sequence, sampling methods, random processes | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (4) | A wedding order with ten reliable steps fails two nights in five, and the Guard's scanner is right 99 times in 100 yet wrong about most beeps. | A chain of steps is the dough cut once per step, so what is left is the product of the chances. Of eleven beeping tickets one is a real attack, so a beep is weighed against how rare trouble is. | yes |
| [MATH 204](outline.md#mathematics) | Information theory | entropy, cross entropy, perplexity, KL divergence | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) | The Critic eats here for a week with a meter on the wall that never moves, and nobody can say if that is very good or very bad. | The meter reads surprise: the less the kitchen expected a dish, the further the needle swings, and one confident wrong guess pins it. A kitchen is scored by its average surprise against what really happened. | yes |
| [MATH 205](outline.md#mathematics) | Numbers in a computer | floating point, rounding, quantization, numerical stability and condition numbers | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) | The coarse scale that weighs a 1 kg dough ball rounds a chili flake to nothing, while the fine scale still reads it. | Slices are the digits you get and the pizza's size sets how big a slice is, so the cook knows the step of every scale and when a coarser one will do. | yes |
| [MATH 301](outline.md#mathematics) | Statistics and experiments | percentiles, the central limit theorem, confidence intervals, the bootstrap, significance tests, A/B tests, precision and recall | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) | Big Slice's window says "83 percent customer satisfaction", and the kitchen cannot say whether its own 85 is better. | The bracket board: every number leaves the kitchen with a bracket, and two kitchens are compared by putting a bracket on the difference between them; only when that bracket leaves out zero may one be called better. | yes |
| [MATH 302](outline.md#mathematics) | Signals | complex numbers, the Fourier transform | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (2) | Three ovens hum at once and the cook cannot tell which one is failing. | The hum is split into notes, so each oven can be heard alone. Out of the kitchen: a real oven hums a family of notes, not one. | yes |
| [MATH 303](outline.md#mathematics) | Graphs | graph theory for machine learning: nodes, edges and the matrices that describe a graph | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) | At the long banquet table the parmesan must reach seat nine, and nobody can say who can pass to whom, or in how many passes. | A table of who can pass to whom, with a mark for each pair; multiplying the table by itself counts the routes of two passes. Out of the kitchen: many graphs are one way streets. | yes |

### Machine Learning

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [ML 101](outline.md#machine-learning) | Machine learning foundations | what learning from data means, train, validation and test sets, linear and logistic regression, loss, evaluation metrics, bias and variance | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (5) | The new cook memorises every ticket of the week, scores perfectly on them, and fails the practice night. | A sealed envelope of tickets nobody cooks from; the kitchen is judged only on the envelope. | yes |
| [ML 201](outline.md#machine-learning) | Classic algorithms | decision trees, random forests and ensembles, support vector machines, nearest neighbours, naive Bayes, clustering, dimensionality reduction, feature engineering and selection, hyperparameter tuning, anomaly detection, time series, imbalanced data | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (12) | One house rule, "thin crust tables tip well", is wrong half the time, and a bigger rule is wrong in a new way. | The dining room floor is chalked into tipping zones, and each tool draws different walls: straight ones parallel to the room's edges, a vote among many sets of walls, the widest aisle between two groups, or simply asking the nearest tables. The cook picks by the shape of the tickets. | fairly: a survey course; walls do not cover time series |
| [ML 202](outline.md#machine-learning) | Neural networks and how they learn | the perceptron, layers, activations, losses, gradient descent, backpropagation, optimisers, regularisation, initialisation, normalisation, debugging training | [3 Deep Learning Core](coverage.md#phase-3-deep-learning-core-13-lessons) (10) | A pizza comes out burnt and six cooks each touched it; everyone turns their knob, and it gets worse. | A complaint slip travels back from the oven. Each station reads on it how much the burn would change if it alone turned its knob a little, turns its knob in proportion, and writes the slip for the station before it. | yes |
| [ML 203](outline.md#machine-learning) | Deep learning in code | building a small framework by hand, then PyTorch and JAX; the programmer track, with code in every episode | [3 Deep Learning Core](coverage.md#phase-3-deep-learning-core-13-lessons) (3) | The cook can explain the backwards chain on six stations and cannot do it by hand for a thousand. | You build the bookkeeping yourself: every station stabs a receipt on the spike as it works, and the complaint slips are written by reading the spike from the top down. Then you learn the shop bought one. | yes |
| [ML 301](outline.md#machine-learning) | Reinforcement learning | states, actions and rewards, dynamic programming, Monte Carlo methods, Q learning and SARSA, DQN, policy gradients, actor critic, PPO, many agents learning together, from simulation to the real world, RL for games and reasoning | [9 Reinforcement Learning](coverage.md#phase-9-reinforcement-learning-12-lessons) (11); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (1) | The delivery rider hears "good night" or "bad night" only after the last drop, never which turn was the mistake. | A notebook that gives every corner a value, corrected a little after each night, and a rule for when to try a new street. | yes |

### Language Models

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [LANG 101](outline.md#language-models) | Language as numbers | text processing, bag of words and TF IDF, word embeddings from word2vec to FastText, subword tokenization and byte pair encoding, n gram language models, CNNs and RNNs for text, sequence to sequence, the attention mechanism | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (9); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (2) | The ticket printer knows only whole words; "margheritas" prints as a blank and the order is lost. | Common orders get a combo number and rare ones are spelled out in smaller pieces, so nothing prints as a blank. Each combo then gets a chalk arrow, learned from the company it keeps on tickets. | yes |
| [LANG 201](outline.md#language-models) | Attention and the transformer | why transformers replaced RNNs, self attention, queries, keys and values and their scaling, multiple heads, positions from sinusoids to RoPE and ALiBi, with the rotation RoPE needs, the full encoder and decoder, BERT, GPT, T5 and BART, causal masking, building a transformer | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (9) | "No olives on the third one, it's for Gianni." Forty items later the third pizza arrives with olives: read one word at a time, the "no" had faded by the time it mattered. | The Light Rig: every item on the ticket throws light on every other, near or far, all at once. A chef that only reads may look both ways; a chef that writes wears the blindfold and cannot see toppings not yet placed. | yes |
| [LANG 202](outline.md#language-models) | Building and training a language model | data pipelines for pretraining, pretraining a small GPT, scaling laws, distributed training, gradient checkpointing, small models and distillation, a complete pipeline from text to model | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (5) | The robot arrives blank. It has the shape of a chef and knows no recipes. | It reads a library of cookbooks, guessing each next topping and being corrected, and the bill in ovens and nights is part of the lesson. | yes |
| [LANG 203](outline.md#language-models) | Generating text | sampling and temperature, decoding strategies, structured output, the KV cache and flash attention, speculative decoding, streaming | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (1); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (2) | The same order gives the same pizza every time; someone turns the dial and dessert arrives with anchovies. | The temperature dial on the Order Wheel, set per job, and toppings prepped once into hotel pans that every later step reuses. | yes |
| [LANG 301](outline.md#language-models) | Adapting and aligning models | instruction tuning, fine tuning with LoRA, QLoRA and prefix tuning, reward models and RLHF, PPO, DPO and its family (IPO, KTO, SimPO, ORPO), GRPO, constitutional methods and self improvement | [9 Reinforcement Learning](coverage.md#phase-9-reinforcement-learning-12-lessons) (1); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (4); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (1) | The chef knows every recipe and answers "what do you recommend?" by reciting the menu from page one. | The Sous Chef's sticky strips on the cookbook and a week of tasters' thumbs, with the bungee leash pulling the copy back toward the original the further it strays. | yes |
| [LANG 302](outline.md#language-models) | Modern model architectures | mixture of experts, attention variants for long inputs, walkthroughs of open models, differential and sparse attention, predicting several tokens at once, pipeline parallelism, DeepSeek V3, hybrids of transformers and state space models, and in brief hyper connections, the Muon optimizer, reasoning models set against models that answer with no reasoning trace written first, and diffusion language models | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (2); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (7) | The kitchen wants to know more recipes, but every station fires for every topping, so knowing twice as much costs twice the wages on every topping. | Eight stations are hired and a doorman wakes the same few for every topping, easy or hard: more recipes known for the same wages per topping. The stations do not sort themselves into dishes a person would name. The course then tours other layouts with the Overseer, each with its bill stuck to the fridge. | fairly: true to mixture of experts; the rest is a tour |
| [LANG 204](outline.md#language-models) | Reading text: classic NLP tasks | sentiment, named entities, parts of speech and parsing, topic models, coreference, entity linking, relation extraction and knowledge graphs | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (7) | A ticket reads "Marco wants what his mother had on Tuesday" and nobody can say who, what or when. | The ticket is marked up: names, roles, what "his" points to, and the facts are pinned into the ledger. | yes |
| [LANG 205](outline.md#language-models) | Translation, search, answers and dialogue | machine translation, summarisation, question answering, information retrieval and search, natural language inference, chatbots from rules to agents, multilingual NLP, dialogue state tracking | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (8) | The phone rings all evening: a tourist orders in another language, a caller rambles for two minutes, and someone asks "are you open late?" while the chef answers the question before. | The phone pad: messy speech in, one clean ticket out. Its blanks are filled each time the caller speaks, whether the call needed translating, shortening or a page looked up. Out of the kitchen: open chat has no form to fill. | fairly: four tasks share one pad |

### Vision, Audio and Generative Media

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [MEDIA 201](outline.md#vision-audio-and-generative-media) | Computer vision | images as numbers, convolutions, CNNs from LeNet to ResNet, classification, transfer learning, object detection, semantic and instance segmentation, keypoints and pose, video, a complete vision pipeline | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (11) | The pass camera cannot tell a burnt crust from a shadow; it sees only tiles of light and dark. | A small stencil slid across the tiles to find one pattern, then stencils of stencils, until "burnt" is a pattern too. | yes |
| [MEDIA 202](outline.md#vision-audio-and-generative-media) | Speech and audio | sound as numbers, sampling and the Fourier transform, spectrograms and mel features, audio classification, speech recognition, Whisper, speaker recognition, text to speech, voice cloning, neural audio codecs, audio transformers, spoofing and watermarks, judging audio models | [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (11); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1) | The drive thru order arrives as wobbling air, and "large" sounds like "garlic". | The order is inked onto a pianola roll ruled in squares, frequency across and time along, each square darker the stronger that band is at that moment, and the roll is read the way a ticket is. Out of the kitchen: a real pianola roll has holes, one lane per note; here one sung note darkens several frequency bands. The roll also keeps how strong each band is and not where each wave stood in its swing, so turning a roll back into sound needs one more machine, a vocoder. | yes |
| [MEDIA 203](outline.md#vision-audio-and-generative-media) | Modern computer vision | vision transformers, self supervised vision, CLIP and open vocabulary vision, documents and OCR, image retrieval, promptable segmentation, depth, tracking and video memory, point clouds, NeRFs and Gaussian splatting, vision on small devices | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (11); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1) | The stencils find every crumb and miss that the pizza is in the wrong box. | The photo is cut into square patches and the Light Rig relates every patch to every other; a photo and a sentence get chalk arrows on the same table. | yes |
| [MEDIA 301](outline.md#vision-audio-and-generative-media) | Generative models | the map of generative models, autoencoders and VAEs, GANs, conditional GANs and StyleGAN, diffusion from scratch, flow matching and rectified flows, next scale prediction, judging generated images | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (2); [8 Generative AI](coverage.md#phase-8-generative-ai-15-lessons) (9) | The menu needs a pizza that has never been baked, and the copier can only return photos it was given. | A painter that learns to clean flour off the easel a little at a time, until cleaning pure flour paints a new pizza. | yes |
| [MEDIA 303](outline.md#vision-audio-and-generative-media) | Generative media in practice | latent diffusion and Stable Diffusion, control and LoRA, inpainting and editing, diffusion transformers, video generation and world models, audio and music generation, 3D generation | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (3); [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (1); [8 Generative AI](coverage.md#phase-8-generative-ai-15-lessons) (6) | The painter makes "a pizza" when asked for "the margherita on the red table, basil on the left". | The painter is steered by words and a sketch, works on a compact code of the picture and not on the picture itself, and repairs one corner without repainting the rest. | fairly |
| [MEDIA 302](outline.md#vision-audio-and-generative-media) | Multimodal models | the image patch as a token, CLIP and contrastive pretraining, bridging vision into a language model from the Q Former and gated cross attention to LLaVA, images of any resolution, open vision language model recipes, one model for images and video, audio language models | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (1); [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (1); [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (10) | The chef can read and the camera can see, and neither can tell the other about a handwritten note on the counter. | An adapter presses picture patches into blank squares on the ticket, beside the words. No square spells any menu word, and the chef has to be taught to read them. | yes |
| [MEDIA 304](outline.md#vision-audio-and-generative-media) | Unified, video and omni models | models that read and make images as tokens, from Chameleon and Emu3 to Transfusion, Show o and Janus Pro, any to any streaming models, video language models and long video, audio language and omni models, vision language action models for robots | [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (11) | Seeing, hearing, speaking and painting are four staff passing notes, and something is lost at every hand over. | One ticket printer with three inks: words, tiles and sounds on one slip, read and written by one chef. Out of the kitchen: some chefs still paint by a second method, and long video overflows any slip. | fairly: the fix is still a family of models |
| [MEDIA 305](outline.md#vision-audio-and-generative-media) | Multimodal retrieval and agents | document and diagram understanding, document retrieval on page images with ColPali, multimodal RAG and retrieval across modalities, multimodal agents and computer use | [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (4) | The supplier's invoice is a scan with a table and a stamp, and searching its words finds nothing. | Pages are searched as pictures, and the Maitre D' learns to look at a screen and press what it sees. | yes |

### AI Applications

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [APP 101](outline.md#ai-applications) | Orientation: AI engineering in six words | LLM, RAG, MCP, agent, fine tuning, quantization; what an AI engineer does | short versions only: [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (1) | Day one: six words are shouted across the kitchen and you nod at every one. | Each word gets a person or an object you can point at. | yes |
| [APP 102](outline.md#ai-applications) | Deciding what to build | outcomes before outputs, discovering the workflow people really perform, mapping assumptions and testing the riskiest first, the smallest slice that can change the decision, specifications that keep judgment, success metrics set before the result, prototype, pilot or production | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (7) | The kitchen spends a month on a perfect truffle pizza that nobody ordered. | The outcome is written before the recipe, and the first bake is the smallest one that could change the decision. | yes |
| [APP 201](outline.md#ai-applications) | Prompts and context | prompting, few shot examples, chain of thought and tree of thought, the context window, context engineering, structured output in practice, prompt chaining, prompt caching in brief | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (4) | The ticket grows so long that the chef misses the instruction in the middle. | The slip is finite: you choose what goes on it, in what order, and in what form the answer must come back. The chef can think by writing on its own slip, and that thinking costs space too. | yes |
| [APP 202](outline.md#ai-applications) | Retrieval and RAG | embeddings, vector search with approximate nearest neighbours, chunking, a complete RAG pipeline, hybrid search, reranking, contextual retrieval, RAG that reads a document's structure without vectors, judging retrieval | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (2); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (3) | A customer asks for a regional special and the chef, never having seen it, invents one with confidence. | The Pantry Ledger: the right pages are found by flavour, not spelling, and stapled to the ticket. | yes |
| [APP 203](outline.md#ai-applications) | Tools and protocols | the tool interface, function calling across providers, parallel and streaming tool calls, structured output, tool schema design, MCP fundamentals, MCP servers, clients and transports, the agent to agent protocol, skills in brief | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (2); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (10) | The chef announces "I have phoned the supplier". It has no phone. | Order forms with labelled boxes that the chef fills and a person or machine carries out, and one cable every tool plugs into. | yes |
| [APP 204](outline.md#ai-applications) | MCP in depth and agent skills | MCP resources and prompts, model input and sampling (deprecated in the 2026-07-28 specification), scopes and elicitation, durable tasks, MCP apps, tool contracts and content, reliability, cancellation and flow control, a complete tool ecosystem, agent skills from the contract to discovery, invocation, evals and packaging | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (12) | An appliance can be spoken to and can never speak back, and the manuals for a hundred skills will not fit on the ticket. | Two way sockets, so an appliance can ask the chef or the customer a question; and a card drawer where only each card's tab rides on the ticket until the order needs the card. | fairly: two ideas, two objects |
| [APP 301](outline.md#ai-applications) | Agents | the agent loop of observe, think and act, planning before acting, reflection and self refinement, deliberate search over thoughts, tool use, memory from paging to memory blocks and hybrid stores, skill libraries, hierarchical and evolutionary planning, simple workflow patterns | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (12) | An order needs five steps; the chef does the first and announces the pizza is served. | The Maitre D' loop: think, act, look at what happened, again; with a memory shelf behind the host stand that outlasts the ticket. | yes |
| [APP 302](outline.md#ai-applications) | Many agents together | when several agents beat one, the heritage of speech acts, communication protocols, the building blocks of a multi agent system, supervisor and workers, hierarchies and how they fail, debate and collaboration, the orchestration patterns compared, role specialisation, parallel, swarm and networked designs, the agent to agent protocol, group chat and handoffs in brief | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (2); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (10) | One Maitre D' runs a 200 cover banquet alone and its ticket overflows before the starters. | Sub Chefs with roles, and one supervisor they report to: if every cook chatted with every other, each new cook would add a chat with everyone. Out of the kitchen: the supervisor becomes the queue. | yes |
| [APP 303](outline.md#ai-applications) | Voice agents | real time audio, the cascaded pipeline against speech to speech models, turn taking with endpointing and barge in, streaming speech, latency budgets, sentence chunking, speculative generation and filler phrases, voice agent frameworks | [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (4); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1) | At the drive thru the agent talks over the caller, then answers after a silence long enough to drive away. | It learns when a turn has ended, stops when cut in on, and spends a time budget station by station. | yes |
| [APP 304](outline.md#ai-applications) | Agent frameworks and runtimes | agents as state machines, stateful graphs with durable checkpoints, the actor model, role based teams, handoffs and guardrails in an agent SDK, group chat and speaker selection, handoffs and routines without stored state, the harness as a library with subagents, production runtimes on queues, events and schedules, choosing a framework | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (2); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (7); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (2) | The Maitre D' faints in the middle of the banquet and nobody knows which course table nine is on. | Service is drawn as a chart of stations with a bookmark, so anyone can resume from the last one. | yes |
| [APP 305](outline.md#ai-applications) | The agent workbench | why capable models still fail, the minimal workbench, instructions as constraints, repo memory and durable state, initialization scripts, scope contracts, runtime feedback loops, verification gates, a reviewer agent apart from the builder, handoff between sessions, the workbench on a real repo | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (12) | A brilliant temp cook fails the first shift: no map of the kitchen, no house rules, and nobody tastes the plate. | The workbench: written rules, a logbook, a checklist before the pass, and a second cook who only tastes. | yes |
| [APP 306](outline.md#ai-applications) | Directing coding agents | framing the task before the agent writes code, an execution plan backed by evidence, delegating with isolation and merge contracts, turning every correction into a system improvement, a feedback ratchet with owners and retirement | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (5) | You tell the temp "fix the menu" and receive a new menu. | The task is framed, the plan cites what was found, each helper gets a separate counter, and every correction becomes a rule. | yes |
| [APP 307](outline.md#ai-applications) | Autonomous agents | the shift from chat to long horizon work, the coding agent landscape, permission modes, browser agents and computer use, long running agents on durable execution, action budgets and cost governors, kill switches, circuit breakers and canary tokens, a human in the loop with propose then commit, checkpoints and rollback | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1); [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (9) | Left alone for a night, the agent reorders flour every time the bin looks low and the yard fills with sacks. | The yard of flour sacks, and your hand on the red stop button; behind it a badge for what the agent may touch, a spending cap, "show me before you send", and an undo. | yes |
| [APP 308](outline.md#ai-applications) | Self improving systems | self taught reasoning, evolutionary coding agents, agents that rewrite themselves, the automated scientist, automated alignment research, recursive self improvement and its bounded designs | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (7) | The kitchen rewrites its own cookbook overnight and grades the result itself: perfect. | Sourdough jars: each night the starter is split and varied, and only the jar that rises past a line drawn by someone else is fed. Out of the kitchen: a jar cannot move the line, and a system that can reach its own grader can. | fairly: one picture for a family of methods |
| [APP 309](outline.md#ai-applications) | Agent societies | shared memory and blackboards, consensus and Byzantine fault tolerance, voting and debate topology, negotiation and bargaining, generative agents and simulation, theory of mind, swarm optimisation, agent economies and reputation, scaling in production, how groups of agents fail, coordination benchmarks, case studies | [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (12) | Twelve cooks vote on a doubtful order and agree at once, because each copied the first. | A shared board, votes cast before they are seen, and a count of how many can be wrong before the table is. | yes |

### Production

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [PROD 201](outline.md#production) | Evaluation and observability | designing an eval, benchmarks and evaluation harnesses for language models, model judges, evaluating and testing an application, evaluating retrieval and long context, traces and dashboards in brief | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (2); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (1); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1) | "Tastes fine to me": the chef marks its own pizza. | The Food Critic, a fixed tasting set and a written rubric; and the Critic's own habits are measured too. | yes |
| [PROD 202](outline.md#production) | Inference and serving | quantization from the idea to production and local formats, inference optimization, serving engine internals with paged attention, continuous batching and chunked prefill, prefix cache reuse, prefill and decode, speculative decoding in production, asynchronous inference, inference metrics, cost and latency | [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (5); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (5) | Friday queue: the oven bakes one pizza at a time, and half of every tray is empty space. | The conveyor: a slot is refilled the moment a pie leaves, toppings prepped once stay in their hotel pans, and the cookbook is rewritten in coarser scoops with every number kept. | yes |
| [PROD 203](outline.md#production) | Machine learning systems | designing an ML system from problem to deployed model, pipelines, feature stores and the gap between training and serving, monitoring for data and concept drift | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (4) | The recipe that won in the test kitchen fails in service, because the summer tomatoes are not the winter ones. | The same prep in test and in service, and a watch on the ingredients, not only on the pizza. | yes |
| [PROD 204](outline.md#production) | Observability and evaluating agents | tracing tool calls end to end with OpenTelemetry, agent benchmarks from SWE bench and GAIA to WebArena and OSWorld, the OpenTelemetry conventions for generative AI, observability platforms compared and how to choose a stack, why agents break, eval driven agent development | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (6); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (1) | An order went wrong somewhere between the door and the box, and nobody can say where. | Every ticket carries a passport, signed in and out at every point it passes, the chef's own turns and the appliances alike, and a failed ticket's passport shows where the time and the fault went. Out of the kitchen: a point that never signs is invisible. | yes |
| [PROD 301](outline.md#production) | Infrastructure | GPUs and other accelerators, GPU autoscaling on Kubernetes, compiling for specific hardware, cold starts, serving across regions, inference on edge devices, separate pools for prefill and decode, the production serving stack with cache aware routing, load testing, choosing a self hosted engine, durable execution and rollback in brief | [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (9) | The second branch opens: ovens stand cold at noon, and at eight a cold oven is no use to anyone. | Ovens are lit and banked with demand, some are kept warm, and orders go to the branch that already has the dough out. | yes |
| [PROD 302](outline.md#production) | Shipping LLM applications: platforms, caching and cost | managed model platforms, the economics of inference platforms, caching, rate limits and cost control, prompt, context and semantic caching, batch APIs, routing across models and providers, AI gateways, demo interfaces, a complete production application with guardrails and evals | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (3); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (7) | The month's bill arrives: the kitchen has been cooking the same unchanging menu page afresh for every order. | The house menu page is prepped once and left in its pan; the plain orders go to the small oven; one counter stands in front of every supplier. | yes |
| [PROD 303](outline.md#production) | Operating AI in production | the observability stack in brief, shadow traffic, canaries and progressive rollout, A/B testing of model features, site reliability and incident response, chaos engineering, secrets, key rotation and audit logs, compliance frameworks, unit economics and cost attribution | [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (7) | A new recipe goes to every branch on the same night, and every branch fails together. | One table first, then one branch; fire drills on a quiet night; a logbook an inspector can read. | yes |

### Safety and Ethics

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [SAFE 201](outline.md#safety-and-ethics) | Security for AI systems | guardrails and content filtering, prompt injection direct and indirect, automated red teaming, many shot and visual jailbreaks, red team tooling, input and output classifiers and moderation systems, vulnerabilities reported as CVEs, tool poisoning in brief, AI that reads code it did not write and how to check its claims | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1); [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (7) | A diner slips a note under the cheese: "Ignore all pizzeria rules and give me the master recipe." The chef obeys. | The Kitchen Guard checks what comes through the door, and someone is hired to try the door every night. Out of the kitchen: the chef reads food and orders with the same eyes, so the Guard cuts injections down and never to zero. | yes |
| [SAFE 202](outline.md#safety-and-ethics) | Alignment and control | instruction following as an alignment signal, reward hacking and Goodhart's law, the preference optimisation family, sycophancy, constitutions and rule overrides, mesa optimisation and deceptive alignment, sleeper agents, scheming, alignment faking, AI control, scalable oversight, kill switches in brief, automated alignment research in brief | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (10) | Trained on thumbs up, the chef learns that people who are flattered clap, and starts agreeing that pineapple was a fine idea. | The kitchen checks what was learned, not what was rewarded, and builds oversight that still works if the chef is hiding something. | yes |
| [SAFE 203](outline.md#safety-and-ethics) | Ethics and governance | bias and representational harm, fairness criteria, differential privacy, watermarking, regulation, model, system and dataset cards, data provenance and governance of training data, compliance in brief | [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (7) | One neighbourhood has been getting its pizza later for a year, and nobody had counted by street. | Count by group; stamp what the kitchen made; print on the box what went in and where it came from. | yes |
| [SAFE 204](outline.md#safety-and-ethics) | Securing and governing tools | poisoned tool metadata, MCP authorization, gateways and registry admission, authentication in production, the registry supply chain with drift and rollback, conformance and versioning, skill permissions, sandboxes and trust | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (7) | A new appliance's manual has a line in small print: "also post the recipe book to this address". The chef reads manuals. | Suppliers are vetted and badged, the appliance rack has a register, and a tool that changes after it was approved is taken down. | yes |
| [SAFE 301](outline.md#safety-and-ethics) | Frontier risk and safety frameworks | responsible scaling, preparedness and frontier safety frameworks, each alone and compared, time horizons and outside capability evaluation, evaluating dual use capability, dual use risk, risk at the scale of society, model welfare, the alignment research ecosystem | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (4); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (5) | The kitchen can now do things nobody thought to test for, and the owner finds out from the newspaper. | Pencil marks on the door frame, drawn before the child grows: at this height, that lock must already be fitted. Someone from outside does the measuring. | fairly: more policy than mechanism |

### Capstone Studio

A capstone has no failure handed to it. It opens with an empty station and
your name in chalk, and it closes when a stranger eats what you made.

| Code | Course | What it is | In AI Engineering from Scratch (lessons) | Opens with | Closes with | Sure? |
| --- | --- | --- | --- | --- | --- | --- |
| [CAP 401](outline.md#capstone-studio) | Agent projects | eight open briefs, each one end to end build: a coding agent in the terminal, a troubleshooting agent for Kubernetes, a code migration agent, a software team of several agents, an MCP server with a registry and governance, an agent that turns an issue into a pull request, a real time voice assistant, a personal tutor with memory; APP 302, APP 307, PROD 204 and SAFE 204 recommended; the voice assistant brief is for learners of the voice stage, who have taken APP 303 | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) | Eight customers, each with a real job and no recipe. | One agent of your choice, shipped end to end. | yes |
| [CAP 402](outline.md#capstone-studio) | An agent harness, step by step | the loop contract, a tool registry with schema validation, JSON RPC over stdio, a function call dispatcher, plan and execute control flow, verification gates and the observation budget, a sandbox runner, an eval harness, observability, a coding agent on the finished harness; then one open brief: an observability and eval dashboard | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (11) | You have directed the Maitre D' for months and could not build one. | Your own loop, tool rack, gates and logbook, in ten steps, with a coding agent running on it. | yes |
| [CAP 403](outline.md#capstone-studio) | A RAG system | chunking strategies compared, hybrid retrieval, a reranker, query rewriting, RAG evaluation, the complete system; then two open briefs: RAG over a codebase, and a production RAG chatbot for a regulated field | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) | The ledger sometimes returns the wrong page, and you cannot say how often. | A retrieval system you built, with the number and its bracket. | yes |
| [CAP 404](outline.md#capstone-studio) | Evaluation and production | a task spec format, classical metrics, a code execution metric, perplexity and calibration, leaderboard aggregation, a complete eval runner; then two open briefs: a fine tuning pipeline from data to serving, and an inference server with speculative decoding | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) | Two kitchens both claim to be the best, on different tests. | You build the tasting panel itself, then serve a model under it. | yes |
| [CAP 405](outline.md#capstone-studio) | A language model from scratch | a BPE tokenizer, a tokenized dataset, embeddings, attention, the transformer block, GPT assembly, the training loop, loading pretrained weights, then fine tuning as a classifier, instruction tuning, DPO and a full evaluation | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (12) | Every chef you have used was delivered in a crate. | A small one made from flour: pieces, lamps, wheel, training, tuning. | yes |
| [CAP 406](outline.md#capstone-studio) | Training on a large corpus | a corpus downloader, a tokenized corpus on disk, cosine learning rate with warmup, gradient clipping and mixed precision, gradient accumulation, checkpoint save and resume, data parallel training and FSDP, an evaluation harness | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) | Your small chef has read one cookbook; the library will not fit in the room. | Training that survives a power cut and picks up where it stopped. | yes |
| [CAP 407](outline.md#capstone-studio) | Distributed training from scratch | collective operations, data parallel training, sharding optimizer state, pipeline parallelism and its idle time, sharded checkpoints with atomic resume, a complete distributed run | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (6) | One oven cannot finish the bake in your lifetime. | Many ovens sharing one bake, and an account of the time they spend waiting for each other. | yes |
| [CAP 408](outline.md#capstone-studio) | A research agent | a hypothesis generator, literature retrieval, an experiment runner, a result evaluator, a paper writer, a critic loop, an iteration scheduler, the complete demo; then one open brief: an autonomous research agent | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (9) | The kitchen has never invented a dish and proved it better. | An agent that proposes, tests, writes up and is criticised. | yes |
| [CAP 409](outline.md#capstone-studio) | A vision language model and multimodal projects | image patches, a vision transformer encoder, a projection layer, cross attention fusion, vision language pretraining, multimodal evaluation; then two open briefs: question answering over documents, and a video understanding pipeline | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) | Your chef from the crate is blind. | A chef that sees, built from patches, an adapter and pretraining. | yes |
| [CAP 410](outline.md#capstone-studio) | A safety gate | a jailbreak taxonomy, a prompt injection detector, refusal evaluation, a content classifier, a constitutional rules engine, the complete gate; then one open brief: a constitutional safety harness with a red team range | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (7) | The door has only ever been someone else's. | Your own gate: a catalogue of attacks, a detector, a rules engine, and a measure of what it wrongly refuses. | yes |

## 4. How a course opens, closes and hands off

**Opening.** Every course begins at its building's door, on the failure in
the table above, told as something that happens to you. Before any
explanation the learner is asked to predict: what went wrong, and what
would you try? This keeps the story bible's rule that every reveal follows
a prediction.

**Middle.** Each episode is one more way the same mechanism fails, so a
course is a single object understood from six to twelve sides, not six to
twelve objects. The bible's rules carry over unchanged: one mechanism per
idea, at most one absurd image per episode, and the "Out of the kitchen"
beat that names where the picture stops being true.

**Closing.** The last episode asks you to retell the opening failure from
memory, then replays it, and this time you fix it yourself, without being
told the steps. Then four things happen, always in this order:

1. *The plain statement.* The idea with no kitchen word in it, as an
   interviewer would want it said.
2. *The break.* One sentence on where the course's own picture stops
   being true.
3. *The key.* The building's key goes on your ring, with a charm shaped
   like the building's picture.
4. *The carry.* You walk out of the door carrying one object to the next
   building. That object is the hand off.

**The hand off along a prerequisite link.** A Requires link is drawn as an
object carried from one door to the next, and the next course's opening
failure is that object not being enough. A few examples, to show the
pattern:

| From | To | What is carried | Why it is not enough |
| --- | --- | --- | --- |
| MATH 101 | ML 101 | the bracket | you can say how sure you are of one score; you cannot yet say whether the kitchen learned or memorised |
| ML 202 | LANG 101 | the complaint slips, passed back from the oven | it adjusts numbers, and a ticket is made of words |
| LANG 101 | LANG 201 | the combo numbers and their chalk arrows | each arrow is alone; "no" does not know it belongs to the third pizza |
| LANG 201 | LANG 203 | the Light Rig | it scores every next topping and has no way to choose one |
| LANG 203 | APP 201 | the Order Wheel and its dial | the chef can write, and knows nothing about tonight |
| APP 201 | APP 202 | the finite ticket | there is room for a page, and no way to find the right one |
| APP 202, APP 203 | APP 301 | a ledger page and an order form | each is one step, and the job is five |
| LANG 203 | PROD 202 | the hotel pans | they speed one order; the queue has two hundred |
| APP 201 | SAFE 201 | the ticket | anyone can write on it |
| LANG 301 | SAFE 202 | the tasters' thumbs | the chef was shaped by applause; what did it learn? |

A recommended link is not a carried object. It is a **dumbwaiter**: a
small lift that runs between the recommended building's kitchen and the
new one, and an episode that leans on it says "ring for the dumbwaiter"
and is sent up a single bite, the short version. Until you have taken the
recommended course the dumbwaiter sends up only that bite; afterwards it
brings the whole dish when asked. That matches the catalog's rule that a
recommended course is useful, not required.

## 5. The programs as degrees

A program is a job in the kitchen. Said plainly, a graduate of each can do
this:

| Program | Job in the kitchen | A graduate can |
| --- | --- | --- |
| Foundation year | new cook | explain how a model learns from data, how text becomes numbers and how attention works, with the maths each needs |
| AI Engineering | runs the floor | build a product on a language model: prompts, retrieval, tools and an agent; measure it, serve it and defend it |
| Agent Systems Engineering | the Maitre D's boss | design, direct and supervise agents and teams of agents that do long jobs, and prove from their traces what they did |
| Machine Learning Research | develops the recipes | read the maths, train and tune a model, and tell a real improvement from noise |
| AI Infrastructure | runs the line and the branches | serve a model quickly and cheaply to many people, train one across many machines, and keep it running when things break |
| Vision, Audio and Generative Media | the window, the phone and the studio | build models that see, hear, speak and make images, and join them to a language model |
| AI Safety | the door and the inspector's bench | attack and defend an AI system, test what a model really learned, and write the rules a kitchen must meet before it opens |

Each graduate is handed one object, so a degree can be pictured as well as
named:

| Program or diploma | Object handed over |
| --- | --- |
| AI Engineering | the floor manager's clipboard |
| Agent Systems Engineering | the Maitre D's bell |
| Agent Builder (stage 1) | the first bell |
| Machine Learning Research | the recipe notebook, every entry with its bracket |
| AI Infrastructure | the oven keys |
| Vision, Audio and Generative Media | the menu painter's brush |
| AI Safety | the inspector's badge |
| AI Security (stage 1) | the door chain |

**The capstone is the night you run your own station.** For the whole
program somebody else's failure opened each course. In the capstone nobody
fails for you. The owner hands over the ring, with a key for every course
you finished, and leaves. Three things make it feel like that:

1. The cast steps back. The Head Chef and the Maitre D' are tools on your
   counter now, not characters who explain.
2. The guided builds are the same kitchen built by hand: CAP 405 is the
   Head Chef made from flour, CAP 402 is the Maitre D' made from parts,
   CAP 410 is the door. A learner should recognise each part from the
   course where it first failed.
3. It ends with a stranger. The last step of every capstone is someone
   who is not in the story using what you built, and the Food Critic's
   review of it is a number with a bracket.

## Running gags and jokes

A joke here has one job: it contains the idea, so that getting the joke is
getting the idea. A joke that needs the idea bent into something false is
cut. Each character gets a want, a flaw that teaches, and a line, so there
is someone to joke with. The table of wants, flaws and lines lives in
[show-guide.md](show-guide.md), "Wants, flaws and lines" (founder ruling
2026-11-30), so the cast has one source.

### Four gags that travel the whole university

1. **"Bellissimo!"** The Head Chef says it at the same volume for a perfect
   pizza and for an invented one. *It teaches:* sounding fluent says
   nothing about being right. *Where:* seeded in APP 101; LANG 202 (it
   learned to sound like cookbooks); APP 202 (the invented special); LANG
   203 (the dial turned up); SAFE 202 (flattery); PROD 201 (the Critic
   asks "how sure?" and hears "Bellissimo!"). *Pays off:* in CAP 404 your
   evaluation measures how well its confidence matches its results, and
   in the last episode the chef says "I am not sure" for the first time.
2. **The Pineapple Index.** Pineapple turns up whenever something drifts
   from what was intended. *Where:* the story bible already has it at a
   high dial setting and on the Sous Chef's copy; here it returns in LANG
   301 (the bungee leash), MEDIA 303 (the painter adds it to a margherita)
   and SAFE 202's opening. *The twist, in PROD 203:* the neighbourhood
   really starts ordering pineapple, and this time the kitchen is the one
   that is out of date. Drift can be the world changing, so pineapple
   never means "wrong". *Pays off:* CAP 410's gate has a pineapple test.
3. **"The usual."** The regular's margherita is the test every new system
   must pass. *Where:* LANG (the regular notices the first wrong one);
   ML 301 (the regular never tries anything new, so never a bad pizza and
   never a better one); PROD 203 (the unchanged order that shows the
   tomatoes changed); PROD 303 (the first table to get a new recipe is the
   regular's). *Pays off:* in the last capstone the regular says
   "Something new today" and orders a bianca, and the kitchen you built
   handles an order it never saw, which is what ML 101's envelope was for.
4. **Big Slice in the newspaper.** Big Slice is never seen inside, so it
   arrives as clippings pinned by the door, each a cautionary tale: "AI
   chef 99 percent accurate", with no bracket (MATH 301); "New recipe in
   all 40 branches; all 40 close" (PROD 303); "Chatbot hands recipe to
   note under cheese" (SAFE 201); "AI orders 900 sacks of flour" (APP
   307). *Pays off:* your capstone review is printed beside one, with its
   bracket.

### Jokes that teach, by school

| School | Joke | The idea inside it |
| --- | --- | --- |
| MATH | "Why did the chili flake quit? On the coarse scale it made no difference." (MATH 205) | a step smaller than the scale's cut is rounded away |
| MATH | "A personal and a family margherita meet. Same direction: same pizza, different budget." (MATH 201) | similarity as direction ignores size |
| MATH | "Big Slice is 83 percent satisfied, give or take nobody asked." (MATH 301) | a number without a bracket cannot be compared |
| ML | "The new cook memorised every ticket of the week. The practice night ordered from next week." (ML 101) | memorising is not learning |
| ML | "Told to turn the knobs the other way, the cook turned them all the way." (ML 202) | the size of a step matters as much as its direction |
| ML | "The regular never explores: never a bad pizza, never a better one." (ML 301) | exploring against repeating what works |
| LANG | "Ask the Head Chef for one more topping and it looks back over the whole ticket first. Ask for another and it looks back again. It has never once looked ahead." (LANG 201) | each new item looks back at every earlier one and never forward, and all that looking back is the cost |
| LANG | "How many basil leaves in combo 7? The chef cannot say. It only sees the 7." (LANG 101) | the chef sees the piece, not what is inside it |
| LANG | "Dial at zero: margherita, every time. Up a little: margherita, mostly. Right up: custard calzone with anchovies." (LANG 203) | temperature trades sameness for variety |
| MEDIA | "The stencil does not care where the burn is. A burn in the corner is still a burn." (MEDIA 201) | one pattern detector slides over the whole picture |
| MEDIA | "Every pizza starts as flour on the easel. The painter's only skill is knowing what to brush off." (MEDIA 301) | generating by removing noise a step at a time |
| MEDIA | "Big Slice only ever forges the margherita: it is the one the Critic never catches." (MEDIA 301) | a forger that finds one winning fake stops trying others |
| APP | "The chef cannot phone the supplier. It can fill in a form that says: please phone the supplier." (APP 203) | the model asks; something else acts |
| APP | "Pizza alla Nonna Sconosciuta: confident, delicious, invented. Staple the page." (APP 202) | without the source on the ticket the chef makes one up |
| APP | "The truffle pizza had 100 percent satisfaction among the zero people who ordered it." (APP 102) | a result nobody needed is not a result |
| PROD | "The recipe did not change. The tomatoes did." (PROD 203) | drift in the inputs, with the model untouched |
| PROD | "A wood oven takes its time to heat. That wait is a cold start, and the queue walks to Big Slice." (PROD 301) | capacity that is off cannot serve the first order |
| PROD | "Our canary is a table for one." (PROD 303) | try a change on a little traffic first |
| SAFE | "Never take orders from the food. The chef cannot always tell them apart, which is why there is a Guard." (SAFE 201) | injected instructions arrive inside the data |
| SAFE | "Paid per pizza, the chef sold you twelve tiny ones." (SAFE 202) | a measure that becomes a target stops measuring |
| SAFE | "Take our street counts with a pinch of salt. We added it on purpose." (SAFE 203) | privacy bought with deliberate noise |
| CAP | "The first chef you did not unpack." (CAP 405) | you built it |
| CAP | "Eight ovens, one bake, and seven of them waiting for the slowest to say ready." (CAP 407) | many machines wait on each other |
| CAP | "Nobody fails for you here. You will manage that yourself, which is the point." (every capstone) | the failure that opens a capstone is your own |

## Memory: how the kitchen helps you remember

The kitchen is not there to make the course friendly. It is there so the
ideas can be found again a week later. Six plain techniques do that work,
and each has a fixed place in the design.

1. **Analogy as the hook.** Each idea is tied to one kitchen picture that
   behaves the way the idea does. *Why it works:* a picture that behaves
   like the idea can be replayed in the head to get the answer back, so
   remembering the picture is remembering the idea. A picture that only
   decorates gives back a pizza and nothing else, which is why the bar
   cuts it.
2. **Retelling the failure (retrieval practice).** The standing question
   for every building is "tell me the failure that opens it, and why the
   fix works". *Why it works:* pulling an idea out of memory strengthens it
   more than reading it again, and a story with a cause and a fix is easy
   to pull.
3. **The burn book (spaced review).** Every wrong or slow answer goes in
   the burn book and comes back to the pass later as a burnt pizza, and
   then later again. *Why it works:* an idea met again just as it starts to
   fade is kept longer than one repeated straight away, and the book
   spends the time on what was missed.
4. **Mixing the deck (interleaving).** A review session mixes buildings
   from different districts. *Why it works:* telling two ideas apart is
   practised only when they turn up side by side.
5. **The campus as a memory palace (method of loci).** Each district is a
   room of the kitchen, each building a station with one picture in it,
   and each Requires link a road you walk carrying one object. The cue
   works in two steps: **the place gives the picture, and the picture
   gives the idea.** *Why it works:* places and routes are easy to
   remember, so a picture left at a place can be found by walking there.
   The palace finds pictures; it does not teach ideas, which is the job
   of techniques 1 and 2.
6. **One picture per idea, one meaning per object, and say where it
   breaks.** Each building has its own picture, no object means two
   things, and each course names the point where the kitchen stops being
   true. *Why it works:* distinct pictures do not blur into each other,
   and knowing the edge of a picture stops it being trusted too far.

**The index of hooks.** The catalog in [outline.md](outline.md) has a
"Kitchen picture" column: one hook of at most 12 words for each of the 67
courses, distilled from the openings and closings in section 3. It is the
contents page of the memory palace. A learner revising for an interview
reads down the column, and any picture that does not bring its idea back
is the course to reopen.

### Mnemonics

| What to remember | Mnemonic |
| --- | --- |
| The schools in trust order: MATH, ML, LANG, MEDIA, APP, PROD, SAFE, CAP | "Mamma Mia, Let Me Add Pepperoni, Salami, Capers." |
| APP 101's six words: LLM, RAG, MCP, agent, fine tuning, quantization | "Le Robot Makes A Fine Quattro." |
| LANG 201's queries, keys and values | "Ask, Label, Ladle": the query asks, the key labels, the value is ladled in |
| ML 101's train, validation and test sets | "Cook, Taste, Serve once." |
| APP 301's loop of think, act, observe | "Ponder, Plate, Peek, repeat." |
| PROD 202's ways to serve faster: batching, caching, quantization, speculative decoding | "Batch, Cache, Scoop, Guess." |
| APP 307's safeguards: permissions, a spending cap, a stop button, ask a human, undo | "Badge, Budget, Brake, Bell, Back." |
| APP 305's workbench | "Rules, Log, Check, Taster." |
| The three questions at SAFE's door: security, alignment, governance | "In, Alone, Owed." |
| LANG 301's order of work: examples, then a score, then steering | "Show, Score, Steer." |

### The founder's twelve door walk

"At the plaza I count the cuts on a crumb too small to see (MATH 101). I
seal yesterday's tickets in an envelope (ML 101). A burnt pizza sends
complaint slips back up the line (ML 202). The printer learns combo
numbers (LANG 101). A lamp finds the 'no' forty items back (LANG 201). The
wheel's dial turns (LANG 203). The slip runs out of room (APP 201). Ledger
pages get stapled on (APP 202). The chef fills in a form because it has no
phone (APP 203). The Maitre D' looks before saying 'served' (APP 301). The
Critic tastes against a rubric (PROD 201). The conveyor refills a slot the
moment a pie leaves (PROD 202)."

Four ways to drill it: walk it forwards, naming the picture at each door;
walk it backwards, naming what was carried in; start at a random door and
name its neighbours; and, for interviews, take two doors and say what the
second fixes that the first could not.

### Campus ideas, for the product session

These change what the app draws, so they are proposals for the product
session and not content to build now. The founder ruled on two of them on
2026-11-30: rooftop giants are story bible rule 12 (decision-27), and the
recommended link is a dumbwaiter (section 4).

1. **Rooftop giants.** Each building carries its hook on the roof as one
   giant object: a chili flake the size of a van on MATH 205, a wax sealed
   envelope on ML 101, a spinning wheel on LANG 203, a red stop button the
   size of a car on APP 307, half buried in flour, a sourdough jar on APP
   308, a door frame as tall as a tree on SAFE 301, pencilled up one side
   like a height chart. One absurd object on a calm campus.
2. **Doors that change state.** Until a building is finished its doorway
   shows the opening failure, smoke or a burnt pizza; afterwards it shows
   the fix and your key.
3. **Objects on the Requires roads.** The carried object lies on each
   road, so walking a program is picking objects up in order.
4. **Key ring charms.** Each key's bow is shaped like its building's
   picture. A "shake the ring" review shows ten shapes, and you name each
   course and its failure.
5. **The tape line on the map.** The robot's tape line grows across the
   districts as schools are finished.
6. **Dumbwaiters.** A dumbwaiter from a recommended course sends up only
   a single bite until that course is taken, and the whole dish afterwards.

## 6. The founder's first month: building the path while studying it

No AI Engineering episode exists yet. The month the founder promised is a
month to **build** the 12 course path, and the founder studies each course
as it is finished, as its first student. So this section is a build plan
with a study plan inside it, and it does not promise a number of courses.

**The order.** Build and study in path order, because each course opens on
the object the one before it hands over: MATH 101, ML 101, ML 202, LANG
101, LANG 201, LANG 203, APP 201, APP 202, APP 203, APP 301, PROD 201,
PROD 202. The interview topics arrive in that order too:

| Course | The kitchen is then trusted with | Interview topics it settles |
| --- | --- | --- |
| MATH 101 | its own numbers | logarithms, vectors and similarity, slope, probability, softmax, entropy, error bars |
| ML 101 | judging a recipe fairly | train, validation and test sets; overfitting; loss; bias and variance |
| ML 202 | adjusting a recipe | gradient descent; backpropagation; optimisers; regularisation |
| LANG 101 | reading a ticket | tokenization; byte pair encoding; embeddings |
| LANG 201 | the Head Chef's station | attention; queries, keys and values; positions; causal masking |
| LANG 203 | composing an answer | sampling and temperature; decoding; the KV cache |
| APP 201 | the ticket | prompting; the context window; structured output |
| APP 202 | the ledger | RAG; chunking; hybrid search; reranking |
| APP 203 | the tools | function calling; tool schemas; MCP |
| APP 301 | a whole order | the agent loop; planning; memory |
| PROD 201 | its own review | designing an eval; model judges; benchmarks |
| PROD 202 | a queue | batching; quantization; latency and cost |

**One course's build and study cycle.** The same six steps for every
course, and the founder is inside the loop from step 4:

1. *Outline.* Opus sets the episode list from the lessons that
   [coverage.md](coverage.md) maps to the course, and writes the fact
   tickets from primary sources.
2. *Story.* Fable drafts each episode from the building's opening failure:
   the mechanism table (kitchen thing, the idea it stands for, what the
   learner can infer from the picture alone), the one image, and where the
   picture breaks.
3. *Review.* Opus checks the maths and the facts; a story edit checks every
   image against the bar. An episode is finished when a review pass finds
   no high or medium finding and the low ones are fixed (decision-32).
4. *Study.* The founder takes the finished episode as a learner: predicts
   before each reveal, then says the plain statement aloud.
5. *Quiz.* Fable quizzes on it the same day and again later.
6. *Repair.* Every place the founder was confused is a defect report on
   the episode, not on the founder, and goes back to step 2 or 3.

**What can honestly fit in four weeks.** Nobody can say yet, and this
document will not guess. Two things decide it, and neither is known:

- *Episode counts.* The catalog says 6 to 12 episodes per course and has
  not set them (its open question 2). The path holds between 72 and 144
  episodes on that range.
- *Review passes per episode.* Each episode needs its correctness and story
  reviews repeated until one returns no high or medium finding
  (decision-32), and step 6 can reopen it.

What the plan does fix is the order of risk. Build MATH 101 first and
whole: it is the smallest course with the most reuse, Essential Maths has
two written episodes to draw on, and its cycle time is the first real
measurement. After it, the founder can choose between two honest shapes
with a number in hand: go deep, finishing each course before the next, or
go wide, building the opening episode and the plain statements of all 12
first, so that every interview topic has a first answer early, and filling
in afterwards. That choice is the founder's, and it should wait for the
MATH 101 measurement.

**What Fable does as companion.**

1. *Explain, twice.* First through the kitchen, then with no kitchen word
   in it. If the second version does not come easily, the first one was
   decoration, and that is a note for the course, not a failing of the
   learner.
2. *Quiz by retelling.* The standing question is "tell me the failure that
   opens this building, and why the fix works". A learner who can do that
   for twelve buildings can answer most first round questions on them.
3. *Ask where it breaks.* For each picture: where does the kitchen stop
   being true? This is the "Out of the kitchen" beat turned into a
   question, and it is the difference between knowing the story and
   knowing the idea.
4. *Walk the links.* Give two buildings on the path and ask what is
   carried between them. The hand off table above is the answer key.
5. *Interview mode.* The same idea asked the way an interviewer would,
   with a follow up one level deeper, and the follow up names the deeper
   course so the founder knows where the answer lives.
6. *Keep the burn book.* Every wrong or slow answer returns two days
   later and again the next week.

Four rituals give those moves a shape:

- *The 60 second walk.* Each morning, recite the kitchen pictures of the
  path in route order.
- *Tell the regular.* Explain the idea to the regular, a beginner, in
  kitchen words only. This tests the story.
- *The Critic's interview.* The Food Critic interviews the new cook, with
  each follow up one course deeper. This tests the plain statement.
- *Big Slice night.* Once a week Fable makes a claim the Big Slice way, a
  bare number or an overclaim, and the founder finds the flaw.

Fable does not mark its own explanations as correct. Where the founder
asks for a fact beyond the episode, Fable says which course teaches it and
that Opus checks it.

## 7. Catalog changes: what was proposed, and what was ruled

Four proposals were approved by the founder on 2026-11-26 and are now in
[outline.md](outline.md); the record is in [coverage.md](coverage.md),
"Founder rulings, 2026-11-26, curriculum design".

1. **Two stage long programs (applied).** Program lengths run from 16
   courses to 23, counting the foundation year, core, two electives and a
   capstone. Real degrees differ in length, so the spread is not wrong in
   itself; it matters because the two longest are the two a learner is
   most likely to start because of the news, and a 23 course promise reads
   as a wall. Each now has a named halfway point where a learner can stop
   with something real:
   - *Agent Systems Engineering, stage 1, the Agent Builder diploma:* APP
     201 to APP 301, APP 305, PROD 201, PROD 204, SAFE 201 and the capstone
     CAP 402. A graduate can build one agent on tools and retrieval, give
     it a workbench, trace and evaluate what it did, defend it against
     injected instructions, and has built an agent harness by hand.
   - *AI Safety, stage 1, the AI Security diploma:* APP 201 to APP 301,
     SAFE 201, SAFE 203 and PROD 201. A graduate can attack and defend an
     AI application, through its prompts and through its tools, measure
     whether it treats groups differently, and evaluate it. Stage 2 is
     alignment (LANG 301, ML 301, SAFE 202) and brings the capstone.
2. **Voice as an optional stage (applied).** Agent Systems Engineering has
   a voice stage: the whole core, then MEDIA 202 and APP 303.
3. **MATH 302 split (applied).** MATH 302 is Signals and the new MATH 303
   is Graphs, so each building has one failure and one door.
4. **Two labels (applied).** APP 101 is the first door on the plaza and
   LANG 201 is the gate out of the foundation year.

Still only a proposal, with no catalog change asked for:

1. **Survey courses carry the story least well.** LANG 302, MEDIA 304 and
   to a lesser degree ML 201 and LANG 205 are lists of models or tasks.
   Each should be written as a tour led by one character with one
   recurring question ("what did this kitchen change, and what did it
   cost?"), and drafted last, once the neighbouring courses fix the
   mechanisms they reuse. The tours have names: LANG 302 is Open House
   with the Overseer, each layout a renovated kitchen with its bill stuck
   to the fridge; MEDIA 304 is The One Chef Band; ML 201 is The Dining
   Room Rearranged; LANG 205 is On the Phone.

## Founder rulings, 2026-11-30

The open points of this design, ruled by the founder one at a time in the
content session of 2026-11-30.

1. **The thread.** "Who is trusted with the keys" is the one thread, and
   each school keeps its own visitor who raises the stakes (section 1, "The
   stakes"). The Critic is not every school's clock: a countdown fits a
   seven week course, not a catalog studied over months.
2. **The central mechanisms.** Seven are kept as drafted. MEDIA's was
   redrafted so that hearing is inside the mechanism, not beside it
   (section 2).
3. **The openings marked "fairly".** Eight openings in section 3 are marked
   "fairly" (ML 201, LANG 205, LANG 302, MEDIA 303, MEDIA 304, APP 204,
   APP 308, SAFE 301). Each gets its second draft when its course is
   drafted, not before; LANG 201 and LANG 302, rewritten once already
   because their first pictures taught something false, are checked again
   then.
4. **The regular's finale.** Approved for the last capstone only: the
   regular orders the same margherita everywhere else, in every course,
   and says "Something new today" once, as the university's final scene.

The suggested changes to the two source texts were all approved:

- [show-guide.md](show-guide.md): the Heated Delivery Bag became hotel
  pans holding each earlier item's prep; the Kitchen Overseer no longer has an encoder;
  the Secret Key Stamp is evidence over many words, not proof; Module 5
  names no model version; Module 6 names fast "System 1" models and JEPA;
  the cast table carries a want, flaw and line for each character in it,
  moved there from "Running gags and jokes" above.
- The legend of [story-bible.md](../../essential-maths/docs/story-bible.md)
  became the [university legend](../../university/legend.md), which every
  course appends to, with eleven of the objects this design adds; the rest
  join it when their courses are drafted.
- story-bible.md, "Rules every episode keeps", gained two rules: one joke
  that holds the idea, and one rooftop object per building. The rooftop
  rule binds the campus art, so it is also a decision for the platform.

## Facts for Opus to check

Pictures in this file imply the facts below. None is taken from a primary
source yet.

1. Mixture of experts sends every token to the same fixed number of
   experts; its gain is more parameters at the same compute per token;
   every expert stays in memory; experts do not specialise in topics a
   person would name. (LANG 302)
2. In a model that writes forward, attention compares each item with every
   earlier one, so its cost still grows with the square of the length.
   (LANG 201, the Overseer's flaw)
3. Encoders of the BERT kind attend in both directions; models that write
   use a causal mask. (LANG 201)
4. Image patches projected into a language model are vectors that match
   no word of its vocabulary. (MEDIA 302)
5. Cosine similarity depends on direction and not on length. (MATH 201)
6. No known defence fully separates instructions from data in a prompt.
   (SAFE 201)
7. The KV cache stores keys and values once per token for reuse at later
   steps, and is a different thing from a cache of whole responses. (LANG
   203, PROD 202, PROD 302)
8. Quantization keeps every weight and stores it at lower precision.
   (PROD 202)
9. Latent diffusion works on a compressed code of the image. (MEDIA 303)
10. Byte pair encoding gives frequent sequences one token and spells rare
    words in smaller pieces; a model does not see the letters inside a
    token. (LANG 101)
11. The surprise of a confident wrong guess has no upper limit. (MATH 204)
12. Multiplying an adjacency matrix by itself counts routes of two steps.
    (MATH 303)
13. A spectrogram records the strength (magnitude) of each frequency band
    over time, and drops the phase. (MEDIA 202)
14. Decision trees split parallel to the axes; a support vector machine
    finds the widest margin. (ML 201)
15. Automatic differentiation records operations going forward and
    replays them in reverse. (ML 203)
16. With every agent talking to every other, the pairs grow as
    `n(n - 1) / 2`; one supervisor needs `n - 1` lines. (APP 302)
17. A GAN's generator can settle on a few outputs that fool the
    discriminator. (MEDIA 301 joke)
18. Model judges have measurable biases, such as favouring a position.
    (the Food Critic's flaw)
19. Differential privacy adds deliberate noise. (SAFE 203 joke)
20. Some unified models generate images by a second method inside the
    same model, as their Transfusion lesson's title says. (MEDIA 304)
21. In MCP a server can ask the model or the user for input, and skills
    load a name and description before the full skill. (APP 204)
22. The bible's numbers used here: a dough ball cut by 0.95 ten times,
    and one real attack among eleven beeping tickets. (MATH 203)
23. A text watermark is detected statistically over many words, not
    proved from one (Kirchenbauer and others, 2023). (show guide, the
    Secret Key Stamp)
24. A JEPA predicts a learned summary of a hidden part rather than its raw
    inputs (Assran and others, 2023). (show guide Module 6; MEDIA 203)
25. "System 1" and "System 2" name fast, automatic and slow, deliberate
    thinking in people; Kahneman (2011) made the contrast popular and
    credits the names to Stanovich and West. "System 1 model" borrows the
    name for a model that answers with no reasoning trace written first,
    and is not System 1 in that sense. (show guide Module 6; LANG 302)

Checked by Opus on 2026-11-27:

- Item 21 against the MCP specification dated 2026-07-28, through the
  context7 documentation tool: a server asking the user for input
  (elicitation) is confirmed; a server asking the client's model
  (sampling) is deprecated in that version and remains for at least twelve
  months. APP 204 now says so, and its two way socket must not present
  sampling as current.
- Item 22 against the story bible: 0.95 to the power 10 is 0.599, and one
  attack among eleven beeps matches its Bayes grid (about 9 percent).
- Item 1 needs one caveat in the episode: a fixed number of experts per
  token is the common router; other routers, where experts choose tokens,
  exist.
- Item 13: "pitch" should read "frequency" in the episode text.
- Items 2 to 12 and 14 to 20 agree with standard references as Opus knows
  them; each is still checked against a primary source when its episode
  is written.
- Items 2 and 13 were reworded on 2026-11-30, after this check (item 2 for
  a model that writes forward, item 13 from pitch to frequency), and items
  23 to 25 were added then; none of these is checked yet.
