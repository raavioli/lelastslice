// One sitting with a deck: which card is up, which side shows, and which
// cards the learner knew. Kept only while the page is open; card reviews are
// stored from slice 4 (docs/specs/episode-pages.md, "Deck page").

export type DeckSession = {
  ids: string[] // every card, in deck order
  known: string[] // out of this round
  again: string[] // to review again, still in the round
  at: number // index into the cards left
  flipped: boolean
}

export type DeckAction = { type: 'flip' | 'next' | 'prev' | 'known' | 'again' | 'restart' }

export const startDeck = (ids: string[]): DeckSession => ({ ids, known: [], again: [], at: 0, flipped: false })

/** The cards still in the round, in deck order. */
export const left = (s: DeckSession) => s.ids.filter((id) => !s.known.includes(id))

/** The card up now, or null once every card is known. */
export const current = (s: DeckSession): string | null => left(s)[s.at] ?? null

export function deckReduce(s: DeckSession, a: DeckAction): DeckSession {
  if (a.type === 'restart') return startDeck(s.ids)
  const now = left(s)
  const id = now[s.at]
  if (id === undefined) return s
  const n = now.length
  switch (a.type) {
    case 'flip':
      return { ...s, flipped: !s.flipped }
    case 'next':
      return { ...s, at: (s.at + 1) % n, flipped: false }
    case 'prev':
      return { ...s, at: (s.at - 1 + n) % n, flipped: false }
    case 'known': {
      const rest = n - 1
      // The cards after this one shift down, so the same index is the next card.
      return { ...s, known: [...s.known, id], again: s.again.filter((x) => x !== id), at: rest === 0 ? 0 : s.at % rest, flipped: false }
    }
    case 'again':
      return { ...s, again: s.again.includes(id) ? s.again : [...s.again, id], at: (s.at + 1) % n, flipped: false }
  }
}
