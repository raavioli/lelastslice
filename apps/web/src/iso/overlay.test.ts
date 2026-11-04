import { describe, expect, it } from 'vitest'
import type { Cam } from './camera'
import { campusCatalogue, campusDone } from './campusFixture'
import { trailAt, trailTo } from './focus'
import { screenBounds } from './iso'
import { buildCampusLayout } from './layout'
import { remoteFootprint, targetCam, targetView, type ViewRect } from './overlay'
import { buildWorld, type Target } from './world'

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const LARGE = 'ai-engineering/large-course'
// The map's own size (the stage under the toolbar) in a 1280x800 window and a
// 390x844 phone, as measured in Chromium.
const SIZES: [string, number, number][] = [
  ['1280x800', 1280, 753],
  ['390x844', 390, 776],
]

const toPx = (t: Target, cam: Cam, vw: number, vh: number): ViewRect => {
  const b = screenBounds(t.frame)
  return {
    x0: (b.x - cam.cx) * cam.s + vw / 2,
    y0: (b.y - cam.cy) * cam.s + vh / 2,
    x1: (b.x + b.w - cam.cx) * cam.s + vw / 2,
    y1: (b.y + b.h - cam.cy) * cam.s + vh / 2,
  }
}
const meets = (a: ViewRect, b: ViewRect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
// A target and everything under it: what you flew there to click.
const family = (id: string) => [...world.targets.values()].filter((t) => trailTo(world.targets, t.id).includes(id))

describe('framing clear of the seasons remote', () => {
  const frames = [LARGE, ...[...world.targets.values()].filter((t) => t.level === 'room' && t.parent === LARGE).map((t) => t.id)]

  it('frames the course and each of the five parts of its classroom', () => {
    expect(frames).toHaveLength(6)
  })

  for (const [name, vw, vh] of SIZES) {
    it(`keeps every clickable target of the course or room off the remote and on screen (${name})`, () => {
      const remote = remoteFootprint(vw, vh)
      const clash: string[] = []
      for (const id of frames) {
        const cam = targetCam(world.targets.get(id)!, vw, vh)
        const kids = family(id)
        expect(kids.map((k) => k.id), id).toContain(id)
        for (const t of kids) {
          const r = toPx(t, cam, vw, vh)
          if (meets(r, remote)) clash.push(`${id}: ${t.id} under the remote`)
          if (r.x0 < 0 || r.y0 < 0 || r.x1 > vw || r.y1 > vh) clash.push(`${id}: ${t.id} off screen`)
        }
      }
      expect(clash.slice(0, 8)).toEqual([])
    })

    it(`still names the framed course, room or item in the breadcrumb (${name})`, () => {
      // Every slide, cheat sheet, flash card box and test of the course.
      const items = family(LARGE).filter((t) => t.level === 'item')
      expect(items.length).toBe(9 * 3 + 2)
      for (const id of [...frames, ...items.map((t) => t.id)]) {
        const t = world.targets.get(id)!
        expect(trailAt(world.targets, targetCam(t, vw, vh), vw, vh, targetView(t, vw, vh)), id).toEqual(trailTo(world.targets, id))
      }
    })
  }

  it('shrinks the remote to a small button on a narrow screen', () => {
    const r = remoteFootprint(390, 776)
    expect((r.x1 - r.x0) * (r.y1 - r.y0)).toBeLessThan(0.05 * 390 * 776)
    const wide = remoteFootprint(1280, 753)
    expect(wide.x1 - wide.x0).toBeGreaterThan(200)
  })

  it('frames the campus and a school on the whole map, where there is no remote', () => {
    for (const id of ['campus', 'maths']) {
      const t = world.targets.get(id)!
      const cam = targetCam(t, 1280, 753)
      const r = toPx(t, cam, 1280, 753)
      expect(Math.abs((r.x0 + r.x1) / 2 - 640), id).toBeLessThan(1)
      expect(Math.abs((r.y0 + r.y1) / 2 - 753 / 2), id).toBeLessThan(1)
    }
  })
})
