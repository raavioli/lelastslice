// labelsWithPlots (the test helper) must do one shared pass over the roofs, not one pass for each plot (LLS-163).
import { describe, expect, it, vi } from 'vitest'
import { campusCatalogue } from './campusFixture'
import { frameCam, type Cam } from './camera'
import { openness } from './fade'
import { screenBounds } from './iso'
import { visibleLabels, type ShownLabel } from './labels'
import { buildCampusLayout } from './layout'
import { labelsWithPlots } from './plotLabels.testing'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

// Count every roof test `declutter` makes, the cost the helper must not multiply.
const calls = vi.hoisted(() => ({ n: 0 }))
vi.mock('./names', async (importOriginal) => {
  const real = await importOriginal<typeof import('./names')>()
  return { ...real, liesAcross: (...a: Parameters<typeof real.liesAcross>) => ((calls.n += 1), real.liesAcross(...a)) }
})

campusTestBudget()

const world = buildWorld(campusCatalogue, buildCampusLayout(campusCatalogue), {}, new Set())
const open = (cam: Cam, vw: number, vh: number) => world.buildings.map((b) => openness(b.box, cam, vw, vh))
const cams = (): Cam[] => {
  const f = screenBounds(buildCampusLayout(campusCatalogue).frame)
  return [1.2, 2.4, 3, 3.6].map((s) => ({ cx: f.x + f.w / 2, cy: f.y + f.h / 2, s }))
}
// The plain way, one whole pass for each plot: what the helper must answer the same as.
const slow = (cam: Cam, vw: number, vh: number): ShownLabel[] => {
  const o = open(cam, vw, vh)
  const base = visibleLabels(world, cam, vw, vh, o, 'campus')
  const plots = world.labels.filter((l) => l.level === 'plot')
  const own = plots.flatMap((p) => visibleLabels(world, cam, vw, vh, o, p.ref).filter((l) => l.id === p.id))
  return [...base.filter((l) => l.level !== 'plot' || !plots.some((p) => p.id === l.id)), ...own]
}

describe('labelsWithPlots', () => {
  for (const cam of cams()) {
    it(`answers as one pass for each plot would, at ${cam.s} pixels for each iso unit`, () => {
      expect(labelsWithPlots(world, cam, 1280, 800, open(cam, 1280, 800))).toEqual(slow(cam, 1280, 800))
    })
  }

  it('makes no more roof tests than twice a plain view, not nine times (one shared pass)', () => {
    const cam = frameCam(buildCampusLayout(campusCatalogue).frame, 1280, 800, 1)
    const o = open(cam, 1280, 800)
    calls.n = 0
    visibleLabels(world, cam, 1280, 800, o, 'campus')
    const plain = calls.n
    expect(plain).toBeGreaterThan(0)
    calls.n = 0
    labelsWithPlots(world, cam, 1280, 800, o)
    expect(calls.n).toBeLessThanOrEqual(2 * plain)
  })
})
