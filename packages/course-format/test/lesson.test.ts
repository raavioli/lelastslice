// An episode's lesson name is plain prose (README rule lesson-prose): printable
// ASCII, no dash glyph, no double hyphen, no hyphen joining two words.
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { COURSE, EP1, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const COURSE_FILE = `${COURSE}/course.json`
const POINTER = '/seasons/0/episodes/0/lesson'

describe('lesson names follow the prose rule (lesson-prose)', () => {
  test.each([
    { name: 'an em dash', lesson: 'Vectors — and cosine', message: 'has a dash glyph U+2014' },
    { name: 'an en dash', lesson: 'Pages 1–5', message: 'has a dash glyph U+2013' },
    { name: 'a hyphen joining two words', lesson: 'Floating-point numbers', message: 'has a hyphen joining two words: Floating-point' },
    { name: 'a double hyphen', lesson: 'Vectors -- and cosine', message: 'has a double hyphen' },
    { name: 'a non ASCII letter', lesson: 'Sauté maths', message: 'is not printable ASCII: U+00E9' },
  ])('$name', (c) => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => (d.seasons[0].episodes[0].lesson = c.lesson))
    expect(validatePackage(root)).toEqual([
      { rule: 'lesson-prose', file: COURSE_FILE, pointer: POINTER, message: expect.stringContaining(c.message) },
    ])
  })

  test('plain words, sentence case, are fine', () => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => (d.seasons[0].episodes[0].lesson = 'Vectors and cosine similarity'))
    expect(validatePackage(root)).toEqual([])
  })
})

describe('text with stray whitespace is refused (schema pattern)', () => {
  test.each([
    { name: 'only spaces', value: '   ' },
    { name: 'a leading space', value: ' Leading space' },
    { name: 'a trailing space', value: 'Trailing ' },
    { name: 'a trailing newline', value: 'Trailing\n' },
  ])('lesson with $name', (c) => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => (d.seasons[0].episodes[0].lesson = c.value))
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: POINTER, message: expect.stringContaining('must match pattern') },
    ])
  })

  test.each([
    { name: 'only spaces', value: '   ' },
    { name: 'a leading space', value: ' Leading space' },
    { name: 'a trailing space', value: 'Trailing ' },
  ])('story title with $name', (c) => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => (d.seasons[0].episodes[0].title = c.value))
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: '/seasons/0/episodes/0/title', message: expect.stringContaining('must match pattern') },
    ])
  })

  test('multi line text with inner whitespace is fine', () => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => (d.seasons[0].episodes[0].title = 'Line one\n  line two'))
    expect(validatePackage(root)).toEqual([])
  })
})

describe('the lesson prose check runs for a duplicate episode slug', () => {
  test('a bad lesson on the second use of a slug is still reported', () => {
    const root = copyExample()
    editJson(root, COURSE_FILE, (d) => {
      d.seasons[0].episodes[1].slug = 'episode-1'
      d.seasons[0].episodes[1].lesson = 'Floating-point numbers'
    })
    const rules = validatePackage(root).filter((p) => p.pointer.endsWith('/lesson'))
    expect(rules).toEqual([
      { rule: 'lesson-prose', file: COURSE_FILE, pointer: '/seasons/0/episodes/1/lesson', message: expect.stringContaining('Floating-point') },
    ])
  })
})

describe('code listings keep their own whitespace but cannot be blank', () => {
  const HANDOUT = `${EP1}/handout.json`
  test('a listing ending in a newline and indented is fine', () => {
    const root = copyExample()
    editJson(root, HANDOUT, (d) => (d.formulaAndCode.code.source = '  x = 1\n  y = 2\n'))
    expect(validatePackage(root)).toEqual([])
  })

  test('a listing of only whitespace is refused', () => {
    const root = copyExample()
    editJson(root, HANDOUT, (d) => (d.formulaAndCode.code.source = ' \n  '))
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: HANDOUT, pointer: '/formulaAndCode/code/source', message: expect.stringContaining('must match pattern') },
    ])
  })
})
