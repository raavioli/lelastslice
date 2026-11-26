// Drawing helpers shared by the movers and the halls.
//
// One shape is one drawn SVG element, and a piece has a budget of shapes
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue"). The mockup generator met its
// budgets by putting many small parts into one SVG path. A draw list polygon
// is one closed ring, so `chain` and `sides` get the same saving by walking
// one ring through every part.
import { ink, type DrawItem, type Paint, type Shape, type Stroke } from '../../drawlist'
import { ZS, type Box3 } from '../../iso'
import { jitterShapes } from '../../jitter'
import { line, poly } from '../../shapes'

// A world point: x, y, z.
export type P3 = [number, number, number]

// The thin ink outline of small detail (the generator's THIN).
export const THIN: Stroke = ink(0.8)

const same = (a: P3, b: P3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

// One ring through several loops. Each loop runs from where the ring enters it
// to where the ring leaves it. The ring walks every loop on the way out, and on
// the way back it closes each loop and walks each bridge again, so a bridge
// holds no area. With an outline, a bridge shows as one line: lay it where a
// line belongs, such as along a window sill. A loop of one point is a corner
// for the bridge to turn at.
export function chain(loops: P3[][]): P3[] {
  const out: P3[] = []
  const add = (p: P3) => {
    if (out.length === 0 || !same(out[out.length - 1]!, p)) out.push(p)
  }
  for (const loop of loops) for (const p of loop) add(p)
  for (let k = loops.length - 1; k >= 0; k--) {
    const loop = loops[k]!
    if (k < loops.length - 1) add(loop[loop.length - 1]!)
    add(loop[0]!)
  }
  while (out.length > 1 && same(out[0]!, out[out.length - 1]!)) out.pop()
  return out
}

// The side faces of an upright prism that a viewer sees, as one ring, with the
// crease between two faces drawn. `fp` is a convex footprint, wound either way.
export function sides(fp: [number, number][], z0: number, z1: number): P3[] {
  const n = fp.length
  let area = 0
  for (let i = 0; i < n; i++) {
    const [ax, ay] = fp[i]!
    const [bx, by] = fp[(i + 1) % n]!
    area += ax * by - bx * ay
  }
  const sg = area > 0 ? 1 : -1
  // The viewer looks along (1, 1): a face is seen when its outward normal has x + y above 0.
  const seen = fp.map(([ax, ay], i) => {
    const [bx, by] = fp[(i + 1) % n]!
    return ((by - ay) - (bx - ax)) * sg > 1e-6
  })
  const first = seen.findIndex((s, i) => s && !seen[(i + n - 1) % n])
  if (first < 0) return []
  const run: [number, number][] = [fp[first]!]
  for (let i = first; seen[i % n] && run.length <= n; i++) run.push(fp[(i + 1) % n]!)
  const out: P3[] = run.map(([x, y]): P3 => [x, y, z0])
  for (let k = run.length - 1; k >= 0; k--) {
    const [x, y] = run[k]!
    out.push([x, y, z1])
    if (k > 0 && k < run.length - 1) out.push([x, y, z0], [x, y, z1])
  }
  return out
}

// A circle on screen around a world point, `r` iso units across its radius:
// a head, a leaf, a puff of smoke. The points stand in an upright plane that
// faces the viewer.
export function ball(c: P3, r: number, n = 10): P3[] {
  const out: P3[] = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n
    const dx = r * Math.cos(t)
    const dy = r * Math.sin(t)
    out.push([c[0] + dx / 2, c[1] - dx / 2, c[2] - dy / ZS])
  }
  return out
}

// A circle lying flat at height z, such as a ripple.
export function hoop(c: P3, rad: number, n = 18): P3[] {
  const out: P3[] = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n
    out.push([c[0] + rad * Math.cos(t), c[1] + rad * Math.sin(t), c[2]])
  }
  return out
}

// Collects the shapes of one item and the world points they pass through, so
// the item's box bounds what it paints.
export function sketch() {
  const shapes: Shape[] = []
  const seen: P3[] = []
  const note = (list: P3[]) => {
    for (const p of list) seen.push(p)
    return list
  }
  const box = (): Box3 => {
    const lo: P3 = [Infinity, Infinity, Infinity]
    const hi: P3 = [-Infinity, -Infinity, -Infinity]
    for (const p of seen) {
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k]!, p[k]!)
        hi[k] = Math.max(hi[k]!, p[k]!)
      }
    }
    return { x: lo[0], y: lo[1], z: lo[2], w: hi[0] - lo[0], d: hi[1] - lo[1], h: hi[2] - lo[2] }
  }
  return {
    // A filled polygon; pass `null` as the stroke for no outline.
    poly(list: P3[], fill: Paint | null, stroke: Stroke | null = ink()): void {
      shapes.push(poly(note(list), fill, stroke))
    },
    // An open line.
    line(list: P3[], stroke: Stroke): void {
      shapes.push(line(note(list), stroke))
    },
    box,
    // The item: its shapes wobbled by `amp` iso units, as every campus item is.
    item(id: string, amp: number, extra: Partial<DrawItem> = {}): DrawItem {
      return { id, box: box(), shapes: jitterShapes(shapes, amp), ...extra }
    },
  }
}

export type Sketch = ReturnType<typeof sketch>
