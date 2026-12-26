import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { PLAN, STARTED } from '../product/plan'
import { curriculum } from '../product/curriculum'
import { planView } from '../product/planView'
import { campusCatalogue } from './campusFixture'
import { MAX_SLABS, YARD_STRIP } from './pieces/ground/slabs'
import { planOnMap } from './planSites'

const ep = (slug: string) => ({ slug, title: `Story ${slug}`, lesson: `Lesson ${slug}` })
// The live shape: Mathematics is drawn, with one planned course (MATH 101) open.
const live: Catalogue = {
  schools: [
    {
      slug: 'maths',
      title: 'Mathematics',
      slot: { i: 0, j: 1 },
      courses: [{ slug: 'math-101', title: 'MATH 101: Maths for AI, the essentials', seasons: [{ slug: 's1', title: 'S1', episodes: [ep('a')] }] }],
    },
  ],
}
const on = (cat: Catalogue) => planOnMap(planView(PLAN, STARTED, curriculum(cat, {})), cat)

describe('planOnMap', () => {
  it('gives each school with no drawn school a site, in plan order, with its course count', () => {
    const { sites } = on(live)
    expect(sites.map((s) => s.code)).toEqual(['ML', 'LANG', 'MEDIA', 'APP', 'PROD', 'SAFE', 'CAP'])
    expect(sites.map((s) => s.n)).toEqual([5, 8, 8, 15, 7, 5, 10])
    expect(sites[3]).toMatchObject({ code: 'APP', title: 'AI Applications', n: 15 })
    // The school's block as the Pizza Center draws it, for the school card: each course with its code, title and state.
    expect(sites[3]!.tiles.map((t) => t.code)).toEqual(PLAN.find((s) => s.code === 'APP')!.courses.map((c) => c.code))
    expect(sites[3]!.tiles.every((t) => t.state === 'planned')).toBe(true)
  })

  it('gives a drawn school with the plan title its courses not live, by its slug', () => {
    expect(on(live).more).toMatchObject([{ school: 'maths', code: 'MATH', title: 'Mathematics', n: 8 }])
    // The block lists all 9 courses, the live one with its word: the card shows the school as it stands.
    expect(on(live).more[0]!.tiles.map((t) => t.state)).toEqual(['live', ...Array(8).fill('planned')])
  })

  it('counts every course of a drawn school whose courses carry no plan code as still to come', () => {
    const none: Catalogue = { schools: [{ ...live.schools[0]!, courses: [{ slug: 'x', title: 'Algebra', seasons: [{ slug: 's', title: 'S', episodes: [ep('a')] }] }] }] }
    expect(on(none).more[0]).toMatchObject({ school: 'maths', n: 9 })
    // The card still lists that live course: it is on the Pizza Center's block, after the plan's nine, with no code.
    const tiles = on(none).more[0]!.tiles
    expect(tiles).toHaveLength(10)
    expect(tiles.at(-1)).toMatchObject({ code: null, title: 'Algebra', state: 'live' })
  })

  it('leaves a drawn school with no course to come out of more', () => {
    const all: Catalogue = {
      schools: [
        {
          slug: 'maths',
          title: 'Mathematics',
          courses: PLAN[0]!.courses.map((c) => ({ slug: c.code.toLowerCase().replace(' ', '-'), title: `${c.code}: ${c.title}`, seasons: [{ slug: 's', title: 'S', episodes: [ep('a')] }] })),
        },
      ],
    }
    expect(on(all).more).toEqual([])
  })

  it('gives every school a site when none is drawn', () => {
    expect(on({ schools: [] }).sites).toHaveLength(8)
  })

  it('keeps inside what the ground draws: no school past 15 courses, no open school with more than a row of the yard strip still to come', () => {
    for (const school of PLAN) expect(school.courses.length, school.code).toBeLessThanOrEqual(MAX_SLABS)
    for (const cat of [live, campusCatalogue, { schools: [] }]) for (const m of on(cat).more) expect(m.n, m.code).toBeLessThanOrEqual(YARD_STRIP.perRow)
  })
})
