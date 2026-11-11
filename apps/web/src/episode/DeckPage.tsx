// The flash cards: one card at a time, flipped with a button or Space and
// Enter, moved with the arrows; known cards leave the round. Nothing is stored
// (docs/specs/episode-pages.md, "Deck page").
import type { Card, Deck } from '@lelastslice/course-format/types'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../design'
import { shuffled } from './check'
import { current, deckReduce, left, startDeck, type DeckAction, type DeckSession } from './deckSession'
import type { FigureHome } from './api'
import { Figure } from './Figure'
import { OrderList } from './OrderList'

const KIND: Record<Card['kind'], string> = { what: 'What', why: 'Why', order: 'Put in order', 'spot-the-mistake': 'Spot the mistake' }

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function DeckPage({ deck, figures }: { deck: Deck; figures: FigureHome }) {
  const byId = new Map(deck.cards.map((c) => [c.id, c]))
  const [s, setS] = useState<DeckSession>(() => startDeck(deck.cards.map((c) => c.id)))
  const [orders, setOrders] = useState<Record<string, string[]>>({})
  const [said, setSaid] = useState('')
  const cardEl = useRef<HTMLDivElement>(null)
  const doneEl = useRef<HTMLParagraphElement>(null)
  // When the card and its buttons go (the last card known) or come back (start again), focus follows.
  const refocus = useRef<'card' | 'done' | null>(null)
  useEffect(() => {
    const to = refocus.current
    refocus.current = null
    if (to) (to === 'card' ? cardEl : doneEl).current?.focus()
  })

  const orderOf = (c: Card & { kind: 'order' }) => orders[c.id] ?? shuffled(c.id, c.steps)
  const backText = (c: Card) => (c.kind === 'order' ? (same(orderOf(c), c.steps) ? 'Your order matches.' : 'Your order is different.') : c.back)

  const go = (a: DeckAction) => {
    const next = deckReduce(s, a)
    setS(next)
    if (a.type === 'restart') refocus.current = 'card'
    else if (current(next) === null) refocus.current = 'done'
    const id = current(next)
    const c = id ? byId.get(id) : undefined
    if (!c) setSaid(a.type === 'restart' ? '' : 'That was the last card. Every card is known.')
    else if (a.type === 'flip') setSaid(next.flipped ? `Back: ${backText(c)}` : `Front: ${c.front}`)
    else setSaid(`Card ${next.at + 1} of ${left(next).length}: ${c.front}`)
  }

  const onKey = (e: KeyboardEvent) => {
    // Keys meant for a control inside the card (an order step's buttons) stay there.
    if (e.target !== e.currentTarget) return
    // A key with a modifier is the browser's or the reader's; a held key would flip or skip again and again.
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    const a: DeckAction['type'] | null = e.key === ' ' || e.key === 'Enter' ? 'flip' : e.key === 'ArrowRight' ? 'next' : e.key === 'ArrowLeft' ? 'prev' : null
    if (!a) return
    e.preventDefault()
    go({ type: a })
  }

  const id = current(s)
  const c = id ? byId.get(id) : undefined
  const n = left(s).length
  return (
    <div className="deck">
      <p className="deck-count">{`${n} left, ${s.known.length} known, ${s.again.length} to review again`}</p>
      {c ? (
        <>
          <div
            ref={cardEl}
            className={`flash-card paper${s.flipped ? ' flash-card-back' : ''}`}
            role="group"
            aria-roledescription="flash card"
            aria-label={`Card ${s.at + 1} of ${n}, ${s.flipped ? 'back' : 'front'}`}
            tabIndex={0}
            onKeyDown={onKey}
          >
            {/* A fresh key per side and card replays the turn over animation. */}
            <div key={`${c.id}:${s.flipped}`} className="card-face">
              <p className="card-top">
                <span className="card-kind">{KIND[c.kind]}</span>
                <span className="card-side">{s.flipped ? 'Back' : 'Front'}</span>
              </p>
              <p className="card-text">{c.front}</p>
              {c.kind === 'order' &&
                (s.flipped ? (
                  <>
                    <p className="card-verdict">{backText(c)}</p>
                    <ol className="card-steps" aria-label="The right order">
                      {c.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <OrderList label="Steps, in your order" steps={orderOf(c)} onChange={(next) => setOrders((o) => ({ ...o, [c.id]: next }))} />
                ))}
              {c.kind !== 'order' && s.flipped && <p className="card-text card-back">{c.back}</p>}
            </div>
            {/* Outside the keyed face, so a plot the learner moved stays put when the card flips. */}
            {c.figure && <Figure key={c.id} figure={c.figure} home={figures} />}
          </div>
          <p className="deck-where">{`Card ${s.at + 1} of ${n}`}</p>
          <div className="deck-moves">
            <Button onClick={() => go({ type: 'prev' })}>Previous card</Button>
            <Button primary aria-pressed={s.flipped} onClick={() => go({ type: 'flip' })}>
              Flip card
            </Button>
            <Button onClick={() => go({ type: 'next' })}>Next card</Button>
          </div>
          <div className="deck-marks">
            <Button onClick={() => go({ type: 'known' })}>I knew it</Button>
            <Button onClick={() => go({ type: 'again' })}>Review again</Button>
          </div>
          <p className="deck-hint">With the card focused, Space or Enter flips it and the arrow keys move between cards.</p>
        </>
      ) : (
        <div className="deck-done paper">
          <p ref={doneEl} tabIndex={-1}>
            Every card is known.
          </p>
          <Button
            onClick={() => {
              go({ type: 'restart' })
              setOrders({})
            }}
          >
            Start again
          </Button>
        </div>
      )}
      <p className="sr-only" aria-live="polite" data-testid="deck-said">
        {said}
      </p>
    </div>
  )
}
