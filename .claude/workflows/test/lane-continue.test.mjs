// Tests for .claude/workflows/lane-continue.js and its rule block rules.md.
// Run: node --test .claude/workflows/test/lane-continue.test.mjs
//
// The script cannot be imported: it is a workflow body that reads `args` and
// calls agent(), log() and phase() (Claude Code workflows docs). So the
// harness turns `export const meta` into `const meta` and runs the body with
// the AsyncFunction constructor, with a fake agent() that records every
// prompt and answers from a handler. Date.now(), new Date() with no argument
// and Math.random() throw, as they do in the workflow runtime.
//
// Every block case sits beside a permit case: the rules refuse bad forms and
// still let a good lane run to the end.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const wfDir = path.resolve(here, '..')
const SRC = readFileSync(path.join(wfDir, 'lane-continue.js'), 'utf8')
const RULES = readFileSync(path.join(wfDir, 'rules.md'), 'utf8')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const WAIT = "wait until pgrep -f 'ci-local.sh --full' prints nothing"

class NoClockDate {
  constructor(...a) {
    if (!a.length) throw new Error('new Date() with no argument is forbidden in a workflow')
    return new Date(...a)
  }
  static now() { throw new Error('Date.now() is forbidden in a workflow') }
}
const NoRandomMath = Object.create(Math, {
  random: { value() { throw new Error('Math.random() is forbidden in a workflow') } },
})

// Run a script source with args; answer(call, n) is the fake agent.
async function run(args, answer, src = SRC) {
  const body = src.replace(/^export const meta = /, 'const meta = ')
  assert.notEqual(body, src, 'the source must open with export const meta')
  const fn = new AsyncFunction('args', 'agent', 'log', 'phase', 'pipeline', 'parallel', 'Date', 'Math', body)
  const calls = []
  const logs = []
  const agent = async (prompt, opts = {}) => {
    const call = { prompt, opts, label: opts.label }
    calls.push(call)
    return answer(call, calls.length)
  }
  const out = await fn(args, agent, (m) => logs.push(m), () => {}, async () => [], async () => [], NoClockDate, NoRandomMath)
  return { out, calls, logs }
}

const TEST_CMD = 'node --test t.test.mjs'
const build = (o = {}) => ({
  summary: 's', files_changed: ['t.mjs'], failing_runs: [], negative_controls: [], commands: [],
  decisions: [], open_issues: [], no_behaviour_change: false, no_behaviour_change_reason: '',
  tests_added: [{ file: 't.test.mjs', cmd: TEST_CMD, support: [], inline: false }], ...o,
})
const redEntry = (o = {}) => ({
  file: 't.test.mjs', cmd: TEST_CMD, base_exit: 1, lane_exit: 0, base_failure_excerpt: 'AssertionError: 1 !== 2', ...o,
})
const verify = (entries = [redEntry()], claims = []) => ({ claims, red_on_base: entries })
const ci = (o = {}) => ({
  head: 'abc1234', date: '2026-11-17', steps: [], overall: 'pass', inner_failed: [], board_cases_failed: [], ...o,
})
const KNOWN = ['an unknown status fails', 'a Done ticket is exempt from the label rules']
const BOARD_CMD = 'bash .github/scripts/board-check.test.sh'

const ARGS = {
  key: 'T-1', wt: '/wt/t1', builder: 'lls-implementer', bmodel: 'opus', plan: '/plan.md', c7: '/org/lib',
  goal: 'a goal', scope: 'scope text', base: 'a3b93f5', rules: RULES, buildTask: 'do it',
  exerciseTask: 'look at it', port: 5199, releaseDoc: { id: 'doc-9', title: 'Release T-1' }, maxReview: 2,
}
const BLOCK = RULES.replaceAll('{wt}', ARGS.wt).replaceAll('{key}', ARGS.key).replaceAll('{c7}', ARGS.c7)
  .replaceAll('{root}', '/Users/luceferin/dev/lelastslice')

// A scripted agent: handlers by label pattern, a default good answer for each stage.
function scripted(over = {}) {
  const seen = {}
  return (call) => {
    const l = call.label
    for (const [pat, fn] of Object.entries(over)) {
      if (l.includes(pat) && !(pat === ':ci-' && l.includes('ci-fix'))) {
        const n = (seen[pat] = (seen[pat] || 0) + 1) // the nth call that matched this pattern
        const r = fn(n, call)
        if (r !== undefined) return r
      }
    }
    if (l.includes(':verify')) return verify()   // before fix: verify-fix and verify-red are verifier runs
    if (l.endsWith(':build') || l.includes('fix')) return build()
    if (l.includes(':review-')) return { findings: [] }
    if (l.includes(':ci-')) return ci()
    if (l.endsWith(':exercise')) return { url: 'u', steps: [], shots: [], measurements: [], works: true, problems: [] }
    if (l.endsWith(':docs')) return { files: [] }
    throw new Error('unscripted label ' + l)
  }
}
const labels = (r) => r.calls.map((c) => c.label)
const noBuild = { ...ARGS, buildTask: undefined, skipReview: true }

