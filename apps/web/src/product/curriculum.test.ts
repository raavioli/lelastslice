import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { curriculum } from './curriculum'

const ep = (slug: string) => ({ slug, title: `Story ${slug}`, lesson: `Lesson ${slug}` })
const catalogue: Catalogue = {
  schools: [
    { slug: 'other', title: 'Other', courses: [{ slug: 'other-course', title: 'Other course', seasons: [{ slug: 's', title: 'S', episodes: [ep('o')] }] }] },
    { slug: 'sample-school', title: 'Sample School', courses: [{ slug: 'sample', title: 'Sample', seasons: [{ slug: 's', title: 'S', episodes: [ep('z')] }] }] },
    {
      slug: 'mathematics',
      title: 'Mathematics',
      courses: [
        { slug: 'essential-maths', title: 'Essential Maths', seasons: [{ slug: 'season-1', title: 'Season 1', episodes: [ep('e1'), ep('e2')] }] },
        {
          slug: 'math-101',
          title: 'MATH 101',
          seasons: [
            { slug: 'season-1', title: 'First', episodes: [ep('a'), ep('b')] },
            { slug: 'season-2', title: 'Second', episodes: [] },
          ],
        },
      ],
    },
  ],
}

describe('curriculum', () => {
  it('drops the sample course and the school it leaves empty', () => {
    const c = curriculum(catalogue, {})
    expect(c.schools.map((s) => s.slug)).toEqual(['mathematics', 'other'])
    expect(c.schools.flatMap((s) => s.courses.map((x) => x.slug))).not.toContain('sample')
  })

  it('puts the school holding the featured course first, though it is listed second', () => {
    expect(curriculum(catalogue, {}).schools.map((s) => s.slug)).toEqual(['mathematics', 'other'])
  })

  it('puts the featured course first in its school', () => {
    expect(curriculum(catalogue, {}).schools[0]!.courses.map((c) => c.slug)).toEqual(['math-101', 'essential-maths'])
  })

  it('without a roadmap the published episodes are the stops, all live', () => {
    const m = curriculum(catalogue, {}).schools[0]!.courses[0]!
    expect(m.live).toBe(2)
    expect(m.total).toBe(2)
    expect(m.featured).toBe(true)
    expect(m.to).toBe('/course/mathematics/math-101')
    expect(m.seasons).toHaveLength(1)
    expect(m.seasons[0]!.stops[0]!.to).toBe('/course/mathematics/math-101/a/lecture')
  })

  it('with a roadmap a stop to come has no address', () => {
    const live = (n: number, e: string) => ({ number: n, title: `Story ${e}`, lesson: `Lesson ${e}`, episode: e })
    const c = curriculum(catalogue, {
      'mathematics/essential-maths': { seasons: [{ number: 1, title: 'S', room: null, stops: [live(1, 'e1'), live(2, 'e2'), { number: 3, title: 'T', lesson: 'L', episode: null }] }] },
    })
    const e = c.schools[0]!.courses.find((x) => x.slug === 'essential-maths')!
    expect(e.live).toBe(2)
    expect(e.total).toBe(3)
    expect(c.episodes).toBe(5)
    expect(e.seasons[0]!.stops[2]!.to).toBeNull()
  })

  it('the totals add up', () => {
    const c = curriculum(catalogue, {})
    expect(c.courses).toBe(3)
    expect(c.episodes).toBe(5)
  })

  it('a course with no stops is dropped, and so is the school it leaves empty', () => {
    const empty: Catalogue = { schools: [{ slug: 'void', title: 'Void', courses: [{ slug: 'nothing', title: 'Nothing', seasons: [{ slug: 's', title: 'S', episodes: [] }] }] }] }
    expect(curriculum(empty, {})).toEqual({ schools: [], courses: 0, episodes: 0 })
    const mixed = curriculum({ schools: [...empty.schools, ...catalogue.schools.slice(0, 1)] }, {})
    expect(mixed.schools.map((s) => s.slug)).toEqual(['other'])
    expect(mixed.courses).toBe(1)
  })

  it('an empty catalogue gives no school and zero counts', () => {
    expect(curriculum({ schools: [] }, {})).toEqual({ schools: [], courses: 0, episodes: 0 })
  })
})
