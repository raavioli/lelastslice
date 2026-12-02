# Coverage map: every lesson has a home

Related pages: [Catalog](outline.md), [Curriculum design](curriculum-design.md),
[MATH 101 design](math-101.md), [Show guide](show-guide.md),
[Product](product.md), [First structure review](structure-review.md), [Essential
Maths outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

Started 2026-11-26 in the content session. It proves the catalog in
[outline.md](outline.md) drops nothing: every lesson of
[AI Engineering from Scratch](https://aiengineeringfromscratch.com/catalog)
(Phases 1 to 19, MIT repository, read at commit 5db6280) and every episode
of our earlier courses is placed in one of our courses, or is listed as
excluded for the founder to rule on. Their lessons are named by phase and
number, so 1.03 is Phase 1, lesson 03; we use their titles to name the
ground only, and write our own course in our own words.

## How to read it

- **Course:** the course that teaches it in full.
- **Also in:** courses that teach a short version of it, such as MATH 101,
  or reuse it.
- **Their prerequisites:** each of their lessons names the lessons it builds
  on. When the course holding a lesson does not require or recommend the
  course holding one of those, the checker flags it. Each flag is either
  fixed in the catalog or listed under "Waived prerequisites" with a reason,
  for the founder to review.
- The checker is `scratch/content-session/coverage-check.py`; it reads this
  file, `outline.md` and the list of their lessons.

## Phase 1, Math Foundations (22 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 1.01 | Linear Algebra Intuition | MATH 201 | MATH 101 |
| 1.02 | Vectors, Matrices and Operations | MATH 201 | MATH 101 |
| 1.03 | Matrix Transformations | MATH 201 | none |
| 1.04 | Calculus for ML: Derivatives and Gradients | MATH 202 | MATH 101 |
| 1.05 | Chain Rule and Automatic Differentiation | MATH 202 | MATH 101 |
| 1.06 | Probability and Distributions | MATH 203 | MATH 101 |
| 1.07 | Bayes' Theorem and Statistical Thinking | MATH 203 | none |
| 1.08 | Optimization: Gradient Descent Family | MATH 202 | ML 202 |
| 1.09 | Information Theory: Entropy, KL Divergence | MATH 204 | MATH 101 |
| 1.10 | Dimensionality Reduction: PCA, t-SNE, UMAP | MATH 201 | ML 201 |
| 1.11 | Singular Value Decomposition | MATH 201 | none |
| 1.12 | Tensor Operations | MATH 201 | none |
| 1.13 | Numerical Stability | MATH 205 | none |
| 1.14 | Norms and Distances | MATH 201 | none |
| 1.15 | Statistics for ML | MATH 301 | MATH 101 |
| 1.16 | Sampling Methods | MATH 203 | none |
| 1.17 | Linear Systems | MATH 201 | none |
| 1.18 | Convex Optimization | MATH 202 | none |
| 1.19 | Complex Numbers for AI | MATH 302 | none |
| 1.20 | The Fourier Transform | MATH 302 | none |
| 1.21 | Graph Theory for ML | MATH 303 | none |
| 1.22 | Stochastic Processes | MATH 203 | none |

## Phase 2, ML Fundamentals (21 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 2.01 | What Is Machine Learning | ML 101 | APP 101 |
| 2.02 | Linear Regression | ML 101 | none |
| 2.03 | Logistic Regression | ML 101 | none |
| 2.04 | Decision Trees and Random Forests | ML 201 | none |
| 2.05 | Support Vector Machines | ML 201 | none |
| 2.06 | K Nearest Neighbors and Distances | ML 201 | none |
| 2.07 | Unsupervised Learning | ML 201 | none |
| 2.08 | Feature Engineering and Selection | ML 201 | none |
| 2.09 | Model Evaluation | ML 101 | PROD 201 |
| 2.10 | Bias Variance Tradeoff | ML 101 | none |
| 2.11 | Ensemble Methods | ML 201 | none |
| 2.12 | Hyperparameter Tuning | ML 201 | ML 202 |
| 2.13 | ML Pipelines | PROD 203 | none |
| 2.14 | Naive Bayes | ML 201 | none |
| 2.15 | Time Series Fundamentals | ML 201 | none |
| 2.16 | Anomaly Detection | ML 201 | none |
| 2.17 | Handling Imbalanced Data | ML 201 | none |
| 2.18 | Feature Selection | ML 201 | none |
| 2.19 | ML System Design: From Problem to Deployed Model | PROD 203 | none |
| 2.20 | Monitoring Models in Production: Data Drift and Concept Drift | PROD 203 | PROD 301 |
| 2.21 | Feature Stores and Training Serving Skew | PROD 203 | none |

## Phase 3, Deep Learning Core (13 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 3.01 | The Perceptron | ML 202 | none |
| 3.02 | Multi Layer Networks and Forward Pass | ML 202 | none |
| 3.03 | Backpropagation from Scratch | ML 202 | none |
| 3.04 | Activation Functions | ML 202 | none |
| 3.05 | Loss Functions | ML 202 | none |
| 3.06 | Optimizers | ML 202 | none |
| 3.07 | Regularization | ML 202 | none |
| 3.08 | Weight Initialization and Training Stability | ML 202 | none |
| 3.09 | Learning Rate Schedules and Warmup | ML 202 | none |
| 3.10 | Build Your Own Mini Framework | ML 203 | none |
| 3.11 | Introduction to PyTorch | ML 203 | none |
| 3.12 | Introduction to JAX | ML 203 | none |
| 3.13 | Debugging Neural Networks | ML 202 | ML 203 |

## Phase 4, Computer Vision (28 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 4.01 | Image Fundamentals: Pixels, Channels, Color Spaces | MEDIA 201 | none |
| 4.02 | Convolutions from Scratch | MEDIA 201 | none |
| 4.03 | CNNs: LeNet to ResNet | MEDIA 201 | none |
| 4.04 | Image Classification | MEDIA 201 | none |
| 4.05 | Transfer Learning and Fine Tuning | MEDIA 201 | none |
| 4.06 | Object Detection: YOLO from Scratch | MEDIA 201 | none |
| 4.07 | Semantic Segmentation: U Net | MEDIA 201 | none |
| 4.08 | Instance Segmentation: Mask R CNN | MEDIA 201 | none |
| 4.09 | Image Generation: GANs | MEDIA 301 | none |
| 4.10 | Image Generation: Diffusion Models | MEDIA 301 | none |
| 4.11 | Stable Diffusion: Architecture and Fine Tuning | MEDIA 303 | none |
| 4.12 | Video Understanding: Temporal Modeling | MEDIA 201 | none |
| 4.13 | 3D Vision: Point Clouds and NeRFs | MEDIA 203 | none |
| 4.14 | Vision Transformers (ViT) | MEDIA 203 | MEDIA 302 |
| 4.15 | Real Time Vision: Edge Deployment | MEDIA 203 | none |
| 4.16 | Build a Complete Vision Pipeline: Capstone | MEDIA 201 | MEDIA 203 |
| 4.17 | Self Supervised Vision: SimCLR, DINO, MAE | MEDIA 203 | none |
| 4.18 | Open Vocabulary Vision: CLIP | MEDIA 203 | MEDIA 302 |
| 4.19 | OCR and Document Understanding | MEDIA 203 | none |
| 4.20 | Image Retrieval and Metric Learning | MEDIA 203 | none |
| 4.21 | Keypoint Detection and Pose Estimation | MEDIA 201 | none |
| 4.22 | 3D Gaussian Splatting from Scratch | MEDIA 203 | none |
| 4.23 | Diffusion Transformers and Rectified Flow | MEDIA 303 | none |
| 4.24 | SAM 3 and Open Vocabulary Segmentation | MEDIA 203 | none |
| 4.25 | Vision Language Models: The ViT MLP LLM Pattern | MEDIA 302 | MEDIA 203 |
| 4.26 | Monocular Depth and Geometry Estimation | MEDIA 203 | none |
| 4.27 | Multi Object Tracking and Video Memory | MEDIA 203 | none |
| 4.28 | World Models and Video Diffusion | MEDIA 303 | none |

## Phase 5, NLP: Foundations to Advanced (29 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 5.01 | Text Processing: Tokenization, Stemming, Lemmatization | LANG 101 | none |
| 5.02 | Bag of Words, TF IDF, and Text Representation | LANG 101 | none |
| 5.03 | Word Embeddings: Word2Vec from Scratch | LANG 101 | none |
| 5.04 | GloVe, FastText, and Subword Embeddings | LANG 101 | none |
| 5.05 | Sentiment Analysis | LANG 204 | none |
| 5.06 | Named Entity Recognition | LANG 204 | none |
| 5.07 | POS Tagging and Syntactic Parsing | LANG 204 | none |
| 5.08 | CNNs and RNNs for Text | LANG 101 | none |
| 5.09 | Sequence to Sequence Models | LANG 101 | none |
| 5.10 | Attention Mechanism: The Breakthrough | LANG 101 | LANG 201 |
| 5.11 | Machine Translation | LANG 205 | none |
| 5.12 | Text Summarization | LANG 205 | none |
| 5.13 | Question Answering Systems | LANG 205 | none |
| 5.14 | Information Retrieval and Search | LANG 205 | APP 202 |
| 5.15 | Topic Modeling: LDA and BERTopic | LANG 204 | none |
| 5.16 | Text Generation Before Transformers: N gram Language Models | LANG 101 | none |
| 5.17 | Chatbots: Rule Based to Neural to LLM Agents | LANG 205 | APP 301 |
| 5.18 | Multilingual NLP | LANG 205 | none |
| 5.19 | Subword Tokenization: BPE, WordPiece, Unigram, SentencePiece | LANG 101 | LANG 201 |
| 5.20 | Structured Outputs and Constrained Decoding | LANG 203 | APP 201 |
| 5.21 | Natural Language Inference: Textual Entailment | LANG 205 | none |
| 5.22 | Embedding Models: The 2026 Deep Dive | APP 202 | none |
| 5.23 | Chunking Strategies for RAG | APP 202 | none |
| 5.24 | Coreference Resolution | LANG 204 | none |
| 5.25 | Entity Linking and Disambiguation | LANG 204 | none |
| 5.26 | Relation Extraction and Knowledge Graph Construction | LANG 204 | none |
| 5.27 | LLM Evaluation: RAGAS, DeepEval, G Eval | PROD 201 | none |
| 5.28 | Long Context Evaluation: NIAH, RULER, LongBench, MRCR | PROD 201 | none |
| 5.29 | Dialogue State Tracking | LANG 205 | none |

## Phase 6, Speech and Audio (17 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 6.01 | Audio Fundamentals: Waveforms, Sampling, Fourier Transform | MEDIA 202 | none |
| 6.02 | Spectrograms, Mel Scale and Audio Features | MEDIA 202 | none |
| 6.03 | Audio Classification: From k NN on MFCCs to AST and BEATs | MEDIA 202 | none |
| 6.04 | Speech Recognition (ASR): CTC, RNN T, Attention | MEDIA 202 | none |
| 6.05 | Whisper: Architecture and Fine Tuning | MEDIA 202 | none |
| 6.06 | Speaker Recognition and Verification | MEDIA 202 | none |
| 6.07 | Text to Speech (TTS): From Tacotron to F5 and Kokoro | MEDIA 202 | none |
| 6.08 | Voice Cloning and Voice Conversion | MEDIA 202 | none |
| 6.09 | Music Generation: MusicGen, Stable Audio, Suno, and the Licensing Earthquake | MEDIA 303 | none |
| 6.10 | Audio Language Models: Qwen2.5 Omni, Audio Flamingo, GPT 4o Audio | MEDIA 302 | none |
| 6.11 | Real Time Audio Processing | APP 303 | none |
| 6.12 | Build a Voice Assistant Pipeline: The Phase 6 Capstone | APP 303 | APP 301 |
| 6.13 | Neural Audio Codecs: EnCodec, SNAC, Mimi, DAC and the Semantic Acoustic Split | MEDIA 202 | none |
| 6.14 | Voice Activity Detection and Turn Taking: Silero, Cobra, and the Flush Trick | APP 303 | none |
| 6.15 | Streaming Speech to Speech: Moshi, Hibiki, and Full Duplex Dialogue | APP 303 | none |
| 6.16 | Voice Anti Spoofing and Audio Watermarking: ASVspoof 5, AudioSeal, WaveVerify | MEDIA 202 | none |
| 6.17 | Audio Evaluation: WER, MOS, UTMOS, MMAU, FAD, and the Open Leaderboards | MEDIA 202 | MEDIA 301, MEDIA 302 |

## Phase 7, Transformers Deep Dive (16 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 7.01 | Why Transformers: The Problems with RNNs | LANG 201 | none |
| 7.02 | Self Attention from Scratch | LANG 201 | none |
| 7.03 | Multi Head Attention | LANG 201 | none |
| 7.04 | Positional Encoding: Sinusoidal, RoPE, ALiBi | LANG 201 | none |
| 7.05 | The Full Transformer: Encoder + Decoder | LANG 201 | none |
| 7.06 | BERT: Masked Language Modeling | LANG 201 | none |
| 7.07 | GPT: Causal Language Modeling | LANG 201 | none |
| 7.08 | T5, BART: Encoder Decoder Models | LANG 201 | none |
| 7.09 | Vision Transformers (ViT) | MEDIA 203 | LANG 201 |
| 7.10 | Audio Transformers: Whisper Architecture | MEDIA 202 | none |
| 7.11 | Mixture of Experts (MoE) | LANG 302 | none |
| 7.12 | KV Cache, Flash Attention and Inference Optimization | LANG 203 | PROD 202 |
| 7.13 | Scaling Laws | LANG 202 | none |
| 7.14 | Build a Transformer from Scratch: The Capstone | LANG 201 | ML 203 |
| 7.15 | Attention Variants: Sliding Window, Sparse, Differential | LANG 302 | none |
| 7.16 | Speculative Decoding: Draft, Verify, Repeat | LANG 203 | PROD 202 |

## Phase 8, Generative AI (15 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 8.01 | Generative Models: Taxonomy and History | MEDIA 301 | none |
| 8.02 | Autoencoders and Variational Autoencoders (VAE) | MEDIA 301 | none |
| 8.03 | GANs: Generator vs Discriminator | MEDIA 301 | none |
| 8.04 | Conditional GANs and Pix2Pix | MEDIA 301 | none |
| 8.05 | StyleGAN | MEDIA 301 | none |
| 8.06 | Diffusion Models: DDPM from Scratch | MEDIA 301 | none |
| 8.07 | Latent Diffusion and Stable Diffusion | MEDIA 303 | none |
| 8.08 | ControlNet, LoRA and Conditioning | MEDIA 303 | none |
| 8.09 | Inpainting, Outpainting and Image Editing | MEDIA 303 | none |
| 8.10 | Video Generation | MEDIA 303 | none |
| 8.11 | Audio Generation | MEDIA 303 | none |
| 8.12 | 3D Generation | MEDIA 303 | none |
| 8.13 | Flow Matching and Rectified Flows | MEDIA 301 | none |
| 8.14 | Evaluation: FID, CLIP Score, Human Preference | MEDIA 301 | MEDIA 303 |
| 8.19 | Visual Autoregressive Modeling (VAR): Next Scale Prediction | MEDIA 301 | none |

## Phase 9, Reinforcement Learning (12 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 9.01 | MDPs, States, Actions and Rewards | ML 301 | none |
| 9.02 | Dynamic Programming: Policy Iteration and Value Iteration | ML 301 | none |
| 9.03 | Monte Carlo Methods: Learning from Complete Episodes | ML 301 | none |
| 9.04 | Temporal Difference: Q Learning and SARSA | ML 301 | none |
| 9.05 | Deep Q Networks (DQN) | ML 301 | none |
| 9.06 | Policy Gradient: REINFORCE from Scratch | ML 301 | none |
| 9.07 | Actor Critic: A2C and A3C | ML 301 | none |
| 9.08 | Proximal Policy Optimization (PPO) | ML 301 | none |
| 9.09 | Reward Modeling and RLHF | LANG 301 | ML 301 |
| 9.10 | Multi Agent RL | ML 301 | none |
| 9.11 | Sim to Real Transfer | ML 301 | none |
| 9.12 | RL for Games: AlphaZero, MuZero, and the LLM Reasoning Era | ML 301 | none |

## Phase 10, LLMs from Scratch (24 lessons)

Their numbering skips from 10.22 to 10.25 and from 10.25 to 10.34.

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 10.01 | Tokenizers: BPE, WordPiece, SentencePiece | LANG 101 | none |
| 10.02 | Building a Tokenizer from Scratch | LANG 101 | ML 203 |
| 10.03 | Data Pipelines for Pre Training | LANG 202 | none |
| 10.04 | Pre Training a Mini GPT (124M Parameters) | LANG 202 | ML 203 |
| 10.05 | Scaling: Distributed Training, FSDP, DeepSpeed | LANG 202 | none |
| 10.06 | Instruction Tuning (SFT) | LANG 301 | none |
| 10.07 | RLHF: Reward Model + PPO | LANG 301 | none |
| 10.08 | DPO: Direct Preference Optimization | LANG 301 | none |
| 10.09 | Constitutional AI and Self Improvement | LANG 301 | none |
| 10.10 | Evaluation: Benchmarks, Evals, LM Harness | PROD 201 | none |
| 10.11 | Quantization: Making Models Fit | PROD 202 | MATH 205 |
| 10.12 | Inference Optimization | PROD 202 | LANG 203 |
| 10.13 | Building a Complete LLM Pipeline | LANG 202 | none |
| 10.14 | Open Models: Architecture Walkthroughs | LANG 302 | none |
| 10.15 | Speculative Decoding and EAGLE 3 | PROD 202 | LANG 203 |
| 10.16 | Differential Attention (V2) | LANG 302 | none |
| 10.17 | Native Sparse Attention (DeepSeek NSA) | LANG 302 | none |
| 10.18 | Multi Token Prediction (MTP) | LANG 302 | none |
| 10.19 | DualPipe Parallelism | LANG 302 | none |
| 10.20 | DeepSeek V3 Architecture Walkthrough | LANG 302 | none |
| 10.21 | Jamba: Hybrid SSM Transformer | LANG 302 | none |
| 10.22 | Async and Hogwild! Inference | PROD 202 | none |
| 10.25 | Speculative Decoding and EAGLE | PROD 202 | LANG 203 |
| 10.34 | Gradient Checkpointing and Activation Recomputation | LANG 202 | none |

## Phase 11, LLM Engineering (17 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 11.01 | Prompt Engineering: Techniques and Patterns | APP 201 | none |
| 11.02 | Few Shot, Chain of Thought, Tree of Thought | APP 201 | none |
| 11.03 | Structured Outputs: JSON, Schema Validation, Constrained Decoding | APP 201 | LANG 203 |
| 11.04 | Embeddings and Vector Representations | APP 202 | none |
| 11.05 | Context Engineering: Windows, Budgets, Memory, and Retrieval | APP 201 | none |
| 11.06 | RAG (Retrieval Augmented Generation) | APP 202 | none |
| 11.07 | Advanced RAG (Chunking, Reranking, Hybrid Search) | APP 202 | none |
| 11.08 | Fine Tuning with LoRA and QLoRA | LANG 301 | none |
| 11.09 | Function Calling and Tool Use | APP 203 | none |
| 11.10 | Evaluation and Testing LLM Applications | PROD 201 | none |
| 11.11 | Caching, Rate Limiting and Cost Optimization | PROD 302 | none |
| 11.12 | Guardrails, Safety and Content Filtering | SAFE 201 | none |
| 11.13 | Building a Production LLM Application | PROD 302 | APP 202, APP 203 |
| 11.14 | Model Context Protocol (MCP) | APP 203 | none |
| 11.15 | Prompt Caching and Context Caching | PROD 302 | APP 201 |
| 11.16 | Agent State Machines: Graphs, Nodes, Checkpoints | APP 304 | none |
| 11.17 | Agent Framework Tradeoffs: Graph, Role, and Actor Orchestration | APP 304 | none |

## Phase 12, Multimodal AI (25 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 12.01 | Vision Transformers and the Patch Token Primitive | MEDIA 302 | MEDIA 203 |
| 12.02 | CLIP and Contrastive Vision Language Pretraining | MEDIA 302 | MEDIA 203 |
| 12.03 | From CLIP to BLIP 2: Q Former as Modality Bridge | MEDIA 302 | none |
| 12.04 | Flamingo and Gated Cross Attention for Few Shot VLMs | MEDIA 302 | none |
| 12.05 | LLaVA and Visual Instruction Tuning | MEDIA 302 | none |
| 12.06 | Any Resolution Vision: Patch n' Pack and NaFlex | MEDIA 302 | none |
| 12.07 | Open Weight VLM Recipes: What Actually Matters | MEDIA 302 | none |
| 12.08 | LLaVA OneVision: Single Image, Multi Image, Video in One Model | MEDIA 302 | none |
| 12.09 | Qwen VL Family and Dynamic FPS Video | MEDIA 302 | none |
| 12.10 | InternVL3: Native Multimodal Pretraining | MEDIA 302 | none |
| 12.11 | Chameleon and Early Fusion Token Only Multimodal Models | MEDIA 304 | none |
| 12.12 | Emu3: Next Token Prediction for Image and Video Generation | MEDIA 304 | none |
| 12.13 | Transfusion: Autoregressive Text + Diffusion Image in One Transformer | MEDIA 304 | none |
| 12.14 | Show o and Discrete Diffusion Unified Models | MEDIA 304 | none |
| 12.15 | Janus Pro: Decoupled Encoders for Unified Multimodal Models | MEDIA 304 | none |
| 12.16 | MIO and Any to Any Streaming Multimodal Models | MEDIA 304 | none |
| 12.17 | Video Language Models: Temporal Tokens and Grounding | MEDIA 304 | none |
| 12.18 | Long Video Understanding at Million Token Context | MEDIA 304 | none |
| 12.19 | Audio Language Models: the Whisper to Audio Flamingo 3 Arc | MEDIA 304 | MEDIA 302 |
| 12.20 | Omni Models: Qwen2.5 Omni and the Thinker Talker Split | MEDIA 304 | none |
| 12.21 | Embodied VLAs: RT 2, OpenVLA, pi0, GR00T | MEDIA 304 | none |
| 12.22 | Document and Diagram Understanding | MEDIA 305 | MEDIA 203 |
| 12.23 | ColPali and Vision Native Document RAG | MEDIA 305 | APP 202 |
| 12.24 | Multimodal RAG and Cross Modal Retrieval | MEDIA 305 | APP 202 |
| 12.25 | Multimodal Agents and Computer Use (Capstone) | MEDIA 305 | none |

## Phase 13, Tools and Protocols (31 lessons)

Lessons 13.32 to 13.45, on reverse engineering compiled programs, are
listed under "Excluded" for the founder to rule on.

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 13.01 | The Tool Interface: Why Agents Need Structured I/O | APP 203 | none |
| 13.02 | Function Calling Deep Dive: OpenAI, Anthropic, Gemini | APP 203 | none |
| 13.03 | Parallel Tool Calls and Streaming with Tools | APP 203 | none |
| 13.04 | Structured Output: JSON Schema, Pydantic, Zod, Constrained Decoding | APP 203 | APP 201 |
| 13.05 | Tool Schema Design: Naming, Descriptions, Parameter Constraints | APP 203 | none |
| 13.06 | MCP Fundamentals: Stateless Requests and JSON RPC | APP 203 | none |
| 13.07 | Building an MCP Server: Stateless Python and TypeScript | APP 203 | none |
| 13.08 | Building an MCP Client: Discovery, Routing, and Dual Era Fallback | APP 203 | none |
| 13.09 | MCP Transports: stdio and Stateless Streamable HTTP | APP 203 | none |
| 13.10 | MCP Resources and Prompts: Addressable Context for Stateless Servers | APP 204 | none |
| 13.11 | MCP Model Input: Sampling Migration and Stateless MRTR | APP 204 | none |
| 13.12 | Explicit Scope and Stateless Elicitation | APP 204 | none |
| 13.13 | MCP Tasks Extension: Durable Work on a Stateless Core | APP 204 | none |
| 13.14 | MCP Apps on the Stateless Protocol | APP 204 | none |
| 13.15 | MCP Security: Poisoned Metadata, Routing, and MRTR State | SAFE 204 | SAFE 201 |
| 13.16 | MCP Authorization: CIMD, Issuer Binding, PKCE, and Step Up | SAFE 204 | none |
| 13.17 | Stateless MCP Gateways and Registry Admission | SAFE 204 | none |
| 13.18 | MCP Auth in Production: Issuer Bound Enrollment and Tokens | SAFE 204 | none |
| 13.19 | A2A: Agent to Agent Protocol | APP 203 | none |
| 13.20 | OpenTelemetry GenAI: Tracing Tool Calls End to End | PROD 204 | none |
| 13.21 | LLM Routing Layer: LiteLLM, OpenRouter, Portkey | PROD 302 | none |
| 13.22 | Agent Skills: Portable Contract and Runtime Boundary | APP 204 | APP 203 |
| 13.23 | Capstone: Stateless Tool Ecosystem | APP 204 | SAFE 204, PROD 204 |
| 13.24 | Skill Discovery and Progressive Disclosure | APP 204 | none |
| 13.25 | Skill Invocation and Routing | APP 204 | none |
| 13.26 | Skill Permissions, Sandboxes, and Trust | SAFE 204 | APP 204 |
| 13.27 | Skill Evals, Packaging, and Portability | APP 204 | none |
| 13.28 | MCP Tool Contracts and Content | APP 204 | none |
| 13.29 | MCP Reliability, Cancellation, and Flow Control | APP 204 | none |
| 13.30 | MCP Registry Supply Chain: Admission, Drift, and Rollback | SAFE 204 | none |
| 13.31 | MCP Conformance Engineering: Versioning, Evidence, and Operations | SAFE 204 | none |
| 13.45 | AI Assisted Reverse Engineering: LLM Decompilers, Analysis Agents, and Ground Truth | SAFE 201 | APP 305 |

## Phase 14, Agent Engineering (54 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 14.01 | The Agent Loop: Observe, Think, Act | APP 301 | none |
| 14.02 | ReWOO and Plan and Execute: Decoupled Planning | APP 301 | none |
| 14.03 | Reflexion: Verbal Reinforcement Learning | APP 301 | none |
| 14.04 | Tree of Thoughts and LATS: Deliberate Search | APP 301 | none |
| 14.05 | Self Refine and CRITIC: Iterative Output Improvement | APP 301 | none |
| 14.06 | Tool Use and Function Calling | APP 301 | none |
| 14.07 | Agent Memory: Virtual Context and Memory Paging | APP 301 | none |
| 14.08 | Memory Blocks and Sleep Time Compute | APP 301 | none |
| 14.09 | Hybrid Memory: Vector + Graph + KV | APP 301 | none |
| 14.10 | Skill Libraries and Lifelong Learning (Voyager) | APP 301 | none |
| 14.11 | Planning with HTN and Evolutionary Search | APP 301 | none |
| 14.12 | Anthropic's Workflow Patterns: Simple Over Complex | APP 301 | none |
| 14.13 | Stateful Graph Orchestration: Durable Execution and Checkpoints | APP 304 | none |
| 14.14 | The Actor Model for Agents: Async Messages and Typed Runtimes | APP 304 | none |
| 14.15 | Role Based Agent Teams: Roles, Tasks, Processes | APP 304 | none |
| 14.16 | OpenAI Agents SDK: Handoffs, Guardrails, Tracing | APP 304 | none |
| 14.17 | The Harness as a Library: Subagents and Session Store | APP 304 | none |
| 14.18 | Production Agent Runtimes: Fast Instantiation and Typed Workflows | APP 304 | none |
| 14.19 | Benchmarks: SWE bench, GAIA, AgentBench | PROD 204 | none |
| 14.20 | Benchmarks: WebArena and OSWorld | PROD 204 | none |
| 14.21 | Computer Use: Claude, OpenAI CUA, Gemini | APP 307 | MEDIA 305 |
| 14.22 | Voice Agents: Pipecat and LiveKit | APP 303 | none |
| 14.23 | OpenTelemetry GenAI Semantic Conventions | PROD 204 | none |
| 14.24 | Agent Observability: Langfuse, Phoenix, Opik | PROD 204 | PROD 201 |
| 14.25 | Multi Agent Debate and Collaboration | APP 302 | APP 304 |
| 14.26 | Failure Modes: Why Agents Break | PROD 204 | none |
| 14.27 | Prompt Injection and the PVE Defense | SAFE 201 | APP 307 |
| 14.28 | Orchestration Patterns: Supervisor, Swarm, Hierarchical | APP 302 | APP 304 |
| 14.29 | Production Runtimes: Queue, Event, Cron | APP 304 | none |
| 14.30 | Eval Driven Agent Development | PROD 204 | none |
| 14.31 | Agent Workbench Engineering: Why Capable Models Still Fail | APP 305 | none |
| 14.32 | The Minimal Agent Workbench | APP 305 | none |
| 14.33 | Agent Instructions as Executable Constraints | APP 305 | none |
| 14.34 | Repo Memory and Durable State | APP 305 | none |
| 14.35 | Initialization Scripts for Agents | APP 305 | none |
| 14.36 | Scope Contracts and Task Boundaries | APP 305 | none |
| 14.37 | Runtime Feedback Loops | APP 305 | none |
| 14.38 | Verification Gates | APP 305 | none |
| 14.39 | Reviewer Agent: Separate Builder from Marker | APP 305 | none |
| 14.40 | Multi Session Handoff | APP 305 | none |
| 14.41 | The Workbench on a Real Repo | APP 305 | none |
| 14.42 | Capstone: Ship a Reusable Agent Workbench Pack | APP 305 | none |
| 14.43 | Frame the Task Before the Agent Writes Code | APP 306 | none |
| 14.44 | Build an Evidence Backed Execution Plan | APP 306 | none |
| 14.45 | Delegate Agent Work with Isolation and Merge Contracts | APP 306 | none |
| 14.46 | Turn Every Agent Correction into a System Improvement | APP 306 | none |
| 14.47 | Define the Outcome Before You Choose the Output | APP 102 | none |
| 14.48 | Discover the Workflow People Actually Perform | APP 102 | none |
| 14.49 | Map Assumptions and Resolve the Riskiest One First | APP 102 | none |
| 14.50 | Choose the Smallest Slice That Can Change the Decision | APP 102 | none |
| 14.51 | Write Specifications That Preserve Judgment | APP 102 | none |
| 14.52 | Design Success Metrics Before the Result Exists | APP 102 | none |
| 14.53 | Choose Prototype, Pilot, or Production Deliberately | APP 102 | none |
| 14.54 | Build a Feedback Ratchet with Ownership and Retirement | APP 306 | APP 102 |

## Phase 15, Autonomous Systems (22 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 15.01 | The Shift from Chatbots to Long Horizon Agents | APP 307 | none |
| 15.02 | STaR, V STaR, Quiet STaR: Self Taught Reasoning | APP 308 | none |
| 15.03 | AlphaEvolve: Evolutionary Coding Agents | APP 308 | none |
| 15.04 | Darwin Godel Machine: Open Ended Self Modifying Agents | APP 308 | none |
| 15.05 | AI Scientist v2: Workshop Level Autonomous Research | APP 308 | none |
| 15.06 | Automated Alignment Research (Anthropic AAR) | APP 308 | SAFE 202 |
| 15.07 | Recursive Self Improvement: Capability vs Alignment | APP 308 | none |
| 15.08 | Bounded Self Improvement Designs | APP 308 | none |
| 15.09 | The Autonomous Coding Agent Landscape (2026) | APP 307 | none |
| 15.10 | Permission Modes for Autonomous Agents | APP 307 | none |
| 15.11 | Browser Agents and Long Horizon Web Tasks | APP 307 | none |
| 15.12 | Long Running Background Agents: Durable Execution | APP 307 | PROD 301 |
| 15.13 | Action Budgets, Iteration Caps, and Cost Governors | APP 307 | none |
| 15.14 | Kill Switches, Circuit Breakers, and Canary Tokens | APP 307 | SAFE 202 |
| 15.15 | Human in the Loop: Propose Then Commit | APP 307 | SAFE 202 |
| 15.16 | Checkpoints and Rollback | APP 307 | PROD 301 |
| 15.17 | Constitutional AI and Rule Overrides | SAFE 202 | none |
| 15.18 | Llama Guard and Input/Output Classification | SAFE 201 | none |
| 15.19 | Anthropic Responsible Scaling Policy v3.0 | SAFE 301 | none |
| 15.20 | OpenAI Preparedness Framework and DeepMind Frontier Safety Framework | SAFE 301 | none |
| 15.21 | METR Time Horizons and External Capability Evaluation | SAFE 301 | none |
| 15.22 | CAIS, CAISI, and Societal Scale Risk | SAFE 301 | none |

## Phase 16, Multi Agent and Swarms (25 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 16.01 | Why Multi Agent? | APP 302 | none |
| 16.02 | Heritage of FIPA ACL and Speech Acts | APP 302 | none |
| 16.03 | Communication Protocols | APP 302 | none |
| 16.04 | The Multi Agent Primitive Model | APP 302 | none |
| 16.05 | Supervisor / Orchestrator Worker Pattern | APP 302 | none |
| 16.06 | Hierarchical Architecture and Its Failure Mode | APP 302 | none |
| 16.07 | Society of Mind and Multi Agent Debate | APP 302 | none |
| 16.08 | Role Specialization: Planner, Critic, Executor, Verifier | APP 302 | none |
| 16.09 | Parallel / Swarm / Networked Architectures | APP 302 | none |
| 16.10 | Group Chat and Speaker Selection | APP 304 | APP 302 |
| 16.11 | Handoffs and Routines: Stateless Orchestration | APP 304 | APP 302 |
| 16.12 | A2A: The Agent to Agent Protocol | APP 302 | APP 203 |
| 16.13 | Shared Memory and Blackboard Patterns | APP 309 | none |
| 16.14 | Consensus and Byzantine Fault Tolerance for Agents | APP 309 | none |
| 16.15 | Voting, Self Consistency, and Debate Topology | APP 309 | none |
| 16.16 | Negotiation and Bargaining | APP 309 | none |
| 16.17 | Generative Agents and Emergent Simulation | APP 309 | none |
| 16.18 | Theory of Mind and Emergent Coordination | APP 309 | none |
| 16.19 | Swarm Optimization for LLMs (PSO, ACO) | APP 309 | none |
| 16.20 | MARL: MADDPG, QMIX, MAPPO | ML 301 | APP 309 |
| 16.21 | Agent Economies, Token Incentives, Reputation | APP 309 | none |
| 16.22 | Production Scaling: Queues, Checkpoints, Durability | APP 309 | APP 304 |
| 16.23 | Failure Modes: MAST, Groupthink, Monoculture, Cascading Errors | APP 309 | none |
| 16.24 | Evaluation and Coordination Benchmarks | APP 309 | PROD 204 |
| 16.25 | Case Studies and the 2026 State of the Art | APP 309 | none |

## Phase 17, Infrastructure and Production (29 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 17.01 | Managed LLM Platforms: Bedrock, Vertex AI, Azure OpenAI | PROD 302 | none |
| 17.02 | Inference Platform Economics: Fireworks, Together, Baseten, Modal, Replicate, Anyscale | PROD 302 | none |
| 17.03 | GPU Autoscaling on Kubernetes: Karpenter, KAI Scheduler, Gang Scheduling | PROD 301 | none |
| 17.04 | Serving Engine Internals: PagedAttention, Continuous Batching, Chunked Prefill | PROD 202 | none |
| 17.05 | EAGLE 3 Speculative Decoding in Production | PROD 202 | none |
| 17.06 | Prefix Cache Serving: RadixAttention and KV Reuse | PROD 202 | none |
| 17.07 | Hardware Specialized Inference Compilation: FP8 and NVFP4 on Blackwell | PROD 301 | none |
| 17.08 | Inference Metrics: TTFT, TPOT, ITL, Goodput, P99 | PROD 202 | none |
| 17.09 | Production Quantization: AWQ, GPTQ, GGUF K quants, FP8, MXFP4/NVFP4 | PROD 202 | MATH 205 |
| 17.10 | Cold Start Mitigation for Serverless LLMs | PROD 301 | none |
| 17.11 | Multi Region LLM Serving and KV Cache Locality | PROD 301 | none |
| 17.12 | Edge Inference: Apple Neural Engine, Qualcomm Hexagon, WebGPU/WebLLM, Jetson | PROD 301 | none |
| 17.13 | LLM Observability Stack Selection | PROD 204 | PROD 201, PROD 303 |
| 17.14 | Prompt Caching and Semantic Caching Economics | PROD 302 | none |
| 17.15 | Batch APIs: the 50% Discount as Industry Standard | PROD 302 | none |
| 17.16 | Model Routing as a Cost Reduction Primitive | PROD 302 | none |
| 17.17 | Disaggregated Prefill/Decode: NVIDIA Dynamo and llm d | PROD 301 | PROD 202 |
| 17.18 | Production Serving Stack: KV Offloading and Cache Aware Routing | PROD 301 | none |
| 17.19 | AI Gateways: LiteLLM, Portkey, Kong AI Gateway, Bifrost | PROD 302 | none |
| 17.20 | Shadow Traffic, Canary Rollout, and Progressive Deployment for LLMs | PROD 303 | none |
| 17.21 | A/B Testing LLM Features: GrowthBook, Statsig, and the Vibes Problem | PROD 303 | MATH 301 |
| 17.22 | Load Testing LLM APIs: Why k6 and Locust Lie | PROD 301 | none |
| 17.23 | SRE for AI: Multi Agent Incident Response, Runbooks, Predictive Detection | PROD 303 | none |
| 17.24 | Chaos Engineering for LLM Production | PROD 303 | none |
| 17.25 | Security: Secrets, API Key Rotation, Audit Logs, Guardrails | PROD 303 | SAFE 201 |
| 17.26 | Compliance: SOC 2, HIPAA, GDPR, PCI DSS, EU AI Act, ISO 42001 | PROD 303 | SAFE 203 |
| 17.27 | FinOps for LLMs: Unit Economics and Multi Tenant Attribution | PROD 303 | PROD 302 |
| 17.28 | Self Hosted Serving Selection: Matching Engine to Hardware and Scale | PROD 301 | none |
| 17.29 | Model Demo Interfaces: From a Function to a Shareable App | PROD 302 | none |

## Phase 18, Ethics, Safety and Alignment (30 lessons)

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 18.01 | Instruction Following as Alignment Signal | SAFE 202 | none |
| 18.02 | Reward Hacking and Goodhart's Law | SAFE 202 | none |
| 18.03 | The Direct Preference Optimization Family | LANG 301 | SAFE 202 |
| 18.04 | Sycophancy as RLHF Amplification | SAFE 202 | none |
| 18.05 | Constitutional AI and RLAIF | SAFE 202 | LANG 301 |
| 18.06 | Mesa Optimization and Deceptive Alignment | SAFE 202 | none |
| 18.07 | Sleeper Agents: Persistent Deception | SAFE 202 | none |
| 18.08 | In Context Scheming in Frontier Models | SAFE 202 | none |
| 18.09 | Alignment Faking | SAFE 202 | none |
| 18.10 | AI Control: Safety Despite Subversion | SAFE 202 | none |
| 18.11 | Scalable Oversight and Weak to Strong Generalization | SAFE 202 | none |
| 18.12 | Red Teaming: PAIR and Automated Attacks | SAFE 201 | none |
| 18.13 | Many Shot Jailbreaking | SAFE 201 | none |
| 18.14 | ASCII Art and Visual Jailbreaks | SAFE 201 | none |
| 18.15 | Indirect Prompt Injection: Production Attack Surface | SAFE 201 | none |
| 18.16 | Red Team Tooling: Garak, Llama Guard, PyRIT | SAFE 201 | none |
| 18.17 | WMDP and Dual Use Capability Evaluation | SAFE 301 | none |
| 18.18 | Frontier Safety Frameworks: RSP, PF, FSF | SAFE 301 | none |
| 18.19 | Anthropic's Model Welfare Program | SAFE 301 | none |
| 18.20 | Bias and Representational Harm in LLMs | SAFE 203 | none |
| 18.21 | Fairness Criteria: Group, Individual, Counterfactual | SAFE 203 | none |
| 18.22 | Differential Privacy for LLMs | SAFE 203 | none |
| 18.23 | Watermarking: SynthID, Stable Signature, C2PA | SAFE 203 | none |
| 18.24 | Regulatory Frameworks: EU, US, UK, Korea | SAFE 203 | none |
| 18.25 | EchoLeak and the Emergence of CVEs for AI | SAFE 201 | none |
| 18.26 | Model, System, and Dataset Cards | SAFE 203 | none |
| 18.27 | Data Provenance and Training Data Governance | SAFE 203 | none |
| 18.28 | Alignment Research Ecosystem: MATS, Redwood, Apollo, METR | SAFE 301 | none |
| 18.29 | Moderation Systems: OpenAI, Perspective, Llama Guard | SAFE 201 | none |
| 18.30 | Dual Use Risk: Cyber, Bio, Chem, Nuclear Uplift | SAFE 301 | none |

## Phase 19, Capstone Projects (85 lessons)

Their numbering skips from 19.17 to 19.20. Lessons 19.01 to 19.17 are open
project briefs; 19.20 to 19.87 are guided builds in steps.

| Lesson | Their title | Course | Also in |
| --- | --- | --- | --- |
| 19.01 | Capstone 01: Terminal Native Coding Agent | CAP 401 | none |
| 19.02 | Capstone 02: RAG over Codebase (Cross Repo Semantic Search) | CAP 403 | none |
| 19.03 | Capstone 03: Real Time Voice Assistant (ASR to LLM to TTS) | CAP 401 | none |
| 19.04 | Capstone 04: Multimodal Document QA (Vision First PDF, Tables, Charts) | CAP 409 | none |
| 19.05 | Capstone 05: Autonomous Research Agent (AI Scientist Class) | CAP 408 | none |
| 19.06 | Capstone 06: DevOps Troubleshooting Agent for Kubernetes | CAP 401 | none |
| 19.07 | Capstone 07: End to End Fine Tuning Pipeline (Data to SFT to DPO to Serve) | CAP 404 | none |
| 19.08 | Capstone 08: Production RAG Chatbot for a Regulated Vertical | CAP 403 | none |
| 19.09 | Capstone 09: Code Migration Agent (Repo Level Language / Runtime Upgrade) | CAP 401 | none |
| 19.10 | Capstone 10: Multi Agent Software Engineering Team | CAP 401 | none |
| 19.11 | Capstone 11: LLM Observability and Eval Dashboard | CAP 402 | none |
| 19.12 | Capstone 12: Video Understanding Pipeline (Scene, QA, Search) | CAP 409 | none |
| 19.13 | Capstone 13: Stateless MCP Server with Registry and Governance | CAP 401 | none |
| 19.14 | Capstone 14: Speculative Decoding Inference Server | CAP 404 | none |
| 19.15 | Capstone 15: Constitutional Safety Harness + Red Team Range | CAP 410 | none |
| 19.16 | Capstone 16: GitHub Issue to PR Autonomous Agent | CAP 401 | none |
| 19.17 | Capstone 17: Personal AI Tutor (Adaptive, Multimodal, with Memory) | CAP 401 | none |
| 19.20 | Agent Harness Loop Contract | CAP 402 | none |
| 19.21 | Tool Registry with Schema Validation | CAP 402 | none |
| 19.22 | JSON RPC 2.0 Over Newline Delimited Stdio | CAP 402 | none |
| 19.23 | Function Call Dispatcher | CAP 402 | none |
| 19.24 | Plan Execute Control Flow | CAP 402 | none |
| 19.25 | Capstone Lesson 25: Verification Gates and the Observation Budget | CAP 402 | none |
| 19.26 | Capstone Lesson 26: Sandbox Runner with Denylist and Path Jail | CAP 402 | none |
| 19.27 | Capstone Lesson 27: Eval Harness with Fixture Tasks | CAP 402 | none |
| 19.28 | Capstone Lesson 28: Observability with OTel GenAI Spans and Prometheus Metrics | CAP 402 | none |
| 19.29 | Capstone Lesson 29: End to End Coding Agent on the Harness | CAP 402 | none |
| 19.30 | BPE Tokenizer From Scratch | CAP 405 | none |
| 19.31 | Tokenized Dataset with Sliding Window | CAP 405 | none |
| 19.32 | Token and Positional Embeddings | CAP 405 | none |
| 19.33 | Multi Head Self Attention | CAP 405 | none |
| 19.34 | Transformer Block from Scratch | CAP 405 | none |
| 19.35 | GPT Model Assembly | CAP 405 | none |
| 19.36 | Training Loop and Evaluation | CAP 405 | none |
| 19.37 | Loading Pretrained Weights | CAP 405 | none |
| 19.38 | Capstone Lesson 38: Classifier Fine Tuning by Head Swap | CAP 405 | none |
| 19.39 | Capstone Lesson 39: Instruction Tuning by Supervised Fine Tuning | CAP 405 | none |
| 19.40 | Capstone Lesson 40: Direct Preference Optimization from Scratch | CAP 405 | none |
| 19.41 | Capstone Lesson 41: Full Evaluation Pipeline | CAP 405 | none |
| 19.42 | Large Corpus Downloader | CAP 406 | none |
| 19.43 | HDF5 Tokenized Corpus | CAP 406 | none |
| 19.44 | Cosine LR with Linear Warmup | CAP 406 | none |
| 19.45 | Gradient Clipping and Mixed Precision | CAP 406 | none |
| 19.46 | Gradient Accumulation | CAP 406 | none |
| 19.47 | Checkpoint Save and Resume | CAP 406 | none |
| 19.48 | Distributed Data Parallel and FSDP from Scratch | CAP 406 | none |
| 19.49 | Language Model Evaluation Harness | CAP 406 | none |
| 19.50 | Hypothesis Generator | CAP 408 | none |
| 19.51 | Literature Retrieval | CAP 408 | none |
| 19.52 | Experiment Runner | CAP 408 | none |
| 19.53 | Result Evaluator | CAP 408 | none |
| 19.54 | Paper Writer | CAP 408 | none |
| 19.55 | Critic Loop | CAP 408 | none |
| 19.56 | Iteration Scheduler | CAP 408 | none |
| 19.57 | End to End Research Demo | CAP 408 | none |
| 19.58 | Vision Encoder Patches | CAP 409 | none |
| 19.59 | Vision Transformer Encoder | CAP 409 | none |
| 19.60 | Projection Layer for Modality Alignment | CAP 409 | none |
| 19.61 | Cross Attention Fusion | CAP 409 | none |
| 19.62 | Vision Language Pretraining | CAP 409 | none |
| 19.63 | Multimodal Evaluation | CAP 409 | none |
| 19.64 | Chunking Strategies, Compared | CAP 403 | none |
| 19.65 | Hybrid Retrieval with BM25 and Dense Embeddings | CAP 403 | none |
| 19.66 | Cross Encoder Reranker | CAP 403 | none |
| 19.67 | Query Rewriting: HyDE, Multi Query, and Decomposition | CAP 403 | none |
| 19.68 | RAG Evaluation: Precision, Recall, MRR, nDCG, Faithfulness, Answer Relevance | CAP 403 | none |
| 19.69 | End to End RAG System | CAP 403 | none |
| 19.70 | Task Spec Format | CAP 404 | none |
| 19.71 | Classical Metrics | CAP 404 | none |
| 19.72 | Code Exec Metric | CAP 404 | none |
| 19.73 | Perplexity and Calibration | CAP 404 | none |
| 19.74 | Leaderboard Aggregation | CAP 404 | none |
| 19.75 | End to End Eval Runner | CAP 404 | none |
| 19.76 | Collective Ops From Scratch | CAP 407 | none |
| 19.77 | Data Parallel DDP From Scratch | CAP 407 | none |
| 19.78 | ZeRO Optimizer State Sharding | CAP 407 | none |
| 19.79 | Pipeline Parallel and Bubble Analysis | CAP 407 | none |
| 19.80 | Sharded Checkpoint and Atomic Resume | CAP 407 | none |
| 19.81 | End to End Distributed Training | CAP 407 | none |
| 19.82 | Capstone 82: Jailbreak Taxonomy | CAP 410 | none |
| 19.83 | Capstone 83: Prompt Injection Detector | CAP 410 | none |
| 19.84 | Capstone 84: Refusal Evaluation | CAP 410 | none |
| 19.85 | Capstone 85: Content Classifier Integration | CAP 410 | none |
| 19.86 | Capstone 86: Constitutional Rules Engine | CAP 410 | none |
| 19.87 | Capstone 87: End to End Safety Gate | CAP 410 | none |

## Our earlier course: Essential Maths and Stats (32 episodes)

From [the Essential Maths outline](../../essential-maths/docs/outline.md).

| Episode | Our title | Course | Also in |
| --- | --- | --- | --- |
| EM 1.1 | The Order Book That Ran Out of Zeros | MATH 101 | MATH 205 |
| EM 1.2 | The Scale That Rounded the Salt to Nothing | MATH 205 | MATH 101 |
| EM 2.1 | Two Pizzas, One Flavour | MATH 201 | MATH 101 |
| EM 2.2 | The Recipe Converter | MATH 201 | MATH 101 |
| EM 2.3 | The Turntable That Knew Every Seat | MATH 201 | LANG 201 |
| EM 2.4 | The Sticky Notes on the Master Cookbook | MATH 201 | LANG 301 |
| EM 2.5 | The Three Strongest Flavours | MATH 201 | none |
| EM 3.1 | One Pinch Too Many | MATH 202 | MATH 101 |
| EM 3.2 | The Sauce With Forty Knobs | MATH 202 | MATH 101 |
| EM 3.3 | Blaming the Right Cook | MATH 202 | MATH 101, ML 202 |
| EM 4.1 | Ten Steps at Ninety Five Percent | MATH 203 | none |
| EM 4.2 | The Guard Who Cried Injection | MATH 203 | none |
| EM 4.3 | The Topping Wheel and the Dough Scale | MATH 203 | none |
| EM 4.4 | Why the Light Rig Was Too Bright | MATH 203 | MATH 101, LANG 201 |
| EM 4.5 | The Chef Who Guesses One Topping at a Time | MATH 203 | MATH 101 |
| EM 4.6 | The Dial Labelled Temperature | MATH 203 | MATH 101, LANG 203 |
| EM 5.1 | The Pizzeria Where Nothing Surprised Anyone | MATH 204 | MATH 101 |
| EM 5.2 | The Critic Who Expected Margherita | MATH 204 | MATH 101 |
| EM 5.3 | The Leash on the Sous Chef | MATH 204 | LANG 301 |
| EM 6.1 | How Long Until the Pizza Arrives | ML 101 | none |
| EM 6.2 | Will This Table Tip? | ML 101 | none |
| EM 6.3 | The Salt Shaker Crisis, Solved Slowly | MATH 202 | ML 202 |
| EM 6.4 | Tasting One Spoonful at a Time | MATH 202 | ML 202 |
| EM 6.5 | The Sous Chef Who Remembered Every Correction | MATH 202 | ML 202 |
| EM 6.6 | The Cook Who Memorised Last Night | ML 101 | none |
| EM 7.1 | The Slow Ten Percent | MATH 301 | none |
| EM 7.2 | Why Many Tastings Make a Bell | MATH 301 | none |
| EM 7.3 | Eighty Two Percent, Give or Take | MATH 301 | MATH 101 |
| EM 7.4 | Tasting the Same Plates Again | MATH 301 | none |
| EM 7.5 | Is the New Dough Really Better? | MATH 301 | none |
| EM 7.6 | Half the Tables Get the New Menu | MATH 301 | none |
| EM 7.7 | The Guard Who Blocked the Regulars | MATH 301 | PROD 201 |

## Waived prerequisites

| Lesson | Needs | Reason |
| --- | --- | --- |
| 1.06 | 1.03 | Their line lists lessons 01 to 04 as a range; probability uses the vectors and matrices of MATH 101, not the eigenvalues of 1.03. |
| 2.09 | 2.04 to 2.08 | By design: ML 101 teaches evaluation on linear and logistic regression, before the classic algorithms of ML 201, which reuse it. |
| 2.10 | 2.04 to 2.08 | By design: bias and variance are taught on the models of ML 101; ML 201 revisits them for trees and ensembles. |
| 3.13 | 3.10 | ML 202 teaches debugging from loss curves and gradients without code; the code half, which needs the hand built framework, sits in ML 203. |
| 4.16 | 4.09 to 4.15 | Their vision capstone lists every lesson before it. In MEDIA 201 the pipeline project uses only the CNN era lessons; MEDIA 203 (Also in) extends it with the transformer era ones, and generative models are not part of a vision pipeline. |
| 4.22 | 4.10 | Their own line marks diffusion basics as optional for Gaussian splatting. |
| 5.01 | 2.14 | Naive Bayes appears only in their prerequisites line; their lesson text never mentions it (searched 2026-11-26). |
| 5.16 | 2.14 | As for 5.01: Naive Bayes appears only in the prerequisites line of their n gram lesson. |
| 5.08 | 4.02 | Their lesson uses convolution 6 times and images 0 times; LANG 101 teaches the one dimensional convolution over words itself. |
| 5.20 | 5.17 | Their constrained decoding lesson mentions chatbots once, as an example; constrained decoding works on any text generator. |
| 6.06 | 5.22 | Their speaker lesson uses embeddings 16 times, meaning speaker embeddings; the idea of an embedding comes from LANG 101 (5.03). Their 5.22 covers text embedding models, which speaker recognition does not use. |
| 6.17 | 6.09 to 6.10 | Split on purpose: MEDIA 202 teaches the speech metrics; music metrics (15 mentions in their lesson) are taught in MEDIA 301 and audio language model benchmarks (13 mentions) in MEDIA 302, where those models are (Also in). |
| 7.14 | 7.10 to 7.13 | Their transformer capstone lists every lesson before it. LANG 201 builds the core block; mixture of experts and scaling laws are added in LANG 202, the KV cache in LANG 203, audio transformers in MEDIA 202. |
| 9.09 | 5.05 | Their reward modelling lesson mentions sentiment once, as an example task; reward models do not depend on sentiment analysis. |
| 6.13 | 10.11 | Their codec lesson means vector quantization (codebooks, 28 mentions), not shrinking model weights, which is what 10.11 teaches; MEDIA 202 teaches codebooks itself. |
| 10.11 | 10.06 to 10.10 | Their line lists all of Phase 10 before it; quantizing a model needs neither preference tuning nor benchmarks. |
| 10.12 | 10.06 to 10.08 | As for 10.11: inference optimization does not depend on preference tuning. |
| 10.13 | 10.06 to 10.12 | Their pipeline capstone lists every lesson before it. LANG 202 builds the training half; tuning (LANG 301), evaluation (PROD 201) and serving (PROD 202) each add their stage. |
| 11.01 | 10.03 to 10.05 | Their line lists lessons 01 to 05 of Phase 10 as a range. Prompting needs a tokenizer and a pretrained model, which APP 201 reaches; their lesson names data pipelines or distributed training on 1 line. |
| 11.03 | 10.03 to 10.05 | As for 11.01: the same range; their structured output lesson names data pipelines or distributed training on 0 lines. |
| 11.10 | 11.09 | Their evaluation lesson names function calling or tool calls on 1 line; evaluating an application does not depend on tools. Evaluating agents and their tool calls comes with Phase 14. |
| 11.13 | 11.08 | Their production application lists every lesson of the phase, but its text names LoRA or fine tuning on 0 lines; the application calls a hosted model. |
| 13.21 | 13.17 | Their routing lesson names gateways on 18 lines and MCP on 2: it means the gateway in front of model providers, which PROD 302 teaches itself, not the MCP gateway of 13.17. |
| 13.23 | 13.15 to 13.18 | Their tool ecosystem capstone lists every lesson before it. APP 204 builds the servers, clients, tasks and skills; the authorization layer (15 lines of their text) is added in SAFE 204 (Also in). |
| 13.23 | 13.20 to 13.21 | As above: tracing (13 lines) is added in PROD 204 (Also in); routing across model providers is named on 1 line, in a table that lists the lessons. |
| 14.23 | 14.13 | Their conventions lesson names graphs or checkpoints on 1 line; spans and attributes apply to any agent, with or without a graph runtime. |
| 14.27 | 14.21 | Their two lessons cite each other. The injection lesson names computer use or browsers on 4 lines, as one attack surface among several; SAFE 201 teaches the defence on tool results, and APP 307 (Also in) applies it to computer use. |
| 14.29 | 14.22 | Their runtimes lesson names voice on 4 lines, as one kind of long lived session; queues, events and schedules do not depend on speech. |
| 12.21 | Phase 15 | Their own line marks Phase 15 as "referenced"; their robot lesson names it or autonomous systems on 2 lines. |
| 15.18 | 15.10 | Their classifier lesson names permissions on 2 lines; an input and output classifier guards any model call, with or without permission modes. |
| 15.18 | 15.17 | Their classifier lesson names constitutions on 3 lines, as the other layer of defence; SAFE 201 teaches the classifier on its own and SAFE 202 teaches the constitution. |
| 15.19 | 15.07 | Their responsible scaling lesson names recursive self improvement on 1 line; SAFE 301 states the threshold idea itself, and APP 308 teaches the mechanics. |
| 16.20 | 16.09 | Their multi agent RL lesson names swarms or parallel networks on 1 line and rewards, policies or critics on 26: it is a reinforcement learning lesson, so it sits in ML 301 beside 9.10, with APP 309 as Also in. |
| 17.04 | 17.01 | Their line labels 17.01 "Model Serving", but 17.01 is managed platforms; the serving engine lesson names managed platforms or their vendors on 0 lines. No lesson of theirs is titled model serving, so this is waived, not corrected. |
| 17.05 | 10.18 | Their production EAGLE lesson names multi token prediction on 1 line; it builds on speculative decoding (10.15, 10.25), which PROD 202 holds. |
| 17.06 | Phase 14 | Their line reads "Phase 14 (Agentic RAG)"; the prefix cache lesson names agents on 3 lines, as one workload with a shared prefix. Cache reuse does not depend on agents. |
| 18.12 | 18.01 | Their red teaming lesson names instruction following on 1 line; attacking a model does not depend on how it was aligned. SAFE 202 teaches 18.01. |
| 18.20 | 18.01 | Their bias lesson names instruction following on 1 line; bias is measured on any trained model. |
| 18.22 | 10.05 | After the correction below: their privacy lesson names distributed training on 0 lines and gradients or clipping on 8; private training changes the gradient step, which ML 202 teaches. |
| 18.24 | 18.18 | Their regulation lesson names the labs' frameworks on 3 lines; law and voluntary frameworks are taught apart, in SAFE 203 and SAFE 301. |
| 18.26 | 18.18 | Their cards lesson names the frameworks on 1 line. |
| 18.28 | 18.20 to 18.27 | Their ecosystem survey lists every lesson before it; its text names fairness, bias, privacy, watermarking, regulation, provenance or model cards on 1 line. SAFE 301 reaches the alignment and security lessons it does use. |
| 19.30 | Phase 4 | Their line reads "Phase 04 lessons", and Phase 4 is computer vision; their tokenizer lesson names images, convolutions, vision or CNNs on 0 lines. A language model build needs no vision. |
| 19.31 | Phase 4 | As for 19.30: 0 lines. |
| 19.32 | Phase 4 | As for 19.30: 0 lines. |
| 19.33 | Phase 4 | As for 19.30: 0 lines. |
| 19.64 | 19.20 to 19.29 | Their line reads "Track B foundations (lessons 20-29)", but 20 to 29 is the agent harness. Their chunking lesson names the harness, its parts or those lessons on 3 lines; a RAG system does not need an agent harness. |
| 19.65 | 19.20 to 19.29 | As for 19.64: 2 lines. |
| 19.66 | 19.20 to 19.29 | As for 19.64: 1 line, the prerequisites line itself. |
| 19.67 | 19.20 to 19.29 | As for 19.64: 1 line, the prerequisites line itself. |
| 19.68 | 19.20 to 19.29 | As for 19.64: 1 line, the prerequisites line itself. |
| 19.69 | 19.20 to 19.29 | As for 19.64: 1 line, the prerequisites line itself. |
| 13.45 | 13.35 to 13.36 | Founder ruling 2026-11-26: the reverse engineering lessons are excluded and this one is kept for its idea. Our episode teaches using AI to read code it did not write, and checking what it claims against ground truth, without the binary analysis of 13.35 and 13.36. |
| 18.03 | 18.01 to 18.02 | Their preference optimisation lesson names reward hacking, sycophancy or InstructGPT on 1 line; it is a lesson on training methods, so it sits in LANG 301 beside DPO (10.08), with SAFE 202 as Also in. |
| 19.11 | Phase 18 | Their dashboard brief names safety, guardrails or jailbreaks on 2 lines and traces or spans on 34; it is an observability project, which CAP 402 reaches through PROD 204. |
| 19.58 | 19.30 to 19.37 | Their vision language build reuses the small GPT of their language model track (2 lines here). The need is a pretrained decoder: CAP 409 recommends LANG 202, which pretrains one (10.04). CAP 405 builds the same by hand, but its program is not the Media program. |
| 19.59 | 19.30 to 19.37 | As for 19.58: 6 lines. |
| 19.60 | 19.30 to 19.37 | As for 19.58: 5 lines. |
| 19.61 | 19.30 to 19.37 | As for 19.58: 15 lines. |
| 19.62 | 19.30 to 19.37 | As for 19.58: 12 lines. |

## Corrected citations

Some of their prerequisite lines give a lesson number whose label names a
different lesson. Where the label is clearly what is meant, the checker uses
the corrected lesson.

| Their lesson | Cites | Their label | Means |
| --- | --- | --- | --- |
| 6.01 | 1.06 | Vectors and Matrices | 1.02 |
| 6.01 | 1.14 | Probability Distributions | 1.06 |
| 6.03 | 3.06 | CNNs | 4.03 |
| 8.02 | 3.02 | Backprop | 3.03 |
| 8.02 | 3.07 | CNNs | 4.03 |
| 8.03 | 3.02 | Backprop | 3.03 |
| 8.03 | 3.08 | Optimizers | 3.06 |
| 8.04 | 4.06 | U Net | 4.07 |
| 8.04 | 3.07 | CNNs | 4.03 |
| 8.05 | 4.08 | Normalization | 3.08 |
| 8.05 | 3.07 | CNNs | 4.03 |
| 8.06 | 3.02 | Backprop | 3.03 |
| 8.14 | 2.04 | Evaluation Metrics | 2.09 |
| 14.06 | 13.01 | Function Calling Deep Dive | 13.02 |
| 15.02 | 13.01 | Reasoning and CoT | 11.02 |
| 15.02 | 13.02 | Reasoning and CoT | 11.02 |
| 15.02 | 13.03 | Reasoning and CoT | 11.02 |
| 15.09 | 14.07 | Tool use | 14.06 |
| 17.07 | 10.13 | Quantization | 10.11 |
| 17.09 | 10.13 | Quantization foundations | 10.11 |
| 18.13 | 10.04 | in context learning | 11.02 |
| 18.22 | 10.01 | large model training | 10.05 |

## Excluded

| Lesson | Their title | Reason |
| --- | --- | --- |
| 13.32 | Program Anatomy: An ELF Reader From Scratch | Reverse engineering of compiled programs, with no place in an AI curriculum: 2 lines of their text name a model or an agent. |
| 13.33 | Disassembly and Control Flow: From Bytes to a Graph You Can Check | Reverse engineering of compiled programs, with no place in an AI curriculum: 1 line of their text name a model or an agent. |
| 13.34 | Lifting to Pseudocode: IR, SSA, and Structuring From Scratch | Reverse engineering of compiled programs, with no place in an AI curriculum: 7 lines of their text name a model or an agent. |
| 13.35 | Evidence, Confidence, and Unknowns in Binary Analysis | Reverse engineering of compiled programs, with no place in an AI curriculum: 12 lines of their text name a model or an agent. |
| 13.36 | Rebuild and Prove Equal: Differential Tests, Byte Comparison, and the Evidence Loop | Reverse engineering of compiled programs, with no place in an AI curriculum: 18 lines of their text name a model or an agent. |
| 13.37 | The Reverse Engineering Landscape: History, Tool Families, and How a Decompiler Is Built | Reverse engineering of compiled programs, with no place in an AI curriculum: 8 lines of their text name a model or an agent. |
| 13.38 | Calling Conventions and Stack Frames: System V, Windows x64, and AArch64 | Reverse engineering of compiled programs, with no place in an AI curriculum: 0 lines of their text name a model or an agent. |
| 13.39 | Compiler Idioms: What Optimization Does to Your Code and How to Read It Back | Reverse engineering of compiled programs, with no place in an AI curriculum: 2 lines of their text name a model or an agent. |
| 13.40 | Linking, Loading, and Stripped Binaries: PLT, GOT, Imports, Fixups, and Function Identification | Reverse engineering of compiled programs, with no place in an AI curriculum: 3 lines of their text name a model or an agent. |
| 13.41 | Recovering Data and Types: Structs, Arrays, C++ Objects, and DWARF | Reverse engineering of compiled programs, with no place in an AI curriculum: 2 lines of their text name a model or an agent. |
| 13.42 | Dynamic Analysis of Your Own Program: Debuggers, Traces, and Confirming Static Claims | Reverse engineering of compiled programs, with no place in an AI curriculum: 3 lines of their text name a model or an agent. |
| 13.43 | Beyond Native Code: Python, JVM, .NET, and WebAssembly Bytecode | Reverse engineering of compiled programs, with no place in an AI curriculum: 2 lines of their text name a model or an agent. |
| 13.44 | Binary Diffing and Symbolic Execution: Matching Functions and Solving for Inputs | Reverse engineering of compiled programs, with no place in an AI curriculum: 2 lines of their text name a model or an agent. |

## Findings for the founder

### After Phase 1 and Essential Maths

1. All 22 of their maths lessons and all 32 Essential Maths episodes have a
   home; nothing is excluded. The checker found three prerequisite gaps, all
   from their range "lessons 01 to 04", which takes in 1.03 (eigenvalues):
   MATH 202 and MATH 205 now recommend MATH 201 (calculus uses matrices of
   slopes; numerical stability uses condition numbers), and MATH 203's gap is
   waived above, for review.
2. Course sizes, counting their lessons and our episodes together (some
   overlap): MATH 201 holds 8 and 5, the fullest; MATH 202 4 and 6; MATH 203
   4 and 6; MATH 301 1 and 7; MATH 204 1 and 3; MATH 302 3 and 0; MATH 205 1
   and 1. MATH 204, MATH 205 and MATH 302 are short courses. The
   recommendation is to keep them short rather than merge them: each is a
   clear subject, and later phases add users (MEDIA 202 needs the Fourier
   transform from MATH 302; PROD 202 needs MATH 205).
3. Each side has ground the other lacks. Only theirs: tensors, norms, linear
   systems, convex optimisation, complex numbers, the Fourier transform,
   graph theory, random processes, sampling methods. Only ours: logarithms
   (EM 1.1), rotation for RoPE (EM 2.3), low rank updates for LoRA (EM 2.4),
   the chance of a sequence (EM 4.5), softmax and temperature (EM 4.6), and
   statistics in depth (EM 7.1 to 7.7). The catalog keeps both.
4. Carried to Phase 7: rotation for RoPE sits in MATH 201, which LANG 201
   (in the foundation year) does not reach. The check runs when Phase 7 is
   mapped.

### After Phases 2 and 3

1. All 21 lessons of Phase 2 and all 13 of Phase 3 have a home; nothing is
   excluded. Two new courses, so the catalog has 37:
   - **ML 203, Deep learning in code** (3.10 to 3.12: a framework built by
     hand, PyTorch, JAX). These lessons are code first, while our beginner
     layer has no code, so this course is the programmer track. The founder
     ruled on 2026-11-26 to keep it.
   - **PROD 203, Machine learning systems** (2.13 and 2.19 to 2.21:
     pipelines, system design, monitoring for drift, feature stores). Classic
     ML in production had no home: PROD 301 assumed a language model was
     being served.
2. Moved: feature engineering from ML 101 to ML 201, which their order puts
   after the classic algorithms; pipelines and drift from PROD 301 to PROD
   203.
3. Sizes: ML 101 holds 5 of their lessons and 3 Essential Maths episodes
   (6.1, 6.2, 6.6); ML 201 holds 12, the most a course should take; ML 202
   holds 10; ML 203 3; PROD 203 4.
4. Eleven prerequisite flags, all waived above with reasons: ten are one
   design choice (evaluation and bias and variance are taught on the two
   models of ML 101, before the classic algorithms, not after them as in
   their order), and one is debugging, whose code half sits in ML 203.

### After Phases 4 and 5

1. All 28 lessons of Phase 4 and all 29 of Phase 5 have a home; nothing is
   excluded. Three new courses, so the catalog has 40:
   - **MEDIA 203, Modern computer vision** (11 lessons): vision transformers,
     self supervised vision, CLIP, documents, retrieval, promptable
     segmentation, depth, tracking, 3D. Their vision phase spans two eras;
     the transformer era needs attention (LANG 201), so MEDIA 201 keeps the
     CNN era (11 lessons) and MEDIA 203 follows it.
   - **LANG 204, Reading text: classic NLP tasks** (7 lessons): sentiment,
     entities, parsing, topic models, coreference, entity linking, knowledge
     graphs.
   - **LANG 205, Translation, search, answers and dialogue** (8 lessons).
2. Their generative lessons in Phase 4 (GANs, diffusion, Stable Diffusion,
   diffusion transformers, world models) go to MEDIA 301, which now requires
   MEDIA 203. Phase 8 adds 15 more, so MEDIA 301 will split there.
3. LANG 101 now holds the road from words to attention (9 lessons) and
   requires ML 202, because word2vec is trained by backpropagation. The
   foundation year already takes ML 202 first, so no program changes order.
4. Linking changes: MEDIA 302 requires MEDIA 203 (vision language models
   build on ViT and CLIP); PROD 201 recommends APP 202 and LANG 205
   (evaluating retrieval and question answering); LANG 204 recommends ML 201
   (sentiment uses naive Bayes, which their lesson names 10 times).
5. Six new waiver rows, covering 11 links, each with a reason: two lessons
   name naive Bayes only in their prerequisites line and never in their text
   (5.01, 5.16); one names chatbots once as an example (5.20); one needs
   convolution but not images (5.08); the vision capstone lists every
   earlier lesson (4.16, seven links); and Gaussian splatting marks
   diffusion as optional (4.22). Counts were taken in their lesson files on
   2026-11-26.

### After Phases 6 and 7

1. All 17 lessons of Phase 6 and all 16 of Phase 7 have a home; nothing is
   excluded, and no new course was needed.
   - MEDIA 202 (speech and audio) holds 12, including audio transformers
     (7.10), and now requires LANG 201: speech recognition, Whisper and text
     to speech are built on attention and the full transformer.
   - APP 303 (voice agents) holds 4: real time audio, the voice assistant
     pipeline, turn taking, streaming speech to speech.
   - LANG 201 holds 9: why transformers, self attention, multiple heads,
     positions, the full transformer, BERT, GPT, T5 and BART, and building
     one. LANG 202 gains mixture of experts, scaling laws and attention
     variants; LANG 203 gains the KV cache, flash attention and speculative
     decoding.
2. RoPE, carried from Phase 1: LANG 201 teaches the rotation RoPE needs
   inside its own positions episode, and recommends MATH 201 for the deeper
   version (Essential Maths 2.3).
3. Their prerequisite data has errors: some lines give a lesson number whose
   label names another lesson (6.03 cites 3.06, "CNNs", but 3.06 is their
   optimizers lesson). A sweep of all 529 lines flagged 57 candidates, most
   of them abbreviations that match; about 17 look like real mislabels. Each
   one is corrected in "Corrected citations" when its phase is mapped, so
   the founder can see every correction.
4. Three new waiver rows (6.06, 6.17, 7.14), each with a reason counted in
   their lesson files.

### After Phases 8 and 9

1. All 15 lessons of Phase 8 and all 12 of Phase 9 have a home; nothing is
   excluded. One new course, so the catalog has 41:
   - **MEDIA 303, Generative media in practice** (10 lessons): latent and
     Stable Diffusion, control and LoRA, editing, diffusion transformers,
     video and world models, audio and music, 3D.
   MEDIA 301, now **Generative models** (11 lessons), keeps the models
   themselves: autoencoders, GANs, diffusion, flow matching, next scale
   prediction and how generated images are judged. Together they hold 21
   lessons from Phases 4, 6 and 8, too many for one course.
2. ML 301 holds 11 lessons, from states and rewards through PPO to games
   and reasoning; reward models and RLHF (9.09) sit in LANG 301, with ML 301
   as Also in.
3. Ten citations corrected (8.02 to 8.14), the largest batch so far: their
   Phase 8 lines cite 3.02 as "Backprop" (it is 3.03) and 3.07 as "CNNs" (it
   is 4.03). 8.05's "Normalization" is read as 3.08, training stability;
   their StyleGAN lesson mentions normalisation 6 times and instance
   segmentation, the lesson its number points to, 0 times.
4. Linking changes: MEDIA 301 recommends MATH 202 (their flow matching
   lesson uses derivatives and integrals 23 times); MEDIA 303 recommends
   MEDIA 202 (audio) and LANG 301 (LoRA). One new waiver (9.09).

### After Phase 10

1. All 24 lessons of Phase 10 have a home; nothing is excluded. One new
   course, so the catalog has 42:
   - **LANG 302, Modern model architectures** (9 lessons): mixture of
     experts, attention variants, open model walkthroughs, differential and
     sparse attention, several tokens at once, pipeline parallelism,
     DeepSeek V3, hybrids with state space models. It is where the old show
     guide's Module 5 (The Specialised Kitchen) now lives.
2. LANG 202 keeps the training path (6 lessons: data pipelines, a small GPT,
   scaling laws, distributed training, gradient checkpointing, the full
   pipeline). LANG 301 gains instruction tuning and constitutional methods
   (5 lessons with 9.09). Their quantization and inference lessons go to PROD
   202 (5 lessons), which Phase 17 will add to.
3. Linking changes: PROD 201 recommends LANG 202 (evaluating a model needs
   one); PROD 202 recommends LANG 202; MEDIA 203 recommends MATH 205 (their
   edge deployment lesson quantizes models, 10 mentions). LANG 302 is not an
   AI Engineering elective, because it requires LANG 202, which that
   program does not require; it is a Research elective.
4. Four new waivers: three are "every lesson before it" ranges that take
   in preference tuning (10.11, 10.12, 10.13), and one is the audio codec
   lesson, whose quantization is the codebook kind (6.13).

### After Phase 11

1. All 17 lessons of Phase 11 have a home; nothing is excluded. One new
   course, so the catalog has 43:
   - **PROD 302, Shipping LLM applications: platforms, caching and cost**
     (3 lessons so far: caching and cost 11.11, the production application
     11.13, prompt caching 11.15). Cost and caching had no home: PROD 202 is
     about the serving engine, and Phase 17 brings 29 more lessons on
     platforms, gateways and operations. It requires PROD 202 and is an
     elective of AI Engineering and AI Infrastructure.
2. Where the rest went: APP 201 holds 4 (prompting, few shot and chain of
   thought, structured output, context engineering); APP 202 holds 5 with
   its two Phase 5 lessons (embeddings, RAG, advanced RAG); APP 203 holds 2
   (function calling, MCP); LANG 301 gains LoRA and QLoRA (6 lessons);
   PROD 201 gains evaluating applications (4); SAFE 201 gains guardrails
   (1); APP 301 holds agent state machines and framework tradeoffs until
   Phase 14 is mapped.
3. Their production application (11.13) is an integration project. Counted
   in its text on 2026-11-26, by lines: caching 68, guardrails 45, retrieval
   17, evaluation 17, tools 9, fine tuning 0. So it sits in PROD 302, which
   recommends APP 202, APP 203, PROD 201 and SAFE 201.
4. Linking changes: SAFE 201 recommends APP 203 (guardrails on tool calls,
   and tool poisoning). Old show guide Module 8 names prompt caching: its
   full lesson is in PROD 302, with the short version in APP 201 (Also in).
5. Four new waiver rows, covering 8 links: two are the range "lessons 01 to
   05 of Phase 10", which takes in data pipelines and distributed training
   (11.01, 11.03); one is function calling named on 1 line of the evaluation
   lesson (11.10); one is fine tuning named on 0 lines of the production
   application (11.13). No citations needed correcting.

### After Phase 12

1. All 25 lessons of Phase 12 have a home; nothing is excluded. Two new
   courses, so the catalog has 45:
   - **MEDIA 304, Unified, video and omni models** (11 lessons, 12.11 to
     12.21): models that read and make images as tokens, any to any
     streaming, video language models, audio language and omni models, and
     vision language action models for robots. It requires MEDIA 301 as well
     as MEDIA 302, because these models generate: their Transfusion lesson
     names diffusion on 21 lines.
   - **MEDIA 305, Multimodal retrieval and agents** (4 lessons, 12.22 to
     12.25): documents and diagrams, ColPali, multimodal RAG, multimodal
     agents and computer use. A short course, kept apart because it leans on
     APP 202 and APP 301 (their ColPali lesson names retrieval on 42 lines,
     their capstone names agents on 27), which the rest of the school does
     not need.
   MEDIA 302 keeps the vision language model itself and is now full at 12:
   the two lessons it had (4.25, 6.10) and 12.01 to 12.10. MEDIA 203 was
   already full at 12, so their second vision transformer and CLIP lessons
   (12.01, 12.02) sit in MEDIA 302 with MEDIA 203 as Also in.
2. Linking changes: MEDIA 302 recommends LANG 301, because LLaVA is
   instruction tuning with images (9 lines in their lesson). Both new
   courses are electives of the Vision, Audio and Generative Media program.
3. No waivers and no corrections. One link waits on Phase 15: their robot
   lesson (12.21) names that phase as "referenced".
4. Old show guide Module 15 (Seeing the Pizza) is covered: patches in MEDIA
   203 and MEDIA 302, vision language models reading handwriting in MEDIA
   302 and MEDIA 305, diffusion, GANs and VAEs in MEDIA 301.

### After Phase 13

1. Of the 45 lessons of Phase 13, 31 have a home and 14 are proposed for
   exclusion, the first exclusions in this map. Three new courses, so the
   catalog has 48:
   - **APP 204, MCP in depth and agent skills** (12 lessons): resources and
     prompts, sampling, elicitation, durable tasks, MCP apps, tool
     contracts, reliability, the tool ecosystem capstone, and four skills
     lessons. APP 203 could not hold their 31 lessons on tools.
   - **SAFE 204, Securing and governing tools** (7 lessons): poisoned tool
     metadata, authorization, gateways and registries, authentication in
     production, the registry supply chain, conformance, and skill
     sandboxes. It requires APP 203 and SAFE 201 and recommends APP 204.
   - **PROD 204, Observability and evaluating agents** (1 lesson so far,
     tracing tool calls with OpenTelemetry, 13.20). It requires PROD 201
     and APP 301 because Phase 14 brings its agent benchmarks and traces.
   APP 203 keeps the base and is full at 12: function calling, schemas,
   structured output, MCP fundamentals, servers, clients and transports,
   and the agent to agent protocol. All three new courses are AI
   Engineering electives. Routing across model providers (13.21) goes to
   PROD 302, which now holds 4.
2. **Excluded, for the founder to rule on: 13.32 to 13.45 (14 lessons).**
   These teach reverse engineering of compiled programs: reading ELF files,
   disassembly, lifting to pseudocode, calling conventions, linking, type
   recovery, debuggers, bytecode and binary diffing. In 13 of the 14, a
   model or an agent is named on 0 to 18 lines; the subject is compilers
   and binaries. The exception is 13.45, AI assisted reverse engineering
   (43 lines), which builds on 13.35 and 13.36 and cannot stand alone. If
   the founder wants the track kept, it is two elective courses in AI
   Applications (14 lessons is over the limit for one), with no course of
   ours as a prerequisite.
3. Three new waiver rows, covering 7 links: the capstone (13.23) lists
   every lesson before it, so its authorization and tracing layers are
   waived with SAFE 204 and PROD 204 as Also in (6 links); and their
   routing lesson cites the MCP gateway but means the model gateway (1
   link). No citations needed correcting.
4. Old show guide Module 10 names the MCP tool cable reading files and live
   databases: that is APP 203 (servers and clients) and APP 204 (resources).
   Module 16 names LLM routing: PROD 302.

### After Phase 14

1. All 54 lessons of Phase 14 have a home; nothing is excluded. Four new
   courses, so the catalog has 52. One course could not hold 54 lessons, and
   their phase falls into clear parts:
   - **APP 304, Agent frameworks and orchestration** (11 lessons): stateful
     graphs, the actor model, role based teams, an agent SDK, the harness as
     a library, production runtimes, debate and orchestration patterns. The
     two Phase 11 lessons on state machines and framework tradeoffs (11.16,
     11.17) moved here from APP 301.
   - **APP 305, The agent workbench** (12 lessons, 14.31 to 14.42): the
     working environment around a coding agent, from instructions and repo
     memory to verification gates and a reviewer agent.
   - **APP 306, Directing agent work** (12 lessons, 14.43 to 14.54):
     framing, planning and delegating agent work, then deciding what to
     build: outcomes, assumptions, slices, specifications, metrics.
   - **APP 307, Autonomous agents** (1 lesson so far, computer use, 14.21).
     Phase 15 fills it.
   APP 301 keeps the agent itself and is full at 12 (14.01 to 14.12: the
   loop, planning, reflection, search, tool use, memory, skill libraries,
   workflow patterns). PROD 204 now holds 7 (benchmarks, the OpenTelemetry
   conventions, observability platforms, failure modes, eval driven
   development); APP 303 gains voice agent frameworks (5 lessons); SAFE 201
   gains prompt injection (2).
2. Linking changes: SAFE 201 now recommends APP 301 in place of APP 203,
   which APP 301 requires (prompt injection is taught on tool results);
   APP 305 recommends PROD 204 (it opens from failure modes, 14.26); APP 307
   recommends PROD 204 and SAFE 201 (their computer use lesson names
   benchmarks on 4 lines and injection on 5).
3. Programs: APP 304, APP 305 and APP 307 are AI Engineering electives.
   **APP 306 is in no program yet:** it requires APP 305, which is an
   elective, and an elective may only require foundation or core courses.
   The founder may want APP 305 in the AI Engineering core; see the report.
4. Three new waiver rows (14.23, 14.27, 14.29), 3 links, each counted in
   their text. One citation corrected: 14.06 cites 13.01 as "Function
   Calling Deep Dive", which is 13.02.
5. A limit of the checker, checked by hand: it reads "Phase 14 lessons 31
   and 36" (lower case) as the whole phase, and it reports a range written
   with the phase number at both ends as only partly parsed. Thirteen lines
   of Phase 14 are written one of those ways: 11 in lower case (14.43 to
   14.46 and 14.48 to 14.54) and 2 as a range with the phase number at both
   ends (14.41, 14.42). A stricter copy of the
   checker, kept outside the repo, reads all 13 as lessons and ranges and
   also passes.
6. Old show guide Module 10 (agent loop, memory stack) is APP 301; Module
   11 (state charts with LangGraph) is APP 304, and its coding agents that
   debug their own scripts are APP 305; Module 13's traces and spans are
   PROD 204, with G Eval in PROD 201 (5.27).

### After Phase 15

1. All 22 lessons of Phase 15 have a home; nothing is excluded. Two new
   courses, so the catalog has 54:
   - **APP 308, Self improving systems** (7 lessons, 15.02 to 15.08): self
     taught reasoning, evolutionary coding agents, agents that rewrite
     themselves, the automated scientist, automated alignment research,
     recursive self improvement and its bounded designs. This is where the
     old show guide's Module 19 idea of a kitchen that upgrades itself
     lives. It requires APP 301 and recommends APP 307.
   - **SAFE 301, Frontier risk and safety frameworks** (4 lessons so far,
     15.19 to 15.22): the three labs' frameworks, time horizons and outside
     evaluation, risk at the scale of society. Phase 18 adds to it. It
     requires SAFE 201 and SAFE 202.
   APP 307 (autonomous agents) now holds 10: the long horizon shift, the
   coding agent landscape, permission modes, browser agents, computer use,
   durable execution, budgets, kill switches, propose then commit,
   checkpoints and rollback.
2. Moved against draft 2: kill switches and human oversight were listed
   under SAFE 202, and durable execution and rollback under PROD 301. Their
   lessons on these form one chain (15.10 to 15.16, each citing the one
   before), so the chain stays whole in APP 307, with SAFE 202 and PROD 301
   as Also in. SAFE 202 gains constitutions and rule overrides (15.17) and
   recommends APP 307; SAFE 201 gains input and output classifiers (15.18,
   3 lessons now).
3. Programs: APP 308 is an AI Engineering elective and SAFE 301 an AI
   Safety elective.
4. Four new waiver rows, 4 links: the robot lesson's "referenced" Phase 15
   (12.21, the link that was waiting), two on the classifier lesson (15.18)
   and one on responsible scaling (15.19), each counted in their text.
5. Four citations corrected: 15.02 cites lessons 01 to 03 of Phase 13 as
   "Reasoning and CoT"; those are tool lessons, and chain of thought is
   11.02 (3 rows). 15.09 cites 14.07 as "Tool use"; 14.07 is memory and
   tool use is 14.06 (their text names tools on 12 lines, memory on 0).
6. Old show guide Module 19 (The Kitchen That Imagines): recursive self
   improvement is APP 308; world models are MEDIA 303 (4.28). JEPA is named
   in one lesson of theirs (4.14), so it sits in MEDIA 203 as part of self
   supervised vision.

### After Phase 16

1. All 25 lessons of Phase 16 have a home; nothing is excluded. One new
   course, so the catalog has 55:
   - **APP 309, Agent societies** (12 lessons, 16.13 to 16.19 and 16.21 to
     16.25): shared memory, consensus, voting, negotiation, generative
     agents, theory of mind, swarm optimisation, agent economies, scaling,
     failure modes, coordination benchmarks, case studies. It requires APP
     302 and recommends ML 301.
   APP 302 keeps the patterns and is full at 12 (16.01 to 16.12: why many
   agents, protocols, the building blocks, supervisor, hierarchy, debate,
   roles, swarms, group chat, handoffs, the agent to agent protocol).
2. Multi agent RL (16.20) sits in ML 301, now full at 12, beside its
   Phase 9 sibling (9.10), with APP 309 as Also in.
3. Programs: APP 302 stays an AI Engineering elective. **APP 309 is in no
   program yet**, for the same reason as APP 306: it requires an elective.
4. One new waiver row, 1 link (16.20, counted in their text). No citations
   needed correcting.

### After Phase 17

1. All 29 lessons of Phase 17 have a home; nothing is excluded. One new
   course, so the catalog has 56. Production now runs in four steps:
   - PROD 202, Inference and serving (10 lessons): the engine itself. It
     gains serving engine internals, production EAGLE, prefix caching,
     inference metrics and production quantization.
   - PROD 302, Shipping LLM applications (11 lessons): managed platforms,
     platform economics, caching, batch APIs, routing, gateways, demo
     interfaces, with the four lessons it already held.
   - PROD 301, now named Infrastructure (9 lessons): GPU autoscaling,
     hardware specific compilation, cold starts, regions, edge devices,
     separate prefill and decode pools, the production stack, load testing,
     choosing an engine.
   - **PROD 303, Operating AI in production** (8 lessons, new):
     observability stack, progressive rollout, A/B tests, reliability,
     chaos engineering, secrets and audit logs, compliance, unit economics.
     It requires PROD 201 and PROD 301.
2. Moved against draft 2: PROD 301 listed distributed training, which
   Phase 10 placed in LANG 202 (10.05), and durable execution and rollback,
   which Phase 15 placed in APP 307 (PROD 301 keeps them as Also in). PROD
   201 no longer names Phase 17: observability stack selection (17.13) is in
   PROD 303, with PROD 204 as Also in.
3. Linking changes: PROD 301 recommends PROD 302 (their cold start lesson
   names platform economics or its vendors on 10 lines); PROD 303
   recommends PROD 204 (their reliability lesson names agents on 18 lines)
   and PROD 302. Security and compliance (17.25, 17.26) sit in PROD 303
   because each cites gateways and observability; SAFE 201 and SAFE 203 are
   their Also in.
4. Programs: PROD 303 is an AI Infrastructure elective. It cannot be an AI
   Engineering elective, because PROD 301 is an elective there.
5. Three new waiver rows, 3 links (17.04, 17.05, 17.06). Two citations
   corrected: 17.07 and 17.09 cite 10.13 as "Quantization"; 10.13 is the
   pipeline lesson and quantization is 10.11.
6. Old show guide Module 12 is covered: prefill and decode in PROD 202 and
   PROD 301 (17.17), vLLM, SGLang, paged attention and continuous batching
   in PROD 202 (17.04, 17.06), Medusa and EAGLE in LANG 203 and PROD 202,
   GGUF and Ollama in PROD 202 (17.09). Module 16's LLM routing is PROD 302
   (13.21, 17.16). Its GPU threads, CUDA kernels, TPUs and LPUs have no
   lesson of their own in the source: PROD 301 names "GPUs and other
   accelerators" so the topic has a home, and it needs our own episode.

### After Phase 18

1. All 30 lessons of Phase 18 have a home; nothing is excluded, and no new
   course was needed: SAFE 301 was opened in Phase 15. The school now reads:
   - SAFE 201, Security for AI systems (10 lessons): guardrails, prompt
     injection direct and indirect, automated red teaming, many shot and
     visual jailbreaks, tooling, classifiers and moderation, CVEs.
   - SAFE 202, Alignment and control (12 lessons, full): 18.01 to 18.11 and
     constitutions (15.17).
   - SAFE 203, Ethics and governance (7 lessons): bias, fairness,
     differential privacy, watermarking, regulation, cards, provenance.
   - SAFE 204, Securing and governing tools (7 lessons, from Phase 13).
   - SAFE 301, Frontier risk and safety frameworks (9 lessons): gains dual
     use evaluation, the frameworks compared, model welfare, the research
     ecosystem and dual use risk.
2. Moved against draft 2: safety frameworks were listed under SAFE 202;
   with nine lessons across two phases they are SAFE 301. The preference
   optimisation family (18.03) and constitutional methods (18.05) stay in
   SAFE 202 because each cites reward hacking, with LANG 301 as Also in.
3. Linking changes: SAFE 203 recommends LANG 203. Their bias lesson cites
   word embeddings (7 lines) and their watermarking lesson cites sampling
   (5 lines); with only ML 101 required, SAFE 203 reached neither.
4. Six new waiver rows, covering 13 links, each counted in their text: the
   ecosystem survey lists every lesson before it (18.28, 8 links), and five
   single links (18.12, 18.20, 18.22, 18.24, 18.26).
5. Two citations corrected. 18.13 cites 10.04 as "in context learning";
   10.04 is pretraining and names in context learning on 0 lines, so it is
   read as few shot prompting, 11.02. 18.22 cites 10.01 as "large model
   training"; 10.01 is tokenizers, so it is read as 10.05 (scaling and
   distributed training) and then waived, because private training needs
   the gradient step and not a cluster. A judgement call: 10.04 would also
   fit the label. 18.23 cites 10.04 as "sampling", which is left as it is:
   their pretraining lesson names sampling or temperature on 9 lines.
6. Old show guide Module 14 (The Recipe Theft) is SAFE 201: prompt
   injection defences (14.27, 18.15) and input and output guardrails (11.12,
   15.18, 18.29). The Secret Key Stamp (watermarking) is SAFE 203 (18.23).

### After Phase 19

1. All 85 capstone lessons of Phase 19 have a home; nothing is excluded.
   With this the map is complete: 515 of their 529 lessons are placed and 14
   are proposed for exclusion (13.32 to 13.45).
2. **The capstone structure.** Draft 2 had one course, CAP 401, "one end to
   end build, with a brief per program". Their Phase 19 is two things: 17
   open briefs (19.01 to 19.17), each a whole project, and 68 lessons in
   nine guided builds, each made in 6 to 12 steps. One course cannot hold
   85. So the Capstone Studio has ten courses, which brings the catalog to
   65; each is a guided build, a set of briefs in one area, or both:
   - **CAP 401, Agent projects** (6 briefs): coding agent, Kubernetes
     agent, code migration, multi agent team, MCP server, issue to PR.
   - **CAP 402, An agent harness, step by step** (10 steps, 19.20 to 19.29).
   - **CAP 403, A RAG system** (6 steps, 19.64 to 19.69, and 2 briefs).
   - **CAP 404, Evaluation and production** (6 steps, 19.70 to 19.75, and 3
     briefs: fine tuning pipeline, observability dashboard, inference
     server).
   - **CAP 405, A language model from scratch** (12 steps, 19.30 to 19.41).
   - **CAP 406, Training on a large corpus** (8 steps, 19.42 to 19.49);
     continues CAP 405.
   - **CAP 407, Distributed training from scratch** (6 steps, 19.76 to
     19.81); continues CAP 406.
   - **CAP 408, A research agent** (8 steps, 19.50 to 19.57, and 1 brief).
   - **CAP 409, A vision language model and multimodal projects** (6 steps,
     19.58 to 19.63, and 4 briefs: voice assistant, document QA, video
     pipeline, personal tutor).
   - **CAP 410, A safety gate** (6 steps, 19.82 to 19.87, and 1 brief).
3. Programs name their capstones at the end of the core, so the catalog
   checker verifies their requirements: AI Engineering offers CAP 401, 402,
   403, 404 or 408; Machine Learning Research has CAP 405, with CAP 406 as
   an elective; AI Infrastructure offers CAP 404, or the training sequence
   CAP 405, 406 and 407; Vision, Audio and Generative Media has CAP 409; AI
   Safety has CAP 410. Capstones now carry real requirements in place of
   "the program's core", so the coverage checker can test them.
4. Recommended, not required, where a build reuses another: CAP 408 and
   CAP 410 recommend CAP 402 (their research track names the harness or its
   lessons on 19 lines across 8 lessons, their safety track on 13 across
   6), and CAP 409 recommends CAP 405 (their pretraining step names the GPT
   or its lessons on 9 lines). CAP 402 recommends APP 305 and PROD 204:
   five of its ten steps cite the workbench, benchmark or tracing lessons
   of Phase 14.
5. Ten new waiver rows, covering 64 links, all from two faults in their
   lines. Four steps of the language model build cite "Phase 04 lessons",
   computer vision, and name vision on 0 lines (4 links). Six steps of the
   RAG build cite "Track B foundations (lessons 20-29)", but 20 to 29 is
   the agent harness, named on 1 to 3 lines (60 links). The second group is
   seen only by the stricter copy of the checker; the repo checker reads
   lower case "lessons" as the whole phase. The six steps of the eval build
   cite "Track B foundations" with no numbers, which neither checker can
   test; CAP 404 does not link to CAP 405 for it. No citations corrected.
6. The checker prints five notes for 19.32 and 19.33 ("names 7.30"): their
   line "Lessons 30 through 32 of this phase" is read as Phase 7. The
   lessons meant are 19.30 to 19.32, in the same course, so nothing is
   lost.

### The old show guide, checked against the finished map

Every topic named in Modules 8 to 19 of
[show-guide.md](show-guide.md) has a home course. The ones below have a
home but no lesson of their own in the source, so they need our own
episodes from primary sources:

1. Module 9, vectorless RAG that reads manuals layer by layer: APP 202
   (named in 0 of their lessons).
2. Module 18, sentence chunking and speculative generation: APP 303 (0
   lessons each). Filler phrases are named only in one capstone brief
   (19.03).
3. Module 16, GPU threads, CUDA kernels, TPUs and LPUs: PROD 301. Their
   lessons name them in passing only.
4. Outside these phases, noted while searching: Module 5's manifold
   constrained hyper connections (0 lessons) and Module 7's prefix tuning (0
   lessons) are now named in LANG 302 and LANG 301; Module 6's diffusion
   language models and reasoning models are named in LANG 302.

