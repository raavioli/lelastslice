// The breakwater: two stone arms and a beacon round the harbour mouth (LLS-171 slice 1, spec section 6, "Breakwater arm" and
// "Beacon"; tests D1 and D2 of section 7).
import { describe, expect, it } from 'vitest'
import { compareBoxes } from '../../depth'
import { unproject } from '../../iso'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { BERTHS, boat, type Berth } from '../movers/boats'
import { breakwater } from './breakwater'

const berth = (id: string): Berth => BERTHS.find((b) => b.id === id)!
const fishing = berth('fishing-boat-1')
const sail = berth('sail-boat-1')
const probes = [fishing, sail].map((b) => ({ id: b.id, box: boat(b, { reducedMotion: true }).box }))
const before: [string, string][] = [['breakwater/arm-y', 'fishing-boat-1'], ['fishing-boat-1', 'breakwater/arm-x'], ['breakwater/arm-x', 'sail-boat-1']]

describe('breakwater', () => {
  it('follows the five piece rules, 8 elements', () => {
    checkPiece({ name: 'breakwater', build: () => breakwater(), elements: 8, probes, before })
  })

  it('has the two arms and the beacon, three, three and two shapes', () => {
    expect(breakwater().map((it) => [it.id, it.shapes.length, it.inert])).toEqual([['breakwater/arm-y', 3, true], ['breakwater/arm-x', 3, true], ['breakwater/beacon', 2, true]])
    expect(breakwater().map((it) => it.box)).toEqual([
      { x: -33, y: 94, z: 0, w: 5, d: 40, h: 1.2 },
      { x: -33, y: 134, z: 0, w: 41, d: 5, h: 1.2 },
      { x: 5.5, y: 136, z: 1.2, w: 1, d: 1, h: 2.8 },
    ])
  })

  it('paints the arm in stone, its top lighter, its stones dark; the lamp is cheese', () => {
    const [arm, , beacon] = breakwater()
    expect(arm!.shapes.map((s) => s.kind === 'poly' && s.fill)).toEqual([C.stoneSide, C.stone, C.stoneDark])
    expect(beacon!.shapes[1]).toMatchObject({ kind: 'poly', fill: C.cheese })
  })

  // D1
  it('a basin boat sorts after the far arm and before the near arm, by a separating axis', () => {
    checkPiece({ name: 'breakwater with boats', build: () => breakwater(), elements: 8, probes, before })
    // Control: a basin boat whose run reaches into the x arm (it starts at y 130, not 104) shares its volume, so no axis puts it before the arm.
    const inArm = [{ id: fishing.id, box: boat({ ...fishing, at: [-18, 130] }, { reducedMotion: true }).box }, probes[1]!]
    expect(() => checkPiece({ name: 'boat in the arm', build: () => breakwater(), elements: 8, probes: inArm, before })).toThrow(/^depth: fishing-boat-1 and breakwater\/arm-x overlap/)
  })

  // D2
  it('the two arms and the beacon share no volume', () => {
    const [a, b, c] = breakwater().map((it) => it.box)
    const volume = (p: typeof a, q: typeof a) => p!.x < q!.x + q!.w && q!.x < p!.x + p!.w && p!.y < q!.y + q!.d && q!.y < p!.y + p!.d && p!.z < q!.z + q!.h && q!.z < p!.z + p!.h
    for (const [p, q] of [[a, b], [a, c], [b, c]] as const) {
      expect(volume(p, q)).toBe(false)
      expect(compareBoxes(p!, q!)).not.toBe(0)
    }
  })

  it('lays the stones every 4 units, each moved across the arm by at most one unit', () => {
    const [, armX] = breakwater()
    const top = armX!.shapes[2]!
    if (top.kind !== 'poly') throw new Error('stones are a polygon')
    // The first ring of the joined stones holds 8 points, 16 numbers; its mean is the stone's middle on screen.
    const c = (k: number) => [0, 1].map((a) => [...Array(8).keys()].reduce((sum, m) => sum + top.pts[k * 18 + 2 * m + a]!, 0) / 8) as [number, number]
    const mids = [0, 1, 2].map((k) => unproject(c(k)[0], c(k)[1], 1.2))
    expect(mids.map((m) => Math.round(m.x))).toEqual([-31, -27, -23])
    const across = mids.map((m) => m.y - 136.5)
    for (const a of across) expect(Math.abs(a)).toBeLessThanOrEqual(1)
    expect(new Set(across.map((a) => a.toFixed(2))).size).toBeGreaterThan(1) // rule: breakwater-stones-by-hash
  })
})
