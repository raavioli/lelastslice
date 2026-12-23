import { describe, expect, it } from 'vitest'
import { beatOfHash, beatSlug, firstBelow, keyTurn, SWIPE_MAX_MS, SWIPE_MIN_PX, swipeTurn, turn } from './lecturePaging'

const TITLES = ['Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next']
const SLUGS = ['cold-open', 'the-trick', 'what-this-really-is', 'formula-beside-code', 'the-catch', 'next']

describe('beat addresses', () => {
  it('turns a title into a lower case slug with dashes', () => {
    expect(TITLES.map(beatSlug)).toEqual(SLUGS)
  })

  it.each(SLUGS.map((s, i) => [s, i] as const))('reads #%s as beat %i', (slug, i) => {
    expect(beatOfHash(`#${slug}`, TITLES)).toBe(i)
  })

  it('is null for an unknown, empty or missing #', () => {
    for (const h of ['#nope', '#', '', '#The-Trick', '#the-trick-']) expect(beatOfHash(h, TITLES), h).toBeNull()
  })
})

describe('edges (LLS-167 review)', () => {
  it('reads no beat from an empty # or from a title whose slug is empty', () => {
    expect(beatOfHash('#', ['!!!', ...TITLES])).toBeNull()
    expect(beatOfHash('', ['!!!', ...TITLES])).toBeNull()
  })

  it('names the first beat for no measures, and stays on the first page for no pages', () => {
    expect(firstBelow([], 0)).toBe(0)
    expect(turn(0, 1, 0)).toBe(0)
    expect(turn(3, -1, 0)).toBe(0)
  })
})

describe('turn', () => {
  it('moves one page and stops at both ends', () => {
    expect(turn(2, 1, 6)).toBe(3)
    expect(turn(2, -1, 6)).toBe(1)
    expect(turn(0, -1, 6)).toBe(0) // rule: turn-stops-at-the-ends
    expect(turn(5, 1, 6)).toBe(5)
  })
})

const el = (html: string) => {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild!
}
const key = (over: Partial<Parameters<typeof keyTurn>[0]> = {}) => ({ key: 'ArrowRight', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false, target: el('<div class="win"><p>x</p></div>').firstElementChild, ...over })

describe('the key rule', () => {
  it('turns forward on right and back on left', () => {
    expect(keyTurn(key())).toBe(1)
    expect(keyTurn(key({ key: 'ArrowLeft' }))).toBe(-1)
  })

  it('turns nothing for another key', () => {
    for (const k of ['ArrowUp', 'ArrowDown', 'a', 'Enter']) expect(keyTurn(key({ key: k })), k).toBe(0)
  })

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)('turns nothing with %s held', (m) => {
    expect(keyTurn(key({ [m]: true }))).toBe(0) // rule: arrows-stay-with-their-owner
  })

  it('turns nothing once something else has taken the key', () => {
    expect(keyTurn(key({ defaultPrevented: true }))).toBe(0)
  })

  // Fixtures written out by hand, not derived from KEY_SKIP: dropping a selector from it must fail here.
  it.each([
    ['a text field', '<input>'],
    ['a text area', '<textarea></textarea>'],
    ['a select', '<select></select>'],
    ['the video', '<video></video>'],
    ['a code block', '<pre></pre>'],
    ['a formula', '<div class="formula"></div>'],
    ['a plot tip', '<div class="plot-tip"></div>'],
    ['a larger figure', '<div class="figure figure-still figure-large"></div>'],
  ])('turns nothing from inside %s', (_name, markup) => {
    const owner = el(`<div class="win">${markup}</div>`).firstElementChild!
    expect(keyTurn(key({ target: owner }))).toBe(0)
    if (owner.matches('input, textarea, select')) return
    owner.innerHTML = '<span>x</span>'
    expect(keyTurn(key({ target: owner.firstElementChild }))).toBe(0)
  })

  it('turns from a plain paragraph and a button (the fixtures above are what stops it, not the rule being off)', () => {
    expect(keyTurn(key({ target: el('<div class="win"><p>x</p></div>').firstElementChild }))).toBe(1)
    expect(keyTurn(key({ target: el('<div class="win"><button>x</button></div>').firstElementChild }))).toBe(1)
  })

  it('turns nothing when the key started outside the lecture\'s own window', () => {
    const win = el('<div class="win"></div>')
    const other = el('<div class="win"><p>y</p></div>').firstElementChild!
    expect(keyTurn(key({ target: other }), win)).toBe(0)
    expect(keyTurn(key({ target: win.appendChild(document.createElement('p')) }), win)).toBe(1)
    expect(keyTurn(key({ target: document.body }))).toBe(1) // no window: the body counts
  })
})

