// Figures under a passage (docs/specs/figures.md, "Web"): a still figure is
// an image, never markup in the page; a vector plot is drawn by the app,
// moves with the keyboard and a pointer, and says what it shows.
import type { Deck, StillFigure, VectorPlot } from '@lelastslice/course-format/types'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeckPage } from './DeckPage'
import { Figure } from './Figure'
import { layout } from './vectors'

const HOME = { course: 'sample', episode: 'episode-2' }

const still: StillFigure = { kind: 'still', file: 'two-arrows.svg', alt: 'Two arrows from one corner.', caption: 'Two arrows, one direction.' }

const plot: VectorPlot = {
  kind: 'vectorPlot',
  alt: 'Arrow a stays put; drag arrow b.',
  caption: 'Drag the tip of b.',
  axes: { x: { label: 'Sample x', min: -1, max: 5 }, y: { label: 'Sample y', min: -1, max: 4 }, grid: 1 },
  vectors: [
    { id: 'a', label: 'a', x: 4, y: 1, colour: 'tomato', draggable: false },
    { id: 'b', label: 'b', x: 2, y: 3, colour: 'basil', draggable: true },
  ],
  readouts: [
    { kind: 'length', of: 'b' },
    { kind: 'angle', between: ['a', 'b'] },
    { kind: 'cosine', between: ['a', 'b'] },
    { kind: 'dot', between: ['a', 'b'] },
  ],
  arcs: [{ between: ['a', 'b'] }],
  snap: true,
}

/** The value shown beside a readout or vector name in the list under the plot. */
function shown(name: string): string {
  const items = within(screen.getByRole('list', { name: 'Readouts' })).getAllByRole('listitem')
  const item = items.find((li) => li.querySelector('.readout-name')?.textContent === name)
  if (!item) throw new Error(`no readout named ${name}`)
  return item.querySelector('.readout-value')!.textContent!
}

describe('a still figure', () => {
  it('is an image from the figure route, with its alt and its caption', () => {
    const { container } = render(<Figure figure={still} home={HOME} />)
    const img = screen.getByRole('img', { name: 'Two arrows from one corner.' })
    expect(img.tagName).toBe('IMG')
    expect(img).toHaveAttribute('src', '/api/courses/sample/episodes/episode-2/figures/two-arrows.svg')
    expect(screen.getByRole('figure', { name: 'Two arrows, one direction.' })).toContainElement(img)
    // The SVG's markup never enters the page.
    expect(container.querySelector('svg')).toBeNull()
  })

  it('loads when near the screen if asked to, and at once otherwise', () => {
    const { unmount } = render(<Figure figure={still} home={HOME} loading="lazy" />)
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'lazy')
    unmount()
    render(<Figure figure={still} home={HOME} />)
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'eager')
  })

  it('escapes the course and episode in its address', () => {
    render(<Figure figure={still} home={{ course: 'a b', episode: 'c/d' }} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', '/api/courses/a%20b/episodes/c%2Fd/figures/two-arrows.svg')
  })

  it('has no caption when it has none', () => {
    const { caption: _, ...bare } = still
    const { container } = render(<Figure figure={bare} home={HOME} />)
    expect(container.querySelector('figcaption')).toBeNull()
  })
})

