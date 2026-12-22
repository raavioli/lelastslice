// Figures in lectures and handouts (docs/specs/figures.md). The minimal
// example's episode 1 carries a still figure in a story scene and in the
// handout, and a vector plot in a notes step; each case breaks one thing
// and asserts the one error it causes.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage, type Rule } from '../src/index.ts'
import { EP1, EXAMPLE, FINAL_TEST, SEASON_TEST, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const LECTURE = `${EP1}/lecture.json`
const HANDOUT = `${EP1}/handout.json`
const STILL = '/story/theTrick/0/figure'
const PLOT = '/notes/whatThisReallyIs/steps/0/figure'
const FN_PLOT = '/notes/whatThisReallyIs/steps/1/figure'
const PKG = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIGURE_DEF = JSON.parse(readFileSync(join(PKG, 'schemas/common.json'), 'utf8')).$defs.figure
const SAMPLE_FN_AXES = {
  x: { label: 'x', min: 0, max: 4, grid: 1 },
  y: { label: 'y', min: 0, max: 16, grid: 4 },
}
const SAMPLE_FUNCTIONS = [
  { id: 'curve', label: 'x squared', expr: 'x^2', colour: 'tomato', dashed: false },
  { id: 'line', label: '4 times x, less 4', expr: '4*x - 4', colour: 'basil', dashed: true },
]
const SAMPLE_POINT = { label: 'P', on: 'curve', x: 2 }
const SVG_FILE = `${EP1}/figures/example-figure.svg`
const CLEAN_SVG = readFileSync(join(EXAMPLE, SVG_FILE), 'utf8')

type Expected = { rule: Rule; file: string; pointer: string; message: string }

function expectOnly(root: string, e: Expected): void {
  expect(validatePackage(root)).toEqual([{ ...e, message: expect.stringContaining(e.message) }])
}

const still = (d: any) => d.story.theTrick[0].figure
const plot = (d: any) => d.notes.whatThisReallyIs.steps[0].figure
const fnPlot = (d: any) => d.notes.whatThisReallyIs.steps[1].figure
const lecture = (root: string, edit: (d: any) => void) => editJson(root, LECTURE, edit)
const writeSvg = (root: string, name: string, text: string | Buffer) => writeFileSync(join(root, EP1, 'figures', name), text)

describe('the minimal example', () => {
  test('holds every kind of figure and validates', () => {
    const doc = JSON.parse(readFileSync(join(EXAMPLE, LECTURE), 'utf8'))
    expect([still(doc).kind, plot(doc).kind, fnPlot(doc).kind]).toEqual(['still', 'vectorPlot', 'functionPlot'])
    expect(validatePackage(EXAMPLE)).toEqual([])
  })

  test('a figure may sit in every passage the spec names', () => {
    const root = copyExample()
    const fig = { kind: 'still', file: 'example-figure.svg', alt: 'Example figure.' }
    lecture(root, (d) => {
      for (const beat of Object.keys(d.story)) for (const s of d.story[beat]) s.figure = fig
      for (const k of ['coldOpen', 'theTrick', 'theCatch']) d.notes[k].figure = fig
      for (const s of d.notes.whatThisReallyIs.steps) s.figure = fig
      for (const s of d.notes.whatThisReallyIs.workedExample.steps) s.figure = fig
      d.notes.formulaBesideCode.figure = fig
    })
    editJson(root, HANDOUT, (d) => {
      for (const k of ['kitchenPicture', 'formulaAndCode', 'theCatch']) d[k].figure = fig
      for (const s of d.mechanism.steps) s.figure = fig
    })
    expect(validatePackage(root)).toEqual([])
  })
})

describe('where a figure may not go', () => {
  test.each([
    { name: 'the next note', file: LECTURE, edit: (d: any) => (d.notes.next.figure = still(d)), pointer: '/notes/next' },
    { name: 'the worked example itself', file: LECTURE, edit: (d: any) => (d.notes.whatThisReallyIs.workedExample.figure = still(d)), pointer: '/notes/whatThisReallyIs/workedExample' },
    { name: 'a practice check question', file: LECTURE, edit: (d: any) => (d.practiceCheck[0].figure = still(d)), pointer: '/practiceCheck/0' },
  ])('$name', (c) => {
    const root = copyExample()
    editJson(root, c.file, c.edit)
    expectOnly(root, { rule: 'schema', file: c.file, pointer: c.pointer, message: 'must NOT have additional properties: figure' })
  })

  test.each([
    { name: 'a test question', file: SEASON_TEST, pointer: '/questions/0' },
    { name: 'the final test question', file: FINAL_TEST, pointer: '/questions/0' },
  ])('$name: tests stay text', (c) => {
    const root = copyExample()
    editJson(root, c.file, (d) => (d.questions[0].figure = { kind: 'still', file: 'example-figure.svg', alt: 'Example.' }))
    expectOnly(root, { rule: 'schema', file: c.file, pointer: c.pointer, message: 'must NOT have additional properties: figure' })
  })
})

describe('a figure on a flash card', () => {
  const DECK = `${EP1}/deck.json`
  const card = (root: string, edit: (c: any) => void, i = 0) => editJson(root, DECK, (d) => edit(d.cards[i]))
  const FIG = { kind: 'still', file: 'example-figure.svg', alt: 'Example figure.' }

  test('is accepted on every kind of card, still or plot', () => {
    const root = copyExample()
    let plotFigure: unknown
    lecture(root, (d) => (plotFigure = structuredClone(plot(d))))
    editJson(root, DECK, (d) => {
      d.cards.forEach((c: any, i: number) => (c.figure = i % 2 ? structuredClone(plotFigure) : { ...FIG }))
    })
    expect(validatePackage(root)).toEqual([])
  })

  test('is optional, and the minimal example validates without one', () => {
    expect(validatePackage(EXAMPLE)).toEqual([])
  })

  test('a still figure naming a missing file is refused (figure-file)', () => {
    const root = copyExample()
    card(root, (c) => (c.figure = { ...FIG, file: 'nothing-here.svg' }))
    expectOnly(root, { rule: 'figure-file', file: DECK, pointer: '/cards/0/figure/file', message: 'has no figures/nothing-here.svg' })
  })

  test('figure text breaks the prose rule (figure-prose)', () => {
    const root = copyExample()
    card(root, (c) => (c.figure = { ...FIG, alt: 'Two arrows \u2014 one flavour.' }))
    expectOnly(root, { rule: 'figure-prose', file: DECK, pointer: '/cards/0/figure/alt', message: 'dash' })
  })

  test('a plot whose tip is out of range is refused (figure-plot)', () => {
    const root = copyExample()
    let bad: any
    lecture(root, (d) => (bad = structuredClone(plot(d))))
    bad.vectors[0].x = 99
    card(root, (c) => (c.figure = bad))
    expectOnly(root, { rule: 'figure-plot', file: DECK, pointer: '/cards/0/figure/vectors/0', message: 'is outside the plot' })
  })

  test('an order card keeps its steps and takes a figure', () => {
    const root = copyExample()
    card(root, (c) => (c.figure = { ...FIG }), 2)
    expect(validatePackage(root)).toEqual([])
  })
})

type Case = { name: string; edit: (d: any) => void; pointer: string; message: string }

const schemaCases: Case[] = [
  { name: 'a file name with capitals', edit: (d) => (still(d).file = 'Example.svg'), pointer: `${STILL}/file`, message: 'must match pattern' },
  { name: 'a file name that climbs out of the folder', edit: (d) => (still(d).file = '../example-figure.svg'), pointer: `${STILL}/file`, message: 'must match pattern' },
  { name: 'a file that is not an svg by name', edit: (d) => (still(d).file = 'example-figure.png'), pointer: `${STILL}/file`, message: 'must match pattern' },
  { name: 'an empty alt', edit: (d) => (still(d).alt = ''), pointer: `${STILL}/alt`, message: 'must NOT have fewer than 1 characters' },
  { name: 'a figure of an unknown kind', edit: (d) => (still(d).kind = 'photo'), pointer: `${STILL}/kind`, message: 'must be equal to one of the allowed values' },
  { name: 'a still figure with axes', edit: (d) => (still(d).axes = plot(d).axes), pointer: `${STILL}/axes`, message: 'is not allowed here for this kind' },
  { name: 'a still figure with snap', edit: (d) => (still(d).snap = true), pointer: `${STILL}/snap`, message: 'is not allowed here for this kind' },
  { name: 'a still figure without its file', edit: (d) => delete still(d).file, pointer: STILL, message: "must have required property 'file'" },
  { name: 'a vector plot with a file', edit: (d) => (plot(d).file = 'example-figure.svg'), pointer: `${PLOT}/file`, message: 'is not allowed here for this kind' },
  { name: 'a vector plot without vectors', edit: (d) => delete plot(d).vectors, pointer: PLOT, message: "must have required property 'vectors'" },
  { name: 'a vector plot with no vectors', edit: (d) => (plot(d).vectors = []), pointer: `${PLOT}/vectors`, message: 'must NOT have fewer than 1 items' },
  { name: 'a vector plot with five vectors', edit: (d) => (plot(d).vectors = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ ...plot(d).vectors[0], id }))), pointer: `${PLOT}/vectors`, message: 'must NOT have more than 4 items' },
  { name: 'a colour that is not a plot colour', edit: (d) => (plot(d).vectors[0].colour = 'cheese'), pointer: `${PLOT}/vectors/0/colour`, message: 'must be equal to one of the allowed values' },
  { name: 'a grid of zero', edit: (d) => (plot(d).axes.grid = 0), pointer: `${PLOT}/axes/grid`, message: 'must be > 0' },
  { name: 'a coordinate that is not a number', edit: (d) => (plot(d).vectors[0].x = '4'), pointer: `${PLOT}/vectors/0/x`, message: 'must be number' },
  { name: 'draggable that is not true or false', edit: (d) => (plot(d).vectors[0].draggable = 'yes'), pointer: `${PLOT}/vectors/0/draggable`, message: 'must be boolean' },
  { name: 'a readout of an unknown kind', edit: (d) => (plot(d).readouts[0].kind = 'area'), pointer: `${PLOT}/readouts/0/kind`, message: 'must be equal to one of the allowed values' },
  { name: 'a length between two vectors', edit: (d) => (plot(d).readouts[0].between = ['a', 'b']), pointer: `${PLOT}/readouts/0/between`, message: 'is not allowed here for this kind' },
  { name: 'an angle of one vector', edit: (d) => (plot(d).readouts[1].of = 'a'), pointer: `${PLOT}/readouts/1/of`, message: 'is not allowed here for this kind' },
  { name: 'an angle without its pair', edit: (d) => delete plot(d).readouts[1].between, pointer: `${PLOT}/readouts/1`, message: "must have required property 'between'" },
  { name: 'a cosine between three vectors', edit: (d) => (plot(d).readouts[2].between = ['a', 'b', 'a']), pointer: `${PLOT}/readouts/2/between`, message: 'must NOT have more than 2 items' },
  { name: 'an arc of one vector', edit: (d) => (plot(d).arcs[0].between = ['a']), pointer: `${PLOT}/arcs/0/between`, message: 'must NOT have fewer than 2 items' },
  { name: 'an empty readout list', edit: (d) => (plot(d).readouts = []), pointer: `${PLOT}/readouts`, message: 'must NOT have fewer than 1 items' },
  { name: 'snap that is not true or false', edit: (d) => (plot(d).snap = 1), pointer: `${PLOT}/snap`, message: 'must be boolean' },
  { name: 'a function plot without functions', edit: (d) => delete fnPlot(d).functions, pointer: FN_PLOT, message: "must have required property 'functions'" },
  { name: 'a function plot with no functions', edit: (d) => (fnPlot(d).functions = []), pointer: `${FN_PLOT}/functions`, message: 'must NOT have fewer than 1 items' },
  { name: 'a function plot with five functions', edit: (d) => (fnPlot(d).functions = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ ...fnPlot(d).functions[0], id }))), pointer: `${FN_PLOT}/functions`, message: 'must NOT have more than 4 items' },
  { name: 'an empty expr', edit: (d) => (fnPlot(d).functions[0].expr = ''), pointer: `${FN_PLOT}/functions/0/expr`, message: 'must NOT have fewer than 1 characters' },
  { name: 'an expr over 120 characters', edit: (d) => (fnPlot(d).functions[0].expr = 'x'.repeat(121)), pointer: `${FN_PLOT}/functions/0/expr`, message: 'must NOT have more than 120 characters' },
  { name: 'an expr that is a number', edit: (d) => (fnPlot(d).functions[0].expr = 1 as any), pointer: `${FN_PLOT}/functions/0/expr`, message: 'must be string' },
  { name: 'dashed that is not true or false', edit: (d) => (fnPlot(d).functions[0].dashed = 'yes' as any), pointer: `${FN_PLOT}/functions/0/dashed`, message: 'must be boolean' },
  { name: 'a function axis without grid', edit: (d) => delete fnPlot(d).axes.x.grid, pointer: `${FN_PLOT}/axes/x`, message: "must have required property 'grid'" },
  { name: 'a function grid of zero', edit: (d) => (fnPlot(d).axes.y.grid = 0), pointer: `${FN_PLOT}/axes/y/grid`, message: 'must be > 0' },
  { name: 'a function colour that is not a plot colour', edit: (d) => (fnPlot(d).functions[0].colour = 'cheese'), pointer: `${FN_PLOT}/functions/0/colour`, message: 'must be equal to one of the allowed values' },
  { name: 'seven points', edit: (d) => (fnPlot(d).points = Array.from({ length: 7 }, (_, i) => ({ label: `P${i}`, on: 'curve', x: 1 }))), pointer: `${FN_PLOT}/points`, message: 'must NOT have more than 6 items' },
  { name: 'a point without on', edit: (d) => delete fnPlot(d).points![0].on, pointer: `${FN_PLOT}/points/0`, message: "must have required property 'on'" },
  { name: 'a vector plot given a function plot axes shape', edit: (d) => {
    const a = structuredClone(SAMPLE_FN_AXES)
    plot(d).axes = { ...plot(d).axes, x: a.x }
  }, pointer: `${PLOT}/axes/x`, message: 'must NOT have additional properties: grid' },
]


