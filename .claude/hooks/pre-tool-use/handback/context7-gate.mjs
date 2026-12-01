// context7-gate: PreToolUse hook matched on SubagentHandback|StructuredOutput (LLS-65). It acts on the verdict that
// .claude/hooks/subagent-stop/library-facts.mjs only observed. CLAUDE.md says every claim about a library comes from
// context7 or the installed source; a builder that edited files importing packages and shows no successful context7
// query-docs call and no installed source read has its FIRST hand back denied, with a reason that names the packages and tells it to query
// context7 (resolve-library-id, then query-docs), label the facts in its report and take the delivery step again: hand
// back again for a SubagentHandback call, call StructuredOutput again for a StructuredOutput call.
// Evidence (decision-31, accepted by the founder 2026-12-01) is only the builder's own successful context7 query-docs call or
// its read of installed source (library-facts.mjs). A query-docs call whose result is not in the transcript yet (for example
// issued in the same message as the hand back) is not evidence: the builder is refused once and the next attempt sees the
// result. A Grep never counts (fail closed), and a node_modules path only
// inside a checkout of the repo. A context7 id cited in the brief, or in a file the brief names, is not
// evidence. The deny reason names the packages the edited files import.
//
// Why PreToolUse on SubagentHandback and not a SubagentStop block (context7 /websites/code_claude, hooks): since
// Claude Code v2.1.271 a subagent delivers its report through the SubagentHandback tool before it stops, so a
// SubagentStop block would come after the parent already holds the report. SubagentHandback exists only in auto mode
// (context7 /websites/code_claude, tools reference: provided only in auto mode, to subagents the Agent tool runs locally,
// other than forks), so outside auto mode a builder delivers at its stop and never calls it; the stop block of
// library-facts.mjs covers that run (a run that never hands back is blocked at stop, see Limits). A builder started by a workflow returns its result through StructuredOutput (83 of 111 workflow
// builder transcripts on disk end with a successful call), so that tool is gated too: the matcher is
// SubagentHandback|StructuredOutput, a list of exact tool names (context7 /websites/code_claude, hooks, matcher patterns;
// the StructuredOutput tool is a tool call like any other, context7 /websites/code_claude, agent-sdk structured outputs).
// A PreToolUse hook inside a subagent
// receives agent_id and agent_type, and denies a call by printing
// {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"..."}}
// on exit 0; the reason goes back to the agent as the tool result.
//
// Acts only for lls-implementer, lls-ui-builder and lls-story-drafter. Allows (prints nothing, exit 0) for any other
// agent type, for a clean verdict, for a run whose edits import no package, and for a SECOND hand back after one
// denial in the same run (SubagentHandback and StructuredOutput share one state): the denial is recorded per agent_id in
// <git common dir>/lls-context7-gate/<agent_id>.json (beside the SubagentStart baseline, which also deletes a stale one),
// and the later call is logged overridden. Every builder call the gate sees, allowed or denied, first leaves a "seen" mark
// in that file (before it measures), so the stop hook never blocks a run that already delivered; a mark is not a refusal,
// only a "denied" record (or the stop hook's "blocked") makes a later call the second one. The
// second call is still measured and its verdict logged, so the log shows whether the builder obeyed. It never traps a
// builder: stdin that is not JSON, no agent_id, no transcript, no baseline, an unreadable verdict, a state file or a log
// that cannot be written, a library-facts.mjs that fails to load (it is imported inside the try), or any exception
// allows the hand back and the log line says why.
//
// The measurement is evaluate() of library-facts.mjs (which reads the baseline and never deletes it, so the baseline stays
// for the SubagentStop observer, which still logs and deletes it). What counts as evidence is defined there: a
// successful query-docs call or a Read of installed source (a Grep does not count) (decision-31). A Read counts only once its result is back and shows content. The deny reason is
// reasonFor() of the same file, also the reason of the stop block. The subagent's transcript is input.agent_transcript_path
// when the input has one (SubagentStop does; a PreToolUse input is not documented to), else transcript_path when it already
// ends in /subagents/agent-<agent_id>.jsonl, else it is derived the documented way: the main session's transcript_path
// <dir>/<session>.jsonl and the subagent's <dir>/<session>/subagents/agent-<agent_id>.jsonl (context7 /websites/code_claude,
// SubagentStop example input). A workflow builder's transcript is one folder deeper, <dir>/<session>/subagents/workflows/
// <run id>/agent-<agent_id>.jsonl (measured on disk and in a live run on 2026-11-30, not documented): when the direct
// derived file does not exist, exactly one such file is used (rule: workflow-transcript); zero or several leave the run
// unreadable and the gate allows (rule: workflow-transcript-single). The log line then starts "the gate could not measure"
// and the log carries the path it read as "transcript". The delivery mark is written either way (never trap a builder).
//
// Limits, what is and is not covered:
//  - Covered: a builder that calls SubagentHandback (a run started by the Agent tool) or StructuredOutput (a workflow
//    builder). A builder that calls neither (a run that just stops) is blocked once, at stop, by the SubagentStop hook
//    library-facts.mjs, with the same reason text but the step "finish again" (the shared state file means a run is
//    refused once in total).
//  - A direct run that is resumed is refused once per leg: SubagentStart fires again on a resume and clears the state
//    file of the agent id (edit-baseline.mjs). Not changed. The stop hook counts a hand back of an earlier leg, since it
//    stays in the transcript (no stop block for the later leg).
//  - If pnpm's global virtual store is turned on (virtualStoreType: global, context7 /websites/pnpm_io), node_modules symlinks resolve
//    outside every checkout and no installed source read counts; this repo does not use it (pnpm-workspace.yaml, no .npmrc).
//  - Not covered: the same limits as the measurement (library-facts.mjs, Limits and Not covered): a gitignored edit, a Bash
//    read, a query-docs call or an installed source read about the wrong library (either counts for every package). A report handed back while the
//    subagent transcript's last turn is not flushed yet is measured without that turn (written asynchronously).
//  - Verified live on 2026-11-30. SubagentHandback path: a real lls-implementer's first hand back was denied (verdict flag,
//    package vitest), its second was allowed (overridden); the stop hook then logged handback true, blocked false, and the
//    gate state folder was empty afterwards. StructuredOutput path (a workflow builder, haiku), run (b): the PreToolUse hook DID
//    fire for StructuredOutput inside the workflow subagent (tool_name StructuredOutput, agent_type lls-implementer), but
//    the gate looked for <session>/subagents/agent-<id>.jsonl, the real transcript was
//    <session>/subagents/workflows/wf_<run>/agent-<id>.jsonl, so the verdict was unreadable ("the transcript file does not
//    exist"), the gate failed open and marked delivery, and the stop hook then allowed. That transcript path was the gap;
//    the workflow-transcript rule closes it. Run (c), the same day with that rule in: the first StructuredOutput call of a
//    workflow builder was DENIED (the reason reached the agent), the agent read vitest's installed package.json, and its
//    second StructuredOutput call was ALLOWED with a clean verdict. An unreadable run (several workflow transcripts, a
//    transcript not yet on disk) still fails open and still marks delivery, by the ticket's rule never to trap a builder.
//  - Not gated, not observed: a builder run as the TOP LEVEL session (claude -p --agent <builder>, for example the run-agent.sh
//    of LLS-61). PreToolUse there carries agent_type but no agent_id (context7 /websites/code_claude, common input fields:
//    agent_id is set where the hook fires inside a subagent; hooks reference, agent_type is present when the session uses
//    --agent or inside a subagent), so the gate allows it as "no usable agent_id"; SubagentStart and SubagentStop are
//    subagent events (context7 /websites/code_claude, hooks: SubagentStop runs when a subagent has finished), so there is no
//    baseline and no stop block. SubagentStop can still fire for the internal agents of such a session (prompt suggestions,
//    /btw side questions) with agent_type set to the session's --agent name (context7 /websites/code_claude, hooks,
//    SubagentStop input), so the observer may log a line for them: unreadable (no baseline), never a block. Not changed.
//  - The SubagentStart hook that writes the baseline is matched on lls-implementer|lls-ui-builder|lls-story-drafter, so
//    every gated builder has a baseline; the SubagentStop hook deletes the state file of a finished run.
//
// One JSON line per call goes to $CLAUDE_PROJECT_DIR/scratch/hooks/context7-gate.jsonl (gitignored).
// Registered in .claude/settings.json as a PreToolUse entry, matcher SubagentHandback|StructuredOutput.
// Test: bash .claude/hooks/pre-tool-use/handback/context7-gate.test.sh
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'

