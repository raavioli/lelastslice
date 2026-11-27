// The piece harness, checked on stub pieces: one good piece of each kind
// passes all five checks, and each broken stub fails the one check it breaks.
import { describe, expect, it } from 'vitest'
import type { DrawItem } from '../drawlist'
import type { Box3 } from '../iso'
import { block, C, faces, flatRect } from '../shapes'
import { checkPiece, drawnElements, PIECE_CHECKS, type PieceBuild, type PieceSpec } from './harness'

const box = (x: number, y: number, z: number, w: number, d: number, h: number): Box3 => ({ x, y, z, w, d, h })

// A crate: three faces, one of them hatched, so four drawn elements.
const crate = (id: string, b: Box3, more: Partial<DrawItem> = { inert: true }): DrawItem => ({ id, box: b, shapes: block(b, faces(C.dough)), ...more })

// A flat sheet with its top at b.z + b.h: one drawn element.
const sheet = (id: string, b: Box3, more: Partial<DrawItem> = { inert: true }): DrawItem => ({
  id,
  box: b,
  shapes: [flatRect(b.x, b.y, b.x + b.w, b.y + b.d, b.z + b.h, C.lawn)],
  ...more,
})

const still = (items: () => DrawItem[]): PieceBuild => () => items()

const scenery: PieceSpec = { name: 'crate', build: still(() => [crate('crate', box(0, 0, 0, 4, 4, 2))]), elements: 4 }

const land: PieceSpec = {
  name: 'land',
  build: still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub', primary: true }), sheet('shore', box(-4, -4, 0, 24, 24, 0.001))]),
  elements: 2,
  ground: { top: 1.5 },
  hits: { land: 'school:stub' },
}

// A stub mover: the harness only needs to be told which items move.
type Moving = DrawItem & { run?: { axis: 'x' | 'y'; by: number } }
const boatItem = (reducedMotion: boolean, x = 0): Moving => ({ ...crate('boat', box(x, 0, 0, 3, 1, 1)), ...(reducedMotion ? {} : { run: { axis: 'x', by: 20 } }) })
const moves = (it: DrawItem) => (it as Moving).run !== undefined
const boat: PieceSpec = { name: 'boat', build: ({ reducedMotion }) => [boatItem(reducedMotion)], elements: 4, moves }

// A span along x in three items, as the spec's bridge: the below item stops
// where the bus starts, and a rail runs along each kerb.
const TOP = 1.5
const bus = { id: 'bus', box: box(2, 1, TOP, 3, 2, 2) }
const span = (below: Box3): PieceSpec => ({
  name: 'span',
  build: still(() => [crate('span/below', below), crate('span/far', box(0, 0, TOP, 10, 0.5, 1)), crate('span/near', box(0, 3.5, TOP, 10, 0.5, 1))]),
  elements: 12,
  probes: [bus],
  before: [
    ['span/below', 'bus'],
    ['span/far', 'bus'],
    ['bus', 'span/near'],
  ],
})

