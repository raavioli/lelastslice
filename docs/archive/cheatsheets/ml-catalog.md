# ML and LLM catalog

Status: plan, drafted 2026-10-29, not yet approved.

## Product

A catalog of pizza analogy cheat sheets on machine learning and LLMs, sold
online (Gumroad). Buyers pick single sheets or a whole track as a bundle.
Later, once the catalog sells, a request service: a buyer names a topic and
it goes through the same ticket and approval path.

The founder learns from the catalog as it is built, so tracks run in
learning order and every sheet names the sheets to read before it.

## Rules for a sellable sheet

1. Topic names and order come from the open list below (Apache 2.0). Content
   never comes from it or from the blog posts it links: those are secondary
   sources and a competing paid program. They may shape a ticket outline only.
2. Every ticket fact is quoted from a primary source: the paper, the official
   docs or the reference code. A script asserts every quote is present.
3. Every sheet is approved by the founder before it is listed.
4. Each sheet ships as its thread slides (4:5 PNGs, one per beat or panel,
   with alt text) and a slides PDF (`thread.pdf`).
5. Twemoji graphics are CC BY 4.0: the footer attribution stays on every
   sold file.

## Topic source

Baseline: `amitshekhariitbhu/100-days-of-ai` (Apache 2.0): 92 concept days
in 9 phases, plus 8 revision days. Day numbers are dropped; phases become
tracks. It stays the spine: no other open curriculum checked covers its
attention internals (T3) and inference serving (T7) tracks.

Additions, proposed, from `mlabonne/llm-course` (Apache 2.0) and
`microsoft/ai-agents-for-beginners` (MIT), licenses checked with
`gh repo view` on 2026-10-29. Rejected: `dair-ai/ML-Course-Notes`, whose
license is non commercial (CC BY-NC-SA 4.0).

## Formats

- Concept: the 4:5 X thread (`thread/NN.png`, `thread.pdf`) with a story
  intro slide and, where the concept has math, a verified math slide (the
  formula beside its code), plus a flash cards PDF
  (`concepts/<track>/<slug>/cards/cards.pdf`). The full page sheet is retired.
- Track recap: one gallery sheet per track comparing 6 of its concepts. It
  replaces the revision days and is the cover sheet of the track bundle.

## Tracks

Progress (measured on main at 523182d, 2026-10-31, from `concepts/` and
`CATALOG.md`): T1 has 9 of 9 concepts approved, each with `run.log`,
`thread.pdf` and `thread/`; T2 has gradient descent approved (the only
concept with `cards/cards.pdf` so far).

| Track | Concepts | Recap gallery |
| --- | --- | --- |
| T1 ML foundations | machine learning; supervised vs unsupervised; linear vs logistic regression; feature engineering; L1 and L2 loss; regularization; bias in neural networks; how PyTorch works; recurrent neural networks | 6 of the 9 |
| T2 How networks learn | gradient descent; backpropagation; cross entropy loss; dropout; batch vs layer normalization; GPUs; TPUs | 6 of the 7 |
| T3 Transformers and LLM internals | tokenization (BPE); next token prediction; self attention; Q, K and V; the root dk scaling; causal masking; multi head attention; cross attention; grouped query attention; RoPE; feed forward networks; RMSNorm; transformer architecture; mixture of experts | 6 attention variants |
| T4 Generative models | diffusion; diffusion language models; GANs; VAEs; contrastive learning; JEPA; world models; vision transformer; multimodal AI | 6 model families |
| T5 Training and fine tuning | reinforcement learning; RLHF; PPO; DPO; GRPO; LoRA; knowledge distillation; continual learning | RLHF, PPO, DPO, GRPO and 2 more |
| T6 Embeddings and retrieval | embeddings; vector databases; ANN search; rerankers; embedding cache; GraphRAG | the retrieval pipeline |
| T7 Inference and serving | prefill vs decode; KV cache; paged attention; flash attention; continuous batching; speculative decoding; prompt caching; token streaming; inference optimization; vLLM; SGLang; GGUF; LLM routing | 6 optimizations, each with the problem it solves |
| T8 Agents | AI agents; function calling; agent loop; agent memory; context engineering; ReAct; reflection; plan and execute; agentic RAG; multi agent systems; subagents; agent communication; orchestration; computer use agents; LangChain; LangGraph | 6 agent patterns |
| T9 Evaluation and frontier | LLM evaluation; LLM as a judge; agent evaluation; agent observability; harness engineering; small language models; reasoning models; recursive language models; DeepSeek V4; Sakana Fugu | 6 of the 10 |

Proposed additions, not yet in the tracks above:

| Track | Addition | From |
| --- | --- | --- |
| T0 Math (new, before T1) | linear algebra; calculus; probability | llm-course |
| T1 | overfitting | llm-course |
| T3 | decoding strategies (greedy, beam, temperature, top k, top p) | llm-course |
| T5 | pre training data; supervised fine tuning and QLoRA; chat templates; reward models; distributed training; model merging | llm-course |
| T6 | RAG itself; chunking; query rewriting; RAG evaluation | llm-course |
| T7 | quantization (GPTQ, AWQ) beside GGUF | llm-course |
| T8 | prompt engineering; structured outputs; MCP; agent to agent protocols; guardrails and prompt injection | llm-course, ai-agents-for-beginners |
| T9 | test time compute; interpretability | llm-course |

Open, for the founder:

1. DeepSeek V4 and Sakana Fugu are single model deep dives that date fast;
   candidates to drop from a product with a shelf life.
2. Classic ML (clustering, trees, SVM, time series) from
   `microsoft/ML-For-Beginners` (MIT) only if a beginner tier is wanted.

## Work, in order

Each item is its own branch and PR; the founder approves each PR.

| Id | Work | Blocks |
| --- | --- | --- |
| E1 | Story engine: a lifecycle transition and a command chip may be a shell command, a code call (`loss.backward()`) or a formula, each still checked against the ticket. Remove the hardcoded worktree wording from the lifecycle tech pass. Add the SLICES=1 failure test. Controls for each. | every story |
| E2 | Gallery engine: shape kinds, the thread and topic checks come from the ticket, not the data warehouse sheet. Add slide cutting to the gallery renderer. | every recap |
| E3 | `engine/tickets/verify-quotes.mjs`: fetch each source, strip it to text, assert every quote is present, exit non zero if not. | every ticket |
| E4 | Slides PDF per sheet (`thread.pdf`) and one PDF per track bundle. | the store |
| E5 | Pizza world additions an ML story needs (props such as a scale or a taste spoon), added per batch when a draft fails for lack of one. | as needed |
| P1 | Pilot: two story sheets that exercise both new transition kinds: how PyTorch works (code calls) and gradient descent (formulas). | the batches |
| B1 to B9 | One batch per track: tickets written in parallel, quotes checked by E3, engine run, founder approval, PDF. | |
| S1 | Store: Gumroad listings, prices and bundles. Founder decisions. | |

Housekeeping: every ML concept folder under `concepts/` (T1 and T2) has a
`run.log`, so the `CATALOG.md` cost column can be re-checked; a re-render
keeps the drafted cost. The two older devtools concepts predate run logs.

## Founder gates

1. This plan.
2. Each engine PR (E1 to E4).
3. The two pilot sheets, before any batch starts.
4. Each track batch.
5. Store setup and prices.
