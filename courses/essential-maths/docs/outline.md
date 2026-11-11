# Essential Maths and Stats: outline

The Math Kitchen, a lean prequel to the AI Engineering course, told in the
same Le Last Slice pizzeria. This is the plan the episode tickets are drafted
from; every concept id is defined in [concepts.md](concepts.md).

## The promise

Learn the maths an AI engineer actually uses, one kitchen incident at a time:
the vectors, slopes, probabilities and measures of surprise that explain what
the Head Chef does. Then learn the statistics that tell a real improvement
from a lucky night, so every score you report carries an honest error bar.

## How to read an episode

- **Title:** a working title that names the incident, as the show does.
- **Idea:** the one thing the episode teaches.
- **Kitchen move:** the pizzeria picture, using the cast of the
  [show guide](../../ai-engineering/docs/show-guide.md).
- **Concepts:** the ids this episode introduces.
- **Prerequisites:** ids from earlier episodes that it builds on, generated
  from concepts.md so the two files cannot disagree.
- **Needed by:** the AI Engineering modules that link here, by module number
  and the topic named in the show guide. Lesson level links wait for the
  lesson list; see the open questions.
- **Sources:** the spine topic in
  [`math-for-llms`](https://github.com/RiazML/math-for-llms) (MIT licence),
  read for structure only and never copied, plus at least one primary
  source. Every citation was checked against the source, its index entry
  or its publisher's contents; see the review log for the last seven.

## Seasons at a glance

| Season | Title | Episodes | Spine chapters |
| --- | --- | --- | --- |
| 1 | The Pantry Scales | 2 | 01, 10, 15 |
| 2 | The Prep Table | 5 | 01, 02, 03, 15 |
| 3 | The Taste Adjustments | 3 | 04, 05 |
| 4 | The Order Wheel | 6 | 04, 06, 13, 15 |
| 5 | The Surprise Meter | 3 | 09, 15 |
| 6 | The Recipe Tuning | 6 | 05 to 09, 13, 21 |
| 7 | The Tasting Panel | 7 | 06, 07, 15, 17; four topics added from primary sources |

Seven seasons, 32 episodes, 158 concepts.

## Why 32 episodes

The founder kept 32 on 2026-11-04. The product plan named about 28. Its file
(`course/math.json`) is not in this repository, so this outline was built fresh
rather than compared episode by episode. Twenty eight episodes cover what the AI
Engineering modules link to. The other four are the statistics the brief asked
for that have no topic of their own in spine chapters 01 to 09: the central
limit theorem (7.2), confidence intervals for an eval score (7.3), the bootstrap
(7.4), and experiment design with A/B tests (7.6). Merging them into neighbours
would leave the tasting panel, Module 13, without the tools to judge its own
numbers.

## Season 1: The Pantry Scales

Numbers before anything else: how logs tame tiny probabilities, and how a
computer stores a number at all.

### 1.1 The Order Book That Ran Out of Zeros

- **Slug:** `logs-turn-products-into-sums`
- **Idea:** a logarithm turns a long product into a sum, so the probability
  of a long sequence stays a number the kitchen can write down.
- **Kitchen move:** the Head Chef scores a known 400 topping banquet
  order: before reading each topping off the ticket it guesses what comes
  next, and tallies the chance its guess gave the topping really there, one
  in ten each. The tally reads 0.0: the true chance, `0.1^400`, is
  `1e-400`, far below the smallest positive 64 bit float (about
  `4.9e-324`), so it rounds to zero (underflow). Writing down logs
  instead, the chef adds 400 copies of `ln(0.1)` and gets about -921.03,
  easy to store and compare. Nothing in the tally changes when the calls
  lean on each other:
  each chance was already a chance given the toppings before it, and the
  chain rule (4.5) makes their product the chance of the whole order.
- **Concepts:** `function`, `function-composition`, `summation-notation`,
  `product-notation`, `exponential-function`, `logarithm`, `log-of-product`
- **Prerequisites:** none.
- **Needed by:** Module 2 (softmax is built from exponentials, and the
  training loss from logs); Module 7 (DPO is written in log probability
  ratios between the tuned chef and the reference chef).
- **Sources:**
  - Spine: `01-Mathematical-Foundations/04-Summation-and-Product-Notation`
    (sections 2, 3 and 5.5); `01-Mathematical-Foundations/03-Functions-and-Mappings`
    (sections 2 and 4).
  - Primary: Goodfellow, Bengio and Courville, Deep Learning (MIT Press,
    2016), chapter 4, "Numerical Computation" (overflow and underflow);
    Blitzstein and Hwang, Introduction to Probability, 1st edition (CRC,
    2015), appendix A, "Math" (the edition checked; the 2nd edition PDF
    would not download).

### 1.2 The Scale That Rounded the Salt to Nothing

- **Slug:** `floating-point-and-quantization`
- **Idea:** a computer stores a number with a fixed count of significant
  bits, so most values are rounded; fewer bits save memory at the price of
  more rounding, which is all quantization is.
- **Kitchen move:** the space saver from Module 0 swaps the kitchen's fine
  scale for a cheap coarse one to fit more ovens in the room. In bf16 a pinch
  of 0.001 added to 1 rounds straight back to 1, because the gap after 1 is
  `2^-7` and 0.001 is less than half of it. Going down to int8, each tray
  gets its own scale factor, as group wise quantization does, so one huge
  weight on another tray cannot round a tray of small ones flat.
- **Concepts:** `floating-point-number`, `rounding-error`, `machine-epsilon`,
  `overflow-and-underflow`, `low-precision-format`, `quantization`
- **Prerequisites:** none.
- **Needed by:** Module 0 (quantization, the space saver); Module 12 (GGUF
  and Ollama run quantized local weights); Module 16 (number formats on GPUs
  and TPUs).
- **Sources:**
  - Spine: `01-Mathematical-Foundations/01-Number-Systems` (sections 3 to 5);
    `10-Numerical-Methods/01-Floating-Point-Arithmetic` (sections 2, 3 and
    5); `15-Math-for-LLMs/11-Quantization-and-Distillation` (section 2, the
    affine quantizer only).
  - Primary: Goldberg, "What Every Computer Scientist Should Know About
    Floating-Point Arithmetic", ACM Computing Surveys 23(1):5 to 48, 1991
    (read in Oracle's edited reprint); Micikevicius et al., "Mixed Precision
    Training", arXiv:1710.03740; Kalamkar et al., "A Study of BFLOAT16 for
    Deep Learning Training", arXiv:1905.12322; Jacob et al., "Quantization
    and Training of Neural Networks for Efficient Integer-Arithmetic-Only
    Inference", arXiv:1712.05877; Dettmers et al., "LLM.int8(): 8-bit Matrix
    Multiplication for Transformers at Scale", arXiv:2208.07339; Dettmers et
    al., "QLoRA: Efficient Finetuning of Quantized LLMs", arXiv:2305.14314;
    Goodfellow, Bengio and Courville, Deep Learning, section 4.1 (underflow);
    NIST DLMF, section 4.2 (powers); the Python 3 documentation: the
    floating point tutorial, `sys.float_info`, `struct`, `round()` and
    `int.bit_length()`.
  - IEEE Std 754-2019 itself is paywalled and was not opened, so it is not
    cited; its rules come through Goldberg and the Python documentation.

## Season 2: The Prep Table

Vectors and matrices: how the kitchen compares flavours, converts recipes
and keeps track of where each topping sits.

### 2.1 Two Pizzas, One Flavour

- **Slug:** `vectors-and-cosine-similarity`
- **Idea:** two items are similar when their vectors point the same way;
  cosine similarity measures the angle and ignores the length.
- **Kitchen move:** the Pantry Ledger stores each recipe as a list of
  flavour amounts. A family size margherita and a personal one have very
  different amounts but the same proportions, so their arrows point the same
  way and the ledger files them together, matching by flavour profile
  rather than by spelling.
- **Concepts:** `vector`, `linear-combination`, `dot-product`, `vector-norm`,
  `unit-vector`, `sine-and-cosine`, `cosine-similarity`
- **Prerequisites:** `summation-notation`
- **Needed by:** Module 0 (RAG, the pantry ledger); Module 3 (attention
  scores are dot products of queries and keys); Module 9 (vector search,
  approximate nearest neighbour search, hybrid search).
- **Sources:**
  - Spine: `02-Linear-Algebra-Basics/01-Vectors-and-Spaces` (sections 2, 5
    and 6).
  - Primary: Strang, ZoomNotes for Linear Algebra ("Wellesley-Cambridge
    Press", 2021, posted with MIT OpenCourseWare 18.06), sections 1.1 and
    1.2; Strang and Herman, Calculus Volume 3 (OpenStax, 2016), sections 2.1
    and 2.3; Abramson, Precalculus 2e (OpenStax, 2021), sections 5.1, the
    counterclockwise rule, and 5.2, the unit circle; Manning, Raghavan and
    Schutze, Introduction to Information Retrieval (Cambridge, 2008),
    chapter 6, section 6.3, the vector space model and cosine scoring (read
    in the Internet Archive's copy); Vaswani et al., "Attention Is All You
    Need", arXiv:1706.03762, section 3.2.1; the Python 3 documentation:
    `math` and the built in exceptions.
  - Strang, Introduction to Linear Algebra, 5th edition
    ("Wellesley-Cambridge Press", 2016), sections 1.1 and 1.2, could not be
    opened: its website posts only sections 1.3 and 12.1 as samples, so it
    is not cited.

### 2.2 The Recipe Converter

- **Slug:** `matrices-as-converters`
- **Idea:** a matrix is a converter that turns one list of numbers into
  another; multiplying matrices chains converters, and the shapes must fit.
- **Kitchen move:** the Kitchen Overseer pins up a conversion chart: each
  row turns the full ingredient list into one flavour score. The Prep Light
  Rig applies three such charts, Q, K and V, to every item on the counter. A
  whole tray of order tickets processed at once is a batch: a stack of
  ingredient lists, a tensor, all run through the same fixed charts.
- **Concepts:** `matrix`, `matrix-vector-product`, `linear-map`,
  `matrix-multiplication`, `transpose`, `tensor`
- **Prerequisites:** `vector`, `dot-product`, `function`,
  `linear-combination`, `function-composition`
- **Needed by:** Module 2 (a layer is a matrix multiply); Module 3 (the Q, K
  and V projections and the score matrix); Module 15 (a vision transformer
  flattens patches and projects them); Module 16 (GPUs and TPUs run the
  matrix math).
- **Sources:**
  - Spine: `02-Linear-Algebra-Basics/02-Matrix-Operations` (sections 2 and
    4); `01-Mathematical-Foundations/05-Einstein-Summation-and-Index-Notation`
    (sections 2 and 3); `03-Advanced-Linear-Algebra/04-Linear-Transformations`.
  - Primary: Strang, 5th edition, sections 1.3, 2.4, 2.7 (transposes) and
    8.1; Goodfellow et al., chapter 2, "Linear Algebra"; Vaswani et al.,
    "Attention Is All You Need", arXiv:1706.03762, section 3.2; Dosovitskiy
    et al., "An Image is Worth 16x16 Words", arXiv:2010.11929, section 3.1.

### 2.3 The Turntable That Knew Every Seat

- **Slug:** `rotations-and-rope`
- **Idea:** rotating query and key by angles set by their positions makes
  their match depend on how far apart they sit, not on where.
- **Kitchen move:** each topping's tag on the Prep Light Rig sits on a
  turntable that turns a fixed step per seat along the counter. Two tags
  compared at seats 3 and 7 differ by the same turn as tags at seats 103 and
  107, so the rig reads the gap between seats directly.
- **Concepts:** `orthogonal-vectors`, `orthogonal-matrix`,
  `rotation-matrix`, `rotary-position-embedding`
- **Prerequisites:** `dot-product`, `unit-vector`, `matrix-multiplication`,
  `transpose`, `sine-and-cosine`
- **Needed by:** Module 3 (rotary position embeddings, RoPE).
- **Sources:**
  - Spine: `03-Advanced-Linear-Algebra/05-Orthogonality-and-Orthonormality`
    (sections 2 and 3); `15-Math-for-LLMs/04-Positional-Encodings`
    (section 6, with the defect noted below).
  - Primary: Su et al., "RoFormer: Enhanced Transformer with Rotary Position
    Embedding", arXiv:2104.09864; Strang, 5th edition, section 4.4.

### 2.4 The Sticky Notes on the Master Cookbook

- **Slug:** `rank-and-low-rank`
- **Idea:** a change to a big matrix that has low rank can be stored as two
  thin matrices, which is why LoRA trains so few numbers.
- **Kitchen move:** the Sous Chef will not rewrite the master cookbook, a
  4096 by 4096 grid. He pins on two thin strips, 4096 by 8 and 8 by 4096,
  whose product is the change: 65,536 numbers instead of 16,777,216, about
  0.4 percent.
- **Concepts:** `linear-independence`, `matrix-rank`,
  `low-rank-factorisation`
- **Prerequisites:** `linear-combination`, `matrix`, `matrix-multiplication`
- **Needed by:** Module 7 (LoRA); Module 0 (fine tuning, the adjuster).
- **Sources:**
  - Spine: `02-Linear-Algebra-Basics/05-Matrix-Rank` (sections 1, 2, 5.1 and
    8.2).
  - Primary: Strang, 5th edition, chapter 3, "Vector Spaces and Subspaces",
    sections 3.4 and 3.5; Hu et al., "LoRA: Low-Rank Adaptation of Large
    Language Models", arXiv:2106.09685.

### 2.5 The Three Strongest Flavours

- **Slug:** `svd-and-best-low-rank`
- **Idea:** every matrix splits into an orthogonal map (a rotation, possibly
  with a reflection), a stretch along the axes and another orthogonal map;
  keeping only the biggest stretches gives a best approximation of low rank in
  squared error.
- **Kitchen move:** the Head Chef's tasting notes for a thousand dishes, one
  dish per row, are first centred, by subtracting the average dish, then boiled
  down to the few flavour directions along which the dishes vary most: principal
  component analysis. By the theorem of Eckart and Young, keeping the strongest
  three gives a table of rank at most three that is as close to the centred
  notes, in total squared error, as any such table can be; it is the only
  closest one when the third strongest stretch is strictly larger than the
  fourth.
- **Concepts:** `eigenvector`, `singular-value-decomposition`,
  `truncated-svd`, `principal-component-analysis`
- **Prerequisites:** `matrix-vector-product`, `rotation-matrix`,
  `orthogonal-matrix`, `matrix-multiplication`, `transpose`,
  `low-rank-factorisation`
- **Needed by:** Module 5 (the Muon optimizer replaces each momentum update
  with the nearest matrix with orthonormal rows or columns, `U V^T` from its
  SVD, approximated by a Newton Schulz iteration); Module 7 (LoRA rests on
  the hypothesis that the weight change during adaptation has low intrinsic
  rank).
- **Sources:**
  - Spine: `03-Advanced-Linear-Algebra/01-Eigenvalues-and-Eigenvectors`;
    `03-Advanced-Linear-Algebra/02-Singular-Value-Decomposition` (sections 1,
    2 and 4.2).
  - Primary: Strang, 5th edition, chapter 6, "Eigenvalues and
    Eigenvectors", and chapter 7, "The Singular Value Decomposition (SVD)",
    with section 7.3, "Principal Component Analysis (PCA by the SVD)";
    Eckart and Young, "The Approximation of One Matrix by Another of Lower
    Rank", Psychometrika 1(3):211 to 218, 1936; Jordan, "Muon: An optimizer
    for hidden layers in neural networks", blog post, 8 December 2024,
    kellerjordan.github.io/posts/muon.

## Season 3: The Taste Adjustments

Calculus as tasting: how much does the sauce change when one knob moves, and
who along the line is to blame for a bad pizza.

### 3.1 One Pinch Too Many

- **Slug:** `derivatives`
- **Idea:** a derivative is the rate at which the output changes per tiny
  change of the input: the slope.
- **Kitchen move:** the Head Chef adds one tiny pinch of salt, tastes, and
  notes how much saltier the sauce got per pinch. Near the current recipe that
  ratio predicts the next pinch well; far away it does not.
- **Concepts:** `limit`, `derivative`, `differentiation-rules`,
  `linear-approximation`
- **Prerequisites:** `function`, `exponential-function`, `logarithm`
- **Needed by:** Module 1 (fitting regression lines); Module 2 (gradient
  descent).
- **Sources:**
  - Spine: `04-Calculus-Fundamentals/01-Limits-and-Continuity`;
    `04-Calculus-Fundamentals/02-Derivatives-and-Differentiation` (sections
    1 to 3, 5.3 and 8).
  - Primary: OpenStax, Calculus Volume 1, chapter 3, "Derivatives";
    Goodfellow et al., chapter 4, "Numerical Computation".

### 3.2 The Sauce With Forty Knobs

- **Slug:** `gradients`
- **Idea:** the gradient collects the slope along every knob into one arrow
  that points where the output rises fastest.
- **Kitchen move:** the sauce station has forty knobs: salt, sugar, basil,
  heat and the rest. The chef nudges one knob at a time, holding the others
  still, and writes each effect on a card. The forty cards together form an
  arrow toward "more intense"; walking against it is how Season 6 fixes a
  ruined sauce.
- **Concepts:** `partial-derivative`, `gradient`
- **Prerequisites:** `derivative`, `vector`, `vector-norm`
- **Needed by:** Module 2 (gradient descent and backpropagation).
- **Sources:**
  - Spine: `05-Multivariate-Calculus/01-Partial-Derivatives-and-Gradients`
    (sections 3, 4 and 6.1).
  - Primary: OpenStax, Calculus Volume 3, chapter 4, "Differentiation of
    Functions of Several Variables", sections 4.3 and 4.6; Goodfellow et
    al., chapter 4.

### 3.3 Blaming the Right Cook

- **Slug:** `chain-rule-and-backpropagation`
- **Idea:** backpropagation is the chain rule run backwards through the
  computation, so one backward pass prices every weight's share of the
  error.
- **Kitchen move:** a pizza comes back burnt. Instead of quizzing every cook
  separately, the pass sends the complaint back down the line: each station
  multiplies the complaint it receives by how strongly its output responds
  to its input, its local derivative, and passes that product upstream, so
  every station learns its share in one trip. The catch: after twenty
  stations a message passed through mostly small factors fades to nothing,
  or through mostly large ones it turns into a roar.
- **Concepts:** `chain-rule`, `jacobian`, `computational-graph`,
  `backpropagation`, `vanishing-and-exploding-gradients`
- **Prerequisites:** `derivative`, `function-composition`,
  `partial-derivative`, `matrix`, `matrix-multiplication`, `gradient`
- **Needed by:** Module 2 (backpropagation; vanishing and exploding
  gradients; RMSNorm keeping layered balances stable).
- **Sources:**
  - Spine: `05-Multivariate-Calculus/02-Jacobians-and-Hessians`;
    `05-Multivariate-Calculus/03-Chain-Rule-and-Backpropagation` (sections
    1 to 4 and 6); `05-Multivariate-Calculus/05-Automatic-Differentiation`
    (sections 2 and 4).
  - Primary: Rumelhart, Hinton and Williams, "Learning representations by
    back-propagating errors", Nature 323:533 to 536, 1986; Baydin et al.,
    "Automatic Differentiation in Machine Learning: a Survey", JMLR
    18(153):1 to 43, 2018; Pascanu, Mikolov and Bengio, "On the difficulty
    of training Recurrent Neural Networks", arXiv:1211.5063; Zhang and
    Sennrich, "Root Mean Square Layer Normalization", arXiv:1910.07467.

## Season 4: The Order Wheel

Probability: how chances combine, how evidence changes them, and how the
Head Chef picks the next topping.

### 4.1 Ten Steps at Ninety Five Percent

- **Slug:** `probability-and-independence`
- **Idea:** when steps succeed independently, their chances multiply, so a
  long chain of reliable steps is much less reliable than any one of them.
- **Kitchen move:** the Maitre D' runs a wedding order in ten steps: check
  inventory, call the supplier, book the van and so on. Each works 95
  percent of the time, yet all ten work only `0.95^10`, about 60 percent of
  the time.
- **Concepts:** `sample-space-and-event`, `probability`, `complement-rule`,
  `conditional-probability`, `independence`
- **Prerequisites:** `function`
- **Needed by:** Module 10 (the agent loop); Module 11 (workflows as chains
  of nodes with conditional paths).
- **Sources:**
  - Spine: `06-Probability-Theory/01-Introduction-and-Random-Variables`
    (sections 2 to 4).
  - Primary: Blitzstein and Hwang, 2nd edition, chapter 1, "Probability and
    counting", and chapter 2, "Conditional probability", sections 2.2 and
    2.5.

### 4.2 The Guard Who Cried Injection

- **Slug:** `bayes-rule-and-base-rates`
- **Idea:** Bayes' rule turns "how often the alarm fires on attacks" into
  "how often an alarm means an attack", and a rare attack makes most alarms
  false.
- **Kitchen move:** one ticket in a thousand is malicious. The Kitchen
  Guard's scanner catches 99 percent of them and wrongly flags 1 percent of
  honest tickets. When it beeps, the ticket is malicious only about 9
  percent of the time, so the guard learns to check before throwing a
  regular out.
- **Concepts:** `law-of-total-probability`, `bayes-rule`, `base-rate`
- **Prerequisites:** `conditional-probability`, `summation-notation`
- **Needed by:** Module 14 (prompt injection defences and guardrails).
- **Sources:**
  - Spine: `06-Probability-Theory/01-Introduction-and-Random-Variables`
    (sections 3.5 and 3.6).
  - Primary: Blitzstein and Hwang, 2nd edition, chapter 2, section 2.3,
    "Bayes' rule and the law of total probability".

### 4.3 The Topping Wheel and the Dough Scale

- **Slug:** `random-variables-and-distributions`
- **Idea:** a distribution lists how likely each value is: a table of
  probabilities for countable outcomes, a density curve for measurements.
- **Kitchen move:** the topping wheel is cut into wedges, one per topping,
  each sized by its probability: a categorical distribution. The dough
  scale reads a weight that clusters around 250 grams in a bell: a Gaussian,
  where only areas under the curve are probabilities.
- **Concepts:** `random-variable`, `probability-mass-function`, `integral`,
  `probability-density-function`, `bernoulli-distribution`,
  `categorical-distribution`, `gaussian-distribution`
- **Prerequisites:** `probability`, `function`, `limit`,
  `summation-notation`, `exponential-function`
- **Needed by:** Module 4 (the next token is a draw from a categorical
  distribution); Module 6 (diffusion language models clean noise into
  dough); Module 15 (diffusion models and VAEs work with Gaussian noise).
- **Sources:**
  - Spine: `06-Probability-Theory/01-Introduction-and-Random-Variables`
    (sections 5 to 7); `06-Probability-Theory/02-Common-Distributions`
    (sections 2.1, 2.5 and 3.2); `04-Calculus-Fundamentals/03-Integration`
    (section 2).
  - Primary: Blitzstein and Hwang, 2nd edition, chapter 3, "Random variables
    and their distributions", and chapter 5, "Continuous random variables";
    Ho, Jain and Abbeel, "Denoising Diffusion Probabilistic Models",
    arXiv:2006.11239.

### 4.4 Why the Light Rig Was Too Bright

- **Slug:** `expectation-and-variance`
- **Idea:** expectation is the long run average and variance the spread;
  for uncorrelated pieces, variances add, which is why attention divides by
  `sqrt(d_k)`. Covariance and correlation measure how two quantities move
  together, and zero correlation is weaker than independence.
- **Kitchen move:** each light on the Prep Light Rig sums `d_k` small matches.
  If each match has mean 0 and variance 1 and the matches are uncorrelated, as
  the footnote in Vaswani et al. assumes, the total of 64 matches swings with a
  standard deviation of 8, so the brightest light blinds the rest. Dimming every
  light by `sqrt(64) = 8` brings the swing back to about 1.
- **Concepts:** `expectation`, `linearity-of-expectation`, `variance`,
  `standard-deviation`, `independent-random-variables`, `covariance`,
  `correlation`, `variance-of-a-sum`
- **Prerequisites:** `random-variable`, `probability-mass-function`,
  `probability-density-function`, `independence`
- **Needed by:** Module 3 (scores scaled by `sqrt(d_k)`); Module 2 (RMSNorm
  divides by a root mean square); Module 18 (a latency budget adds up the
  expected time of each stage).
- **Sources:**
  - Spine: `06-Probability-Theory/04-Expectation-and-Moments` (sections 2 to
    4, including 4.3, independence and zero covariance, and 4.4, variance of
    sums).
  - Primary: Blitzstein and Hwang, 2nd edition, chapter 4, "Expectation",
    and chapter 7, "Joint distributions" (covariance and correlation);
    Vaswani et al., arXiv:1706.03762, section 3.2.1, footnote 4 on the
    variance of the dot product.

### 4.5 The Chef Who Guesses One Topping at a Time

- **Slug:** `chain-rule-of-probability`
- **Idea:** the probability of a whole sequence is the product of each
  item's probability given everything before it, which is exactly what a
  language model predicts.
- **Kitchen move:** the Head Chef builds every pizza one topping at a time,
  each choice depending on the toppings already down. The chance of the
  finished pizza is the chance of the first topping, times the second given
  the first, and so on. It never peeks at toppings not yet placed, which is
  the causal mask.
- **Concepts:** `joint-distribution`, `marginal-distribution`,
  `conditional-distribution`, `chain-rule-of-probability`,
  `autoregressive-model`, `covariance-matrix`
- **Prerequisites:** `random-variable`, `summation-notation`, `integral`,
  `conditional-probability`, `product-notation`, `categorical-distribution`,
  `covariance`, `matrix`, `vector`
- **Needed by:** Module 0 (the LLM predicts the next ingredient); Module 3
  (causal masking); Module 4 (generating and streaming one token at a time).
- **Sources:**
  - Spine: `06-Probability-Theory/03-Joint-Distributions` (sections 2, 3
    and 5.3, the covariance matrix);
    `15-Math-for-LLMs/05-Language-Model-Probability` (sections 1 and 2).
  - Primary: Blitzstein and Hwang, 2nd edition, chapter 7, "Joint
    distributions"; Bengio, Ducharme, Vincent and Jauvin, "A Neural
    Probabilistic Language Model", JMLR 3:1137 to 1155, 2003.

### 4.6 The Dial Labelled Temperature

- **Slug:** `softmax-temperature-and-sampling`
- **Idea:** softmax turns raw scores into a probability wheel; temperature
  reshapes the wheel, and top k and top p trim it before the spin.
- **Kitchen move:** the Head Chef's scores for each next topping become wedges
  on the topping wheel. Turning the dial down grows the favourite and shrinks
  the long tail; a strong runner up can grow too while the dial is still high.
  In the limit the whole wheel goes to the favourite, or is shared equally among
  several favourites if their scores tie, so the chef bakes exactly. Turning it
  up evens the wedges out. Top k keeps only the `k` biggest wedges; top p keeps
  the biggest wedges until they cover a share `p` of the wheel. The wheel is
  computed with the log sum exp trick, so huge scores never overflow the
  kitchen's scales.
- **Concepts:** `logit`, `softmax`, `softmax-temperature`, `log-sum-exp`,
  `greedy-decoding`, `top-k-sampling`, `top-p-sampling`
- **Prerequisites:** `vector`, `exponential-function`,
  `categorical-distribution`, `summation-notation`, `logarithm`,
  `overflow-and-underflow`, `autoregressive-model`
- **Needed by:** Module 2 (softmax turns flavour scores into
  probabilities); Module 3 (attention weights are a softmax); Module 4
  (temperature, top k and top p); Module 5 (a mixture of experts router
  picks experts from softmax scores); Module 12 (speculative decoding
  accepts or rejects drafted tokens by comparing two next token
  distributions).
- **Sources:**
  - Spine: `13-ML-Specific-Math/02-Activation-Functions` (sections 7.1 and
    7.2); `15-Math-for-LLMs/05-Language-Model-Probability` (sections 3 and
    7); `10-Numerical-Methods/01-Floating-Point-Arithmetic` (section 6.2,
    stable softmax and log sum exp).
  - Primary: Goodfellow et al., chapter 6, "Deep Feedforward Networks"
    (softmax output units), and chapter 4, "Numerical Computation"
    (overflow in softmax); Holtzman et al., "The Curious Case of Neural
    Text Degeneration", arXiv:1904.09751; Fan, Lewis and Dauphin,
    "Hierarchical Neural Story Generation", arXiv:1805.04833; Hinton,
    Vinyals and Dean, "Distilling the Knowledge in a Neural Network",
    arXiv:1503.02531; Shazeer et al., "Outrageously Large Neural Networks",
    arXiv:1701.06538; Leviathan, Kalman and Matias, "Fast Inference from
    Transformers via Speculative Decoding", arXiv:2211.17192.

## Season 5: The Surprise Meter

Information theory: surprise as a number, the loss every language model
trains on, and the leash that keeps a tuned chef close to the original.

### 5.1 The Pizzeria Where Nothing Surprised Anyone

- **Slug:** `entropy`
- **Idea:** entropy is the average surprise of a distribution: zero when
  the outcome is certain, largest when every outcome is equally likely.
- **Kitchen move:** in one pizzeria every customer orders a margherita, and
  the surprise meter never moves. In another, eight pizzas are ordered
  equally often, and every order is worth 3 bits of news. Raising the
  temperature dial from 4.6 pushes the Head Chef toward the second pizzeria.
- **Concepts:** `surprisal`, `entropy`, `bits-and-nats`
- **Prerequisites:** `logarithm`, `probability`, `expectation`
- **Needed by:** Module 4 (temperature trades predictability for variety).
- **Sources:**
  - Spine: `09-Information-Theory/01-Entropy` (sections 1 to 3).
  - Primary: Shannon, "A Mathematical Theory of Communication", Bell System
    Technical Journal 27:379 to 423 and 623 to 656, 1948; Cover and Thomas,
    Elements of Information Theory, 2nd edition (Wiley, 2006), chapter 2,
    section 2.1.

### 5.2 The Critic Who Expected Margherita

- **Slug:** `cross-entropy-and-perplexity`
- **Idea:** cross entropy is the average surprise when the world follows one
  distribution and you predict with another; it is the loss a language model
  minimises, and perplexity is its exponential.
- **Kitchen move:** the Food Critic predicts the night's orders from his
  own expectations and adds up his surprise at each real order. The better
  his expectations match the dining room, the lower his score. A score of
  2.3 nats per order means he is about as unsure as someone choosing among
  10 equally likely pizzas: a perplexity of 10.
- **Concepts:** `cross-entropy`, `perplexity`
- **Prerequisites:** `entropy`, `exponential-function`,
  `autoregressive-model`
- **Needed by:** Module 2 (the training loss); Module 3 (next token
  training); Module 13 (perplexity as an evaluation number).
- **Sources:**
  - Spine: `09-Information-Theory/04-Cross-Entropy` (sections 1, 2 and 4);
    `15-Math-for-LLMs/05-Language-Model-Probability` (section 5).
  - Primary: Cover and Thomas, 2nd edition, chapter 2; Goodfellow et al.,
    chapter 3, "Probability and Information Theory".

### 5.3 The Leash on the Sous Chef

- **Slug:** `kl-divergence`
- **Idea:** KL divergence measures how far one distribution has drifted
  from another, as the extra surprise it costs; it is never negative and
  not symmetric.
- **Kitchen move:** after alignment training the Sous Chef's version of the Head
  Chef may drift into odd habits that please the tasters but ruin the recipes.
  The leash is `KL(tuned, reference)`. In `KL(p, q) = sum_i p_i log(p_i / q_i)`
  the first argument is the distribution the average is taken under, so the
  leash averages `log(tuned / reference)` over the tuned chef's own dishes.
  Training moves that first argument, the reverse, mode seeking direction of
  `forward-and-reverse-kl`: the tuned chef pays for dishes the original would
  rarely make, not for dropping some the original did make. The original chef is
  the anchor, not the truth.
- **Concepts:** `kl-divergence`, `forward-and-reverse-kl`
- **Prerequisites:** `cross-entropy`, `entropy`
- **Needed by:** Module 7 (RLHF with PPO penalises `KL(tuned, reference)`,
  equation 2 of Ouyang et al.; DPO and GRPO keep the same reference anchor);
  Module 15 (a VAE's loss includes a KL term).
- **Sources:**
  - Spine: `09-Information-Theory/02-KL-Divergence` (sections 1 to 4).
  - Primary: Kullback and Leibler, "On Information and Sufficiency", Annals
    of Mathematical Statistics 22(1):79 to 86, 1951; Cover and Thomas, 2nd
    edition, chapter 2, section 2.3; Ouyang et al., "Training language
    models to follow instructions with human feedback", arXiv:2203.02155;
    Rafailov et al., "Direct Preference Optimization", arXiv:2305.18290;
    Shao et al., "DeepSeekMath", arXiv:2402.03300 (GRPO); Kingma and
    Welling, "Auto-Encoding Variational Bayes", arXiv:1312.6114.

## Season 6: The Recipe Tuning

Fitting and optimisation: choose a loss, then walk downhill. The spine's
chapter 08 is weak here (see the spine notes), so the primary sources carry
this season.

### 6.1 How Long Until the Pizza Arrives

- **Slug:** `loss-and-least-squares`
- **Idea:** fitting a line means choosing weights that minimise a loss; for
  squared error the best weights solve a small system of equations.
- **Kitchen move:** the Delivery Dispatcher predicts minutes from distance
  and traffic. Every miss is squared, so one 20 minute miss costs as much
  as four 10 minute misses, and the line with the smallest total wins.
- **Concepts:** `loss-function`, `mean-squared-error`, `linear-regression`,
  `least-squares`
- **Prerequisites:** `function`, `summation-notation`, `dot-product`,
  `gradient`, `matrix-multiplication`, `transpose`, `matrix-rank`
- **Needed by:** Module 1 (linear regression to estimate delivery times).
- **Sources:**
  - Spine: `07-Statistics/06-Regression-Analysis` (sections 2 and 3);
    `13-ML-Specific-Math/01-Loss-Functions`.
  - Primary: James, Witten, Hastie and Tibshirani, An Introduction to
    Statistical Learning, 2nd edition (Springer, 2021), chapter 3, "Linear
    Regression"; Strang, 5th edition, section 4.3, "Least Squares
    Approximations".

### 6.2 Will This Table Tip?

- **Slug:** `likelihood-and-logistic-regression`
- **Idea:** to predict a yes or no, squash a score into a probability with
  the sigmoid and choose the weights that make the observed answers most
  likely; that is the same as minimising cross entropy.
- **Kitchen move:** the front of house guesses which tables will tip. Each
  table's score becomes a probability between 0 and 1, and the weights are
  tuned until the tables that did tip got high probabilities and the rest
  got low ones.
- **Concepts:** `likelihood`, `maximum-likelihood-estimation`,
  `negative-log-likelihood`, `sigmoid-function`, `logistic-regression`,
  `binary-cross-entropy`
- **Prerequisites:** `probability-mass-function`,
  `probability-density-function`, `function`, `log-of-product`,
  `independent-random-variables`, `cross-entropy`, `exponential-function`, `derivative`,
  `linear-regression`, `bernoulli-distribution`
- **Needed by:** Module 1 (logistic regression to predict tips); Module 2
  (cross entropy as the training loss); Module 7 (the DPO loss is a
  logistic loss on a difference of log probability ratios).
- **Sources:**
  - Spine: `07-Statistics/02-Estimation-Theory` (section 5);
    `07-Statistics/06-Regression-Analysis` (section 5.3);
    `09-Information-Theory/04-Cross-Entropy` (sections 4.1 and 4.2).
  - Primary: James et al., 2nd edition, chapter 4, "Classification";
    Wasserman, All of Statistics (Springer, 2004), chapter 9, "Parametric
    Inference", and chapter 13, "Linear and Logistic Regression";
    Rafailov et al., arXiv:2305.18290.

### 6.3 The Salt Shaker Crisis, Solved Slowly

- **Slug:** `gradient-descent`
- **Idea:** gradient descent fixes a loss by taking small steps against the
  gradient; the step size decides between crawling and overshooting.
- **Kitchen move:** the ruined sauce from Module 2. The chef tastes, reads
  the gradient arrow from 3.2, and turns every knob a little the other way.
  Too timid a turn takes all night; too bold a turn oversalts the other side
  of the bowl and the sauce swings ever wider.
- **Concepts:** `gradient-descent`, `learning-rate`, `local-minimum`,
  `convex-function`
- **Prerequisites:** `gradient`, `loss-function`, `function`
- **Needed by:** Module 2 (a worked optimisation with gradient descent).
- **Sources:**
  - Spine: `05-Multivariate-Calculus/01-Partial-Derivatives-and-Gradients`
    (section 6.5); `08-Optimization/01-Convex-Optimization`;
    `08-Optimization/02-Gradient-Descent` (structure only).
  - Primary: Goodfellow et al., chapter 4, "Numerical Computation", and
    chapter 8, "Optimization for Training Deep Models"; Boyd and
    Vandenberghe, Convex Optimization (Cambridge, 2004), chapter 9,
    "Unconstrained minimization".

### 6.4 Tasting One Spoonful at a Time

- **Slug:** `stochastic-gradient-descent`
- **Idea:** a gradient from a small random batch is a noisy but unbiased
  stand in for the full gradient, and far cheaper to compute.
- **Kitchen move:** before each turn of the knobs the chef cannot taste all
  thousand pots. He tastes a spoonful from a few pots picked at random;
  each spoonful misleads a little, but on average it points the right way,
  and he can adjust a hundred times while a full tasting would allow once.
- **Concepts:** `empirical-risk`, `minibatch`,
  `stochastic-gradient-descent`
- **Prerequisites:** `loss-function`, `expectation`, `gradient-descent`,
  `variance-of-a-sum`
- **Needed by:** Module 2 (training deep networks).
- **Sources:**
  - Spine: `08-Optimization/05-Stochastic-Optimization` (structure only);
    `05-Multivariate-Calculus/03-Chain-Rule-and-Backpropagation` (section
    4.6).
  - Primary: Bottou, Curtis and Nocedal, "Optimization Methods for
    Large-Scale Machine Learning", SIAM Review 60(2):223 to 311, 2018;
    Goodfellow et al., chapter 8.

### 6.5 The Sous Chef Who Remembered Every Correction

- **Slug:** `momentum-and-adam`
- **Idea:** averaging recent gradients smooths the path, and dividing each
  parameter's step by the root mean square of its recent gradients gives
  every knob a step of similar size; Adam does both.
- **Kitchen move:** the Sous Chef keeps a running memory of recent
  corrections, so he keeps turning a knob that has needed the same push all
  night and stops jerking one that flips back and forth. A knob whose recent
  corrections have been large, in either direction, gets its turns scaled
  down; one whose corrections have been small gets them scaled up. He starts
  the night gently, a warmup, and eases off toward closing.
- **Concepts:** `exponential-moving-average`, `momentum`, `adam`,
  `learning-rate-schedule`
- **Prerequisites:** `gradient-descent`, `learning-rate`
- **Needed by:** Module 2 (training deep networks); Module 5 (Muon, an
  alternative to AdamW for hidden layers).
- **Sources:**
  - Spine: `08-Optimization/07-Adaptive-Learning-Rate` and
    `08-Optimization/10-Learning-Rate-Schedules` (structure only);
    `07-Statistics/01-Descriptive-Statistics` (section 8.2, Adam as running
    sample statistics).
  - Primary: Kingma and Ba, "Adam: A Method for Stochastic Optimization",
    arXiv:1412.6980; Loshchilov and Hutter, "Decoupled Weight Decay
    Regularization", arXiv:1711.05101; Goodfellow et al., chapter 8.

### 6.6 The Cook Who Memorised Last Night

- **Slug:** `overfitting-and-bias-variance`
- **Idea:** a model is judged on data it has not seen; too simple misses the
  pattern, too flexible learns the noise, and held out data is the only
  honest referee.
- **Kitchen move:** a new cook memorises every order from last night, word for
  word, and fails tonight. The kitchen keeps some tickets aside to tune the
  cook's habits (validation) and seals one envelope of tickets that is opened
  once, at the end (test). The Head Chef's rule "keep every seasoning modest
  unless the orders insist" is a prior; the recipe that balances it against the
  orders is the MAP estimate. When the prior makes every weight an independent
  Gaussian with mean zero and the same variance, MAP is exactly maximum
  likelihood with an L2 penalty on those weights; as in ridge regression the
  intercept is usually left out of the prior and unpenalised. Other Gaussian
  priors give other quadratic penalties.
- **Concepts:** `generalisation`, `overfitting`,
  `train-validation-test-split`, `bias-variance-tradeoff`,
  `regularisation`, `prior-and-posterior`, `map-estimation`
- **Prerequisites:** `empirical-risk`, `variance`, `expectation`,
  `mean-squared-error`, `loss-function`, `bayes-rule`, `likelihood`,
  `maximum-likelihood-estimation`, `gaussian-distribution`
- **Needed by:** Module 1 (train, validation and test sets to stop
  overtraining).
- **Sources:**
  - Spine: `06-Probability-Theory/04-Expectation-and-Moments` (section 8,
    the bias and variance decomposition);
    `07-Statistics/04-Bayesian-Inference` (sections 2.1 and 4.1, MAP as
    regularised maximum likelihood);
    `21-Statistical-Learning-Theory/03-Bias-Variance-Tradeoff` and
    `08-Optimization/08-Regularization-Methods` (structure only).
  - Primary: James et al., 2nd edition, chapter 2, "Statistical Learning"
    (assessing model accuracy, the bias and variance trade off), chapter 5,
    "Resampling Methods", and chapter 6, "Linear Model Selection and
    Regularization"; Goodfellow et al., chapter 5, "Machine Learning
    Basics" (including MAP estimation), and chapter 7, "Regularization for
    Deep Learning"; Wasserman, chapter 11, "Bayesian Inference".

## Season 7: The Tasting Panel

Statistics for evaluation: what a score is worth, how sure we are, and how
to test a change without fooling ourselves. Four of these seven episodes
(7.2, 7.3, 7.4 and 7.6) have no topic of their own in spine chapters 01 to
09; their primary sources are named with them.

### 7.1 The Slow Ten Percent

- **Slug:** `descriptive-statistics-and-percentiles`
- **Idea:** one average hides the shape of the data; the median and high
  percentiles tell what most customers, and the unluckiest ones, live
  through.
- **Kitchen move:** the average delivery takes 20 minutes, yet one order in
  ten waits over 45. The Delivery Dispatcher starts reporting p50 and p90
  waits, because the tail is what customers remember.
- **Concepts:** `sample-mean`, `median`, `sample-variance`, `percentile`,
  `tail-latency`
- **Prerequisites:** `summation-notation`, `variance`
- **Needed by:** Module 12 (latency and throughput of inference); Module 13
  (dashboards); Module 18 (a latency budget).
- **Sources:**
  - Spine: `07-Statistics/01-Descriptive-Statistics` (sections 2 and 3).
  - Primary: Diez, Cetinkaya-Rundel and Barr, OpenIntro Statistics, 4th
    edition, chapter 2, "Summarizing data";
    Dean and Barroso, "The Tail at Scale", Communications of the ACM
    56(2):74 to 80, 2013.

### 7.2 Why Many Tastings Make a Bell

- **Slug:** `law-of-large-numbers-and-clt`
- **Idea:** the average of many independent tastings settles on the truth,
  its error shrinks like one over the square root of the count, and its
  spread takes a bell shape whatever the single tastings look like.
- **Kitchen move:** one taster's score of the new sauce is noisy. The
  average of a hundred tasters wobbles far less, and to halve the wobble
  the Food Critic needs four times as many tasters, not twice.
- **Concepts:** `iid-sample`, `sampling-distribution`,
  `law-of-large-numbers`, `standard-error`, `central-limit-theorem`
- **Prerequisites:** `independent-random-variables`, `random-variable`,
  `sample-mean`, `expectation`, `standard-deviation`, `variance-of-a-sum`,
  `gaussian-distribution`
- **Needed by:** Module 13 (every eval score is a sample mean).
- **Sources:**
  - Spine: no topic. `06-Probability-Theory/05-Concentration-Inequalities`
    (sections 2 and 4) gives finite sample bounds and only previews the two
    theorems.
  - Primary (added): Wasserman, All of Statistics, chapter 5, "Convergence
    of Random Variables", sections 5.3 and 5.4; Blitzstein and Hwang, 2nd
    edition, chapter 10, "Inequalities and limit theorems".

### 7.3 Eighty Two Percent, Give or Take

- **Slug:** `confidence-intervals`
- **Idea:** an eval score is an estimate, and a confidence interval says how
  far the truth could plausibly be from it.
- **Kitchen move:** the Food Critic's judge passes 820 of 1000 test pizzas.
  The standard error is `sqrt(0.82 * 0.18 / 1000)`, about 0.012, so the 95
  percent interval runs from about 79.6 to 84.4 percent. A rival kitchen
  scores 83 percent on its own 1000 pizzas. Whether one score sits inside
  the other's interval settles nothing; the critic builds an interval on the
  difference instead. Its standard error is
  `sqrt(0.82 * 0.18 / 1000 + 0.83 * 0.17 / 1000)`, about 0.017, so the 95
  percent margin is about 3.3 points, and a 1 point gap is well within it.
  When both kitchens bake the same pizzas, 7.5 shows the sharper paired
  comparison.
- **Concepts:** `point-estimate`, `confidence-interval`,
  `normal-approximation-interval`, `wilson-interval`,
  `interval-for-a-difference`
- **Prerequisites:** `sample-mean`, `sampling-distribution`,
  `standard-error`, `central-limit-theorem`, `variance-of-a-sum`
- **Needed by:** Module 13 (LLM as a judge and test suites report scores
  with error bars).
- **Sources:**
  - Spine: `07-Statistics/02-Estimation-Theory` (section 7, with the defect
    noted below).
  - Primary (added): Wasserman, chapter 6, "Models, Statistical Inference
    and Learning" (confidence sets); Wilson, "Probable Inference, the Law of
    Succession, and Statistical Inference", JASA 22(158):209 to 212, 1927;
    Brown, Cai and DasGupta, "Interval Estimation for a Binomial
    Proportion", Statistical Science 16(2):101 to 133, 2001; Miller,
    "Adding Error Bars to Evals: A Statistical Approach to Language Model
    Evaluations", arXiv:2411.00640; OpenIntro Statistics, 4th edition,
    section 5.2, "Confidence intervals".

### 7.4 Tasting the Same Plates Again

- **Slug:** `bootstrap`
- **Idea:** when no formula gives the error bar, resample the data with
  replacement many times and watch how much the statistic moves.
- **Kitchen move:** the Food Critic wants an error bar on the median wait
  and on the ratio of total tips to total bills, and has no simple formula
  for either. He draws a new tray of plates from tonight's tray, putting
  each plate back after drawing it, recomputes the score, and repeats two
  thousand times; the middle 95 percent of those scores is his interval.
  The catch: for the slowest few percent of waits from a small night, the
  resamples can only repeat the handful of slow orders seen, and the
  interval is unreliable.
- **Concepts:** `empirical-distribution`, `resampling-with-replacement`,
  `bootstrap`, `bootstrap-percentile-interval`
- **Prerequisites:** `probability-mass-function`, `sampling-distribution`,
  `percentile`, `confidence-interval`
- **Needed by:** Module 13 (intervals on judge scores and metrics without a
  closed form); Module 18 (an interval on a latency percentile, with the
  caveat for high percentiles from few requests).
- **Sources:**
  - Spine: no topic. `07-Statistics/02-Estimation-Theory` (section 7.4)
    and `07-Statistics/03-Hypothesis-Testing` (section 7.5) touch it in a
    few paragraphs.
  - Primary (added): Efron, "Bootstrap Methods: Another Look at the
    Jackknife", Annals of Statistics 7(1):1 to 26, 1979; Efron and
    Tibshirani, An Introduction to the Bootstrap (Chapman and Hall, 1993),
    chapter 13, "Confidence intervals based on bootstrap percentiles";
    Wasserman, chapter 8, "The Bootstrap"; James et al., 2nd edition,
    chapter 5, "Resampling Methods".

### 7.5 Is the New Dough Really Better?

- **Slug:** `hypothesis-testing`
- **Idea:** a test asks how surprising the result would be if nothing had
  changed; comparing on the same items, and correcting for many tries, keeps
  the answer honest.
- **Kitchen move:** the same 500 tasters try the old dough and the new, so the
  Food Critic compares each taster's two scores rather than two loose averages.
  When the pastry team tries twenty doughs that are no better, and the twenty
  tests are independent, the chance that at least one "wins" by luck at the 5
  percent level is about 64 percent. Here the tests share the old dough and the
  tasters, so their results move together, which makes the true chance at most
  about that; either way the threshold is tightened.
- **Concepts:** `null-hypothesis`, `p-value`, `significance-level`,
  `type-i-and-type-ii-errors`, `statistical-power`, `paired-comparison`,
  `multiple-comparisons`
- **Prerequisites:** `probability`, `sampling-distribution`,
  `standard-error`, `correlation`
- **Needed by:** Module 13 (comparing two models or prompts on one eval
  set); Module 8 (choosing between prompt variants).
- **Sources:**
  - Spine: `07-Statistics/03-Hypothesis-Testing` (sections 2, 3 and 6;
    one broken link noted below).
  - Primary: Wasserman, chapter 10, "Hypothesis Testing and p-values";
    OpenIntro Statistics, 4th edition, section 5.3, "Hypothesis testing";
    McNemar, "Note on the Sampling Error of the Difference Between
    Correlated Proportions or Percentages", Psychometrika 12(2):153 to 157,
    1947; Benjamini and Hochberg, "Controlling the False Discovery Rate",
    JRSS B 57(1):289 to 300, 1995; Miller, arXiv:2411.00640 (paired
    differences).

### 7.6 Half the Tables Get the New Menu

- **Slug:** `experiment-design-and-ab-tests`
- **Idea:** assigning customers to the old or new version at random is what
  lets a difference in outcomes be read as caused by the change; size the
  test in advance and do not stop at the first good night.
- **Kitchen move:** a coin flip at the door sends each party to the old
  menu or the new. The Maitre D' decides beforehand how many parties he
  needs, resists ending the test the first evening the new menu looks good,
  and first runs a week with the same menu on both sides to check that his
  counting is sound.
- **Concepts:** `randomised-controlled-experiment`,
  `average-treatment-effect`, `randomisation-unit`, `sample-size-planning`,
  `peeking`, `a-a-test`, `sample-ratio-mismatch`
- **Prerequisites:** `probability`, `expectation`, `iid-sample`,
  `correlation`, `statistical-power`, `significance-level`, `p-value`
- **Needed by:** Module 13 (online evaluation of a changed system); Module 8
  (prompt variants tested on live traffic).
- **Sources:**
  - Spine: no topic in chapters 01 to 09.
    `17-Evaluation-and-Reliability/05-Online-Experimentation-and-AB-Testing`
    covers it (structure only) and `07-Statistics/03-Hypothesis-Testing`
    section 8 gives an overview.
  - Primary (added): Kohavi, Tang and Xu, Trustworthy Online Controlled
    Experiments: A Practical Guide to A/B Testing (Cambridge, 2020),
    chapters 1 and 2, chapter 14, "Choosing a Randomization Unit", chapter
    17 on the statistics behind online controlled experiments, chapter 19,
    "The A/A Test", and chapter 21, "Sample Ratio Mismatch and Other
    Trust-Related Guardrail Metrics"; Fisher, The Design of Experiments
    (Oliver and Boyd, 1935); OpenIntro Statistics, 4th edition, section 1.4,
    "Experiments".

### 7.7 The Guard Who Blocked the Regulars

- **Slug:** `precision-recall-and-thresholds`
- **Idea:** a detector makes two kinds of mistake; precision and recall
  count each, and the threshold trades one for the other.
- **Kitchen move:** the Kitchen Guard tightens his rules and stops every
  attack, but also turns away a regular every hour. Precision asks how many
  of his stops were real attacks; recall asks how many attacks he stopped.
  Over at the Pantry Ledger, recall at 5 asks whether the right recipe card
  came back in the top five.
- **Concepts:** `confusion-matrix`, `precision`, `recall`, `f1-score`,
  `decision-threshold`, `recall-at-k`
- **Prerequisites:** none.
- **Needed by:** Module 9 (retrieval recall and reranking); Module 13
  (classifier style evals); Module 14 (guardrails that block too much or
  too little); Module 17 (endpointing trades cutting in early against
  waiting too long).
- **Sources:**
  - Spine: `17-Evaluation-and-Reliability/04-Error-Analysis-and-Ablations`
    (section 2.2) and `15-Math-for-LLMs/12-RAG-Math-and-Retrieval`
    (section 5.3), structure only.
  - Primary: Manning, Raghavan and Schutze, Introduction to Information
    Retrieval, chapter 8, "Evaluation in information retrieval", sections
    8.3 (unranked results: precision, recall, F1) and 8.4 (ranked results,
    precision and recall at the top `k`).

## Spine notes

Read on 2026-11-04 from the default branch (`master`, last push 2026-06-11).
The spine has 145 topics, each with `notes.md`; only headings, keyword
matches and ten sampled sections were read.

1. **Templated chapters.** The eight sampled sections from chapters 08, 15,
   17 and 21 mostly read as generated text: the same paragraph with the
   topic name swapped in, sometimes beside a formula that belongs elsewhere.
   `08-Optimization/02-Gradient-Descent` section 2.1 defines "convex
   convergence" in words that say nothing, and
   `17-Evaluation-and-Reliability/01-Capability-Benchmarks` section 4.2
   never states precision or recall. Use these topics for structure only;
   facts come from the primary sources.
2. **Wrong formula under a heading.**
   `15-Math-for-LLMs/04-Positional-Encodings` section 6.1, "RoPE
   rotations", shows the ALiBi bias formula. Draft 2.3 from Su et al.
3. **Mislabelled interval.** `07-Statistics/02-Estimation-Theory` section
   7.5 calls the formula `a +/- 1.96 sqrt(a(1 - a)/n)` a Wilson interval;
   it is the Wald interval. Episode 7.3 teaches the difference.
4. **Broken links.** `07-Statistics/03-Hypothesis-Testing` links to
   `06-Probability-Theory/05-Limit-Theorems`, which does not exist.
   `07-Statistics/02-Estimation-Theory` points the law of large numbers and
   the central limit theorem to `06-Probability-Theory/06-Stochastic-Processes`,
   whose headings name only a functional CLT appendix. In the six chapter
   06 and 07 topics searched, both theorems appear only as previews; 7.2 is
   drafted from Wasserman and Blitzstein.
5. **Statistics coverage.** Confidence intervals and the bootstrap appear
   only as subsections of chapter 07. Experiment design and A/B testing have
   a topic only in chapter 17, which is templated. Season 7 fills these from
   primary sources.

## Open questions

Founder decisions, 2026-11-04: keep 32 episodes; the course is refined as
it is built. Calibration and ranking metrics stay open below.

1. Move needs links to lesson level once the lesson list is in the repo?
2. Add calibration, for the judges of Module 13?
3. Add ranking metrics such as MRR and NDCG, for Module 9 retrieval?
4. Offer the spine's MIT licensed notebooks as practice, with attribution?
5. Keep quoted source titles exact when they contain hyphens?

## Review log

An independent Opus review of the first draft, 2026-11-04. Each finding and
its resolution:

| Finding | Resolution |
| --- | --- |
| 4.6: lowering temperature does not shrink every wedge but the favourite | Kitchen move and `softmax-temperature` now say lowering `T` grows the tokens above the probability weighted average score: the favourite grows, the tail shrinks, only the favourite remains in the limit. Checked: with scores 10, 9 and 98 zeros the runner up goes from 1.1 percent at `T = 100` to 26.8 percent at `T = 1`. |
| Covariance and correlation undefined; `independence` covered events only | Added `independent-random-variables`, `covariance`, `correlation` (with the uncorrelated but dependent example `Y = X^2`) to 4.4 and `covariance-matrix` to 4.5. `variance-of-independent-sum` became `variance-of-a-sum`, stated for uncorrelated terms. Rewired `iid-sample`, `maximum-likelihood-estimation`, `paired-comparison` and `randomisation-unit`. |
| 7.3: "inside my interval" read as "no difference" | Kitchen move now builds the interval on the difference (standard error about 0.017, margin about 3.3 points); added `interval-for-a-difference`. |
| 5.3: KL direction of the RLHF leash unstated | Now `KL(tuned, reference)`, per Ouyang et al. equation 2, named as the reverse, mode seeking direction in the concepts.md notation. |
| 2.5: Eckart and Young overstated; PCA needs centring | Now "best rank `r` approximation in squared error", centring stated, `principal-component-analysis` added, Strang section 7.3 cited. |
| 7.4 used F1 before 7.7 teaches it | Example changed to the ratio of total tips to total bills. |
| `gaussian-distribution` (4.3) used `sigma` before `standard-deviation` (4.4) | Definition now calls `sigma` a width parameter and defers its meaning to 4.4, so it needs no later concept. |
| Sources: IIR 8.4, Kohavi chapter 14, Strang 2.7 | Added to 7.7, 7.6 and 2.2 (where `transpose` is taught). |
| Seven "to verify" markers | All seven verified by the reviewer and replaced with the plain citation: ViT section 3.1, OpenStax Volume 1 chapter 3, Vaswani footnote 4, Boyd and Vandenberghe chapter 9, OpenIntro chapter 2, Kohavi chapter 17, Fisher 1935. |
| 2.2: the tray mixed data and weights | The tray is now a batch of ingredient lists run through fixed charts. |
| 3.3: "passes the rest upstream" implied conserved blame | Each station now multiplies the complaint by its local derivative. |
| 6.5: Adam described as scaling by how much a gradient swings | Now divides by the root mean square of recent gradients. |
| `eigenvector` omitted shrinking and zero; rotations have no real eigenvectors | Definition covers stretch, shrink, flip and zero, and notes the rotation case. |
| SVD factors may include reflections | Stated in the definition and in the 2.5 idea. |
| Percentile bootstrap weak for extreme quantiles at small `n` | Caveat added to `bootstrap-percentile-interval`, the 7.4 kitchen move and its Module 18 link. |
| Coverage: log sum exp | Added `log-sum-exp` to 4.6, with spine 10/01 section 6.2. |
| Coverage: MAP estimation and priors | Added `prior-and-posterior` and `map-estimation` (L2 penalty as a Gaussian prior) to 6.6, with spine 07/04 sections 2.1 and 4.1 and Wasserman chapter 11. |
| Calibration and ranking metrics | Left as open questions 2 and 3. |

A second independent review, 2026-11-04, confirmed all 18 resolutions above
and recomputed every number. Its remaining findings:

| Finding | Resolution |
| --- | --- |
| `map-estimation` and the 6.6 kitchen move said a Gaussian prior gives exactly an L2 penalty | Both now state the conditions: independent weights, mean zero, one shared variance. A nonzero mean penalises the squared distance from it; unequal variances or correlations give a weighted quadratic penalty. |
| `correlation` omitted its conditions | The -1 to 1 range and "independent variables have zero correlation" are now stated for variables with finite, nonzero variances. |
| The KL notation gloss in concepts.md was vague | Now `KL(p, q) = sum_i p_i log(p_i / q_i)`, read as the cost of using `q` when the truth is `p`; 5.3 now uses the same formula and reading, with `q` the tuned chef and `p` the reference. |
| `principal-component-analysis` did not fix the data layout | Now says one example per row, and that with one example per column the directions are the left singular vectors. |
| `softmax-temperature` limit ignored ties | As `T` approaches 0 all the probability goes to the top scoring token, shared equally if several tie. |
| `least-squares` and `linear-regression` disagreed about the intercept | `linear-regression` now folds `b` into `w` as a weight on a feature that is always 1; `least-squares` states that the data matrix `X` carries a column of ones. |

A third independent pass, 2026-11-04, found no errors that change a result,
confirmed the second pass fixes and recomputed 14 numbers. Its precision
points:

| Finding | Resolution |
| --- | --- |
| `truncated-svd` and 2.5 called the truncation "the" closest rank `r` matrix | Now a closest matrix of rank at most `r`, the only one when the `r`th singular value is strictly larger than the next; the 2.5 idea, kitchen move and `principal-component-analysis` say "a best" approximation. |
| 4.4: the standard deviation of 8 needs assumptions | The kitchen move now states each match has mean 0 and variance 1 and the matches are uncorrelated, as Vaswani et al. footnote 4 assumes. |
| 7.5: about 64 percent assumes independent tests | Now stated, with the note that tests sharing the old dough and the tasters move together, which makes the true chance at most about that. |
| 4.6: "only the favourite remains" ignored ties | The kitchen move now shares the wheel equally among tied favourites, matching `softmax-temperature`. |
| MAP did not say whether the intercept is penalised | `map-estimation` and the 6.6 kitchen move follow ridge regression: the intercept is usually given no prior and left unpenalised, so with `b` folded into `w` its weight is left out of the sum. |
| 5.3 swapped the roles of the KL arguments | 5.3 now says the first argument is the distribution the average is taken under (the tuned chef), that training moves it, and that the original chef is the anchor, not the truth; the concepts.md gloss now says the average is taken under `p`. |
