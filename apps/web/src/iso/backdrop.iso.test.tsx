import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'
import { buildCampusLayout } from './layout'
import { screenBounds } from './iso'
import * as shapes from './shapes'
import { C, shade } from './shapes'
import { patternId } from './svg/SvgScene'

const VW = 390
const VH = 844

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: VW, bottom: VH, width: VW, height: VH, toJSON() {} } as DOMRect)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// The grass grid the ground sheet and the backdrop painted before the sea. Kept here only, to check it stays gone.
const RETIRED_GRASS = { pattern: 'grid' as const, a: C.basilTint, b: shade(C.basil, -0.45), cell: 8 }

const mount = () => render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)

// The camera, read back from the scene group's transform: translate(vw/2 - cx*s, vh/2 - cy*s) scale(s).
function camOf(svg: SVGSVGElement) {
  const g = svg.querySelector('g[transform]')!
  const m = /translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/.exec(g.getAttribute('transform')!)!
  const [tx, ty, s] = [Number(m[1]), Number(m[2]), Number(m[3])]
  return { cx: (VW / 2 - tx) / s, cy: (VH / 2 - ty) / s, s, tx, ty }
}

// Does the backdrop rect, in pixels, cover the whole viewport?
function covers(svg: SVGSVGElement) {
  const c = camOf(svg)
  const r = svg.querySelector('[data-id="backdrop"]')!
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => Number(r.getAttribute(a)))
  return x! * c.s + c.tx <= 0 && y! * c.s + c.ty <= 0 && (x! + w!) * c.s + c.tx >= VW && (y! + h!) * c.s + c.ty >= VH
}

