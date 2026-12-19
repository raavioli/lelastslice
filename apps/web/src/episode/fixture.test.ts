// The web tests serve episodes they build themselves (fixture.ts). This pins
// that builder to the server: server/tests/content.rs checks the server's
// answer for the sample course's episode 2 against the same golden file.
import { describe, expect, it } from 'vitest'
import golden from '../../../../server/tests/fixtures/episode-sample-2.golden.json?raw'
import roadmapGolden from '../../../../server/tests/fixtures/roadmap-essential-maths.golden.json?raw'
import catalogueGolden from '../../../../server/tests/fixtures/catalogue.golden.json?raw'
import testSeason1Golden from '../../../../server/tests/fixtures/test-sample-season-1.golden.json?raw'
import testSeason2Golden from '../../../../server/tests/fixtures/test-sample-season-2.golden.json?raw'
import testFinalGolden from '../../../../server/tests/fixtures/test-sample-final.golden.json?raw'
import testRealFinalGolden from '../../../../server/tests/fixtures/test-essential-maths-final.golden.json?raw'
import type { Campus, Course } from '@lelastslice/course-format/types'
import { composeCatalogue, composeRoadmap, composeTest, type CourseFiles } from './fixture'
import { realEpisode, realRoadmap, realTest } from './realEpisodes'

