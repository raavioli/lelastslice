// The signpost of an empty plot: a wooden post and a board with two red lines
// of writing (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The archipelago" and the "Signpost" row:
// 3 shapes, one on each empty plot).
import { describe, expect, it } from 'vitest'
import type { Shape } from '../../drawlist'
import { C, shade } from '../../shapes'
import { freeSlots, RESERVED_SLOTS, slotCentre, type Slot } from '../../slots'
import { checkPiece, drawnElements } from '../harness'
import { RHW, ZI } from './network'
import { signpost, SIGNPOST_SHAPES, signposts } from './signpost'

const slot = (i: number, j: number): Slot => ({ i, j })
const DEMO = [slot(-1, 0), slot(0, -1), slot(0, 1)]
const plots = freeSlots([...DEMO, ...RESERVED_SLOTS], 8)

describe('the signpost', () => {
  it('follows the five piece rules, with 3 shapes', () => {
    expect(SIGNPOST_SHAPES).toBe(3)
    checkPiece({ name: 'signpost', build: () => signpost(1, slot(-1, -1)), elements: SIGNPOST_SHAPES })
    checkPiece({ name: 'signposts', build: () => signposts(plots), elements: 8 * SIGNPOST_SHAPES })
  })

  it('stands one on each empty plot, numbered as the plots are', () => {
    const items = signposts(plots)
    expect(items.map((it) => it.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `plot:${n}/signpost`))
    expect(drawnElements(items)).toBe(24)
    expect(signposts([])).toEqual([])
  })

  it('is scenery: no name, no hit, and a click goes through to the plot', () => {
    const [it] = signpost(3, slot(1, -1))
    expect(it).toMatchObject({ inert: true })
    expect(it!.hit).toBeUndefined()
    expect(it!.primary).toBeUndefined()
  })

  it('stands on the island top, beside the crossing at the slot centre', () => {
    plots.forEach((s, k) => {
      const c = slotCentre(s)
      const b = signpost(k + 1, s)[0]!.box
      expect(b.z).toBe(ZI)
      expect(b.z + b.h).toBeCloseTo(ZI + 3.5)
      expect(b.x + b.w / 2).toBeCloseTo(c.x + 4.2)
      expect(b.y + b.d / 2).toBeCloseTo(c.y + 4.2)
    })
  })

  it('keeps off both carriageways through its slot, so a bus sorts before it', () => {
    const c = slotCentre(slot(-1, -1))
    checkPiece({
      name: 'signpost by the road',
      build: () => signpost(1, slot(-1, -1)),
      elements: 3,
      probes: [
        { id: 'bus along x', box: { x: c.x - 40, y: c.y - RHW, z: ZI, w: 80, d: 2 * RHW, h: 3 } },
        { id: 'bus along y', box: { x: c.x - RHW, y: c.y - 40, z: ZI, w: 2 * RHW, d: 80, h: 3 } },
      ],
      before: [
        ['bus along x', 'plot:1/signpost'],
        ['bus along y', 'plot:1/signpost'],
      ],
    })
  })

  it('paints a wooden post, a pale board and red writing, in that order', () => {
    const [post, board, writing] = signpost(1, slot(-1, -1))[0]!.shapes as [Shape, Shape, Shape]
    expect(post).toMatchObject({ kind: 'line', stroke: { color: shade(C.dough, 0.42), width: 2, unit: 'px' } })
    expect(board).toMatchObject({ kind: 'poly', fill: C.paperLight })
    expect(writing).toMatchObject({ kind: 'poly', fill: C.tomato, stroke: null })
  })

  it('draws the same post on every plot, moved to its place', () => {
    const shapeOf = (s: Slot) => signpost(1, s)[0]!.shapes.map((sh) => (sh.kind === 'text' ? [] : sh.pts))
    const [a, b] = [shapeOf(slot(0, 0)), shapeOf(slot(1, 1))]
    // Slot (1, 1) is 64 further along x and along y: the same iso x, 64 iso units down.
    a.forEach((pts, n) => pts.forEach((v, i) => expect(b[n]![i]).toBeCloseTo(i % 2 === 0 ? v : v + 64, 3)))
  })
})
