// The hall: the outside of a course building, and its door kit
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue", "Zoom bands and labels").
//
// A hall is today's course building in the A4 look. It keeps the 20 by 14
// footprint and the one storey classroom inside it, and it is picked and fades
// as that building does: the roof names the course and fades as the roof, the
// two front walls fade as the front. The classroom itself (slab, back walls,
// footings, floor, furniture) stays in world.ts. The outside stands taller
// than the classroom's own walls (HALL_WALL), so the brick base, the cream
// upper wall and their two rows of small windows read as the stills do.
//
// Colours, roofs and the door kit are ported from the A4 mockup generator,
// scratch/lls-briefs/gen-a4.mjs: hall lines 140 to 229 (walls and windows 143
// to 164, the door kit 165 to 183, roofs 185 to 205, chimney 206 to 211, tower
// 212 to 218) and the six HALLS lines 456 to 463. The generator's halls are
// smaller and two to four storeys high; the sizes here are scaled to the
// classroom. Where it put several parts into one SVG path, the parts here
// share one ring or one line (sketch.ts).
import type { DrawItem, Stroke } from '../../drawlist'
import { ZS } from '../../iso'
import { hash3 } from '../../jitter'
import { BD, BW, type BuildingLayout } from '../../layout'
import { C, shade } from '../../shapes'
import { chain, sketch, THIN, type P3, type Sketch } from './sketch'

// Shapes in the outside of one hall, at most, and in its door kit, at most:
// their rows in the piece catalogue.
export const HALL_SHAPES = 20
export const KIT_SHAPES = 6

// A hall is drawn with crisp, even outlines: no wobble (spec, "The A4 look", item 2).
export const HALL_AMP = 0 // rule: hall-outlines-crisp

// How high the outside walls stand above the hall's ground: taller than the classroom's own walls (layout.ts WALL_H, 3.6).
export const HALL_WALL = 5 // rule: hall-walls-taller-than-classroom

// The door kit is the generator's, this much larger along the wall and upward, so it reads at the mid zoom.
export const KIT_SCALE = 1.6 // rule: hall-kit-scale

// How far the door kit stands out from its wall, at most: a hall stands 1.7 world units from the kerb of its road.
export const KIT_OUT = 1.6 // rule: hall-kit-off-the-kerb

export type HallStyle = {
  // 'gable': the ridge runs along the long side and the gable end looks toward +x. 'front': the ridge runs across, and one wide gable looks toward +y.
  roof: 'gable' | 'front' | 'flat'
  wall: string
  roofCol: string
  canopy: string // the stripes of the canopy over the door
  board: boolean // a chalk menu board by the door
  chimney: boolean
  tower: boolean
  solar: boolean
}

const style = (roof: HallStyle['roof'], wall: string, canopy: string, more: Partial<HallStyle> = {}): HallStyle => ({
  roof,
  wall,
  roofCol: C.roof,
  canopy,
  board: true,
  chimney: true, // rule: hall-chimney-on-every-roof
  tower: false,
  solar: false,
  ...more,
})

// The six halls of the A4 stills.
export const HALLS = {
  sample: style('gable', C.doughTint, C.tomato),
  second: style('front', C.paperLight, C.basil),
  large: style('flat', C.paper, C.tomato, { solar: true }),
  largeWing: style('front', C.doughTint, C.basil, { board: false }),
  algebra: style('gable', C.paperLight, C.tomato, { tower: true }),
  geometry: style('front', C.doughTint, C.basil),
} satisfies Record<string, HallStyle>

export type HallStyleName = keyof typeof HALLS

const STYLES: HallStyle[] = Object.values(HALLS)

// A course's hall takes its style from its id alone, so a new course needs no
// drawing code.
export function hallStyle(course: string): HallStyle {
  let h = 0
  for (let i = 0; i < course.length; i++) h = Math.floor(hash3(h, course.charCodeAt(i), i) * 0x7fffffff)
  return STYLES[Math.floor(hash3(h, course.length, 5) * STYLES.length)]!
}

// How far each roof rises above the walls. A gable rises over half the 14 unit side, a front gable over half the 20 unit side.
const RISE = { gable: 4.6, front: 6.4, flat: 0.5 } // rule: hall-gable-steep

