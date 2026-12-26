import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseManifest, type ArtAsset } from '../art/manifest'
import { campusCatalogue, campusDone } from './campusFixture'
import { bandOf, frameCam, LOD_FAR } from './camera'
import { compareBoxes } from './depth'
import { trailTo } from './focus'
import { project, screenBounds, unproject, type Box3 } from './iso'
import { labelPx, visibleLabels } from './labels'
import { labelsWithPlots } from './plotLabels.testing'
import { buildCampusLayout } from './layout'
import { targetCam } from './overlay'
import { PLACES } from './placeSpecs'
import { C, shade } from './shapes'
import { buildWorld, campusCasters, type Target, type World } from './world'
import { faceOf, inkOf, liesAcross, nameBox, nameMasses, FOCUS_HALO, NAME_HALO, NAME_INK, PLOT_INK, widthOf } from './names'

// How far a name stands over the highest point its building paints, in iso units: 0.7, or for a name with a tail that would hang into the roof, higher by the depth of the tail.
const gapsOver = (text: string) => [0.7, 0.7 + (inkOf(text).down - NAME_INK.down) * 3.2].map((v) => Math.round(v * 1000) / 1000)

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

      it('labels itself with its title by the course label rules, just above what it paints or just under it', () => {
        const l = world.labels.find((x) => x.id === `${spec.id}/label`)!
        expect([l.text, l.level, l.ref, l.building]).toEqual([spec.title, 'course', spec.id, -1])
        const ys = mine.flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' || s.kind === 'image' || s.kind === 'area' || s.stroke === null ? [] : s.pts.filter((_, k) => k % 2 === 1))))
        const xs = mine.flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' ? [] : s.pts.filter((_, k) => k % 2 === 0))))
        const at = project(l.at.x, l.at.y, l.at.z)
        // The name stands on its anchor above the place, or hangs from it under the place; never across it.
        if (l.drop) expect(at.y - Math.max(...ys)).toBeCloseTo(0.7, 6)
        else expect(gapsOver(l.text)).toContain(Math.round((Math.min(...ys) - at.y) * 1000) / 1000)
        expect(within(at.x, Math.min(...xs) - (widthOf(l.text) * 3.2) / 2, Math.max(...xs) + (widthOf(l.text) * 3.2) / 2)).toBe(true)
        expect(l.spots).toBeUndefined()
      })

      it('in the far band shows its label once its building is as wide on screen as its minPx and not before, shows it from the near band up, and on a phone once the camera has flown to it', () => {
        const desk = frameCam(world.targets.get('campus')!.frame, 1280, 700, 1)
        expect(bandOf(desk.s)).toBe('far')
        // The same view centred on the place, at 1 part in 100 under its minPx.
        const c = screenBounds(lay.box)
        const lab = world.labels.find((l) => l.id === `${spec.id}/label`)!
        const at = (s: number) => visibleLabels(world, { cx: c.x + c.w / 2, cy: c.y + c.h / 2, s }, 1280, 700, world.buildings.map(() => 0), 'campus').map((x) => x.id)
        expect(at((0.99 * lab.minPx!) / c.w)).not.toContain(`${spec.id}/label`) // rule: far-band-no-course-name
        // At 4 pixels for each iso unit, still the far band, with the camera on the place: its building is wider than its minPx.
        expect(c.w * 4).toBeGreaterThan(lab.minPx!)
        expect(at(4)).toContain(`${spec.id}/label`)
        // And at the first scale of the near band.
        expect(at(LOD_FAR)).toContain(`${spec.id}/label`)
        const cam = targetCam(world.targets.get(spec.id)!, 390, 700)
        expect(visibleLabels(world, cam, 390, 700, world.buildings.map(() => 0), spec.id).map((s) => s.id)).toContain(`${spec.id}/label`)
      })

      it('is inside the campus frame, so the whole-campus view shows it', () => {
        // The frame is fitted to the screen, so it is its screen bounds that hold the place.
        const f = screenBounds(world.targets.get('campus')!.frame)
        const b = screenBounds(lay.box)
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

// The A4 look of the places (spec, "The A4 look", item 3): each keeps its shape and takes the A4 colours and details.
describe('the places in the A4 colours', () => {
  const fillsOf = (id: string) => world.items.find((i) => i.id === id)!.shapes.flatMap((s) => (s.kind === 'poly' && typeof s.fill === 'string' ? [s.fill] : []))
  const REDS = ['#c4472f', '#ac432e', '#963f2e']

  it('roofs the Registrar and the Pizza Center in the roof reds of the stills', () => {
    for (const id of ['registrar/roof', 'pizza/roof']) {
      expect(fillsOf(id), id).toContain('#c4472f') // rule: place-roofs-in-roof-reds
      expect(fillsOf(id).filter((f) => REDS.includes(f)).length, id).toBeGreaterThanOrEqual(2)
    }
  })

  it('roofs the Library in stone under its green dome, as the stills do, with no red', () => {
    expect(fillsOf('library/roof').filter((f) => REDS.includes(f))).toEqual([]) // rule: library-roof-stone
    expect(fillsOf('library/roof').length).toBe(3)
  })

  it('glazes every window with the glass token, and none with the basil tint', () => {
    for (const id of ['registrar/body', 'library/body', 'pizza/body', 'coffee/body']) {
      expect(fillsOf(id), id).toContain('#bfe3ea') // rule: place-windows-glass
      expect(fillsOf(id), id).not.toContain('#d3e4d6')
    }
  })

  it('stands the Registrar, the Pizza Center and the Coffee Shop on a brick base, as the halls do', () => {
    // On both faces the viewer sees: the lit brick, or the brick in the shade of the face toward +x.
    const bricks = [C.brick, shade(C.brick, 0.13), shade(C.brick, 0.22)]
    for (const id of ['registrar/body', 'pizza/body', 'coffee/body']) expect(fillsOf(id).filter((f) => bricks.includes(f)).length, id).toBe(2) // rule: place-brick-base
  })
})

// LLS-171 slice 2, K1: the Pizza Center has a kitchen door on the side the viewer sees and its oven window glows; the Coffee Shop has neither.
describe('the Pizza Center at the kitchen', () => {
  const body = (id: string) => world.items.find((i) => i.id === id)!.shapes
  const count = (id: string, fill: string) => body(id).filter((s) => s.kind === 'poly' && s.fill === fill).length

  it('has a kitchen door on the side the viewer sees and an oven window that glows; the Coffee Shop has neither', () => {
    expect(body('pizza/body')).toHaveLength(14)
    expect(body('coffee/body')).toHaveLength(13)
    // The door fill shows twice at the Pizza Center, the front door and the kitchen door; the Coffee Shop's doors are basil.
    expect(count('pizza/body', shade(C.roof, 0.25))).toBe(2)
    expect(count('coffee/body', shade(C.roof, 0.25))).toBe(0)
    // The cheese is the door knob everywhere, and the oven window at the Pizza Center only.
    expect(count('pizza/body', C.cheese)).toBe(2)
    expect(count('coffee/body', C.cheese)).toBe(1)
  })

  // A wall on the plane x = c runs along y, so a horizontal edge of a door on it falls to the left on the page (slope -1/2); on the plane
  // y = c it falls to the right (slope +1/2). The front door is on the second, the kitchen door must be on the first: the east wall.
  it('puts the kitchen door on the east wall, not on the front', () => {
    const slope = (s: { pts: number[] }) => {
      for (let i = 0; i + 3 < s.pts.length; i += 2) {
        const dx = s.pts[i + 2]! - s.pts[i]!
        const dy = s.pts[i + 3]! - s.pts[i + 1]!
        if (Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6) return dy / dx
      }
      throw new Error('a door with no slanted edge')
    }
    const doors = body('pizza/body').filter((s) => s.kind === 'poly' && s.fill === shade(C.roof, 0.25)) as unknown as { pts: number[] }[]
    expect(doors.map((d) => Math.round(slope(d) * 100) / 100).sort()).toEqual([-0.5, 0.5])
    // East, not west: the wall door stands on the plane x = the body's far x edge (its bottom corner stands on the body base, box.z).
    const box = world.items.find((i) => i.id === 'pizza/body')!.box
    const wallDoor = doors.find((d) => slope(d) < 0)!
    let low = 1
    for (let i = 1; i < wallDoor.pts.length; i += 2) if (wallDoor.pts[i]! > wallDoor.pts[low]!) low = i
    expect(unproject(wallDoor.pts[low - 1]!, wallDoor.pts[low]!, box.z).x).toBeCloseTo(box.x + box.w, 2)
  })
})

// What `declutter` may do with a shown name (spec, "Zoom bands and labels"), worked out here from the label's anchor and
// held to the pixel. A school, course or place name stands at its anchor, or a line up or down from it, or half its
// width to one side, or both. A line is the font size, 4 pixels and the halo of both names. Then the viewport edge
// holds it, and a "new school", 10 pixels inside: at the sides by its width and 3 pixels more on each side, at the top
// and the bottom by its ink and halo as painted. A room or item name stands at its anchor and nowhere else.
describe('labels stay by their buildings', () => {
  const MARGIN = 10
  const MOVES = [0, -1, 1].flatMap((my) => [0, -0.5, 0.5].map((mx) => [mx, my] as const))
  // Every shown label of a view that stands where no allowed move puts it, and how many were moved off their anchor.
  function strays(cam: { cx: number; cy: number; s: number }, vw: number, vh: number, of: World = world) {
    const far = bandOf(cam.s) === 'far'
    const shown = labelsWithPlots(of, cam, vw, vh, of.buildings.map(() => 0), 'campus')
    const wrong: string[] = []
    let [moved, courses] = [0, 0]
    for (const l of shown) {
      const lab = of.labels.find((x) => x.id === l.id)!
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      const f = l.px ?? labelPx(l.level, far)
      const ems = widthOf(l.text, faceOf(l.level))
      const w = ems * f + 6
      // A name held by one end has its middle half its width from its anchor; one that hangs has its top edge there.
      const ax = (p.x - cam.cx) * cam.s + vw / 2 + ((lab.side ?? 0) * ems * f) / 2
      const ay = (p.y - cam.cy) * cam.s + vh / 2 + (lab.drop ? f : 0)
      const [named, plot] = [l.level === 'school' || l.level === 'course', l.level === 'plot']
      // No name is picked in these views, so both halos are the pale one; a plot name of the far band is the picked one, with its cheese outline.
      const halo = plot && l.focus ? FOCUS_HALO : NAME_HALO
      const line = f + 4 + NAME_HALO + halo
      const allowed = (named ? MOVES : MOVES.slice(0, 1)).map(([mx, my]) => {
        if (!named && !plot) return [ax, ay] as const
        const half = w / 2 - 3 + Math.max(3, halo) // the room of its line and of its outline, as declutter has it
        const x = Math.max(half + MARGIN, Math.min(vw - half - MARGIN, ax + mx * w))
        const free = ay + my * line
        const b = nameBox(l.text, x, free, f, halo, plot ? PLOT_INK : undefined, ems)
        return [x, free + Math.max(MARGIN - b.y0, Math.min(vh - MARGIN - b.y1, 0))] as const
      })
      const at = `${l.text} (${l.level}), ${(l.x - ax).toFixed(2)} across and ${(l.y - ay).toFixed(2)} down from its anchor`
      if (!allowed.some(([x, y]) => Math.abs(x - l.x) < 1e-6 && Math.abs(y - l.y) < 1e-6)) wrong.push(`${at}: no allowed move puts it there`)
      // A course or place name the edge would push further than half its width, or than a line, is left out.
      if (l.level === 'course' && (Math.abs(l.x - ax) > w / 2 + 0.5 || Math.abs(l.y - ay) > line + 0.5)) wrong.push(`${at}: it has left its building`)
      if (Math.abs(l.x - ax) > 1e-6 || Math.abs(l.y - ay) > 1e-6) moved++
      if (l.level === 'course') courses++
    }
    return { wrong, shown: shown.length, moved, courses, labels: shown }
  }

  // The demo campus settles its names apart, so in its views a name is moved by the viewport edge and seldom by another
  // name. Here five school names crowd one spot, far from every edge, and each move is seen by itself.
  it('moves a name off another by a line up, then a line down, then half its width to one side, and no further', () => {
    const [vw, vh, s, f] = [1280, 760, 5, 23]
    const w = widthOf('Chemistry') * f + 6
    const line = f + 4 + NAME_HALO + NAME_HALO
    const frame = { x: -10, y: -10, z: 0, w: 20, d: 20, h: 4 }
    // A world point by where it is on screen, in pixels from the middle of the view, with the camera at the origin.
    const at = (px: number) => ({ x: px / s / 2, y: -px / s / 2, z: 0 })
    const label = (id: string, px: number) => ({ id, level: 'school' as const, text: 'Chemistry', at: at(px), ref: 's', building: -1 })
    const crowd: World = {
      targets: new Map<string, Target>([
        ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame, x: -200, y: -200, w: 400, d: 400 }, parent: null }],
        ['s', { id: 's', level: 'school', name: 'School: Chemistry', title: 'Chemistry', frame, parent: 'campus' }],
      ]),
      items: [],
      ground: 0,
      // Three at one anchor, then one whose anchor is just past their right end, and one just past their left end.
      labels: [label('a', 0), label('b', 0), label('c', 0), label('d', w / 2 + 2), label('e', -w / 2 - 2)],
      buildings: [],
      buildMs: 0,
    }
    const got = strays({ cx: 0, cy: 0, s }, vw, vh, crowd)
    const round = (v: number) => Math.round(v * 1000) / 1000
    expect(got.labels.map((l) => [l.id, round(l.x - vw / 2), round(l.y - vh / 2)])).toEqual([
      ['a', 0, 0],
      ['b', 0, round(-line)],
      ['c', 0, round(line)],
      ['d', round(w + 2), 0],
      ['e', round(-w - 2), 0],
    ])
    expect(line).toBe(30)
    expect(got.wrong).toEqual([]) // rule: name-moves-a-line-or-half-its-width
  })

  for (const [vw, vh] of [[1280, 700], [390, 700], [320, 600]] as const) {
    it(`at ${vw}x${vh} every label of the first frame stands at its anchor or one allowed move from it; one that cannot is dropped`, () => {
      const got = strays(frameCam(world.targets.get('campus')!.frame, vw, vh, 1), vw, vh)
      expect(got.shown).toBeGreaterThan(0)
      expect(got.wrong).toEqual([])
    })

    it(`at ${vw}x${vh} the same in the near band, where course and place names show: a 9 by 9 grid of cameras over the campus at 5 and at 8.2 pixels for each iso unit`, () => {
      const r = screenBounds(world.targets.get('campus')!.frame)
      const wrong: string[] = []
      let [shown, moved, courses] = [0, 0, 0]
      for (const s of [5, 8.2]) {
        for (let i = 0; i <= 8; i++) {
          for (let j = 0; j <= 8; j++) {
            const cam = { cx: r.x + (r.w * i) / 8, cy: r.y + (r.h * j) / 8, s }
            const got = strays(cam, vw, vh)
            wrong.push(...got.wrong.map((x) => `s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}): ${x}`))
            shown += got.shown
            moved += got.moved
            courses += got.courses
          }
        }
      }
      // Not an empty pass: names show, course and place names among them, and some were moved.
      expect(courses).toBeGreaterThan(50)
      expect(moved).toBeGreaterThan(10)
      expect([wrong.length, ...wrong.slice(0, 5)]).toEqual([0]) // rule: name-stands-one-allowed-move-from-its-anchor
    })
  }
})

