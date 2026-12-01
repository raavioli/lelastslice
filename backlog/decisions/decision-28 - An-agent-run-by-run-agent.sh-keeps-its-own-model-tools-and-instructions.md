---
id: decision-28
title: An agent run by run-agent.sh keeps its own model, tools and instructions
date: '2026-11-30T15:16:02Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-61 as first written dropped each agent's frontmatter and sent its body as the prompt. The first Opus and Cursor reviews (2026-11-30) found that this lost the agent's model and tool limits: lls-reviewer would run on the CLI default model instead of Opus, and with Edit and Write available although it disallows them. The founder direction of the same day says another runtime changes only the model, its parameters and its configuration. Asked by the platform session on 2026-11-30.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-11-30: on Claude Code, run-agent.sh runs `claude -p --agent AGENT`, so the agent keeps its own system prompt, tools and model (context7 /websites/code_claude, sub-agents); --model still overrides the model. Measured 2026-11-30: claude -p --agent lls-reviewer ran on claude-opus-5-5, its own model, and with --model haiku on claude-haiku-4-5-20251001. On the Cursor CLI, an agent whose frontmatter says it may not write (its disallowedTools names Edit or Write, or its tools line names neither) runs with --mode ask, the read only mode the Cursor reviews already use. An agent with permissionMode plan also runs with --mode ask; any other permissionMode, and any hooks key, is refused on both runtimes (fail closed: the script cannot tell what they allow or block; no current agent sets either; the founder may widen this later). The rules block is read from main, not from the worktree an agent may write. Built in LLS-61.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
A read only agent on Cursor cannot run commands, so a Cursor test runner is of little use. Acceptance criterion 3 of LLS-61 was rewritten to match.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Refuse every read only agent on Cursor. Keep the ticket as written and record the gap.
<!-- SECTION:ALTERNATIVES:END -->
