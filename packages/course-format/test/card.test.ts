// The course card fields in course.json (docs/specs/course-card.md): an
// optional code, summary and kitchenPicture ({ file, alt }), each tested
// accepted and refused, and the picture checked like any other course SVG
// figure.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { checkSchema } from '../src/schemas.ts'
import { COURSE, EP1, EXAMPLE, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const COURSE_FILE = `${COURSE}/course.json`
const SVG = readFileSync(join(EXAMPLE, EP1, 'figures/example-figure.svg'), 'utf8')
const PIC = { file: 'kitchen.svg', alt: 'A pizza cut into slices.' }

const card = (root: string, fields: Record<string, unknown>) => editJson(root, COURSE_FILE, (d) => Object.assign(d, fields))

// A course folder with its figures folder and a clean kitchen picture in it.
function withPicture(root: string, name = 'kitchen.svg', text = SVG): void {
  mkdirSync(join(root, COURSE, 'figures'), { recursive: true })
  writeFileSync(join(root, COURSE, 'figures', name), text)
}

// The example's course.json with `fields` added, against the schema alone.
const schemaOf = (fields: Record<string, unknown>) =>
  checkSchema('course', { ...JSON.parse(readFileSync(join(EXAMPLE, COURSE_FILE), 'utf8')), ...fields })

describe('each card field is accepted on its own', () => {
  test('the example holds none and validates', () => {
    expect(JSON.parse(readFileSync(join(EXAMPLE, COURSE_FILE), 'utf8'))).not.toHaveProperty('code')
    expect(validatePackage(EXAMPLE)).toEqual([])
  })

  test('code', () => {
    const root = copyExample()
    card(root, { code: 'MATH 101' })
    expect(validatePackage(root)).toEqual([])
  })

  test('summary', () => {
    const root = copyExample()
    card(root, { summary: 'Maths for people who cook.' })
    expect(validatePackage(root)).toEqual([])
  })

  test('kitchenPicture', () => {
    const root = copyExample()
    withPicture(root)
    card(root, { kitchenPicture: PIC })
    expect(validatePackage(root)).toEqual([])
  })

  test('all three together', () => {
    const root = copyExample()
    withPicture(root)
    card(root, { code: 'AI 200', summary: 'Short.', kitchenPicture: PIC })
    expect(validatePackage(root)).toEqual([])
  })
})

describe('the summary', () => {
  test('exactly 280 characters is accepted', () => {
    const root = copyExample()
    card(root, { summary: 'a'.repeat(280) })
    expect(validatePackage(root)).toEqual([])
  })

  test('281 characters is refused', () => {
    const root = copyExample()
    card(root, { summary: 'a'.repeat(281) })
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: '/summary', message: 'must NOT have more than 280 characters' },
    ])
  })

  test.each([
    { name: 'a leading space', summary: ' Padded.' },
    { name: 'a trailing space', summary: 'Padded. ' },
    { name: 'an empty summary', summary: '' },
  ])('$name is refused', ({ summary }) => {
    const got = schemaOf({ summary })
    expect(got.length).toBeGreaterThan(0)
    expect(got.every((p) => p.pointer === '/summary')).toBe(true)
  })

  // Control and other invisible characters the schema alone must refuse
  // (a NUL would reach Postgres, which refuses it, and stop the server).
  test.each([
    ['a BEL alone', '\u0007'],
    ['\\u0001 at the start', '\u0001Pizza.'],
    ['a BEL at the end', 'Pizza.\u0007'],
    ['a NUL at the start', '\u0000Pizza.'],
    ['a NUL in the middle', 'Piz\u0000za.'],
    ['U+2028 in the middle', 'Pizza.\u2028 More.'],
    ['U+2029 in the middle', 'Pizza.\u2029 More.'],
    ['a tab in the middle', 'Pizza.\tMore.'],
    ['a line break in the middle', 'Pizza.\nMore.'],
    ['a zero width space at the end', 'Pizza.\u200b'],
    ['a lone surrogate in the middle', 'Piz\ud800za.'],
    ['a lone surrogate at the end', 'Pizza.\udc00'],
  ])('the schema refuses %s', (_name, summary) => {
    const got = schemaOf({ summary })
    expect(got.length).toBeGreaterThan(0)
    expect(got.every((p) => p.pointer === '/summary')).toBe(true)
  })

  test.each([
    ['plain text', 'Maths for people who cook.'],
    ['one character', 'M'],
    ['an emoji', 'Pizza \u{1f355}'],
    ['a zero width joiner sequence', 'Cooks \u{1f469}\u200d\u{1f373}'],
    ['accents', 'Café maths'],
  ])('the schema accepts %s', (_name, summary) => {
    expect(schemaOf({ summary })).toEqual([])
  })

  test('learner facing prose: a dash glyph is refused', () => {
    const root = copyExample()
    card(root, { summary: 'Pizza — maths' })
    expect(validatePackage(root)).toEqual([
      { rule: 'card-prose', file: COURSE_FILE, pointer: '/summary', message: expect.stringContaining('dash glyph U+2014') },
    ])
  })

  test.each([
    ['a hyphen joining two words', 'A well-made pizza.', 'hyphen joining two words'],
    ['a double hyphen', 'Pizza -- maths', 'double hyphen'],
    ['a non ASCII letter', 'Café maths', 'not printable ASCII'],
  ])('learner facing prose: %s is refused', (_name, summary, message) => {
    const root = copyExample()
    card(root, { summary })
    expect(validatePackage(root)).toEqual([
      { rule: 'card-prose', file: COURSE_FILE, pointer: '/summary', message: expect.stringContaining(message) },
    ])
  })
})

