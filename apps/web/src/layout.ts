import type { Catalogue } from './catalogue'

export type Box = { x: number; y: number; w: number; h: number }
export type Kind = 'campus' | 'school' | 'course' | 'season' | 'episode'

export type LayoutNode = {
  id: string
  kind: Kind
  title: string
  box: Box
  children: LayoutNode[]
}

const PAD = 16
const GAP = 16
const HEADER: Record<Kind, number> = { campus: 0, school: 48, course: 40, season: 32, episode: 0 }
const CHAR_W: Record<Kind, number> = { campus: 0, school: 16, course: 13, season: 10, episode: 8 }
const EPISODE_H = 56

type Spec = { id: string; kind: Kind; title: string; children: Spec[] }

function specs(c: Catalogue): Spec {
  return {
    id: 'campus',
    kind: 'campus',
    title: 'Campus',
    children: c.schools.map((s) => ({
      id: s.slug,
      kind: 'school',
      title: s.title,
      children: s.courses.map((co) => ({
        id: `${s.slug}/${co.slug}`,
        kind: 'course',
        title: co.title,
        children: co.seasons.map((se) => ({
          id: `${s.slug}/${co.slug}/${se.slug}`,
          kind: 'season',
          title: se.title,
          children: se.episodes.map((e) => ({
            id: `${s.slug}/${co.slug}/${se.slug}/${e.slug}`,
            kind: 'episode',
            title: e.title,
            children: [],
          })),
        })),
      })),
    })),
  }
}

function shift(n: LayoutNode, dx: number, dy: number): void {
  n.box.x += dx
  n.box.y += dy
  for (const c of n.children) shift(c, dx, dy)
}

// Builds a node with its top left corner at the origin; children sit in one row.
function build(s: Spec): LayoutNode {
  const labelW = s.title.length * CHAR_W[s.kind] + 2 * PAD
  if (s.kind === 'episode') {
    return { id: s.id, kind: s.kind, title: s.title, box: { x: 0, y: 0, w: Math.max(120, labelW), h: EPISODE_H }, children: [] }
  }
  const kids = s.children.map(build)
  let cursor = PAD
  let rowH = 0
  for (const k of kids) {
    shift(k, cursor, HEADER[s.kind] + PAD)
    cursor += k.box.w + GAP
    rowH = Math.max(rowH, k.box.h)
  }
  const rowW = kids.length > 0 ? cursor - GAP + PAD : 2 * PAD
  const h = HEADER[s.kind] + PAD + (kids.length > 0 ? rowH : 24) + PAD
  const w = Math.max(rowW, s.kind === 'campus' ? 0 : labelW, 160)
  return { id: s.id, kind: s.kind, title: s.title, box: { x: 0, y: 0, w, h }, children: kids }
}

export function layoutCatalogue(c: Catalogue): LayoutNode {
  return build(specs(c))
}

// The view box that frames a node with a margin around it.
export function frameBox(b: Box, margin = 24): Box {
  return { x: b.x - margin, y: b.y - margin, w: b.w + 2 * margin, h: b.h + 2 * margin }
}

export function viewBoxString(b: Box): string {
  return `${b.x} ${b.y} ${b.w} ${b.h}`
}

// The chain of nodes from the root (excluded) down to the node with this id.
export function trailTo(root: LayoutNode, id: string): LayoutNode[] {
  for (const c of root.children) {
    if (c.id === id) return [c]
    const sub = trailTo(c, id)
    if (sub.length > 0) return [c, ...sub]
  }
  return []
}
