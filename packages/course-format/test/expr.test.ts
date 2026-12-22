import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { parseExpr } from '../src/expr.ts'

const here = dirname(fileURLToPath(import.meta.url))
const exprSource = readFileSync(join(here, '../src/expr.ts'), 'utf8')

const UNSAFE_WORDS = [
  'eval',
  'Function',
  'import',
  'require',
  'globalThis',
  'constructor',
  'prototype',
] as const

/** Whole word scan for expr.ts safety (no bracket indexing in the parser file). */
export function unsafeWords(text: string): string[] {
  const found: string[] = []
  for (const word of UNSAFE_WORDS) {
    let i = 0
    while (i < text.length) {
      const at = text.indexOf(word, i)
      if (at < 0) break
      const before = at === 0 ? '' : text.charAt(at - 1)
      const after = text.charAt(at + word.length)
      const whole =
        !/[A-Za-z0-9_]/.test(before) && !/[A-Za-z0-9_]/.test(after)
      if (whole) {
        if (!found.includes(word)) found.push(word)
        break
      }
      i = at + 1
    }
  }
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) === '[') {
      if (!found.includes('[')) found.push('[')
      break
    }
  }
  return found
}

function evalOk(source: string, x: number): number {
  const parsed = parseExpr(source)
  if (!parsed.ok) throw new Error(parsed.message)
  return parsed.evaluate(x)
}

describe('evaluates the grammar', () => {
  const cases: Array<{ source: string; x: number; value: number }> = [
    { source: 'x^2', x: 3, value: 9 },
    { source: '-x^2', x: 3, value: -9 },
    { source: '2^-x', x: 1, value: 0.5 },
    { source: 'x^2^3', x: 2, value: 256 },
    { source: '1/(1+exp(-x))', x: 0, value: 0.5 },
    { source: '2*pi', x: 0, value: 6.283 },
    { source: 'ln(e)', x: 0, value: 1 },
    { source: 'log2(8)', x: 0, value: 3 },
    { source: 'log10(1000)', x: 0, value: 3 },
    { source: 'sqrt(abs(-9))', x: 0, value: 3 },
    { source: '1 - 2 - 3', x: 0, value: -4 },
    { source: '8/4/2', x: 0, value: 1 },
  ]

  test.each(cases)('$source at x=$x', ({ source, x, value }) => {
    const got = evalOk(source, x)
    if (source === '2*pi') {
      expect(got).toBeCloseTo(value, 3)
    } else {
      expect(got).toBe(value)
    }
  })
})

describe('refuses what is outside the grammar, with a position', () => {
  const refuse = [
    '2x',
    '1e3',
    'x.y',
    '.5',
    '5.',
    '+x',
    'x;1',
    "'x'",
    '"x"',
    'x[0]',
    'y=x',
    'x,1',
    'y',
    'X',
    'constructor(x)',
    'toString(x)',
    '__proto__',
    'eval(x)',
    'Function(x)',
    'sin(x)',
    'x x',
    '(x',
    'x)',
    '',
    '   ',
    '1'.repeat(121),
    `(${ '('.repeat(16) }x${ ')'.repeat(16) }`,
  ]

  test.each(refuse)('%s', (source) => {
    const parsed = parseExpr(source)
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    expect(parsed.position).toBeGreaterThanOrEqual(0)
    expect(parsed.position).toBeLessThan(source.length || 1)
  })


  test('16 nested parentheses parse', () => {
    const nested = '(' + '('.repeat(15) + 'x' + ')'.repeat(16)
    expect(parseExpr(nested).ok).toBe(true)
  })

  test('e( and e ( are refused at e', () => {
    expect(parseExpr('e(x+1)')).toMatchObject({ ok: false, position: 0, message: 'unknown name' })
    expect(parseExpr('e (x+1)')).toMatchObject({ ok: false, position: 0, message: 'unknown name' })
  })

  test('x1 is an unknown name at position 0 like y1', () => {
    expect(parseExpr('x1')).toMatchObject({ ok: false, position: 0, message: 'unknown name' })
    expect(parseExpr('y1')).toMatchObject({ ok: false, position: 0, message: 'unknown name' })
  })

  test('a tab between tokens is refused', () => {
    const parsed = parseExpr('x\t+ 1')
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.position).toBe(1)
  })
  test('a newline between tokens is refused', () => {
    const parsed = parseExpr('x\n+ 1')
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.position).toBe(1)
  })

  test('too many open parentheses at the first extra (', () => {
    const nested = '(' + '('.repeat(16) + 'x' + ')'.repeat(17)
    expect(parseExpr(nested)).toMatchObject({ ok: false, position: 16, message: 'too many open parentheses' })
  })
  test('exact positions for 2x, 1e3 and x;1', () => {
    expect(parseExpr('2x')).toEqual({
      ok: false,
      position: 1,
      message: expect.any(String),
    })
    expect(parseExpr('1e3')).toEqual({
      ok: false,
      position: 1,
      message: expect.any(String),
    })
    expect(parseExpr('x;1')).toEqual({
      ok: false,
      position: 1,
      message: expect.any(String),
    })
  })
})

describe('no eval path exists: the source', () => {
  test('expr.ts holds no unsafe whole words or brackets', () => {
    expect(unsafeWords(exprSource)).toEqual([])
  })
})

describe('the scan sees each unsafe word (negative control)', () => {
  test('reports every unsafe token', () => {
    const sample = [
      ...UNSAFE_WORDS,
      '[',
    ].join(' ')
    expect(unsafeWords(sample).sort()).toEqual(
      [...UNSAFE_WORDS, '['].sort(),
    )
  })
})

describe('no eval path exists: at run time', () => {
  const grammarCases: Array<{ source: string; x: number }> = [
    { source: 'x^2', x: 3 },
    { source: '-x^2', x: 3 },
    { source: '2^-x', x: 1 },
    { source: 'x^2^3', x: 2 },
    { source: '1/(1+exp(-x))', x: 0 },
    { source: '2*pi', x: 0 },
    { source: 'ln(e)', x: 0 },
    { source: 'log2(8)', x: 0 },
    { source: 'log10(1000)', x: 0 },
    { source: 'sqrt(abs(-9))', x: 0 },
    { source: '1 - 2 - 3', x: 0 },
    { source: '8/4/2', x: 0 },
  ]

  const refuseCases = [
    '2x',
    '1e3',
    'x.y',
    '.5',
    '5.',
    '+x',
    'x;1',
    "'x'",
    '"x"',
    'x[0]',
    'y=x',
    'x,1',
    'y',
    'X',
    'constructor(x)',
    'toString(x)',
    '__proto__',
    'eval(x)',
    'Function(x)',
    'sin(x)',
    'x x',
    '(x',
    'x)',
    '',
    '   ',
    '1'.repeat(121),
    `(${ '('.repeat(16) }x${ ')'.repeat(16) }`,
  ]

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('never calls eval or Function', () => {
    const evalSpy = vi.spyOn(globalThis, 'eval')
    const functionSpy = vi.spyOn(globalThis, 'Function')

    for (const { source, x } of grammarCases) {
      const parsed = parseExpr(source)
      if (parsed.ok) parsed.evaluate(x)
    }
    for (const source of refuseCases) {
      parseExpr(source)
    }

    expect(evalSpy).not.toHaveBeenCalled()
    expect(functionSpy).not.toHaveBeenCalled()
  })
})