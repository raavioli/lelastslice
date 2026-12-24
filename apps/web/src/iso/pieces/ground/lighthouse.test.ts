// The lighthouse (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Lighthouse" row and the lighthouse rule).
import { describe, expect, it } from 'vitest'
import { checkPiece, drawnElements } from '../harness'
import { ISLAND_TOP, TILE } from './island'
import { lighthouse } from './lighthouse'

describe('lighthouse', () => {
  it('has 8 elements and follows the piece rules', () => {
    checkPiece({
      name: 'lighthouse',
      build: () => lighthouse({ x: -88, y: 8 }),
      elements: 8,
      // The beam is its own item, so the tower's box stays one tile wide.
      before: [['lighthouse', 'lighthouse/beam']],
    })
  })

  it('is a tower on one coast tile, standing on the island top', () => {
    const [tower, beam] = lighthouse({ x: -88, y: 8 })
    expect(tower!.box).toMatchObject({ x: -90, y: 6, z: ISLAND_TOP, w: TILE, d: TILE })
    expect(drawnElements([tower!])).toBe(7)
    expect(drawnElements([beam!])).toBe(1)
    expect(beam!.box.z).toBeGreaterThan(ISLAND_TOP + 8)
  })
})
