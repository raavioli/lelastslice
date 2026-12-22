import type { Question } from '@lelastslice/course-format/types'
import { describe, expect, expectTypeOf, it } from 'vitest'
import * as check from './check'
import { answerText, COMMA_MESSAGE, hasComma, isEmpty, isRight, parseNumber, replyText, sameOutput, shuffled } from './check'

const base = { id: 'q', prompt: 'P', fact: 'f' }
const mc: Question = { ...base, kind: 'multiple-choice', choices: ['a', 'b', 'c'], answer: 1 }
const num: Question = { ...base, kind: 'number', answer: 0.1, tolerance: 0.001 }
const out: Question = { ...base, kind: 'predict-output', code: { language: 'python', source: 'print(0.0)' }, answer: '0.0' }
const order: Question = { ...base, kind: 'order', answer: ['one', 'two', 'three'] }
const spot: Question = { ...base, kind: 'spot-the-mistake', lines: ['x = 1', 'y = x +', 'print(y)'], answer: 1 }

describe('parseNumber', () => {
  it('reads plain, signed, decimal and exponent numbers, with spaces around', () => {
    expect(parseNumber(' 0.1 ')).toBe(0.1)
    expect(parseNumber('-4.605')).toBe(-4.605)
    expect(parseNumber('+3')).toBe(3)
    expect(parseNumber('.5')).toBe(0.5)
    expect(parseNumber('1e-3')).toBe(0.001)
  })

  it('refuses an empty reply, words, a fraction, a percent and infinities', () => {
    for (const bad of ['', '   ', 'abc', '1/2', '50%', '8 slices', 'Infinity', '0x10', '1 2', '-', ',', '1,2,3', '1.2.3', '1.000,5', '1,5.2']) expect(parseNumber(bad), bad).toBeNull()
  })

  it('reads a negative number, with a point for the decimals', () => {
    expect(parseNumber('-700')).toBe(-700)
    expect(parseNumber('-0.5')).toBe(-0.5)
    expect(parseNumber('-485.2')).toBe(-485.2)
  })

  it('reads the minus sign of a typographic keyboard as a minus', () => {
    expect(parseNumber('−700')).toBe(-700)
    expect(parseNumber('−0.5')).toBe(-0.5)
    expect(parseNumber('1e−3')).toBe(0.001)
  })

  // Founder ruling 2026-12-19: a point for decimals, and a reply with a comma is refused, never read
  // (docs/specs/episode-pages.md, "Practice page", "Typing a number").
  it('refuses every reply that holds a comma: as a decimal mark, as a thousands mark, anywhere', () => {
    for (const bad of ['0,1', '-0,5', ',5', '-485,2', '1,000', '8,500', '4,400', '2,048', '1,000,000', '1,000.5', '65,504', '0,500', '1,00', '1234,567', '5,', '−0,5']) expect(parseNumber(bad), bad).toBeNull()
  })
})

describe('the one reading of a typed number', () => {
  it('is a single number or null, never a list, so a second reading cannot be added', () => {
    expectTypeOf(parseNumber).returns.toEqualTypeOf<number | null>()
    expect(Object.keys(check)).not.toContain('numberReadings')
    for (const text of ['-0.5', '12', '2048', '.5', '1e-3', '−0.5']) expect(typeof parseNumber(text), text).toBe('number')
    for (const text of ['abc', '', '2,048', '0,1', '-0,5', '1,000.5']) expect(parseNumber(text), text).toBeNull()
  })

  it('never yields two readings for any reply', () => {
    for (const text of ['2048', '-0.5', '.5', '1e-3', '−0.5', '12', 'abc', '', '2,048', '1,5', '1.000,5']) expect(Array.isArray(parseNumber(text)), text).toBe(false)
  })
})

describe('hasComma', () => {
  it('is any reply that holds a comma, a number or not', () => {
    for (const text of ['1,000', '0,5', ',', '8,5 slices', ' 2,048 ']) expect(hasComma(text), text).toBe(true)
    for (const text of ['', '1000', '0.5', '8 slices', '-', '1e-3']) expect(hasComma(text), text).toBe(false)
  })

  it('has one message for the practice check and the test page', () => {
    expect(COMMA_MESSAGE).toBe('Use a point for decimals, like 0.5, and no commas in big numbers, like 2048.')
  })
})

