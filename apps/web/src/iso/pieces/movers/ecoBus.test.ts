// The eco bus: ten shapes, on a road line along x or along y and never on a
// diagonal, between the kerbs and above the island top
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue", "Roads and bridges", "Motion and
// reduced motion").
import { describe, expect, it } from 'vitest'
import type { Box3 } from '../../iso'
import { PITCH } from '../../slots'
import { checkPiece, drawnElements, PIECE_CHECKS } from '../harness'
import { roadNetwork } from '../roads/network'
import { BUS_AMP, BUS_ROUTES, BUS_SHAPES, ecoBus, ecoBuses, ISLAND_TOP, type BusRoute } from './ecoBus'
import { isMoving, runOffset } from './mover'

const KERB = 2 // half the carriageway (spec: 4 world units wide)
const route = (axis: 'x' | 'y'): BusRoute => (axis === 'x' ? { id: 'bus', axis, at: [20, 0], by: 12 } : { id: 'bus', axis, at: [0, 20], by: 12 })
const apart = (a: Box3, b: Box3) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.d <= b.y || b.y + b.d <= a.y

describe('the eco bus', () => {
  for (const axis of ['x', 'y'] as const) {
    it(`along ${axis} follows the five piece rules, and sorts between the rails of a span`, () => {
      const r = route(axis)
      const box = ecoBus(r, { reducedMotion: false }).box
      // A span under the whole run, as roads/ builds it: below, far rail, near rail.
      const along = (lo: number, hi: number, c0: number, c1: number, z: number, h: number): Box3 =>
        axis === 'x' ? { x: lo, y: c0, z, w: hi - lo, d: c1 - c0, h } : { x: c0, y: lo, z, w: c1 - c0, d: hi - lo, h }
      const [lo, hi] = axis === 'x' ? [box.x - 4, box.x + box.w + 4] : [box.y - 4, box.y + box.d + 4]
      const below = { id: 'span/below', box: along(lo, hi, -2.7, 2.7, 0, ISLAND_TOP) }
      const far = { id: 'span/far', box: along(lo, hi, -2.7, -KERB, ISLAND_TOP, 1) }
      const nearRail = { id: 'span/near', box: along(lo, hi, KERB, 2.7, ISLAND_TOP, 1) }
      const checks = checkPiece({
        name: 'eco bus',
        build: (opts) => [ecoBus(r, opts)],
        elements: BUS_SHAPES,
        moves: isMoving,
        slack: BUS_AMP,
        probes: [below, far, nearRail],
        before: [
          [below.id, 'bus'],
          [far.id, 'bus'],
          ['bus', nearRail.id],
        ],
      })
      expect(checks).toEqual(PIECE_CHECKS)
    })
  }

  it('has the count of its catalogue row', () => {
    expect(BUS_SHAPES).toBe(10)
  })

  it('stands on the island top and stays between the kerbs', () => {
    for (const axis of ['x', 'y'] as const) {
      const b = ecoBus(route(axis), { reducedMotion: false }).box
      expect(b.z).toBe(ISLAND_TOP)
      const [c0, c1] = axis === 'x' ? [b.y, b.y + b.d] : [b.x, b.x + b.w]
      expect(c0).toBeGreaterThanOrEqual(-KERB)
      expect(c1).toBeLessThanOrEqual(KERB)
    }
  })

  it('is one inert item, so no bus is in the tab order', () => {
    const b = ecoBus(route('x'), { reducedMotion: false })
    expect(b.inert).toBe(true)
    expect(b.hit).toBeUndefined()
    expect(b.primary).toBeUndefined()
  })
})

