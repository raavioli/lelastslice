// The "new school" marker of an empty plot: the words drawn beside it, its
// accessible name and what activating it announces (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Zoom bands and labels" and "Keyboard reach and accessible names"). An
// empty plot is a coming soon target: it has no page and no window.
//
// The marker is words and a place for them, not shapes. The plot's land
// (pieces/ground) carries the hit this module names, the world turns the
// label into a world label and the name into a target, and the signpost
// (signpost.ts) is the drawn sign.
//
// The label's words and its place under the plot come from the design
// generator, scratch/lls-briefs/gen-a4.mjs line 743. The generator wrote it 7
// units under the slot centre, which is on the road that runs through every
// slot; here it hangs under the plot at its shore, clear of that road, and has
// other places for where that one is taken (`plotNameSpots` in names.ts).
import { plotNameSpots, type NameSpot } from '../../names'
import type { Slot } from '../../slots'
import type { Rect } from '../ground/island'

/** The words drawn beside every empty plot. */
export const PLOT_LABEL = 'new school'

export type PlotMarker = {
  /** The plot's number, from 1 in slot order: plot 1 is the slot the next school takes. */
  n: number
  slot: Slot
  /** The target id the plot's land carries. */
  hit: string
  /** The accessible name. It holds the visible label (WCAG 2.5.3). */
  name: string
  /** Written to the Announcements status region when the plot is activated. */
  announce: string
  /** The drawn label: shown in both zoom bands, in the small size and the soft ink colour. `spots` are the places it may take, best first; `at` is the first, until the world settles it. */
  label: { id: string; text: string; at: { x: number; y: number; z: number }; drop?: boolean; ref: string; spots: NameSpot[] }
}

/** The marker of plot `n`, counted from 1, on the plot at `slot`; its name hangs under the middle of the plot's `rect`. */
export function plotMarker(n: number, slot: Slot, rect: Rect): PlotMarker {
  const spots = plotNameSpots({ x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2 })
  const first = spots[0]!
  const hit = `plot:${n}`
  const name = `New school plot ${n}` // rule: plot-name-holds-its-label
  return {
    n,
    slot,
    hit,
    name,
    announce: `${name}: coming soon`,
    label: { id: `${hit}/label`, text: PLOT_LABEL, at: first.at, ...(first.drop ? { drop: true } : {}), ref: hit, spots },
  }
}

/** One marker for each empty plot; `plots` are in slot order, so the first is plot 1, and `rects` are their rects in the same order. */
export function plotMarkers(plots: readonly Slot[], rects: readonly Rect[]): PlotMarker[] {
  return plots.map((slot, k) => {
    let n = k
    n += 1 // rule: plots-number-from-one
    return plotMarker(n, slot, rects[k]!)
  })
}