const FIGURE_TOP = Object.keys(FIGURE_DEF.properties)

const FIGURE_OWN: Record<string, string[]> = {
  still: ['file'],
  vectorPlot: ['axes', 'vectors', 'readouts', 'arcs', 'snap'],
  functionPlot: ['axes', 'functions', 'points'],
}

type FigureBranch = { kind: string; then: { properties?: Record<string, unknown> } }

const figureBranches = (): FigureBranch[] =>
  FIGURE_DEF.allOf
    .map((clause: { if?: { properties?: { kind?: { const?: string } } }; then?: FigureBranch['then'] }) => {
      const kind = clause.if?.properties?.kind?.const
      return kind && clause.then ? { kind, then: clause.then } : null
    })
    .filter((b: FigureBranch | null): b is FigureBranch => b !== null)

const refusedFields = (kind: string): string[] => {
  const branch = figureBranches().find((b) => b.kind === kind)
  if (!branch) return []
  return Object.entries(branch.then.properties ?? {})
    .filter(([, v]) => v === false)
    .map(([k]) => k)
}

const validFieldValue = (field: string, doc: any, kind: string): unknown => {
  const vec = plot(doc).vectors[0]
  const table: Record<string, unknown> = {
    file: 'example-figure.svg',
    axes: kind === 'functionPlot' ? structuredClone(SAMPLE_FN_AXES) : structuredClone(plot(doc).axes),
    vectors: [structuredClone(vec)],
    readouts: [structuredClone(plot(doc).readouts[0])],
    arcs: [structuredClone(plot(doc).arcs[0])],
    snap: true,
    functions: structuredClone(SAMPLE_FUNCTIONS),
    points: [structuredClone(SAMPLE_POINT)],
  }
  return table[field]
}

