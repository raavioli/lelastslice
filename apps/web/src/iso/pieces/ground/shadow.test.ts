// The shadow sheet: one sun, one polygon of ink at one alpha under everything that stands (LLS-171 ground slice, spec section 6, "Shadows").
import { describe, expect, it } from 'vitest'
import { campusCatalogue } from '../../campusFixture'
import { buildCampusLayout } from '../../layout'
import { C, faces } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { SHADOW_ALPHA, SUN, shadowRing, shadows, type Caster } from './shadow'

const area = (ring: [number, number][]) => ring.reduce((a, [x, y], i) => a + (x * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * y), 0) / 2
const A: Caster = { id: 'a', h: 5, rect: { x0: 0, y0: 20, x1: 10, y1: 26 } }
const B: Caster = { id: 'b', h: 3, rect: { x0: 8, y0: 22, x1: 16, y1: 28 } }
const ROUND: Caster = { id: 'r', h: 2.2, at: [20, 24], r: 1.9 }
const polys = (items: ReturnType<typeof shadows>) => items.flatMap((i) => i.shapes).flatMap((s) => (s.kind === 'poly' ? [s] : []))

describe('shadows', () => {
  it('follows the five piece rules, 1 element, on two casters', () => {
    checkPiece({ name: 'shadows', build: () => shadows([A, ROUND]), elements: 1, ground: { top: ISLAND_TOP } })
  })

  it('S1 throws a box shadow toward +x and back along y, as long as the box is tall', () => {
    const ring = shadowRing({ id: 'x', h: 5, rect: { x0: 0, y0: 0, x1: 10, y1: 6 } })
    const want = [[0, 6], [0, 0], [3.1, -1.7], [13.1, -1.7], [13.1, 4.3], [10, 6]]
    expect(ring).toHaveLength(6)
    ring.forEach(([x, y], k) => {
      expect(x).toBeCloseTo(want[k]![0]!, 9)
      expect(y).toBeCloseTo(want[k]![1]!, 9)
    })
  })

  it('S2 falls on the side of the face that is drawn dark', () => {
    expect(SUN.x).toBeGreaterThan(0)
    expect(SUN.y).toBeLessThan(0)
    const f = faces(C.brick)
    expect(f.right).not.toBe(f.left)
    // The darker face is the +x one, the side the shadow falls toward: the right face has the lower channel sum.
    const lum = (hex: string) => [1, 3, 5].reduce((a, i) => a + parseInt(hex.slice(i, i + 2), 16), 0)
    expect(lum(f.right as string)).toBeLessThan(lum(f.left as string))
  })

  it('S3 is one polygon of ink at one alpha, however the shadows overlap', () => {
    const items = shadows([A, B, ROUND])
    expect(items).toHaveLength(1)
    expect(items[0]!.id).toBe('shadows')
    expect(items[0]!.shapes).toHaveLength(1)
    expect(items[0]!.shapes[0]).toMatchObject({ kind: 'poly', fill: C.ink, alpha: SHADOW_ALPHA, stroke: null })
    expect(SHADOW_ALPHA).toBe(0.2)
    expect(items[0]!.inert).toBe(true)
  })

  it('S4 winds every ring the same way', () => {
    expect(area(shadowRing(A))).toBeGreaterThan(0)
    expect(area(shadowRing(ROUND))).toBeGreaterThan(0)
    expect(area([...shadowRing(A)].reverse())).toBeLessThan(0)
  })

  it('S6 draws an ellipse caster with the round ring code: n points (32 for the stadium), wound the same way, radii rx and ry', () => {
    const e = { id: 'e', h: 5, at: [30, 40] as [number, number], rx: 6, ry: 4, n: 32 }
    const foot = shadowRing({ ...e, h: 0 })
    expect(foot).toHaveLength(32)
    expect(Math.max(...foot.map((p) => p[0])) - Math.min(...foot.map((p) => p[0]))).toBeCloseTo(12, 9)
    expect(Math.max(...foot.map((p) => p[1])) - Math.min(...foot.map((p) => p[1]))).toBeCloseTo(8, 9)
    expect(area(shadowRing(e))).toBeGreaterThan(0)
    const [a, b] = [SUN.x * 5, SUN.y * 5]
    expect(shadowRing(e)[0]).toEqual([30 + a + 6, 40 + b])
  })

  it('S5 throws no shadow onto the water', () => {
    expect(shadows([{ id: 'sea', h: 5, rect: { x0: 140, y0: 140, x1: 160, y1: 154 } }])).toEqual([])
    const hall = buildCampusLayout(campusCatalogue).buildings[0]!.box
    const beside: Caster = { id: 'hall', h: 5, rect: { x0: hall.x, y0: hall.y, x1: hall.x + hall.w, y1: hall.y + hall.d } }
    const items = shadows([{ id: 'sea', h: 5, rect: { x0: 140, y0: 140, x1: 160, y1: 154 } }, beside])
    expect(items).toHaveLength(1)
    expect(polys(items)[0]!.pts).toHaveLength(14) // that hall's 7 points only
  })
})
