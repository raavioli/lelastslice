// The pier, once the dock: a wooden deck from the coast out over the water
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Dock" row and the docks rule; LLS-171 slice 1, spec section 6, "Pier").
import { describe, expect, it } from 'vitest'
import { checkPiece } from '../harness'
import { BERTHS, boat } from '../movers/boats'
import { C } from '../../shapes'
import { FERRY_PIER, MARINA_PIER, pier } from './pier'

describe('the two piers of the peninsula', () => {
  it('follows the piece rules and has 4 elements each, ids pier/<id>', () => {
    for (const o of [FERRY_PIER, MARINA_PIER]) {
      checkPiece({ name: `pier ${o.id}`, build: () => pier(o), elements: 4 })
      expect(pier(o).map((it) => it.id)).toEqual([`pier/${o.id}`])
    }
    expect(FERRY_PIER).toEqual({ id: 'ferry', site: { x: 112, y: 0, axis: 'x', dir: 1 }, length: 38, half: 1.6, deck: 1.5 })
    expect(MARINA_PIER).toEqual({ id: 'marina', site: { x: -8, y: 96, axis: 'y', dir: 1 }, length: 20, half: 1.1, deck: 0.9 })
  })

  it('draws the deck at the deck height and the post tops 0.9 above it', () => {
    const [item] = pier(FERRY_PIER)
    expect(item!.box.h).toBeCloseTo(1.5 + 0.9) // rule: pier-post-top-above-deck
    expect(item!.box.w).toBeCloseTo(38)
    expect(item!.box.d).toBeCloseTo(2 * 1.6 + 0.4)
  })

  it('paints its deck in the dough colour', () => {
    const [item] = pier(MARINA_PIER)
    expect(item!.shapes[1]).toMatchObject({ kind: 'poly', fill: C.dough })
  })

  // D3: the ferry at its berth sorts after its pier, by a separating axis.
  it('the ferry sorts after its pier by a separating axis', () => {
    const ferry = BERTHS.find((b) => b.id === 'ferry-1')!
    const probe = { id: ferry.id, box: boat(ferry, { reducedMotion: true }).box }
    const spec = { name: 'ferry pier', build: () => pier(FERRY_PIER), elements: 4, probes: [probe], before: [['pier/ferry', ferry.id]] as [string, string][] }
    checkPiece(spec)
    // Control: a ferry level with the pier shares its volume, and no axis puts the pier behind.
    const level = { ...probe, box: { ...probe.box, y: 0 } }
    expect(() => checkPiece({ ...spec, probes: [level] })).toThrow(/^depth: /)
  })
})
