// The buoy: one beside each empty plot, on water (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Buoy" row and the buoys rule).
import { describe, expect, it } from 'vitest'
import { freeSlots, slotCentre, slotOrder } from '../../slots'
import { checkPiece, drawnElements } from '../harness'
import { islandTiles, plotIslandDef, tileBounds } from './island'
import { openWater } from './shore'
import { buoy, buoys, buoySite } from './buoy'

const fixture = [{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }]

describe('buoy', () => {
  it('has 4 elements and follows the piece rules', () => {
    checkPiece({ name: 'buoy', build: () => [buoy({ id: 'buoy/a', x: 75, y: -57 })], elements: 4 })
  })

  it('floats: its box starts at the water', () => {
    const b = buoy({ id: 'buoy/a', x: 75, y: -57 })
    expect(b.box.z).toBe(0)
    expect(b.inert).toBe(true)
  })

  it('buoy count equals empty slots', () => {
    const plots = freeSlots(fixture, 8)
    const items = buoys(plots)
    expect(items).toHaveLength(8)
    expect(drawnElements(items)).toBe(8 * 4)
    expect(new Set(items.map((b) => b.id)).size).toBe(8)
    expect(buoys([])).toEqual([])
    expect(buoys(freeSlots([], 3))).toHaveLength(3)
    checkPiece({ name: 'buoys', build: () => buoys(plots), elements: 32 })
  })

  it('stands at the slot centre plus (11, 7)', () => {
    for (const plot of freeSlots(fixture, 8)) {
      const c = slotCentre(plot)
      expect(buoySite(plot)).toEqual({ x: c.x + 11, y: c.y + 7 })
    }
    const [b] = buoys([{ i: 1, j: -1 }])
    expect(b!.box.x + b!.box.w / 2).toBeCloseTo(64 + 11)
    expect(b!.box.y + b!.box.d / 2).toBeCloseTo(-64 + 7)
  })

  it('keeps off the tiles and the shore of its plot, whichever slot the plot is', () => {
    for (const plot of slotOrder(4)) {
      const tiles = islandTiles(plotIslandDef(plot))
      const site = buoySite(plot)
      const [b] = buoys([plot])
      const water = openWater([tiles])
      // The whole box of the buoy is over open water, not its middle alone.
      for (const x of [b!.box.x, b!.box.x + b!.box.w]) for (const y of [b!.box.y, b!.box.y + b!.box.d]) expect(water(x, y), `plot ${plot.i}, ${plot.j}`).toBe(true)
      expect(water(site.x, site.y)).toBe(true)
      // And the plot is a crooked island, not one bare tile.
      const bounds = tileBounds(tiles)
      expect(bounds.x1 - bounds.x0).toBeGreaterThanOrEqual(12)
    }
  })
})
