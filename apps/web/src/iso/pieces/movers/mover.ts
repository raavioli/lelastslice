// A mover: a boat or an eco bus (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Motion and reduced
// motion").
//
// A mover is one draw list item that also says how it runs. Its place in the
// draw list is its still frame, the start of its run. The scene moves the
// item's own element by a CSS transform from there, `runOffset` iso units in
// `seconds`; the draw list is never rebuilt for a frame of motion. A mover is
// drawn heading up its axis and `by` is above 0, so it never backs up.
import type { DrawItem, Shape } from '../../drawlist'
import { project, type Box3, type Pt } from '../../iso'

export type Axis = 'x' | 'y'

// `by` world units along `axis`, taking `seconds`.
export type Run = { axis: Axis; by: number; seconds: number }

export type Mover = DrawItem & { run?: Run }

// Whether an item is a mover that runs. Under reduced motion none does.
export const isMoving = (it: DrawItem): boolean => (it as Mover).run !== undefined

// A box that holds a still box at every point of its run.
export function runBox(still: Box3, run: Pick<Run, 'axis' | 'by'>): Box3 {
  if (run.axis === 'x') return { ...still, x: Math.min(still.x, still.x + run.by), w: still.w + Math.abs(run.by) }
  return { ...still, y: Math.min(still.y, still.y + run.by), d: still.d + Math.abs(run.by) }
}

// How far the run carries the item's element, in iso units: a straight line
// on screen, down one world axis.
export function runOffset(run: Pick<Run, 'axis' | 'by'>): Pt {
  return run.axis === 'x' ? project(run.by, 0, 0) : project(0, run.by, 0)
}

// `still` bounds the shapes as drawn, at the start of the run.
export function mover(id: string, still: Box3, shapes: Shape[], run: Run, opts: { reducedMotion: boolean }): Mover {
  const box = runBox(still, run) // rule: mover-box-bounds-run
  const item: Mover = { id, box, shapes, run }
  item.inert = true // rule: mover-is-scenery
  if (opts.reducedMotion) delete item.run // rule: mover-still-under-reduced-motion
  return item
}
