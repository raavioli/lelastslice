# Series bible: report

**Scope.** I made no edits, no commits and no Claude CLI runs. I read:

- /Users/luceferin/dev/cheatsheets/docs/ml-catalog.md, docs/pizza-world.md,
  docs/analogy-map.md and engine/world/world.json.

- engine/render/props.mjs. Every drawing lives there as primitives in a 100x100
  box; the control is "every world entity has a drawing" in
  engine/tests/controls.mjs.

- The cast mappings in all 11 approved T1 and T2 tickets, plus their published
  sheet.json cast lists.

- The five unapproved T2 tickets in
  /Users/luceferin/dev/cheatsheets/.claude/worktrees/{backpropagation,batch-vs-layer-normalization,cross-entropy-loss,gpus,tpus}.

- The day table of the upstream README, fetched with gh api.

**Checker test.** I ran the JSON in section 4 through a node checker. The rule
is lowercase, whole word or phrase: at least one required keyword must appear
and no forbidden one.

- Each entity's own meaning passes: 47 of 47.
- On the approved tickets, every mapping the bible keeps passes, and every
  conflict listed in section 3 fails. So the check can fail as well as pass.

- One known false fail: dropout's `customer = the real shift at evaluation`
  means the same thing but uses no keyword. It needs a reword, not a redesign.

## 1. Principles

1. **Frequency buys visibility.** Concepts that recur across many tracks get
   people: the model, the loss, attention, the agent, the router. Concepts used
   in one or two tracks get props.

2. **Guessable from the pizza job.** A character's kitchen job should suggest
   the ML job before the caption explains it. Nonna changes a recipe by one
   pinch (an optimizer step). The cashier rings words up as menu numbers (a
   tokenizer).

3. **One concept, one entity, across all nine tracks.** A meaning is a concept
   class with listed instances, and an instance never crosses classes. For
   example, the stash drawer is any cache, the KV cache above all.

4. **Contrasting concepts get contrasting entities.** There are four scorers,
   kept deliberately apart:

   - the inspector applies a formula against the true answer (the loss);
   - the head chef tastes against a rubric (the judge);
   - Vito predicts the tip for a finished pizza (the reward model);
   - Zola predicts it from a half made one (the value model).
5. **Kitchen traffic mirrors data flow.** Sal writes blame on the wall chart.
   Nonna reads the chart and writes in the recipe book. The porter wheels fridge
   items onto the counter that Rosa reads.

6. **Every thread stands alone.** Each cast line restates the meaning, and the
   intro introduces each character in a clause. No sheet depends on an earlier
   one; the series only rewards readers who follow it.

7. **Gags must reinforce the meaning, never contradict it.** Existing gags that
   point at the old software meaning get rewritten for ML sheets (section 5b).

8. **The bible is an ML overlay.** The software meanings in world.json stay for
   the devtools sheets. Scenery (kitchen, pass, display-window, trolley) and the
   markers carry no ML meaning and never appear in an ML cast mapping.

## 2. Cast table

Characters:

| id | Pizza identity and personality | ONE ML meaning | Why it sticks | Tracks | New |
| --- | --- | --- | --- | --- | --- |
| gino | The owner; every pizza is his | the model (the larger one when two appear) | His shop, his recipe, his output | T1 to T9 | no |
| inspector | Health inspector with a clipboard; scores every pizza against the order, never smiles | the loss (and test metric): a formula against the true answer | Rulebook plus answer key, no opinions | T1 T2 T4 T5 T9 | no |
| nonna | Gino's grandmother; changes the recipe one pinch at a time and remembers which way she pinched last | the optimizer; her pinch is the learning rate | Small careful steps; memory of the last pinch is momentum | T1 T2 T5 | NEW |
| sal | The cook who made it, so he walks every step back when a complaint lands | backpropagation | He made each step, so he can trace blame backward through each one | T1 T2 T5 | no |
| junior | Chops at speed; do not ask for a recipe | one neuron; a layer is a row of juniors | Alone a junior knows nothing; a line of them cooks | T1 T2 T3 T9 | no |
| manager | Hands each ticket to the cook who should cook it | the router (MoE gate, LLM routing, orchestrator) | The world gag is already the definition | T3 T7 T8 | no |
| expeditor | Sends plates back without discussion | guardrails | Fail closed at the pass | T8 T9 | no |
| head-chef | Tastes everything, says little | the judge model (LLM as a judge, reranker, GAN discriminator) | An expert palate grading someone else's dish | T4 T6 T9 | no |
| robot | Tireless, literal minded robot cook | the agent | An AI doing whole jobs in a loop | T8 T9 | no |
| porter | Silent, efficient, judges you with a trolley | the retriever | Fetches the nearest items and wheels them onto the counter | T6 T8 | no |
| customer | Never sees the kitchen, only the box | new input at inference: the user; their picks are human feedback | Outside the kitchen, after training | T1 T2 T5 T7 T8 | no |
| driver | Fast, cheerful, potholes exist | the protocol carrying messages (streaming, MCP, agent to agent) | Delivery between kitchens and to the door | T7 T8 | no |
| frazzled | Recites all 500 past tickets; ticket 501 makes him sweat | overfitting | Memorized, not learned | T1 T2 T5 | no (rename to "The frazzled cook") |
| cashier | Carla at the till; types any order as menu codes | the tokenizer | Free text in, numbered menu items out; odd words split into known pieces | T3 T4 T5 | NEW |
| saucier | Rosa: a spoon in every pot, ladles most from the pots whose labels answer her question | attention (Q, K, V) | Her question is the query, the pot label the key, its contents the value; the blend is the weighted sum | T3 T4 T7 | NEW |
| waiter | Vito: watched a thousand tables choose between two pizzas, now guesses the tip before the plate lands | the reward model | Learned from human picks, stands in for them | T5 | NEW |
| fortune-teller | Madame Zola: reads a half made pizza and announces the final tip | the value model (critic) | A forecast from a partial state; GRPO lets her go | T5 | NEW |
| food-truck | Piccolo: same menu, a tenth of the kitchen, parks anywhere | a small model (draft, student, SLM) | A whole kitchen, only smaller and cheaper | T5 T7 T9 | NEW |

Places and props:

