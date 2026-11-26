// The accessibility gate (backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md): one axe scan of the page as the learner sees it,
// cut down to what fails the suite. Every scan test goes through violationsFor, and so do the negative controls that plant a
// fault for the gate to report. The other controls do not: they check the table (broad, namesOne, stillNeeded), its owners
// (unowned) or the raw axe run (switchedOff), each through its own function below (spec, "Negative controls").
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** WCAG 2.1, levels A and AA (spec, "Standard"). The control "every level of the standard is scanned" plants one fault per tag. */
export const TAGS: string[] = [
  'wcag2a', // rule: standard-wcag2a
  'wcag2aa', // rule: standard-wcag2aa
  'wcag21a', // rule: standard-wcag21a
  'wcag21aa', // rule: standard-wcag21aa
]

/** The impacts that fail the suite (spec, "Gate"). */
export const FAILING: string[] = [
  'serious', // rule: serious-fails
  'critical', // rule: critical-fails
]

/** The campus a page draws: the live one (every window address draws it behind the window) or the sample one at /demo. */
export type Campus = 'live' | 'demo'

/** The page under scan: its name in the report, and the campus it draws (null for a page that draws none). */
export type Where = { label: string; campus: Campus | null }

/**
 * One rule allowed on one element while the ticket named rewrites that element (spec, "Exclusions").
 * Only for apps/web/src/iso and apps/web/src/windows. The same rule outside the element still fails.
 */
export type Allowed = {
  /** The axe rule id. */
  rule: string
  /** One element, named exactly. A node is allowed only when it is that element or sits inside it. */
  selector: string
  /** The ticket that rewrites the element and removes this line. */
  ticket: string
  /** The campus that draws the element; the line applies on no page that draws another campus, or none. */
  campus: Campus
  /** Set when the campus draws the element only once the learner has bookmarked a folder; the stale check then looks at that campus. */
  state?: 'bookmarked'
}

const LABEL = 'label-content-name-mismatch'
/** One button drawn on the campus map, by its whole id: never a part of an id, so a new course or desk is not excused. */
export const button = (id: string) => `.iso svg g.hit[role="button"][data-id="${id}"]` // rule: allowed-whole-id