describe('the sea backdrop behind the map', () => {
  it('paints the sea, once, a flat colour in place of the grass: no grass pattern, no bare paper', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    expect(svg.querySelectorAll('[data-id="backdrop"]')).toHaveLength(1)
    const back = svg.querySelector('[data-id="backdrop"]')!
    expect(back.getAttribute('fill')).toBe(C.sea)
    expect(svg.querySelector(`pattern[id="${patternId(RETIRED_GRASS)}"]`)).toBeNull()
    // Flat colours only: nothing in the backdrop is filled from a pattern.
    for (const el of svg.querySelectorAll('[data-id="backdrop"], [data-id="sea-deep"] *')) expect(el.getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/i)
    expect(svg.querySelector('[data-id="backdrop"] pattern, [data-id="sea-deep"] pattern')).toBeNull()
    // The grass paint is retired with the ground sheet, so no piece can pair a new sheet with it.
    expect(Object.keys(shapes)).not.toContain('GRASS')
    expect(svg.querySelector('[fill^="url(#pat-grid-"][data-id="backdrop"]')).toBeNull()
    expect(svg.querySelector('rect[style*="--paper"]')).toBeNull()
  })

  it('has no far jungle: no jungle pattern, no clip path and no jungle layer, at the first view or zoomed in', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    const none = () => {
      expect(svg.querySelector('pattern[id^="far-jungle"]')).toBeNull()
      expect(svg.querySelector('[data-id^="far-jungle"]')).toBeNull()
      expect(svg.querySelector('clipPath')).toBeNull()
      expect(svg.querySelector('[data-id="ground"]')).toBeNull()
    }
    none()
    for (let i = 0; i < 8; i++) fireEvent.wheel(svg, { deltaY: -600, clientX: VW / 2, clientY: VH / 2 })
    none()
    expect(svg.querySelector('[data-id="backdrop"]')).not.toBeNull()
  })

  it('lays deeper patches of sea over it, under every shore and island, and neither takes the pointer', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    const order = [...svg.querySelectorAll('[data-id="backdrop"], [data-id="sea-deep"], [data-id^="shore/"], [data-id^="island/"]')].map((e) => e.getAttribute('data-id')!.replace(/\/.*/, ''))
    expect(order.slice(0, 3)).toEqual(['backdrop', 'sea-deep', 'shore'])
    expect(order.filter((k, i) => k !== order[i - 1])).toEqual(['backdrop', 'sea-deep', 'shore', 'island'])
    const deep = svg.querySelector('[data-id="sea-deep"]')!
    expect(deep.querySelectorAll('ellipse').length).toBeGreaterThan(0)
    expect(deep.querySelector('ellipse')!.getAttribute('fill')).toBe(C.seaDeep)
    for (const el of [deep, svg.querySelector('[data-id="backdrop"]')!]) expect(el.getAttribute('pointer-events')).toBe('none')
  })

  // The A4 look (spec, "The A4 look", item 8): the stills lay one deeper patch on each side of the built campus.
  it('lays four deeper patches around the campus, as the stills do: left, right, above and below the hub, each whole inside the campus frame', () => {
    const { container } = mount()
    const frame = screenBounds(buildCampusLayout(campusCatalogue).frame)
    const patches = [...container.querySelectorAll('[data-id="sea-deep"] ellipse')].map((e) => ({ cx: Number(e.getAttribute('cx')), cy: Number(e.getAttribute('cy')), rx: Number(e.getAttribute('rx')), ry: Number(e.getAttribute('ry')) }))
    expect(patches).toHaveLength(4)
    for (const p of patches) {
      // Whole inside the frame, so the first frame cuts none of them off. // rule: sea-patches-inside-frame
      expect(p.cx - p.rx).toBeGreaterThanOrEqual(frame.x)
      expect(p.cx + p.rx).toBeLessThanOrEqual(frame.x + frame.w)
      expect(p.cy - p.ry).toBeGreaterThanOrEqual(frame.y)
      expect(p.cy + p.ry).toBeLessThanOrEqual(frame.y + frame.h)
      // A wide, flat oval.
      expect(p.rx / p.ry).toBeGreaterThan(2)
    }
    // One on each side of the hub, whose middle is the iso point (0, 0).
    const mid = { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2 }
    const side = (p: { cx: number; cy: number }) => (Math.abs(p.cx - mid.x) / frame.w > Math.abs(p.cy - mid.y) / frame.h ? (p.cx < mid.x ? 'left' : 'right') : p.cy < mid.y ? 'above' : 'below')
    expect(patches.map(side).sort()).toEqual(['above', 'below', 'left', 'right']) // rule: sea-patches-around-campus
  })

  it('covers the whole viewport at the first view', () => {
    const { container } = mount()
    expect(covers(container.querySelector('svg')!)).toBe(true)
  })

  it('covers the whole viewport after a wheel zoom out and a long drag', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    fireEvent.wheel(svg, { deltaY: 4000, clientX: 10, clientY: 10 })
    expect(covers(svg)).toBe(true)
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerMove(svg, { clientX: -90000, clientY: 90000, buttons: 1 })
    fireEvent.pointerUp(svg)
    expect(covers(svg)).toBe(true)
  })

  it('keeps the camera centre over the campus frame, the empty plots included, however far the user drags', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    const layout = buildCampusLayout(campusCatalogue)
    const rb = screenBounds(layout.frame)
    // The frame reaches past the built campus to the plots of ring 2.
    const far = layout.islands.filter((i) => i.kind === 'plot').map((i) => screenBounds({ x: i.centre.x, y: i.centre.y, z: 0, w: 0, d: 0, h: 0 }))
    expect(far).toHaveLength(8)
    for (const p of far) expect(p.x >= rb.x && p.x <= rb.x + rb.w && p.y >= rb.y && p.y <= rb.y + rb.h).toBe(true)
    // The transform is rounded to three decimals, so the camera read back is good to a fraction of a unit.
    for (const [dx, dy] of [[-90000, 90000], [90000, -90000], [90000, 90000]] as const) {
      fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, buttons: 1 })
      fireEvent.pointerMove(svg, { clientX: 100 + dx, clientY: 100 + dy, buttons: 1 })
      fireEvent.pointerUp(svg)
      const c = camOf(svg)
      expect(c.cx).toBeGreaterThanOrEqual(rb.x - 0.5)
      expect(c.cx).toBeLessThanOrEqual(rb.x + rb.w + 0.5)
      expect(c.cy).toBeGreaterThanOrEqual(rb.y - 0.5)
      expect(c.cy).toBeLessThanOrEqual(rb.y + rb.h + 0.5)
      // Pushed that far, the centre is on an edge of the frame.
      expect(Math.min(Math.abs(c.cx - rb.x), Math.abs(c.cx - rb.x - rb.w), Math.abs(c.cy - rb.y), Math.abs(c.cy - rb.y - rb.h))).toBeLessThan(0.5)
    }
  })
})
