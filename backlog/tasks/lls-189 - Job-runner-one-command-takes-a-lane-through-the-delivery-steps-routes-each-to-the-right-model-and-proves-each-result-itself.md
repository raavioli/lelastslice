---
id: LLS-189
title: >-
  Job runner: one command takes a lane through the delivery steps, routes each
  to the right model and proves each result itself
status: To Do
assignee: []
created_date: '2026-12-30T04:47:55Z'
updated_date: '2026-12-30T04:53:21Z'
labels:
  - tooling
  - packages
dependencies: []
type: epic
ordinal: 207000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
One command that takes a ticket's lane through the delivery steps (write spec, write ticket, build test first, review, cross family review, ci-local, report), gives each step to the model that fits it, and proves each result from exit codes and git instead of from what a model says.

Status: a proposal for the founder's plan gate. Nothing is built. Subtask 1 has full detail; the others hold intent and criteria only.

## Why

Three gaps in what exists today, read on main 5d0091c:

1. Evidence is a model's word. `lane-continue.js` cannot run commands, so its own header says the red on base exit codes "are reported by an agent".
2. An interrupted run is hard to pick up. A workflow run id resumes only in the session that launched it (`lane-record.mjs`), and `run-agent.sh` has no timeout.
3. Routing lives in heads. The tiers of decision-46, and the rule that a cross reviewer comes from another family, are applied by hand on each call, and the ledger decision-46 asks for has no writer.

## Recommendation

A small TypeScript package, `packages/runner`, run by Node like `packages/course-format`. It is a plain state machine with no model inside it. It starts processes, reads exit codes, hashes the working tree and writes records. It wraps the scripts we have and moves off them one at a time.

What it gives up:

- a new package to own, and two ways to run a lane until subtask 5 retires `lane-continue.js`;
- Linux only, because finding stray processes reads `/proc`;
- no dollar figure for Cursor runs: its answer carries tokens and no cost;
- less freedom than an agent leading the run: a step not in its list is done by hand, as now.

It is the wrong choice if lanes are mostly short single builds that one session watches to the end. Then options 2 or 3 below are cheaper.

Options:

1. This package, in slices (recommended).
2. Extend `run-agent.sh` with timeouts and a ledger, and leave `lane-continue.js` alone. Cheapest. Exit codes stay reported by a model.
3. Build nothing and keep routing by hand.

## What exists, and what happens to it

| Today | In the runner |
| --- | --- |
| `.claude/bin/run-agent.sh` | wrapped: the only way to start Claude Code or Cursor in subtask 1. It keeps its refusals, rules block and lane lock |
| `.claude/bin/lane-lock.sh` | reused. `run-agent.sh` and `ci-local` take the lock themselves, so the runner never takes it around them |
| `.claude/bin/cursor-models.sh` | reused: its cache says which Cursor models work this week |
| `.claude/skills/ci-local/ci-local.sh` | wrapped: its exit code is the verdict |
| `.claude/workflows/rules.md` | reused through `run-agent.sh`, which reads it from main |
| `.claude/workflows/snapshot.sh` | reused before every writing step, from subtask 2 |
| `.claude/workflows/lane-continue.js` | replaced in subtask 5, once one ticket has gone through both |
| `.claude/workflows/bin/lane-record.mjs` | replaced for runner jobs by the job record |

LLS-165 adds Antigravity and OpenCode to `run-agent.sh`; when it lands the runner gains them with a route line. LLS-186.1 is a different thing: it starts long jobs on another machine.

## Rules the runner enforces

