// The names of the planned schools in the far band (the campus catalogue spec, V1): shown with nothing picked, the title on a wide
// map and the plan code on a narrow one, while an empty "new school" plot still shows only when it is picked.
import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { bandOf, frameCam } from './camera'
import { openness } from './fade'
import { visibleLabels } from './labels'
import { buildCampusLayout } from './layout'
import { planFor } from './planFixture'
import { frameIn } from './camera'
import { project } from './iso'
import { faceOf, PLOT_PX, widthOf } from './names'
import { buildWorld, type World } from './world'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

// The stage of the page, not the window: at a 1280 by 800 window the map is 1280 by 654, and at 390 by 844 it is 390 by 697 (the toolbar, header and footer take the rest).
const plan = planFor(campusCatalogue)
const build = (p: typeof plan) => {
  const layout = buildCampusLayout(campusCatalogue, undefined, p)
  return buildWorld(campusCatalogue, layout, {}, campusDone, { band: 'far' })
}
const full = build(plan)
// One planned school on the first free slot, and the second free slot left an empty plot.
const two = build({ sites: plan.sites.slice(0, 1), more: [] })
const view = (w: typeof full, vw: number, vh: number, focus = 'campus') => {
  const cam = frameCam(w.targets.get('campus')!.frame, vw, vh, 1)
  expect(bandOf(cam.s)).toBe('far')
  return visibleLabels(w, cam, vw, vh, w.buildings.map((b) => openness(b.box, cam, vw, vh)), focus)
}
const plotsOf = (l: ReturnType<typeof view>) => l.filter((x) => x.level === 'plot')

describe('a planned school in the far band', () => {
  it('shows its name with nothing picked, where an empty plot shows none', () => {
    const l = plotsOf(view(two, 1280, 654))
    expect(l.map((x) => x.text)).toEqual(['Machine Learning'])
    expect(l.some((x) => x.text === 'new school')).toBe(false)
  })

  it('still shows an empty plot\'s "new school" when that plot is picked', () => {
    const l = plotsOf(view(two, 1280, 654, 'plot:2'))
    expect(l.map((x) => x.text).sort()).toEqual(['Machine Learning', 'new school'])
  })

  it('writes the title on a wide map and the plan code under 600 pixels', () => {
    const wide = plotsOf(view(full, 1280, 654)).map((x) => x.text)
    expect(wide.length).toBe(7)
    for (const t of wide) expect([...plan.sites.map((s) => s.title), ...plan.sites.map((s) => s.code)]).toContain(t)
    const narrow = plotsOf(view(full, 390, 697)).map((x) => x.text)
    // Measured 2026-12-26 after the rank ruling: 5 of 7 at 390 by 844. MEDIA lies across the name of Mathematics and APP across Sample School's, drawn school names that keep their rank.
    expect(narrow.sort()).toEqual(['CAP', 'LANG', 'ML', 'PROD', 'SAFE'])
    for (const t of narrow) expect(plan.sites.map((s) => s.code)).toContain(t)
    expect(plotsOf(view(full, 599, 697)).every((x) => plan.sites.some((s) => s.code === x.text))).toBe(true)
    expect(plotsOf(view(full, 600, 697)).length).toBeGreaterThanOrEqual(5)
  })
})

const ALL = (w: typeof full, vw: number, vh: number) => view(w, vw, vh).map((x) => x.text)

describe('a planned name outranks the civic names', () => {
  it('shows a planned name where a civic name lies across it, and the civic name gives way', () => {
    // Before this rule LANG, PROD and SAFE were left out on a phone, and the Registrar's Office shown.
    const names = ALL(full, 390, 697)
    for (const code of ['LANG', 'PROD', 'SAFE']) expect(names, code).toContain(code)
    expect(names).not.toContain("Registrar's Office") // placed after PROD and SAFE, which it lay across
  })

  it('leaves the names of drawn schools where they were: a planned name never takes their place', () => {
    for (const [vw, vh] of [[1280, 654], [390, 697]] as const) {
      expect(ALL(full, vw, vh)).toEqual(expect.arrayContaining(['AI Engineering', 'Mathematics', 'Sample School']))
    }
  })
})

describe('a planned name falls back to its code', () => {
  it('writes MEDIA where the title of Vision, Audio and Generative Media has no clear place, and keeps the other titles', () => {
    const names = ALL(full, 1280, 654)
    expect(names).toContain('MEDIA')
    expect(names).not.toContain('Vision, Audio and Generative Media')
    // A title that has a clear place is written whole: Capstone Studio is not shortened because its code once reserved the place instead.
    expect(names).not.toContain('CAP')
    expect(names).toEqual(expect.arrayContaining(['Machine Learning', 'Language Models', 'AI Applications', 'Production', 'Safety and Ethics', 'Capstone Studio']))
  })
})

describe('a planned name in the near band', () => {
  it('shows at every zoom where its site is in view, even a site wider than 1.3 of a phone\'s view', () => {
    const near = buildWorld(campusCatalogue, buildCampusLayout(campusCatalogue, undefined, plan), {}, campusDone, { band: 'near' })
    const [vw, vh] = [390, 697]
    // The site framed on the whole map, as a flight on a wide view frames it (the card's inset is not part of this test).
    const flown = frameIn(near.targets.get('plot:4')!.frame, vw, vh, { x0: 0, y0: 0, x1: vw, y1: vh }, 0.9)
    const cam = { ...flown, s: flown.s * 2.5 }
    expect(bandOf(cam.s)).toBe('near')
    const shown = visibleLabels(near, cam, vw, vh, near.buildings.map((b) => openness(b.box, cam, vw, vh)), 'plot:4')
    expect(shown.filter((x) => x.level === 'plot').map((x) => x.text)).toContain('APP')
  })
})

describe('a planned name held by one end', () => {
  it('stands by the string that is drawn, the code on a phone and the title on a wide view', () => {
    const label = full.labels.find((l) => l.ref === 'plot:1')!
    const held: World = { ...full, labels: full.labels.map((l) => (l === label ? { ...l, side: 1 as const } : l)) }
    for (const [vw, vh, text] of [[390, 697, 'ML'], [1280, 654, 'Machine Learning']] as const) {
      const cam = frameCam(held.targets.get('campus')!.frame, vw, vh, 1)
      const shown = visibleLabels(held, cam, vw, vh, held.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').find((x) => x.id === label.id)!
      expect(shown.text).toBe(text)
      const p = project(label.at.x, label.at.y, label.at.z)
      const anchor = (p.x - cam.cx) * cam.s + vw / 2
      expect(shown.x - anchor).toBeCloseTo((widthOf(text, faceOf('plot')) * PLOT_PX) / 2, 3)
    }
  })
})
