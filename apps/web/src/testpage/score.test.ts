// Scoring a practice test (docs/specs/practice-tests.md, "Taking it", items 5, 7 and 8).
import type { TestQuestion } from '@lelastslice/course-format/types'
import { describe, expect, it } from 'vitest'
import { shuffled } from '../episode/check'
import { answered, firstReplies, heldReplies, isBlank, score, unread } from './score'

const base = { prompt: 'P', fact: 'f' }
const mc: TestQuestion = { ...base, id: 'mc', kind: 'multiple-choice', choices: ['a', 'b', 'c'], answer: 1, episode: 'e1' }
const spot: TestQuestion = { ...base, id: 'spot', kind: 'spot-the-mistake', lines: ['x', 'y'], answer: 0, episode: 'e1' }
const num: TestQuestion = { ...base, id: 'num', kind: 'number', answer: 7, tolerance: 0, episode: 'e2' }
const out: TestQuestion = { ...base, id: 'out', kind: 'predict-output', code: { language: 'text', source: 's' }, answer: 'hello', episode: 'e2' }
const order: TestQuestion = { ...base, id: 'order', kind: 'order', answer: ['one', 'two', 'three'], episode: 'e3' }
const ALL = [mc, spot, num, out, order]

describe('the replies a test starts with', () => {
  it('are blank for every kind but an order question, whose steps start shuffled and never in the right order', () => {
    const start = firstReplies(ALL, 'seed')
    expect(start.mc).toBeNull()
    expect(start.spot).toBeNull()
    expect(start.num).toBe('')
    expect(start.out).toBe('')
    expect([...(start.order as string[])].sort()).toEqual([...order.answer].sort())
    expect(start.order).not.toEqual(order.answer)
    expect(start.order).toEqual(shuffled('seed:order', order.answer))
  })
})

describe('a blank', () => {
  it('is a choice not picked, nothing typed but spaces, or text that is not a number where a number was asked', () => {
    expect(isBlank(mc, null)).toBe(true)
    expect(isBlank(spot, null)).toBe(true)
    expect(isBlank(num, '')).toBe(true)
    expect(isBlank(num, '  ')).toBe(true)
    expect(isBlank(out, '\n ')).toBe(true)
    expect(isBlank(mc, 0)).toBe(false)
    // As the practice check has it (episode/check.ts, isEmpty): the two never disagree.
    expect(isBlank(num, 'abc')).toBe(true)
    expect(isBlank(num, '1/2')).toBe(true)
    expect(isBlank(num, '7')).toBe(false)
    expect(isBlank(num, '7.0')).toBe(false)
    // A reply with a comma is refused, so blank (founder ruling 2026-12-19).
    expect(isBlank(num, '7,0')).toBe(true)
    expect(isBlank(num, '7,000')).toBe(true)
    expect(isBlank(num, undefined)).toBe(true)
    expect(isBlank(out, 'x')).toBe(false)
  })

  it('is never an order question: untouched, it counts as answered', () => {
    const start = firstReplies(ALL, 'seed')
    expect(isBlank(order, start.order!)).toBe(false)
    expect(answered(ALL, start)).toBe(1)
    expect(answered(ALL, { ...start, mc: 2, num: '7' })).toBe(3)
  })
})

describe('a number box that holds text which is not read', () => {
  it('is refused for its comma, or for its words, and for neither when it is empty, a number or another kind', () => {
    expect(unread(num, '7,5')).toBe('comma')
    expect(unread(num, '2,048')).toBe('comma')
    expect(unread(num, '7,5 slices')).toBe('comma')
    expect(unread(num, '7 slices')).toBe('words')
    expect(unread(num, '-')).toBe('words')
    expect(unread(num, '')).toBeNull()
    expect(unread(num, '  ')).toBeNull()
    expect(unread(num, undefined)).toBeNull()
    expect(unread(num, '7')).toBeNull()
    expect(unread(out, 'a, b')).toBeNull()
  })
})

