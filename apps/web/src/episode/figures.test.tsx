// Figures under a passage (docs/specs/figures.md, "Web"): a still figure is
// an image, never markup in the page; a vector plot is drawn by the app,
// moves with the keyboard and a pointer, and says what it shows; a function
// plot is one still image with a legend and each marked point as text.
import type { Deck, FunctionPlot, StillFigure, VectorPlot } from '@lelastslice/course-format/types'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeckPage } from './DeckPage'
import { Figure } from './Figure'
import { TICK_FONT, curvePaths, plotFrame } from './functions'
import { COLOUR } from './plotPaper'
import { layout } from './vectors'

const pathOf = (pts: [number, number][]) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')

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

const fnPlot: FunctionPlot = {
  kind: 'functionPlot',
  alt: 'Sample function plot: a curve that climbs faster and faster, and a dashed straight line that touches it at one point.',
  caption: 'Sample curve and sample line.',
  axes: {
    x: { label: 'x', min: 0, max: 4, grid: 1 },
    y: { label: 'y', min: 0, max: 16, grid: 4 },
  },
  functions: [
    { id: 'curve', label: 'x squared', expr: 'x^2', colour: 'tomato', dashed: false },
    { id: 'line', label: '4 times x, less 4', expr: '4*x - 4', colour: 'basil', dashed: true },
  ],
  points: [{ label: 'P', on: 'curve', x: 2 }],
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

  it('offers a Larger button, pressed or not, that sets the class figure-large and is left out of print', async () => {
    const user = userEvent.setup()
    render(<Figure figure={still} home={HOME} />)
    const figure = screen.getByRole('figure', { name: 'Two arrows, one direction.' })
    const larger = within(figure).getByRole('button', { name: 'Larger' })
    expect(larger).toHaveAttribute('aria-pressed', 'false')
    expect(larger).toHaveClass('no-print')
    expect(figure).not.toHaveClass('figure-large')
    await user.click(larger)
    expect(larger).toHaveAttribute('aria-pressed', 'true')
    expect(figure).toHaveClass('figure-large') // rule: larger-sets-figure-large
    await user.click(larger)
    expect(larger).toHaveAttribute('aria-pressed', 'false')
    expect(figure).not.toHaveClass('figure-large')
  })

  it('describes its Larger button by the caption of its figure, and leaves a caption-less figure with none', () => {
    render(<Figure figure={still} home={HOME} />)
    const larger = screen.getByRole('button', { name: 'Larger' })
    expect(larger).toHaveAccessibleName('Larger')
    expect(larger).toHaveAccessibleDescription('Two arrows, one direction.') // rule: larger-described-by-caption
    cleanup()
    const { caption: _, ...bare } = still
    render(<Figure figure={bare} home={HOME} />)
    expect(screen.getByRole('button', { name: 'Larger' })).not.toHaveAttribute('aria-describedby')
  })

  it('puts only the picture in the box that scrolls once it is larger, and that box is a named keyboard stop', async () => {
    const user = userEvent.setup()
    const { container } = render(<Figure figure={still} home={HOME} />)
    const figure = screen.getByRole('figure', { name: 'Two arrows, one direction.' })
    const box = container.querySelector('.figure-scroll')!
    expect(box.contains(screen.getByRole('img'))).toBe(true)
    expect(box.contains(within(figure).getByRole('button', { name: 'Larger' }))).toBe(false)
    expect(box.contains(container.querySelector('figcaption'))).toBe(false)
    expect(box).not.toHaveAttribute('tabindex')
    await user.click(within(figure).getByRole('button', { name: 'Larger' }))
    expect(box).toHaveAttribute('tabindex', '0') // rule: larger-picture-box-is-a-keyboard-stop
    expect(within(figure).getByRole('group', { name: `Larger picture: ${still.caption}` })).toBe(box) // rule: larger-box-named-by-its-figure
  })

  it('names the box of a larger picture by its alt text where the figure has no caption, so two enlarged figures differ', async () => {
    const user = userEvent.setup()
    const { caption: _, ...bare } = still
    render(<Figure figure={bare} home={HOME} />)
    await user.click(screen.getByRole('button', { name: 'Larger' }))
    expect(screen.getByRole('group', { name: `Larger picture: ${bare.alt}` })).toHaveAttribute('tabindex', '0')
  })

  it('names the box by its alt text when the caption is empty, not "Larger picture: " alone', async () => {
    const user = userEvent.setup()
    render(<Figure figure={{ ...still, caption: '' }} home={HOME} />)
    await user.click(screen.getByRole('button', { name: 'Larger' }))
    expect(screen.getByRole('group', { name: `Larger picture: ${still.alt}` })).toHaveAttribute('tabindex', '0') // rule: larger-box-name-falls-back-on-empty-caption
  })

  it('has no Larger button on a plot, which is drawn at any width', () => {
    render(<Figure figure={fnPlot} home={HOME} />)
    expect(screen.queryByRole('button', { name: 'Larger' })).toBeNull()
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

describe('a function plot', () => {
  it('is one image named by its alt, with its caption, and no tab stop', () => {
    const { container } = render(<Figure figure={fnPlot} home={HOME} />)
    const img = screen.getByRole('img', { name: fnPlot.alt })
    expect(screen.getAllByRole('img')).toEqual([img])
    expect(screen.getByRole('figure', { name: fnPlot.caption! })).toContainElement(img)
    expect(screen.queryByRole('slider')).toBeNull()
    expect(container.querySelector('[tabindex]')).toBeNull()
    // The drawing inside is hidden, so the image is the one named thing.
    expect(img.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })

  it('lists each function in a legend and each point as text', () => {
    render(<Figure figure={fnPlot} home={HOME} />)
    const legend = screen.getByRole('list', { name: 'Legend' })
    expect(legend).toHaveTextContent('x squared')
    expect(legend).toHaveTextContent('4 times x, less 4 (dashed)')
    const point = within(legend)
      .getAllByRole('listitem')
      .find((li) => li.querySelector('.readout-name')?.textContent === 'P')
    expect(point).toBeTruthy()
    expect(point!.querySelector('.readout-value')).toHaveTextContent('x 2, y 4')
  })

  it("draws one path per piece, in the function's colour, dashed when asked", () => {
    const { container } = render(<Figure figure={fnPlot} home={HOME} />)
    const paths = [...container.querySelectorAll('svg path.plot-curve')]
    expect(paths).toHaveLength(2)
    const curve = paths.find((p) => (p.parentElement as HTMLElement | null)?.style.color === COLOUR.tomato)
    const line = paths.find((p) => (p.parentElement as HTMLElement | null)?.style.color === COLOUR.basil)
    expect(curve).toBeTruthy()
    expect(line).toBeTruthy()
    expect(curve).not.toHaveAttribute('stroke-dasharray')
    expect(line).toHaveAttribute('stroke-dasharray', '8 6')
    expect(curve).toHaveAttribute('stroke', 'currentColor')
    expect(line).toHaveAttribute('stroke', 'currentColor')
  })

  it('draws each curve path equal to curvePaths, without jitter', () => {
    const { container } = render(<Figure figure={fnPlot} home={HOME} />)
    const frame = plotFrame(fnPlot.axes.x, fnPlot.axes.y)
    for (const fn of fnPlot.functions) {
      const pieces = curvePaths(fn.expr, frame, fnPlot.axes.x).filter((p) => p.points.length > 0)
      const paths = [...container.querySelectorAll('svg path.plot-curve')].filter(
        (p) => (p.parentElement as HTMLElement).style.color === COLOUR[fn.colour],
      )
      expect(paths).toHaveLength(pieces.length)
      pieces.forEach((piece, i) => {
        expect(paths[i]).toHaveAttribute('d', pathOf(piece.points))
      })
    }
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

  it('draws a function plot on a card', () => {
    render(<DeckPage deck={{ cards: [{ ...deck.cards[0]!, figure: fnPlot } as Deck['cards'][number]] }} figures={HOME} />)
    expect(screen.getByRole('img', { name: fnPlot.alt })).toBeInTheDocument()
  })
})

// Tick numbers take their size from TICK_FONT on every plot kind; a CSS size alone once left the vector plot unsized.
describe('tick numbers have one size, TICK_FONT', () => {
  it('a vector plot draws every tick number at TICK_FONT', () => {
    const { container } = render(<Figure figure={plot} home={HOME} />)
    const ticks = [...container.querySelectorAll('.plot-tick')]
    expect(ticks.length).toBeGreaterThan(0)
    for (const t of ticks) expect(t).toHaveAttribute('font-size', String(TICK_FONT))
  })
})