| id | ML meaning | Why it sticks | Tracks | New |
| --- | --- | --- | --- | --- |
| recipe-book | parameters (weights and biases) | The model is its book of numbers; LoRA and quantization edit or shorten it | T1 T2 T3 T5 T7 | no |
| wall-chart | gradients | The blame chart: each line's share and which way to turn it | T1 T2 T5 | no |
| timer | one training iteration (a lap of the rail is an epoch) | One tick, one taste, one pinch | T1 T2 T5 | no |
| ticket-rail | training data | Past rated orders | T1 T2 T4 T5 | no |
| ticket | one example, with its label written on it | One order plus its rating | T1 T2 T5 | no |
| walk-in | held out data (validation or test) | Sealed; never tasted while learning | T1 T5 T9 | no |
| pizza | the output; a probability output is drawn as a pie sliced by probability | A pie chart is literally a pie | T1 T2 T3 T4 T7 | no |
| oven | compute hardware (GPU, TPU, CPU) | Where the heat happens; shared and booked | T2 T7 | no |
| counter | the context window | Only what is on the counter can be used | T3 T6 T7 T8 | no |
| stash-drawer | a cache (KV cache first; prompt and embedding caches) | Saved work; the "haunted" gag becomes a stale cache | T3 T6 T7 | no |
| fridge | the vector store, also long term agent memory | Shelved by flavor, not by name | T6 T8 | no |
| menu-board | the vocabulary (all tokens, or all categories) | If it is not on the board it cannot be ordered | T1 T3 T5 | no |
| station | the feed forward block; one expert in MoE | Each topping is prepped alone, no peeking (unlike Rosa) | T3 T7 T9 | no |
| franchise | the pretrained base, the frozen reference | "Same franchise book, local variations allowed" is the KL penalty | T5 T9 | no |
| apron | a fine tune: a swappable adapter (LoRA) | Same cook, different apron; Gino owns nine | T5 T7 | no |
| sign | a hyperparameter or mode flag (learning rate, lambda, temperature, p, train or eval) | Posted by people, never learned | T1 T2 T3 T5 | no |
| ingredient-bin | a class or cluster | Items sorted into bins | T1 T2 | no |
| bell | the activation function | The neuron "fires" | T1 T2 T3 | no |
| camera | observability: logs, metric curves, agent traces | Records everything, teaches later | T2 T9 | no |
| flour-explosion | noise (diffusion, a GAN's random input) | Bury the pizza in flour, learn to brush it off | T4 | no |
| rush | serving load, many concurrent requests | Six tickets at once | T7 | no |
| supplier-truck | a tool call | Order out, wait for the delivery | T8 | no |
| back-door | prompt injection or a jailbreak | The way round the expeditor | T8 | no |
| pantry | raw data or corpus | Unprepped ingredients | T1 T5 T6 | no |
| pizza-box | a packaged model file (GGUF, safetensors) | Sealed, the same inside at every address | T7 | no |
| topping | one token (or image patch) | Every order and every reply is toppings in a row | T1 T3 T4 T7 T8 | NEW |
| flavor-map | an embedding (an RNN hidden state too) | Pepperoni sits by salami; pineapple alone in a corner | T1 T3 T4 T6 T8 | NEW |
| tip-jar | the reward | The kitchen learns to fill the jar | T5 T9 | NEW |
| kitchen-scale | normalization and its statistics | Weigh every portion, trim to the house standard | T1 T2 T3 | NEW |

That is 6 new characters and 4 new props: 10 drawings.

## 3. Conflicts with approved sheets

All 11 approved sheets conflict somewhere. All 11 also need their intro
rewritten in the episode format (section 7).

| Sheet | Conflicting mapping | Change |
| --- | --- | --- |
| machine-learning | manager = train_test_split | Drop manager; the split is a caption action, walk-in holds the sealed stack |
| supervised-vs-unsupervised | sal = label teacher; walk-in = unlabelled; wall-chart = clusters | Labels are ratings written on tickets; blank tickets stay on the rail; clusters become ingredient-bin |
| linear-vs-logistic-regression | sal = fit step; inspector = probability readout; wall-chart = linear prediction | Fit becomes nonna; both outputs become pizza (a number, or a sliced pie) |
| feature-engineering | sal = transformer; wall-chart = mean and std; oven = model | kitchen-scale (fit, then transform, keeps the stats); model becomes gino |
| l1-l2-loss | customer = true value; wall-chart = mean loss | The true value is on the ticket; the single number is the inspector's |
| regularization | sal = tunes coefficients; sign = penalty; inspector = lambda | Tuning becomes nonna, sign = lambda, inspector = loss plus penalty; add frazzled for the memorizing recipe |
| bias-in-neural-networks | menu-board = weights; timer = bias; expeditor = activation; customer = output | recipe-book (weights and the bias line), bell, pizza |
| pytorch-training-loop | manager = optimizer | nonna; one swap, everything else already matches |
| recurrent-neural-networks | sal = RNN; ticket = x_t; ticket-rail = sequence; stash-drawer = h_t; timer = t | gino = the RNN, topping = x_t (toppings in a row), flavor-map = h_t, drop timer |
| dropout | sal = dropout layer; head-chef = model; manager = mode switch; frazzled = neurons leaning on each other; customer wording | juniors are the neurons sent home, sign = p and the train or eval mode, gino = model, frazzled = overfitting, customer reworded to "inference" |
| gradient-descent | oven = model with knob = w; sal = optimizer; wall-chart = loss curve | gino plus recipe-book (w), nonna, wall-chart = the gradient (slope), camera = loss over iterations |

The unapproved worktree tickets also need fixes before they run:

- **backpropagation:** manager becomes nonna.
- **batch-vs-layer-normalization:** gino, inspector and wall-chart (as
  statistics) become kitchen-scale; sal (gamma and beta) becomes recipe-book;
  pizza as one sample becomes ticket; ticket-rail as the batch becomes a stack
  of tickets.

- **cross-entropy-loss:** sal (the model's guess) becomes gino plus a sliced
  pizza; customer (the true label) becomes ticket.

- **gpus:** robot as the CPU becomes an oven labelled CPU; sal is dropped;
  ticket as a batch becomes a stack of tickets.

- **tpus:** pass as the XLA compiler conflicts, because pass is scenery. It
  needs an E5 addition or a label on the oven.

## 4. engine/world/series-bible.json

```json
[
  {"id":"gino","name":"Gino the owner","meaning":"the model: takes an input and produces the output; the main or larger model when two appear","keywordsRequired":["model","estimator","network","policy","generator","llm","rnn","teacher"],"keywordsForbidden":["loss","optimizer","gradient","gradients","backpropagation","router","judge","reward model","tokenizer","draft model","student","small model","neuron","layer doing","reference model","base model","adapter","gpu","hardware"],"tracks":["T1","T2","T3","T4","T5","T6","T7","T8","T9"],"isNew":false},
  {"id":"inspector","name":"The Health Inspector","meaning":"the loss: a fixed formula that scores the output against the true answer (the metric when used on test data)","keywordsRequired":["loss","error","metric","score","scores","cost"],"keywordsForbidden":["optimizer","gradient","gradients","lambda","alpha","penalty strength","probability readout","statistics","variance","judge","reward","llm"],"tracks":["T1","T2","T4","T5","T9"],"isNew":false},
  {"id":"nonna","name":"Nonna","meaning":"the optimizer: reads the gradients and changes each parameter by a small step; the size of her pinch is the learning rate","keywordsRequired":["optimizer","optimiser","update","updates","step","sgd","adam","learning rate","fit"],"keywordsForbidden":["backpropagation","backward","loss function","router","dropout","label","neuron"],"tracks":["T1","T2","T5"],"isNew":true},
  {"id":"sal","name":"Sal the cook","meaning":"backpropagation: walks the recipe backward from the loss and writes each parameter's share of the blame (its gradient) on the wall chart","keywordsRequired":["backpropagation","backprop","backward","chain rule","autograd"],"keywordsForbidden":["optimizer","update step","rnn","dropout","label","teacher","fit","transformer","attention","tokenizer","coefficients"],"tracks":["T1","T2","T5"],"isNew":false},
  {"id":"wall-chart","name":"The wall chart","meaning":"the gradients: each parameter's share of the blame and which way to turn it","keywordsRequired":["gradient","gradients","grad","grads","slope","derivative","derivatives"],"keywordsForbidden":["loss curve","loss over","mean","prediction","predicted","cluster","clusters","groups","statistics","standard deviation","running","output"],"tracks":["T1","T2","T5"],"isNew":false},
  {"id":"recipe-book","name":"The recipe book","meaning":"the parameters: every learned weight and bias, the numbers the model is made of","keywordsRequired":["parameter","parameters","weight","weights","coefficient","coefficients","bias","biases"],"keywordsForbidden":["hyperparameter","hyperparameters","learning rate","history","gradient","gradients","adapter","lora","vocabulary"],"tracks":["T1","T2","T3","T5","T7"],"isNew":false},
  {"id":"timer","name":"A kitchen timer","meaning":"one training iteration: one tick per update step (a full lap of the rail is an epoch)","keywordsRequired":["iteration","iterations","tick","epoch","epochs","training step"],"keywordsForbidden":["bias","time step","position","sequence","timeout","nudge"],"tracks":["T1","T2","T5"],"isNew":false},
  {"id":"ticket-rail","name":"The ticket rail","meaning":"the training data: the rail of past examples the model learns from","keywordsRequired":["training data","training set","dataset","data","examples"],"keywordsForbidden":["sequence","batch","test","unseen","unlabelled","unlabeled","new data","mini batch"],"tracks":["T1","T2","T4","T5"],"isNew":false},
  {"id":"ticket","name":"A paper ticket","meaning":"one example: one input with its true answer (the label) written on it","keywordsRequired":["example","sample","input","data point","pair","row","record"],"keywordsForbidden":["task","token","batch","request","sequence"],"tracks":["T1","T2","T5"],"isNew":false},
  {"id":"walk-in","name":"The walk in freezer","meaning":"held out data: examples sealed away and never trained on (the validation or test set)","keywordsRequired":["test","test set","held out","held-out","holdout","validation"],"keywordsForbidden":["unlabelled","unlabeled","sandbox","off limits","protected"],"tracks":["T1","T5","T9"],"isNew":false},
  {"id":"customer","name":"The Customer","meaning":"new input at inference: the user who brings an unseen request and receives the output; their picks are the human feedback","keywordsRequired":["new","unseen","user","users","inference","request","human","prompt"],"keywordsForbidden":["true value","true label","true order","target","ground truth","output sent","sends on"],"tracks":["T1","T2","T5","T7","T8"],"isNew":false},
  {"id":"pizza","name":"A pizza","meaning":"the model's output for one input: a predicted number, or a probability pie sliced over the options","keywordsRequired":["output","outputs","prediction","predictions","predicted","pred","probability","probabilities","distribution","logits","response","answer","y_t"],"keywordsForbidden":["true value","label","one sample","build","artifact","example"],"tracks":["T1","T2","T3","T4","T7"],"isNew":false},
  {"id":"oven","name":"The wood oven","meaning":"compute hardware: the chip where the math runs (a GPU, a TPU, a CPU)","keywordsRequired":["gpu","gpus","tpu","tpus","cpu","hardware","accelerator","compute","chip","device"],"keywordsForbidden":["parameter","estimator","knob","lock","staging"],"tracks":["T2","T7"],"isNew":false},
  {"id":"manager","name":"The Shift Manager","meaning":"the router: decides which worker handles each piece of work (an expert, a model or an agent)","keywordsRequired":["router","routing","route","routes","dispatcher","dispatch","dispatches","orchestrator","orchestration","gating","gate"],"keywordsForbidden":["optimizer","train_test_split","split","eval mode","training mode","mode switch"],"tracks":["T3","T7","T8"],"isNew":false},
  {"id":"junior","name":"Junior cook","meaning":"one neuron: a tiny unit that weighs its inputs, adds them and passes one number on; a layer is a row of juniors","keywordsRequired":["neuron","neurons","unit","units","perceptron","node","nodes","layer"],"keywordsForbidden":["small model","draft","student","cheap","tokenizer","grep"],"tracks":["T1","T2","T3","T9"],"isNew":false},
  {"id":"expeditor","name":"The Expeditor","meaning":"guardrails: checks every plate going out and every order coming in against the safety rules, and sends bad ones back","keywordsRequired":["guardrail","guardrails","safety","filter","filters","moderation","refuse","refuses","refusal","block","blocks"],"keywordsForbidden":["activation","verdict","ci","pre commit"],"tracks":["T8","T9"],"isNew":false},
  {"id":"head-chef","name":"The Head Chef","meaning":"the judge: a strong model that tastes another model's output and grades it against a rubric (LLM as a judge, a reranker, a GAN discriminator)","keywordsRequired":["judge","judges","grader","grades","grading","evaluator","rubric","discriminator","reranker","rerank"],"keywordsForbidden":["reward model","value","loss","code review"],"tracks":["T4","T6","T9"],"isNew":false},
  {"id":"robot","name":"Robot cook","meaning":"the agent: a model running in a loop that plans, calls tools and reads the results","keywordsRequired":["agent","agents","agentic","subagent","subagents"],"keywordsForbidden":["cpu","processor","neuron","tokenizer","worker process"],"tracks":["T8","T9"],"isNew":false},
  {"id":"porter","name":"The Porter","meaning":"the retriever: fetches the stored items closest to the request and wheels them onto the counter","keywordsRequired":["retriever","retrieval","retrieve","retrieves","retrieved","search","fetch","fetches","lookup"],"keywordsForbidden":["setup","teardown","provisioning","data loader","dataloader","cleanup"],"tracks":["T6","T8"],"isNew":false},
  {"id":"fridge","name":"The fridge","meaning":"the vector store: every embedded item shelved by meaning so similar items sit together (an agent's long term memory)","keywordsRequired":["vector","vectors","index","store","database","db","long term memory","knowledge base"],"keywordsForbidden":["git","raw","cache","weights","parameters"],"tracks":["T6","T8"],"isNew":false},
  {"id":"stash-drawer","name":"The stash drawer","meaning":"a cache: saved results reused instead of recomputed (the KV cache above all; prompt and embedding caches too)","keywordsRequired":["cache","caches","cached","caching","kv"],"keywordsForbidden":["hidden state","h_t","note","temp storage"],"tracks":["T3","T6","T7"],"isNew":false},
  {"id":"counter","name":"The counter","meaning":"the context window: everything the model can see for this one request (prompt, history, retrieved items)","keywordsRequired":["context","prompt","window","context window"],"keywordsForbidden":["working directory","checkout","cache","test"],"tracks":["T3","T6","T7","T8"],"isNew":false},
  {"id":"menu-board","name":"The menu board","meaning":"the vocabulary: the fixed list of every item the model can use (all tokens, or all categories)","keywordsRequired":["vocabulary","vocab","categories","category list","token ids"],"keywordsForbidden":["weight","weights","api","tool","tools","schema","contract"],"tracks":["T1","T3","T5"],"isNew":false},
  {"id":"cashier","name":"Carla the cashier","meaning":"the tokenizer: rings the customer's words up as numbered menu items (token ids), splitting unknown words into known pieces","keywordsRequired":["tokenizer","tokeniser","tokenize","tokenizes","tokenization","tokenisation","bpe","token ids","encode","encodes"],"keywordsForbidden":["embedding","embeddings","attention","neuron","encoder"],"tracks":["T3","T4","T5"],"isNew":true},
  {"id":"topping","name":"A topping","meaning":"one token: one item of a sequence, the smallest piece of text (or image patch) the model reads or writes","keywordsRequired":["token","tokens","subword","patch","patches","x_t","item of the sequence"],"keywordsForbidden":["example","request","batch","embedding"],"tracks":["T1","T3","T4","T7","T8"],"isNew":true},
  {"id":"flavor-map","name":"The flavor map","meaning":"an embedding: a list of numbers that places something on a map where similar meaning sits close (an RNN hidden state is one too)","keywordsRequired":["embedding","embeddings","vector","vectors","representation","latent","hidden state","h_t"],"keywordsForbidden":["database","store","index","cache","statistics","weights"],"tracks":["T1","T3","T4","T6","T8"],"isNew":true},
  {"id":"saucier","name":"Rosa the saucier","meaning":"attention: for the current item, blends a little from every item on the counter, most from those whose labels match its question (query, key, value)","keywordsRequired":["attention","attends","attend","query","queries","key","keys","qkv","head","heads"],"keywordsForbidden":["cache","router","feed forward","ffn","neuron","rnn"],"tracks":["T3","T4","T7"],"isNew":true},
  {"id":"station","name":"A prep station","meaning":"the feed forward block: a prep station that works on each token alone, never looking at the others (in mixture of experts, one expert)","keywordsRequired":["feed forward","feedforward","ffn","mlp","expert","experts"],"keywordsForbidden":["worktree","sandbox","container","attention","neuron"],"tracks":["T3","T7","T9"],"isNew":false},
  {"id":"franchise","name":"A franchise branch","meaning":"the pretrained base model: the frozen reference copy that every local change is measured against","keywordsRequired":["base","pretrained","pre-trained","pretraining","reference","frozen","foundation"],"keywordsForbidden":["replica","adapter","lora","fine tuned","fine-tuned","region","team"],"tracks":["T5","T9"],"isNew":false},
  {"id":"apron","name":"An apron","meaning":"a fine tune: a small, swappable adapter (LoRA) worn over the frozen base","keywordsRequired":["adapter","adapters","lora","qlora","fine tune","fine-tune","fine tuning","fine-tuning","finetune","peft"],"keywordsForbidden":["branch","pretrained","base model"],"tracks":["T5","T7"],"isNew":false},
  {"id":"waiter","name":"Vito the waiter","meaning":"the reward model: trained on which of two pizzas customers picked, it predicts the tip any pizza would earn","keywordsRequired":["reward model","preference model","preference","preferences"],"keywordsForbidden":["value model","critic","judge","rubric","loss"],"tracks":["T5"],"isNew":true},
  {"id":"tip-jar","name":"The tip jar","meaning":"the reward: the number that says how good the result was; the kitchen learns to fill the jar","keywordsRequired":["reward","rewards","return","returns"],"keywordsForbidden":["reward model","loss","value model","penalty"],"tracks":["T5","T9"],"isNew":true},
  {"id":"fortune-teller","name":"Madame Zola","meaning":"the value model (critic): looks at a half made pizza and predicts its final tip, the baseline PPO compares against","keywordsRequired":["value model","value function","value","critic","baseline","expected return"],"keywordsForbidden":["reward model","judge","loss"],"tracks":["T5"],"isNew":true},
  {"id":"food-truck","name":"Piccolo the food truck","meaning":"a small model: the same kind of kitchen at a fraction of the size, cheaper and faster (a draft model, a student, a small language model)","keywordsRequired":["small","smaller","draft","student","slm","distilled","lightweight","cheap","cheaper"],"keywordsForbidden":["neuron","tokenizer","teacher","frontier"],"tracks":["T5","T7","T9"],"isNew":true},
  {"id":"frazzled","name":"The frazzled cook","meaning":"overfitting: memorized every training ticket, so a new order makes him sweat","keywordsRequired":["overfit","overfits","overfitting","memorize","memorizes","memorized","memorise","memorised","co-adaptation","co-adapt"],"keywordsForbidden":["context","everything at once","process"],"tracks":["T1","T2","T5"],"isNew":false},
  {"id":"sign","name":"A wall sign","meaning":"a hyperparameter: a setting people choose before training or sampling, never learned (learning rate, lambda, temperature, dropout rate, train or eval mode)","keywordsRequired":["hyperparameter","hyperparameters","setting","settings","lambda","alpha","learning rate","temperature","rate","mode","beta","rank"],"keywordsForbidden":["weights","coefficients","gradient","penalty rule","system prompt"],"tracks":["T1","T2","T3","T5"],"isNew":false},
  {"id":"kitchen-scale","name":"The kitchen scale","meaning":"normalization: weighs a batch or a row, then rescales every portion to a standard mean and spread, keeping the statistics for later","keywordsRequired":["normalization","normalisation","normalize","normalizes","normalise","norm","scaler","standardize","standardise","statistics","mean and variance","mean and standard deviation"],"keywordsForbidden":["gradient","loss","weights","gamma","beta"],"tracks":["T1","T2","T3"],"isNew":true},
  {"id":"ingredient-bin","name":"An ingredient bin","meaning":"a class or a cluster: one labelled group that items get sorted into","keywordsRequired":["class","classes","cluster","clusters","category","group","groups"],"keywordsForbidden":["scope","permission","permissions","vocabulary","files"],"tracks":["T1","T2"],"isNew":false},
  {"id":"camera","name":"The kitchen camera","meaning":"observability: the recorded log of every step (training metrics over time, agent traces, GPU monitors)","keywordsRequired":["log","logs","logged","logging","trace","traces","tracing","observability","telemetry","monitor","monitoring","nvidia-smi","record","recorded"],"keywordsForbidden":["gradient","cache","test set"],"tracks":["T2","T9"],"isNew":false},
  {"id":"flour-explosion","name":"A flour explosion","meaning":"noise: random flour thrown over the data (the noise diffusion adds and learns to remove, the random input a GAN starts from)","keywordsRequired":["noise","noisy","random","gaussian","corrupt","corrupted","corruption"],"keywordsForbidden":["conflict","race","clobber"],"tracks":["T4"],"isNew":false},
  {"id":"rush","name":"Rush hour","meaning":"serving load: many requests arriving at once, all sharing the oven","keywordsRequired":["requests","load","traffic","concurrent","concurrency","batching","throughput"],"keywordsForbidden":["training data","dataset"],"tracks":["T7"],"isNew":false},
  {"id":"supplier-truck","name":"The supplier truck","meaning":"a tool call: the agent asks an outside service to do a job and waits for the delivery to come back","keywordsRequired":["tool","tools","tool call","function call","function calling","api call","external"],"keywordsForbidden":["dependency","dependencies","package","upstream"],"tracks":["T8"],"isNew":false},
  {"id":"driver","name":"The Delivery Driver","meaning":"the protocol: carries messages between the model, its tools, other agents and the user (streaming, MCP, agent to agent)","keywordsRequired":["protocol","protocols","mcp","a2a","stream","streaming","streams","transport","message","messages"],"keywordsForbidden":["cdn","network latency"],"tracks":["T7","T8"],"isNew":false},
  {"id":"back-door","name":"The back door","meaning":"prompt injection or a jailbreak: a way round the guardrails","keywordsRequired":["injection","jailbreak","jailbreaks","attack","attacks","bypass","exploit"],"keywordsForbidden":["shortcut that skips review","direct push","hotfix"],"tracks":["T8"],"isNew":false},
  {"id":"pantry","name":"The pantry","meaning":"raw data: unprepared ingredients before any prep (a raw corpus, raw documents, raw columns)","keywordsRequired":["raw","corpus","documents","unprocessed","source data"],"keywordsForbidden":["dependency","dependencies","package","vector","registry"],"tracks":["T1","T5","T6"],"isNew":false},
  {"id":"pizza-box","name":"A pizza box","meaning":"a packaged model file: the weights sealed in a portable format (GGUF, safetensors, a checkpoint)","keywordsRequired":["gguf","file","format","safetensors","checkpoint","packaged","package"],"keywordsForbidden":["container image","docker","response"],"tracks":["T7"],"isNew":false},
  {"id":"bell","name":"The bell","meaning":"the activation function: the nonlinear rule that turns each neuron's sum into what it passes on (ReLU, sigmoid, GELU)","keywordsRequired":["activation","relu","sigmoid","gelu","swiglu","tanh","fires","fire"],"keywordsForbidden":["trigger","event","pull request","guardrail"],"tracks":["T1","T2","T3"],"isNew":false}
]
```

How to use it:

- **Matching rule:** lowercase text, whole word or exact phrase. An entity not
  in this list may not appear in an ML cast mapping.

- **The bell entry was edited by hand after the test run.** Its old wording said
  "fires when high enough", which is wrong for ReLU and GELU. The new text still
  contains its required keyword and no forbidden one, but rerun the self test
  once the file exists.

- **New ids** also need world.json entries and captionKeywords. The existing
  captionKeywords are software words (camera: "audit"), so ML captions will need
  ML words added.

## 5. Art list (house style: person() body, one hat, one held prop, palette only)

The 10 new drawings:

- **nonna:** steel grey bun on top of the head, round wire glasses like the
  inspector's, basil cardigan as the shirt. Right hand raised in a pinch with
  three tiny white grains falling; a pencil in the left hand.

- **saucier:** short toque(10), white shirt, sauce apron. A long steel ladle
  reaching over three small pots in a row at the bottom, each with a tiny label
  line; pupils glance sideways.

- **cashier:** git blue visor cap, cream shirt, standing behind a wood till with
  a steel keypad grid. A white receipt strip curls out of the top, carrying
  three numbered lines.

- **waiter:** slicked charcoal hair, charcoal waistcoat over a white shirt,
  sauce bow tie, white towel over one forearm. Holds up a small notepad marked
  with one dough coin.

- **fortune-teller:** sauce headscarf with small dough coin dots along the hem,
  basil hachure shawl. A big ghost colored crystal ball on a wood stand in
  front, with a tiny pizza inside the ball.

- **food-truck:** small boxy dough truck in side view, serving hatch with a
  striped sauce and cream awning, a tiny chimney, a pizza disc sign on the roof,
  two charcoal wheels. A small cook head shows in the hatch.

- **topping:** one big sauce pepperoni disc with three darker charcoal dots, and
  a tiny white tag on a string carrying a number (the token id).

- **flavor-map:** cream framed chart with two faint axes. A cluster of sauce
  dots, a cluster of basil dots, and one dough triangle (pineapple) alone in the
  far corner.

- **tip-jar:** ghost glass jar half full of dough coins, a white paper label
  reading TIPS, one coin dropping in from above.

- **kitchen-scale:** steel platform scale with a round white dial and a sauce
  needle, a dough ball sitting on the plate.

**5b. Gag rewrites for existing entities on ML sheets.** These replace gags that
point at the software meaning:

- **sal:** "He made every step, so he walks them all back when a complaint
  lands."

- **inspector:** "Scores every pizza against the order. Writes one number. Never
  smiles."

- **apron:** "Gino owns nine. Swapping one takes ten seconds."
- **timer:** "One tick, one taste, one pinch."
- **wall-chart:** "Every recipe line, its share of blame, and which way to turn
  it."

- **fridge:** "Shelved by flavor, not by name."
- **station:** "Each topping is prepped alone. No peeking at the next station."
- **ingredient-bin:** "Every ticket lands in exactly one bin."
- **supplier-truck:** "Phone the order in, wait at the door, check what actually
  arrived."

- **frazzled:** "Knows all 500 past tickets by heart. Ticket 501 makes him
  sweat."

## 6. Course structure

Seasons follow the upstream day order exactly: 92 episodes. The revision days
become the season finale galleries.

**Loglines are story drafts, not facts.** Each ticket's verified facts override
them. Episodes marked "(verify)" are ones where I have no verified source.

**Recap rules.**

- Each episode's recap is the line the NEXT episode's intro quotes after "Last
  time,".

- One sentence, at most 100 characters, naming at most two cast members, each
  with its meaning.

- State the takeaway, never "as we saw".
- A season opener uses "Last season," plus the previous season's outcome line.
- S1E1 has no previously sentence.

**S1 "Gino learns a recipe" (T1, days 1 to 9).**

- **Premise:** Gino stops writing recipes by hand. He learns one from the rail
  of rated tickets, and the inspector grades it on sealed walk in tickets before
  opening night.

- **Thread:** opening night countdown. Each episode adds one tool to the recipe;
  the frazzled cook is the cautionary tale; the walk in score is the stake.

- **Outcome line:** "Gino learned recipes from rated tickets and kept them
  honest."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 1 | Machine learning | Gino learns a recipe from rated tickets; sealed walk in tickets keep him honest. | Gino, the model, learned from rated tickets and was scored on sealed ones. |
| 2 | Supervised vs unsupervised | Half the tickets carry ratings, half are blank: learn the answers, or sort into bins. | Rated tickets teach answers; blank tickets can only be sorted into bins. |
| 3 | Linear vs logistic | One pizza is a number, the other a probability pie: price or yes or no. | Linear predicts a number; logistic slices a probability pie. |
| 4 | Feature engineering | Raw pantry goods meet the kitchen scale and the menu board before Gino sees them. | The kitchen scale learns its numbers from training tickets and reuses them on new orders. |
| 5 | L1 and L2 loss | The inspector chooses: charge the gap, or the gap squared. | The inspector, the loss, charges the gap (L1) or its square (L2). |
| 6 | Regularization | The frazzled cook memorized the rail; a sign taxes fussy recipes. | A penalty on complexity stops the recipe memorizing the rail. |
| 7 | Bias in neural networks | A row of juniors weigh inputs; each needs its own fixed nudge in the book. | Each junior, a neuron, weighs inputs and adds its bias before the bell. |
| 8 | How PyTorch works | Bake, score, trace, pinch, wipe: the loop that learns. | Each round Gino bakes, the inspector scores, Sal traces, Nonna pinches. |
| 9 | RNN | Toppings arrive in order; Gino carries a flavor summary from one to the next. | An RNN reads one topping at a time, carrying a hidden summary. |

**S2 "Inside the tasting loop" (T2, days 11 to 17).**

- **Premise:** the recipe is now a deep stack of juniors. This season opens the
  loop itself: how blame flows, how steps are sized, what keeps training stable,
  and the ovens that make it fast.

- **Thread:** Nonna's pinch, from one knob in E1 to millions turned at once in
  the oven by E7.

- **Outcome line:** "the kitchen learned how one training step really works, and
  on what hardware."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 11 | Gradient descent | Nonna turns one knob a pinch at a time, downhill on the inspector's score. | Nonna, the optimizer, steps each parameter against its gradient. |
| 12 | Backpropagation | Sal walks the recipe backward, layer by layer, filling the blame chart. | Sal, backprop, uses the chain rule to fill every gradient. |
| 13 | Cross entropy loss | Gino serves a probability pie; the inspector charges most when the true slice was tiny. | Cross entropy charges most for low probability on the true class. |
| 14 | Dropout | Random juniors go home each order, so nobody leans on a neighbour. | Dropout benches random neurons in training only. |
| 15 | Batch vs layer norm | The kitchen scale weighs across the batch, or across each row. | Batch norm measures across the batch; layer norm across each row. |
| 16 | GPUs | One oven runs thousands of tiny sums at once, if the data is already inside. | A GPU runs many sums in parallel on data in its own memory. |
| 17 | TPUs | An oven built for one job: matrix math. | A TPU is hardware built around the matrix math networks need. |

**S3 "The kitchen learns to talk" (T3, days 19 to 32).**

- **Premise:** orders now arrive as words and replies leave as words. Carla
  rings the words up as toppings, Rosa blends across the counter, and Gino
  writes the reply one topping at a time.

- **Thread:** building the line. Each episode adds one part; E13 shows the whole
  line and E14 adds specialists.

- **Outcome line:** "the kitchen learned to read and write text, one topping at
  a time."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 19 | Tokenization (BPE) | Carla rings any word up as menu numbers, splitting odd words into known pieces. | Carla, the tokenizer, turns text into token ids from a fixed menu. |
| 20 | Next token prediction | Gino adds one topping at a time, each picked from a pie built from all before. | The model predicts the next token from those so far, then repeats. |
| 21 | Self attention | Rosa blends a little of every topping on the counter into each one. | Rosa, attention, mixes every token into each token. |
| 22 | Q, K and V | Each topping carries a question, a label and a filling. | Queries match keys to decide how much of each value to blend. |
| 23 | Root dk scaling | Big scores make Rosa grab one pot every time; dividing by root dk calms her. | Dividing scores by root dk keeps the softmax from going all or nothing. |
| 24 | Causal masking | A cover hides toppings not yet placed. | Causal masking stops each token seeing later tokens. |
| 25 | Multi head attention | Several Rosas, each with a different question, then their blends are joined. | Multi head attention runs several heads in parallel and joins them. |
| 26 | Cross attention | Rosa reads a second counter: questions from here, labels and fillings from there. | Cross attention takes queries from one sequence, keys and values from another. |
| 27 | Grouped query attention | Several Rosas share one drawer slot of labels and fillings. | GQA shares key and value heads across query heads, shrinking the cache. |
| 28 | RoPE | Each topping's question and label are turned by an angle set by its place. | RoPE rotates queries and keys by position. |
| 29 | Feed forward networks | After the blend, each topping visits its own prep station alone. | The feed forward block works on each token alone. |
| 30 | RMSNorm | A lighter kitchen scale: rescale by size, skip the centring. | RMSNorm rescales by root mean square, no mean subtraction. |
| 31 | Transformer architecture | Carla, Rosa, the stations and the scale, stacked: the whole line. | A transformer stacks attention and feed forward blocks with norms. |
| 32 | Mixture of experts | The manager sends each topping to a few of many specialist stations. | The router, the manager, sends each token to a few experts. |

**S4 "Pizzas from flour" (T4, days 34 to 42).**

- **Premise:** no ticket asks for these pizzas; the kitchen invents them. Each
  family turns noise or a point on the flavor map into something new.

- **Thread:** from flour to feast, ending with one kitchen that reads photos and
  words.

- **Outcome line:** "the kitchen learned to make new things from noise and
  maps."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 34 | Diffusion | Flour buries a pizza step by step; Gino learns to brush it off a little at a time. | Diffusion learns to remove noise one step at a time. |
| 35 | Diffusion language models | Gino fills masked toppings across the whole row over several passes. | Diffusion LMs fill masked tokens over several passes, not left to right. |
| 36 | GANs | Gino forges pizzas from flour; the head chef spots fakes; both improve. | A generator fools a discriminator, the judge, and both get better. |
| 37 | VAEs | Squeeze a pizza to a flavor map point, rebuild it, then sample new points. | A VAE encodes to a latent, decodes back, and samples new latents. |
| 38 | Contrastive learning | Two photos of one pizza land close; different pizzas are pushed apart. | Contrastive learning pulls matching pairs together on the map. |
| 39 | JEPA | Predict where the hidden half lands on the flavor map, not every crumb. | JEPA predicts in embedding space, not pixels. |
| 40 | World models | Gino imagines the kitchen after an action before taking it. | A world model predicts what happens next after an action. |
| 41 | Vision transformer | Carla cuts a photo into patches, each treated as a topping. | ViT turns image patches into tokens for a transformer. |
| 42 | Multimodal AI | Words, photos and sounds land on one shared flavor map. | Multimodal models put different inputs into one shared space. |

**S5 "The house taste" (T5, days 44 to 51).**

- **Premise:** a franchise base arrives knowing generic pizza. The shop teaches
  it the house taste with tips, customer picks and aprons, without drifting too
  far from the franchise book.

- **Thread:** tips versus the franchise book. Every method chases more tips
  while staying close to the frozen copy.

- **Outcome line:** "the base learned the house taste without losing the
  franchise book."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 44 | Reinforcement learning | Gino tries, the tip jar answers, and he shifts toward bigger tips. | In RL the policy learns from rewards, the tip jar. |
| 45 | RLHF | Customers pick between two pizzas; Vito learns their taste; Gino chases Vito's tips. | RLHF trains a reward model, Vito, on human picks, then optimizes against it. |
| 46 | PPO | Zola forecasts the tip from a half made pizza; Gino's changes are clipped small. | PPO uses a value model and clips each update. |
| 47 | DPO | Skip Vito: learn straight from chosen and rejected pairs, against the franchise copy. | DPO learns from preference pairs with no reward model. |
| 48 | GRPO | Bake a group for one order and score each against the group average; Zola is let go. | GRPO compares a group of answers instead of using a value model. |
| 49 | LoRA | Freeze the franchise book; learn a small swappable apron. | LoRA trains a small adapter over frozen weights. |
| 50 | Knowledge distillation | Gino teaches Piccolo by showing his full probability pies. | Distillation trains a small student on a teacher's outputs. |
| 51 | Continual learning | Learn the new menu without forgetting the old one. | Continual learning adds skills without erasing old ones. |

**S6 "The flavor fridge" (T6, days 53 to 58).**

- **Premise:** the counter cannot hold everything the shop knows. The kitchen
  builds a fridge shelved by flavor so the porter can bring the right items for
  each order.

- **Thread:** the porter's trolley gets smarter: find, find fast, rank, reuse,
  follow links.

- **Outcome line:** "the porter learned to fetch the right items from the flavor
  fridge."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 53 | Embeddings | Every item gets a spot on the flavor map; similar items sit close. | An embedding places items so similar ones sit close. |
| 54 | Vector databases | The fridge shelves every map point so neighbours are found quickly. | A vector store, the fridge, finds nearest embeddings. |
| 55 | ANN search | The porter checks only the likely shelves: fast and nearly always right. | ANN search trades a little accuracy for speed. |
| 56 | Rerankers | The porter brings fifty; the head chef tastes each against the order and keeps five. | A reranker, the judge, rescores retrieved items against the query. |
| 57 | Embedding cache | Seen this text before? Take its map point from the drawer. | An embedding cache skips recomputing known embeddings. |
| 58 | GraphRAG | The fridge also records which ingredients connect, so the porter follows links. | GraphRAG retrieves through a graph of linked facts. |

**S7 "Friday rush" (T7, days 60 to 72).**

- **Premise:** the recipe is fixed; now serve thousands of orders fast and cheap
  on a few ovens.

- **Thread:** the rush grows each episode, and each trick buys back oven time or
  drawer space.

- **Outcome line:** "the kitchen learned to serve the rush fast and cheap."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 60 | Prefill vs decode | Reading the order is one big pass; writing the reply is one topping at a time. | Prefill reads the prompt in one pass; decode writes one token at a time. |
| 61 | KV cache | Keep each topping's label and filling in the drawer. | The KV cache, the stash drawer, saves keys and values for reuse. |
| 62 | Paged attention | The drawer is split into small pages handed out on demand. | Paged attention stores the KV cache in small pages. |
| 63 | Flash attention | Rosa works in small tiles on the oven's fast shelf. | Flash attention tiles the work to stay in fast memory. |
| 64 | Continuous batching | New orders join the oven the moment a slot frees. | Continuous batching swaps requests in at every step. |
| 65 | Speculative decoding | Piccolo guesses the next few toppings; Gino checks them in one pass. | A draft model guesses ahead; the big model verifies. |
| 66 | Prompt caching | Same opening for every order? Keep its drawer for the next customer. | Prompt caching reuses the cache for a shared prefix. |
| 67 | Token streaming | The driver brings each topping as it lands. | Streaming sends tokens as they are made. |
| 68 | Inference optimization | The season's tricks side by side, each with its problem. | Each serving trick fixes one named bottleneck. |
| 69 | vLLM | A serving kitchen built around the paged drawer. | vLLM serves models with paged attention. |
| 70 | SGLang | A serving kitchen that shares drawer prefixes across orders (verify). | SGLang reuses shared prefixes across requests (verify). |
| 71 | GGUF | The recipe book in shorthand, sealed in one box that runs anywhere. | GGUF packs quantized weights in one portable file. |
| 72 | LLM routing | The manager sends easy orders to Piccolo, hard ones to Gino. | A router sends each request to the cheapest model that can handle it. |

**S8 "The robot night shift" (T8, days 74 to 89).**

- **Premise:** the robot runs whole jobs alone. It plans, calls suppliers,
  remembers and works with other robots, while the expeditor keeps it safe.

- **Thread:** one robot grows into a crew, then the frameworks that wire the
  crew together.

- **Outcome line:** "one robot grew into a safe, coordinated crew."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 74 | AI agents | The robot takes a whole job, not one step. | An agent, the robot, runs a model in a loop with tools. |
| 75 | Function calling | The robot writes a supplier order; the kitchen phones it in. | The model writes a structured call; the app runs the tool. |
| 76 | Agent loop | Think, act, look, repeat until done. | The agent loop repeats think, act, observe. |
| 77 | Agent memory | The counter for now, the fridge for later. | Short term memory is the context; long term lives in a store. |
| 78 | Context engineering | Choose what goes on the counter; noise on it ruins the dish. | Context engineering picks what the model sees. |
| 79 | ReAct | The robot writes a thought, acts, reads the result. | ReAct interleaves reasoning with actions. |
| 80 | Reflection | The robot tastes its own pizza and redoes it. | Reflection critiques and revises its own output. |
| 81 | Plan and execute | Write the whole plan first, then cook it step by step. | Plan and execute plans up front, then runs the steps. |
| 82 | Agentic RAG | The robot decides when to send the porter, and for what. | Agentic RAG lets the agent drive retrieval. |
| 83 | Multi agent systems | Several robots, each with a speciality. | Multi agent systems split work across agents. |
| 84 | Subagents | The robot hands a side job to a helper with its own clean counter. | A subagent works in its own context and reports back. |
| 85 | Agent communication | The driver carries messages between kitchens in an agreed format. | Agents talk through shared protocols. |
| 86 | AI orchestration | The manager assigns robots and joins their results. | An orchestrator routes work and merges results. |
| 87 | Computer use agents | The robot works the till and screen like a person. | Computer use agents act through screen, mouse and keys. |
| 88 | LangChain | Prewired kitchen parts snapped into a chain. | LangChain chains model calls and tools. |
| 89 | LangGraph | The kitchen as a map of stations with loops and shared state. | LangGraph runs agents as a graph with state. |

**S9 "Inspection week" (T9, days 90 to 99).**

- **Premise:** the critics arrive. Is the food good, did the robots do the job,
  can we see what happened, and what do the next kitchens look like?

- **Thread:** the report card fills in one row per episode.
- **Outcome line:** "the course ends with a graded, observable kitchen."

| Day | Episode | Logline | Recap |
| --- | --- | --- | --- |
| 90 | LLM evaluation | Sealed tickets and the inspector's formulas grade the kitchen. | LLM evaluation scores outputs on held out tests. |
| 91 | LLM as a judge | The head chef grades open ended dishes against a rubric. | A judge model grades outputs against a rubric. |
| 92 | Agent evaluation | Grade the robot's whole shift, not just the last plate. | Agent evaluation checks the steps and the outcome. |
| 93 | Agent observability | The camera records every step so failures can be traced. | Observability, the camera, traces every agent step. |
| 94 | Harness engineering | The kit around the robot decides how well it cooks (verify). | The harness around a model shapes its results (verify). |
| 95 | Small language models | Piccolo, alone, on your street. | SLMs trade some ability for cost and speed. |
| 96 | Large reasoning models | Gino thinks longer before plating, trained for tips. | Reasoning models spend more compute thinking before answering. |
| 97 | Recursive language models | Gino hands slices of a huge order back to himself (verify). | (verify) |
| 98 | DeepSeek V4 | A tour of a real kitchen through this course's cast (from ticket facts). | (from ticket facts) |
| 99 | Sakana Fugu | A tour of a real kitchen through this course's cast (from ticket facts). | (from ticket facts) |

The catalog's proposed additions would slot in by topic if approved: overfitting
after day 6, decoding strategies after day 20, and so on.

## 7. How the drafter uses it

**Intro.** The existing check (introErrors in engine/render/story-lib.mjs)
requires 2 or 3 sentences, 120 to 360 characters, ASCII, ending with a full
stop. The intro becomes three sentences:

1. The season line, at most 110 characters.
2. "Last time, " plus the previous episode's recap, at most 111 characters. A
   season opener uses "Last season, " plus the outcome line; S1E1 drops this
   sentence.

3. This episode's logline turned into the stake and "tonight you learn", at most
   130 characters.

The hook must not repeat the logline; the draft rule already forbids the intro
repeating the hook.

**Proposed data file.** engine/world/course.json, holding seasons with id,
track, title, premise, premiseLine, thread, outcomeLine, and episodes with day,
slug, title, logline and recap. Tickets cite their episode id.

**"Next episode" line: no slot exists today.** I checked
engine/schemas/story-schema.json: its fields are title, hook, intro, style,
cast, beats, rememberAs, tip, warning, practice and lifecycle, and the thread's
expected slide ids end at practice (engine/render/render-story.mjs). It needs
engine work:

- a new optional `nextEpisode` string (at most 100 characters) in the schema;
- rendering as the last line of the practice slide, plus alt text;
- a check that it equals "Next episode: " plus the next episode's title and
  logline from course.json. A season finale uses "Next season: " plus the season
  title and premise line; day 99 uses "Course complete."

**Cold readers.** The cast slide carries each meaning (the bible keyword check
runs on the cast "as" text), and the recap names each character with its
meaning. A reader landing on X needs nothing else.

**Decisions for the founder.**

- 6 new characters plus 4 new props means 10 new drawings.
- All 11 approved sheets need a cast swap or redraft, and an intro rewrite.
- DeepSeek V4, Sakana Fugu and recursive LMs have no verified loglines yet.