// Each of these is a button drawn on the campus map whose painted words are not in its spoken name
// (WCAG 2.5.3, Label in Name). The campus drawing is being rewritten by LLS-45, whose acceptance criterion 9
// owns the fix and deletes these lines. accessibility.spec.ts fails when a line is no longer needed (the stale
// check), and when the ticket named is off the board, Done, or silent about the rule (the owner check).
export const ALLOWED: Allowed[] = [
  // LLS-45: a whiteboard paints "Today's lesson", the lesson and "Open lesson"; its name starts "Whiteboard: today's lesson, ...".
  { rule: LABEL, selector: button('sample-school/sample/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'live' }, // rule: allowed-live-sample-whiteboard
  { rule: LABEL, selector: button('mathematics/essential-maths/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'live' }, // rule: allowed-live-essential-maths-whiteboard
  { rule: LABEL, selector: button('sample/sample-course/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-sample-course-whiteboard
  { rule: LABEL, selector: button('sample/second-course/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-second-course-whiteboard
  { rule: LABEL, selector: button('ai-engineering/large-course/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-large-course-whiteboard
  { rule: LABEL, selector: button('maths/algebra/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-algebra-whiteboard
  { rule: LABEL, selector: button('maths/geometry/whiteboard/whiteboard/9'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-geometry-whiteboard
  // LLS-45: a lecture screen paints "Roadmap" and the season numbers; its name is "Roadmap: 32 stops, 0 done, ...".
  { rule: LABEL, selector: button('sample-school/sample/lecture/screen/1'), ticket: 'LLS-45', campus: 'live' }, // rule: allowed-live-sample-screen
  { rule: LABEL, selector: button('mathematics/essential-maths/lecture/screen/1'), ticket: 'LLS-45', campus: 'live' }, // rule: allowed-live-essential-maths-screen
  { rule: LABEL, selector: button('sample/sample-course/lecture/screen/1'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-sample-course-screen
  { rule: LABEL, selector: button('sample/second-course/lecture/screen/1'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-second-course-screen
  { rule: LABEL, selector: button('ai-engineering/large-course/lecture/screen/1'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-large-course-screen
  { rule: LABEL, selector: button('maths/algebra/lecture/screen/1'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-algebra-screen
  { rule: LABEL, selector: button('maths/geometry/lecture/screen/1'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-geometry-screen
  // LLS-45: a bookmarked cheat sheet folder on a desk paints "1.4 Cheat"; its name starts "Cheat sheet: 1.4, ...".
  { rule: LABEL, selector: button('ai-engineering/large-course/desks/s1/s1-e4/sheet'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-large-course-desk-sheet
  // LLS-45: a bookmarked flash cards folder on a desk paints "1.4 Cards"; its name starts "Flash cards: 1.4, ...".
  { rule: LABEL, selector: button('ai-engineering/large-course/desks/s1/s1-e4/cards'), ticket: 'LLS-45', campus: 'demo' }, // rule: allowed-demo-large-course-desk-cards
  // LLS-45: the same two folders on the live campus, once a learner has bookmarked them; they paint "1.1 Cheat" and "1.1 Cards".
  // Only the one episode the scan bookmarks is excused: a folder of any other episode has another id, and fails.
  { rule: LABEL, selector: button('mathematics/essential-maths/desks/season-1/logs-turn-products-into-sums/sheet'), ticket: 'LLS-45', campus: 'live', state: 'bookmarked' }, // rule: allowed-live-essential-maths-desk-sheet
  { rule: LABEL, selector: button('mathematics/essential-maths/desks/season-1/logs-turn-products-into-sums/cards'), ticket: 'LLS-45', campus: 'live', state: 'bookmarked' }, // rule: allowed-live-essential-maths-desk-cards
]

/** The whole of a selector that button makes: one campus button, its id compared whole, and nothing before or after it. */
const ONE_BUTTON = /^\.iso svg g\.hit\[role="button"\]\[data-id="[^"]+"\]$/

/**
 * The exclusions written wider than one campus button (spec, "Exclusions", item 1), each with its reason. A line typed by hand,
 * such as ".iso" or a part of an id, is one of them: every line is the selector that button makes, and no other.
 */
export function broad(allowed: Allowed[]): string[] {
  const out: string[] = []
  for (const a of allowed) if (!ONE_BUTTON.test(a.selector)) out.push(`${a.ticket}: ${a.selector} is not one campus button named by its whole id`) // rule: allowed-names-one-button
  return out
}

/** Does this exclusion name one element of the page as it stands: not none, and not several? */
export async function namesOne(page: Page, a: Allowed): Promise<boolean> {
  let ok = true
  ok &&= (await page.locator(a.selector).count()) === 1 // rule: allowed-names-one-element
  return ok
}

export type Finding = { rule: string; impact: string; target: string; summary: string; help: string }

/** Wait until the page has stopped changing colour: fonts loaded, and every short animation (a window fading in, a highlight swiping) finished. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    const short = document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().endTime ?? Infinity) <= 2000)
    await Promise.all(short.map((a) => a.finished.catch(() => undefined)))
  })
}

/** Is the node axe found inside the element an exclusion names? Decided in the page, by containment, never by matching selector text. */
async function inside(page: Page, target: string, selector: string): Promise<boolean> {
  return page.evaluate(([t, s]) => document.querySelector(t!)?.closest(s!) != null, [target, selector])
}

/**
 * The one axe run of the gate. The tag set is the only option set, once. A later options, withRules or withTags call would
 * replace it; disableRules would keep it but switch a rule off for every page, which the spec forbids (installed source,
 * @axe-core/playwright 4.14.0, dist/index.mjs). No rule is disabled, here or anywhere: switchedOff below fails the suite if one is.
 * No include or exclude call either: each narrows the run to a part of the page (same source), and the spec has every scan cover
 * the whole document. The control "the gate scans inside a window" in accessibility.spec.ts fails when the windows are left out.
 */
export const gate = (page: Page) => new AxeBuilder({ page }).withTags(TAGS)

/** Run axe on the page once it has settled. The scan and the check on the scan both run here, so the check reads the run the gate makes. */
async function run(page: Page, builder: AxeBuilder = gate(page)) {
  await settle(page)
  return builder.analyze()
}

/**
 * The rules of the standard that a run did not run (spec, "Gate": no rule is switched off). axe files every rule it ran under
 * violations, passes, incomplete or inapplicable, so a rule in none of the four did not run. The rules of the standard are read
 * from the axe that the run put in the page: those that carry one of TAGS, less the ones axe itself holds back (installed
 * source, axe-core 4.14.0, axe.js, getRules and matchTags).
 * This reads the raw run, not violationsFor: a filter added there that drops the findings of a rule is not seen here.
 */
export async function switchedOff(page: Page, builder?: AxeBuilder): Promise<{ standard: string[]; off: string[] }> {
  const results = await run(page, builder)
  const ran = new Set([...results.violations, ...results.passes, ...results.incomplete, ...results.inapplicable].map((r) => r.id))
  const standard = await page.evaluate((tags) => {
    const axe = (window as unknown as { axe: { getRules(tags: string[]): { ruleId: string; enabled: boolean }[] } }).axe
    return axe.getRules(tags).filter((r) => r.enabled).map((r) => r.ruleId)
  }, TAGS)
  const off: string[] = []
  for (const id of standard) if (!ran.has(id)) off.push(id) // rule: no-rule-disabled
  return { standard, off }
}

/** Every finding axe reports on the page as it stands, of any impact, one per node. */
export async function scan(page: Page): Promise<Finding[]> {
  const results = await run(page)
  return results.violations.flatMap((v) =>
    v.nodes.map((n) => ({
      rule: v.id,
      impact: String(n.impact ?? v.impact),
      // A node in the page itself has a one part target; a node in a frame or a shadow tree has more, and no exclusion can match it.
      target: n.target.length === 1 && typeof n.target[0] === 'string' ? n.target[0] : JSON.stringify(n.target),
      summary: n.failureSummary ?? '',
      help: v.helpUrl,
    })),
  )
}

/** Does this exclusion name this finding: the same rule, on its element? */
export async function covers(page: Page, a: Allowed, f: Finding): Promise<boolean> {
  let ok = true
  ok &&= a.rule === f.rule // rule: allowed-rule-matches
  ok &&= await inside(page, f.target, a.selector) // rule: allowed-node-inside
  return ok
}

/** Does this exclusion excuse this finding on a page that draws this campus? */
export async function allows(page: Page, a: Allowed, f: Finding, campus: Campus | null): Promise<boolean> {
  let ok = true
  ok &&= a.campus === campus // rule: allowed-campus-matches
  ok &&= await covers(page, a, f)
  return ok
}

/** What fails the suite on this page: the serious and critical findings that no exclusion covers. */
export async function violationsFor(page: Page, where: Where, allowed: Allowed[] = ALLOWED): Promise<Finding[]> {
  let found = await scan(page)
  // Moderate and minor findings are noted on the test, and do not fail it.
  for (const f of found) if (!FAILING.includes(f.impact)) test.info().annotations.push({ type: `axe ${f.impact}`, description: `${where.label}: ${f.rule} at ${f.target}` }) // rule: lesser-impacts-noted
  found = found.filter((f) => FAILING.includes(f.impact)) // rule: only-failing-impacts-fail
  const kept: Finding[] = []
  for (const f of found) {
    let excused = false
    for (const a of allowed) excused ||= await allows(page, a, f, where.campus)
    if (!excused) kept.push(f)
  }
  return kept
}

/** Is this exclusion still needed: does its rule still fire on its element on the page as it stands? */
export async function stillNeeded(page: Page, a: Allowed): Promise<boolean> {
  for (const f of await scan(page)) if (await covers(page, a, f)) return true // rule: stale-exclusion-fails
  return false
}

/**
 * The exclusions that have no owner (spec, "Exclusions", item 4), each with its reason: the ticket named is not on the board,
 * or is Done, or does not name the rule it is to fix. `read` gives a ticket's file, or null when backlog/tasks holds none.
 */
export function unowned(allowed: Allowed[], read: (ticket: string) => string | null): string[] {
  const out: string[] = []
  for (const ticket of new Set(allowed.map((a) => a.ticket))) {
    const text = read(ticket)
    // The status is read from the front matter, the block between the first two "---" lines.
    const front = text?.split(/^---$/m)[1] ?? ''
    if (text === null) out.push(`${ticket}: no ticket in backlog/tasks`) // rule: owner-ticket-exists
    if (/^status:\s*['"]?Done['"]?\s*$/m.test(front)) out.push(`${ticket}: the ticket is Done`) // rule: owner-ticket-open
    const rules = new Set(allowed.filter((a) => a.ticket === ticket).map((a) => a.rule))
    for (const rule of rules) if (text !== null && !text.includes(rule)) out.push(`${ticket}: the ticket does not name ${rule}`) // rule: owner-ticket-names-rule
  }
  return out
}

/** The gate: fails, naming the page, the rule, the impact and the element, when the page has a serious or critical violation. */
export async function expectNoSeriousViolations(page: Page, where: Where) {
  const found = await violationsFor(page, where)
  const lines = found.map((f) => `${f.rule} (${f.impact}) at ${f.target}\n    ${f.summary.replace(/\n\s*/g, '\n    ')}\n    ${f.help}`)
  expect(lines, `serious or critical accessibility violations on ${where.label}`).toEqual([])
}
