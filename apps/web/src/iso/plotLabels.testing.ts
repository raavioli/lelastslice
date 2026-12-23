import { bandOf, type Cam } from './camera'
import { pickedPlotLabels, visibleLabels, type ShownLabel } from './labels'
import type { World } from './world'

/**
 * The labels of a view with the "new school" of every plot as it shows when that plot is the picked one. In the far band
 * a plot's name shows only for the picked plot (rule: plot-name-fair-size), so a test of where the 8 names stand asks
 * for each plot. Any other label is as the plain view has it. One shared pass over the roofs, not one for each plot. For tests only.
 */
export function labelsWithPlots(w: World, cam: Cam, vw: number, vh: number, open: number[], focus = 'campus'): ShownLabel[] {
  const base = visibleLabels(w, cam, vw, vh, open, focus)
  if (bandOf(cam.s) === 'near') return base // every plot name shows in the near band, as the plain view has it
  const plots = new Set(w.labels.filter((l) => l.level === 'plot').map((l) => l.id))
  return [...base.filter((l) => !plots.has(l.id)), ...pickedPlotLabels(w, cam, vw, vh, open)]
}
