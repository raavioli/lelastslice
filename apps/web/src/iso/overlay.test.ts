import { describe, expect, it } from 'vitest'
import type { Cam } from './camera'
import { campusCatalogue, campusDone } from './campusFixture'
import { trailAt, trailTo } from './focus'
import { screenBounds } from './iso'
import { buildCampusLayout } from './layout'
import * as overlay from './overlay'
import { targetCam, targetView, type ViewRect } from './overlay'
import { buildWorld, type Target } from './world'

const layout = buildCampusLayout(campusCatalogue)
// A full desk on the Large Course: eight bookmarked folders, S1 E1 to E4, a cheat sheet and a deck each.
const FOLDERS = [1, 2, 3, 4].flatMap((e) => (['handout', 'deck'] as const).map((part) => ({ episode: `s1-e${e}`, part })))
const world = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: { 'ai-engineering/large-course': FOLDERS } })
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
// A target and everything under it: what you flew there to click.
const family = (id: string) => [...world.targets.values()].filter((t) => trailTo(world.targets, t.id).includes(id))

describe('framing a target on the whole map (no remote, windows float and move)', () => {
  it('has no remote footprint any more', () => {
    for (const k of ['remoteFootprint', 'REMOTE', 'REMOTE_FOLDED', 'NARROW']) expect(overlay, k).not.toHaveProperty(k)
  })

  const frames = [LARGE, ...[...world.targets.values()].filter((t) => t.level === 'room' && t.parent === LARGE).map((t) => t.id)]

  it('frames the course and each of the five parts of its classroom', () => {
    expect(frames).toHaveLength(6)
  })

  for (const [name, vw, vh] of SIZES) {
    it(`keeps every clickable target of the course or room on screen (${name})`, () => {
      const clash: string[] = []
      for (const id of frames) {
        const cam = targetCam(world.targets.get(id)!, vw, vh)
        const kids = family(id)
        expect(kids.map((k) => k.id), id).toContain(id)
        for (const t of kids) {
          const r = toPx(t, cam, vw, vh)
          if (r.x0 < 0 || r.y0 < 0 || r.x1 > vw || r.y1 > vh) clash.push(`${id}: ${t.id} off screen`)
        }
      }
      expect(clash.slice(0, 8)).toEqual([])
    })

    it(`still names the framed course, room or item in the breadcrumb (${name})`, () => {
      // Every folder on the desk and both tests of the course.
      const items = family(LARGE).filter((t) => t.level === 'item')
      expect(items.length).toBe(8 + 2)
      for (const id of [...frames, ...items.map((t) => t.id)]) {
        const t = world.targets.get(id)!
        expect(trailAt(world.targets, targetCam(t, vw, vh), vw, vh, targetView(t, vw, vh)), id).toEqual(trailTo(world.targets, id))
      }
    })
  }

  it('frames the course and its rooms on the whole map', () => {
    for (const id of frames) expect(targetView(world.targets.get(id)!, 1280, 753), id).toEqual({ x0: 0, y0: 0, x1: 1280, y1: 753 })
  })

  it('frames the campus and a school centred on the whole map', () => {
    for (const id of ['campus', 'maths']) {
      const t = world.targets.get(id)!
      const cam = targetCam(t, 1280, 753)
      const r = toPx(t, cam, 1280, 753)
      expect(Math.abs((r.x0 + r.x1) / 2 - 640), id).toBeLessThan(1)
      expect(Math.abs((r.y0 + r.y1) / 2 - 753 / 2), id).toBeLessThan(1)
    }
  })
})