1. **Routing.** `routes.json`, committed, lists for each step the model whose strengths fit it, with the reason in words, then the next tier up. The runner moves up one tier only after a recorded failure on the same brief (decision-46). A usage limit, a timeout or a cancel is not a failure and never moves it up.
2. **Families.** Every model id maps to one family; an unknown id is refused. The cross family reviewer may not share a family with anyone who drafted, built, fixed or first reviewed the change (decision-32). Today that leaves Grok as the one cross reviewer, so the runner never routes a build to Grok, and it refuses a job with a Grok author by name instead of skipping the review.
3. **Founder gates.** The runner has no command to commit, push, merge, open a pull request or record an approval. It ends at `needs founder`. A building step starts only when the ticket on `origin/main` is In Progress and holds a plan. Approval is read from the board, never from a job file or a model.
4. **Gate breach.** HEAD, the branch and the index are read before and after every step. If a model moved any of them, the step fails and the job stops.
5. **Isolation.** A step runs only in a linked worktree of this repo, under the lane lock when it writes.
6. **Evidence.** A verdict comes from an exit code, a tree hash or a diff that the runner took itself. A reviewer's opinion is stored and shown as `reviewer says`, never as proof.
7. **Processes.** Each step gets its own process group, a time limit and a marker in its environment. After a stop, the runner looks for that marker in `/proc`, stops what is left by pid, and fails the step if it found any. Never a kill by name pattern (LLS-172).
8. **Records.** One folder per job in the clone's shared git folder, where the Cursor model cache already lives, away from the lane and scratch folders agents work in. This stops accidents and false claims, not a hostile agent: a Claude step with a shell runs as the same user and could write there. Each step holds the model asked for, the model reported, times, exit code, tree before and after, tokens and cost. Unknown is `null`, never 0.
9. **Interrupted work.** A job whose runner died is found by pid and start time. `resume` reruns the unfinished step and keeps the finished ones, but only if the tree still matches the record.

## Vendors

| Vendor | Route | Permissions | Sign in |
| --- | --- | --- | --- |
| Claude | `run-agent.sh` first. From subtask 2 the Agent SDK, for typed results, cancelling and limit events | reviewer: no Edit or Write. SDK: `dontAsk`, a named tool list, sandbox on, project settings loaded so our hooks still run | its own stored sign in |
| Cursor: Composer to build, Grok to review | `run-agent.sh --runtime cursor` | `--mode ask` for readers, `--sandbox enabled` for all, never `--force` | its own stored sign in |
| Gemini direct | Google Gen AI SDK, text in and text out, no tools (subtask 4) | cannot touch files | needs a paid API key: founder decision (decision-58) |
| Ollama | local HTTP, text only (subtask 3) | cannot touch files | none; loopback address only |

**Position on Gemini:** no Gemini route works on the present accounts unless the founder decides to pay (decision-58). Measured on 2026-12-30: the gemini CLI refused a personal Google sign in (exit 1), and `cursor-agent` with `gemini-4-argon-high` exited 1 with "not included in your weekly usage. Buy credits or switch to a Grok model to continue". The other Gemini ids were not called, because a call could spend money. The Gen AI SDK needs a key.

So the second review family beside Claude is Grok, through Cursor. What that gives up: a third view on a change, a fallback when the Cursor allowance runs out (the job then pauses), and Grok as a builder, although decision-46 lists it as one.

**Position on the pins:** each SDK is pinned to an exact version in the slice that first calls it, not before. A pinned package nobody calls is still installed on every CI run, and the Claude one brings a 326 MB binary (npm, unpacked, linux-x64).

**Credentials.** The runner never reads, asks for or stores one. A step gets a short list of environment names (HOME, PATH, LANG, TERM, TMPDIR, USER and the XDG ones). Everything else is dropped, API keys included, so a stray key cannot switch a run to paid use.

**What text may go where.** This repo is public.

- Claude and Cursor: tracked files, and the lane's own diff.
- Gemini direct: the same, on a paid key only. Google's terms say unpaid content is used to improve its products and may be read by people.
- Ollama: anything in the lane, if the model runs locally. Names tagged `cloud` are refused, because Ollama forwards those to its own servers.
- Nobody: files git ignores, `media/`, `.env`, session memory, private agent config, learner data, other repos.

The runner enforces this on the text it sends. It cannot fully stop an agent with a read tool from opening another file; that rests on each vendor's sandbox.

## Slices

1. Read only steps: ci-local, review, cross family review, report. No new SDK.
2. Build test first, with escalation, on the Claude Agent SDK (pinned here) and Cursor.
3. Ollama for small text jobs.
4. Gemini through the Google Gen AI SDK (pinned here). Not built unless the founder chooses to pay (decision-58).
5. Write spec and write ticket steps, then retire `lane-continue.js`.

## Testing strategy

