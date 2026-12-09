export const meta = {
  name: 'lane-continue',
  description: 'Continue one lane to uncommitted-ready: optional build step, verify, Opus review until clean, full CI, exercise, spec move and release note',
  phases: [
    { title: 'Build' }, { title: 'Verify' }, { title: 'Review' }, { title: 'CI' }, { title: 'Exercise' }, { title: 'Docs' },
  ],
}

// SPEC (the tool's own; tests: .claude/workflows/test/lane-continue.test.mjs).
// Launch: the parent reads .claude/workflows/rules.md just before each launch and passes its text as args.rules, then records the run with
// .claude/workflows/bin/lane-record.mjs (start, done, open) so a relaunch after a usage limit can use resumeFromRunId.
// Refusals, each before any agent call: no rule block or an unfilled placeholder (stage 'no rules'); a build step with no base commit (stage 'no base').
// Every brief carries the filled rule block; a brief without it is never sent (stage 'brief without rules').
// CI: the branch reads only overall, inner_failed and board_cases_failed; a list overrules overall; KNOWN_BOARD is a constant.
//   A non empty inner_failed, or a board case outside KNOWN_BOARD, gets a fix round even when overall says pass (intended, plan section 4.2: board_cases_failed is its own run of
//   board-check.test.sh, so a third red case means the lane broke the board). Cost: a new case red on main too ends every lane as 'ci failing' until KNOWN_BOARD is updated.
// Red on base: each test the builder declares (tests_added) must fail on the base commit and pass in the lane, or the builder gets one fix round, then the lane ends.
//   red_on_base is matched to tests_added by file and cmd together (tests may share a file, as inline Rust tests do, or a cmd); a (file, cmd) pair declared twice, or tests_added with no_behaviour_change, is refused;
//   an entry with inline true (a test inside a source file) is copied onto the base as its test module only, never the whole file; every review brief carries the base failure excerpts, out.redOnBase holds them.
// args: { key, wt, builder, bmodel, plan, c7, goal, scope, rules, base?, snap?, snapTag?, root?, ticket?, port, buildTask?, skipReview?, maxReview?, exerciseTask, releaseDoc: {id, title}, specMove?: {from, id, title} }
//   rules: the text of .claude/workflows/rules.md, read by the parent just before the launch (a workflow script cannot read files)
//   base:  the commit the lane started from; required when buildTask is given (red on base needs it)
//   snap:  path of snapshot.sh, default <root>/.claude/workflows/snapshot.sh
//   snapTag: the snapshot name is <key>-<snapTag><n>, default tag c; a relaunch passes a fresh tag, because snapshot.sh refuses a name whose folder exists
//   ticket: false drops the "Ticket: backlog task view" line (work with no ticket); a string names the ticket id to show
//   port:  the preview port of the exercise step. The port and the port plus 1 are used, so lane ports must be at least 2 apart.
//   Gated: the build report, the fix-verify report (judged against a verify-fix run made after it) and the fix-red report. The fix-verify report is gated only when the run has a build step, and so a base: with no build step there is no verify-fix run and fix-verify tests are not checked against a base.
//   NOT gated: tests declared in review or CI fix rounds (plan section 4.3); the verifier and reviewer re-run them, nothing checks that they fail on the base.
//   Kept across the gated reports: the union of declared (file, cmd) pairs; the fix-verify and fix-red briefs embed that union, because a builder is a fresh subagent that never saw the earlier report. A later gated report that leaves one out is refused unless it lists it in dropped_tests with a reason (the file is gone from the lane; the reason goes to decisions and the review brief), and no_behaviour_change is refused once any earlier gated report declared a test.
//   out.redOnBase holds every verifier round (verify, verify-fix, verify-red), each entry tagged with its round; the review brief carries all of them, and says no red on base run happened only when no round ran one.
// The exit codes of the red on base check are reported by an agent: the script cannot run commands, so it decides from the fields it is given.
const L = args
const ROOT = L.root || '/Users/luceferin/dev/lelastslice'
const SNAP = L.snap || `${ROOT}/.claude/workflows/snapshot.sh`
// The board check test is red on main itself (LLS-48 fixes it on its own branch). A constant here, never an arg, so the parent cannot whitelist by args. Empty it when LLS-48 lands.
const KNOWN_BOARD = ['an unknown status fails', 'a Done ticket is exempt from the label rules']
const MAX_REVIEW = L.maxReview || 8
let agents = 0
const A = async (p, o) => {
  if (refused) return null
  if (!p.includes(RULES)) { refused = true; return null } // rule: every brief carries the rules
  agents++
  return await agent(p, o)
}
const out = { key: L.key, stage: 'start', decisions: [], openIssues: [], reviewPasses: 0, reviewClean: false, raised: [], droppedTests: [] }
let refused = false
const done = (s) => { out.stage = refused ? 'brief without rules' : s; out.agents = agents; return out }

