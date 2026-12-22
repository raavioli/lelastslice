// Generated from the minimal example, so every object the format defines is
// covered: each key it holds is required unless the format makes it
// optional, each object rejects a key it does not define, and each question
// kind rejects the fields of the other kinds.
import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { EXAMPLE, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

// The only optional keys in format 1, a figure and its own optional keys among them.
const OPTIONAL = new Set(['slot', 'url', 'citation', 'timeLimitMinutes', 'figure', 'caption', 'readouts', 'arcs', 'snap', 'points'])

const FILES = [
  'campus.json',
  'example-course/course.json',
  'example-course/test.json',
  'example-course/seasons/season-1/test.json',
  ...['episode-1', 'episode-2'].flatMap((e) =>
    ['ticket', 'lecture', 'handout', 'deck'].map((f) => `example-course/episodes/${e}/${f}.json`),
  ),
]

type Obj = { file: string; pointer: string; path: (string | number)[]; node: Record<string, unknown> }

function objects(file: string): Obj[] {
  const out: Obj[] = []
  const walk = (node: unknown, path: (string | number)[]) => {
    if (Array.isArray(node)) return node.forEach((c, i) => walk(c, [...path, i]))
    if (typeof node !== 'object' || node === null) return
    out.push({ file, pointer: path.map((p) => `/${p}`).join(''), path, node: node as Record<string, unknown> })
    for (const [k, v] of Object.entries(node)) walk(v, [...path, k])
  }
  walk(JSON.parse(readFileSync(join(EXAMPLE, file), 'utf8')), [])
  return out
}

const all = FILES.flatMap(objects)

function at(doc: any, path: (string | number)[]): any {
  return path.reduce((n, p) => n[p], doc)
}

function expectOnly(root: string, file: string, pointer: string, message: string): void {
  expect(validatePackage(root)).toEqual([{ rule: 'schema', file, pointer, message }])
}

test('the walk found every file and a fair number of objects', () => {
  expect(relative(EXAMPLE, join(EXAMPLE, FILES[0]!))).toBe('campus.json')
  expect(new Set(all.map((o) => o.file)).size).toBe(FILES.length)
  expect(all.length).toBeGreaterThan(80)
})

const removals = all.flatMap((o) =>
  Object.keys(o.node)
    .filter((k) => !OPTIONAL.has(k))
    .map((key) => ({ ...o, key })),
)

describe('every key the example holds is required', () => {
  test.each(removals.map((r) => [`${r.file}#${r.pointer}/${r.key}`, r] as const))('%s', (_, r) => {
    const root = copyExample()
    editJson(root, r.file, (d) => delete at(d, r.path)[r.key])
    expectOnly(root, r.file, r.pointer, `must have required property '${r.key}'`)
  })
})

describe('every object rejects a key it does not define', () => {
  test.each(all.map((o) => [`${o.file}#${o.pointer}`, o] as const))('%s', (_, o) => {
    const root = copyExample()
    editJson(root, o.file, (d) => (at(d, o.path).zzStray = 1))
    expectOnly(root, o.file, o.pointer, 'must NOT have additional properties: zzStray')
  })
})

// A valid value for the field each kind owns.
const OWN: Record<string, [string, unknown]> = {
  'multiple-choice': ['choices', ['Example choice A', 'Example choice B']],
  number: ['tolerance', 1],
  'spot-the-mistake': ['lines', ['Example line 1', 'Example line 2']],
  'predict-output': ['code', { language: 'text', source: 'placeholder code' }],
}

const questions = all.filter((o) => typeof o.node.prompt === 'string' && typeof o.node.kind === 'string')
const crossKind = questions.flatMap((q) =>
  Object.entries(OWN)
    .filter(([kind]) => kind !== q.node.kind)
    .map(([kind, [field, value]]) => ({ ...q, kind, field, value })),
)

describe("each question kind rejects the other kinds' fields", () => {
  test('the example holds every question kind', () => {
    expect(new Set(questions.map((q) => q.node.kind))).toEqual(
      new Set(['multiple-choice', 'number', 'order', 'spot-the-mistake', 'predict-output']),
    )
  })

  test.each(crossKind.map((c) => [`${c.node.kind as string} with ${c.field}: ${c.file}#${c.pointer}`, c] as const))(
    '%s',
    (_, c) => {
      const root = copyExample()
      editJson(root, c.file, (d) => (at(d, c.path)[c.field] = c.value))
      expectOnly(root, c.file, `${c.pointer}/${c.field}`, 'is not allowed here for this kind')
    },
  )
})

describe('each card kind rejects the other shape', () => {
  test('a what card rejects steps', () => {
    const root = copyExample()
    const file = 'example-course/episodes/episode-1/deck.json'
    editJson(root, file, (d) => (d.cards[0].steps = ['Example step A', 'Example step B']))
    expectOnly(root, file, '/cards/0/steps', 'is not allowed here for this kind')
  })
})