describe('isEmpty', () => {
  it('is a choice not picked, nothing typed, or text that is not a number where a number was asked', () => {
    expect(isEmpty(mc, null)).toBe(true)
    expect(isEmpty(spot, null)).toBe(true)
    expect(isEmpty(num, '')).toBe(true)
    expect(isEmpty(num, '  ')).toBe(true)
    expect(isEmpty(num, 'abc')).toBe(true)
    expect(isEmpty(num, '1/2')).toBe(true)
    expect(isEmpty(out, '\n ')).toBe(true)
  })

  it('is a number box whose reply holds a comma: refused, not graded', () => {
    for (const text of ['1,000', '8,500', '4,400', '2,048', '0,1', '-0,5']) expect(isEmpty(num, text), text).toBe(true)
  })

  it('is not an answer given, nor ever an order question', () => {
    expect(isEmpty(mc, 0)).toBe(false)
    expect(isEmpty(num, '-0.5')).toBe(false)
    expect(isEmpty(num, '.5')).toBe(false)
    expect(isEmpty(out, 'x')).toBe(false)
    expect(isEmpty(order, ['two', 'one', 'three'])).toBe(false)
  })
})

describe('sameOutput', () => {
  it('ignores spaces at the end of a line and blank lines before and after', () => {
    expect(sameOutput('0.0', '0.0')).toBe(true)
    expect(sameOutput('\n \n0.0 \n\n', '0.0')).toBe(true)
    expect(sameOutput('[0.1, 0.0]  \n[1]', '[0.1, 0.0]\n[1]')).toBe(true)
    expect(sameOutput('a\r\nb', 'a\nb')).toBe(true)
  })

  it('is exact otherwise', () => {
    expect(sameOutput('0', '0.0')).toBe(false)
    expect(sameOutput('0. 0', '0.0')).toBe(false)
    expect(sameOutput('A', 'a')).toBe(false)
    expect(sameOutput('a\n\nb', 'a\nb')).toBe(false)
    // Spaces at the start of a line are output too.
    expect(sameOutput('  0.0', '0.0')).toBe(false)
    expect(sameOutput('a\n  b', 'a\nb')).toBe(false)
  })
})

describe('isRight', () => {
  it('multiple choice: the index of the right choice', () => {
    expect(isRight(mc, 1)).toBe(true)
    expect(isRight(mc, 0)).toBe(false)
    expect(isRight(mc, null)).toBe(false)
  })

  it('number: within the tolerance either side, inclusive', () => {
    expect(isRight(num, '0.1')).toBe(true)
    expect(isRight(num, '0.101')).toBe(true)
    expect(isRight(num, '0.099')).toBe(true)
    expect(isRight(num, '0.1011')).toBe(false)
    expect(isRight(num, '0.0989')).toBe(false)
    expect(isRight(num, '')).toBe(false)
    const n = (answer: number, tolerance = 0): Question => ({ ...base, kind: 'number', answer, tolerance })
    expect(isRight(n(-700), '-700')).toBe(true)
    expect(isRight(n(-700), '700')).toBe(false)
    expect(isRight(n(-0.5), '-0.5')).toBe(true)
    expect(isRight(n(-0.5), '−0.5')).toBe(true)
    expect(isRight(n(0.5), '.5')).toBe(true)
    expect(isRight(n(0.001), '1e-3')).toBe(true)
    expect(isRight(n(2048), '2048')).toBe(true)
    expect(isRight({ ...base, kind: 'number', answer: 42, tolerance: 0.5 }, '42.5')).toBe(true)
    // The edge of the tolerance counts for a large answer too, where a float's rounding is larger.
    const big: Question = { ...base, kind: 'number', answer: 1000000, tolerance: 0.01 }
    expect(isRight(big, '1000000.01')).toBe(true)
    expect(isRight(big, '999999.99')).toBe(true)
    expect(isRight(big, '1000000.011')).toBe(false)
    expect(isRight({ ...base, kind: 'number', answer: 42, tolerance: 0 }, '42')).toBe(true)
  })

  // Founder ruling 2026-12-19. Before it "1,000" was read as 1 and as 1000, and was right for either.
  it('number: a reply with a comma is never right, whatever number it could stand for', () => {
    const n = (answer: number, tolerance = 0): Question => ({ ...base, kind: 'number', answer, tolerance })
    expect(isRight(n(1), '1,000')).toBe(false)
    expect(isRight(n(1000), '1,000')).toBe(false)
    expect(isRight(n(8.5), '8,500')).toBe(false)
    expect(isRight(n(8500), '8,500')).toBe(false)
    expect(isRight(n(4.4, 0.01), '4,400')).toBe(false)
    expect(isRight(n(2048), '2,048')).toBe(false)
    expect(isRight(n(2.048), '2,048')).toBe(false)
    expect(isRight(num, '0,1')).toBe(false)
    expect(isRight(n(-0.5), '-0,5')).toBe(false)
  })

  it('predict output: the output, as sameOutput compares it', () => {
    expect(isRight(out, '0.0\n')).toBe(true)
    expect(isRight(out, '0')).toBe(false)
  })

  it('order: the steps in the right order', () => {
    expect(isRight(order, ['one', 'two', 'three'])).toBe(true)
    expect(isRight(order, ['two', 'one', 'three'])).toBe(false)
    expect(isRight(order, ['one', 'two'])).toBe(false)
  })

  it('spot the mistake: the index of the wrong line', () => {
    expect(isRight(spot, 1)).toBe(true)
    expect(isRight(spot, 2)).toBe(false)
  })

  it('a reply of the wrong type is never right', () => {
    expect(isRight(mc, '1')).toBe(false)
    expect(isRight(order, 'one')).toBe(false)
    expect(isRight(num, 0.1)).toBe(false)
  })
})