const figureGetter: Record<string, (d: any) => any> = { still, vectorPlot: plot, functionPlot: fnPlot }
const figurePointer: Record<string, string> = { still: STILL, vectorPlot: PLOT, functionPlot: FN_PLOT }

const kindRefusalCases = Object.keys(FIGURE_OWN).flatMap((kind) =>
  refusedFields(kind).map((field) => ({
    name: `${kind} with ${field}`,
    kind,
    field,
    pointer: `${figurePointer[kind]}/${field}`,
  })),
)

describe('every kind refuses every field of the other kinds (generated from the schema)', () => {
  test('kinds, enums and false properties match OWN', () => {
    const kinds = FIGURE_DEF.properties.kind.enum as string[]
    expect(Object.keys(FIGURE_OWN).sort()).toEqual([...kinds].sort())
    expect(figureBranches().map((b) => b.kind).sort()).toEqual([...kinds].sort())
    for (const kind of kinds) {
      const allowed = new Set(['kind', 'alt', 'caption', ...FIGURE_OWN[kind]!])
      const expected = FIGURE_TOP.filter((k) => !allowed.has(k)).sort()
      expect(refusedFields(kind).sort()).toEqual(expected)
    }
  })

  test.each(kindRefusalCases)('$name', ({ kind, field, pointer }) => {
    const root = copyExample()
    lecture(root, (d) => {
      figureGetter[kind]!(d)[field] = validFieldValue(field, d, kind)
    })
    expectOnly(root, { rule: 'schema', file: LECTURE, pointer, message: 'is not allowed here for this kind' })
  })
})

