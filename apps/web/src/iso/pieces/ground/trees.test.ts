// The peninsula trees: pine, broadleaf and cypress, planted in groves on the lawn (LLS-171 slice 1, spec section 6, "Trees";
// tests T1 to T5 of section 7).
import { describe, expect, it } from 'vitest'
import { campusCatalogue } from '../../campusFixture'
import { buildCampusLayout, type Rect } from '../../layout'
import type { Box3 } from '../../iso'
import { C } from '../../shapes'
import { campusTestBudget } from '../../../test-campus-budget'
import { checkPiece } from '../harness'
import { inBeach, inCrust, onLawn } from './land'
import { HOUSES } from './mainland'
import { ISLAND_TOP } from './island'
import { PATH_KEEP_CLEAR } from './paths'
import { GROVES, MAX_TREES, tree, treeFootprints, trees, treeSites, type TreeKind } from './trees'

// Laying out the demo campus is heavy work, several times slower under load.
campusTestBudget()

const KINDS: TreeKind[] = ['pine', 'broadleaf', 'cypress']
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const meets = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const same = (x: Box3, y: Box3) => meets(rectOf(x), rectOf(y))

const layout = buildCampusLayout(campusCatalogue)
const buildings = [...layout.buildings, ...layout.civics].map((b) => rectOf(b.box))
const lines: Rect[] = layout.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, y0: r.at, x1: r.to, y1: r.at } : { x0: r.at, y0: r.from, x1: r.at, y1: r.to }))
// What the scene adds besides the buildings: the plaza, the apron of the quay, the lighthouse and the mainland houses.
const others: Rect[] = [layout.plaza, { x0: -32, y0: 92, x1: 32, y1: 96 }, { x0: 28, y0: 92, x1: 32, y1: 134 }, { x0: 144, y0: 144, x1: 148, y1: 148 }, ...HOUSES]
const footprints = treeFootprints({ buildings, others: [...others, ...PATH_KEEP_CLEAR] })
const planted = () => treeSites({ roads: lines, footprints })

describe('tree', () => {
  for (const kind of KINDS) {
    it(`a ${kind} follows the five piece rules and draws three shapes, crown dark with a light patch`, () => {
      checkPiece({ name: kind, build: () => [tree(kind, 10, 10)], elements: 3 })
      const [, crown, patch] = tree(kind, 10, 10).shapes
      expect(crown).toMatchObject({ kind: 'poly', fill: kind === 'broadleaf' ? C.leaf : C.pine })
      expect(patch).toMatchObject({ kind: 'poly', fill: kind === 'broadleaf' ? C.leafLight : C.pineLight, stroke: null })
      expect(tree(kind, 10, 10).shapes[0]).toMatchObject({ kind: 'line', stroke: { color: C.bark, unit: 'iso' } })
    })
  }

  it('stands on the island top, inert, with an id of its kind and place', () => {
    const t = tree('pine', 10.5, -3)
    expect(t.id).toBe('tree/pine/10.5,-3')
    expect(t.box).toMatchObject({ x: 8.3, y: -5.2, z: ISLAND_TOP })
    expect(t.inert).toBe(true)
  })
})

describe('the groves', () => {
  it('plants the groves: the same sites twice, all three kinds, under the cap', () => {
    const a = planted()
    expect(planted()).toEqual(a)
    expect(a.length).toBeLessThanOrEqual(MAX_TREES)
    expect(new Set(a.map((s) => s.kind))).toEqual(new Set(KINDS))
    expect(GROVES).toHaveLength(19)
    // Measured in the engine on 2026-12-24: 102 trees, 39 pine, 47 broadleaf, 16 cypress, the same as the Python model of the spec.
    expect(a).toHaveLength(102)
    expect(Object.fromEntries(KINDS.map((k) => [k, a.filter((t) => t.kind === k).length]))).toEqual({ pine: 39, broadleaf: 47, cypress: 16 })
    checkPiece({ name: 'trees', build: () => trees({ roads: lines, footprints }), elements: 3 * a.length })
  })

  it('keeps every tree on the lawn, off the crust and the beach', () => {
    for (const s of planted()) {
      const t = tree(s.kind, s.x, s.y).box
      for (const x of [t.x, t.x + t.w]) {
        for (const y of [t.y, t.y + t.d]) {
          expect(onLawn(x, y), `${s.kind} ${s.x},${s.y}`).toBe(true)
          expect(inCrust(x, y) || inBeach(x, y), `${s.kind} ${s.x},${s.y}`).toBe(false)
        }
      }
    }
  })

  it('stands no tree in the clear strip of a door', () => {
    // Every hall and civic building of the demo layout, and one made to stand inside a grove.
    const grove = { x0: -44, y0: -44, x1: -30, y1: -36 }
    const withGrove = treeFootprints({ buildings: [...buildings, grove], others: [...others, ...PATH_KEEP_CLEAR] })
    const sites = treeSites({ roads: lines, footprints: withGrove })
    for (const b of [...buildings, grove]) {
      const strip: Rect = { x0: b.x0, y0: b.y1, x1: b.x1, y1: b.y1 + 8 }
      for (const s of sites) {
        const box = rectOf(tree(s.kind, s.x, s.y).box)
        expect(meets(box, strip), `${s.kind} ${s.x},${s.y} in the strip of ${b.x0},${b.y0}`).toBe(false)
      }
    }
  })

  // T6 (LLS-171 slice 2): the footpath rects and the strip of the lamps and seats are footprints, and no tree reaches them.
  it('T6 stands no tree within its reach of a path', () => {
    for (const s of planted()) {
      const box = rectOf(tree(s.kind, s.x, s.y).box)
      for (const r of PATH_KEEP_CLEAR) expect(meets(box, r), `${s.kind} ${s.x},${s.y}`).toBe(false)
    }
    // The sites do not change: the pinned count of the groves test holds with the paths in.
    expect(planted()).toHaveLength(102)
  })

  it('has no two tree boxes that overlap', () => {
    const boxes = planted().map((s) => tree(s.kind, s.x, s.y).box)
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) expect(same(boxes[a]!, boxes[b]!), `${a} and ${b}`).toBe(false)
  })

  it('stops at the cap however many groves ask', () => {
    expect(trees({ roads: [], footprints: [] }).length).toBeLessThanOrEqual(MAX_TREES)
    expect(treeSites({ roads: [], footprints: [], cap: 20 })).toHaveLength(20)
    expect(treeSites({ roads: [], footprints: [], cap: 0 })).toHaveLength(0)
  })
})