describe('answerText', () => {
  it('says the answer in words for every kind', () => {
    expect(answerText(mc)).toBe('b')
    expect(answerText(num)).toBe('0.1, give or take 0.001')
    expect(answerText({ ...base, kind: 'number', answer: 7, tolerance: 0 })).toBe('7')
    expect(answerText(out)).toBe('0.0')
    expect(answerText(order)).toBe('1. one; 2. two; 3. three')
    expect(answerText(spot)).toBe('Line 2: y = x +')
  })
})

describe('shuffled', () => {
  const steps = ['a', 'b', 'c', 'd']

  it('is the same for the same seed, and holds the same items', () => {
    expect(shuffled('card-1', steps)).toEqual(shuffled('card-1', steps))
    expect([...shuffled('card-1', steps)].sort()).toEqual(steps)
  })

  it('is never already in order, for any seed', () => {
    for (let i = 0; i < 200; i++) expect(shuffled(`seed-${i}`, steps)).not.toEqual(steps)
    for (let i = 0; i < 50; i++) expect(shuffled(`two-${i}`, ['x', 'y'])).toEqual(['y', 'x'])
  })

  it('does not change its input, and leaves a single item alone', () => {
    const copy = [...steps]
    shuffled('s', steps)
    expect(steps).toEqual(copy)
    expect(shuffled('s', ['only'])).toEqual(['only'])
  })
})

// The learner's own answer in words, for the review of a practice test (docs/specs/practice-tests.md, "Taking it", item 8).
describe('replyText', () => {
  it('words the reply of each question kind as answerText words the answer', () => {
    expect(replyText(mc, 2)).toBe('c')
    expect(replyText(spot, 0)).toBe('Line 1: x = 1')
    expect(replyText(num, '  0.25 ')).toBe('0.25')
    expect(replyText(out, '\n0.1  \n')).toBe('0.1')
    expect(replyText(order, ['two', 'one', 'three'])).toBe('1. two; 2. one; 3. three')
  })

  it('says "No answer" for a reply that holds nothing: no choice, no text, only spaces', () => {
    expect(replyText(mc, null)).toBe('No answer')
    expect(replyText(spot, null)).toBe('No answer')
    expect(replyText(num, '')).toBe('No answer')
    expect(replyText(num, '   ')).toBe('No answer')
    expect(replyText(out, ' \n ')).toBe('No answer')
  })

  it('keeps words typed where a number was asked, for the review to show them', () => {
    expect(replyText(num, 'about a tenth')).toBe('about a tenth')
  })
})