describe('each figure shape constraint, broken alone, is reported (schema)', () => {
  test.each(schemaCases)('$name', (c) => {
    const root = copyExample()
    lecture(root, c.edit)
    expectOnly(root, { rule: 'schema', file: LECTURE, pointer: c.pointer, message: c.message })
  })
})

describe("a still figure's file (figure-file)", () => {
  test('must exist in the figures folder', () => {
    const root = copyExample()
    lecture(root, (d) => (still(d).file = 'missing.svg'))
    expectOnly(root, { rule: 'figure-file', file: LECTURE, pointer: `${STILL}/file`, message: 'episode episode-1 has no figures/missing.svg' })
  })

  test('is reported on every passage that names a missing file', () => {
    const root = copyExample()
    rmSync(join(root, SVG_FILE))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'figure-file', file: LECTURE, pointer: `${STILL}/file` }),
      expect.objectContaining({ rule: 'figure-file', file: HANDOUT, pointer: '/kitchenPicture/figure/file' }),
    ])
  })

  test('must not be a link, which could point outside the course', () => {
    const root = copyExample()
    symlinkSync(join(root, SVG_FILE), join(root, EP1, 'figures', 'linked.svg'))
    lecture(root, (d) => (still(d).file = 'linked.svg'))
    expectOnly(root, { rule: 'figure-file', file: LECTURE, pointer: `${STILL}/file`, message: 'figures/linked.svg is a link or a folder, not a file' })
  })

  test('must not be a folder', () => {
    const root = copyExample()
    mkdirSync(join(root, EP1, 'figures', 'folder.svg'))
    lecture(root, (d) => (still(d).file = 'folder.svg'))
    expectOnly(root, { rule: 'figure-file', file: LECTURE, pointer: `${STILL}/file`, message: 'figures/folder.svg is a link or a folder, not a file' })
  })

  // Found by the independent review, 2026-11-05: a link one folder up was followed.
  test('must not lie outside the course through a linked figures folder', () => {
    const root = copyExample()
    const outside = mkdtempSync(join(tmpdir(), 'course-format-outside-'))
    cpSync(join(root, EP1, 'figures'), outside, { recursive: true })
    rmSync(join(root, EP1, 'figures'), { recursive: true })
    symlinkSync(outside, join(root, EP1, 'figures'))
    expect(validatePackage(root)).toEqual([
      { rule: 'figure-file', file: LECTURE, pointer: `${STILL}/file`, message: 'figures/example-figure.svg lies outside the course folder, through a link' },
      { rule: 'figure-file', file: HANDOUT, pointer: '/kitchenPicture/figure/file', message: 'figures/example-figure.svg lies outside the course folder, through a link' },
    ])
    rmSync(outside, { recursive: true })
  })

  test('must not lie outside the course through a linked episode folder', () => {
    const root = copyExample()
    const outside = mkdtempSync(join(tmpdir(), 'course-format-outside-'))
    cpSync(join(root, EP1), outside, { recursive: true })
    rmSync(join(root, EP1), { recursive: true })
    symlinkSync(outside, join(root, EP1))
    expect(validatePackage(root).map((e) => [e.rule, e.file, e.message])).toEqual([
      ['figure-file', LECTURE, 'figures/example-figure.svg lies outside the course folder, through a link'],
      ['figure-file', HANDOUT, 'figures/example-figure.svg lies outside the course folder, through a link'],
    ])
    rmSync(outside, { recursive: true })
  })

  test('may come through a linked folder that stays inside the course', () => {
    const root = copyExample()
    renameSync(join(root, EP1, 'figures'), join(root, 'example-course', 'shared-figures'))
    symlinkSync(join('..', '..', 'shared-figures'), join(root, EP1, 'figures'))
    expect(validatePackage(root)).toEqual([])
  })

  test('must be at most 512 KiB', () => {
    const root = copyExample()
    writeSvg(root, 'big.svg', CLEAN_SVG.replace('<title>', `<!-- ${'x'.repeat(520 * 1024)} --><title>`))
    lecture(root, (d) => (still(d).file = 'big.svg'))
    expectOnly(root, { rule: 'figure-file', file: `${EP1}/figures/big.svg`, pointer: '', message: 'is 521 KiB; a figure may be at most 512 KiB' })
  })

  test('a file of exactly 512 KiB is fine', () => {
    const root = copyExample()
    const pad = 512 * 1024 - Buffer.byteLength(CLEAN_SVG) - '<!--  -->'.length
    writeSvg(root, 'edge.svg', CLEAN_SVG.replace('<title>', `<!-- ${'x'.repeat(pad)} --><title>`))
    lecture(root, (d) => (still(d).file = 'edge.svg'))
    expect(validatePackage(root)).toEqual([])
  })

  test('must be UTF 8', () => {
    const root = copyExample()
    writeSvg(root, 'latin.svg', Buffer.from([...Buffer.from('<svg>'), 0xff, 0xfe, ...Buffer.from('</svg>')]))
    lecture(root, (d) => (still(d).file = 'latin.svg'))
    expectOnly(root, { rule: 'figure-file', file: `${EP1}/figures/latin.svg`, pointer: '', message: 'is not UTF 8 text' })
  })

  test('must be an SVG, not another kind of file named .svg', () => {
    const root = copyExample()
    writeSvg(root, 'picture.svg', 'GIF89a not really a picture')
    lecture(root, (d) => (still(d).file = 'picture.svg'))
    expectOnly(root, { rule: 'figure-file', file: `${EP1}/figures/picture.svg`, pointer: '', message: 'text outside the svg element' })
  })
})