// The shared rule block: the text of rules.md with its placeholders filled. Nothing is sent without it.
const RULE_OPEN = '<!-- lls-lane-rules v1 -->'
const RULE_CLOSE = '<!-- end lls-lane-rules -->'
const FILL = { wt: L.wt, key: L.key, c7: L.c7, root: ROOT }
const RULES = typeof L.rules === 'string' ? Object.entries(FILL).reduce((t, [k, v]) => t.split(`{${k}}`).join(v), L.rules) : ''
const unfilled = Object.values(FILL).some((v) => typeof v !== 'string' || !v) || /\{[a-z0-9_]+\}/.test(RULES)
const rulesProblem = !RULES.includes(RULE_OPEN) || !RULES.includes(RULE_CLOSE) || unfilled
if (rulesProblem) return done('no rules') // rule: rules present
if (L.buildTask && !/^[0-9a-f]{7,40}$/.test(L.base || '')) return done('no base') // rule: base required

const HEAD = `Lane ${L.key}: ${L.goal}. Worktree ${L.wt}; everything stays UNCOMMITTED for the founder. Plan: ${L.plan}.${L.ticket === false ? '' : ` Ticket: backlog task view ${L.ticket || L.key} --plain (from ${L.wt}).`} ${L.scope}\nStanding decisions: campus links open as floating windows; the campus is SVG only.`
const BUILD = { type: 'object', properties: {
  summary: { type: 'string' }, files_changed: { type: 'array', items: { type: 'string' } },
  tests_added: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, cmd: { type: 'string' }, support: { type: 'array', items: { type: 'string' } }, inline: { type: 'boolean' } }, required: ['file', 'cmd', 'support', 'inline'] } },
  no_behaviour_change: { type: 'boolean' }, no_behaviour_change_reason: { type: 'string' },
  dropped_tests: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, cmd: { type: 'string' }, reason: { type: 'string' } }, required: ['file', 'cmd', 'reason'] } },
  failing_runs: { type: 'array', items: { type: 'string' } },
  negative_controls: { type: 'array', items: { type: 'string' } },
  commands: { type: 'array', items: { type: 'object', properties: { cmd: { type: 'string' }, exit: { type: 'integer' } }, required: ['cmd', 'exit'] } },
  decisions: { type: 'array', items: { type: 'string' } }, open_issues: { type: 'array', items: { type: 'string' } } },
  required: ['summary', 'files_changed', 'tests_added', 'no_behaviour_change', 'no_behaviour_change_reason', 'failing_runs', 'negative_controls', 'commands', 'decisions', 'open_issues'] }
const VERIFY = { type: 'object', properties: { claims: { type: 'array', items: { type: 'object', properties: {
  claim: { type: 'string' }, verdict: { type: 'string', enum: ['confirmed', 'contradicted', 'not_checkable'] }, evidence: { type: 'string' } },
  required: ['claim', 'verdict', 'evidence'] } },
  red_on_base: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, cmd: { type: 'string' }, base_exit: { type: 'integer' }, lane_exit: { type: 'integer' }, base_failure_excerpt: { type: 'string' } },
    required: ['file', 'cmd', 'base_exit', 'lane_exit', 'base_failure_excerpt'] } } }, required: ['claims', 'red_on_base'] }