describe('the test fixture', () => {
  it('builds exactly what the server answers for an episode', () => {
    expect(realEpisode('sample', 'episode-2')).toEqual(JSON.parse(golden))
  })

  it('builds exactly what the server answers for a roadmap (server/tests/roadmap.rs pins the same file)', () => {
    expect(realRoadmap('essential-maths')).toEqual(JSON.parse(roadmapGolden))
  })

  it('builds a course with no roadmap.json from its published seasons, as the server does', () => {
    const map = realRoadmap('sample')!
    expect(map.seasons.every((s) => s.room === null && s.stops.every((x) => x.episode !== null))).toBe(true)
  })

  it('refuses a roadmap that leaves out, moves or reorders a published episode, as the server refuses the load', () => {
    const course = { formatVersion: 1, slug: 'c', title: 'C', school: 's', prerequisites: [], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1', sources: [] }] }] }
    const files = (stops: unknown[]): CourseFiles => ({ campus: { formatVersion: 1, schools: [] }, courses: [course], episode: () => { throw new Error('unused') }, roadmap: () => ({ formatVersion: 1, seasons: [{ title: 'S1', room: 'r', stops }] }) as never })
    expect(composeRoadmap(files([{ episode: 'e1' }]), 'c')!.seasons[0]!.stops[0]!.episode).toBe('e1')
    for (const stops of [[{ title: 'T', lesson: 'L' }], [{ title: 'T', lesson: 'L' }, { episode: 'e1' }], [{ episode: 'e9' }]]) {
      expect(() => composeRoadmap(files(stops), 'c'), JSON.stringify(stops)).toThrow()
    }
  })

  // The server's own catalogue fixture (server/tests/fixtures/courses), read through Vite; server/tests/catalogue_fixture.rs
  // pins the server's answer for it to the same golden file.
  const serverFiles = import.meta.glob<string>(['../../../../server/tests/fixtures/courses/campus.json', '../../../../server/tests/fixtures/courses/*/course.json'], { query: '?raw', import: 'default', eager: true })
  const unused = () => {
    throw new Error('unused')
  }
  const filesOf = (campus: Campus, courses: Course[]): CourseFiles => ({ campus, courses, episode: unused, roadmap: () => undefined })

  it('builds exactly what the server answers for a catalogue, each course with its prerequisites in the order the server sends them (server/tests/catalogue_fixture.rs pins the same file)', () => {
    const paths = Object.keys(serverFiles).sort()
    const campus = JSON.parse(serverFiles[paths.find((p) => p.endsWith('/campus.json'))!]!) as Campus
    const courses = paths.filter((p) => p.endsWith('/course.json')).map((p) => JSON.parse(serverFiles[p]!) as Course)
    // The control of this test: the fixture's files do name a course's prerequisites in another order than the server sends.
    expect(courses.find((c) => c.slug === 'zebra-course')!.prerequisites).toEqual(['middle-course', 'apple-course'])
    expect(composeCatalogue(filesOf(campus, courses))).toEqual(JSON.parse(catalogueGolden))
  })

  it('gives a course the card fields its course.json has, the picture as its address and alt, and leaves out each one it lacks (server/tests/catalogue_card.rs)', () => {
    const course = (slug: string): Course => ({ formatVersion: 1, slug, title: slug, school: 'sch', prerequisites: [], seasons: [{ slug: 's1', title: 'S1', episodes: [] }] })
    const full: Course = { ...course('full'), code: 'MATH 101', summary: 'Maths for people who cook.', kitchenPicture: { file: 'kitchen.svg', alt: 'A pizza cut into slices.' } }
    const campus: Campus = { formatVersion: 1, schools: [{ slug: 'sch', title: 'School', slot: { i: -1, j: 0 }, courses: ['full', 'bare', 'code-only'] }] }
    const [gotFull, gotBare, gotCode] = composeCatalogue(filesOf(campus, [full, course('bare'), { ...course('code-only'), code: 'MATH 102' }])).schools[0]!.courses
    expect(gotFull).toEqual({
      slug: 'full',
      title: 'full',
      code: 'MATH 101',
      summary: 'Maths for people who cook.',
      kitchenPicture: { src: '/api/courses/full/kitchen-picture', alt: 'A pizza cut into slices.' },
      prerequisites: [],
      seasons: [{ slug: 's1', title: 'S1', episodes: [] }],
    })
    // Absent, never null or undefined: the server leaves the key out.
    expect(Object.keys(gotBare!).sort()).toEqual(['prerequisites', 'seasons', 'slug', 'title'])
    expect(Object.keys(gotCode!).sort()).toEqual(['code', 'prerequisites', 'seasons', 'slug', 'title'])
  })
})

// The practice tests (docs/specs/practice-tests.md): server/tests/practice_tests.rs pins the server's answers to the same golden files.
describe('the test fixture, for practice tests', () => {
  it('builds exactly what the server answers for a season test and for a final, with no field added or removed', () => {
    expect(realTest('sample', 'season-1')).toEqual(JSON.parse(testSeason1Golden))
    expect(realTest('sample', 'season-2')).toEqual(JSON.parse(testSeason2Golden))
    expect(realTest('sample', null)).toEqual(JSON.parse(testFinalGolden))
    expect(realTest('essential-maths', null)).toEqual(JSON.parse(testRealFinalGolden))
  })

  const season = (slug: string, episodes: string[]) => ({ slug, episodes: episodes.map((e) => ({ slug: e })) })
  const courses = [
    { slug: 'c1', seasons: [season('s1', ['e1']), season('s2', ['e2']), season('s3', [])] },
    { slug: 'planned', seasons: [season('s1', [])] },
    { slug: 'bare', seasons: [season('s1', ['e1'])] },
  ]
  const a = (who: string) => ({ questions: [{ id: who, kind: 'number' as const, prompt: who, answer: 1, tolerance: 0, episode: 'e1', fact: 'f' }] })
  // Every folder holds a file, the planned ones a stray one; the bare course holds none.
  const read = (course: string, s: string | null) => (course === 'bare' ? undefined : a(`${course}/${s ?? 'final'}`))

  it('serves a published season and its course their tests (the 200 cases of the server)', () => {
    expect(composeTest(courses, read, 'c1', 's1')).toEqual(a('c1/s1'))
    expect(composeTest(courses, read, 'c1', 's2')).toEqual(a('c1/s2'))
    expect(composeTest(courses, read, 'c1', null)).toEqual(a('c1/final'))
  })

  it('has no test where the server answers 404: an unknown course or season, a planned season, a course with no episode, an absent file', () => {
    expect(composeTest(courses, read, 'nope', null)).toBeNull()
    expect(composeTest(courses, read, 'nope', 's1')).toBeNull()
    expect(composeTest(courses, read, 'c1', 'nope')).toBeNull()
    expect(composeTest(courses, read, 'c1', 's3')).toBeNull()
    expect(composeTest(courses, read, 'planned', 's1')).toBeNull()
    expect(composeTest(courses, read, 'planned', null)).toBeNull()
    expect(composeTest(courses, read, 'bare', 's1')).toBeNull()
    expect(composeTest(courses, read, 'bare', null)).toBeNull()
  })

  it('never reads a stray file in a planned season or a planned course', () => {
    const asked: string[] = []
    const spy = (course: string, s: string | null) => {
      asked.push(`${course}/${s ?? 'final'}`)
      return read(course, s)
    }
    composeTest(courses, spy, 'c1', 's3')
    composeTest(courses, spy, 'planned', 's1')
    composeTest(courses, spy, 'planned', null)
    expect(asked).toEqual([])
  })
})