describe('meta', () => {
  test('the first statement is export const meta and it is a plain literal', () => {
    assert.ok(SRC.startsWith('export const meta = {'))
    const m = SRC.match(/^export const meta = (\{[\s\S]*?\n\})\n/)
    assert.ok(m, 'meta literal not found')
    const meta = vm.runInNewContext('(' + m[1] + ')', Object.create(null))
    assert.equal(meta.name, 'lane-continue')
    assert.ok(Array.isArray(meta.phases) && meta.phases.length >= 6)
  })
  test('no import() call, which fails a workflow before the run starts', () => {
    assert.ok(!/\bimport\s*\(/.test(SRC))
  })
})

describe('rules block, refusals', () => {
  const bad = {
    'rules missing': { rules: undefined },
    'rules empty': { rules: '' },
    'opening marker missing': { rules: RULES.replace('<!-- lls-lane-rules v1 -->', '') },
    'closing marker missing': { rules: RULES.replace('<!-- end lls-lane-rules -->', '') },
    'placeholder left over': { rules: RULES.replace('{wt}', '{wt} {nope}') },
    'key missing so {key} stays unfilled': { key: undefined },
    'c7 missing so {c7} stays unfilled': { c7: undefined },
  }
  for (const [name, patch] of Object.entries(bad)) {
    test(`${name}: stage no rules and no agent call`, async () => {
      const r = await run({ ...ARGS, ...patch }, scripted())
      assert.equal(r.out.stage, 'no rules')
      assert.equal(r.calls.length, 0)
    })
  }
})

describe('rules block, permitted', () => {
  test('a lane with the real rules.md runs to complete; every brief carries the block and the wait line', async () => {
    const r = await run(ARGS, scripted())
    assert.equal(r.out.stage, 'complete')
    assert.deepEqual(labels(r), ['T-1:build', 'T-1:verify', 'T-1:review-1', 'T-1:ci-0', 'T-1:exercise', 'T-1:docs'])
    for (const c of r.calls) {
      assert.ok(c.prompt.includes(BLOCK), `${c.label} lacks the rule block`)
      assert.ok(c.prompt.includes(WAIT), `${c.label} lacks the wait line`)
      assert.ok(!c.prompt.includes('undefined'), `${c.label} mentions undefined`)
    }
  })
  test('every fix round brief carries the block too', async () => {
    const r = await run(ARGS, scripted({
      ':verify': (n) => (n === 1 ? verify([redEntry()], [{ claim: 'c', verdict: 'contradicted', evidence: 'e' }]) : undefined),
      ':review-': (n) => (n === 1 ? { findings: [{ severity: 'major', file: 'f', claim: 'c', evidence: 'e', fix: 'x' }] } : undefined),
      ':ci-': (n) => (n === 1 ? ci({ overall: 'fail', inner_failed: ['pnpm test'] }) : undefined),
    }))
    assert.equal(r.out.stage, 'complete')
    const fixes = labels(r).filter((l) => /:(fix-verify|fix-1|ci-fix-0)$/.test(l))
    assert.equal(fixes.length, 3)
    for (const c of r.calls) assert.ok(c.prompt.includes(BLOCK), `${c.label} lacks the rule block`)
  })
  test('the ticket line is optional and the default is kept', async () => {
    const withLine = await run({ ...ARGS, skipReview: false }, scripted())
    assert.ok(withLine.calls.some((c) => c.prompt.includes('Ticket: backlog task view T-1 --plain')))
    const none = await run({ ...ARGS, ticket: false }, scripted())
    assert.ok(none.calls.every((c) => !c.prompt.includes('Ticket: backlog task view')))
  })
})

describe('every brief carries the rules', () => {
  // Remove the rule block from one brief of the real source, then the run must
  // end with stage `brief without rules` and send no prompt without the block.
  const briefs = {
    verify: 'Lane worktree ${L.wt} (${L.key}). Re-check the lane',
    review: 'TASK: adversarial review',
    ci: 'The lanes share one test Postgres, so only one ci-local',
    exercise: 'Lane worktree ${L.wt}, ${L.key}: ${L.goal}. Exercise the change',
    docs: 'Lane worktree ${L.wt} (${L.key}). Founder ruling 2026-11-13',
  }
  for (const [name, marker] of Object.entries(briefs)) {
    test(`the ${name} brief without the block is never sent`, async () => {
      const cut = SRC.replace('${RULES}\\n\\n' + marker, marker)
      assert.notEqual(cut, SRC, `no \${RULES} token before the ${name} brief`)
      const r = await run(ARGS, scripted(), cut)
      assert.equal(r.out.stage, 'brief without rules')
      for (const c of r.calls) assert.ok(c.prompt.includes(BLOCK), `${c.label} went out without the block`)
    })
  }
})

describe('exercise brief', () => {
  test('deploy/preview.sh is given the lane port, and the server takes the next one', async () => {
    const r = await run(noBuild, scripted())
    const ex = r.calls.find((c) => c.label === 'T-1:exercise')
    assert.ok(ex, 'exercise brief was sent')
    assert.ok(ex.prompt.includes('deploy/preview.sh --port 5199'), 'preview must be started with --port and the lane port')
    assert.ok(ex.prompt.includes('the server takes 5199 + 1'), 'the brief must say the server listens on the lane port plus 1')
    assert.ok(ex.prompt.includes('lane ports must be at least 2 apart'), 'the brief must say lane ports are at least 2 apart')
  })
  test('the port arg doc says the port and the next one are both used', () => {
    assert.match(
      SRC,
      /port:\s+the preview port of the exercise step\. The port and the port plus 1 are used, so lane ports must be at least 2 apart\./,
    )
  })
})

describe('CI decision on structured fields', () => {
  const runCi = (responses, extra = {}) =>
    run({ ...noBuild, ...extra }, scripted({ ':ci-': (n) => responses[Math.min(n, responses.length) - 1] }))
  const fixRounds = (r) => labels(r).filter((l) => l.includes(':ci-fix-')).length
  const known = ci({ overall: 'fail', inner_failed: [BOARD_CMD], board_cases_failed: [...KNOWN] })

  test('only the two known board cases moves on with no fix round', async () => {
    const r = await runCi([known])
    assert.equal(r.out.stage, 'complete')
    assert.equal(fixRounds(r), 0)
    assert.equal(labels(r).filter((l) => l.includes(':ci-0')).length, 1)
  })
  test('a second inner failure gets a fix round', async () => {
    const r = await runCi([{ ...known, inner_failed: [BOARD_CMD, 'pnpm test'] }, ci()])
    assert.equal(fixRounds(r), 1)
    assert.equal(r.out.stage, 'complete')
  })
  test('a third board case gets a fix round', async () => {
    const r = await runCi([{ ...known, board_cases_failed: [...KNOWN, 'a new case fails'] }, ci()])
    assert.equal(fixRounds(r), 1)
  })
  test('overall fail with both lists empty gets a fix round', async () => {
    const r = await runCi([ci({ overall: 'fail' }), ci()])
    assert.equal(fixRounds(r), 1)
  })
  test('the same lists reworded in every note and step name give the same branch', async () => {
    const words = (s) => ({ ...s, steps: [{ name: 'zzz', status: 'fail', note: 'completely different words, everything fine' }] })
    const a = await runCi([known])
    const b = await runCi([words(known)])
    assert.equal(fixRounds(a), fixRounds(b))
    const c = await runCi([ci({ overall: 'fail', inner_failed: ['pnpm test'] }), ci()])
    const d = await runCi([words(ci({ overall: 'fail', inner_failed: ['pnpm test'] })), ci()])
    assert.equal(fixRounds(c), 1)
    assert.equal(fixRounds(d), 1)
  })
  test('overall pass with a non empty inner_failed gets a fix round', async () => { // rule: lists overrule overall
    const r = await runCi([ci({ overall: 'pass', inner_failed: ['pnpm test'] }), ci()])
    assert.equal(fixRounds(r), 1)
    assert.equal(r.out.stage, 'complete')
  })
  test('overall pass with a board case outside the known two gets a fix round', async () => {
    const r = await runCi([ci({ overall: 'pass', board_cases_failed: ['a new case fails'] }), ci()])
    assert.equal(fixRounds(r), 1)
  })
  test('overall pass with empty lists, or only the known cases, moves on', async () => {
    assert.equal(fixRounds(await runCi([ci()])), 0)
    assert.equal(fixRounds(await runCi([ci({ overall: 'pass', board_cases_failed: [...KNOWN] })])), 0)
  })
  test('the known list is a constant: an arg cannot whitelist a case', async () => {
    const r = await runCi(
      [{ ...known, board_cases_failed: [...KNOWN, 'sneaky'] }, ci()],
      { knownBoard: ['sneaky'], KNOWN_BOARD: ['sneaky'] },
    )
    assert.equal(fixRounds(r), 1)
  })
  test('three failing rounds end the lane as ci failing', async () => {
    const r = await runCi([ci({ overall: 'fail', inner_failed: ['pnpm test'] })])
    assert.equal(r.out.stage, 'ci failing')
    assert.equal(fixRounds(r), 2)
  })
  test('a fix round brief names the failing steps and never the board file', async () => {
    const r = await runCi([ci({ overall: 'fail', inner_failed: ['pnpm test'] }), ci()])
    const fix = r.calls.find((c) => c.label.includes(':ci-fix-0'))
    assert.ok(fix.prompt.includes('pnpm test'))
    assert.ok(fix.prompt.includes('Never edit .github/scripts/board-check.test.sh'))
  })
})

describe('CI wait', () => {
  test('the CI brief tells the runner to wait for no running ci-local, and keeps its own copy', async () => {
    const r = await run(noBuild, scripted())
    const c = r.calls.find((x) => x.label === 'T-1:ci-0')
    assert.ok(c.prompt.includes(WAIT))
    assert.ok(c.prompt.indexOf(WAIT) !== c.prompt.lastIndexOf(WAIT), 'the block copy and the CI copy are both present')
    assert.equal(c.opts.agentType, 'lls-test-runner')
  })
})

describe('red on base', () => {
  const lane = (over = {}, args = {}) => run({ ...ARGS, skipReview: true, ...args }, scripted(over))
  const fixRed = (r) => labels(r).filter((l) => l.includes(':fix-red')).length

  test('a build with no base commit is refused before any agent call', async () => { // rule: base required
    for (const base of [undefined, '', 'main', 'not a sha']) {
      const r = await run({ ...ARGS, base }, scripted())
      assert.equal(r.out.stage, 'no base', String(base))
      assert.equal(r.calls.length, 0)
    }
  })
  test('a lane with no build step needs no base', async () => {
    const r = await run({ ...noBuild, base: undefined }, scripted())
    assert.equal(r.out.stage, 'complete')
  })

  const blocks = {
    'a test that passes on the base': verify([redEntry({ base_exit: 0 })]),
    'a test that fails in the lane': verify([redEntry({ lane_exit: 1 })]),
    'a declared test with no result': verify([]),
    'a base failure with no excerpt': verify([redEntry({ base_failure_excerpt: '  ' })]),
  }
  for (const [name, v] of Object.entries(blocks)) {
    test(`${name}: one fix round with the entry, then the lane ends`, async () => { // rule: red on base
      const r = await lane({ ':verify': () => v })
      assert.equal(r.out.stage, 'red on base failed')
      assert.equal(fixRed(r), 1)
      assert.ok(labels(r).includes('T-1:verify-red'))
      assert.ok(!labels(r).some((l) => l.includes(':ci-')))
      assert.ok(r.calls.find((c) => c.label.includes(':fix-red')).prompt.includes(TEST_CMD))
    })
  }
  test('two tests sharing one cmd are each judged on their own file', async () => { // rule: red on base is keyed by file
    const two = () => build({ tests_added: [{ file: 'a.test.ts', cmd: TEST_CMD, support: [] }, { file: 'b.test.ts', cmd: TEST_CMD, support: [] }] })
    const bad = verify([redEntry({ file: 'a.test.ts' }), redEntry({ file: 'b.test.ts', base_exit: 0, base_failure_excerpt: '' })])
    const r = await lane({ ':build': two, ':fix-red': two, ':verify': () => bad })
    assert.equal(r.out.stage, 'red on base failed')
    assert.equal(fixRed(r), 1)
    assert.ok(r.calls.find((c) => c.label.includes(':fix-red')).prompt.includes('b.test.ts'))
  })
  test('two tests sharing one cmd that both fail on the base move on', async () => {
    const two = () => build({ tests_added: [{ file: 'a.test.ts', cmd: TEST_CMD, support: [] }, { file: 'b.test.ts', cmd: TEST_CMD, support: [] }] })
    const good = verify([redEntry({ file: 'b.test.ts' }), redEntry({ file: 'a.test.ts' })])
    const r = await lane({ ':build': two, ':verify': () => good })
    assert.equal(r.out.stage, 'complete')
    assert.equal(fixRed(r), 0)
  })
  test('two tests in one file with different cmds are each judged on file and cmd together', async () => { // rule: red on base is keyed by file and cmd
    const two = () => build({ tests_added: [{ file: 'm.rs', cmd: 'cargo test a', support: [], inline: true }, { file: 'm.rs', cmd: 'cargo test b', support: [], inline: true }] })
    const bad = verify([redEntry({ file: 'm.rs', cmd: 'cargo test a' }), redEntry({ file: 'm.rs', cmd: 'cargo test b', base_exit: 0, base_failure_excerpt: '' })])
    const r = await lane({ ':build': two, ':fix-red': two, ':verify': () => bad })
    assert.equal(r.out.stage, 'red on base failed')
    assert.equal(fixRed(r), 1)
    assert.ok(r.calls.find((c) => c.label.includes(':fix-red')).prompt.includes('cargo test b'))
  })
  test('two tests in one file with different cmds that both fail on the base move on, in either order', async () => {
    const two = () => build({ tests_added: [{ file: 'm.rs', cmd: 'cargo test a', support: [], inline: true }, { file: 'm.rs', cmd: 'cargo test b', support: [], inline: true }] })
    const a = redEntry({ file: 'm.rs', cmd: 'cargo test a' }), b = redEntry({ file: 'm.rs', cmd: 'cargo test b' })
    for (const order of [[a, b], [b, a]]) {
      const r = await lane({ ':build': two, ':verify': () => verify(order) })
      assert.equal(r.out.stage, 'complete')
      assert.equal(fixRed(r), 0)
    }
  })
  test('the same file and cmd declared twice is refused', async () => { // rule: a declared test is unique by file and cmd
    const dup = () => build({ tests_added: [{ file: 'm.rs', cmd: 'cargo test a', support: [], inline: false }, { file: 'm.rs', cmd: 'cargo test a', support: [], inline: false }] })
    const r = await lane({ ':build': dup, ':fix-red': dup, ':verify': () => verify([redEntry({ file: 'm.rs', cmd: 'cargo test a' })]) })
    assert.equal(r.out.stage, 'red on base failed')
    assert.equal(fixRed(r), 1)
  })
  test('tests declared together with no_behaviour_change are refused, one passing on the base', async () => { // rule: tests and no_behaviour_change are exclusive
    const both = () => build({ no_behaviour_change: true, no_behaviour_change_reason: 'tests only' })
    const r = await lane({ ':build': both, ':fix-red': both, ':verify': () => verify([redEntry({ base_exit: 0 })]) })
    assert.equal(r.out.stage, 'red on base failed')
    assert.equal(fixRed(r), 1)
  })
  test('tests declared together with no_behaviour_change and all red on the base are refused too', async () => {
    const both = () => build({ no_behaviour_change: true, no_behaviour_change_reason: 'tests only' })
    const r = await lane({ ':build': both, ':fix-red': both })
    assert.equal(r.out.stage, 'red on base failed')
  })
  test('the no_behaviour_change reason reaches every review brief', async () => { // rule: the reviewer sees the no_behaviour_change reason
    const nb = build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'rename only, no logic' })
    const r = await run({ ...ARGS, maxReview: 2 }, scripted({
      ':build': () => nb, ':verify': () => verify([]),
      ':review-': (n) => (n === 1 ? { findings: [{ severity: 'minor', file: 'f', claim: 'c', evidence: 'e', fix: 'x' }] } : undefined),
    }))
    const reviews = r.calls.filter((c) => c.label.includes(':review-'))
    assert.equal(reviews.length, 2)
    for (const c of reviews) assert.ok(c.prompt.includes('rename only, no logic'), c.label)
  })
  test('the verify brief copies only the test module of an inline test onto the base', async () => { // rule: an inline test is applied alone
    const r = await lane()
    const v = r.calls.find((c) => c.label === 'T-1:verify').prompt
    assert.ok(v.includes('inline is true'))
    assert.ok(v.includes('only its test module'))
    assert.ok(v.includes('file and cmd together'))
    assert.ok(!v.includes('the file tells them apart'))
    const item = r.calls.find((c) => c.label === 'T-1:build').opts.schema.properties.tests_added.items
    assert.ok(item.required.includes('inline') && item.properties.inline)
  })
  test('the red_on_base item schema asks for the file', async () => {
    const r = await lane()
    const item = r.calls.find((c) => c.label === 'T-1:verify').opts.schema.properties.red_on_base.items
    assert.ok(item.required.includes('file') && item.properties.file)
  })
  test('the base failure excerpts reach every review brief', async () => { // rule: the reviewer sees the base failure
    const v = verify([redEntry({ base_failure_excerpt: "Error: Cannot find module 'vitest'" })])
    const r = await run({ ...ARGS, maxReview: 2 }, scripted({
      ':verify': () => v,
      ':review-': (n) => (n === 1 ? { findings: [{ severity: 'minor', file: 'f', claim: 'c', evidence: 'e', fix: 'x' }] } : undefined),
    }))
    const reviews = r.calls.filter((c) => c.label.includes(':review-'))
    assert.equal(reviews.length, 2)
    for (const c of reviews) assert.ok(c.prompt.includes("Cannot find module 'vitest'"), c.label)
    assert.equal(r.out.redOnBase[0].base_failure_excerpt, "Error: Cannot find module 'vitest'")
  })
  test('a review brief with no declared test names none', async () => {
    const r = await run({ ...noBuild, skipReview: false }, scripted())
    const rv = r.calls.find((c) => c.label.includes(':review-'))
    assert.ok(rv)
    assert.ok(!rv.prompt.includes('Base failure excerpts'))
    assert.ok(!rv.prompt.includes('The builder declared no_behaviour_change'))
  })
  describe('a test declared in the fix-verify round', () => { // rule: the latest report is gated against a verifier run made after it
    const claim = [{ claim: 'c', verdict: 'contradicted', evidence: 'e' }]
    const fixNew = () => build({ tests_added: [{ file: 't.test.mjs', cmd: TEST_CMD, support: [], inline: false }, { file: 'new.test.mjs', cmd: 'node --test new.test.mjs', support: [], inline: false }] })
    const newRed = redEntry({ file: 'new.test.mjs', cmd: 'node --test new.test.mjs' })
    test('with no red_on_base result it is refused', async () => {
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify([redEntry()])), ':fix-verify': fixNew, ':fix-red': fixNew })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('with a red result it moves on, after a second verify', async () => {
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify([redEntry(), newRed])), ':fix-verify': fixNew })
      assert.equal(r.out.stage, 'complete')
      assert.ok(labels(r).includes('T-1:verify-fix'))
      assert.equal(fixRed(r), 0)
    })
  })
  describe('a declared test is kept across every gated report', () => { // rule: the union of declared tests is kept
    const claim = [{ claim: 'c', verdict: 'contradicted', evidence: 'e' }]
    const T2 = { file: 'new.test.mjs', cmd: 'node --test new.test.mjs', support: [], inline: false }
    const T1 = { file: 't.test.mjs', cmd: TEST_CMD, support: [], inline: false }
    const red2 = redEntry({ file: T2.file, cmd: T2.cmd })
    // A builder is a fresh subagent: it knows only its prompt. This one declares exactly the candidate tests whose cmd its prompt names.
    const fromPrompt = (cands) => (n, call) => build({ tests_added: cands.filter((t) => call.prompt.includes(t.cmd)) })
    test('the fix-red brief carries every test declared so far, so a builder that sees only the brief reaches complete', async () => { // rule: the briefs carry the declared list
      const two = () => build({ tests_added: [T1, T2] })
      const r = await lane({ ':build': two, ':verify': (n) => (n === 1 ? verify([redEntry(), { ...red2, base_exit: 0 }]) : verify([redEntry(), red2])), ':fix-red': fromPrompt([T1, T2]) })
      assert.equal(r.out.stage, 'complete')
    })
    test('the fix-verify and the fix-red briefs carry the union, so a brief only builder reaches complete', async () => {
      const T3 = { file: 'third.test.mjs', cmd: 'node --test third.test.mjs', support: [], inline: false }
      const red3 = redEntry({ file: T3.file, cmd: T3.cmd })
      const two = () => build({ tests_added: [T1, T2] })
      const v = (n) => (n === 1 ? verify([redEntry(), red2], claim) : n === 2 ? verify([redEntry(), { ...red2, base_exit: 0 }, red3]) : verify([redEntry(), red2, red3]))
      const fv = (n, call) => build({ tests_added: [T1, T2, T3].filter((t) => call.prompt.includes(t.cmd) || t === T3) })
      const r = await lane({ ':build': two, ':verify': v, ':fix-verify': fv, ':fix-red': fromPrompt([T1, T2, T3]) })
      assert.equal(r.out.stage, 'complete')
    })
    test('the fix-verify brief alone carries the declared list: a brief only builder reaches complete with no fix-red round', async () => { // rule: the briefs carry the declared list
      const T3 = { file: 'third.test.mjs', cmd: 'node --test third.test.mjs', support: [], inline: false }
      const red3 = redEntry({ file: T3.file, cmd: T3.cmd })
      const two = () => build({ tests_added: [T1, T2] })
      const v = (n) => (n === 1 ? verify([redEntry(), red2], claim) : verify([redEntry(), red2, red3]))
      const fv = (n, call) => build({ tests_added: [T1, T2].filter((t) => call.prompt.includes(t.cmd)).concat([T3]) })
      const r = await lane({ ':build': two, ':verify': v, ':fix-verify': fv })
      assert.equal(r.out.stage, 'complete')
      assert.equal(fixRed(r), 0)
    })
    test('the fix-verify and the fix-red briefs carry each live entry with its support and inline fields', async () => { // rule: the briefs carry the declared list
      const TS = { file: 'helper.test.mjs', cmd: 'node --test helper.test.mjs', support: ['helper.mjs'], inline: true }
      const redS = redEntry({ file: TS.file, cmd: TS.cmd })
      const seenLists = []
      const grab = (call) => { const m = call.prompt.match(/Tests declared so far[^\[]*(\[.*?\])\./); seenLists.push(m ? JSON.parse(m[1]) : null) }
      const r = await lane({
        ':build': () => build({ tests_added: [T1, TS] }),
        ':verify': (n) => (n === 1 ? verify([redEntry(), redS], claim) : n === 2 ? verify([redEntry(), { ...redS, base_exit: 0 }]) : verify([redEntry(), redS])),
        ':fix-verify': (n, call) => { grab(call); return build({ tests_added: [T1, TS] }) },
        ':fix-red': (n, call) => { grab(call); return build({ tests_added: [T1, TS] }) },
      })
      assert.equal(r.out.stage, 'complete')
      assert.equal(seenLists.length, 2)
      for (const l of seenLists) assert.deepEqual(l.filter((e) => e.file === TS.file), [TS])
    })
    const failsOnBase = (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })], claim) : undefined)
    test('fix-verify drops a test that passed on the base: refused', async () => { // rule: a dropped test is refused
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })], claim) : verify([red2])), ':fix-verify': () => build({ tests_added: [T2] }), ':fix-red': () => build({ tests_added: [T2] }) })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('fix-verify redeclares both tests, both red: moves on', async () => {
      const both = () => build({ tests_added: [T1, T2] })
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify([redEntry(), red2])), ':fix-verify': both })
      assert.equal(r.out.stage, 'complete')
      assert.equal(fixRed(r), 0)
    })
    test('fix-verify swaps the test for no_behaviour_change: refused', async () => {
      const nb = () => build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'refactor only' })
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })], claim) : verify([])), ':fix-verify': nb, ':fix-red': nb })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('fix-red returns no_behaviour_change after a test passed on the base: refused', async () => {
      const nb = () => build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'refactor only' })
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })]) : undefined), ':fix-red': nb })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('no_behaviour_change is refused even when every earlier test is listed as dropped with a reason', async () => { // rule: no_behaviour_change is refused once a test was declared
      const nb = () => build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'refactor only', dropped_tests: [{ file: T1.file, cmd: T1.cmd, reason: 'gone' }] })
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })]) : undefined), ':fix-red': nb })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('fix-red drops one of two declared tests: refused', async () => {
      const two = () => build({ tests_added: [T1, T2] })
      const r = await lane({ ':build': two, ':verify': (n) => (n === 1 ? verify([redEntry(), { ...red2, base_exit: 0 }]) : verify([redEntry()])), ':fix-red': () => build({ tests_added: [T1] }) })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('a dropped test with a reason is permitted and the reason is kept', async () => {
      const drop = () => build({ tests_added: [T2], dropped_tests: [{ file: T1.file, cmd: T1.cmd, reason: 'file deleted, folded into new.test.mjs' }] })
      const r = await run({ ...ARGS, maxReview: 1 }, scripted({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify([red2])), ':fix-verify': drop }))
      assert.equal(r.out.stage, 'complete')
      assert.ok(r.out.decisions.some((d) => d.includes('folded into new.test.mjs')))
      const rv = r.calls.find((c) => c.label.includes(':review-')).prompt // rule: a dropped test's reason reaches every review brief
      assert.ok(rv.includes('folded into new.test.mjs') && rv.includes(T1.file))
    })
    test('a dropped test with a blank reason is refused', async () => {
      const drop = () => build({ tests_added: [T2], dropped_tests: [{ file: T1.file, cmd: T1.cmd, reason: ' ' }] })
      const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify([red2])), ':fix-verify': drop, ':fix-red': drop })
      assert.equal(r.out.stage, 'red on base failed')
    })
    test('every verifier round is kept in out.redOnBase, tagged, and reaches the review brief', async () => {
      const both = () => build({ tests_added: [T1, T2] })
      const r = await run({ ...ARGS, maxReview: 1 }, scripted({
        ':verify': (n) => (n === 1 ? verify([redEntry({ base_failure_excerpt: 'round one excerpt' })], claim) : verify([redEntry({ base_failure_excerpt: 'round two excerpt' }), red2])),
        ':fix-verify': both,
      }))
      assert.equal(r.out.stage, 'complete')
      assert.deepEqual(r.out.redOnBase.map((x) => x.round), ['verify', 'verify-fix', 'verify-fix'])
      const rv = r.calls.find((c) => c.label.includes(':review-')).prompt
      assert.ok(rv.includes('round one excerpt') && rv.includes('round two excerpt'))
    })
    test('the review brief says no red on base run happened only when no round ran one', async () => {
      const nb = build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'rename only' })
      const none = await run({ ...ARGS, maxReview: 1 }, scripted({ ':build': () => nb, ':verify': () => verify([]) }))
      assert.ok(none.calls.find((c) => c.label.includes(':review-')).prompt.includes('no red on base run happened'))
      const ran = await run({ ...ARGS, maxReview: 1 }, scripted({ ':verify': () => verify() }))
      assert.ok(!ran.calls.find((c) => c.label.includes(':review-')).prompt.includes('no red on base run happened'))
    })
    test('with no build step, fix-verify gets no verify-fix run and is not gated', async () => {
      const r = await run(noBuild, scripted({ ':verify': () => verify([], claim) }))
      assert.equal(r.out.stage, 'complete')
      assert.ok(labels(r).includes('T-1:fix-verify'))
      assert.ok(!labels(r).includes('T-1:verify-fix'))
    })
  })
  test('no test declared and no no_behaviour_change ends the lane after one fix round', async () => {
    const r = await lane({ ':build': () => build({ tests_added: [] }), ':fix-red': () => build({ tests_added: [] }) })
    assert.equal(r.out.stage, 'red on base failed')
    assert.equal(fixRed(r), 1)
  })
  test('no_behaviour_change without a reason is refused', async () => {
    const nb = build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: ' ' })
    const r = await lane({ ':build': () => nb, ':fix-red': () => nb })
    assert.equal(r.out.stage, 'red on base failed')
  })

  test('fails on base and passes in the lane moves on, with no fix round', async () => {
    const r = await lane()
    assert.equal(r.out.stage, 'complete')
    assert.equal(fixRed(r), 0)
  })
  test('the verify brief names the base, runs without a worktree and carries the steps', async () => {
    const r = await lane()
    const v = r.calls.find((c) => c.label === 'T-1:verify').prompt
    assert.ok(v.includes('archive a3b93f5'))
    assert.ok(v.includes('red_on_base'))
    assert.ok(v.includes('CARGO_TARGET_DIR'))
    assert.ok(v.includes('mktemp -d'))
    assert.ok(!/git worktree add/.test(v))
  })
  test('a failed first round that the fix repairs moves on', async () => {
    const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry({ base_exit: 0 })]) : undefined) })
    assert.equal(r.out.stage, 'complete')
    assert.equal(fixRed(r), 1)
  })
  test('no_behaviour_change with a reason moves on and the reason is kept in decisions', async () => {
    const nb = build({ tests_added: [], no_behaviour_change: true, no_behaviour_change_reason: 'docs only edit' })
    const r = await lane({ ':build': () => nb })
    assert.equal(r.out.stage, 'complete')
    assert.equal(fixRed(r), 0)
    assert.ok(r.out.decisions.some((d) => d.includes('docs only edit')))
  })
})