// How high a hall stands above its ground: the top of its walls and the top of
// its roof, tower and chimney apart.
export function hallHeights(s: HallStyle): { walls: number; ridge: number } {
  return { walls: HALL_WALL, ridge: HALL_WALL + RISE[s.roof] }
}

// The door kit is near detail: the far zoom band leaves it out of the draw list.
export const isDoorKit = (it: DrawItem): boolean => it.id.endsWith('/kit')

export type HallSite = Pick<BuildingLayout, 'id' | 'box' | 'door'>

// As world.ts has them: the interior floor level, the wall thickness, the
// footing that stays when the front walls fade.
const FZ = 0.32
const WT = 0.4
const FOOT = 0.4
const EAVE = 0.5 // how far the roof overhangs the walls

const CHALK = shade(C.basil, 0.62)
const PANEL = shade(C.seaDeep, 0.5)
const DARK = 0.13 // the face toward +x is this much darker
const BASE = FZ + FOOT // where the walls start
const SPLIT = 2.8 // the brick base ends here and the cream upper wall starts: the top of the door
const thin = (color: string, width: number): Stroke => ({ color, width, unit: 'px', join: 'round', cap: 'round' })

// Where the windows of a face stand, as the middle of each along the face.
const slots = (from: number, to: number): number[] => {
  const n = Math.max(2, Math.round((to - from) / 2.8))
  return Array.from({ length: n }, (_, i) => from + ((i + 0.5) * (to - from)) / n)
}
const doorOf = (list: number[]): number => list[Math.floor(list.length / 2)]!

// One front wall: the brick base, the cream upper wall, the mortar lines, and
// two rows of small windows in one ring: the lower row joined along its sills,
// up the end of the wall, and back along the sills of the upper row. The wall
// with the door has it where the middle window of the lower row would be.
function frontWall(s: Sketch, at: (u: number, z: number) => P3, from: number, to: number, corner: P3[], lit: boolean, st: HallStyle, door: boolean, glow: number | null): void {
  const tone = (c: string) => (lit ? c : shade(c, DARK))
  // `corner`, points on the ground, carries the lit wall round the corner post, which the other wall stops short of.
  const sheet = (z0: number, z1: number): P3[] => [at(from, z0), at(to, z0), ...corner.map((p): P3 => [p[0], p[1], p[2] + z0]), ...corner.map((p): P3 => [p[0], p[1], p[2] + z1]).reverse(), at(to, z1), at(from, z1)]
  s.poly(sheet(BASE, SPLIT), tone(C.brick), THIN)
  s.poly(sheet(SPLIT, HALL_WALL), tone(st.wall))
  s.line([at(from + 0.5, BASE + 0.7), at(to - 0.5, BASE + 0.7), at(to - 0.5, BASE + 1.4), at(from + 0.5, BASE + 1.4)], thin(shade(C.brick, 0.22), 0.7))
  const mids = slots(from, to)
  const gap = door ? doorOf(mids) : null
  const [low, high, half] = [BASE + 0.62, SPLIT + 0.62, 0.55]
  const tall = 1.05
  const lower = mids.filter((u) => u !== gap).map((u): P3[] => [at(u - half, low), at(u - half, low + tall), at(u + half, low + tall), at(u + half, low)])
  const upper = [...mids].reverse().map((u): P3[] => [at(u + half, high), at(u + half, high + tall), at(u - half, high + tall), at(u - half, high)])
  s.poly(chain([...lower, [at(to, low)], [at(to, high)], ...upper]), C.glass, THIN) // rule: hall-two-window-rows
  if (glow !== null && door) {
    // A class is in: some panes of the upper row are lit, as many as the hall's own hash says, and at least the first.
    const on = mids.map((_, k) => hash3(glow, k, 61) < 0.45)
    if (!on.some(Boolean)) on[0] = true
    const panes = mids.flatMap((u, k): P3[][] => (on[k] ? [[at(u - half, high), at(u - half, high + tall), at(u + half, high + tall), at(u + half, high)]] : []))
    s.poly(chain(panes), C.cheese, THIN) // rule: hall-glows-when-class-is-in
  }
  if (gap !== null) s.poly([at(gap - 0.9, BASE), at(gap + 0.9, BASE), at(gap + 0.9, SPLIT), at(gap - 0.9, SPLIT)], shade(st.roofCol, 0.25), THIN)
}

