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
  /** The plot's number, from 1 in slot order: plot 1 is the slot the next school takes. An annex site follows the slot plots. */
  n: number
  /** The land slot the plot stands on; absent for an annex site (pieces/ground/annex.ts), which stands on the open lawn. */
  slot?: Slot
  /** The target id the plot's land carries. */
  hit: string
  /** The accessible name. It holds the visible label (WCAG 2.5.3). */
  name: string
  /** Written to the Announcements status region when the plot is activated. */
  announce: string
  /** The planned school this plot holds, when the plan gives it one: its plan code, its title and how many courses the plan lists. */
  planned?: { code: string; title: string; n: number }
  /** How many slabs the plot's ground draws: the plan's count, capped at what a site holds (set by the layout). */
  slabs?: number
  /** The drawn label: shown in both zoom bands, in the small size and the soft ink colour. `spots` are the places it may take, best first; `at` is the first, until the world settles it. A planned school's label carries `planned` and its plan `code`, which a narrow view writes instead of the title. */
  label: { id: string; text: string; at: { x: number; y: number; z: number }; drop?: boolean; ref: string; spots: NameSpot[]; planned?: true; code?: string }
}

/** The marker of plot `n`, counted from 1, at `slot` (none for an annex site); its name hangs under the middle of the plot's `rect`. A plot that holds a planned school takes the school's words. */
export function plotMarker(n: number, slot: Slot | undefined, rect: Rect, planned?: { code: string; title: string; n: number }): PlotMarker {
  const spots = plotNameSpots({ x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2 })
  const first = spots[0]!
  const hit = `plot:${n}`
  let name = `New school plot ${n}` // rule: plot-name-holds-its-label
  if (planned) name = `Planned school: ${planned.title} (${planned.code}), ${planned.n} ${planned.n === 1 ? 'course' : 'courses'} planned` // rule: planned-plot-names-its-school
  const where = { at: first.at, ...(first.drop ? { drop: true } : {}), ref: hit, spots }
  return {
    n,
    ...(slot ? { slot } : {}),
    hit,
    name,
    announce: planned ? `${name}: not open yet` : `${name}: coming soon`,
    ...(planned ? { planned } : {}),
    label: { id: `${hit}/label`, text: planned ? planned.title : PLOT_LABEL, ...where, ...(planned ? { planned: true as const, code: planned.code } : {}) },
  }
}

/**
 * One marker for each plot; `plots` are the land slots of the free plots in slot order followed by one `undefined` for each annex site,
 * `rects` their rects in the same order, and `planned` the planned school each holds, from the first: a plot past the last planned
 * school is a "new school" plot.
 */
export function plotMarkers(plots: readonly (Slot | undefined)[], rects: readonly Rect[], planned: readonly { code: string; title: string; n: number }[] = []): PlotMarker[] {
  return plots.map((slot, k) => {
    let n = k
    n += 1 // rule: plots-number-from-one
    return plotMarker(n, slot, rects[k]!, planned[k])
  })
}