describe('behaviour of a running lane is kept', () => {
  test('a failed agent ends the lane at its stage', async () => {
    assert.equal((await run(ARGS, scripted({ ':build': () => null }))).out.stage, 'build failed')
    assert.equal((await run(ARGS, scripted({ ':verify': () => null }))).out.stage, 'verify failed')
    assert.equal((await run(ARGS, scripted({ ':review-': () => null }))).out.stage, 'review pass 1 failed')
    assert.equal((await run(ARGS, scripted({ ':ci-': () => null }))).out.stage, 'ci agent failed')
  })
  test('a review finding gets one fix round, then a clean pass', async () => {
    const r = await run(ARGS, scripted({
      ':review-': (n) => (n === 1 ? { findings: [{ severity: 'minor', file: 'f', claim: 'c', evidence: 'e', fix: 'x' }] } : undefined),
    }))
    assert.equal(r.out.stage, 'complete')
    assert.equal(r.out.reviewClean, true)
    assert.equal(r.out.reviewPasses, 2)
  })
})

describe('snapshot names', () => { // rule: a relaunched lane never reuses a snapshot name
  const lane = (over = {}, args = {}) => run({ ...ARGS, skipReview: true, ...args }, scripted(over))
  test('with snapTag the build brief names <key>-<snapTag>1', async () => {
    const r = await lane({}, { snapTag: 'r2' })
    assert.ok(r.calls.find((c) => c.label.endsWith(':build')).prompt.includes('T-1-r21 '))
  })
  test('with no snapTag the name is <key>-c1', async () => {
    const r = await lane()
    assert.ok(r.calls.find((c) => c.label.endsWith(':build')).prompt.includes('T-1-c1 '))
  })
  test('the fix brief names the next number under the tag', async () => {
    const claim = [{ claim: 'c', verdict: 'contradicted', evidence: 'e' }]
    const r = await lane({ ':verify': (n) => (n === 1 ? verify([redEntry()], claim) : verify()) }, { snapTag: 'r2' })
    assert.ok(r.calls.find((c) => c.label.includes(':fix-verify')).prompt.includes('T-1-r22 '))
  })
})