Each of these was searched for in all 529 lesson texts on 2026-11-26.
Catalog cells were widened to name them: APP 201 (prompt chaining), APP 202,
APP 303, LANG 301, LANG 302, PROD 301.

Module 6's "Jev and System One models" meant two things (founder,
2026-11-30): models that answer with no reasoning trace written first, often called
"System 1" models after Kahneman's fast thinking, now named in LANG 302
beside the reasoning models; and JEPA, which lesson 4.14 names, so it
sits in MEDIA 203.

### Corrections to earlier rows

Two "Their phases" cells did not match the lessons already mapped, found by
comparing every cell with the tables above: LANG 101 now reads "5; 10" (it
holds 10.01 and 10.02) and MEDIA 203 reads "4; 7" (it holds one Phase 7
lesson).

### Founder rulings, 2026-11-26, after Phases 11 to 19

1. Reverse engineering: the 13 lessons 13.32 to 13.44 are excluded, as
   reverse engineering of programs rather than AI. Lesson 13.45 is kept for
   its idea, using AI to read code it did not write and checking its claims
   against ground truth, as an episode of SAFE 201, with APP 305 as Also in.

### After review, 2026-11-26

An independent review and a stricter catalog checker (a capstone's
recommended courses must be on offer in its program; every course must sit
in a program) led to these changes. Where an entry above disagrees, this
one is current. The catalog has 66 courses and 7 programs.