| Layer | What | Where it runs |
| --- | --- | --- |
| Unit | state machine, routing, families, records. A fake for each vendor: stand in programs on PATH for the CLIs, an injected function for the SDKs, a loopback server for Ollama. Network calls throw | CI and ci-local |
| Contract | each adapter reads one recorded real answer, one recorded failure and one broken answer. Ids are replaced; the tool version and date sit beside it | CI and ci-local |
| Controls | every rule line is tagged `// rule:`; break it, see its own test fail, restore | in the lane; `rule-control.mjs lint` in CI |
| Live smoke | one per vendor, asks for one word, checks the answer still has the recorded shape | by hand, opt in with `RUNNER_LIVE=<vendor>`; refused when `CI` is set |

## Out of scope

Committing, pushing, pull requests, merging. Starting hosted CI. Story, maths and course content steps. More than one lane per job. Scheduling, a web page, macOS. Running on another machine. Buying credits or keys.

## To decide at the plan gate

The founder's answers go in decision-58, which holds the options and what each gives up.

1. Build this at all? Recommendation: slice 1 only, then decide after three real tickets.
2. Pay for a Gemini route, as Cursor credits or an API key? Recommendation: no, not now.
3. Is it fine to drive Claude from the runner on the founder's own subscription? Anthropic's page says plan limits assume ordinary, individual use of Claude Code and the Agent SDK, and that developers building products should use an API key. A personal tool on one's own account reads as the first case. That is inference, not a ruling.

## Facts, checked 2026-12-30

- `@anthropic-ai/claude-agent-sdk` 0.3.358, TypeScript, Node 18.14 or later, "SEE LICENSE IN README.md", under Anthropic's legal agreements (npm). Peers: zod 4, `@anthropic-ai/sdk`, `@modelcontextprotocol/sdk`. It bundles the Claude Code of the same patch number, or takes `pathToClaudeCodeExecutable` (context7, code.claude.com agent-sdk).
- Its options include `permissionMode: dontAsk`, `sandbox`, `settingSources`, `abortController`, `maxTurns`, `maxBudgetUsd` and `outputFormat`; results carry tokens and an estimated cost, and a `rate_limit_event` carries the reset time (context7, same).
- For one's own subscription the docs name `CLAUDE_CODE_OAUTH_TOKEN`; third party products may not offer claude.ai login (context7, session-storage and quickstart; code.claude.com legal-and-compliance).
- `claude --bare`, which skips hooks, agents and the subscription sign in, "will become the default for `-p` in a future release" (code.claude.com headless). That would break `run-agent.sh`.
- `@google/genai` 3.12.0, TypeScript, Node 22 or later, Apache-2.0 (npm). It signs in with an API key, or with Google Cloud credentials on a billed project (context7, js-genai). Data use: aistudio.google.com/docs/terms.
- Cursor CLI 2026.12.29: one live call with `--output-format json` returned `session_id`, `is_error`, `duration_ms` and token counts, with no model name and no cost (measured). `--list-models` lists 25 Gemini ids (measured); being listed does not mean the plan includes it.
- Ollama 0.40.26 is installed with no model pulled (measured). `/api/chat` returns `prompt_eval_count` and `eval_count`, and accepts a JSON schema in `format` (context7, docs.ollama.com). It listens on 127.0.0.1:11434 by default and `OLLAMA_NO_CLOUD=1` turns its cloud off (context7, ollama/ollama).

## Not verified

1. Which family Composer is built on. Until known it counts as its own family, `cursor`, so a Composer build reviewed by Grok could share an ancestor, and Grok is the only cross reviewer.
2. What Cursor returns at a usage limit, and its exit code.
3. Whether Cursor's sandbox on Linux stops reads outside the worktree.
4. Whether the SDK's `agent` option picks up `.claude/agents` files by name. The docs say project settings load subagents, not that this option finds them.
5. Cursor's terms for scripted use and for keeping prompts. Its CLI documentation links now redirect to another site that does not cover this.
6. Whether pnpm can leave out the bundled Claude binary cleanly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder has answered the three questions in decision-58, before any code
- [ ] #2 One real ticket goes from an approved plan to needs founder through the runner, and every verdict in its report matches a rerun of the same command by hand
- [ ] #3 No commit, push, merge or approval can be made through the runner, shown by a control for each
- [ ] #4 A run stopped by a limit, a timeout, a cancel or a killed runner resumes without losing finished steps and leaves no process behind
- [ ] #5 lane-continue.js is retired, and routing, families and the ledger of decision-46 live in one place
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
