# The AI curriculum: course catalog, draft 2

Related pages: [Curriculum design](curriculum-design.md), [Coverage
map](coverage.md), [MATH 101 design](math-101.md), [Show guide](show-guide.md),
[Product](product.md), [First structure review](structure-review.md), [Essential
Maths outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

Drafted 2026-11-26 in the content session, under decision-18 (designed again
from scratch, maths in both places) and the founder's direction the same day:
a comprehensive, modular curriculum built the way a university builds its
programs, with many buildings and the prerequisites between them. The founder
is the first student.

This draft fixes the schools, the courses, the prerequisites and the
programs. Episode lists, the kitchen story for each course, the tests and the
counsellor come later. Topics are drafted by Opus; every kitchen picture will
be drafted by Fable.

## How to read it

- **School:** a district on the campus map, a group of courses.
- **Course:** one building on the campus map, about 6 to 12 episodes in one
  or more seasons, with a practice test per season and a final
  ([docs/architecture.md](../../../docs/architecture.md), the university
  table).
- **Kitchen picture:** a memory hook for the course, one image from the Le
  Last Slice kitchen that behaves like the course's core idea, so recalling
  the picture recalls the idea. The story behind each is in
  [curriculum-design.md](curriculum-design.md).
- **Code:** the school's short name and a number. 100 level courses need
  nothing in their own school, 200 level build on 100, 300 level build on
  200, and 400 level courses are capstones.
- **Requires:** courses that must be finished first. A program may only list
  a course when everything it requires is also in that program.
- **Their phases:** where AI Engineering from Scratch
  (<https://aiengineeringfromscratch.com/catalog>, MIT repository, by Rohit
  Ghumare) teaches the same ground. Used for order and coverage only: our own
  words, nothing copied, and not identical by design. Its Phase 0 (setup and
  tooling) is skipped. Facts come from primary sources.

## The schools

| School | Code | Courses | What it is for |
| --- | --- | --- | --- |
| Mathematics | MATH | 9 | the maths every other school leans on |
| Machine Learning | ML | 5 | how programs learn from data |
| Language Models | LANG | 8 | how text models are built, trained and run |
| Vision, Audio and Generative Media | MEDIA | 8 | models that see, hear and make images and sound |
| AI Applications | APP | 15 | building products on models: prompts, retrieval, tools, agents |
| Production | PROD | 7 | evaluating, serving and operating AI systems |
| Safety and Ethics | SAFE | 5 | security, alignment and responsible use |
| Capstone Studio | CAP | 10 | the final projects: guided builds in steps, and open briefs |

Eight schools, 67 courses.

## Their phases, and where each sits in our catalog

Generated from [coverage.md](coverage.md) on 2026-11-27: for each phase of
AI Engineering from Scratch (Phase 0, setup and tooling, skipped), the
courses that hold its lessons, with the count each holds.

| Their phase | Lessons | Our courses (lessons held) |
| --- | --- | --- |
| [1, Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) | 22 | [MATH 201](#mathematics) Linear algebra (8); [MATH 202](#mathematics) Calculus and optimisation (4); [MATH 203](#mathematics) Probability (4); [MATH 302](#mathematics) Signals (2); [MATH 204](#mathematics) Information theory (1); [MATH 205](#mathematics) Numbers in a computer (1); [MATH 301](#mathematics) Statistics and experiments (1); [MATH 303](#mathematics) Graphs (1) |
| [2, ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) | 21 | [ML 201](#machine-learning) Classic algorithms (12); [ML 101](#machine-learning) Machine learning foundations (5); [PROD 203](#production) Machine learning systems (4) |
| [3, Deep Learning Core](coverage.md#phase-3-deep-learning-core-13-lessons) | 13 | [ML 202](#machine-learning) Neural networks and how they learn (10); [ML 203](#machine-learning) Deep learning in code (3) |
| [4, Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) | 28 | [MEDIA 201](#vision-audio-and-generative-media) Computer vision (11); [MEDIA 203](#vision-audio-and-generative-media) Modern computer vision (11); [MEDIA 303](#vision-audio-and-generative-media) Generative media in practice (3); [MEDIA 301](#vision-audio-and-generative-media) Generative models (2); [MEDIA 302](#vision-audio-and-generative-media) Multimodal models (1) |
| [5, NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) | 29 | [LANG 101](#language-models) Language as numbers (9); [LANG 205](#language-models) Translation, search, answers and dialogue (8); [LANG 204](#language-models) Reading text: classic NLP tasks (7); [APP 202](#ai-applications) Retrieval and RAG (2); [PROD 201](#production) Evaluation and observability (2); [LANG 203](#language-models) Generating text (1) |
| [6, Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) | 17 | [MEDIA 202](#vision-audio-and-generative-media) Speech and audio (11); [APP 303](#ai-applications) Voice agents (4); [MEDIA 302](#vision-audio-and-generative-media) Multimodal models (1); [MEDIA 303](#vision-audio-and-generative-media) Generative media in practice (1) |
| [7, Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) | 16 | [LANG 201](#language-models) Attention and the transformer (9); [LANG 203](#language-models) Generating text (2); [LANG 302](#language-models) Modern model architectures (2); [LANG 202](#language-models) Building and training a language model (1); [MEDIA 202](#vision-audio-and-generative-media) Speech and audio (1); [MEDIA 203](#vision-audio-and-generative-media) Modern computer vision (1) |
| [8, Generative AI](coverage.md#phase-8-generative-ai-15-lessons) | 15 | [MEDIA 301](#vision-audio-and-generative-media) Generative models (9); [MEDIA 303](#vision-audio-and-generative-media) Generative media in practice (6) |
| [9, Reinforcement Learning](coverage.md#phase-9-reinforcement-learning-12-lessons) | 12 | [ML 301](#machine-learning) Reinforcement learning (11); [LANG 301](#language-models) Adapting and aligning models (1) |
| [10, LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) | 24 | [LANG 302](#language-models) Modern model architectures (7); [LANG 202](#language-models) Building and training a language model (5); [PROD 202](#production) Inference and serving (5); [LANG 301](#language-models) Adapting and aligning models (4); [LANG 101](#language-models) Language as numbers (2); [PROD 201](#production) Evaluation and observability (1) |
| [11, LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) | 17 | [APP 201](#ai-applications) Prompts and context (4); [APP 202](#ai-applications) Retrieval and RAG (3); [PROD 302](#production) Shipping LLM applications: platforms, caching and cost (3); [APP 203](#ai-applications) Tools and protocols (2); [APP 304](#ai-applications) Agent frameworks and runtimes (2); [LANG 301](#language-models) Adapting and aligning models (1); [PROD 201](#production) Evaluation and observability (1); [SAFE 201](#safety-and-ethics) Security for AI systems (1) |
| [12, Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) | 25 | [MEDIA 304](#vision-audio-and-generative-media) Unified, video and omni models (11); [MEDIA 302](#vision-audio-and-generative-media) Multimodal models (10); [MEDIA 305](#vision-audio-and-generative-media) Multimodal retrieval and agents (4) |
| [13, Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) | 45 | [APP 204](#ai-applications) MCP in depth and agent skills (12); [APP 203](#ai-applications) Tools and protocols (10); [SAFE 204](#safety-and-ethics) Securing and governing tools (7); [PROD 204](#production) Observability and evaluating agents (1); [PROD 302](#production) Shipping LLM applications: platforms, caching and cost (1); [SAFE 201](#safety-and-ethics) Security for AI systems (1); excluded (13) |
| [14, Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) | 54 | [APP 301](#ai-applications) Agents (12); [APP 305](#ai-applications) The agent workbench (12); [APP 102](#ai-applications) Deciding what to build (7); [APP 304](#ai-applications) Agent frameworks and runtimes (7); [PROD 204](#production) Observability and evaluating agents (6); [APP 306](#ai-applications) Directing coding agents (5); [APP 302](#ai-applications) Many agents together (2); [APP 303](#ai-applications) Voice agents (1); [APP 307](#ai-applications) Autonomous agents (1); [SAFE 201](#safety-and-ethics) Security for AI systems (1) |
| [15, Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) | 22 | [APP 307](#ai-applications) Autonomous agents (9); [APP 308](#ai-applications) Self improving systems (7); [SAFE 301](#safety-and-ethics) Frontier risk and safety frameworks (4); [SAFE 201](#safety-and-ethics) Security for AI systems (1); [SAFE 202](#safety-and-ethics) Alignment and control (1) |
| [16, Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) | 25 | [APP 309](#ai-applications) Agent societies (12); [APP 302](#ai-applications) Many agents together (10); [APP 304](#ai-applications) Agent frameworks and runtimes (2); [ML 301](#machine-learning) Reinforcement learning (1) |
| [17, Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) | 29 | [PROD 301](#production) Infrastructure (9); [PROD 302](#production) Shipping LLM applications: platforms, caching and cost (7); [PROD 303](#production) Operating AI in production (7); [PROD 202](#production) Inference and serving (5); [PROD 204](#production) Observability and evaluating agents (1) |
| [18, Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) | 30 | [SAFE 202](#safety-and-ethics) Alignment and control (10); [SAFE 201](#safety-and-ethics) Security for AI systems (7); [SAFE 203](#safety-and-ethics) Ethics and governance (7); [SAFE 301](#safety-and-ethics) Frontier risk and safety frameworks (5); [LANG 301](#language-models) Adapting and aligning models (1) |
| [19, Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) | 85 | [CAP 405](#capstone-studio) A language model from scratch (12); [CAP 402](#capstone-studio) An agent harness, step by step (11); [CAP 408](#capstone-studio) A research agent (9); [CAP 401](#capstone-studio) Agent projects (8); [CAP 403](#capstone-studio) A RAG system (8); [CAP 404](#capstone-studio) Evaluation and production (8); [CAP 406](#capstone-studio) Training on a large corpus (8); [CAP 409](#capstone-studio) A vision language model and multimodal projects (8); [CAP 410](#capstone-studio) A safety gate (7); [CAP 407](#capstone-studio) Distributed training from scratch (6) |

## The courses

### Mathematics

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| MATH 101 | Maths for AI, the essentials | one margherita through the robot: arrow, chart, wheel, surprise, nudge, bracket | none | the nine ideas in the table below, taught in eleven episodes (slope, gradient and the chain rule take one each), each at the depth later courses use | short versions only: [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (7) |
| MATH 201 | Linear algebra | recipes as chalk arrows: same direction, same flavour, whatever the size | MATH 101 | vectors, matrices, transformations, eigenvalues, SVD, PCA, norms, linear systems, tensors | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (8) |
| MATH 202 | Calculus and optimisation | forty knobs, and the spilled sauce shows which way is down | MATH 101 | derivatives, gradients, the chain rule, automatic differentiation, the gradient descent family, convex optimisation; MATH 201 recommended | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (4) |
| MATH 203 | Probability | the dough cut ten times; eleven beeps, and one real attack | MATH 101 | distributions, Bayes' rule, expectation and variance, the chance of a sequence, sampling methods, random processes | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (4) |
| MATH 204 | Information theory | one confident wrong guess pins the Surprise Meter's needle | MATH 203 | entropy, cross entropy, perplexity, KL divergence | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) |
| MATH 205 | Numbers in a computer | bigger pizza, bigger slices: on the coarse scale the chili flake vanishes | MATH 101 | floating point, rounding, quantization, numerical stability and condition numbers; MATH 201 recommended | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) |
| MATH 301 | Statistics and experiments | the bracket board: a bracket on the difference between two kitchens | MATH 203 | percentiles, the central limit theorem, confidence intervals, the bootstrap, significance tests, A/B tests, precision and recall | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) |
| MATH 302 | Signals | three ovens humming, the hum split into each oven's notes | MATH 201 | complex numbers, the Fourier transform | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (2) |
| MATH 303 | Graphs | who can pass the parmesan to whom, in how many passes | MATH 201 | graph theory for machine learning: nodes, edges and the matrices that describe a graph | [1 Math Foundations](coverage.md#phase-1-math-foundations-22-lessons) (1) |

MATH 101 is the short maths of decision-18. MATH 201 to MATH 303 are the
deeper courses, and the Essential Maths outline's seven seasons are their
raw material. The two written Essential Maths episodes (1.1 logs, 1.2
floating point) give
MATH 101 episodes 2 and 1 their kitchen mechanisms, with fresh incidents
([math-101.md](math-101.md), "Founder rulings, 2026-11-30").

| MATH 101 idea | Used by | Deeper in |
| --- | --- | --- |
| How a computer stores numbers, and why it rounds | LANG 202, PROD 202 | MATH 205 |
| Logarithms: a long product becomes a sum | ML 101, LANG 202, ML 301 | MATH 205 |
| Vectors, the dot product, and similarity as an angle | ML 101, ML 202, LANG 101, LANG 201, APP 202 | MATH 201 |
| Matrices as converters from one list of numbers to another | ML 202, LANG 201, LANG 301 | MATH 201 |
| Slope, gradient and the chain rule | ML 101, ML 202, ML 301, LANG 301 | MATH 202 |
| Probability, expected value, and the chance of a whole sequence | LANG 101, LANG 202, LANG 203 | MATH 203 |
| Softmax and the sigmoid: scores into probabilities | ML 101, ML 202, LANG 201, LANG 203 | MATH 203 |
| Surprise: entropy and cross entropy, the loss a language model lowers | ML 101, ML 202, LANG 202, ML 301, LANG 301 | MATH 204 |
| Averages, variance and honest error bars | ML 101, ML 202, LANG 201, PROD 201 | MATH 301 |

### Machine Learning

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| ML 101 | Machine learning foundations | the sealed envelope of tickets nobody may cook from | MATH 101 | what learning from data means, train, validation and test sets, linear and logistic regression, loss, evaluation metrics, bias and variance | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (5) |
| ML 201 | Classic algorithms | the dining room chalked into tipping zones, each tool drawing different walls | ML 101 | decision trees, random forests and ensembles, support vector machines, nearest neighbours, naive Bayes, clustering, dimensionality reduction, feature engineering and selection, hyperparameter tuning, anomaly detection, time series, imbalanced data; MATH 201, MATH 202 and MATH 203 recommended | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (12) |
| ML 202 | Neural networks and how they learn | the burnt pizza: complaint slips passed back, station by station | ML 101 | the perceptron, layers, activations, losses, gradient descent, backpropagation, optimisers, regularisation, initialisation, normalisation, debugging training | [3 Deep Learning Core](coverage.md#phase-3-deep-learning-core-13-lessons) (10) |
| ML 203 | Deep learning in code | each station stabs a receipt on the spike; read from the top | ML 202 | building a small framework by hand, then PyTorch and JAX; the programmer track, with code in every episode | [3 Deep Learning Core](coverage.md#phase-3-deep-learning-core-13-lessons) (3) |
| ML 301 | Reinforcement learning | the rider's notebook: every corner scored after the late tips | ML 202, MATH 203 | states, actions and rewards, dynamic programming, Monte Carlo methods, Q learning and SARSA, DQN, policy gradients, actor critic, PPO, many agents learning together, from simulation to the real world, RL for games and reasoning | [9 Reinforcement Learning](coverage.md#phase-9-reinforcement-learning-12-lessons) (11); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (1) |

### Language Models

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| LANG 101 | Language as numbers | common orders get a combo number; rare ones are spelled out | ML 202 | text processing, bag of words and TF IDF, word embeddings from word2vec to FastText, subword tokenization and byte pair encoding, n gram language models, CNNs and RNNs for text, sequence to sequence, the attention mechanism; ML 203 recommended for the programmer layer | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (9); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (2) |
| LANG 201 | Attention and the transformer | the Light Rig: every item lights the others, however far apart | LANG 101, ML 202 | why transformers replaced RNNs, self attention, queries, keys and values and their scaling, multiple heads, positions from sinusoids to RoPE and ALiBi, with the rotation RoPE needs, the full encoder and decoder, BERT, GPT, T5 and BART, causal masking, building a transformer; MATH 201 recommended | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (9) |
| LANG 202 | Building and training a language model | a blank robot reading a library, guessing each next topping | LANG 201 | data pipelines for pretraining, pretraining a small GPT, scaling laws, distributed training, gradient checkpointing, small models and distillation, a complete pipeline from text to model; LANG 203 recommended | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (5) |
| LANG 203 | Generating text | the temperature dial on the Order Wheel | LANG 201 | sampling and temperature, decoding strategies, structured output, the KV cache and flash attention, speculative decoding, streaming | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (1); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (2) |
| LANG 301 | Adapting and aligning models | sticky strips on the cookbook; the bungee leash on the copy | LANG 202 | instruction tuning, fine tuning with LoRA, QLoRA and prefix tuning, reward models and RLHF, PPO, DPO and its family (IPO, KTO, SimPO, ORPO), GRPO, constitutional methods and self improvement; ML 301 recommended | [9 Reinforcement Learning](coverage.md#phase-9-reinforcement-learning-12-lessons) (1); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (4); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (1) |
| LANG 302 | Modern model architectures | eight stations hired, a few woken per topping: more recipes, same wages | LANG 202 | mixture of experts, attention variants for long inputs, walkthroughs of open models, differential and sparse attention, predicting several tokens at once, pipeline parallelism, DeepSeek V3, hybrids of transformers and state space models, and in brief hyper connections, the Muon optimizer, reasoning models set against models that answer with no reasoning trace written first, and diffusion language models; LANG 203 recommended | [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (2); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (7) |
| LANG 204 | Reading text: classic NLP tasks | a ticket marked up: who, what, when, and whose | LANG 101 | sentiment, named entities, parts of speech and parsing, topic models, coreference, entity linking, relation extraction and knowledge graphs; ML 201 recommended | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (7) |
| LANG 205 | Translation, search, answers and dialogue | the phone pad, its blanks filled each time the caller speaks | LANG 101 | machine translation, summarisation, question answering, information retrieval and search, natural language inference, chatbots from rules to agents, multilingual NLP, dialogue state tracking; LANG 201, LANG 203 and LANG 204 recommended | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (8) |

### Vision, Audio and Generative Media

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| MEDIA 201 | Computer vision | a stencil slid across the window tiles, hunting one pattern | ML 202 | images as numbers, convolutions, CNNs from LeNet to ResNet, classification, transfer learning, object detection, semantic and instance segmentation, keypoints and pose, video, a complete vision pipeline; MATH 201 and ML 203 recommended | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (11) |
| MEDIA 202 | Speech and audio | the order inked onto a pianola roll: frequency across, time along | LANG 201 | sound as numbers, sampling and the Fourier transform, spectrograms and mel features, audio classification, speech recognition, Whisper, speaker recognition, text to speech, voice cloning, neural audio codecs, audio transformers, spoofing and watermarks, judging audio models; MATH 302 and MEDIA 203 recommended | [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (11); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1) |
| MEDIA 203 | Modern computer vision | the photo cut into patches, each lit by the others | MEDIA 201, LANG 201 | vision transformers, self supervised vision, CLIP and open vocabulary vision, documents and OCR, image retrieval, promptable segmentation, depth, tracking and video memory, point clouds, NeRFs and Gaussian splatting, vision on small devices; MATH 205 recommended | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (11); [7 Transformers Deep Dive](coverage.md#phase-7-transformers-deep-dive-16-lessons) (1) |
| MEDIA 301 | Generative models | cleaning flour off the easel until a new pizza shows | MEDIA 203, MATH 203 | the map of generative models, autoencoders and VAEs, GANs, conditional GANs and StyleGAN, diffusion from scratch, flow matching and rectified flows, next scale prediction, judging generated images; MATH 202 recommended | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (2); [8 Generative AI](coverage.md#phase-8-generative-ai-15-lessons) (9) |
| MEDIA 303 | Generative media in practice | the painter steered by words and a sketch | MEDIA 301 | latent diffusion and Stable Diffusion, control and LoRA, inpainting and editing, diffusion transformers, video generation and world models, audio and music generation, 3D generation; MEDIA 202 and LANG 301 recommended | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (3); [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (1); [8 Generative AI](coverage.md#phase-8-generative-ai-15-lessons) (6) |
| MEDIA 302 | Multimodal models | picture patches pressed into blank ticket squares the chef learns to read | MEDIA 203 | the image patch as a token, CLIP and contrastive pretraining, bridging vision into a language model from the Q Former and gated cross attention to LLaVA, images of any resolution, open vision language model recipes, one model for images and video, audio language models; MEDIA 202 and LANG 301 recommended | [4 Computer Vision](coverage.md#phase-4-computer-vision-28-lessons) (1); [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (1); [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (10) |
| MEDIA 304 | Unified, video and omni models | one ticket printer, three inks: words, tiles, sounds, read and written | MEDIA 301, MEDIA 302 | models that read and make images as tokens, from Chameleon and Emu3 to Transfusion, Show o and Janus Pro, any to any streaming models, video language models and long video, audio language and omni models, vision language action models for robots; MEDIA 202 recommended | [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (11) |
| MEDIA 305 | Multimodal retrieval and agents | the scanned invoice searched as a picture, not as words | MEDIA 302 | document and diagram understanding, document retrieval on page images with ColPali, multimodal RAG and retrieval across modalities, multimodal agents and computer use; APP 202 and APP 301 recommended | [12 Multimodal AI](coverage.md#phase-12-multimodal-ai-25-lessons) (4) |

### AI Applications

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| APP 101 | Orientation: AI engineering in six words | six shouted words, each pinned to someone you can point at | none | LLM, RAG, MCP, agent, fine tuning, quantization; what an AI engineer does | short versions only: [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (1) |
| APP 102 | Deciding what to build | the perfect truffle pizza that nobody ordered | none | outcomes before outputs, discovering the workflow people really perform, mapping assumptions and testing the riskiest first, the smallest slice that can change the decision, specifications that keep judgment, success metrics set before the result, prototype, pilot or production | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (7) |
| APP 201 | Prompts and context | one finite order slip; you choose what goes on it | LANG 203 | prompting, few shot examples, chain of thought and tree of thought, the context window, context engineering, structured output in practice, prompt chaining, prompt caching in brief | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (4) |
| APP 202 | Retrieval and RAG | the right ledger pages, stapled to the ticket | APP 201 | embeddings, vector search with approximate nearest neighbours, chunking, a complete RAG pipeline, hybrid search, reranking, contextual retrieval, RAG that reads a document's structure without vectors, judging retrieval | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (2); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (3) |
| APP 203 | Tools and protocols | the chef fills an order form; someone else makes the call | APP 201 | the tool interface, function calling across providers, parallel and streaming tool calls, structured output, tool schema design, MCP fundamentals, MCP servers, clients and transports, the agent to agent protocol, skills in brief | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (2); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (10) |
| APP 204 | MCP in depth and agent skills | two way sockets, and a card drawer where only tabs fit | APP 203 | MCP resources and prompts, model input and sampling (deprecated in the 2026-07-28 specification), scopes and elicitation, durable tasks, MCP apps, tool contracts and content, reliability, cancellation and flow control, a complete tool ecosystem, agent skills from the contract to discovery, invocation, evals and packaging | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (12) |
| APP 301 | Agents | the Maitre D' loop: think, act, look, again | APP 202, APP 203 | the agent loop of observe, think and act, planning before acting, reflection and self refinement, deliberate search over thoughts, tool use, memory from paging to memory blocks and hybrid stores, skill libraries, hierarchical and evolutionary planning, simple workflow patterns | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (12) |
| APP 302 | Many agents together | too many cooks: every new cook adds a chat with everyone | APP 301 | when several agents beat one, the heritage of speech acts, communication protocols, the building blocks of a multi agent system, supervisor and workers, hierarchies and how they fail, debate and collaboration, the orchestration patterns compared, role specialisation, parallel, swarm and networked designs, the agent to agent protocol, group chat and handoffs in brief | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (2); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (10) |
| APP 303 | Voice agents | the drive thru agent that stops talking when cut in on | APP 301, MEDIA 202 | real time audio, the cascaded pipeline against speech to speech models, turn taking with endpointing and barge in, streaming speech, latency budgets, sentence chunking, speculative generation and filler phrases, voice agent frameworks | [6 Speech and Audio](coverage.md#phase-6-speech-and-audio-17-lessons) (4); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1) |
| APP 304 | Agent frameworks and runtimes | service drawn as a chart, with a bookmark to resume from | APP 301 | agents as state machines, stateful graphs with durable checkpoints, the actor model, role based teams, handoffs and guardrails in an agent SDK, group chat and speaker selection, handoffs and routines without stored state, the harness as a library with subagents, production runtimes on queues, events and schedules, choosing a framework; APP 302 recommended | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (2); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (7); [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (2) |
| APP 305 | The agent workbench | house rules, a logbook, and a second cook who only tastes | APP 301 | why capable models still fail, the minimal workbench, instructions as constraints, repo memory and durable state, initialization scripts, scope contracts, runtime feedback loops, verification gates, a reviewer agent apart from the builder, handoff between sessions, the workbench on a real repo; PROD 204 recommended | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (12) |
| APP 306 | Directing coding agents | "fix the menu", framed before the temp touches it | APP 305 | framing the task before the agent writes code, an execution plan backed by evidence, delegating with isolation and merge contracts, turning every correction into a system improvement, a feedback ratchet with owners and retirement; APP 102 recommended | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (5) |
| APP 307 | Autonomous agents | a yard buried in flour sacks; the red stop button | APP 301 | the shift from chat to long horizon work, the coding agent landscape, permission modes, browser agents and computer use, long running agents on durable execution, action budgets and cost governors, kill switches, circuit breakers and canary tokens, a human in the loop with propose then commit, checkpoints and rollback; PROD 204 and SAFE 201 recommended | [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1); [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (9) |
| APP 308 | Self improving systems | sourdough jars: feed the best riser, past a line it cannot redraw | APP 301 | self taught reasoning, evolutionary coding agents, agents that rewrite themselves, the automated scientist, automated alignment research, recursive self improvement and its bounded designs; APP 307 and LANG 301 recommended | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (7) |
| APP 309 | Agent societies | twelve cooks casting votes before any vote is seen | APP 302 | shared memory and blackboards, consensus and Byzantine fault tolerance, voting and debate topology, negotiation and bargaining, generative agents and simulation, theory of mind, swarm optimisation, agent economies and reputation, scaling in production, how groups of agents fail, coordination benchmarks, case studies; ML 301 recommended | [16 Multi Agent and Swarms](coverage.md#phase-16-multi-agent-and-swarms-25-lessons) (12) |

### Production

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| PROD 201 | Evaluation and observability | the Food Critic's rubric and a fixed tasting set | ML 101 | designing an eval, benchmarks and evaluation harnesses for language models, model judges, evaluating and testing an application, evaluating retrieval and long context, traces and dashboards in brief; MATH 301, LANG 202, APP 202 and LANG 205 recommended | [5 NLP](coverage.md#phase-5-nlp-foundations-to-advanced-29-lessons) (2); [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (1); [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1) |
| PROD 202 | Inference and serving | the conveyor oven: a slot refilled the moment a pie leaves | LANG 203 | quantization from the idea to production and local formats, inference optimization, serving engine internals with paged attention, continuous batching and chunked prefill, prefix cache reuse, prefill and decode, speculative decoding in production, asynchronous inference, inference metrics, cost and latency; MATH 205 and LANG 202 recommended | [10 LLMs from Scratch](coverage.md#phase-10-llms-from-scratch-24-lessons) (5); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (5) |
| PROD 203 | Machine learning systems | summer tomatoes in a recipe tuned on winter ones | ML 101 | designing an ML system from problem to deployed model, pipelines, feature stores and the gap between training and serving, monitoring for data and concept drift; ML 201 recommended | [2 ML Fundamentals](coverage.md#phase-2-ml-fundamentals-21-lessons) (4) |
| PROD 204 | Observability and evaluating agents | the ticket's passport: signed in and out at every point it passes | PROD 201, APP 301 | tracing tool calls end to end with OpenTelemetry, agent benchmarks from SWE bench and GAIA to WebArena and OSWorld, the OpenTelemetry conventions for generative AI, observability platforms compared and how to choose a stack, why agents break, eval driven agent development; PROD 202 recommended | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (6); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (1) |
| PROD 301 | Infrastructure | ovens lit and banked as the queue rises and falls | PROD 202 | GPUs and other accelerators, GPU autoscaling on Kubernetes, compiling for specific hardware, cold starts, serving across regions, inference on edge devices, separate pools for prefill and decode, the production serving stack with cache aware routing, load testing, choosing a self hosted engine, durable execution and rollback in brief; PROD 203 and PROD 302 recommended | [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (9) |
| PROD 302 | Shipping LLM applications: platforms, caching and cost | the house menu page, prepped once and left in its pan | PROD 202 | managed model platforms, the economics of inference platforms, caching, rate limits and cost control, prompt, context and semantic caching, batch APIs, routing across models and providers, AI gateways, demo interfaces, a complete production application with guardrails and evals; APP 202, APP 203, PROD 201 and SAFE 201 recommended | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (3); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (7) |
| PROD 303 | Operating AI in production | a new recipe at one table first, then one branch | PROD 201, PROD 301 | the observability stack in brief, shadow traffic, canaries and progressive rollout, A/B testing of model features, site reliability and incident response, chaos engineering, secrets, key rotation and audit logs, compliance frameworks, unit economics and cost attribution; PROD 204 and PROD 302 recommended | [17 Infrastructure and Production](coverage.md#phase-17-infrastructure-and-production-29-lessons) (7) |

### Safety and Ethics

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| SAFE 201 | Security for AI systems | the note under the cheese; the Guard catches most, never all | APP 201 | guardrails and content filtering, prompt injection direct and indirect, automated red teaming, many shot and visual jailbreaks, red team tooling, input and output classifiers and moderation systems, vulnerabilities reported as CVEs, tool poisoning in brief, AI that reads code it did not write and how to check its claims; APP 301 recommended | [11 LLM Engineering](coverage.md#phase-11-llm-engineering-17-lessons) (1); [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (1); [14 Agent Engineering](coverage.md#phase-14-agent-engineering-54-lessons) (1); [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (7) |
| SAFE 202 | Alignment and control | the chef who learned to chase applause, not to cook well | LANG 301 | instruction following as an alignment signal, reward hacking and Goodhart's law, the preference optimisation family, sycophancy, constitutions and rule overrides, mesa optimisation and deceptive alignment, sleeper agents, scheming, alignment faking, AI control, scalable oversight, kill switches in brief, automated alignment research in brief; APP 307 recommended | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (1); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (10) |
| SAFE 203 | Ethics and governance | late pizzas counted street by street; contents printed on the box | ML 101 | bias and representational harm, fairness criteria, differential privacy, watermarking, regulation, model, system and dataset cards, data provenance and governance of training data, compliance in brief; LANG 203 recommended | [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (7) |
| SAFE 204 | Securing and governing tools | the appliance manual with small print the chef obeys | APP 203, SAFE 201 | poisoned tool metadata, MCP authorization, gateways and registry admission, authentication in production, the registry supply chain with drift and rollback, conformance and versioning, skill permissions, sandboxes and trust; APP 204 recommended | [13 Tools and Protocols](coverage.md#phase-13-tools-and-protocols-31-lessons) (7) |
| SAFE 301 | Frontier risk and safety frameworks | pencil marks on the door frame: at this height, that lock first | SAFE 201, SAFE 202 | responsible scaling, preparedness and frontier safety frameworks, each alone and compared, time horizons and outside capability evaluation, evaluating dual use capability, dual use risk, risk at the scale of society, model welfare, the alignment research ecosystem | [15 Autonomous Systems](coverage.md#phase-15-autonomous-systems-22-lessons) (4); [18 Ethics, Safety and Alignment](coverage.md#phase-18-ethics-safety-and-alignment-30-lessons) (5) |

### Capstone Studio

| Code | Course | Kitchen picture | Requires | What it covers | In AI Engineering from Scratch (lessons) |
| --- | --- | --- | --- | --- | --- |
| CAP 401 | Agent projects | eight customers, real jobs, no recipe: ship one agent | APP 301, SAFE 201 | eight open briefs, each one end to end build: a coding agent in the terminal, a troubleshooting agent for Kubernetes, a code migration agent, a software team of several agents, an MCP server with a registry and governance, an agent that turns an issue into a pull request, a real time voice assistant, a personal tutor with memory; APP 302, APP 307, PROD 204 and SAFE 204 recommended; the voice assistant brief is for learners of the voice stage, who have taken APP 303 | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) |
| CAP 402 | An agent harness, step by step | the Maitre D' built from parts, in ten steps | APP 301 | the loop contract, a tool registry with schema validation, JSON RPC over stdio, a function call dispatcher, plan and execute control flow, verification gates and the observation budget, a sandbox runner, an eval harness, observability, a coding agent on the finished harness; then one open brief: an observability and eval dashboard; APP 305 and PROD 204 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (11) |
| CAP 403 | A RAG system | your own ledger, with its miss rate and a bracket | APP 202, PROD 201 | chunking strategies compared, hybrid retrieval, a reranker, query rewriting, RAG evaluation, the complete system; then two open briefs: RAG over a codebase, and a production RAG chatbot for a regulated field; APP 203, PROD 302 and SAFE 201 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) |
| CAP 404 | Evaluation and production | you build the tasting panel, then serve under it | PROD 201, PROD 202 | a task spec format, classical metrics, a code execution metric, perplexity and calibration, leaderboard aggregation, a complete eval runner; then two open briefs: a fine tuning pipeline from data to serving, and an inference server with speculative decoding; LANG 301 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) |
| CAP 405 | A language model from scratch | a small Head Chef made from flour | LANG 202 | a BPE tokenizer, a tokenized dataset, embeddings, attention, the transformer block, GPT assembly, the training loop, loading pretrained weights, then fine tuning as a classifier, instruction tuning, DPO and a full evaluation; LANG 301, PROD 201 and ML 203 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (12) |
| CAP 406 | Training on a large corpus | a library fed to your chef, surviving a power cut | CAP 405 | a corpus downloader, a tokenized corpus on disk, cosine learning rate with warmup, gradient clipping and mixed precision, gradient accumulation, checkpoint save and resume, data parallel training and FSDP, an evaluation harness | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) |
| CAP 407 | Distributed training from scratch | many ovens sharing one bake, and the time spent waiting | CAP 406 | collective operations, data parallel training, sharding optimizer state, pipeline parallelism and its idle time, sharded checkpoints with atomic resume, a complete distributed run | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (6) |
| CAP 408 | A research agent | an agent that invents a dish, tests it, writes it up | APP 301 | a hypothesis generator, literature retrieval, an experiment runner, a result evaluator, a paper writer, a critic loop, an iteration scheduler, the complete demo; then one open brief: an autonomous research agent; CAP 402, APP 302, APP 308 and SAFE 201 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (9) |
| CAP 409 | A vision language model and multimodal projects | the blind chef given eyes: patches, an adapter, pretraining | MEDIA 302 | image patches, a vision transformer encoder, a projection layer, cross attention fusion, vision language pretraining, multimodal evaluation; then two open briefs: question answering over documents, and a video understanding pipeline; LANG 202 and MEDIA 305 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (8) |
| CAP 410 | A safety gate | your own door: attacks catalogued, wrong refusals counted | SAFE 201 | a jailbreak taxonomy, a prompt injection detector, refusal evaluation, a content classifier, a constitutional rules engine, the complete gate; then one open brief: a constitutional safety harness with a red team range; SAFE 202 and CAP 402 recommended | [19 Capstone Projects](coverage.md#phase-19-capstone-projects-85-lessons) (7) |

A capstone is either a guided build, made in steps the way their Phase 19
tracks are, or a set of open briefs, each a whole project. A program names
the capstones that fit it; a learner takes one, and may take more. Two
continue an earlier build: CAP 406 continues CAP 405, and CAP 407 continues
CAP 406.

## The programs

Every program starts with the same foundation year, then adds its own core,
two electives of the learner's choice and a capstone, as a university
degree does. The capstones a program offers are named at the end of its
core.

APP 101 is the first door on the plaza: it requires nothing, and every
learner enters the campus through it. LANG 201 is the gate out of the
foundation year: it is the last course every program shares, and the
programs part ways after it. Both are labels on the map; neither changes a
prerequisite.

The two longest programs have a named halfway point, a stage 1 row below,
which holds only courses of its program and is complete in itself. A
learner may stop there with the diploma named in the row, or go on. Voice
is an optional stage of Agent Systems Engineering: the whole core, then
MEDIA 202 and APP 303.

| Program | Core after the foundation year | Electives, pick 2 |
| --- | --- | --- |
| Foundation year (every program) | APP 101, MATH 101, ML 101, ML 202, LANG 101, LANG 201 | none |
| AI Engineering | LANG 203, APP 201, APP 202, APP 203, APP 301, PROD 201, PROD 202, SAFE 201, and one capstone of CAP 402, CAP 403 or CAP 408 | APP 102, APP 302, LANG 202, LANG 205, SAFE 203, PROD 203, PROD 204, PROD 301, PROD 302, APP 204, APP 304, APP 305, APP 307, APP 308, SAFE 204 |
| Agent Systems Engineering | LANG 203, APP 201, APP 202, APP 203, APP 301, APP 302, APP 304, APP 305, APP 306, APP 307, PROD 201, PROD 204, SAFE 201, SAFE 204, and one capstone of CAP 401, CAP 402 or CAP 408 | APP 102, APP 204, APP 308, APP 309 |
| Agent Systems Engineering, stage 1 | the diploma "Agent Builder": LANG 203, APP 201, APP 202, APP 203, APP 301, APP 305, PROD 201, PROD 204, SAFE 201, and the capstone CAP 402 | none |
| Agent Systems Engineering, voice stage | LANG 203, APP 201, APP 202, APP 203, APP 301, APP 302, APP 304, APP 305, APP 306, APP 307, PROD 201, PROD 204, SAFE 201, SAFE 204, one capstone of CAP 401, CAP 402 or CAP 408, then MEDIA 202 and APP 303 | APP 102, APP 204, APP 308, APP 309 |
| Machine Learning Research | MATH 201, MATH 202, MATH 203, MATH 204, MATH 301, ML 201, ML 301, LANG 202, LANG 301, and the capstone CAP 405 | MEDIA 201, SAFE 202, MATH 302, MATH 303, ML 203, LANG 204, LANG 302, PROD 201, CAP 406 |
| AI Infrastructure | MATH 205, LANG 202, LANG 203, PROD 201, PROD 202, PROD 203, PROD 301, and one capstone: CAP 404, or CAP 405 followed by CAP 406 and CAP 407 | ML 201, ML 203, MATH 203, LANG 301, PROD 302, PROD 303 |
| Vision, Audio and Generative Media | MATH 203, MEDIA 201, MEDIA 202, MEDIA 203, MEDIA 301, MEDIA 302, MEDIA 303, and the capstone CAP 409 | MATH 201, LANG 202, LANG 203, MEDIA 304, MEDIA 305 |
| AI Safety | LANG 202, LANG 203, LANG 301, ML 301, MATH 203, APP 201, APP 202, APP 203, APP 301, SAFE 201, SAFE 202, SAFE 203, PROD 201, and the capstone CAP 410 | MATH 301, SAFE 204, SAFE 301, APP 305, APP 307, PROD 204, CAP 402 |
| AI Safety, stage 1 | the diploma "AI Security": LANG 203, APP 201, APP 202, APP 203, APP 301, SAFE 201, SAFE 203, PROD 201; the program's capstone comes with stage 2 | none |

### The first student's path

The founder studies for interviews first, so their path is the AI
Engineering program in interview order, without its electives and capstone
for now: MATH 101, ML 101, ML 202, LANG 101, LANG 201, LANG 203, APP 201,
APP 202, APP 203, APP 301, PROD 201, PROD 202. That covers gradient descent
and backpropagation (ML 202), tokenization (LANG 101), attention (LANG 201),
sampling (LANG 203), retrieval (APP 202), agents (APP 301), evaluation
(PROD 201) and serving (PROD 202).

## What changed from draft 1, and why

- The 21 modules of draft 1 became 35 courses in eight schools, so each
  course is small enough to finish and a learner's path can mix schools.
- Restored at the founder's request, 2026-11-26: generative media (MEDIA
  301), the classic ML algorithms (ML 201), reinforcement learning in depth
  (ML 301), computer vision (MEDIA 201) and the classic NLP toolkit (inside
  LANG 101).
- The deeper maths moved into its own courses (MATH 201 to MATH 303) instead
  of one Essential Maths course.
- Mapping every lesson of AI Engineering from Scratch, 2026-11-26, grew the
  catalog to 65 courses: a course holds at most about 12 of their lessons,
  so full courses were split. Each new course and its reason is in
  [coverage.md](coverage.md), "Findings for the founder".

## Open questions for the founder

1. This catalog spans every school, not only AI Engineering. Its long term
   home, and how the schools map onto `courses/campus.json` (owned by the
   product session), are still to settle.
2. Episode counts per course are not set yet; they decide what fits in the
   month.
3. The counsellor, program tests and prerequisite checks in the app are
   product work, for later.
4. Settled 2026-11-26: voice agents (APP 303) are an optional voice stage
   of Agent Systems Engineering, and that program and AI Safety each have
   a stage 1 diploma.
5. The AI Safety core grew by APP 202, APP 203 and APP 301, so its learners
   can study attacks through tool results and take the agent harness. That
   makes 13 core courses; the founder may prefer a shorter core.
6. The Capstone Studio now holds ten capstones, not one. Whether a program
   should fix one capstone or offer a choice, as drafted, is open.