const touch = (over: Partial<{ x0: number; y0: number; t0: number; x1: number; y1: number; t1: number; fingers: number; target: Element | null }> = {}) => {
  const o = { x0: 200, y0: 300, t0: 0, x1: 200 - SWIPE_MIN_PX, y1: 300, t1: 300, fingers: 1, target: el('<p>t</p>'), ...over }
  return swipeTurn({ x: o.x0, y: o.y0, t: o.t0, fingers: o.fingers, target: o.target }, { x: o.x1, y: o.y1, t: o.t1 })
}

describe('the swipe rule', () => {
  it('turns forward on a swipe left and back on a swipe right, at 60 px but not 59', () => {
    expect(SWIPE_MIN_PX).toBe(60)
    expect(touch({ x1: 140 })).toBe(1)
    expect(touch({ x1: 260 })).toBe(-1)
    expect(touch({ x1: 141 })).toBe(0) // rule: swipe-turns-one-page
    expect(touch({ x1: 259 })).toBe(0)
  })

  it('wants twice as far sideways as up or down', () => {
    expect(touch({ x1: 100, y1: 350 })).toBe(1) // 100 across, 50 down: exactly twice
    expect(touch({ x1: 100, y1: 351 })).toBe(0)
    expect(touch({ x1: 140, y1: 330 })).toBe(1) // 60 across, 30 down
    expect(touch({ x1: 140, y1: 331 })).toBe(0)
  })

  it('wants under 800 ms', () => {
    expect(SWIPE_MAX_MS).toBe(800)
    expect(touch({ t1: 799 })).toBe(1)
    expect(touch({ t1: 800 })).toBe(0)
  })

  it('wants one finger', () => {
    expect(touch({ fingers: 2 })).toBe(0)
  })

  // Fixtures written out by hand, not derived from SWIPE_SKIP. A larger figure is always a figure (Figure.tsx puts both classes on one element).
  it.each([
    ['a code block', '<pre><span>x</span></pre>'],
    ['a formula', '<div class="formula"><span>x</span></div>'],
    ['a figure', '<figure class="figure figure-still"><span>x</span></figure>'],
    ['a larger figure', '<figure class="figure figure-still figure-large"><span>x</span></figure>'],
    ['the video', '<video><span>x</span></video>'],
  ])('turns nothing when it starts in %s', (_name, markup) => {
    expect(touch({ target: el(markup).querySelector('span')! })).toBe(0)
  })

  it('turns from a plain paragraph', () => {
    expect(touch({ target: el('<div><p><span>x</span></p></div>').querySelector('span')! })).toBe(1)
  })
})

describe('the beat being read', () => {
  it('is the first whose bottom is below the top of the window', () => {
    expect(firstBelow([100, 300, 500], 0)).toBe(0)
    expect(firstBelow([100, 300, 500], 100)).toBe(1) // a bottom at the top edge is read already
    expect(firstBelow([100, 300, 500], 299)).toBe(1)
    expect(firstBelow([100, 300, 500], 300)).toBe(2)
  })

  it('is the last when every beat is above', () => {
    expect(firstBelow([100, 300, 500], 900)).toBe(2) // rule: reading-place-is-never-lost
  })
})