describe('the piece harness', () => {
  it('harness runs the five checks on a stub piece', () => {
    expect(PIECE_CHECKS).toEqual(['count', 'depth', 'pick', 'determinism', 'reduced motion'])
    expect(checkPiece(scenery)).toEqual(PIECE_CHECKS)
    expect(checkPiece(land)).toEqual(PIECE_CHECKS)
    expect(checkPiece(boat)).toEqual(PIECE_CHECKS)
    expect(checkPiece(span(box(0, 0, 0, 10, 4, TOP)))).toEqual(PIECE_CHECKS)
  })

  it('counts drawn elements: a hatched polygon is two', () => {
    expect(drawnElements([crate('crate', box(0, 0, 0, 4, 4, 2))])).toBe(4)
    expect(drawnElements([sheet('a', box(0, 0, 0, 1, 1, 0)), sheet('b', box(2, 0, 0, 1, 1, 0))])).toBe(2)
  })

  describe('count', () => {
    it('fails a piece with one element too many', () => {
      expect(() => checkPiece({ ...scenery, elements: 3 })).toThrow(/count: crate draws 4 elements, its catalogue row says 3/)
    })
    it('fails a piece with one element too few', () => {
      expect(() => checkPiece({ ...scenery, elements: 5 })).toThrow(/count: crate draws 4 elements, its catalogue row says 5/)
    })
    it('takes an upper bound, and fails a piece over it', () => {
      expect(checkPiece({ ...scenery, elements: { atMost: 4 } })).toEqual(PIECE_CHECKS)
      expect(() => checkPiece({ ...scenery, elements: { atMost: 3 } })).toThrow(/count: crate draws 4 elements, its catalogue row says at most 3/)
    })
    it('fails an empty piece and a repeated item id', () => {
      expect(() => checkPiece({ ...scenery, build: still(() => []), elements: 0 })).toThrow(/count: crate has no items/)
      const twice = still(() => [crate('crate', box(0, 0, 0, 4, 4, 2)), crate('crate', box(8, 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: twice, elements: 8 })).toThrow(/count: crate repeats the item id crate/)
    })
  })

  describe('depth', () => {
    it('fails an item whose box does not bound what it paints', () => {
      const small = still(() => [{ ...crate('crate', box(0, 0, 0, 4, 4, 2)), box: box(0, 0, 0, 2, 2, 2) }])
      expect(() => checkPiece({ ...scenery, build: small })).toThrow(/depth: crate paints outside its box/)
    })
    it('allows the wobble its slack and no more', () => {
      const loose = still(() => [{ ...crate('crate', box(0, 0, 0, 4, 4, 2)), box: box(0.2, 0, 0, 3.8, 4, 2) }])
      expect(() => checkPiece({ ...scenery, build: loose })).toThrow(/depth: crate paints outside its box/)
      expect(checkPiece({ ...scenery, build: loose, slack: 0.3 })).toEqual(PIECE_CHECKS)
    })
    it('fails a ground sheet that rises above the height things stand at', () => {
      expect(() => checkPiece({ ...land, ground: { top: 1 } })).toThrow(/depth: land rises to 1.5, above the ground top 1/)
    })
    it('fails one box for deck and rail together: it overlaps the bus box', () => {
      expect(() => checkPiece(span(box(0, 0, 0, 10, 4, TOP + 1)))).toThrow(/depth: span\/below and bus overlap, so centre depth would decide/)
    })
    it('fails a pair in the wrong order', () => {
      const s = span(box(0, 0, 0, 10, 4, TOP))
      expect(() => checkPiece({ ...s, before: [['bus', 'span/far']] })).toThrow(/depth: bus must paint before span\/far, but no axis puts it behind/)
    })
    it('fails pairs that depthSort cannot all honour: three boxes in a ring', () => {
      // a is behind b along x, b behind c along y, c under a: each pair has its axis, the three have no order.
      const ring = still(() => [crate('a', box(0, 0, 2, 1, 4, 1)), crate('b', box(1, 0, 0, 1, 1, 3)), crate('c', box(0, 1, 0, 2, 3, 2))])
      const before: [string, string][] = [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'a'],
      ]
      expect(() => checkPiece({ name: 'ring', build: ring, elements: 12, before })).toThrow(/depth: \w must paint before \w, but depthSort paints it after/)
    })
    it('does not ask depthSort about two boxes that never meet on screen', () => {
      // a is behind b along x, yet b's centre is the shallower one; apart on screen, either order paints the same.
      const apart = still(() => [crate('a', box(0, 0, 0, 1, 1, 1)), crate('b', box(5, -100, 0, 1, 101, 1))])
      expect(checkPiece({ name: 'apart', build: apart, elements: 8, before: [['a', 'b']] })).toEqual(PIECE_CHECKS)
    })
    it('fails a box that is not a box', () => {
      const broken = still(() => [{ ...crate('crate', box(0, 0, 0, 4, 4, 2)), box: box(0, 0, 0, 4, Number.NaN, 2) }])
      expect(() => checkPiece({ ...scenery, build: broken })).toThrow(/depth: crate has a box that is not a box/)
    })
    it('fails a pair that names no item and no probe', () => {
      expect(() => checkPiece({ ...scenery, before: [['crate', 'ghost']] })).toThrow(/depth: no item or probe called ghost/)
    })
  })

  describe('pick', () => {
    it('fails scenery that is not inert', () => {
      const solid = still(() => [crate('crate', box(0, 0, 0, 4, 4, 2), {})])
      expect(() => checkPiece({ ...scenery, build: solid })).toThrow(/pick: crate is scenery, so it must be inert/)
    })
    it('fails scenery that carries a hit', () => {
      const hot = still(() => [crate('crate', box(0, 0, 0, 4, 4, 2), { hit: 'school:stub', primary: true })])
      expect(() => checkPiece({ ...scenery, build: hot })).toThrow(/pick: crate is scenery, so it must carry no hit/)
    })
    it('fails a place whose item carries the wrong hit, or none', () => {
      expect(() => checkPiece({ ...land, hits: { land: 'school:other' } })).toThrow(/pick: land must carry the hit school:other/)
      expect(() => checkPiece({ ...land, hits: { land: 'school:stub', shore: 'school:stub' } })).toThrow(/pick: shore must carry the hit school:stub/)
    })
    it('fails a hit for an item the piece does not have', () => {
      expect(() => checkPiece({ ...land, hits: { land: 'school:stub', ghost: 'plot:1' } })).toThrow(/pick: no item called ghost/)
    })
    it('fails a place that is inert', () => {
      const dead = still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub', primary: true, inert: true })])
      expect(() => checkPiece({ ...land, build: dead, elements: 1 })).toThrow(/pick: land names a place, so it must not be inert/)
    })
    it('fails a place with no painted shape to pick', () => {
      const hollow = still((): DrawItem[] => [{ id: 'land', box: box(0, 0, 0, 16, 16, 1.5), shapes: [flatRect(0, 0, 16, 16, 1.5, null as never)], hit: 'school:stub', primary: true }])
      expect(() => checkPiece({ ...land, build: hollow, elements: 1 })).toThrow(/pick: no point of land picks school:stub/)
    })
    it('fails a place hidden under another place', () => {
      const lid = still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub', primary: true }), sheet('lid', box(-1, -1, 1.5, 18, 18, 0.001), { hit: 'plot:1', primary: true })])
      expect(() => checkPiece({ ...land, build: lid, hits: { land: 'school:stub', lid: 'plot:1' }, ground: { top: 2 } })).toThrow(/pick: no point of land picks school:stub/)
    })
    it('fails a target with two named items, or none', () => {
      const two = still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub', primary: true }), sheet('more', box(20, 0, 0, 4, 4, 1.5), { hit: 'school:stub', primary: true })])
      expect(() => checkPiece({ ...land, build: two, hits: { land: 'school:stub', more: 'school:stub' } })).toThrow(/pick: school:stub has 2 items carrying its name, it needs exactly 1/)
      const none = still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub' })])
      expect(() => checkPiece({ ...land, build: none, elements: 1 })).toThrow(/pick: school:stub has 0 items carrying its name, it needs exactly 1/)
    })
    it('lets a piece say its target is named by another piece', () => {
      const part = still(() => [sheet('land', box(0, 0, 0, 16, 16, 1.5), { hit: 'school:stub' })])
      expect(checkPiece({ ...land, build: part, elements: 1, named: [] })).toEqual(PIECE_CHECKS)
    })
  })

  describe('determinism', () => {
    it('fails a piece that differs between two builds', () => {
      let n = 0
      const drift = still(() => [crate('crate', box(n++ * 0.001, 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: drift })).toThrow(/determinism: crate differs between two builds/)
    })
    it('fails a piece that reads Math.random, even when the result happens to match', () => {
      const lucky = still(() => [crate('crate', box(Math.floor(Math.random()), 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: lucky })).toThrow(/determinism: crate called Math.random/)
    })
    it('fails a piece that reads the clock', () => {
      const dated = still(() => [crate('crate', box(Date.now() * 0, 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: dated })).toThrow(/determinism: crate called Date.now/)
      const timed = still(() => [crate('crate', box(performance.now() * 0, 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: timed })).toThrow(/determinism: crate called performance.now/)
    })
    it('puts the real Math.random and clock back afterwards', () => {
      const random = Math.random
      const now = Date.now
      checkPiece(scenery)
      expect(() => checkPiece({ ...scenery, build: still(() => [crate('crate', box(Math.random(), 0, 0, 4, 4, 2))]) })).toThrow()
      expect(Math.random).toBe(random)
      expect(Date.now).toBe(now)
    })
  })

  describe('reduced motion', () => {
    it('fails a mover that still moves under reduced motion', () => {
      expect(() => checkPiece({ ...boat, build: () => [boatItem(false)] })).toThrow(/reduced motion: boat still moves boat under reduced motion/)
    })
    it('fails a mover whose still frame is not its place in the draw list', () => {
      expect(() => checkPiece({ ...boat, build: ({ reducedMotion }) => [boatItem(reducedMotion, reducedMotion ? 5 : 0)] })).toThrow(/reduced motion: boat is drawn differently under reduced motion/)
    })
    it('fails a mover in which nothing moves', () => {
      expect(() => checkPiece({ ...boat, build: () => [boatItem(true)] })).toThrow(/reduced motion: boat is a mover, but none of its items moves/)
    })
    it('fails a piece that does not move yet changes under reduced motion', () => {
      const shy: PieceBuild = ({ reducedMotion }) => (reducedMotion ? [crate('crate', box(0, 0, 0, 4, 4, 2))] : [crate('crate', box(1, 0, 0, 4, 4, 2))])
      expect(() => checkPiece({ ...scenery, build: shy })).toThrow(/reduced motion: crate does not move, yet it changes under reduced motion/)
    })
  })
})
