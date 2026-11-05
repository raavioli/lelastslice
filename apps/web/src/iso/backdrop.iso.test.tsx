import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'
import { buildCampusLayout } from './layout'
import { screenBounds } from './iso'
import { GRASS } from './shapes'
import { BackdropDefs } from './svg/Backdrop'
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

describe('the grass backdrop behind the map', () => {
  it('paints the campus grass, once, in place of the bare paper rectangle', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    const back = svg.querySelector('[data-id="backdrop"]')!
    expect(back.getAttribute('fill')).toBe(`url(#${patternId(GRASS)})`)
    expect(svg.querySelectorAll(`pattern[id="${patternId(GRASS)}"]`)).toHaveLength(1)
    expect(svg.querySelector('rect[style*="--paper"]')).toBeNull()
  })

  it('also lays a far jungle of trees over the ground sheet, clipped to where the ground is not, under every real thing', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    for (const [id, clip] of [['far-jungle-feet', 'outside-ground-feet'], ['far-jungle', 'outside-ground-crowns']] as const) {
      expect(svg.querySelector(`pattern#${id}`), id).not.toBeNull()
      const layer = svg.querySelector(`[data-id="${id}"]`)!
      expect(layer.getAttribute('fill')).toBe(`url(#${id})`)
      expect(layer.getAttribute('clip-path')).toBe(`url(#${clip})`)
      expect(svg.querySelector(`clipPath#${clip} path`)!.getAttribute('clip-rule')).toBe('evenodd')
    }
    // Grass, then the ground sheet, then the jungle beyond it, then everything else.
    const order = [...svg.querySelectorAll('[data-id="backdrop"], [data-id="far-jungle-feet"], [data-id="far-jungle"], [data-id="ground"], [data-id="plaza"]')].map((e) => e.getAttribute('data-id'))
    expect(order).toEqual(['backdrop', 'ground', 'far-jungle-feet', 'far-jungle', 'plaza'])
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

  it('keeps the camera centre over the ground however far the user drags', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    const g = buildCampusLayout(campusCatalogue).ground
    const rb = screenBounds({ x: g.x0, y: g.y0, z: 0, w: g.x1 - g.x0, d: g.y1 - g.y0, h: 0 })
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
    }
  })

  it('keeps the jungle patterns (hundreds of elements) out of the per-frame work: BackdropDefs is memoised', () => {
    // A memo component has no props to change, so a camera frame re-renders SvgDefs but not it.
    expect((BackdropDefs as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'))
  })

  it('draws no far jungle while the view lies wholly inside the ground, and brings it back when the view leaves it', () => {
    const { container } = mount()
    const svg = container.querySelector('svg')!
    expect(svg.querySelector('[data-id="far-jungle"]')).not.toBeNull() // the portrait whole campus view shows beyond the ground
    for (let i = 0; i < 8; i++) fireEvent.wheel(svg, { deltaY: -600, clientX: VW / 2, clientY: VH / 2 })
    expect(svg.querySelector('[data-id="far-jungle"]')).toBeNull()
    expect(svg.querySelector('[data-id="far-jungle-feet"]')).toBeNull()
    expect(svg.querySelector('[data-id="backdrop"]')).not.toBeNull()
    for (let i = 0; i < 10; i++) fireEvent.wheel(svg, { deltaY: 600, clientX: VW / 2, clientY: VH / 2 })
    expect(svg.querySelector('[data-id="far-jungle"]')).not.toBeNull()
  })
})