const BUILDERS = new Set(['lls-implementer', 'lls-ui-builder', 'lls-story-drafter'])
// The two tools through which a builder delivers its result: SubagentHandback (a run started by the Agent tool) and
// StructuredOutput (a run started by a workflow, which returns its result through it).
const GATED_TOOLS = new Set(['SubagentHandback', 'StructuredOutput'])
// The measurement module is loaded inside main's try, so a load failure is logged and allowed, never a crash.
const LIBRARY_FACTS = new URL('../../subagent-stop/library-facts.mjs', import.meta.url).href

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function stateFile(cwd, id) {
  const common = execFileSync('git', ['--no-optional-locks', '-C', cwd, 'rev-parse', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  return join(isAbsolute(common) ? common : resolve(cwd, common), 'lls-context7-gate', `${id}.json`) // rule: gate-state-per-agent
}

// Returns the deny reason, or null to allow; fills the log record either way.
async function decide(input, log) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return (log.reason = 'stdin is not a JSON object'), null
  log.agent_type = typeof input.agent_type === 'string' ? input.agent_type : ''
  log.agent_id = typeof input.agent_id === 'string' ? input.agent_id : ''
  log.tool_name = typeof input.tool_name === 'string' ? input.tool_name : ''
  if (!GATED_TOOLS.has(log.tool_name)) return (log.reason = 'not a gated tool'), null // rule: gated-tools-only
  if (!BUILDERS.has(log.agent_type)) return (log.reason = 'not a builder'), null // rule: builders-only
  if (!/^[A-Za-z0-9_.-]+$/.test(log.agent_id) || log.agent_id === '.' || log.agent_id === '..') return (log.reason = 'no usable agent_id'), null // rule: usable-agent-id
  const { evaluate, reasonFor, refusedBefore } = await import(LIBRARY_FACTS)
  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.env.CLAUDE_PROJECT_DIR || process.cwd()
  const state = stateFile(cwd, log.agent_id)
  const second = existsSync(state) && refusedBefore(state) // rule: refused-state-is-second
  // Mark the delivery before measuring: every builder call this gate sees leaves the state file, so the stop hook never
  // blocks a run that already delivered, even when the measurement below fails or the transcript's last line is not
  // written yet. The mark is not a refusal (refusedBefore reads the record).
  try {
    mkdirSync(join(state, '..'), { recursive: true })
    writeFileSync(state, `${JSON.stringify({ agent_id: log.agent_id, seen: new Date().toISOString() })}\n`, { flag: 'wx' }) // rule: gate-marks-delivery
  } catch {}
  let tp = input.agent_transcript_path
  const given = typeof tp === 'string' && tp !== ''
  const main = typeof input.transcript_path === 'string' ? input.transcript_path : ''
  const own = main.endsWith(`/subagents/agent-${log.agent_id}.jsonl`)
  if (!given && own) tp = main // rule: transcript-path-is-own
  let note = ''
  if (!given && !own && main.endsWith('.jsonl')) {
    const dir = `${main.slice(0, -'.jsonl'.length)}/subagents`
    tp = `${dir}/agent-${log.agent_id}.jsonl` // rule: derive-agent-transcript
    if (!existsSync(tp)) {
      // A workflow builder's transcript sits one folder deeper (measured live 2026-11-30): subagents/workflows/<run>/agent-<id>.jsonl.
      let hits = []
      try {
        hits = readdirSync(join(dir, 'workflows'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(dir, 'workflows', d.name, `agent-${log.agent_id}.jsonl`)).filter((f) => existsSync(f))
      } catch {}
      if (hits.length === 1) tp = hits[0] // rule: workflow-transcript
      else if (hits.length > 1) (tp = ''), (note = `${hits.length} workflow transcripts match agent-${log.agent_id}.jsonl, none is guessed`) // rule: workflow-transcript-single
    }
  }
  log.transcript = typeof tp === 'string' ? tp : ''
  const r = evaluate({ ...input, hook_event_name: 'SubagentStop' }, { transcript: tp })
  log.verdict = r.verdict
  log.packages = [...new Set(r.packages.map((p) => p.name))]
  log.evidence = r.evidence
  log.reason = r.reason
  // The gate marks delivery even when it could not read the run (never trap a builder); the log says so plainly.
  if (r.verdict === 'unreadable') log.reason = `the gate could not measure: ${note ? `${note}; ` : ''}${r.reason}`
  const noun = `${log.tool_name} call` // rule: second-call-reason-names-the-tool
  if (second) return (log.overridden = true), (log.reason = `a second ${noun} after one denial is allowed (measured: ${r.verdict})`), null // rule: one-denial-per-run
  if (r.verdict !== 'flag') return null // rule: allow-unless-flag
  try {
    mkdirSync(join(state, '..'), { recursive: true })
    writeFileSync(state, `${JSON.stringify({ agent_id: log.agent_id, denied: new Date().toISOString(), packages: log.packages })}\n`)
  } catch (e) {
    return (log.reason = `the denial could not be recorded, so the ${noun} is allowed: ${e?.message ?? e}`), null // rule: record-denial-or-allow
  }
  log.decision = 'deny'
  return reasonFor(log.packages, log.tool_name) // rule: deny-on-flag
}

function writeLog(base, log) {
  const dir = join(base, 'scratch', 'hooks')
  mkdirSync(dir, { recursive: true })
  appendFileSync(join(dir, 'context7-gate.jsonl'), `${JSON.stringify(log)}\n`)
}

async function main() {
  const base = process.env.CLAUDE_PROJECT_DIR || process.cwd()
  const log = { date: new Date().toISOString(), agent_type: '', agent_id: '', decision: 'allow', overridden: false, verdict: '', packages: [], evidence: null, reason: '' }
  let deny = null
  try {
    let input
    try {
      input = JSON.parse(readStdin())
    } catch {
      input = null
    }
    deny = await decide(input, log)
    writeLog(base, log)
  } catch (e) {
    deny = null // rule: fail-open
    log.decision = 'allow'
    log.reason = `the gate failed: ${e?.message ?? e}`
    try {
      writeLog(base, log)
    } catch {}
  }
  if (deny) process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: deny } })}\n`)
}

try {
  await main()
} catch {}
process.exit(0)
