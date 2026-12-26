// The draw list: plain data that the SVG renderer
// paints. Coordinates are iso screen units from iso.ts `project`; a renderer
// maps them to pixels with the camera: px = (p - cam.c) * cam.s + viewport / 2.
// Items are in painter's order, back to front; shapes inside an item are
// painted in array order.
import type { Box3 } from './iso'

// A flat colour, or a pattern laid on the ground plane. Pattern cells are in
// world units; map them to iso units with the matrix [1 0.5 -1 0.5 0 0]
// (world x to (1, 0.5), world y to (-1, 0.5)).
export type Paint =
  | string
  | { pattern: 'checker' | 'grid'; a: string; b: string; cell: number; joint?: number } // joint: the width of a grid line, in world units; a checker ignores it

// The id a pattern paint gets in the SVG defs.
export function patternId(p: Exclude<Paint, string>): string {
  const joint = p.joint === undefined ? '' : `-j${String(p.joint).replace('.', '_')}`
  return `pat-${p.pattern}-${p.a.slice(1)}-${p.b.slice(1)}-${String(p.cell).replace('.', '_')}${joint}`
}

export type Stroke = {
  color: string
  width: number
  // 'px' keeps the same screen width at every zoom; 'iso' scales with the world.
  unit: 'px' | 'iso'
  dash?: number[] // in the same unit as width
  join?: 'round' | 'miter'
  cap?: 'round' | 'butt'
}

export type Shape =
  | {
      kind: 'poly'
      pts: number[] // closed ring, flat [x0, y0, x1, y1, ...]
      fill: Paint | null
      stroke: Stroke | null
      hatch?: boolean // overlay diagonal ink hatching at a fixed screen density
      alpha?: number // fill opacity, above 0 to 1; written on this polygon alone, never a group
    }
  | { kind: 'line'; pts: number[]; stroke: Stroke } // open polyline
  // A picture shown as it was exported, scaled uniformly and nothing else (backlog/docs/specs/doc-19 - LLS-184-Icograms-stadium-and-the-picture-path.md,
  // section 2). pts is [left, top, right, bottom] in iso units, so a lift moves it like any point pairs; size is the file's own width and height.
  | { kind: 'image'; href: string; pts: number[]; size: [number, number] }
  // A closed ring that paints nothing and takes the pointer: the click and focus area of a picture.
  | { kind: 'area'; pts: number[] }
  | {
      kind: 'text'
      text: string
      // Affine matrix [a b c d e f] from text space (font units, y down) to iso units.
      m: [number, number, number, number, number, number]
      size: number // font size in text space units
      font: 'body' | 'display'
      fill: string
    }

// How a building part fades when the camera opens that building (see fade.ts).
export type Fade = { building: number; part: 'roof' | 'front' }

export type DrawItem = {
  id: string
  box: Box3 // world bounds, used for the depth sort and culling
  shapes: Shape[]
  hit?: string // target id this item belongs to; clicking it flies there
  primary?: boolean // the one item that carries the target's accessible name
  fade?: Fade
  inert?: boolean // scenery: takes no pointer events, so a click goes through to what lies beneath
  channel?: number // course index whose selected season this item shows
}

export const INK = '#2b2b2b'
export const ink = (width = 1.4): Stroke => ({ color: INK, width, unit: 'px', join: 'round' })