describe('a still figure holds nothing that can run, load or move (figure-safety)', () => {
  test.each([
    ['a script', '<script>alert(1)</script>', 'element <script> is not allowed'],
    ['a foreignObject', '<foreignObject><div>x</div></foreignObject>', 'element <foreignObject> is not allowed'],
    ['an event handler', '<circle r="1" onclick="alert(1)"/>', 'event handler attribute onclick'],
    ['an href to the web', '<use href="http://example.com/x.svg#a"/>', 'href must point inside the file'],
    ['a data URL', '<use href="data:image/svg+xml,%3Csvg%3E"/>', 'data: URL'],
  ])('%s is refused, once, though two passages name the file', (_, inject, message) => {
    const root = copyExample()
    writeSvg(root, 'example-figure.svg', CLEAN_SVG.replace('<title>', `${inject}<title>`))
    expectOnly(root, { rule: 'figure-safety', file: SVG_FILE, pointer: '', message })
  })
})

describe('figure text follows the prose rule (figure-prose)', () => {
  test.each<Case>([
    { name: 'an alt with an em dash', edit: (d) => (still(d).alt = 'A line \u2014 then a dot.'), pointer: `${STILL}/alt`, message: 'has a dash glyph U+2014' },
    { name: 'a caption with an en dash', edit: (d) => (still(d).caption = 'From 1 \u2013 5.'), pointer: `${STILL}/caption`, message: 'has a dash glyph U+2013' },
    { name: 'a caption with a hyphen joining two words', edit: (d) => (still(d).caption = 'The x-axis.'), pointer: `${STILL}/caption`, message: 'has a hyphen joining two words: x-axis' },
    { name: 'an alt with a double hyphen', edit: (d) => (plot(d).alt = 'A plot -- of two arrows.'), pointer: `${PLOT}/alt`, message: 'has a double hyphen' },
    { name: 'an axis label that is not ASCII', edit: (d) => (plot(d).axes.y.label = 'saut\u00e9'), pointer: `${PLOT}/axes/y/label`, message: 'is not printable ASCII: U+00E9' },
    { name: 'a vector label with a hyphen joining two words', edit: (d) => (plot(d).vectors[1].label = 'half-size'), pointer: `${PLOT}/vectors/1/label`, message: 'has a hyphen joining two words: half-size' },
    { name: 'an alt with a line break', edit: (d) => (still(d).alt = 'Two\nlines.'), pointer: `${STILL}/alt`, message: 'is not printable ASCII: U+000A' },
  ])('$name', (c) => {
    const root = copyExample()
    lecture(root, c.edit)
    expectOnly(root, { rule: 'figure-prose', file: LECTURE, pointer: c.pointer, message: c.message })
  })

  test('a handout figure is checked too', () => {
    const root = copyExample()
    editJson(root, HANDOUT, (d) => (d.kitchenPicture.figure.alt = 'A dot\u2014a line.'))
    expectOnly(root, { rule: 'figure-prose', file: HANDOUT, pointer: '/kitchenPicture/figure/alt', message: 'U+2014' })
  })

  test('a minus sign before a number and a hyphen between numbers are fine', () => {
    const root = copyExample()
    lecture(root, (d) => (still(d).caption = 'From -1 to 5, and 3-4 apart.'))
    expect(validatePackage(root)).toEqual([])
  })
})