describe('the four buses', () => {
  const fleet = ecoBuses({ reducedMotion: false })

  it('are four, of ten shapes each', () => {
    expect(fleet).toHaveLength(4)
    expect(drawnElements(fleet)).toBe(40)
    expect(new Set(fleet.map((b) => b.id)).size).toBe(4)
  })

  it('bus runs on a road axis only: each line is a trunk or a side of ring road 1', () => {
    for (const r of BUS_ROUTES) {
      const across = r.axis === 'x' ? r.at[1] : r.at[0]
      expect([-PITCH, 0, PITCH]).toContain(across)
      const along = r.axis === 'x' ? r.at[0] : r.at[1]
      if (across !== 0) expect(Math.abs(along)).toBeLessThan(PITCH)
    }
  })

  it('every bus runs on a road of the peninsula', () => {
    const roads = roadNetwork().roads
    for (const b of fleet) {
      const route = BUS_ROUTES.find((r) => r.id === b.id)!
      const [lo, hi] = route.axis === 'x' ? [b.box.x, b.box.x + b.box.w] : [b.box.y, b.box.y + b.box.d]
      const across = route.axis === 'x' ? route.at[1] : route.at[0]
      const on = roads.filter((r) => r.axis === route.axis && r.at === across && r.from <= lo && hi <= r.to)
      expect(on.length, `${b.id}: ${lo} to ${hi} along ${route.axis} ${across}`).toBeGreaterThan(0)
    }
  })

  it('bus never takes a diagonal heading: it moves down one world axis and its box grows that way only', () => {
    for (const b of fleet) {
      const run = b.run!
      expect(['x', 'y']).toContain(run.axis)
      expect(run.by).toBeGreaterThan(0)
      const o = runOffset(run)
      expect(Math.abs(o.x)).toBe(run.by)
      expect(o.y).toBe(run.by / 2)
      const stood = ecoBus({ ...BUS_ROUTES.find((r) => r.id === b.id)!, by: 0 }, { reducedMotion: false }).box
      if (run.axis === 'x') expect([b.box.w - stood.w, b.box.d - stood.d]).toEqual([run.by, 0])
      else expect([b.box.w - stood.w, b.box.d - stood.d]).toEqual([0, run.by])
    }
  })

  it('a route off every road line gets no bus', () => {
    expect(ecoBuses({ reducedMotion: false, routes: [{ id: 'lost', axis: 'x', at: [20, 13], by: 12 }] })).toEqual([])
    expect(ecoBuses({ reducedMotion: false, routes: [{ id: 'far ring', axis: 'y', at: [2 * PITCH, 20], by: 12 }] })).toEqual([])
    expect(ecoBuses({ reducedMotion: false, routes: [{ id: 'found', axis: 'x', at: [20, 0], by: 12 }] })).toHaveLength(1)
  })

  it('a run through a crossing gets no bus, so no bus meets a roundabout or the plaza', () => {
    expect(ecoBuses({ reducedMotion: false, routes: [{ id: 'through', axis: 'x', at: [-10, 0], by: 20 }] })).toEqual([])
    expect(ecoBuses({ reducedMotion: false, routes: [{ id: 'into', axis: 'y', at: [0, 44], by: 16 }] })).toEqual([])
    for (const b of fleet) {
      const [lo, hi] = b.run!.axis === 'x' ? [b.box.x, b.box.x + b.box.w] : [b.box.y, b.box.y + b.box.d]
      for (let k = -4; k <= 4; k++) expect(lo > k * PITCH + 8 || hi < k * PITCH - 8, `${b.id} near crossing ${k}`).toBe(true)
    }
  })

  it('no two runs cross', () => {
    for (let i = 0; i < fleet.length; i++) for (let j = i + 1; j < fleet.length; j++) expect(apart(fleet[i]!.box, fleet[j]!.box)).toBe(true)
  })

  it('reduced motion renders a still frame of the same four buses', () => {
    const stood = ecoBuses({ reducedMotion: true })
    expect(stood.some(isMoving)).toBe(false)
    expect(stood.map((b) => [b.id, b.box, b.shapes])).toEqual(fleet.map((b) => [b.id, b.box, b.shapes]))
  })
})
