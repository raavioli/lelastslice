import { depthOf, screenBounds, type Box3, type Rect } from './iso'

const EPS = 1e-6

// Which of two boxes must be painted first.
// -1: a first. 1: b first. 0: no constraint (their projections cannot overlap).
//
// The viewer looks along (1, 1, 1 / ZS), so a box wholly on the low side of
// an axis is behind. Two disjoint boxes separated on two axes in opposite
// senses cannot overlap on screen, so that conflict means "no constraint".
// Interpenetrating boxes have no exact answer; their centre depth decides.
export function compareBoxes(a: Box3, b: Box3): -1 | 0 | 1 {
  let aFirst = false
  let bFirst = false
  if (a.x + a.w <= b.x + EPS) aFirst = true
  if (b.x + b.w <= a.x + EPS) bFirst = true
  if (a.y + a.d <= b.y + EPS) aFirst = true
  if (b.y + b.d <= a.y + EPS) bFirst = true
  if (a.z + a.h <= b.z + EPS) aFirst = true
  if (b.z + b.h <= a.z + EPS) bFirst = true
  if (aFirst && !bFirst) return -1
  if (bFirst && !aFirst) return 1
  if (aFirst && bFirst) return 0
  const da = centreDepth(a)
  const db = centreDepth(b)
  return da < db ? -1 : da > db ? 1 : 0
}

export function centreDepth(b: Box3): number {
  return depthOf(b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2)
}

const overlaps = (p: Rect, q: Rect) =>
  p.x < q.x + q.w - EPS && q.x < p.x + p.w - EPS && p.y < q.y + q.h - EPS && q.y < p.y + p.h - EPS

// Painter's order: indices of `boxes`, back to front.
// Builds "a before b" edges only for pairs whose screen bounds overlap, then
// takes a topological order, breaking ties (and any cycle) by centre depth.
export function depthSort(boxes: Box3[]): number[] {
  const n = boxes.length
  const rects = boxes.map(screenBounds)
  const depth = boxes.map(centreDepth)
  const after: number[][] = Array.from({ length: n }, () => [])
  const indeg = new Array<number>(n).fill(0)

  // Sweep along screen x so only horizontally overlapping pairs are tested.
  const byLeft = [...Array(n).keys()].sort((i, j) => rects[i]!.x - rects[j]!.x)
  for (let a = 0; a < n; a++) {
    const i = byLeft[a]!
    const ri = rects[i]!
    for (let b = a + 1; b < n; b++) {
      const j = byLeft[b]!
      const rj = rects[j]!
      if (rj.x >= ri.x + ri.w - EPS) break
      if (!overlaps(ri, rj)) continue
      const c = compareBoxes(boxes[i]!, boxes[j]!)
      if (c < 0) {
        after[i]!.push(j)
        indeg[j]!++
      } else if (c > 0) {
        after[j]!.push(i)
        indeg[i]!++
      }
    }
  }

  const heap = new MinHeap((i) => depth[i]!)
  for (let i = 0; i < n; i++) if (indeg[i] === 0) heap.push(i)
  const done = new Array<boolean>(n).fill(false)
  const order: number[] = []
  while (order.length < n) {
    let i = heap.pop()
    if (i === undefined) {
      // A cycle: release the shallowest remaining box.
      let best = -1
      for (let k = 0; k < n; k++) if (!done[k] && (best < 0 || depth[k]! < depth[best]!)) best = k
      i = best
    }
    if (done[i]) continue
    done[i] = true
    order.push(i)
    for (const j of after[i]!) {
      indeg[j]!--
      if (indeg[j] === 0 && !done[j]) heap.push(j)
    }
  }
  return order
}

class MinHeap {
  private a: number[] = []
  constructor(private key: (i: number) => number) {}
  push(v: number) {
    const a = this.a
    a.push(v)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.key(a[p]!) <= this.key(a[i]!)) break
      ;[a[p], a[i]] = [a[i]!, a[p]!]
      i = p
    }
  }
  pop(): number | undefined {
    const a = this.a
    if (a.length === 0) return undefined
    const top = a[0]
    const last = a.pop()!
    if (a.length > 0) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && this.key(a[l]!) < this.key(a[m]!)) m = l
        if (r < a.length && this.key(a[r]!) < this.key(a[m]!)) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i]!, a[m]!]
        i = m
      }
    }
    return top
  }
}
