// The hall: the outside of a course building in the A4 colours, with the door
// kit as near detail (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue" and "Zoom bands
// and labels"). Picking and fading work as for today's course building.
import { describe, expect, it } from 'vitest'
import type { DrawItem } from '../../drawlist'
import { ZS, type Box3 } from '../../iso'
import { BD, BW, WALL_H } from '../../layout'
import { C } from '../../shapes'
import { checkPiece, drawnElements, PIECE_CHECKS } from '../harness'
import { hall, HALL_AMP, HALL_SHAPES, HALL_WALL, HALLS, hallHeights, hallStyle, isDoorKit, KIT_SHAPES, type HallSite, type HallStyleName } from './halls'

const NAMES = Object.keys(HALLS) as HallStyleName[]
const ID = 'sample/sample-course'
const site = (door: 'x' | 'y', z = 1.5): HallSite => ({ id: ID, door, box: { x: -80, y: -14, z, w: BW, d: BD, h: WALL_H } })
const fills = (items: DrawItem[]) => items.flatMap((it) => it.shapes.map((s) => (s.kind === 'poly' ? s.fill : null)))
const by = (items: DrawItem[], tail: string) => items.find((it) => it.id === `${ID}/${tail}`)!

describe('a hall', () => {
  it('has the counts of its catalogue rows', () => {
    expect(HALL_SHAPES).toBe(20)
    expect(KIT_SHAPES).toBe(6)
  })

  for (const name of NAMES) {
    for (const door of ['x', 'y'] as const) {
      it(`${name} with its door on ${door} follows the five piece rules in both bands`, () => {
        const s = site(door)
        const b = s.box
        // A desk in the classroom paints before the front walls; the kit stands in front of its wall.
        const desk = { id: 'desk', box: { x: b.x + 6, y: b.y + 5, z: b.z + 0.32, w: 6, d: 1.6, h: 0.8 } satisfies Box3 }
        const wall = `${ID}/wall-f${door}`
        const outside: [string, string][] = [
          [desk.id, `${ID}/wall-fy`],
          [desk.id, `${ID}/wall-fx`],
          [`${ID}/wall-fy`, `${ID}/roof`],
          [`${ID}/wall-fx`, `${ID}/roof`],
        ]
        const hits = { [`${ID}/wall-fy`]: ID, [`${ID}/wall-fx`]: ID, [`${ID}/roof`]: ID }
        const far = checkPiece({
          name: `${name} hall, far`,
          build: () => hall(s, 3, { band: 'far', style: HALLS[name] }),
          elements: { atMost: HALL_SHAPES },
          probes: [desk],
          before: outside,
          hits,
        })
        expect(far).toEqual(PIECE_CHECKS)
        const near = checkPiece({
          name: `${name} hall, near`,
          build: () => hall(s, 3, { band: 'near', style: HALLS[name] }),
          elements: { atMost: HALL_SHAPES + KIT_SHAPES },
          probes: [desk],
          // A flat roof has no eave over the kit, so only an overhanging roof must paint after it.
          before: [...outside, [wall, `${ID}/kit`], ...(HALLS[name].roof === 'flat' ? [] : [[`${ID}/kit`, `${ID}/roof`] as [string, string]])],
          hits: { ...hits, [`${ID}/kit`]: ID },
        })
        expect(near).toEqual(PIECE_CHECKS)
      })
    }
  }

  it('hall door kit marked as the LOD detail: the far band has none, the near band has one of at most 6 shapes', () => {
    for (const name of NAMES) {
      for (const door of ['x', 'y'] as const) {
        const far = hall(site(door), 0, { band: 'far', style: HALLS[name] })
        const near = hall(site(door), 0, { band: 'near', style: HALLS[name] })
        expect(far.filter(isDoorKit)).toEqual([])
        const kits = near.filter(isDoorKit)
        expect(kits.map((k) => k.id)).toEqual([`${ID}/kit`])
        expect(drawnElements(kits)).toBeGreaterThan(0)
        expect(drawnElements(kits)).toBeLessThanOrEqual(KIT_SHAPES)
        // The kit is the only thing the band changes.
        expect(near.filter((it) => !isDoorKit(it))).toEqual(far)
        expect(drawnElements(far)).toBeLessThanOrEqual(HALL_SHAPES)
      }
    }
  })

  it('draws these shapes, style by style: the outside, then the door kit', () => {
    const counts = Object.fromEntries(
      NAMES.map((name) => {
        const near = hall(site('y'), 0, { band: 'near', style: HALLS[name] })
        return [name, [drawnElements(near.filter((it) => !isDoorKit(it))), drawnElements(near.filter(isDoorKit))]]
      }),
    )
    expect(counts).toEqual({ sample: [16, 6], second: [16, 6], large: [16, 6], largeWing: [16, 4], algebra: [19, 6], geometry: [16, 6] })
  })

  // H1: a class is in where the course has episodes, and then a pane or more of the upper row of the door wall is lit.
  it('lights at least one pane of the door wall where a class is in, the same panes twice, and none where no class is', () => {
    const glassOf = (items: DrawItem[], wall: string) => by(items, wall).shapes.filter((s) => s.kind === 'poly' && s.fill === C.glass).length
    const cheese = (items: DrawItem[], wall: string) => by(items, wall).shapes.filter((s) => s.kind === 'poly' && s.fill === C.cheese)
    for (const door of ['x', 'y'] as const) {
      const [on, off] = [`wall-f${door}`, `wall-f${door === 'x' ? 'y' : 'x'}`]
      for (const name of NAMES) {
        for (const index of [0, 1, 2, 3, 4, 5]) {
          const lit = hall(site(door), index, { band: 'far', style: HALLS[name], glow: true })
          const dark = hall(site(door), index, { band: 'far', style: HALLS[name] })
          expect(by(lit, on).shapes.length, `${name} ${door} ${index}`).toBe(by(dark, on).shapes.length + 1)
          expect(cheese(dark, on), `${name} ${door} ${index} dark`).toEqual([])
          const [glow, ...more] = cheese(lit, on)
          expect(more).toEqual([])
          expect(glow).toMatchObject({ kind: 'poly', fill: C.cheese })
          expect((glow as { pts: number[] }).pts.length).toBeGreaterThanOrEqual(8)
          expect(glassOf(lit, on)).toBe(glassOf(dark, on))
          // The wall the door is not on stays dark, and so does every other item.
          expect(cheese(lit, off)).toEqual([])
          expect(JSON.stringify(hall(site(door), index, { band: 'far', style: HALLS[name], glow: true }))).toBe(JSON.stringify(lit))
        }
      }
    }
    // Each hall of the campus picks its own panes: not one pattern for all.
    const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => JSON.stringify(cheese(hall(site('y'), i, { band: 'far', style: HALLS.sample, glow: true }), 'wall-fy')))
    expect(new Set(pts).size).toBeGreaterThan(1)
  })

  it('is picked and named as today: the roof names the course, walls and kit carry its hit', () => {
    const items = hall(site('y'), 0, { band: 'near' })
    expect(items.map((it) => it.id)).toEqual([`${ID}/wall-fy`, `${ID}/wall-fx`, `${ID}/roof`, `${ID}/kit`])
    for (const it of items) {
      expect(it.hit).toBe(ID)
      expect(it.inert).toBeUndefined()
    }
    expect(items.filter((it) => it.primary).map((it) => it.id)).toEqual([`${ID}/roof`])
  })

  it('fades as today: the roof as the roof, the front walls and the kit as the front, of its own building', () => {
    const items = hall(site('x'), 7, { band: 'near' })
    expect(by(items, 'roof').fade).toEqual({ building: 7, part: 'roof' })
    for (const tail of ['wall-fy', 'wall-fx', 'kit']) expect(by(items, tail).fade).toEqual({ building: 7, part: 'front' })
  })

  it('stands where its building stands: front walls on the footprint, the roof over it, the kit outside the door', () => {
    for (const door of ['x', 'y'] as const) {
      const s = site(door)
      const b = s.box
      const items = hall(s, 0, { band: 'near', style: HALLS.sample })
      const { walls } = hallHeights(HALLS.sample)
      const fy = by(items, 'wall-fy').box
      const fx = by(items, 'wall-fx').box
      expect(fy.y + fy.d).toBeCloseTo(b.y + BD, 6)
      expect(fx.x + fx.w).toBeCloseTo(b.x + BW, 6)
      for (const w of [fy, fx]) {
        expect(w.x).toBeGreaterThanOrEqual(b.x)
        expect(w.y).toBeGreaterThanOrEqual(b.y)
        expect(w.z).toBeGreaterThan(b.z)
        expect(w.z + w.h).toBeCloseTo(b.z + walls, 6)
      }
      const roof = by(items, 'roof').box
      expect(roof.z).toBeCloseTo(b.z + walls, 6)
      expect(roof.x).toBeLessThan(b.x)
      expect(roof.x + roof.w).toBeGreaterThan(b.x + BW)
      const kit = by(items, 'kit').box
      if (door === 'y') expect(kit.y).toBeGreaterThanOrEqual(b.y + BD)
      else expect(kit.x).toBeGreaterThanOrEqual(b.x + BW)
      expect(kit.z).toBeGreaterThanOrEqual(b.z)
    }
  })

  it('rises with the ground it is given', () => {
    const low = hall(site('y', 0), 0, { band: 'near' })
    const high = hall(site('y', 1.5), 0, { band: 'near' })
    low.forEach((it, i) => expect(high[i]!.box.z - it.box.z).toBeCloseTo(1.5, 6))
  })

  it('wears the A4 colours: the roof reds of the stills, glass in the windows, the house palette on the walls', () => {
    for (const name of NAMES) {
      const style = HALLS[name]
      const items = hall(site('y'), 0, { band: 'far', style })
      expect(fills(items)).toContain(C.glass)
      expect(style.roofCol).toBe(C.roof)
      expect([C.paper, C.paperLight, C.doughTint]).toContain(style.wall)
      expect(fills(items)).toContain(style.wall)
      // A pitched roof shows its lit slope or its slope toward +x, and its far slope.
      const roof = fills([by(items, 'roof')])
      if (style.roof !== 'flat') {
        expect(roof.includes(C.roof) || roof.includes(C.roofSide), name).toBe(true)
        expect(roof, name).toContain(C.roofShade)
      }
    }
  })

  // The A4 look (spec, "The A4 look", item 1). On the wall toward +y a point of a shape has world z = ((sx + y1 + y1) / 2 - sy) / ZS.
  const zOn = (s: HallSite, sx: number, sy: number) => ((sx + 2 * (s.box.y + BD)) / 2 - sy) / ZS - s.box.z

  it('stands taller than its classroom: brick under a cream upper wall, each with its row of small windows', () => {
    expect(HALL_WALL).toBeGreaterThanOrEqual(WALL_H + 1.2)
    for (const name of NAMES) {
      const s = site('x')
      const wall = by(hall(s, 0, { band: 'far', style: HALLS[name] }), 'wall-fy')
      const polys = wall.shapes.flatMap((sh) => (sh.kind === 'poly' ? [sh] : []))
      const [brick, cream, glass] = [polys.find((p) => p.fill === C.brick)!, polys.find((p) => p.fill === HALLS[name].wall)!, polys.find((p) => p.fill === C.glass)!]
      // Only the points on the wall's own plane: the lit wall also turns the corner post, which lies past the wall's end on screen.
      const end = s.box.x + BW - (s.box.y + BD)
      const zs = (p: { pts: number[] }) => p.pts.flatMap((v, k) => (k % 2 === 0 && v <= end + 1e-6 ? [zOn(s, v, p.pts[k + 1]!)] : []))
      const split = Math.max(...zs(brick))
      expect(Math.min(...zs(cream)), name).toBeCloseTo(split, 2)
      expect(Math.max(...zs(cream)), name).toBeCloseTo(HALL_WALL, 2)
      // The brick base is between a third and two thirds of the wall.
      expect(split / HALL_WALL, name).toBeGreaterThan(0.33)
      expect(split / HALL_WALL, name).toBeLessThan(0.67)
      // Two rows of windows: one in the brick, one in the cream wall, each pane small.
      const sills = [...new Set(zs(glass).map((z) => Math.round(z * 100) / 100))].sort((a, b) => a - b)
      expect(sills, name).toHaveLength(4) // rule: hall-two-window-rows
      expect(sills[1]!, name).toBeLessThan(split)
      expect(sills[2]!, name).toBeGreaterThan(split)
      for (const [lo, hi] of [[sills[0]!, sills[1]!], [sills[2]!, sills[3]!]] as [number, number][]) expect(hi - lo, name).toBeLessThanOrEqual(1.2)
    }
  })

  it('has a steep gable or a flat solar roof, never a hip, and the roof shape varies with the course', () => {
    for (const name of NAMES) {
      const style = HALLS[name]
      expect(['gable', 'front', 'flat'], name).toContain(style.roof)
      if (style.roof === 'flat') continue
      const h = hallHeights(style)
      // The rise over half the span the gable covers: 30 degrees at least.
      const half = style.roof === 'gable' ? BD / 2 : BW / 2
      expect((h.ridge - h.walls) / half, name).toBeGreaterThanOrEqual(Math.tan(Math.PI / 6)) // rule: hall-gable-steep
    }
    expect(new Set(NAMES.map((n) => HALLS[n].roof)).size).toBe(3)
  })

  it('has a chimney with smoke on every hall, whatever its roof', () => {
    for (const name of NAMES) {
      expect(HALLS[name].chimney, name).toBe(true)
      for (const door of ['x', 'y'] as const) {
        const roof = by(hall(site(door), 0, { band: 'far', style: HALLS[name] }), 'roof')
        const polys = roof.shapes.flatMap((sh) => (sh.kind === 'poly' ? [sh] : []))
        expect(polys.some((p) => p.fill === C.brick), `${name} chimney`).toBe(true) // rule: hall-chimney-on-every-roof
        expect(polys.some((p) => p.fill === C.paperLight && p.stroke === null), `${name} smoke`).toBe(true)
      }
    }
  })

  it('is drawn with crisp, even outlines: no wobble on any line', () => {
    expect(HALL_AMP).toBe(0)
    for (const name of NAMES) {
      for (const it of hall(site('y'), 0, { band: 'near', style: HALLS[name] })) {
        for (const sh of it.shapes) {
          if (sh.kind === 'text') continue
          // A wobbled point is moved by a hash and no longer sits on the three decimals the builders round to.
          expect(sh.pts.every((v) => Math.abs(v - Math.round(v * 1000) / 1000) < 1e-9), `${name} ${it.id}`).toBe(true)
        }
      }
    }
  })

  it('has a door kit large enough to read at mid zoom, and short enough to stay off the kerb', () => {
    // The mid still is at 5.6 pixels for each iso unit; a world unit along a wall is 1.118 iso units wide on screen.
    const px = (world: number) => world * Math.hypot(1, 0.5) * 5.6
    for (const door of ['x', 'y'] as const) {
      const s = site(door)
      const kit = by(hall(s, 0, { band: 'near', style: HALLS.sample }), 'kit').box
      const [along, out] = door === 'y' ? [kit.w, kit.y + kit.d - (s.box.y + BD)] : [kit.d, kit.x + kit.w - (s.box.x + BW)]
      expect(px(along), `${door} canopy, pots and board`).toBeGreaterThanOrEqual(45) // rule: hall-kit-reads-at-mid-zoom
      expect(kit.h * ZS * 5.6, `${door} canopy height`).toBeGreaterThanOrEqual(22)
      // A hall stands 1.7 world units from the kerb of its road.
      expect(out, `${door} out from the wall`).toBeLessThanOrEqual(1.7) // rule: hall-kit-off-the-kerb
    }
  })

  it('gives its heights, so a name can sit above the roof', () => {
    for (const name of NAMES) {
      const h = hallHeights(HALLS[name])
      expect(h.walls).toBe(HALL_WALL)
      expect(h.ridge).toBeGreaterThan(h.walls)
      const roof = by(hall(site('y', 0), 0, { band: 'far', style: HALLS[name] }), 'roof').box
      expect(roof.z + roof.h).toBeGreaterThanOrEqual(h.ridge - 1e-6)
    }
  })
})

describe('the style of a hall', () => {
  it('is a pure function of its course', () => {
    expect(hallStyle('maths/algebra')).toBe(hallStyle('maths/algebra'))
    expect(hall(site('y'), 0, { band: 'near' })).toEqual(hall(site('y'), 0, { band: 'near', style: hallStyle(ID) }))
  })

  it('is one of the six A4 halls', () => {
    expect(NAMES).toEqual(['sample', 'second', 'large', 'largeWing', 'algebra', 'geometry'])
    for (const id of ['sample/sample-course', 'maths/algebra', 'maths/geometry', 'ai-engineering/agents']) expect(Object.values(HALLS)).toContain(hallStyle(id))
  })

  it('differs between courses, so a new course needs no drawing code', () => {
    const seen = new Set<unknown>()
    for (let k = 0; k < 60; k++) seen.add(hallStyle(`school-${k % 7}/course-${k}`))
    expect(seen.size).toBe(6)
  })
})