type RuleCase = Case & { rule: Rule }

const plotCases: RuleCase[] = [
  { name: 'an x range with min not below max', edit: (d) => (plot(d).axes.x.min = 5), pointer: `${PLOT}/axes/x`, rule: 'figure-plot', message: 'min 5 is not below max 5' },
  { name: 'a y range that leaves out the origin', edit: (d) => (plot(d).axes.y.min = 1), pointer: `${PLOT}/axes/y`, rule: 'figure-plot', message: 'the range 1 to 4 must hold 0, where every arrow starts' },
  { name: 'too many grid lines', edit: (d) => (plot(d).axes.grid = 0.1), pointer: `${PLOT}/axes/grid`, rule: 'figure-plot', message: 'gives 60 grid spaces across the x axis; at most 40' },
  { name: 'an x axis more than three times the y axis', edit: (d) => { plot(d).axes.x.max = 15; plot(d).axes.grid = 1 }, pointer: `${PLOT}/axes`, rule: 'figure-plot', message: 'one axis is more than three times as long as the other' },
  { name: 'a tip outside the plot', edit: (d) => (plot(d).vectors[0].x = 6), pointer: `${PLOT}/vectors/0`, rule: 'figure-plot', message: 'tip (6, 1) is outside the plot' },
  { name: 'with snap, a tip off the whole numbers', edit: (d) => (plot(d).vectors[1].y = 2.5), pointer: `${PLOT}/vectors/1/y`, rule: 'figure-plot', message: 'with snap, y must be a whole number' },
  { name: 'with snap, a range end off the whole numbers', edit: (d) => (plot(d).axes.x.max = 4.5), pointer: `${PLOT}/axes/x/max`, rule: 'figure-plot', message: 'with snap, max must be a whole number' },
  { name: 'an angle between a vector and itself', edit: (d) => (plot(d).readouts[1].between = ['b', 'b']), pointer: `${PLOT}/readouts/1/between`, rule: 'figure-plot', message: 'names b twice; it needs two different vectors' },
  { name: 'an arc between a vector and itself', edit: (d) => (plot(d).arcs[0].between = ['a', 'a']), pointer: `${PLOT}/arcs/0/between`, rule: 'figure-plot', message: 'names a twice; it needs two different vectors' },
  { name: 'a length of no vector', edit: (d) => (plot(d).readouts[0].of = 'c'), pointer: `${PLOT}/readouts/0/of`, rule: 'unknown-vector', message: 'the plot has no vector c' },
  { name: 'a dot product with no such vector', edit: (d) => (plot(d).readouts[3].between = ['a', 'z']), pointer: `${PLOT}/readouts/3/between/1`, rule: 'unknown-vector', message: 'the plot has no vector z' },
  { name: 'an arc with no such vector', edit: (d) => (plot(d).arcs[0].between = ['q', 'b']), pointer: `${PLOT}/arcs/0/between/0`, rule: 'unknown-vector', message: 'the plot has no vector q' },
  { name: 'a readout given twice', edit: (d) => plot(d).readouts.push({ kind: 'length', of: 'b' }), pointer: `${PLOT}/readouts/4`, rule: 'figure-plot', message: 'is the same readout as readouts/0' },
  { name: 'an angle given twice, the pair turned round', edit: (d) => plot(d).readouts.push({ kind: 'angle', between: ['b', 'a'] }), pointer: `${PLOT}/readouts/4`, rule: 'figure-plot', message: 'is the same readout as readouts/1' },
  { name: 'an arc given twice', edit: (d) => plot(d).arcs.push({ between: ['b', 'a'] }), pointer: `${PLOT}/arcs/1`, rule: 'figure-plot', message: 'is the same arc as arcs/0' },
  { name: 'a vector id used twice', edit: (d) => (plot(d).vectors[1].id = 'a'), pointer: `${PLOT}/vectors/1/id`, rule: 'duplicate-id', message: 'vector id a is used twice' },
]

