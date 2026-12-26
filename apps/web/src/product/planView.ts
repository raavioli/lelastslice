// The university as the product page draws it (docs/specs/product-page.md, "The university"): the planned schools and
// courses joined to the live catalogue. A pure rule, so the page and its tests share one reading.
import type { CourseRow, Curriculum } from './curriculum'
import type { PlanSchool } from './plan'

export type TileState = 'live' | 'started' | 'planned'
/** The word each state is written as, on the product page and on the campus map's school card. */
export const STATE_WORD: Record<TileState, string> = { live: 'Live', started: 'Being written', planned: 'Planned' }
/** The line under the legend of states, on the product page and on the campus map's school card. */
export const LEGEND_NOTE = 'Planned means not written yet. Names may change before a course opens.' // rule: no-soon-word

/** code is null for a live course the plan does not list. to is set for a live tile only. */
export type Tile = { key: string; code: string | null; title: string; state: TileState; to: string | null; live: number; total: number }
/** purpose is null for a block the plan does not list. */
export type SchoolBlock = { key: string; title: string; purpose: string | null; tiles: Tile[] }

const CODE = /^([A-Z]+ \d{3}): /

const liveTile = (course: CourseRow, code: string | null, title: string): Tile => ({ key: code ?? course.slug, code, title, state: 'live', to: course.to, live: course.live, total: course.total }) // rule: plan-live-links-roadmap

export function planView(plan: PlanSchool[], started: string[], cur: Curriculum): SchoolBlock[] {
  // A course with an episode to open is live; a course with none is not, whatever the catalogue lists.
  const live = new Map<string, CourseRow>()
  const extras = new Map<string, { schoolTitle: string; schoolSlug: string; rows: CourseRow[] }>()
  const planned = new Set(plan.flatMap((s) => s.courses.map((c) => c.code)))
  for (const school of cur.schools) {
    for (const course of school.courses) {
      if (course.live === 0) continue // rule: plan-zero-live-not-live
      const code = CODE.exec(course.title)?.[1]
      if (code && planned.has(code)) {
        live.set(code, course)
        continue
      }
      const group = extras.get(school.title) ?? { schoolTitle: school.title, schoolSlug: school.slug, rows: [] }
      group.rows.push(course)
      extras.set(school.title, group)
    }
  }
  const blocks: SchoolBlock[] = plan.map((school) => {
    const tiles: Tile[] = school.courses.map((c) => {
      const row = live.get(c.code)
      if (row) return liveTile(row, c.code, c.title) // rule: plan-live-beats-started
      const state: TileState = started.includes(c.code) ? 'started' : 'planned' // rule: plan-started-from-list
      return { key: c.code, code: c.code, title: c.title, state, to: null, live: 0, total: 0 }
    })
    const own = extras.get(school.title)
    if (own) {
      tiles.push(...own.rows.map((r) => liveTile(r, null, r.title))) // rule: plan-extra-last-in-school
      extras.delete(school.title)
    }
    return { key: school.code, title: school.title, purpose: school.purpose, tiles }
  })
  for (const group of extras.values()) blocks.push({ key: group.schoolSlug, title: group.schoolTitle, purpose: null, tiles: group.rows.map((r) => liveTile(r, null, r.title)) })
  return blocks
}
