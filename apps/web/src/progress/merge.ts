// The conflict rule for episode progress (docs/specs/synced-progress.md):
// per field, a value beats none and the earlier of two values wins, so
// nothing is ever un set. Commutative, associative and idempotent, which is
// what lets devices push in any order, or twice, and still agree.

export type Part = 'lecture' | 'handout' | 'deck'
export type Times = { lectureDoneAt: string | null; handoutSeenAt: string | null; deckDoneAt: string | null }

export const FIELD: Record<Part, keyof Times> = { lecture: 'lectureDoneAt', handout: 'handoutSeenAt', deck: 'deckDoneAt' }
export const FIELDS: (keyof Times)[] = ['lectureDoneAt', 'handoutSeenAt', 'deckDoneAt']

/** A time as the server writes it (UTC, milliseconds); null for none or junk. */
export function normTime(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = Date.parse(v)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

const earliest = (a: string | null, b: string | null) => (a === null ? b : b === null ? a : Date.parse(a) <= Date.parse(b) ? a : b)

export function mergeTimes(a: Times, b: Times): Times {
  return {
    lectureDoneAt: earliest(a.lectureDoneAt, b.lectureDoneAt),
    handoutSeenAt: earliest(a.handoutSeenAt, b.handoutSeenAt),
    deckDoneAt: earliest(a.deckDoneAt, b.deckDoneAt),
  }
}

export const sameTimes = (a: Times, b: Times) => FIELDS.every((f) => a[f] === b[f])

/** The three times of a wire row, tolerant of missing fields. */
export function timesOf(row: unknown): Times {
  const r = (row ?? {}) as Record<string, unknown>
  return { lectureDoneAt: normTime(r.lectureDoneAt), handoutSeenAt: normTime(r.handoutSeenAt), deckDoneAt: normTime(r.deckDoneAt) }
}