describe('a test dropped in fix-verify, then a fix-red round', () => { // rule: the declared list marks a dropped test with its reason
  const claim = [{ claim: 'c', verdict: 'contradicted', evidence: 'e' }]
  const T1 = { file: 't.test.mjs', cmd: TEST_CMD, support: [], inline: false }
  const T2 = { file: 'new.test.mjs', cmd: 'node --test new.test.mjs', support: [], inline: false }
  const red2 = redEntry({ file: T2.file, cmd: T2.cmd })
  test('a brief only fix-red builder does not redeclare the dropped test and reaches complete', async () => {
    const two = () => build({ tests_added: [T1, T2] })
    const drop = () => build({ tests_added: [T2], dropped_tests: [{ file: T1.file, cmd: T1.cmd, reason: 'file deleted, folded in' }] })
    // a builder that sees only its brief: it repeats every listed test verbatim unless the brief marks it dropped
    const fromBrief = (n, call) => {
      const m = call.prompt.match(/Tests declared so far[^\[]*(\[.*?\])\./)
      const listed = JSON.parse(m[1])
      const live = listed.filter((t) => !call.prompt.includes('"dropped":"file deleted, folded in') || t.file !== T1.file)
      return build({ tests_added: live.map(({ file, cmd, support, inline }) => ({ file, cmd, support, inline })), dropped_tests: [{ file: T1.file, cmd: T1.cmd, reason: 'file deleted, folded in' }] })
    }
    const v = (n) => (n === 1 ? verify([redEntry(), red2], claim) : n === 2 ? verify([{ ...red2, base_exit: 0 }]) : verify([red2]))
    const r = await run({ ...ARGS, skipReview: true }, scripted({ ':build': two, ':verify': v, ':fix-verify': drop, ':fix-red': fromBrief }))
    assert.equal(r.out.stage, 'complete')
    assert.ok(r.calls.find((c) => c.label.includes(':fix-red')).prompt.includes('"dropped":"file deleted, folded in'))
  })
})