// ---------------------------------------------------------------- the picture path (doc-19 section 3)

describe('a place drawn by a picture, or by its drawing', () => {
  // The stand in fixture, our own art; an Icograms entry is built in memory over it, and its title says so.
  const own: ArtAsset = { ...parseManifest(JSON.parse(readFileSync(join(process.cwd(), 'src/art/fixture/manifest.json'), 'utf8')))[0]!, url: '/art/stand-in.svg' }
  const icograms: ArtAsset = { ...own, licence: 'icograms-basic', nonCommercial: true, source: 'in memory, over the stand in', credit: { name: 'Icograms', href: 'https://icograms.com' } }
  const make = (art: ArtAsset[], band: 'far' | 'near' = 'far') => buildWorld(campusCatalogue, layout, {}, campusDone, { band, art })
  const stadiumIds = (w: World) => w.items.filter((i) => i.id.startsWith('stadium/')).map((i) => i.id).sort()

  it('draws the stadium from its drawing when the art holds none (art-off-without-files)', () => {
    expect(stadiumIds(make([]))).toEqual(['stadium/bowl', 'stadium/gate', 'stadium/pitch'])
    expect(stadiumIds(buildWorld(campusCatalogue, layout, {}, campusDone))).toEqual(['stadium/bowl', 'stadium/gate', 'stadium/pitch'])
  })

  it('draws the stadium from the picture alone when the art holds one for it', () => {
    expect(stadiumIds(make([own]))).toEqual(['stadium/picture'])
  })

  it('leaves every other place as it was, and keeps the lot, the target and the name the same', () => {
    const [a, b] = [make([]), make([own])]
    const rest = (w: World) => JSON.stringify(w.items.filter((i) => !i.id.startsWith('stadium/') && !i.id.startsWith('shadows') && !i.id.startsWith('label')).map((i) => [i.id, i.shapes]))
    expect(rest(b).length).toBe(rest(a).length)
    expect(b.targets.get('stadium')).toEqual(a.targets.get('stadium'))
    expect(b.items.filter((i) => i.primary && i.hit === 'stadium')).toHaveLength(1)
    expect(b.labels.find((l) => l.id === 'stadium/label')?.text).toBe('Stadium')
  })

  it('has two fewer items in the far band with the picture, and stays under the ceilings', () => {
    expect(make([]).items.length - make([own]).items.length).toBe(2)
    expect(make([own]).items.length).toBeLessThanOrEqual(401)
    expect(make([own], 'near').items.length).toBeLessThanOrEqual(435)
  })

  it('has no interpenetrating boxes among what stands, with the picture', () => {
    const items = make([own], 'near').items.slice(make([own], 'near').ground)
    const bad: string[] = []
    const eps = 1e-6
    const sep = (p: Box3, q: Box3) => p.x + p.w <= q.x + eps || q.x + q.w <= p.x + eps || p.y + p.d <= q.y + eps || q.y + q.d <= p.y + eps || p.z + p.h <= q.z + eps || q.z + q.h <= p.z + eps
    const pic = items.find((i) => i.id === 'stadium/picture')!
    for (const o of items) if (o !== pic && !sep(pic.box, o.box)) bad.push(o.id)
    expect(bad).toEqual([])
  })

  it('casts no shadow for a picture, while the drawn stadium casts one (picture-casts-no-shadow)', () => {
    expect(campusCasters(layout, [], []).some((c) => c.id === 'stadium')).toBe(true)
    expect(campusCasters(layout, [], [own]).some((c) => c.id === 'stadium')).toBe(false)
  })

  it('credits Icograms only when an icograms-basic picture is drawn (credit-with-the-art)', () => {
    expect(make([icograms]).credits).toEqual([{ name: 'Icograms', href: 'https://icograms.com' }])
    expect(make([own]).credits).toEqual([])
    expect(make([]).credits).toEqual([])
    const other = { ...icograms, id: 'second', place: 'nowhere' } // an asset for a place that is not drawn is not drawn
    expect(make([icograms, other]).credits).toHaveLength(1)
  })

  it('blocks a name across the hexagon of the picture, as it blocks one across a roof (names-off-the-picture)', () => {
    const w = make([own])
    const it = w.items.find((i) => i.id === 'stadium/picture')!
    const masses = nameMasses(w.items)
    const hex = it.shapes.find((s) => s.kind === 'area')!.pts
    expect(masses.some((m) => JSON.stringify(m.pts) === JSON.stringify(hex))).toBe(true)
    const mid = project(it.box.x + it.box.w / 2, it.box.y + it.box.d / 2, it.box.z)
    expect(liesAcross(masses, { x0: mid.x - 3, x1: mid.x + 3, y0: mid.y - 1, y1: mid.y + 1 })).toBe(true)
    expect(liesAcross(nameMasses(make([]).items), { x0: mid.x - 3, x1: mid.x + 3, y0: mid.y - 1, y1: mid.y + 1 })).toBe(false)
  })
})
