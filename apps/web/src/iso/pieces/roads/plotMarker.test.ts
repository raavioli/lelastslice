// The "new school" marker of an empty plot: its drawn label, its accessible
// name and what activating it announces (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and
// labels" and "Keyboard reach and accessible names"). The marker is words and
// a place for them; it has no shapes of its own, so the piece harness does not apply.
import { describe, expect, it } from 'vitest'
import { project } from '../../iso'
import { plotNameSpots } from '../../names'
import { freeLandSlots, slotCentre, type Slot } from '../../slots'
import type { Rect } from '../ground/island'
import { ISLAND_TOP } from '../ground/island'
import { PLOT_LABEL, plotMarker, plotMarkers } from './plotMarker'

const slot = (i: number, j: number): Slot => ({ i, j })
const DEMO = [slot(-1, 0), slot(0, -1), slot(0, 1)]
// The peninsula's plots are the free land slots: two in the demo. A plot's rect is any rect; the label hangs from its middle.
const plots = freeLandSlots(DEMO)
const rectOf = (s: Slot): Rect => ({ x0: slotCentre(s).x - 5, y0: slotCentre(s).y + 3, x1: slotCentre(s).x + 9, y1: slotCentre(s).y + 15 })
const rects = plots.map(rectOf)
const middleOf = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 })

describe('the new school marker', () => {
  it('shows "new school" on every plot', () => {
    expect(PLOT_LABEL).toBe('new school')
    for (const m of plotMarkers(plots, rects)) expect(m.label.text).toBe('new school')
  })

  it('names the plots "New school plot 1", "New school plot 2", in slot order', () => {
    const markers = plotMarkers(plots, rects)
    expect(markers.map((m) => m.name)).toEqual([1, 2].map((n) => `New school plot ${n}`))
    expect(markers.map((m) => m.n)).toEqual([1, 2])
    expect(markers.map((m) => m.slot)).toEqual(plots)
    expect(markers[0]!.slot).toEqual(slot(-1, -1)) // plot 1 is the slot the next school takes
  })

  it('gives every plot its own hit and its own name', () => {
    const markers = plotMarkers(plots, rects)
    expect(markers.map((m) => m.hit)).toEqual([1, 2].map((n) => `plot:${n}`))
    expect(new Set(markers.map((m) => m.name)).size).toBe(2)
    expect(new Set(markers.map((m) => m.label.id)).size).toBe(2)
  })

  it('holds the visible label in the accessible name (WCAG 2.5.3)', () => {
    for (const m of plotMarkers(plots, rects)) expect(m.name.toLowerCase()).toContain(m.label.text.toLowerCase())
  })

  it('holds the visible label of a planned school, its title and its plan code, in the accessible name (WCAG 2.5.3)', () => {
    const planned = { code: 'ML', title: 'Machine Learning', n: 5 }
    const m = plotMarker(1, slot(-1, -1), rects[0]!, planned)
    expect(m.name).toBe('Planned school: Machine Learning (ML), 5 courses planned')
    expect(m.announce).toBe(`${m.name}: not open yet`)
    // The far band paints the title on a wide view and the code on a narrow one: both are in the name.
    expect(m.name).toContain(m.label.text)
    expect(m.name).toContain(`(${m.label.code})`)
  })

  it('announces "New school plot N: coming soon" when a plot is activated', () => {
    expect(plotMarker(1, slot(-1, -1), rects[0]!).announce).toBe('New school plot 1: coming soon')
    expect(plotMarker(8, slot(-2, 0), rects[0]!).announce).toBe('New school plot 8: coming soon')
    for (const m of plotMarkers(plots, rects)) expect(m.announce.startsWith(`${m.name}: `)).toBe(true)
  })

  it('hangs the label straight under its plot on screen, 12 iso units from the middle of the plot rect and at the island top, and ties it to the plot', () => {
    plots.forEach((s, k) => {
      const c = middleOf(rects[k]!)
      const m = plotMarker(k + 1, s, rects[k]!)
      const [mid, at] = [project(c.x, c.y, 0), project(m.label.at.x, m.label.at.y, m.label.at.z)]
      expect([at.x - mid.x, at.y - mid.y, m.label.at.z, m.label.drop]).toEqual([0, 12, ISLAND_TOP, true])
      expect(m.label.ref).toBe(m.hit)
    })
  })

  it('hands the world every place the label may take, the one under its plot first', () => {
    plots.forEach((s, k) => {
      const m = plotMarker(k + 1, s, rects[k]!)
      expect(m.label.spots).toEqual(plotNameSpots(middleOf(rects[k]!)))
      expect(m.label.spots[0]!.at).toEqual(m.label.at)
    })
  })

  it('writes plain ASCII with no dash', () => {
    for (const m of plotMarkers(plots, rects)) {
      for (const text of [m.name, m.announce, m.label.text]) expect(text).toMatch(/^[A-Za-z0-9 :]+$/)
    }
  })

  it('marks no plot when there is none', () => {
    expect(plotMarkers([], [])).toEqual([])
  })
})
