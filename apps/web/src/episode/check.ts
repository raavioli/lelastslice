// Marking a practice check answer, as docs/specs/episode-pages.md,
// "Lecture page", defines it per question kind. Pure; nothing is stored.
import type { Question } from '@lelastslice/course-format/types'

/** A choice or line index, typed text, or steps in the learner's order. */
export type Reply = number | string | string[] | null

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i

/** A typed number, or null for anything that is not one plain decimal number. */
export function parseNumber(text: string): number | null {
  const t = text.trim()
  if (!NUMBER.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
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