describe('a vector plot makes sense (figure-plot, unknown-vector, duplicate-id)', () => {
  test.each(plotCases)('$name', (c) => {
    const root = copyExample()
    lecture(root, (d) => {
      c.edit(d)
      // A renamed vector leaves the readouts naming it; point them at the survivors.
      if (c.rule === 'duplicate-id') plot(d).readouts = [{ kind: 'length', of: 'a' }]
      if (c.rule === 'duplicate-id') delete plot(d).arcs
    })
    expectOnly(root, { rule: c.rule, file: LECTURE, pointer: c.pointer, message: c.message })
  })

  test('without snap, fractions are fine', () => {
    const root = copyExample()
    lecture(root, (d) => {
      delete plot(d).snap
      plot(d).axes.x.max = 4.5
      plot(d).vectors[1].y = 2.25
      plot(d).axes.grid = 0.5
    })
    expect(validatePackage(root)).toEqual([])
  })

  test('a plot of the first quadrant only, starting at the origin, is fine', () => {
    const root = copyExample()
    lecture(root, (d) => {
      plot(d).axes.x.min = 0
      plot(d).axes.y.min = 0
    })
    expect(validatePackage(root)).toEqual([])
  })
})

const fnPlotCases: RuleCase[] = [
  {
    name: 'y axis min not below max',
    edit: (d) => (fnPlot(d).axes.y.min = 16),
    pointer: `${FN_PLOT}/axes/y`,
    rule: 'figure-plot',
    message: 'min 16 is not below max 16',
  },
  {
    name: 'too many grid lines on the y axis',
    edit: (d) => (fnPlot(d).axes.y.grid = 0.05),
    pointer: `${FN_PLOT}/axes/y/grid`,
    rule: 'figure-plot',
    message: 'gives 320 grid spaces',
  },
  {
    name: 'a y grid with no value inside the range',
    edit: (d) => {
      fnPlot(d).axes.y.min = 1
      fnPlot(d).axes.y.max = 2
      fnPlot(d).axes.y.grid = 3
    },
    pointer: `${FN_PLOT}/axes/y/grid`,
    rule: 'figure-plot',
    message: 'has no value inside the range',
  },
  {
    name: 'an expression outside the grammar',
    edit: (d) => (fnPlot(d).functions[0].expr = '2x'),
    pointer: `${FN_PLOT}/functions/0/expr`,
    rule: 'figure-expression',
    message: 'position 1',
  },
  {
    name: 'an x range with min not below max',
    edit: (d) => (fnPlot(d).axes.x.min = 5),
    pointer: `${FN_PLOT}/axes/x`,
    rule: 'figure-plot',
    message: 'min 5 is not below max 4',
  },
  {
    name: 'too many grid lines on an axis',
    edit: (d) => (fnPlot(d).axes.x.grid = 0.05),
    pointer: `${FN_PLOT}/axes/x/grid`,
    rule: 'figure-plot',
    message: 'gives 80 grid spaces',
  },
  {
    name: 'a curve with nothing inside the plot',
    edit: (d) => {
      fnPlot(d).functions[0].expr = 'x^2 + 100'
      delete fnPlot(d).points
    },
    pointer: `${FN_PLOT}/functions/0`,
    rule: 'figure-plot',
    message: 'no values inside the y range',
  },
  {
    name: 'a point whose x is outside the x range',
    edit: (d) => (fnPlot(d).points![0].x = 10),
    pointer: `${FN_PLOT}/points/0`,
    rule: 'figure-plot',
    message: 'outside the x range',
  },
  {
    name: 'a point where its function is not defined',
    edit: (d) => {
      fnPlot(d).functions[0].expr = 'ln(x)'
      fnPlot(d).points![0].x = 0
    },
    pointer: `${FN_PLOT}/points/0`,
    rule: 'figure-plot',
    message: 'is not defined',
  },
  {
    name: 'a point whose y is outside the y range',
    edit: (d) => {
      fnPlot(d).axes.y.max = 3
      fnPlot(d).points![0].x = 2
    },
    pointer: `${FN_PLOT}/points/0`,
    rule: 'figure-plot',
    message: 'outside the y range',
  },
  {
    name: 'two points with one label',
    edit: (d) => fnPlot(d).points!.push({ label: 'P', on: 'line', x: 1 }),
    pointer: `${FN_PLOT}/points/1`,
    rule: 'figure-plot',
    message: 'label P is used twice',
  },
  {
    name: 'a point on no function',
    edit: (d) => (fnPlot(d).points![0].on = 'missing'),
    pointer: `${FN_PLOT}/points/0/on`,
    rule: 'unknown-function',
    message: 'the plot has no function missing',
  },
  {
    name: 'a function id used twice',
    edit: (d) => (fnPlot(d).functions[1].id = 'curve'),
    pointer: `${FN_PLOT}/functions/1/id`,
    rule: 'duplicate-id',
    message: 'function id curve is used twice',
  },
]