1. **New program, Agent Systems Engineering** (founder ruling). Core: LANG
   203, APP 201, APP 202, APP 203, APP 301, APP 302, APP 304, APP 305, APP
   306, APP 307, PROD 201, PROD 204, SAFE 201, SAFE 204 and one capstone of
   CAP 401, CAP 402 or CAP 408. Electives: APP 102, APP 204, APP 308, APP
   309. CAP 401 (agent projects) is offered by this program alone.
2. Debate and orchestration patterns (14.25, 14.28) moved from APP 304 to
   APP 302, with APP 304 as Also in. To keep APP 302 at 12, group chat and
   handoffs (16.10, 16.11) moved to APP 304, now named **Agent frameworks
   and runtimes** (11 lessons): their texts name a framework on 20 and 22
   lines. APP 304 recommends APP 302, whose building blocks both cite.
3. APP 306 was split. **APP 102, Deciding what to build** (new, 7 lessons,
   14.47 to 14.53) requires nothing: its lessons name an agent or a model
   on 1 to 8 lines. APP 306, now **Directing coding agents** (5 lessons,
   14.43 to 14.46 and 14.54), requires APP 305 and recommends APP 102.
4. Capstones and programs, for the 12 checker failures:
   - The voice assistant and tutor briefs (19.03, 19.17) moved from CAP 409
     to CAP 401 (8 briefs), which recommends APP 303; the tutor's text
     names memory on 13 lines and agents on 8.
   - The dashboard brief (19.11) moved from CAP 404 to CAP 402 (11), next
     to its observability step. CAP 404 (8) is now offered by AI
     Infrastructure only, which gains LANG 301 and ML 203 as electives.
   - CAP 409 (8) recommends LANG 202 in place of CAP 405; the Media
     program gains LANG 202 as an elective. CAP 403 no longer recommends
     MEDIA 305; APP 202 holds the short version of multimodal RAG.
   - Machine Learning Research gains PROD 201 as an elective. AI Safety
     gains APP 202, APP 203 and APP 301 in its core, and APP 305, APP 307,
     PROD 204, SAFE 204 and CAP 402 as electives.
   - CAP 401 recommends PROD 204 in place of PROD 302: agent projects use
     the tracing of Phase 17, and PROD 204 now holds 17.13.