describe('the code', () => {
  test.each(['math 101', 'MATH101', 'MATH 1010', 'MATH 10', 'M 101', 'MATHEMATICS 101', ' MATH 101', 'MATH 101 ', 'MATH-101', 'MATH 101\n', ''])(
    'is refused: %j',
    (code) => {
      const root = copyExample()
      card(root, { code })
      const got = validatePackage(root)
      expect(got).toEqual([expect.objectContaining({ rule: 'schema', file: COURSE_FILE, pointer: '/code' })])
    },
  )

  test.each(['MATH 101', 'AI 200', 'CS 100', 'PHYSIC 999'])('is accepted: %j', (code) => {
    const root = copyExample()
    card(root, { code })
    expect(validatePackage(root)).toEqual([])
  })
})

describe('the course stays closed', () => {
  test('an unknown key is refused', () => {
    const root = copyExample()
    card(root, { subtitle: 'Not a field.' })
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: '', message: 'must NOT have additional properties: subtitle' },
    ])
  })

  test('an unknown key in the picture is refused', () => {
    const root = copyExample()
    withPicture(root)
    card(root, { kitchenPicture: { ...PIC, caption: 'No.' } })
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: '/kitchenPicture', message: 'must NOT have additional properties: caption' },
    ])
  })
})

describe('the kitchen picture is checked like a figure', () => {
  const at = (name: string) => `${COURSE}/figures/${name}`

  test('a missing file is refused under figure-file', () => {
    const root = copyExample()
    card(root, { kitchenPicture: { ...PIC, file: 'missing.svg' } })
    expect(validatePackage(root)).toEqual([
      { rule: 'figure-file', file: COURSE_FILE, pointer: '/kitchenPicture/file', message: 'the course has no figures/missing.svg' },
    ])
  })

  test('an SVG that can run is refused under figure-safety', () => {
    const root = copyExample()
    withPicture(root, 'kitchen.svg', SVG.replace('</svg>', '<script>alert(1)</script></svg>'))
    card(root, { kitchenPicture: PIC })
    expect(validatePackage(root)).toEqual([expect.objectContaining({ rule: 'figure-safety', file: at('kitchen.svg') })])
  })

  test('a file that is not an SVG is refused under figure-file', () => {
    const root = copyExample()
    withPicture(root, 'kitchen.svg', 'not an svg')
    card(root, { kitchenPicture: PIC })
    expect(validatePackage(root)).toEqual([expect.objectContaining({ rule: 'figure-file', file: at('kitchen.svg') })])
  })

  test.each(['Kitchen.svg', '../example-figure.svg', 'kitchen.png', 'figures/kitchen.svg', ''])('the name %j is refused by the schema', (file) => {
    const root = copyExample()
    card(root, { kitchenPicture: { ...PIC, file } })
    const got = validatePackage(root)
    expect(got.length).toBeGreaterThan(0)
    expect(got.every((p) => p.rule === 'schema' && p.pointer === '/kitchenPicture/file')).toBe(true)
  })

  test('one picture may serve a course whose figures folder also holds unnamed files', () => {
    const root = copyExample()
    withPicture(root)
    withPicture(root, 'spare.svg')
    card(root, { kitchenPicture: PIC })
    expect(validatePackage(root)).toEqual([])
  })

  test('a picture that is a link out of the course is refused', () => {
    const root = copyExample()
    const outside = mkdtempSync(join(tmpdir(), 'card-outside-'))
    try {
      writeFileSync(join(outside, 'kitchen.svg'), SVG)
      mkdirSync(join(root, COURSE, 'figures'), { recursive: true })
      symlinkSync(join(outside, 'kitchen.svg'), join(root, COURSE, 'figures', 'kitchen.svg'))
      card(root, { kitchenPicture: PIC })
      expect(validatePackage(root)).toEqual([
        { rule: 'figure-file', file: COURSE_FILE, pointer: '/kitchenPicture/file', message: 'figures/kitchen.svg is a link or a folder, not a file' },
      ])
    } finally {
      rmSync(outside, { recursive: true, force: true })
    }
  })

  test('a figures folder that is a link out of the course is refused', () => {
    const root = copyExample()
    const outside = mkdtempSync(join(tmpdir(), 'card-outside-'))
    try {
      writeFileSync(join(outside, 'kitchen.svg'), SVG)
      symlinkSync(outside, join(root, COURSE, 'figures'))
      card(root, { kitchenPicture: PIC })
      expect(validatePackage(root)).toEqual([
        { rule: 'figure-file', file: COURSE_FILE, pointer: '/kitchenPicture/file', message: 'figures/kitchen.svg lies outside the course folder, through a link' },
      ])
    } finally {
      rmSync(outside, { recursive: true, force: true })
    }
  })
})

