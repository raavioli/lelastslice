import { bandOf, type Cam } from './camera'
import { visibleLabels, type ShownLabel } from './labels'
import type { World } from './world'

/**
 * The labels of a view with the "new school" of every plot as it shows when that plot is the picked one. In the far band
 * a plot's name shows only for the picked plot (rule: plot-name-fair-size), so a test of where the 8 names stand asks
 * once for each plot. Any other label is as the plain view has it. For tests only.
 */
export function labelsWithPlots(w: World, cam: Cam, vw: number, vh: number, open: number[], focus = 'campus'): ShownLabel[] {
  const base = visibleLabels(w, cam, vw, vh, open, focus)
  if (bandOf(cam.s) === 'near') return base // every plot name shows in the near band, as the plain view has it
  const plots = w.labels.filter((l) => l.level === 'plot')
  const own = plots.flatMap((p) => visibleLabels(w, cam, vw, vh, open, p.ref).filter((l) => l.id === p.id))
  return [...base.filter((l) => l.level !== 'plot' || !plots.some((p) => p.id === l.id)), ...own]
}