// The roof, drawn about the middle of the footprint: `a` along the long side
// (world x), `c` across it, `z` above the ground.
function roofOf(s: Sketch, q: (a: number, c: number, z: number) => P3, st: HallStyle): void {
  const [ha, hc, H, ov] = [BW / 2, BD / 2, HALL_WALL, EAVE]
  const rh = RISE[st.roof]
  const dark = shade(st.wall, DARK)
  // The height of the roof's surface over a point of the footprint.
  const over = (a: number, c: number): number => H + rh * (st.roof === 'gable' ? 1 - Math.abs(c) / (hc + ov) : st.roof === 'front' ? 1 - Math.abs(a) / (ha + ov) : 1)
  const on = (a: number, c: number): P3 => q(a, c, over(a, c))
  // A round attic window in the gable, on the plane `c` = k or `a` = k.
  const attic = (face: 'a' | 'c', k: number, z: number): P3[] => Array.from({ length: 10 }, (_, i): P3 => {
    const [u, w] = [0.7 * Math.cos((Math.PI * i) / 5), 0.7 * Math.sin((Math.PI * i) / 5)]
    return face === 'a' ? q(k, u, z + w) : q(u, k, z + w)
  })
  const tiles = thin(C.roofShade, 0.9)

  if (st.roof === 'gable') {
    s.poly([q(ha, -hc, H), q(ha, hc, H), q(ha, 0, H + rh)], dark)
    if (!st.tower) s.poly(attic('a', ha, H + rh * 0.36), C.glass, THIN)
    s.poly([q(-ha - ov, -hc - ov, H), q(ha + ov, -hc - ov, H), q(ha + ov, 0, H + rh), q(-ha - ov, 0, H + rh)], C.roofShade)
    s.poly([q(-ha - ov, hc + ov, H), q(ha + ov, hc + ov, H), q(ha + ov, 0, H + rh), q(-ha - ov, 0, H + rh)], st.roofCol)
    // Two rows of tiles in one line, turning at the end.
    const [l, r] = [-ha - ov, ha + ov]
    s.line([on(l, (hc + ov) * 0.36), on(r, (hc + ov) * 0.36), on(r, (hc + ov) * 0.7), on(l, (hc + ov) * 0.7)], tiles)
  } else if (st.roof === 'front') {
    s.poly([q(-ha, hc, H), q(ha, hc, H), q(0, hc, H + rh)], st.wall)
    s.poly(attic('c', hc, H + rh * 0.36), C.glass, THIN)
    s.poly([q(-ha - ov, -hc - ov, H), q(-ha - ov, hc + ov, H), q(0, hc + ov, H + rh), q(0, -hc - ov, H + rh)], C.roofShade)
    s.poly([q(ha + ov, -hc - ov, H), q(ha + ov, hc + ov, H), q(0, hc + ov, H + rh), q(0, -hc - ov, H + rh)], C.roofSide)
    const [n, f] = [hc + ov, -hc - ov]
    s.line([on((ha + ov) * 0.36, n), on((ha + ov) * 0.36, f), on((ha + ov) * 0.7, f), on((ha + ov) * 0.7, n)], tiles)
  } else {
    const top = H + rh
    s.poly([q(-ha, hc, H), q(ha, hc, H), q(ha, hc, top), q(-ha, hc, top)], shade(st.wall, -0.35))
    s.poly([q(ha, -hc, H), q(ha, hc, H), q(ha, hc, top), q(ha, -hc, top)], shade(dark, -0.2))
    s.poly([q(-ha, -hc, top), q(ha, -hc, top), q(ha, hc, top), q(-ha, hc, top)], shade(st.wall, -0.4))
    s.poly([q(-ha + 0.5, -hc + 0.5, top), q(ha - 0.5, -hc + 0.5, top), q(ha - 0.5, hc - 0.5, top), q(-ha + 0.5, hc - 0.5, top)], shade(C.paper, 0.12), THIN)
    if (st.solar) {
      // Five solar panels in one ring, joined along the rail at their near edge; the chimney stands at their left.
      const panels: P3[][] = []
      for (let i = 0; i < 5; i++) {
        const a = -ha + 3.7 + i * 3.1
        panels.push([q(a, hc - 1.8, top + 0.1), q(a, -hc + 1.8, top + 0.1), q(a + 2.6, -hc + 1.8, top + 0.1), q(a + 2.6, hc - 1.8, top + 0.1)])
      }
      s.poly(chain(panels), PANEL, THIN)
    }
  }

  if (st.chimney) {
    // On the slope the viewer sees, or at the back of a flat roof: its two seen faces in one ring, standing on the roof.
    const e = 0.8
    const [a, c] = st.roof === 'gable' ? [st.tower ? ha - 5 : -ha + 4, hc * 0.3] : st.roof === 'front' ? [ha * 0.34, -hc + 3.4] : [-ha + 1.9, -hc + 2.4]
    const top = (st.roof === 'flat' ? over(a, c) + 2 : H + rh + 0.8)
    s.poly(
      [on(a - e, c + e), on(a + e, c + e), on(a + e, c - e), q(a + e, c - e, top), q(a + e, c + e, top), on(a + e, c + e), q(a + e, c + e, top), q(a - e, c + e, top)],
      C.brick,
      THIN,
    )
    // The pale cap and two puffs of smoke in one ring, with no outline.
    const puff = (dx: number, dz: number, r: number): P3[] => {
      const [x, y, z] = q(a, c, top + dz)
      return Array.from({ length: 10 }, (_, i): P3 => {
        const t = (2 * Math.PI * i) / 10
        return [x + (dx + r * Math.cos(t)) / 2, y - (dx + r * Math.cos(t)) / 2, z - (r * Math.sin(t)) / ZS]
      })
    }
    s.poly(chain([[q(a - e, c + e, top), q(a + e, c + e, top), q(a + e, c - e, top), q(a - e, c - e, top)], puff(0.4, 1.1, 0.6), puff(1.2, 2.3, 0.85)]), C.paperLight, null)
  }

  if (st.tower) {
    // A clock tower through the ridge: two faces, a two sided spire in one ring, a clock.
    const [a, e, top] = [-5, 1.6, H + rh + 3.4]
    const cap = e + 0.4
    const apex = q(a, 0, top + 2.6)
    s.poly([on(a - e, e), on(a + e, e), q(a + e, e, top), q(a - e, e, top)], st.wall)
    s.poly([on(a + e, e), on(a + e, 0), on(a + e, -e), q(a + e, -e, top), q(a + e, e, top)], dark)
    s.poly([q(a - cap, cap, top), q(a + cap, cap, top), q(a + cap, -cap, top), apex, q(a + cap, cap, top), apex], st.roofCol)
    // The clock and its hands in one ring: from twelve to the middle, out to four and back.
    const [r, zc] = [0.9, top - 1.3]
    const rim = Array.from({ length: 12 }, (_, i): P3 => q(a + r * Math.sin((i * Math.PI) / 6), e, zc + r * Math.cos((i * Math.PI) / 6)))
    const middle = q(a, e, zc)
    s.poly([rim[0]!, middle, q(a + 0.45, e, zc - 0.26), middle, ...rim], C.paperLight, THIN)
  }
}

