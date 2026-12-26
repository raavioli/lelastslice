// The planned schools in the draw list (the campus catalogue spec, W1 and W2): each planned plot's slabs, name and label, and an open
// school's slabs in its yard.
import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue, campusDone } from './campusFixture'
import { buildCampusLayout } from './layout'
import { ANNEX_SITES } from './pieces/ground/annex'
import { LAND_SLOTS } from './slots'
import { planFor } from './planFixture'
import { frameCam } from './camera'
import { project } from './iso'
import { pickAt } from './pick'
import { targetCam, targetView } from './overlay'
import { ISLAND_TOP } from './pieces/ground/island'
import { SLAB_FILL } from './pieces/ground/yard'
import { SITE, slabRings, YARD_STRIP } from './pieces/ground/slabs'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

const plan = planFor(campusCatalogue)
const layout = buildCampusLayout(campusCatalogue, undefined, plan)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const item = (id: string) => world.items.find((i) => i.id === id)
const foot = (i: { box: { x: number; y: number; w: number; d: number } }) => ({ x0: i.box.x, y0: i.box.y, x1: i.box.x + i.box.w, y1: i.box.y + i.box.d })
const meets = (a: ReturnType<typeof foot>, b: ReturnType<typeof foot>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

describe('a plot that holds a planned school', () => {
  it('has three shapes, the third one polygon of stone with no outline: every slab of the school is one element', () => {
    expect(layout.plots).toHaveLength(7)
    for (const p of layout.plots) {
      const ground = item(`plot/${p.n}`)!
      expect(ground.shapes, p.name).toHaveLength(3)
      const slabs = ground.shapes[2]!
      expect(slabs.kind).toBe('poly')
      if (slabs.kind === 'poly') expect([slabs.fill, slabs.stroke]).toEqual([SLAB_FILL, null])
    }
  })

  it('names itself after its school, and says it is not open yet', () => {
    for (const p of layout.plots) {
      const t = world.targets.get(p.hit)!
      const school = plan.sites[p.n - 1]!
      expect([t.name, t.announce, t.comingSoon, t.level]).toEqual([
        `Planned school: ${school.title} (${school.code}), ${school.n} courses planned`, // rule: planned-plot-names-its-school
        `Planned school: ${school.title} (${school.code}), ${school.n} courses planned: not open yet`,
        true,
        'plot',
      ])
      expect(t.planned).toEqual({ code: school.code, title: school.title, n: school.n, open: false })
      const label = world.labels.find((l) => l.ref === p.hit)!
      expect([label.text, label.planned, label.code]).toEqual([school.title, true, school.code])
    }
  })

  it('shows the school title in the tooltip, and no date and no "soon" anywhere in its words', () => {
    for (const p of layout.plots) {
      const t = world.targets.get(p.hit)!
      expect(t.tip).toBe(plan.sites[p.n - 1]!.title)
      expect(`${t.name} ${t.announce} ${t.tip}`).not.toMatch(/soon|\b(19|20)\d\d\b/i)
    }
    expect(world.targets.get('more:maths')!.tip).toBe('Mathematics: 9 more courses planned')
  })

  it('has the school title as its breadcrumb title, not its whole accessible name', () => {
    for (const p of layout.plots) expect(world.targets.get(p.hit)!.title).toBe(plan.sites[p.n - 1]!.title)
    expect(world.targets.get('more:maths')!.title).toBe('Mathematics')
  })

  it('has no signpost on an annex site, and one on each slot plot', () => {
    const posts = world.items.filter((i) => i.id.endsWith('/signpost')).map((i) => i.id)
    expect(posts).toEqual(['plot:1/signpost', 'plot:2/signpost'])
  })

  it('has no tree standing on an annex site in use', () => {
    const trees = world.items.filter((i) => i.id.startsWith('tree/')).map(foot)
    for (const site of ANNEX_SITES.slice(0, 5)) for (const t of trees) expect(meets(t, site)).toBe(false)
  })

  it('leaves a "new school" plot as before when no school is planned for it', () => {
    const empty = buildCampusLayout(campusCatalogue)
    const w = buildWorld(campusCatalogue, empty, {}, campusDone)
    expect(w.targets.get('plot:1')!.name).toBe('New school plot 1')
    expect(w.items.find((i) => i.id === 'plot/1')!.shapes).toHaveLength(2)
    expect(w.labels.find((l) => l.ref === 'plot:1')!.text).toBe('new school')
  })
})

describe('the slabs of an open school', () => {
  it('are one sheet of one primary polygon in the yard of Mathematics, painted after the plots and before the crust', () => {
    const s = item('slabs/maths')!
    expect(s.shapes).toHaveLength(1)
    expect([s.shapes[0]!.kind, s.primary, s.hit]).toEqual(['poly', true, 'more:maths'])
    const at = (id: string) => world.items.findIndex((i) => i.id === id)
    expect(at('slabs/maths')).toBeGreaterThan(at('plot/7'))
    expect(at('slabs/maths')).toBeLessThan(at('crust'))
    expect(at('slabs/maths')).toBeLessThan(world.ground)
  })

  it('lie in front of the halls of the school: every slab can be picked from the first camera, none behind a roof', () => {
    const lot = layout.slabs.find((l) => l.school === 'maths')!
    const halls = layout.districts.find((d) => d.id === 'maths')!.buildings
    // rule: yard-slabs-in-front-of-the-halls
    for (const h of halls) expect(lot.rect.y0, h.id).toBeGreaterThanOrEqual(h.box.y + h.box.d)
    const vw = 1280
    const vh = 654
    const cam = frameCam(world.targets.get('campus')!.frame, vw, vh, 1)
    for (const s of slabRings(lot.rect, lot.n, YARD_STRIP)) {
      const p = project((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, ISLAND_TOP)
      const hit = pickAt(world.items, cam, vw, vh, (p.x - cam.cx) * cam.s + vw / 2, (p.y - cam.cy) * cam.s + vh / 2, [])
      expect(hit).toBe('more:maths')
    }
  })

  it('is a coming soon target named by its count, framed as the school is', () => {
    const t = world.targets.get('more:maths')!
    expect([t.name, t.comingSoon, t.level, t.planned]).toEqual(['Mathematics: 9 more courses planned', true, 'plot', { code: 'MATH', title: 'Mathematics', n: 9, open: true }])
    // The school's frame, grown in front to take in the strip of slabs, which lies past the yard.
    const school = world.targets.get('maths')!.frame
    const strip = layout.slabs.find((l) => l.school === 'maths')!.rect
    expect([t.frame.x, t.frame.y, t.frame.w, t.frame.h]).toEqual([school.x, school.y, school.w, school.h])
    expect(t.frame.y + t.frame.d).toBeGreaterThanOrEqual(strip.y1)
    expect(t.frame.y).toBe(school.y)
  })

  it('is framed above the docked card on a phone: the strip of slabs ends above the top of the card, and the map left of the card is the view on a desktop', () => {
    const t = world.targets.get('more:maths')!
    const strip = layout.slabs.find((l) => l.school === 'maths')!.rect
    expect(targetView(t, 1280, 753)).toEqual({ x0: 0, y0: 0, x1: 1280 - 336, y1: 753 }) // rule: planned-framed-left-of-the-side-card
    const [vw, vh] = [390, 776]
    const v = targetView(t, vw, vh) // rule: planned-framed-above-the-docked-card
    expect(v.y1).toBeCloseTo(vh * 0.6)
    const cam = targetCam(t, vw, vh)
    const bottom = (project(strip.x1, strip.y1, ISLAND_TOP).y - cam.cy) * cam.s + vh / 2
    expect(bottom).toBeLessThanOrEqual(vh * 0.6)
    // A plain plot site is framed the same way: its card docks the same.
    expect(targetView(world.targets.get('plot:1')!, vw, vh).y1).toBeCloseTo(vh * 0.6)
    expect(targetView(world.targets.get('maths')!, vw, vh).y1).toBe(vh)
    expect(targetView(world.targets.get('maths')!, 1280, 753).x1).toBe(1280)
  })

  it('draws no slabs for a school of four halls, which has no free lot', () => {
    const full: Catalogue = { schools: LAND_SLOTS.slice(0, 1).map((slot) => ({ slug: 'maths', title: 'Mathematics', slot, courses: [0, 1, 2, 3].map((k) => ({ slug: `c${k}`, title: `C${k}`, seasons: [{ slug: 's', title: 'S', episodes: [{ slug: 'e', title: 'E', lesson: 'L' }] }] })) })) }
    const lay = buildCampusLayout(full, undefined, planFor(full))
    const w = buildWorld(full, lay, {}, new Set())
    expect(w.items.find((i) => i.id === 'slabs/maths')).toBeUndefined()
    expect(w.targets.has('more:maths')).toBe(false)
  })
})

describe('a planned site clear of the card from 600 pixels up', () => {
  // The card is 320 wide, 8 from the right edge of the stage; the stage is the map's own box.
  const sites = layout.plots.map((p) => ({ id: p.hit, rect: layout.plotRects[p.n - 1]!, n: p.slabs ?? p.planned!.n, l: SITE }))
  const strip = layout.slabs.find((l) => l.school === 'maths')!
  const all = [...sites, { id: 'more:maths', rect: strip.rect, n: strip.n, l: YARD_STRIP }]
  for (const [vw, vh] of [[1280, 654], [1024, 622]] as const) {
    it(`frames every slab left of the card at ${vw} by ${vh}`, () => {
      expect(all).toHaveLength(8)
      for (const s of all) {
        const cam = targetCam(world.targets.get(s.id)!, vw, vh)
        const xs = slabRings(s.rect, s.n, s.l).flatMap((r) => [r.x0, r.x1].flatMap((x) => [r.y0, r.y1].map((y) => (project(x, y, ISLAND_TOP).x - cam.cx) * cam.s + vw / 2)))
        expect(Math.max(...xs), `${s.id} right edge`).toBeLessThanOrEqual(vw - 328)
        expect(Math.min(...xs), `${s.id} left edge`).toBeGreaterThanOrEqual(0)
        // The slabs are centred in the map left of the card (its view), not in the whole map: the card has room, and the slab's own rect, not the slot, is the centre.
        const view = targetView(world.targets.get(s.id)!, vw, vh)
        expect(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2 - (view.x0 + view.x1) / 2), `${s.id} off the middle of its view`).toBeLessThanOrEqual(0.1 * vw)
      }
    })
  }

  it('centres the frame of a planned plot on its rect, not on its slot', () => {
    const p = layout.plots.find((q) => q.slot && q.planned)!
    const r = layout.plotRects[p.n - 1]!
    const f = world.targets.get(p.hit)!.frame
    expect([f.x + f.w / 2, f.y + f.d / 2]).toEqual([(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]) // rule: planned-plot-framed-on-its-rect
  })
})
