import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { frameCam } from './camera'
import { compareBoxes } from './depth'
import { trailTo } from './focus'
import { project, screenBounds, type Box3 } from './iso'
import { visibleLabels } from './labels'
import { buildCampusLayout } from './layout'
import { targetCam } from './overlay'
import { PLACES } from './placeSpecs'
import { buildWorld } from './world'

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const within = (v: number, lo: number, hi: number) => v >= lo - 1e-6 && v <= hi + 1e-6
const textsOf = (ids: string[]) => world.items.filter((i) => ids.includes(i.id)).flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : [])))

// What makes each place read as itself: items it must have.
const FEATURES: Record<string, { count: [string, number][]; text?: RegExp }> = {
  library: { count: [['library/column-', 4], ['library/step-', 2]], text: /Library/ },
  stadium: { count: [['stadium/bowl', 1], ['stadium/pitch', 1], ['stadium/gate', 1]], text: /Stadium/ },
  pool: { count: [['pool/water', 1], ['pool/lane-', 3], ['pool/deck', 1]], text: /Pool/ },
  hangout: { count: [['hangout/bench-', 3], ['hangout/deck', 1], ['hangout/lights', 1]], text: /Hang Out/ },
  pizza: { count: [['pizza/awning', 1], ['pizza/sign', 1]], text: /Pizza/ },
  coffee: { count: [['coffee/awning', 1], ['coffee/sign', 1]], text: /Coffee/ },
  meditation: { count: [['meditation/pond', 1], ['meditation/post-', 4], ['meditation/roof', 1], ['meditation/pad-', 2]], text: /Meditation/ },
}

describe('the campus amenities in the world', () => {
  for (const spec of PLACES) {
    describe(spec.id, () => {
      const lay = layout.places.find((p) => p.id === spec.id)!
      const mine = world.items.filter((i) => i.id === spec.id || i.id.startsWith(`${spec.id}/`))

      it('is a target on the campus, named by its title, that opens its place window', () => {
        const t = world.targets.get(spec.id)
        expect(t).toBeDefined()
        expect([t!.level, t!.name, t!.title, t!.parent, t!.visit]).toEqual(['civic', spec.title, spec.title, 'campus', `/place/${spec.id}`])
        expect(t!.frame).toEqual(lay.box)
        expect(trailTo(world.targets, spec.id)).toEqual(['campus', spec.id])
      })

      it('has exactly one item carrying its accessible name, every item is a hit for it, and nothing fades', () => {
        expect(mine.length).toBeGreaterThanOrEqual(3)
        expect(mine.filter((i) => i.primary).map((i) => i.hit)).toEqual([spec.id])
        for (const i of mine) expect(i.hit, i.id).toBe(spec.id)
        expect(mine.filter((i) => i.fade)).toEqual([])
        expect(world.buildings.map((b) => b.id)).not.toContain(spec.id)
      })

      it('is drawn with the parts that make it read as itself', () => {
        const f = FEATURES[spec.id]!
        for (const [prefix, n] of f.count) expect(mine.filter((i) => i.id.startsWith(prefix)).length, prefix).toBeGreaterThanOrEqual(n)
        expect(textsOf(mine.map((i) => i.id)).join(' ')).toMatch(f.text!)
      })

      it('stays within its footprint, bar a one unit overhang', () => {
        const b = lay.box
        for (const i of mine) {
          const o = i.box
          expect(within(o.x, b.x - 1, b.x + b.w + 1) && within(o.x + o.w, b.x - 1, b.x + b.w + 1) && within(o.y, b.y - 1, b.y + b.d + 1) && within(o.y + o.d, b.y - 1, b.y + b.d + 1), i.id).toBe(true)
        }
      })

      if (spec.id === 'meditation') {
        it('floats exactly three lily pads on its pond', () => {
          expect(mine.filter((i) => i.id.startsWith('meditation/pad-')).map((i) => i.id).sort()).toEqual(['meditation/pad-0', 'meditation/pad-1', 'meditation/pad-2'])
        })
      }

      it('labels itself with its title by the course label rules', () => {
        const l = world.labels.find((x) => x.id === `${spec.id}/label`)!
        expect([l.text, l.level, l.ref, l.building]).toEqual([spec.title, 'course', spec.id, -1])
        const top = mine.find((i) => i.primary)!.box
        expect(within(l.at.x, top.x, top.x + top.w) && within(l.at.y, top.y, top.y + top.d) && within(l.at.z, top.z, top.z + top.h)).toBe(true)
      })

      it('shows its label on the campus frame at desktop size, and on a phone once the camera has flown to it', () => {
        const desk = frameCam(world.targets.get('campus')!.frame, 1280, 700, 1)
        expect(visibleLabels(world, desk, 1280, 700, world.buildings.map(() => 0), 'campus').map((s) => s.id)).toContain(`${spec.id}/label`)
        const cam = targetCam(world.targets.get(spec.id)!, 390, 700)
        expect(visibleLabels(world, cam, 390, 700, world.buildings.map(() => 0), spec.id).map((s) => s.id)).toContain(`${spec.id}/label`)
      })

      it('is inside the campus frame, so the whole-campus view shows it', () => {
        const f = world.targets.get('campus')!.frame
        const b = lay.box
        expect(f.x <= b.x && f.y <= b.y && f.x + f.w >= b.x + b.w && f.y + f.d >= b.y + b.d).toBe(true)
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

      it('flies to a frame with the place on screen, whichever size the screen', () => {
        for (const [vw, vh] of [[1280, 700], [390, 700]] as const) {
          const cam = targetCam(world.targets.get(spec.id)!, vw, vh)
          const b = screenBounds(lay.box)
          const x = (b.x + b.w / 2 - cam.cx) * cam.s + vw / 2
          const y = (b.y + b.h / 2 - cam.cy) * cam.s + vh / 2
          expect(x > 0 && x < vw && y > 0 && y < vh).toBe(true)
        }
      })
    })
  }
})

describe('labels stay by their buildings', () => {
  const FONT: Record<string, number> = { school: 22, course: 19 }
  for (const [vw, vh] of [[1280, 700], [390, 700], [320, 600]] as const) {
    it(`at ${vw}x${vh} no label sits more than a line from its anchor; one that cannot fit is dropped`, () => {
      const cam = frameCam(world.targets.get('campus')!.frame, vw, vh, 1)
      const shown = visibleLabels(world, cam, vw, vh, world.buildings.map(() => 0), 'campus')
      expect(shown.length).toBeGreaterThan(0)
      for (const l of shown) {
        const a = world.labels.find((x) => x.id === l.id)!.at
        const p = project(a.x, a.y, a.z)
        const ax = (p.x - cam.cx) * cam.s + vw / 2
        const ay = (p.y - cam.cy) * cam.s + vh / 2
        const f = FONT[l.level] ?? 14
        const w = l.text.length * f * 0.5 + 6
        expect(Math.abs(l.y - ay), `${l.text} vertical`).toBeLessThanOrEqual(f + 4 + 0.5)
        // Sideways it may move half its width, and further only where the viewport edge pushes it back inside.
        const edge = l.x - w / 2 <= 10.5 || l.x + w / 2 >= vw - 10.5
        if (!edge) expect(Math.abs(l.x - ax), `${l.text} sideways`).toBeLessThanOrEqual(w / 2 + 0.5)
      }
    })
  }
})