describe('the picture needs alt text', () => {
  test.each([
    ['missing', undefined],
    ['empty', ''],
    ['padded', ' A pizza.'],
  ])('alt %s is refused by the schema', (_name, alt) => {
    const root = copyExample()
    withPicture(root)
    card(root, { kitchenPicture: { file: 'kitchen.svg', ...(alt === undefined ? {} : { alt }) } })
    const got = validatePackage(root)
    expect(got.length).toBeGreaterThan(0)
    expect(got.every((p) => p.rule === 'schema' && p.pointer.startsWith('/kitchenPicture'))).toBe(true)
  })

  test('a file alone, as the old string form, is refused', () => {
    const root = copyExample()
    card(root, { kitchenPicture: 'kitchen.svg' })
    expect(validatePackage(root)).toEqual([
      { rule: 'schema', file: COURSE_FILE, pointer: '/kitchenPicture', message: 'must be object' },
    ])
  })

  test('alt is learner facing prose: a dash glyph is refused', () => {
    const root = copyExample()
    withPicture(root)
    card(root, { kitchenPicture: { ...PIC, alt: 'A pizza – sliced.' } })
    expect(validatePackage(root)).toEqual([
      { rule: 'card-prose', file: COURSE_FILE, pointer: '/kitchenPicture/alt', message: expect.stringContaining('dash glyph U+2013') },
    ])
  })
})