// The door kit: two basil pots, a chalk menu board, a striped canopy.
// `out(u, w, z)`: `u` along the wall from the middle of the door, `w` out from
// the wall, `z` above the ground. Along the wall and upward it is KIT_SCALE
// times the generator's; outward it stays short of the kerb.
function kitOf(s: Sketch, out: (u: number, w: number, z: number) => P3, st: HallStyle): void {
  const K = KIT_SCALE
  const pot = (u: number): P3[] => [out(u - 0.3 * K, 0.6, 0), out(u - 0.38 * K, 0.6, 0.65 * K), out(u + 0.38 * K, 0.6, 0.65 * K), out(u + 0.3 * K, 0.6, 0)]
  const at = 1.45 * K
  // Both pots in one ring; the line that joins them is the doorstep.
  s.poly(chain([pot(-at), pot(at)]), shade(C.tomato, 0.12), THIN)
  // Both basil plants in one ring, joined down the middle of each pot and along the doorstep.
  const plant = (u: number): P3[] => {
    const [x, y, z] = out(u, 0.6, 1.15 * K)
    return Array.from({ length: 11 }, (_, i): P3 => {
      const t = Math.PI / 2 + (2 * Math.PI * i) / 10
      return [x + (0.55 * K * Math.cos(t)) / 2, y - (0.55 * K * Math.cos(t)) / 2, z - (0.55 * K * Math.sin(t)) / ZS]
    })
  }
  s.poly(chain([plant(-at), [out(-at, 0.6, 0.65 * K)], [out(-at, 0.6, 0)], [out(at, 0.6, 0)], [out(at, 0.6, 0.65 * K)], plant(at)]), C.leaf, THIN)
  if (st.board) {
    const [b0, b1] = [2.1 * K, 3.1 * K]
    s.poly([out(b0, KIT_OUT, 0), out(b1, KIT_OUT, 0), out(b1, 1.25, 1.6 * K), out(b0, 1.25, 1.6 * K)], CHALK, THIN)
    // Three chalk lines written in one stroke.
    s.line([out(b0 + 0.4, 1.33, 1.2 * K), out(b1 - 0.4, 1.33, 1.2 * K), out(b0 + 0.4, 1.42, 0.85 * K), out(b1 - 0.65, 1.42, 0.85 * K), out(b0 + 0.4, 1.5, 0.5 * K), out(b1 - 0.5, 1.5, 0.5 * K)], thin(C.paperLight, 1.1))
  }
  // The canopy hangs over the door, from above its lintel.
  const [hi, lo] = [SPLIT + 0.95, SPLIT + 0.05]
  const cloth = (u0: number, u1: number): P3[] => [out(u0, 0, hi), out(u1, 0, hi), out(u1, KIT_OUT, lo), out(u0, KIT_OUT, lo)]
  s.poly(cloth(-1.5 * K, 1.5 * K), C.paperLight, THIN)
  // Three stripes in one ring, with no outline.
  s.poly(chain([cloth(-1.5 * K, -K), cloth(-0.5 * K, 0), cloth(0.5 * K, K)]), st.canopy, null)
}

