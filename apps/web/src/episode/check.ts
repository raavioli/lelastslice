// Marking a practice check answer, as docs/specs/episode-pages.md,
// "Practice page", defines it per question kind. Pure; nothing is stored.
import type { Question } from '@lelastslice/course-format/types'

/** A choice or line index, typed text, or steps in the learner's order. */
export type Reply = number | string | string[] | null

// One decimal number, with a point for the decimals. A comma is no part of a number here, as a decimal mark or
// between thousands: founder ruling 2026-12-19 (docs/specs/episode-pages.md, "Practice page", "Typing a number").
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i // rule: no-comma-in-a-number

/** What both pages say to a reply that holds a comma. */
export const COMMA_MESSAGE = 'Use a point for decimals, like 0.5, and no commas in big numbers, like 2048.'

/** Whether the typed text holds a comma: such a reply is refused, never read as a number. */
export const hasComma = (text: string): boolean => text.includes(',')

/**
 * The one number a typed text stands for, or null for text that is not one: a reply is never read two ways,
 * so the reader returns a single value and cannot hold a second reading.
 */
export function parseNumber(text: string): number | null {
  // U+2212, the minus sign a typographic keyboard types, is a minus.
  const t = text.trim().replace(/−/g, '-')
  if (!NUMBER.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/**
 * Whether a question has no answer yet: no choice picked, nothing typed, or text that is not a number where a
 * number was asked, which a reply with a comma is. An order question always has its steps in some order, so it
 * never is. The practice check says so instead of marking it, and the test page counts it as a blank: one rule
 * for both.
 */
export function isEmpty(q: Question, reply: Reply): boolean {
  if (q.kind === 'number') return parseNumber(typeof reply === 'string' ? reply : '') === null // rule: not-a-number-is-no-answer
  if (q.kind === 'predict-output') return typeof reply !== 'string' || reply.trim() === ''
  if (q.kind === 'order') return false
  return typeof reply !== 'number'
}

/** The lines of some output, without spaces at their ends or blank lines before and after. */
function lines(s: string): string[] {
  const all = s.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd())
  let from = 0
  let to = all.length
  while (from < to && all[from] === '') from++
  while (to > from && all[to - 1] === '') to--
  return all.slice(from, to)
}

/** Program output compared exactly, but for spaces at the end of a line and blank lines before and after. */
export function sameOutput(reply: string, answer: string): boolean {
  const a = lines(reply)
  const b = lines(answer)
  return a.length === b.length && a.every((l, i) => l === b[i])
}

// Room for the rounding of decimal fractions, so a reply exactly on the
// edge of the tolerance counts as within it. It grows with the size of the
// numbers, as a float's rounding does.
const slack = (a: number, b: number) => 4 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b))

export function isRight(q: Question, reply: Reply): boolean {
  switch (q.kind) {
    case 'multiple-choice':
    case 'spot-the-mistake':
      return typeof reply === 'number' && reply === q.answer
    case 'number': {
      const n = typeof reply === 'string' ? parseNumber(reply) : null
      return n !== null && Math.abs(n - q.answer) <= q.tolerance + slack(n, q.answer)
    }
    case 'predict-output':
      return typeof reply === 'string' && sameOutput(reply, q.answer)
    case 'order':
      return Array.isArray(reply) && reply.length === q.answer.length && reply.every((s, i) => s === q.answer[i])
  }
}

/** The right answer in words, for "Show the answer". */
export function answerText(q: Question): string {
  switch (q.kind) {
    case 'multiple-choice':
      return q.choices[q.answer] ?? String(q.answer)
    case 'number':
      return q.tolerance > 0 ? `${q.answer}, give or take ${q.tolerance}` : String(q.answer)
    case 'predict-output':
      return q.answer
    case 'order':
      return q.answer.map((s, i) => `${i + 1}. ${s}`).join('; ')
    case 'spot-the-mistake':
      return `Line ${q.answer + 1}: ${q.lines[q.answer] ?? ''}`
  }
}

/** The learner's own reply in words, as answerText words the answer; "No answer" for a reply that holds nothing. */
export function replyText(q: Question, reply: Reply): string {
  const none = 'No answer'
  switch (q.kind) {
    case 'multiple-choice':
      return typeof reply === 'number' ? (q.choices[reply] ?? String(reply)) : none
    case 'spot-the-mistake':
      return typeof reply === 'number' ? `Line ${reply + 1}: ${q.lines[reply] ?? ''}` : none
    case 'number':
      return typeof reply === 'string' && reply.trim() !== '' ? reply.trim() : none
    case 'predict-output': {
      const text = typeof reply === 'string' ? lines(reply).join('\n') : ''
      return text.trim() !== '' ? text : none
    }
    case 'order':
      return Array.isArray(reply) ? reply.map((s, i) => `${i + 1}. ${s}`).join('; ') : none
  }
}

// A small seeded generator (mulberry32) and a string hash to seed it, so a
// shuffle is the same on every visit.
function seedOf(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function generator(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The items shuffled the same way for the same seed, and never in their given order (two or more items). */
export function shuffled<T>(seed: string, items: readonly T[]): T[] {
  const out = [...items]
  const next = generator(seedOf(seed))
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  // Already in order: turn it once, which moves every item.
  if (out.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift()!)
  return out
}