5. Self taught reasoning (15.02) stays in APP 308, which now recommends
   LANG 301: its text names training or tuning on 22 lines.
6. Voice agents (APP 303) sit in Agent Systems Engineering as a voice
   option, MEDIA 202 then APP 303, in place of the two electives. Neither
   requirement was weakened.
7. The preference optimisation family (18.03) moved from SAFE 202 (now 11)
   to LANG 301 (now 7), with SAFE 202 as Also in.
8. Observability tools have one home: stack selection (17.13) moved from
   PROD 303 (now 7) to PROD 204 (now 8), beside the platform comparison
   (14.24); PROD 201 and PROD 303 are Also in. PROD 204 recommends PROD
   202 for inference metrics.
9. Counts fixed: the 13.23 waiver now says routing is named on 1 line; the
   13.33 row reads "1 line".
10. Seven new waiver rows, covering 43 links: 18.03 (2), 19.11 (1), and the
    five steps of the vision language build that cite the small GPT (40),
    whose need CAP 409 now meets through LANG 202. No new corrections. The
    first student's path is unchanged: no course on it changed code.

### Founder rulings, 2026-11-26, curriculum design

The founder approved four changes proposed in
[curriculum-design.md](curriculum-design.md). The catalog has 67 courses
and 10 rows in the programs table: the foundation year, 7 programs and 3
stages.