describe('the score', () => {
  it('counts text that is not a number as a blank, so a miss, and keeps the text for the review', () => {
    const s = score([num], { num: '7 slices' })
    expect(s.right).toBe(0)
    expect(s.items[0]).toMatchObject({ blank: true, right: false, reply: '7 slices' })
  })

  it('never counts a reply with a comma right, as the practice check does not: it is a blank, kept for the review', () => {
    const cases: [number, number, string][] = [[1, 0, '1,000'], [8.5, 0, '8,500'], [4.4, 0.01, '4,400'], [2048, 0, '2,048'], [-0.5, 0, '-0,5']]
    for (const [answer, tolerance, reply] of cases) {
      const s = score([{ ...num, answer, tolerance }], { num: reply })
      expect(s.right, reply).toBe(0)
      expect(s.items[0], reply).toMatchObject({ blank: true, right: false, reply })
    }
    expect(score([{ ...num, answer: -0.5, tolerance: 0 }], { num: '-0.5' }).right).toBe(1)
    expect(score([{ ...num, answer: -0.5, tolerance: 0 }], { num: '\u22120.5' }).right).toBe(1)
  })

  it('counts the right answers of every kind', () => {
    const s = score(ALL, { mc: 1, spot: 0, num: '7', out: 'hello', order: ['one', 'two', 'three'] })
    expect(s.right).toBe(5)
    expect(s.total).toBe(5)
    expect(s.items.every((i) => i.right && !i.blank)).toBe(true)
  })

  it('counts a blank as a miss, and says it was blank', () => {
    const s = score(ALL, firstReplies(ALL, 'seed'))
    expect(s.right).toBe(0)
    expect(s.items.map((i) => i.blank)).toEqual([true, true, true, true, false])
    expect(s.items.every((i) => !i.right)).toBe(true)
  })

  it('counts a blank as a miss even where the grader would pass it: an output that is only a blank line', () => {
    const nothing: TestQuestion = { ...out, id: 'nothing', answer: '\n' }
    const s = score([nothing], { nothing: '' })
    expect(s.items[0]!.blank).toBe(true)
    expect(s.right).toBe(0)
  })

  it('counts a question with no reply held at all as a blank miss', () => {
    const s = score([mc, num], {})
    expect(s.right).toBe(0)
    expect(s.items.map((i) => i.blank)).toEqual([true, true])
  })

  it('gives every item its number, its question and its reply, so a miss carries the episode it comes from', () => {
    const s = score(ALL, { mc: 0, spot: 0, num: '8', out: 'hello', order: ['two', 'one', 'three'] })
    expect(s.right).toBe(2)
    expect(s.items.map((i) => i.number)).toEqual([1, 2, 3, 4, 5])
    const misses = s.items.filter((i) => !i.right)
    expect(misses.map((i) => i.q.id)).toEqual(['mc', 'num', 'order'])
    expect(misses.map((i) => i.q.episode)).toEqual(['e1', 'e2', 'e3'])
    expect(misses[1]!.reply).toBe('8')
  })
})

describe('the replies held for a test that was kept', () => {
  it('are the kept ones over the starting ones, question by question', () => {
    const held = heldReplies(ALL, 'seed', { mc: 2, num: '7', order: ['three', 'two', 'one'] })
    expect(held).toEqual({ mc: 2, spot: null, num: '7', out: '', order: ['three', 'two', 'one'] })
  })

  it('drops a kept reply that does not fit its question, and one for a question not in the test', () => {
    const start = firstReplies(ALL, 'seed')
    const held = heldReplies(ALL, 'seed', { mc: 'b', spot: 9, num: 7, out: ['x'], order: ['one', 'two'], gone: 1 })
    expect(held).toEqual(start)
    // Steps that are not the question's own steps would break the list.
    expect(heldReplies(ALL, 'seed', { order: ['one', 'two', 'four'] }).order).toEqual(start.order)
    expect(heldReplies(ALL, 'seed', { order: ['one', 'one', 'two'] }).order).toEqual(start.order)
  })
})
