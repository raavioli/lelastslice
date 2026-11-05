import { describe, expect, it } from 'vitest'
import { current, deckReduce, left, startDeck, type DeckSession } from './deckSession'

const ids = ['a', 'b', 'c']
const run = (s: DeckSession, ...actions: Parameters<typeof deckReduce>[1][]) => actions.reduce(deckReduce, s)

describe('a deck session', () => {
  it('starts on the first card, front up, with nothing known', () => {
    const s = startDeck(ids)
    expect(current(s)).toBe('a')
    expect(s.flipped).toBe(false)
    expect(left(s)).toEqual(ids)
    expect(s.known).toEqual([])
  })

  it('flips and flips back; moving to another card shows its front', () => {
    const s = run(startDeck(ids), { type: 'flip' })
    expect(s.flipped).toBe(true)
    expect(run(s, { type: 'flip' }).flipped).toBe(false)
    const moved = run(s, { type: 'next' })
    expect([current(moved), moved.flipped]).toEqual(['b', false])
  })

  it('next and previous go round the cards left', () => {
    expect(current(run(startDeck(ids), { type: 'prev' }))).toBe('c')
    expect(current(run(startDeck(ids), { type: 'next' }, { type: 'next' }, { type: 'next' }))).toBe('a')
  })

  it('a known card leaves the round and the next card comes up', () => {
    const s = run(startDeck(ids), { type: 'next' }, { type: 'known' })
    expect(s.known).toEqual(['b'])
    expect(left(s)).toEqual(['a', 'c'])
    expect(current(s)).toBe('c')
    // The last card known: back round to the first left.
    const t = run(s, { type: 'known' })
    expect(current(t)).toBe('a')
  })

  it('review again keeps the card, counts it, and moves on', () => {
    const s = run(startDeck(ids), { type: 'again' })
    expect(left(s)).toEqual(ids)
    expect(s.again).toEqual(['a'])
    expect(current(s)).toBe('b')
    // Knowing it later takes it off the review list.
    const t = run(s, { type: 'prev' }, { type: 'known' })
    expect(t.again).toEqual([])
  })

  it('when every card is known nothing is current, and start again resets it', () => {
    const s = run(startDeck(ids), { type: 'known' }, { type: 'known' }, { type: 'known' })
    expect(left(s)).toEqual([])
    expect(current(s)).toBeNull()
    // Moving and flipping with nothing left change nothing.
    expect(run(s, { type: 'next' }, { type: 'flip' })).toEqual(s)
    const r = run(s, { type: 'restart' })
    expect(r).toEqual(startDeck(ids))
  })
})