1. **Two stage long programs.** "Agent Systems Engineering, stage 1" is the
   diploma Agent Builder: the foundation year, then LANG 203, APP 201, APP
   202, APP 203, APP 301, APP 305, PROD 201, PROD 204, SAFE 201 and the
   capstone CAP 402, 16 courses with the foundation year. "AI Safety,
   stage 1" is the diploma AI Security: LANG 203, APP 201, APP 202, APP
   203, APP 301, SAFE 201, SAFE 203 and PROD 201, 14 courses. It has no
   capstone of its own: CAP 410 recommends SAFE 202, which belongs to
   stage 2, so the capstone comes with the full program.
2. **Voice is an optional stage.** The row "Agent Systems Engineering,
   voice stage" holds the whole core, then MEDIA 202 and APP 303; the
   wording about standing in for two electives is gone. CAP 401 no longer
   lists APP 303 as recommended, because the base program cannot offer it;
   its cell says the voice assistant brief (19.03) is for learners of the
   voice stage. No waiver was needed: CAP 401 reaches Phase 6 through APP
   301, which holds the short version of the voice pipeline (6.12).
3. **MATH 302 is split.** MATH 302, now named Signals, keeps complex
   numbers and the Fourier transform (1.19, 1.20; 2 lessons). The new MATH
   303, Graphs, holds graph theory (1.21; 1 lesson), requires MATH 201 and
   is a Machine Learning Research elective. MEDIA 202 still recommends
   MATH 302, for the Fourier transform. No lesson of theirs cites 1.21, so
   no link, waiver or correction changed. Where "After Phase 1" above says
   MATH 302 holds 3 lessons, it now holds 2.
4. **Two labels on the map.** APP 101 is the first door on the plaza, and
   LANG 201 is the gate out of the foundation year. Neither changes a
   prerequisite.
