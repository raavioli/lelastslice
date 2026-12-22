import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from '../iso/campusFixture'
import { placeById } from '../iso/placeSpecs'
import { placeNext } from './placeNext'

const next = (id: string, cat: Catalogue | null) => placeNext(placeById(id)!, cat)
const large = campusCatalogue.schools[0]!
const hide = (c: Catalogue, slug: string): Catalogue => ({ schools: c.schools.map((s) => (s.slug === slug ? { ...s, hidden: true } : s)) })

describe('the next step of a closed place', () => {
  it('the Library reads the first lecture course: the Roadmap of the first drawn course with an episode', () => {
    expect(next('library', campusCatalogue)).toEqual({ label: 'Read a lecture now', to: `/course/${large.slug}/${large.courses[0]!.slug}` })
  })

  it('the Stadium takes the test of the first published season of that course', () => {
    expect(next('stadium', campusCatalogue)).toEqual({ label: 'Take a season test', to: `/course/${large.slug}/${large.courses[0]!.slug}/seasons/${large.courses[0]!.seasons[0]!.slug}/test` })
  })

  it('skips a hidden school, and a course with no episode', () => {
    const second = campusCatalogue.schools[1]!
    expect(next('library', hide(campusCatalogue, large.slug))?.to).toBe(`/course/${second.slug}/${second.courses[0]!.slug}`) // rule: closed-place-next-skips-hidden
    const planned: Catalogue = { schools: [{ ...large, courses: [{ ...large.courses[0]!, seasons: [{ slug: 's1', title: 'S1', episodes: [] }] }] }] }
    expect(next('library', planned)).toEqual({ label: 'Back to the campus', to: '/' })
  })

  it('with no catalogue, or none with an episode, the Library and the Stadium go back to the campus', () => {
    for (const id of ['library', 'stadium']) {
      expect(next(id, null)).toEqual({ label: 'Back to the campus', to: '/' })
      expect(next(id, { schools: [] })).toEqual({ label: 'Back to the campus', to: '/' })
    }
  })

  it('the pool, the hang out and the coffee shop each point at a fixed address', () => {
    expect(next('pool', null)).toEqual({ label: 'Take a breath in the Meditation Room', to: '/place/meditation' })
    expect(next('hangout', null)).toEqual({ label: 'Open your notes', to: '/notes' })
    expect(next('coffee', null)).toEqual({ label: 'See what Le Last Slice is', to: '/place/pizza' })
  })
})