describe('a function plot makes sense (figure-expression, figure-plot, unknown-function, duplicate-id)', () => {
  test.each(fnPlotCases)('$name', (c) => {
    const root = copyExample()
    lecture(root, (d) => {
      c.edit(d)
      if (c.rule === 'duplicate-id') fnPlot(d).points = [{ label: 'P', on: 'curve', x: 2 }]
    })
    expectOnly(root, { rule: c.rule, file: LECTURE, pointer: c.pointer, message: c.message })
  })

  // A bad x axis must not hide a bad y axis: both are reported in one run, each once.
  test('reports both axis errors at once', () => {
    const root = copyExample()
    lecture(root, (d) => {
      fnPlot(d).axes.x.min = 5
      fnPlot(d).axes.y.min = 16
    })
    expect(validatePackage(root)).toEqual([
      { rule: 'figure-plot', file: LECTURE, pointer: `${FN_PLOT}/axes/x`, message: 'min 5 is not below max 4' },
      { rule: 'figure-plot', file: LECTURE, pointer: `${FN_PLOT}/axes/y`, message: 'min 16 is not below max 16' },
    ])
  })

  test.each<Case>([
    {
      name: 'an axis label with an em dash',
      edit: (d) => (fnPlot(d).axes.y.label = 'f(x) \u2014 sample'),
      pointer: `${FN_PLOT}/axes/y/label`,
      message: 'has a dash glyph U+2014',
    },
    {
      name: 'a function label with an em dash',
      edit: (d) => (fnPlot(d).functions[0].label = 'x squared \u2014 steep'),
      pointer: `${FN_PLOT}/functions/0/label`,
      message: 'has a dash glyph U+2014',
    },
    {
      name: 'a point label with an em dash',
      edit: (d) => (fnPlot(d).points![0].label = 'P \u2014 peak'),
      pointer: `${FN_PLOT}/points/0/label`,
      message: 'has a dash glyph U+2014',
    },
  ])('figure-prose: $name', (c) => {
    const root = copyExample()
    lecture(root, c.edit)
    expectOnly(root, { rule: 'figure-prose', file: LECTURE, pointer: c.pointer, message: c.message })
  })

  test('figure-prose is not applied to an expression', () => {
    const root = copyExample()
    lecture(root, (d) => (fnPlot(d).functions[0].expr = 'pi-x'))
    expect(validatePackage(root)).toEqual([])
  })
})
