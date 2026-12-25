import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLAN, STARTED, startedNotInPlan } from './plan'

const ROOT = join(import.meta.dirname, '../../../../')
const OUTLINE = readFileSync(join(ROOT, 'courses/ai-engineering/docs/outline.md'), 'utf8')

// The section of the outline under one "## " heading, up to the next one.
const section = (heading: string) => {
  const start = OUTLINE.indexOf(`\n## ${heading}\n`)
  expect(start, `no section "${heading}"`).toBeGreaterThan(-1)
  const rest = OUTLINE.slice(start + 1)
  const end = rest.indexOf('\n## ', 3)
  return end === -1 ? rest : rest.slice(0, end)
}
const cells = (row: string) => row.split('|').slice(1, -1).map((c) => c.trim())

type Parsed = { code: string; title: string; purpose: string; count: number; courses: { code: string; title: string }[] }
function outline(): Parsed[] {
  const schools = section('The schools')
    .split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| School ') && !l.startsWith('| ---'))
    .map(cells)
  const courses = section('The courses')
  const parsed = schools.map(([title, code, count, purpose]) => {
    const block = courses.split('\n### ').find((b) => b.startsWith(`${title}\n`))
    expect(block, `no "### ${title}" in The courses`).toBeDefined()
    // The "MATH 101 idea" header row of the maths table does not match: it is not a code and three digits.
    const rows = block!
      .split('\n')
      .filter((l) => /^\| [A-Z]+ \d{3} \|/.test(l))
      .map((l) => ({ code: cells(l)[0]!, title: cells(l)[1]! }))
      .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    return { code: code!, title: title!, purpose: purpose!, count: Number(count), courses: rows }
  })
  // The parser proves itself: a broken pattern cannot pass empty.
  expect(parsed).toHaveLength(8)
  for (const s of parsed) expect(s.courses.length, s.title).toBeGreaterThan(0)
  return parsed
}

describe('PLAN', () => {
  it('equals the outline: eight schools in order, each with its courses sorted by code', () => {
    const want = outline()
    expect(PLAN.map(({ code, title, purpose }) => ({ code, title, purpose }))).toEqual(want.map(({ code, title, purpose }) => ({ code, title, purpose })))
    for (const [i, s] of want.entries()) {
      expect(s.courses.length, `${s.title}: the Courses cell`).toBe(s.count)
      expect(PLAN[i]!.courses, s.title).toEqual(s.courses) // rule: plan-equals-outline
    }
    expect(PLAN.flatMap((s) => s.courses)).toHaveLength(67)
  })

  it('names, for every course.json title that carries a code, the PLAN course with the same title', () => {
    const planned = new Map(PLAN.flatMap((s) => s.courses).map((c) => [c.code, c.title]))
    const dirs = readdirSync(join(ROOT, 'courses'), { withFileTypes: true }).filter((d) => d.isDirectory())
    let checked = 0
    for (const d of dirs) {
      let json: { title: string }
      try {
        json = JSON.parse(readFileSync(join(ROOT, 'courses', d.name, 'course.json'), 'utf8'))
      } catch {
        continue
      }
      const m = /^([A-Z]+ \d{3}): (.*)$/.exec(json.title)
      if (!m) continue
      checked += 1
      expect(planned.get(m[1]!), `${d.name}: ${json.title}`).toBe(m[2]) // rule: plan-title-matches-course-json
    }
    expect(checked, 'at least MATH 101 carries a code').toBeGreaterThan(0)
  })

  it('has every STARTED code in PLAN', () => {
    expect(startedNotInPlan(STARTED)).toEqual([])
  })

  it('reports a STARTED code that is not in PLAN, and passes one that is (the check can fail)', () => {
    expect(startedNotInPlan(['MATH 101', 'MATH 999'])).toEqual(['MATH 999']) // rule: started-codes-in-plan
    expect(startedNotInPlan(['MATH 101', 'ML 202'])).toEqual([])
  })
})
