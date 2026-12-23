import { describe, expect, it } from 'vitest'
import { hasEpisodes, type Catalogue } from '../catalogue'
import { campusCatalogue } from '../iso/campusFixture'
import { realCatalogue } from '../episode/realEpisodes'
import { placeById } from '../iso/placeSpecs'
import { FEATURED_COURSE } from '../product/live'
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

  it('prefers the featured course when it is drawn and has an episode, in the real campus order, where essential-maths is listed first', () => {
    const real = realCatalogue()
    const school = real.schools.find((q) => q.courses.some((c) => c.slug === FEATURED_COURSE))!
    const featured = school.courses.find((c) => c.slug === FEATURED_COURSE)!
    expect(school.courses[0]!.slug, 'the first course of that school is not the featured one').not.toBe(FEATURED_COURSE)
    expect(next('library', real)).toEqual({ label: 'Read a lecture now', to: `/course/${school.slug}/${FEATURED_COURSE}` }) // rule: closed-place-next-prefers-the-featured-course
    expect(next('stadium', real)).toEqual({ label: 'Take a season test', to: `/course/${school.slug}/${FEATURED_COURSE}/seasons/${featured.seasons.find((q) => q.episodes.length > 0)!.slug}/test` })
    // Hidden, or with no episode, it is passed over for the first drawn course.
    const rest = hide(real, school.slug)
    const firstRest = rest.schools.filter((q) => !q.hidden).flatMap((q) => q.courses.filter(hasEpisodes).map((c) => `/course/${q.slug}/${c.slug}`))[0] ?? '/'
    expect(next('library', rest)?.to, 'a hidden featured course falls to the first remaining drawn course, or the campus when none is left').toBe(firstRest)
    // With a second drawn school, the fall is to that school's course and not to the campus.
    const [a, b] = campusCatalogue.schools
    const two: Catalogue = { schools: [{ ...a!, hidden: true, courses: a!.courses.map((c, k) => (k === 0 ? { ...c, slug: FEATURED_COURSE } : c)) }, b!] }
    expect(next('library', two)?.to).toBe(`/course/${b!.slug}/${b!.courses[0]!.slug}`)
    const planned: Catalogue = { ...real, schools: real.schools.map((q) => ({ ...q, courses: q.courses.map((c) => (c.slug === FEATURED_COURSE ? { ...c, seasons: c.seasons.map((x) => ({ ...x, episodes: [] })) } : c)) })) }
    const first = planned.schools.filter((q) => !q.hidden).flatMap((q) => q.courses.filter(hasEpisodes).map((c) => `/course/${q.slug}/${c.slug}`))[0]!
    expect(next('library', planned)?.to, 'the featured course with no episode is passed over').toBe(first)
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