// The outside of the course building at `site`, as draw list items. `index`
// is the building's own number, which its fade follows, and which picks the lit panes where `glow` says a class is in. In the near band the
// door kit comes with it; in the far band it is left out.
export function hall(site: HallSite, index: number, opts: { band: 'far' | 'near'; style?: HallStyle; glow?: boolean }): DrawItem[] {
  const st = opts.style ?? hallStyle(site.id)
  const { x: bx, y: by, z: z0 } = site.box
  const [x1, y1] = [bx + BW, by + BD]
  const front = { building: index, part: 'front' as const }
  const base = z0 + BASE
  const tall = HALL_WALL - BASE

  // The wall toward +y, with the corner post; then the wall toward +x.
  const wy = sketch()
  frontWall(wy, (u, z) => [u, y1, z0 + z], bx + WT, x1, [[x1, y1 - WT, z0]], true, st, site.door === 'y', opts.glow ? index : null)
  const wallY = wy.item(`${site.id}/wall-fy`, HALL_AMP, { box: { x: bx + WT, y: y1 - WT, z: base, w: BW - WT, d: WT, h: tall }, fade: front })
  const wx = sketch()
  frontWall(wx, (u, z) => [x1, u, z0 + z], by + WT, y1 - WT, [], false, st, site.door === 'x', opts.glow ? index : null)
  const wallX = wx.item(`${site.id}/wall-fx`, HALL_AMP, { box: { x: x1 - WT, y: by + WT, z: base, w: WT, d: BD - 2 * WT, h: tall }, fade: front })

  const r = sketch()
  roofOf(r, (a, c, z) => [bx + BW / 2 + a, by + BD / 2 + c, z0 + z], st)
  const roof = r.item(`${site.id}/roof`, HALL_AMP, { fade: { building: index, part: 'roof' } })
  roof.primary = true // rule: hall-roof-names-course

  const outside = [wallY, wallX, roof]
  for (const it of outside) it.hit = site.id // rule: hall-picks-its-course
  if (opts.band === 'far') return outside // rule: hall-kit-near-only

  const k = sketch()
  const du = doorOf(site.door === 'y' ? slots(bx + WT, x1) : slots(by + WT, y1 - WT))
  kitOf(k, (u, w, z) => (site.door === 'y' ? [du + u, y1 + w, z0 + z] : [x1 + w, du - u, z0 + z]), st)
  const kit = k.item(`${site.id}/kit`, HALL_AMP, { hit: site.id, fade: front })
  return [...outside, kit]
}
