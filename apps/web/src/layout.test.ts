import { describe, expect, it } from 'vitest'
import { fixture } from './fixture'
import { layoutCatalogue, type Box, type LayoutNode } from './layout'

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

const all = (n: LayoutNode): LayoutNode[] => [n, ...n.children.flatMap(all)]

describe('layoutCatalogue', () => {
  const root = layoutCatalogue(fixture)
  const nodes = all(root)

  it('gives every school, course, season and episode a box', () => {
    const count = (k: string) => nodes.filter((n) => n.kind === k).length
    expect(count('school')).toBe(2)
    expect(count('course')).toBe(3)
    expect(count('season')).toBe(5)
    expect(count('episode')).toBe(10)
    for (const n of nodes) {
      expect(n.box.w).toBeGreaterThan(0)
      expect(n.box.h).toBeGreaterThan(0)
    }
  })

  it('keeps children inside their parent box', () => {
    for (const n of nodes) {
      for (const c of n.children) expect(inside(c.box, n.box)).toBe(true)
    }
  })

  it('never overlaps sibling boxes', () => {
    for (const n of nodes) {
      for (let i = 0; i < n.children.length; i++) {
        for (let j = i + 1; j < n.children.length; j++) {
          expect(overlap(n.children[i]!.box, n.children[j]!.box)).toBe(false)
        }
      }
    }
  })

  it('gives every node a unique id', () => {
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length)
  })
})
