// A planned course: course.json seasons with "episodes": [] and a
// roadmap.json of coming stops. A season with no published episode needs no
// test.json; a course with none needs no final. A published season and a
// course with any published episode still need theirs. A season with no
// published episode must have stops in roadmap.json (rule
// planned-season-no-stops). A season may have published episodes only when
// every earlier season has (rule season-out-of-order).
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { COURSE, FINAL_TEST, SEASON_TEST, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const COURSE_JSON = `${COURSE}/course.json`
const ROADMAP = `${COURSE}/roadmap.json`
const comingStop = (n: number) => ({ title: `Planned episode ${n}`, lesson: `Planned lesson ${n}` })

// The example turned into a fully planned course: two seasons, no episode,
// no test, every stop coming.
function plannedCourse(): string {
  const root = copyExample()
  rmSync(join(root, COURSE, 'episodes'), { recursive: true })
  rmSync(join(root, COURSE, 'seasons'), { recursive: true })
  rmSync(join(root, FINAL_TEST))
  editJson(root, COURSE_JSON, (d) => {
    d.seasons = [
      { slug: 'season-1', title: 'Example season 1', episodes: [] },
      { slug: 'season-2', title: 'Example season 2', episodes: [] },
    ]
  })
  writeFileSync(
    join(root, ROADMAP),
    JSON.stringify({
      formatVersion: 1,
      seasons: [
        { title: 'Example season 1', room: 'the first room', stops: [comingStop(1), comingStop(2)] },
        { title: 'Example season 2', room: 'the second room', stops: [comingStop(3)] },
      ],
    }),
  )
  return root
}

// Season 1 published (episodes, season test, final test); season 2 planned.
function mixedCourse(): string {
  const root = copyExample()
  editJson(root, COURSE_JSON, (d) => d.seasons.push({ slug: 'season-2', title: 'Example season 2', episodes: [] }))
  return root
}

describe('a planned course validates', () => {
  test('every season empty, no test.json, only coming stops', () => {
    expect(validatePackage(plannedCourse())).toEqual([])
  })

  test('a course with no seasons is still refused by the schema', () => {
    const root = plannedCourse()
    editJson(root, COURSE_JSON, (d) => (d.seasons = []))
    const errors = validatePackage(root)
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.some((e) => e.rule === 'schema' && e.file === COURSE_JSON && e.pointer === '/seasons')).toBe(true)
  })

  test('a mixed course validates: a published season and a planned one', () => {
    expect(validatePackage(mixedCourse())).toEqual([])
  })
})

describe('tests are still needed where an episode is published', () => {
  test('a published season without its test is refused in a mixed course', () => {
    const root = mixedCourse()
    rmSync(join(root, SEASON_TEST))
    expect(validatePackage(root)).toEqual([
      { rule: 'missing-test', file: SEASON_TEST, pointer: '', message: expect.stringContaining('season season-1 has no test.json') },
    ])
  })

  test('a course with a published episode but no final test is refused', () => {
    const root = mixedCourse()
    rmSync(join(root, FINAL_TEST))
    expect(validatePackage(root)).toEqual([
      { rule: 'missing-test', file: FINAL_TEST, pointer: '', message: expect.stringContaining('the course has no final test.json') },
    ])
  })
})

describe('a season with no published episode needs stops (planned-season-no-stops)', () => {
  const refused = (pointer: string, file = ROADMAP) => [
    { rule: 'planned-season-no-stops', file, pointer, message: expect.stringContaining('season-') },
  ]

  test('no roadmap.json at all', () => {
    const root = plannedCourse()
    rmSync(join(root, ROADMAP))
    expect(validatePackage(root)).toEqual([
      { rule: 'planned-season-no-stops', file: ROADMAP, pointer: '/seasons/0', message: expect.stringContaining('season-1') },
      { rule: 'planned-season-no-stops', file: ROADMAP, pointer: '/seasons/1', message: expect.stringContaining('season-2') },
    ])
  })

  test('a roadmap.json that stops short of the season', () => {
    const root = mixedCourse()
    editJson(root, ROADMAP, (d) => d.seasons.pop())
    expect(validatePackage(root)).toEqual([
      ...refused('/seasons/1'),
      expect.objectContaining({ rule: 'roadmap-mismatch' }),
    ])
  })
})

describe('a season is planned by its own episode list', () => {
  test('a season whose only episode repeats a slug still needs its test', () => {
    const root = copyExample()
    editJson(root, COURSE_JSON, (d) =>
      d.seasons.push({ slug: 'season-2', title: 'Example season 2', episodes: [structuredClone(d.seasons[0].episodes[0])] }),
    )
    editJson(root, ROADMAP, (d) => d.seasons[1].stops.unshift({ episode: 'episode-1' }))
    const errors = validatePackage(root)
    expect(errors.map((e) => e.rule).sort()).toEqual(['duplicate-slug', 'missing-test'])
    expect(errors).toContainEqual(
      expect.objectContaining({ rule: 'missing-test', file: `${COURSE}/seasons/season-2/test.json` }),
    )
  }) // rule: planned-by-episode-list

  test('a planned season with "stops": [] is refused by the schema, not by planned-season-no-stops', () => {
    const root = plannedCourse()
    editJson(root, ROADMAP, (d) => (d.seasons[1].stops = []))
    const errors = validatePackage(root)
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.every((e) => e.rule === 'schema' && e.file === ROADMAP)).toBe(true)
    expect(errors.some((e) => e.rule === 'planned-season-no-stops')).toBe(false)
  })
})

describe('seasons are published in plan order (season-out-of-order)', () => {
  const orderErrors = (root: string) => validatePackage(root).filter((e) => e.rule === 'season-out-of-order')

  test('two published seasons, then a planned one, validate', () => {
    const ok = mixedCourse()
    editJson(ok, COURSE_JSON, (d) => d.seasons.push({ slug: 'season-3', title: 'Example season 3', episodes: [] }))
    editJson(ok, ROADMAP, (d) => d.seasons.push({ title: 'Example season 3', room: 'the third room', stops: [comingStop(9)] }))
    expect(validatePackage(ok)).toEqual([])
  })

  test('a planned season before a published one is refused', () => {
    const root = mixedCourse()
    editJson(root, COURSE_JSON, (d) => d.seasons.reverse())
    editJson(root, ROADMAP, (d) => d.seasons.reverse())
    expect(orderErrors(root)).toEqual([
      { rule: 'season-out-of-order', file: COURSE_JSON, pointer: '/seasons/1', message: expect.stringContaining('season-1') },
    ])
  }) // rule: seasons-published-in-order

  test('published, planned, published is refused, on the late season only', () => {
    const root = mixedCourse()
    editJson(root, COURSE_JSON, (d) => {
      const ep2 = d.seasons[0].episodes.pop()
      d.seasons.push({ slug: 'season-3', title: 'Example season 3', episodes: [ep2] })
    })
    editJson(root, ROADMAP, (d) => {
      d.seasons.push({ title: 'Example season 3', room: 'the third room', stops: [d.seasons[0].stops.pop()] })
    })
    expect(orderErrors(root)).toEqual([
      { rule: 'season-out-of-order', file: COURSE_JSON, pointer: '/seasons/2', message: expect.stringContaining('season-3') },
    ])
  })
})
