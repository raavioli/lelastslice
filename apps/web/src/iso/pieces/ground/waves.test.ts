// Sea waves: every wave mark of the campus in one shape, on water only
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Waves" row of the piece catalogue).
import { describe, expect, it } from 'vitest'
import { checkPiece, drawnElements } from '../harness'
import { islandTiles } from './island'
import { openWater } from './shore'
import { MAX_WAVES, WAVE_REACH, waveMarks, waves } from './waves'

const hub = islandTiles({ centre: { x: 0, y: 0 }, radius: 21, seed: 1, cover: [{ x0: -10, y0: -10, x1: 10, y1: 10 }], envelope: { x0: -28, y0: -28, x1: 28, y1: 28 } })
const school = islandTiles({ centre: { x: -64, y: 0 }, radius: 16, seed: 2, cover: [{ x0: -76, y0: -10, x1: -52, y1: 10 }], envelope: { x0: -92, y0: -28, x1: -36, y1: 28 } })
const isWater = openWater([hub, school])
const bounds = { x0: -160, y0: -160, x1: 160, y1: 160 }
const sea = { bounds, isWater }

describe('waves', () => {
  it('has 1 element however many marks, and follows the piece rules', () => {
    checkPiece({ name: 'waves', build: () => waves(sea), elements: 1 })
    expect(drawnElements(waves({ ...sea, count: 5 }))).toBe(1)
  })

  it('draws at most 40 marks, and exactly as many as asked when the sea has room', () => {
    expect(MAX_WAVES).toBe(40)
    expect(waveMarks(sea)).toHaveLength(40)
    expect(waveMarks({ ...sea, count: 400 })).toHaveLength(40)
    expect(waveMarks({ ...sea, count: 7 })).toHaveLength(7)
  })

  it('puts every mark on water only, end to end', () => {
    const marks = waveMarks(sea)
    for (const m of marks) {
      expect(isWater(m.x, m.y), `${m.x}, ${m.y}`).toBe(true)
      expect(isWater(m.x + WAVE_REACH, m.y - WAVE_REACH), `${m.x}, ${m.y} far end`).toBe(true)
      expect(m.x >= bounds.x0 && m.x + WAVE_REACH <= bounds.x1 && m.y - WAVE_REACH >= bounds.y0 && m.y <= bounds.y1, `${m.x}, ${m.y} in bounds`).toBe(true)
    }
    // The control: a sea with no land has marks where the islands were.
    const open = waveMarks({ bounds, isWater: () => true, count: MAX_WAVES })
    expect(open.some((m) => !isWater(m.x, m.y))).toBe(true)
  })

  it('spreads the marks over the sea, not along one edge', () => {
    const marks = waveMarks(sea)
    for (const half of [(m: { x: number }) => m.x < 0, (m: { x: number }) => m.x >= 0, (m: { y: number }) => m.y < 0, (m: { y: number }) => m.y >= 0] as ((m: { x: number; y: number }) => boolean)[]) {
      expect(marks.filter(half).length).toBeGreaterThanOrEqual(8)
    }
  })

  it('is a pure function of the sea: no clock, no random, the same twice', () => {
    expect(waveMarks(sea)).toEqual(waveMarks(sea))
    expect(waves(sea)).toEqual(waves(sea))
  })

  it('is one inert item lying at the water, and nothing at all on a campus with no sea', () => {
    const [item, ...rest] = waves(sea)
    expect(rest).toEqual([])
    expect(item!.inert).toBe(true)
    expect(item!.box.z + item!.box.h).toBe(0)
    expect(waves({ bounds, isWater: () => false })).toEqual([])
  })
})
