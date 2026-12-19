// Scoring a practice test on the learner's device (docs/specs/practice-tests.md,
// "Taking it"): the grading is the practice check's (episode/check.ts). Pure.
import type { TestQuestion } from '@lelastslice/course-format/types'
import { hasComma, isEmpty, isRight, shuffled, type Reply } from '../episode/check'

/** The learner's replies, by question id. */
export type Replies = Record<string, Reply>

/** The replies a test starts with: nothing picked, nothing typed, and the steps of an order question shuffled. */
export function firstReplies(questions: readonly TestQuestion[], seed: string): Replies {
  const out: Replies = {}
  for (const q of questions) out[q.id] = q.kind === 'order' ? shuffled(`${seed}:${q.id}`, q.answer) : q.kind === 'number' || q.kind === 'predict-output' ? '' : null
  return out
}

/**
 * Whether a question has no answer: no choice picked, nothing typed, or text that is not a number where a number
 * was asked (a reply with a comma is such text), exactly as the practice check has it (episode/check.ts, isEmpty).
 * An order question always has its steps in some order, so it never is.
 */
export function isBlank(q: TestQuestion, reply: Reply | undefined): boolean {
  if (q.kind === 'order') return false // rule: order-is-never-blank
  return isEmpty(q, reply ?? null) // rule: blank-is-the-practice-checks-empty
}

/**
 * Why a number box that holds text is a blank all the same: its text has a comma, which is refused whatever else it
 * holds, or it is words, any other text that is not a number. Null for an empty box, a number and every other kind.
 */
export function unread(q: TestQuestion, reply: Reply | undefined): 'comma' | 'words' | null {
  if (q.kind !== 'number' || typeof reply !== 'string' || reply.trim() === '' || !isBlank(q, reply)) return null
  return hasComma(reply) ? 'comma' : 'words' // rule: comma-has-its-own-refusal
}

/** How many of the questions have an answer. */
export const answered = (questions: readonly TestQuestion[], replies: Replies): number => questions.filter((q) => !isBlank(q, replies[q.id])).length

export type Scored = { number: number; q: TestQuestion; reply: Reply; blank: boolean; right: boolean }
export type Score = { right: number; total: number; items: Scored[] }

/** The score and, for the review, every question with its reply: a blank is a miss. */
export function score(questions: readonly TestQuestion[], replies: Replies): Score {
  const items = questions.map((q, i): Scored => {
    const reply = replies[q.id] ?? null
    const blank = isBlank(q, reply)
    return { number: i + 1, q, reply, blank, right: !blank && isRight(q, reply) } // rule: blank-is-a-miss
  })
  return { right: items.filter((i) => i.right).length, total: items.length, items }
}

function fits(q: TestQuestion, r: Reply | undefined): r is Reply {
  if (r === undefined) return false
  if (q.kind === 'order') return Array.isArray(r) && r.length === q.answer.length && [...r].sort().join('\n') === [...q.answer].sort().join('\n')
  if (q.kind === 'number' || q.kind === 'predict-output') return typeof r === 'string'
  return r === null || (typeof r === 'number' && Number.isInteger(r) && r >= 0 && r < (q.kind === 'multiple-choice' ? q.choices : q.lines).length)
}

/** The replies of a test that was kept: each kept reply that fits its question, over the replies the test starts with. */
export function heldReplies(questions: readonly TestQuestion[], seed: string, kept: Replies): Replies {
  const out = firstReplies(questions, seed)
  for (const q of questions) {
    const r = kept[q.id]
    if (fits(q, r)) out[q.id] = r // rule: kept-reply-must-fit
  }
  return out
}
