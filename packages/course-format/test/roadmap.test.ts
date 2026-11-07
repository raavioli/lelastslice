// roadmap.json: every season of the course plan and its stops in order. A
// published stop names a course.json episode; a coming stop carries its own
// title and lesson. The published stops must be course.json's episodes, in
// its order and its seasons (rule roadmap-mismatch).
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { COURSE, EXAMPLE, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const ROADMAP = `${COURSE}/roadmap.json`

describe('roadmap.json', () => {
  test('the example carries one and passes', () => {
    expect(validatePackage(EXAMPLE)).toEqual([])
  })

  test('is optional: a course without one passes', () => {
    const root = copyExample()
    rmSync(join(root, ROADMAP))
    expect(validatePackage(root)).toEqual([])
  })

  test('an unsupported formatVersion is refused', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => (d.formatVersion = 2))
    expect(validatePackage(root)).toEqual([
      { rule: 'format-version', file: ROADMAP, pointer: '/formatVersion', message: expect.stringContaining('unsupported formatVersion 2') },
    ])
  })

  test.each([
    { name: 'a stop with an episode and a title', edit: (d: any) => (d.seasons[0].stops[0].title = 'Both'), pointer: '/seasons/0/stops/0' },
    { name: 'a coming stop with no lesson', edit: (d: any) => delete d.seasons[1].stops[0].lesson, pointer: '/seasons/1/stops/0' },
    { name: 'a season with no stops', edit: (d: any) => (d.seasons[1].stops = []), pointer: '/seasons/1/stops' },
    { name: 'a season with no room', edit: (d: any) => delete d.seasons[0].room, pointer: '/seasons/0' },
  ])('the schema refuses $name', (c) => {
    const root = copyExample()
    editJson(root, ROADMAP, c.edit)
    const errors = validatePackage(root)
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.every((e) => e.rule === 'schema' && e.file === ROADMAP && e.pointer.startsWith(c.pointer))).toBe(true)
  })

  test('a coming stop lesson follows the prose rule', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => (d.seasons[1].stops[0].lesson = 'Floating-point numbers'))
    expect(validatePackage(root)).toEqual([
      { rule: 'lesson-prose', file: ROADMAP, pointer: '/seasons/1/stops/0/lesson', message: expect.stringContaining('Floating-point') },
    ])
  })
})

describe('published stops match course.json (roadmap-mismatch)', () => {
  const mismatch = (pointer: string, message: string) => [
    { rule: 'roadmap-mismatch', file: ROADMAP, pointer, message: expect.stringContaining(message) },
  ]

  test('a published episode left off the map', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => d.seasons[0].stops.splice(1, 1))
    expect(validatePackage(root)).toEqual(mismatch('/seasons/0/stops', 'episode-1, episode-2'))
  })

  test('an episode course.json does not have', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => (d.seasons[0].stops[1].episode = 'episode-9'))
    expect(validatePackage(root)).toEqual(mismatch('/seasons/0/stops', 'episode-9'))
  })

  test('two episodes out of order', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => d.seasons[0].stops.reverse())
    expect(validatePackage(root)).toEqual(mismatch('/seasons/0/stops', 'episode-2, episode-1'))
  })

  test('an episode in the wrong season', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => d.seasons[1].stops.unshift(d.seasons[0].stops.pop()))
    expect(validatePackage(root)).toEqual([
      ...mismatch('/seasons/0/stops', 'episode-1'),
      ...mismatch('/seasons/1/stops', 'episode-2'),
    ])
  })

  test('a published season under another title', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => (d.seasons[0].title = 'Another title'))
    expect(validatePackage(root)).toEqual(mismatch('/seasons/0/title', 'Example season 1'))
  })

  test('a published stop after a stop still to come, so its number would differ from course.json', () => {
    const root = copyExample()
    editJson(root, ROADMAP, (d) => d.seasons[0].stops.splice(1, 0, { title: 'Later', lesson: 'Later lesson' }))
    expect(validatePackage(root)).toEqual(mismatch('/seasons/0/stops/2', 'episode-2 comes after a stop still to come'))
  })

  test('fewer seasons than course.json', () => {
    const root = copyExample()
    // Episode 2 moves to a second season of its own; the map keeps one season.
    editJson(root, `${COURSE}/course.json`, (d) => d.seasons.push({ slug: 'season-2', title: 'Example season 2', episodes: [d.seasons[0].episodes.pop()] }))
    editJson(root, ROADMAP, (d) => {
      d.seasons.splice(1, 1)
      d.seasons[0].stops.pop()
    })
    const errors = validatePackage(root).filter((e) => e.file === ROADMAP)
    expect(errors).toEqual(mismatch('/seasons', 'has 1 season but course.json has 2'))
  })
})
