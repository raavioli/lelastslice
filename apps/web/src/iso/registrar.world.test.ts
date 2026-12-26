import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { bandOf, frameCam, LOD_FAR } from './camera'
import { compareBoxes } from './depth'
import { trailTo } from './focus'
import { project, screenBounds, type Box3 } from './iso'
import { labelPx, visibleLabels } from './labels'
import { labelsWithPlots } from './plotLabels.testing'
import { BD, BW, buildCampusLayout, WALL_H } from './layout'
import { targetCam } from './overlay'
import { faceOf, SETTLED_S, widthOf } from './names'
import { buildWorld } from './world'

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const within = (v: number, lo: number, hi: number) => v >= lo - 1e-6 && v <= hi + 1e-6
const mine = world.items.filter((i) => i.id === 'registrar' || i.id.startsWith('registrar/'))

describe('the Registrar in the world', () => {
  it('is a target on the campus named "Registrar\'s Office" that opens the registration desk', () => {
    const t = world.targets.get('registrar')
    expect(t).toBeDefined()
    expect([t!.level, t!.name, t!.title, t!.parent, t!.visit]).toEqual(['civic', "Registrar's Office", "Registrar's Office", 'campus', '/registrar'])
    expect(t!.frame).toEqual(layout.registrar.box)
    expect(trailTo(world.targets, 'registrar')).toEqual(['campus', 'registrar'])
  })

  it('has exactly one item carrying its accessible name, and every item is a hit for it', () => {
    expect(mine.length).toBeGreaterThan(4)
    expect(mine.filter((i) => i.primary).map((i) => i.hit)).toEqual(['registrar'])
    for (const i of mine) expect(i.hit, i.id).toBe('registrar')
  })

  it('is in the draw list, and nothing fades it like a classroom', () => {
    expect(world.items.filter((i) => i.fade && i.hit === 'registrar')).toEqual([])
    expect(world.buildings.map((b) => b.id)).not.toContain('registrar')
  })

  it('stands on the fixed building footprint with columns, a clock and a Registrar sign', () => {
    const b = layout.registrar.box
    expect([b.w, b.d, b.h]).toEqual([BW, BD, WALL_H])
    const ids = mine.map((i) => i.id)
    expect(ids.filter((id) => id.startsWith('registrar/column-')).length).toBeGreaterThanOrEqual(4)
    expect(ids).toContain('registrar/clock')
    const texts = mine.flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : [])))
    expect(texts.join(' ')).toMatch(/Registrar/)
    // The body, porch and slab stay inside the footprint; only the roof overhangs it.
    for (const i of mine) {
      if (/\/(slab|body|column-\d+)$/.test(i.id)) expect(within(i.box.x, b.x, b.x + BW) && within(i.box.x + i.box.w, b.x, b.x + BW) && within(i.box.y, b.y, b.y + BD) && within(i.box.y + i.box.d, b.y, b.y + BD), i.id).toBe(true)
    }
  })

  it('sets its name just above its clock tower, by the course label rules', () => {
    const l = world.labels.find((x) => x.id === 'registrar/label')!
    expect([l.text, l.level, l.ref, l.building]).toEqual(["Registrar's Office", 'course', 'registrar', -1])
    const ys = mine.flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' || s.kind === 'image' || s.kind === 'area' || s.stroke === null ? [] : s.pts.filter((_, k) => k % 2 === 1))))
    const at = project(l.at.x, l.at.y, l.at.z)
    expect(l.drop).toBeUndefined()
    expect(Math.min(...ys) - at.y).toBeCloseTo(0.7, 6)
    const mid = project(layout.registrar.box.x + 10, layout.registrar.box.y + 7, layout.registrar.box.z)
    // The road to AI Engineering runs behind the clock tower, so the name stands to one side of it: all of its width at most.
    // It is held by its near end, which is half its width from the middle of the building at most.
    expect(l.side).toBe(1)
    expect(Math.abs(at.x - mid.x)).toBeLessThanOrEqual((widthOf("Registrar's Office") * 3.2) / 2 + 1e-6)
  })

  it('in the far band shows its label once its building is as wide on screen as its minPx and not before, shows it from the near band up, and on a phone once the camera has flown to it', () => {
    const desk = frameCam(world.targets.get('campus')!.frame, 1280, 700, 1)
    expect(desk.s).toBeLessThan(LOD_FAR)
    const c = screenBounds(layout.registrar.box)
    const minPx = world.labels.find((l) => l.id === 'registrar/label')!.minPx!
    const at = (s: number) => visibleLabels(world, { cx: c.x + c.w / 2, cy: c.y + c.h / 2, s }, 1280, 700, world.buildings.map(() => 0), 'campus').map((x) => x.id)
    expect(at((0.99 * minPx) / c.w)).not.toContain('registrar/label')
    expect(c.w * 4).toBeGreaterThan(minPx)
    expect(at(4)).toContain('registrar/label') // far band, camera on the building
    expect(at(LOD_FAR)).toContain('registrar/label')
    const cam = targetCam(world.targets.get('registrar')!, 390, 700)
    expect(visibleLabels(world, cam, 390, 700, world.buildings.map(() => 0), 'registrar').map((s) => s.id)).toContain('registrar/label')
  })

  it('keeps every school and course name inside the viewport with a 10 px margin, so none touches or is cut off at the edge', () => {
    for (const [vw, vh] of [[1280, 700], [390, 700], [320, 600]] as const) {
      const cam = frameCam(world.targets.get('campus')!.frame, vw, vh, 1)
      const shown = labelsWithPlots(world, cam, vw, vh, world.buildings.map(() => 0), 'campus')
      expect(shown.length).toBeGreaterThan(0)
      for (const l of shown) {
        const w = widthOf(l.text, faceOf(l.level)) * (l.px ?? labelPx(l.level, bandOf(cam.s) === 'far', SETTLED_S, l.civic === true)) + 6
        expect(l.x - w / 2, `${l.text} at ${vw}`).toBeGreaterThanOrEqual(9.5)
        expect(l.x + w / 2, `${l.text} at ${vw}`).toBeLessThanOrEqual(vw - 9.5)
      }
    }
  })

  it('is inside the campus frame, so the whole-campus view shows it', () => {
    // The frame is fitted to the screen, so it is its screen bounds that hold the office.
    const f = screenBounds(world.targets.get('campus')!.frame)
    const b = screenBounds(layout.registrar.box)
    expect(f.x <= b.x && f.y <= b.y && f.x + f.w >= b.x + b.w && f.y + f.h >= b.y + b.h).toBe(true)
  })

  it('is painted in depth order against everything it overlaps on screen', () => {
    const wrong: string[] = []
    for (const m of mine) {
      const rm = screenBounds(m.box)
      const mi = world.items.indexOf(m)
      world.items.forEach((o, oi) => {
        if (o === m) return
        const ro = screenBounds(o.box)
        if (rm.x >= ro.x + ro.w || ro.x >= rm.x + rm.w || rm.y >= ro.y + ro.h || ro.y >= rm.y + rm.h) return
        const c = compareBoxes(m.box, o.box)
        if ((c < 0 && mi > oi) || (c > 0 && mi < oi)) wrong.push(`${m.id} vs ${o.id}`)
      })
    }
    expect(wrong.slice(0, 10)).toEqual([])
  })

  it('does not interpenetrate any other box', () => {
    const sep = (a: Box3, b: Box3) =>
      a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.d <= b.y + 1e-6 || b.y + b.d <= a.y + 1e-6 || a.z + a.h <= b.z + 1e-6 || b.z + b.h <= a.z + 1e-6
    const bad: string[] = []
    for (const m of mine) for (const o of world.items) if (o !== m && !sep(m.box, o.box)) bad.push(`${m.id} x ${o.id}`)
    expect(bad.slice(0, 10)).toEqual([])
  })

  it('flies to a frame with the office on screen, whichever size the screen', () => {
    for (const [vw, vh] of [[1280, 700], [390, 700]] as const) {
      const cam = targetCam(world.targets.get('registrar')!, vw, vh)
      const b = screenBounds(layout.registrar.box)
      const x = (b.x + b.w / 2 - cam.cx) * cam.s + vw / 2
      const y = (b.y + b.h / 2 - cam.cy) * cam.s + vh / 2
      expect(x > 0 && x < vw && y > 0 && y < vh).toBe(true)
    }
  })
})
