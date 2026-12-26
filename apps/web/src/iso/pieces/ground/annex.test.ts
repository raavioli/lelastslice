import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../../../catalogue'
import { buildCampusLayout } from '../../layout'
import { LAND_SLOTS, slotCentre } from '../../slots'
import { buildWorld } from '../../world'
import { campusTestBudget } from '../../../test-campus-budget'
import { ANNEX_SITES } from './annex'
import type { Rect } from './island'
import { inBeach, inCrust, MAINLAND_Y, onLawn } from './land'
import { HOUSES } from './mainland'
import { APRON, PATH_KEEP_CLEAR } from './paths'
import { POND_KEEP_CLEAR } from './pond'

// Builds the fullest campus the peninsula seats.
campusTestBudget()

const one = (slug: string) => ({ slug, title: slug, seasons: [{ slug: 's1', title: 'S', episodes: [{ slug: `${slug}-e1`, title: 'E1', lesson: 'L1' }] }] })
// Every land slot holds a school of four halls: the fullest campus, so a site that is clear here is clear on every campus.
const fullest: Catalogue = { schools: LAND_SLOTS.map((slot, i) => ({ slug: `s${i}`, title: `S${i}`, slot, courses: [0, 1, 2, 3].map((j) => one(`c${i}-${j}`)) })) }
const meets = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m })

const lay = buildCampusLayout(fullest)
const world = buildWorld(fullest, lay, {}, new Set(), { band: 'near', reducedMotion: false })
const foot = (i: { box: { x: number; y: number; w: number; d: number } }): Rect => ({ x0: i.box.x, y0: i.box.y, x1: i.box.x + i.box.w, y1: i.box.y + i.box.d })
// What stands but trees, the roads with their kerbs, every roundabout, the strip before every door, and the fixed ground of the campus.
const solid = world.items.slice(world.ground).filter((i) => !i.id.startsWith('tree/')).map(foot)
const roads: Rect[] = lay.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, x1: r.to, y0: r.at - 4.6, y1: r.at + 4.6 } : { y0: r.from, y1: r.to, x0: r.at - 4.6, x1: r.at + 4.6 }))
const rounds: Rect[] = [{ i: 1, j: 0 }, ...LAND_SLOTS].map((s) => { const c = slotCentre(s); return { x0: c.x - 4.9, y0: c.y - 4.9, x1: c.x + 4.9, y1: c.y + 4.9 } })
const strips: Rect[] = [...lay.buildings, ...lay.civics].map((b) => ({ x0: b.box.x, y0: b.box.y + b.box.d, x1: b.box.x + b.box.w, y1: b.box.y + b.box.d + 8 }))
const keep: Rect[] = [...lay.districts.map((d) => d.rect), ...solid, ...roads, ...rounds, ...strips, ...PATH_KEEP_CLEAR, ...APRON, ...POND_KEEP_CLEAR, ...HOUSES, { x0: -11, y0: -11, x1: 11, y1: 11 }]
const GAP = 2

// The same test of a site as the one that found these six: all of it on the lawn, off the crust and the beach, above the mainland, and 2 clear of everything above.
const clear = (r: Rect): boolean => {
  for (let x = r.x0; x <= r.x1; x += 1) for (let y = r.y0; y <= r.y1; y += 1) if (!onLawn(x, y) || inCrust(x, y) || inBeach(x, y) || y < MAINLAND_Y) return false
  return !keep.some((k) => meets(grow(r, GAP), k))
}

describe('the annex sites', () => {
  it('are six rects of 23 by 17, in the order of the spec', () => {
    expect(ANNEX_SITES).toEqual([
      { x0: 31, y0: 38, x1: 54, y1: 55 },
      { x0: -57, y0: 44, x1: -34, y1: 61 },
      { x0: 34, y0: -25, x1: 57, y1: -8 },
      { x0: 31, y0: -82, x1: 54, y1: -65 },
      { x0: -102, y0: 28, x1: -79, y1: 45 },
      { x0: 48, y0: 108, x1: 71, y1: 125 },
    ])
  })

  it('are the instrument itself: a site on the plaza and one in the sea read taken', () => {
    expect(clear({ x0: -10, y0: -8, x1: 13, y1: 9 })).toBe(false)
    expect(clear({ x0: 200, y0: 200, x1: 223, y1: 217 })).toBe(false)
  })

  it.each(ANNEX_SITES.map((r, k) => [k + 1, r] as const))('site %i is on the lawn and 2 units clear of every yard, hall, road, roundabout, door strip, path, apron, pond and house of the fullest campus', (_n, r) => {
    expect(clear(r)).toBe(true)
  })

  it('stand 6 units or more apart', () => {
    for (const [a, ra] of ANNEX_SITES.entries()) for (const rb of ANNEX_SITES.slice(a + 1)) expect(meets(grow(ra, 6), rb)).toBe(false)
  })
})
