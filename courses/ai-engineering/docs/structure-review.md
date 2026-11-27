# Structure review against AI Engineering from Scratch

Related pages: [Catalog](outline.md), [Curriculum design](curriculum-design.md),
[Coverage map](coverage.md), [MATH 101 design](math-101.md), [Show
guide](show-guide.md), [Product](product.md), [Essential Maths
outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

Draft, 2026-11-26, content session. It compares our 20 modules
([show-guide.md](show-guide.md), "The seasons") with the 20 phases of
[AI Engineering from Scratch](https://aiengineeringfromscratch.com/catalog)
(MIT repository, by Rohit Ghumare). It is a cross check: ideas and
ordering only, in our own words, with no text or code taken from it.
Their Phase 0 (setup and tooling) is skipped at the founder's request.

## How it was measured

- Their phases and lesson paths: the catalog page and the repository
  README (`gh api repos/rohitg00/ai-engineering-from-scratch/readme`),
  both read on 2026-11-26. The README has 542 lesson rows.
- Our modules: show-guide.md on origin/main at 1991c93.
- Our episode count per module is not in this repo; product.md gives only
  the total, 185, from a `course.json` that is not here (decision-9).
- Where a row says "inference", the placement was judged from lesson
  titles, not from reading the lessons.

## Our modules, and where each sits in their order

| Our module | Their phases that cover it | Notes |
| --- | --- | --- |
| 0, The Grand Opening: six golden words | none as one phase; the words recur across 10, 11, 13 and 14 | Ours alone: an orientation module before any maths. Keep it. |
| 1, Sorting the Toppings: ML foundations | 2, ML Fundamentals | Same place in the order. |
| 2, The Salt Shaker Crisis: deep learning | 3, Deep Learning Core; 1, lesson 08 (optimization) | Same place. Their maths sits in Phase 1; ours sits in the Essential Maths course. |
| 3, Slicing the Dough: tokens and attention | 5, lesson 19 (subword tokenization); 7, Transformers Deep Dive; 10, lessons 01 and 02 (tokenizers) | They teach tokenizing twice: once in NLP, once again when building an LLM. |
| 4, Turning the Knobs: generation and sampling | 10, LLMs from Scratch (inference) | No sampling lesson title found; placement is inference. |
| 5, The Specialised Kitchen: modern architecture | 7, lessons 11, 12 and 15 (mixture of experts, KV cache, attention variants); 10, lessons 16 to 18 | Same place. |
| 6, The Mini Ovens: types of models | 10, lesson 11 (quantization) (inference) | No phase of its own there. |
| 7, The Sticky Note Manual: training, tuning, alignment | 10, lessons 07 and 08 (RLHF, DPO); 11, lesson 08 (LoRA); 9, lesson 09 (reward models) | They split this across three phases. |
| 8, The Structured Order Box: prompts and context | 11, LLM Engineering (prompt engineering is its first lesson) | Same place. |
| 9, Sourcing the Pantry Ledger: vector search and RAG | 5, lessons 14, 22 and 23; 11, lessons 04, 06 and 07 | Same place. |
| 10, The Smart Manager: agents | 14, Agent Engineering | Same place. |
| 11, Mapping the Kitchen Workflows: agentic engineering | 14; 15, Autonomous Systems; 16, Multi Agent and Swarms | They give this three phases. |
| 12, The Assembly Line Squeeze: inference engineering | 17, Infrastructure and Production; 7, lesson 16 and 10, lesson 25 (speculative decoding) | Same place. |
| 13, Tasting Panels and Dashboards: evaluation | spread: 5 (lessons 27, 28), 10 (10), 11 (10), 14 (24, 30), 17 (13) | They have no evaluation phase; it recurs in every phase. |
| 14, The Recipe Theft: safety and security | 18, Ethics, Safety and Alignment | Theirs is wider: bias, fairness, privacy, watermarking, regulation. |
| 15, Seeing the Pizza: multimodal | 12, Multimodal AI; 4, Computer Vision | They teach vision early, as a foundation; we teach it late. |
| 16, Building the Multi GPU Engine: infrastructure | 17, Infrastructure and Production | Same place. |
| 17, The Conversational Voice Window: voice agents | 6, Speech and Audio; 14, lesson 22 (voice agents) | They teach speech early; we teach it late. |
| 18, Beating the Microsecond Clock: voice latency | 6, Speech and Audio (inference) | Ours alone as a whole module. |
| 19, The Kitchen That Imagines: frontier ideas | 8, Generative AI (inference) | Loose match. |

## Their phases with no home in ours

| Their phase | What we have | Gap |
| --- | --- | --- |
| 1, Math Foundations | the Essential Maths course | None; a separate course already carries it. |
| 4, Computer Vision | Module 15, late | Small: we place it late on purpose, for learners heading to LLMs. |
| 9, Reinforcement Learning | reward models and RLHF inside Module 7 | Medium: no unit teaches reward, policy and exploration as one idea. |
| 13, Tools and Protocols | MCP is one word in Module 0 | Large: function calling, tool schemas and MCP have no module. Their phase also holds reverse engineering lessons (32 to 45), which do not fit our course. |
| 16, Multi Agent and Swarms | part of Module 11 | Small to medium. |
| 19, Capstone Projects | none | Medium: no module where the learner puts the whole kitchen together. |

## What to take, and what to leave

- Take the order. Ours already follows it from Module 1 to Module 16, so
  the order itself needs no change.
- Consider adding three modules: tools and protocols, after Module 9;
  reinforcement learning, before Module 7; a capstone, at the end. Each
  one changes the module count, so each needs a founder decision.
- Take the lesson shape as a pattern: a concrete failure, how it works,
  the formula beside code, then the notes. That matches decision-9's
  three layers.
- Leave its breadth: 542 lessons against our 185 episodes. Leave its code
  first lessons; our beginner layer has no code.
- Anything taken from it is checked against a primary source before it
  enters a ticket, because it is a single author, secondary source.