const CRIT = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: {
  severity: { type: 'string', enum: ['blocker', 'major', 'minor'] }, file: { type: 'string' }, claim: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' } },
  required: ['severity', 'file', 'claim', 'evidence', 'fix'] } } }, required: ['findings'] }
const CI = { type: 'object', properties: { head: { type: 'string' }, date: { type: 'string' },
  steps: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, status: { type: 'string', enum: ['pass', 'fail', 'skipped'] }, note: { type: 'string' } }, required: ['name', 'status', 'note'] } },
  overall: { type: 'string', enum: ['pass', 'fail'] },
  inner_failed: { type: 'array', items: { type: 'string' } },
  board_cases_failed: { type: 'array', items: { type: 'string' } } },
  required: ['head', 'date', 'steps', 'overall', 'inner_failed', 'board_cases_failed'] }
const EXER = { type: 'object', properties: {
  url: { type: 'string' }, steps: { type: 'array', items: { type: 'string' } }, shots: { type: 'array', items: { type: 'string' } },
  measurements: { type: 'array', items: { type: 'string' } }, works: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['url', 'steps', 'shots', 'measurements', 'works', 'problems'] }

const keep = (r) => { if (r && r.decisions) out.decisions.push(...r.decisions); if (r && r.open_issues) out.openIssues.push(...r.open_issues); return r }
let snapN = 0
const snap = () => { snapN++; return `FIRST, before any edit, run: bash ${SNAP} ${L.wt} ${L.key}-${L.snapTag || 'c'}${snapN} and confirm it printed "snapshot ok".` }
const builder = (p, label, phase) => A(`${HEAD}\n\n${RULES}\n\n${p}`, { label, phase, agentType: L.builder, model: L.bmodel, schema: BUILD })

// ---- optional build step
let report = null
// The union of every (file, cmd) pair any gated report declared; a later gated report may not leave one out (rule: the union of declared tests is kept).
const declared = new Map()
// rule: the briefs carry the declared list. A builder is a fresh subagent that never saw the build report, so a fix brief embeds every (file, cmd) pair declared so far to repeat verbatim.
const droppedWhy = new Map() // (file, cmd) key -> the reason an earlier gated report gave for dropping it; a redeclared test leaves it
const declaredList = () => `Tests declared so far, repeat each verbatim in tests_added or list it in dropped_tests: ${JSON.stringify([...declared.entries()].map(([k, t]) => (droppedWhy.has(k) ? { file: t.file, cmd: t.cmd, dropped: `${droppedWhy.get(k)}, list it in dropped_tests again, never in tests_added` } : { file: t.file, cmd: t.cmd, support: t.support, inline: t.inline })))}.` // rule: a dropped test is marked with its reason
const declare = (rep) => { for (const t of rep.tests_added || []) { const k = `${t.file}\u0000${t.cmd}`; declared.set(k, t); droppedWhy.delete(k) } }
if (L.buildTask) {
  report = keep(await builder(`TASK: ${snap()} ${L.buildTask}`, `${L.key}:build`, 'Build'))
  if (!report) return done('build failed')
  declare(report)
}
out.redOnBase = [] // every verifier round, tagged by round
const keepRound = (round, v) => { out.redOnBase.push(...v.red_on_base.map((x) => ({ round, ...x }))) }

// ---- verify
const redTask = (rep) => `\nRED ON BASE: for each entry of tests_added in the build report, show that its test fails on the base commit ${L.base} and passes in the lane, without a worktree and without a git write. Make a folder with mktemp -d under $TMPDIR; run git -C ${L.wt} archive ${L.base} -o <tmp>/base.tar and extract it with tar -x -C <tmp> (read only); copy the declared test file and each of its support files from ${L.wt} into the same relative paths in <tmp>, except for an entry whose inline is true (a test that lives inside a source file, such as a Rust #[cfg(test)] module): for that entry copy only its test module onto the base copy of the file, never the whole lane file, because the rest of the file is the new code and would make the test pass on the base or break the build for the wrong reason; for a Node test link the lane's node_modules folders into <tmp>; for cargo set CARGO_TARGET_DIR inside <tmp>; before any database test wait until pgrep -f 'ci-local.sh --full' prints nothing. Run the entry's cmd in <tmp> and record base_exit and the first lines of its failure in base_failure_excerpt (a missing dependency or a missing file is the wrong reason: say so in the excerpt); then run the same cmd in ${L.wt} and record lane_exit. Exit codes without a pipe. Fill red_on_base with one item per tests_added entry, file and cmd copied verbatim (file and cmd together identify an entry: two tests may share one file or one cmd, never both).` // rule: an inline test is applied alone
const verifyBrief = (rep) => `${RULES}\n\nLane worktree ${L.wt} (${L.key}). Re-check the lane instead of trusting any report: re-run the unit tests, typecheck and build for what changed (and the touched cargo tests against the test DB if server/ changed), run one negative control of your choice, count changed and untracked files (git status --short), and check the plan's acceptance criteria each have a test. ${rep ? 'Latest build report: ' + JSON.stringify(rep) + redTask(rep) : 'No fresh build report: verify the worktree as it stands against the plan ' + L.plan + '. Leave red_on_base empty.'}`
const verifyOpts = (label) => ({ label: `${L.key}:${label}`, phase: 'Verify', agentType: 'lane-verifier', model: 'sonnet', schema: VERIFY })
let gatedPrior = new Map()
let ver = await A(verifyBrief(report), verifyOpts('verify'))
if (!ver) return done('verify failed')
if (report) keepRound('verify', ver)
const contra = ver.claims.filter(c => c.verdict === 'contradicted')
out.verify = { total: ver.claims.length, confirmed: ver.claims.filter(c => c.verdict === 'confirmed').length, contradicted: contra.length }
if (contra.length) {
  const fx = keep(await builder(`TASK: ${snap()} The lane verifier contradicted these claims. Fix the work, test first; declare every test of the lane again in tests_added (file, cmd, support, inline), the earlier ones and any new one; an earlier test may be left out only by listing it in dropped_tests with the reason (its file is gone from the lane). ${declaredList()} Contradicted claims: ${JSON.stringify(contra)}`, `${L.key}:fix-verify`, 'Verify'))
  if (!fx) return done('fix-verify failed')
  if (report) { // rule: the latest report is gated against a verifier run made after it
    report = fx
    const prior = new Map(declared) // gate against what the earlier gated reports declared, then add this report's tests
    declare(report)
    gatedPrior = prior
    ver = await A(verifyBrief(report), verifyOpts('verify-fix'))
    if (!ver) return done('verify failed')
    keepRound('verify-fix', ver)
  }
}

// ---- red on base: every declared test fails on the base commit and passes in the lane (decided from the reported fields)
const redOnBaseFailures = (rep, v, prior) => {
  if (rep.no_behaviour_change && prior.size) return [{ entry: 'no_behaviour_change', problem: 'an earlier gated report declared a test: no_behaviour_change is refused, declare the tests again' }] // rule: no_behaviour_change is refused once a test was declared
  const kept = (t) => (rep.tests_added || []).some((x) => x.file === t.file && x.cmd === t.cmd)
  const reasonOf = (t) => ((rep.dropped_tests || []).find((d) => d.file === t.file && d.cmd === t.cmd) || { reason: '' }).reason.trim()
  const gone = [...prior.values()].filter((t) => !kept(t))
  const lost = gone.filter((t) => !reasonOf(t)) // rule: a dropped test is refused
  if (lost.length) return lost.map((t) => ({ entry: `${t.file}: ${t.cmd}`, problem: 'an earlier gated report declared this test and this report leaves it out: declare it again, or list it in dropped_tests with the reason its file is gone from the lane' }))
  for (const t of gone) { droppedWhy.set(`${t.file}\u0000${t.cmd}`, reasonOf(t)); const m = `declared test dropped, ${t.file}: ${reasonOf(t)}`; if (!out.droppedTests.includes(m)) { out.droppedTests.push(m); out.decisions.push(m) } }
  if (rep.no_behaviour_change) {
    const why = (rep.no_behaviour_change_reason || '').trim()
    if (!why) return [{ entry: 'no_behaviour_change', problem: 'no_behaviour_change needs a reason' }]
    if (rep.tests_added.length) return [{ entry: 'no_behaviour_change', problem: 'tests_added is not empty: declare tests or set no_behaviour_change, never both' }] // rule: tests and no_behaviour_change are exclusive
    out.noBehaviourChange = why
    if (!out.decisions.some((d) => d.includes(why))) out.decisions.push(`no behaviour change, red on base skipped: ${why}`)
    return []
  }
  if (!rep.tests_added.length) return [{ entry: 'tests_added', problem: 'no test declared and no_behaviour_change not set' }]
  return rep.tests_added.flatMap((t, i) => {
    const e = `${t.file}: ${t.cmd}`
    if (rep.tests_added.findIndex((x) => x.file === t.file && x.cmd === t.cmd) !== i) return [{ entry: e, problem: 'this file and cmd pair is declared twice' }] // rule: a declared test is unique by file and cmd
    const r = v.red_on_base.find((x) => x.file === t.file && x.cmd === t.cmd) // rule: red on base is keyed by file and cmd, two tests may share a file or a cmd
    if (!r) return [{ entry: e, problem: 'no red_on_base result for this test' }]
    if (r.base_exit === 0) return [{ entry: e, problem: 'the test passes on the base commit' }]
    if (!r.base_failure_excerpt.trim()) return [{ entry: e, problem: 'no failure excerpt from the base run' }]
    if (r.lane_exit !== 0) return [{ entry: e, problem: 'the test fails in the lane' }]
    return []
  })
}
if (report) {
  const redFail = redOnBaseFailures(report, ver, gatedPrior) // rule: red on base
  if (redFail.length) {
    const prior = new Map(declared) // the fix-red report is judged against every test declared so far
    const fx = keep(await builder(`TASK: ${snap()} Red on base failed. Every test you add must fail on the base commit ${L.base} for the right reason and pass in the lane. Fix, test first; declare each test again in tests_added (file, cmd, support, inline), every one declared earlier too; a test may be left out only by listing it in dropped_tests with the reason (its file is gone from the lane); no_behaviour_change is refused once any test was declared. ${declaredList()} Failing entries: ${JSON.stringify(redFail)}`, `${L.key}:fix-red`, 'Verify'))
    if (!fx) return done('fix-red failed')
    report = fx
    declare(report)
    const ver2 = await A(verifyBrief(report), verifyOpts('verify-red'))
    if (!ver2) return done('verify failed')
    keepRound('verify-red', ver2)
    const again = redOnBaseFailures(report, ver2, prior)
    if (again.length) { log(`${L.key}: red on base still failing after one fix round: ${JSON.stringify(again)}`); return done('red on base failed') }
  }
}

// ---- review loop
// rule: the reviewer sees the no_behaviour_change reason, and the base failure. The exit codes are agent reported, so the excerpt is the only evidence of WHY a test was red on the base.
const redBaseSection = () => (out.noBehaviourChange && !out.redOnBase.length ? `The builder declared no_behaviour_change, so no red on base run happened; its reason (judge whether it holds): ${out.noBehaviourChange}\n` : '')
  + (out.droppedTests.length ? `Declared tests the builder dropped, with its reason (judge whether each holds): ${JSON.stringify(out.droppedTests)}\n` : '')
  + (out.redOnBase.length
    ? `Base failure excerpts of the declared tests, every verifier round, tagged by round (a round that shows a test passing on the base matters even when a later round replaced it; judge each: is it the right reason, not a missing dependency, a missing support file or a syntax error?): ${JSON.stringify(out.redOnBase.map((x) => ({ round: x.round, file: x.file, cmd: x.cmd, base_exit: x.base_exit, base_failure_excerpt: x.base_failure_excerpt })))}\n`
    : '')
if (!L.skipReview) {
  for (let pass = 1; pass <= MAX_REVIEW; pass++) {
    out.reviewPasses = pass
    const rv = await A(`${HEAD}\n\n${RULES}\n\nTASK: adversarial review, pass ${pass}, of ALL uncommitted work in ${L.wt} (git diff plus untracked from git status --short). Check code against the spec sections it changes and the acceptance criteria; every test can fail for the right reason; library claims without context7 (${L.c7}) or installed source; learner visible regressions; CLAUDE.md rule breaks (dash glyphs, markdownlint, test first evidence). ${redBaseSection()}Earlier findings with how they were handled are below: do NOT repeat one unless its fix is wrong or incomplete, and then say so. Report only real defects with evidence; an empty list is the expected result of a clean pass.\nEarlier findings: ${JSON.stringify(out.raised)}`,
      { label: `${L.key}:review-${pass}`, phase: 'Review', agentType: 'lls-reviewer', model: 'opus', schema: CRIT })
    if (!rv) return done(`review pass ${pass} failed`)
    if (!rv.findings.length) { out.reviewClean = true; break }
    log(`${L.key} review pass ${pass}: ${rv.findings.length} findings`)
    const fx = keep(await builder(`TASK: ${snap()} Fix these review findings, test first (paste each failing run). If one is wrong, leave the code and say why with evidence: ${JSON.stringify(rv.findings)}`, `${L.key}:fix-${pass}`, 'Review'))
    out.raised.push(...rv.findings.map(f => ({ pass, severity: f.severity, file: f.file, claim: f.claim, handled: fx ? fx.summary : 'fix agent failed' })))
    if (!fx) return done(`fix ${pass} failed`)
    if (pass === MAX_REVIEW) log(`${L.key}: review hit the cap of ${MAX_REVIEW} passes without a clean pass`)
  }
}

// ---- CI with up to 2 fix rounds
for (let round = 0; round < 3; round++) {
  const ci = await A(`${RULES}\n\nThe lanes share one test Postgres, so only one ci-local may run at a time. FIRST wait until pgrep -f 'ci-local.sh --full' prints nothing (check every 30 seconds, give up after 40 minutes and say so), and report how long you waited. Then run the full local CI for ${L.wt}: from ${L.wt}, bash .claude/skills/ci-local/ci-local.sh --full (it already runs the repo Markdown lint the way ci.yml does; run no other lint). Exit codes without a pipe. A known flake (LLS-41 content.test.tsx Roadmap waitFor; LLS-32 SSLRequest 0x00; notesStore.test.ts:401 timeout under load) gets one rerun of that step, said so. Report head sha, the run date (date command), pass or fail per step with failing excerpts. Fill inner_failed with the command of EVERY step ci-local printed as FAIL, copied verbatim, one per item (empty if none). Also run bash .github/scripts/board-check.test.sh on its own and fill board_cases_failed with the name of every case it printed as FAIL, copied verbatim after "FAIL  " up to the colon (empty if none).`,
    { label: `${L.key}:ci-${round}`, phase: 'CI', agentType: 'lls-test-runner', model: 'haiku', schema: CI })
  out.ci = ci
  if (!ci) return done('ci agent failed')
  // The two known board cases (KNOWN_BOARD) never enter this lane's fix loop.
  // Decided from the structured fields only (overall, inner_failed, board_cases_failed), never from a note or a step name: any other inner failure, or any other board case, is a lane failure.
  const otherInner = ci.inner_failed.filter(c => !/board-check\.test\.sh/.test(c))
  const otherCases = ci.board_cases_failed.filter(c => !KNOWN_BOARD.includes(c.trim()))
  const boardOnly = ci.inner_failed.length > 0 && !otherInner.length && !otherCases.length
  const passed = ci.overall === 'pass' && !ci.inner_failed.length && !otherCases.length // rule: lists overrule overall
  if (passed || (ci.overall === 'pass' && boardOnly)) break
  if (boardOnly) { log(`${L.key}: CI fails only on the 2 known board-check.test.sh cases, red on main too`); break }
  const laneFails = [...ci.steps.filter(s => s.status === 'fail'), { otherInner, otherCases }]
  if (round === 2) { log(`${L.key}: CI still failing after 2 fix rounds`); return done('ci failing') }
  const fx = keep(await builder(`TASK: ${snap()} Full local CI failed. Fix, test first; never weaken or skip a test. Never edit .github/scripts/board-check.test.sh (red on main, fixed elsewhere). Failing steps: ${JSON.stringify(laneFails)}`, `${L.key}:ci-fix-${round}`, 'CI'))
  if (!fx) return done('ci fix failed')
}

// ---- exercise in the running app
out.exercise = await A(`${RULES}\n\nLane worktree ${L.wt}, ${L.key}: ${L.goal}. Exercise the change the way a learner would, in the real app built from THIS worktree. Never edit repo files; write only under ${ROOT}/scratch/${L.key}/. ${L.exerciseTask} Build and serve it on its own port (from apps/web: pnpm exec vite build --outDir ${ROOT}/scratch/${L.key}/dist, then nohup pnpm exec vite preview --outDir ${ROOT}/scratch/${L.key}/dist --host 127.0.0.1 --port ${L.port} --strictPort in the background, left RUNNING with its pid recorded), unless the task says to use deploy/preview.sh. When the task says to use it, run deploy/preview.sh --port ${L.port} from the lane worktree: the server takes ${L.port} + 1, so lane ports must be at least 2 apart. Do not stop the main preview on [::1]:50175. Use the playwright-cli skill or a one off Playwright script under ${ROOT}/scratch/${L.key}/, screenshots to ${ROOT}/scratch/${L.key}/shots/. Report each step, measurements, shots, the URL and anything that did not work.`,
  { label: `${L.key}:exercise`, phase: 'Exercise', agentType: 'general-purpose', model: 'sonnet', schema: EXER })

// ---- docs: spec move to the board docs folder and the release note
const docs = await A(`${RULES}\n\nLane worktree ${L.wt} (${L.key}). Founder ruling 2026-11-13: specs live in the board docs folder backlog/docs/specs/, titled with the ticket id, and every ticket gets a release note in backlog/docs/release-notes/. Doc ids are pre-allocated so parallel worktrees do not collide. Match the frontmatter format of ${L.wt}/backlog/docs/doc-1*.md exactly (id, title, type, created_date as 'YYYY-MM-DD HH:MM' from the date command), and name the file "<id> - <Title-with-hyphens>.md" as Backlog.md does. After writing, run backlog doc view <id> --plain from ${L.wt} and confirm it resolves (the assertion), and run markdownlint-cli2 on each new file.
${L.specMove ? `1. SPEC MOVE: move the new spec ${L.specMove.from} (untracked; plain mv, no git) and any assets folder beside it to backlog/docs/specs/ as id ${L.specMove.id}, title "${L.specMove.title}", type specification; assets go to backlog/docs/specs/${L.specMove.id}/ if any. Update every reference to the old path in the worktree (rg -n for its file name across docs, .claude, apps, server, packages) to the new path. Do not move any other spec: the old specs move in a separate ticket.` : '1. No new spec to move: this lane edits an existing spec in docs/specs, which moves later in its own ticket.'}
2. RELEASE NOTE: write backlog/docs/release-notes/ as id ${L.releaseDoc.id}, title "${L.releaseDoc.title}", type other. Content: who it is for (learners and the founder), what changed in plain words, how to see it (steps in the running app), what did NOT change, the design calls Claude made under the founder's delegation marked "Claude's call, founder to review", known gaps, and the ticket reference ${L.key}. Use the lane's decisions and open issues below. Plain prose, ASCII, no dash glyphs, under 400 words.
Decisions: ${JSON.stringify(out.decisions.slice(-40))}
Open issues: ${JSON.stringify(out.openIssues.slice(-40))}
Exercise: ${JSON.stringify(out.exercise)}
Return the files written, the backlog doc view result for each id, and the updated references.`,
  { label: `${L.key}:docs`, phase: 'Docs', agentType: 'general-purpose', model: 'sonnet' })
out.docs = docs
return done(docs ? 'complete' : 'docs failed')