describe('a vector plot', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const tip = () => screen.getByRole('slider', { name: 'Tip of b' })
  const live = () => screen.getByTestId('plot-said')

  it('is a group named by its alt, with its caption, and one control per draggable tip', () => {
    render(<Figure figure={plot} home={HOME} />)
    const group = screen.getByRole('group', { name: 'Arrow a stays put; drag arrow b.' })
    expect(screen.getByRole('figure', { name: 'Drag the tip of b.' })).toContainElement(group)
    expect(screen.getAllByRole('slider')).toEqual([tip()])
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 3')
    expect(tip()).toHaveAttribute('tabindex', '0')
    expect(screen.getByText(/^Drag the dot at the tip of b, or press Tab to reach it/)).toBeInTheDocument()
  })

  it('lists every tip and every readout as the episodes compute them', () => {
    render(<Figure figure={plot} home={HOME} />)
    expect(shown('a')).toBe('(4, 1)')
    expect(shown('b')).toBe('(2, 3)')
    expect(shown('Length of b')).toBe('3.61')
    expect(shown('Angle between a and b')).toBe('42.3 degrees')
    expect(shown('Cosine of the angle between a and b')).toBe('0.74')
    expect(shown('Dot product of a and b')).toBe('11')
  })

  it('moves a tip with the arrow keys, five steps with Shift, and stays inside the plot', () => {
    render(<Figure figure={plot} home={HOME} />)
    fireEvent.keyDown(tip(), { key: 'ArrowRight' })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 3')
    expect(shown('Dot product of a and b')).toBe('15')
    fireEvent.keyDown(tip(), { key: 'ArrowDown' })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 2')
    fireEvent.keyDown(tip(), { key: 'ArrowUp', shiftKey: true })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 4')
    fireEvent.keyDown(tip(), { key: 'ArrowLeft', shiftKey: true })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x -1, y 4')
  })

  it('leaves a key with Alt, Control or Command to the browser', () => {
    render(<Figure figure={plot} home={HOME} />)
    for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
      const e = fireEvent.keyDown(tip(), { key: 'ArrowRight', [mod]: true })
      expect(e).toBe(true) // not prevented
    }
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 3')
    expect(fireEvent.keyDown(tip(), { key: 'ArrowRight' })).toBe(false)
  })

  it('reads the readouts out once the tip has been still for half a second, not on every step', () => {
    render(<Figure figure={plot} home={HOME} />)
    expect(live()).toHaveAttribute('aria-live', 'polite')
    expect(live()).toHaveTextContent(/^$/)
    fireEvent.keyDown(tip(), { key: 'ArrowRight' })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.keyDown(tip(), { key: 'ArrowRight' })
    act(() => vi.advanceTimersByTime(300))
    expect(live()).toHaveTextContent(/^$/)
    act(() => vi.advanceTimersByTime(200))
    expect(live()).toHaveTextContent('b (4, 3). Length of b: 5. Angle between a and b: 22.8 degrees. Cosine of the angle between a and b: 0.922. Dot product of a and b: 19.')
  })

  it('says no angle and drops the arc when a tip reaches the origin', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    expect(container.querySelectorAll('.plot-arc')).toHaveLength(1)
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown']) fireEvent.keyDown(tip(), { key })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 0, y 0')
    expect(shown('Angle between a and b')).toBe('no angle')
    expect(shown('Cosine of the angle between a and b')).toBe('no angle')
    expect(shown('Length of b')).toBe('0')
    expect(container.querySelectorAll('.plot-arc')).toHaveLength(0)
    expect(container.textContent).not.toMatch(/NaN/)
  })

  it('follows a pointer that holds the tip, on whole numbers with snap, and lets go on release', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    const l = layout(plot.axes)
    const svg = container.querySelector('svg')!
    // Drawn at its view size, so a client point is a view point.
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: l.width, height: l.height, right: l.width, bottom: l.height, x: 0, y: 0, toJSON: () => ({}) })
    fireEvent.pointerDown(tip(), { button: 0, pointerId: 1, clientX: l.px(2), clientY: l.py(3) })
    expect(tip()).toHaveFocus()
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(4.2), clientY: l.py(1.9) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 4, y 2')
    expect(shown('Angle between a and b')).toBe('12.5 degrees')
    fireEvent.pointerUp(window, { pointerId: 1 })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(0), clientY: l.py(0) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 4, y 2')
  })

  /** Draw the plot at its view size, so a client point is a view point. */
  const atViewSize = (container: HTMLElement) => {
    const l = layout(plot.axes)
    container.querySelector('svg')!.getBoundingClientRect = () => ({ left: 0, top: 0, width: l.width, height: l.height, right: l.width, bottom: l.height, x: 0, y: 0, toJSON: () => ({}) })
    return l
  }

  it('does not jump when grabbed beside its centre', () => {
    const { container } = render(<Figure figure={{ ...plot, snap: false }} home={HOME} />)
    const l = atViewSize(container)
    // Grabbed 0.4 to the right of the tip, then moved by one whole unit up.
    fireEvent.pointerDown(tip(), { button: 0, pointerId: 1, clientX: l.px(2.4), clientY: l.py(3) })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(2.4), clientY: l.py(4) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 4')
  })

  it('follows only the pointer that grabbed the tip', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    const l = atViewSize(container)
    fireEvent.pointerDown(tip(), { button: 0, pointerId: 1, clientX: l.px(2), clientY: l.py(3) })
    fireEvent.pointerMove(window, { pointerId: 2, buttons: 1, clientX: l.px(4), clientY: l.py(1) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 3')
    fireEvent.pointerUp(window, { pointerId: 2 })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(3), clientY: l.py(3) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 3')
  })

  it('lets go when a move comes with no button held, as after a release the page never saw', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    const l = atViewSize(container)
    fireEvent.pointerDown(tip(), { button: 0, pointerId: 1, clientX: l.px(2), clientY: l.py(3) })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 0, clientX: l.px(4), clientY: l.py(1) })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(4), clientY: l.py(1) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 3')
  })

  it('ignores a right click', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    const l = atViewSize(container)
    fireEvent.pointerDown(tip(), { button: 2, pointerId: 1, clientX: l.px(2), clientY: l.py(3) })
    fireEvent.pointerMove(window, { pointerId: 1, buttons: 1, clientX: l.px(4), clientY: l.py(1) })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2, y 3')
  })

  it('without snap, moves by a tenth of the grid', () => {
    render(<Figure figure={{ ...plot, snap: false }} home={HOME} />)
    fireEvent.keyDown(tip(), { key: 'ArrowRight' })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2.1, y 3')
    fireEvent.keyDown(tip(), { key: 'ArrowRight', shiftKey: true })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 2.6, y 3')
  })

  it('without readouts or a draggable tip, still lists the tips and offers no control', () => {
    const fixed: VectorPlot = { ...plot, vectors: plot.vectors.map((v) => ({ ...v, draggable: false })), readouts: undefined, arcs: undefined }
    delete fixed.readouts
    delete fixed.arcs
    render(<Figure figure={fixed} home={HOME} />)
    expect(screen.queryAllByRole('slider')).toEqual([])
    expect(screen.queryByText(/^Drag the dot/)).toBeNull()
    expect(shown('b')).toBe('(2, 3)')
  })
})

describe('a figure on a flash card', () => {
  const deck: Deck = {
    cards: [
      { id: 'c1', kind: 'what', front: 'Which arrow is longer?', back: 'The tomato one.', facts: ['f1'], figure: still },
      { id: 'c2', kind: 'why', front: 'No figure here.', back: 'Plain.', facts: ['f1'] },
    ],
  }

  it('shows the figure with the card, front and back, and none on a card without one', () => {
    render(<DeckPage deck={deck} figures={HOME} />)
    const card = screen.getByRole('group', { name: /^Card 1 of 2/ })
    const img = within(card).getByRole('img', { name: still.alt })
    expect(img).toHaveAttribute('src', '/api/courses/sample/episodes/episode-2/figures/two-arrows.svg')
    expect(within(card).getByText(still.caption!)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Flip card' }))
    expect(within(screen.getByRole('group', { name: /back$/ })).getByRole('img', { name: still.alt })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next card' }))
    expect(document.querySelectorAll('.flash-card .figure')).toHaveLength(0)
  })

  it('keeps a moved plot where it is when the card flips', () => {
    render(<DeckPage deck={{ cards: [{ ...deck.cards[0]!, figure: plot } as Deck['cards'][number]] }} figures={HOME} />)
    const tip = () => screen.getByRole('slider', { name: 'Tip of b' })
    fireEvent.keyDown(tip(), { key: 'ArrowRight' })
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 3')
    fireEvent.click(screen.getByRole('button', { name: 'Flip card' }))
    expect(tip()).toHaveAttribute('aria-valuetext', 'x 3, y 3')
  })

  it('draws a vector plot on a card', () => {
    render(<DeckPage deck={{ cards: [{ ...deck.cards[0]!, figure: plot } as Deck['cards'][number]] }} figures={HOME} />)
    expect(screen.getAllByRole('slider')).toHaveLength(1)
  })
})
