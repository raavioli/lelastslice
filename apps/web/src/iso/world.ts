// The renderer independent world: targets (things you can fly to), the draw
// list (items in painter's order) and labels, built from the catalogue, the
// campus layout, the season each course shows, the learner's progress, each
// course's roadmap and the folders the learner bookmarked.
import type { ArtAsset } from '../art/manifest'
import { hasEpisodes, type Catalogue, type Course } from '../catalogue'
import { pageUrl } from '../episode/api'
import { roadmapOf, stopState, todayStop, type Roadmap, type StopState } from '../roadmap'
import type { Band } from './camera'
import { depthSort } from './depth'
import { ink, type DrawItem, type Paint, type Shape, type Stroke } from './drawlist'
import { AREAS, classroomFurniture, classroomProps, DESK_H, DESK_ZONE, roadmapLayout, type AreaKind, type DeskFolder, type Furniture, type Prop } from './interior'
import { project, ZS, type Box3, type Vec3 } from './iso'
import { jitterShapes } from './jitter'
import { BD, BW, MEDITATION_SITE, ROAD_W, WALL_H, type BuildingLayout, type CampusLayout, type CivicLayout, type Rect } from './layout'
import { breakwater } from './pieces/ground/breakwater'
import { buoy } from './pieces/ground/buoy'
import { coast } from './pieces/ground/coast'
import { ISLAND_TOP, joinRings } from './pieces/ground/island'
import { coastDistance, land, onLand } from './pieces/ground/land'
import { lighthouse } from './pieces/ground/lighthouse'
import { HOUSES, mainland } from './pieces/ground/mainland'
import { FERRY_PIER, MARINA_PIER, pier } from './pieces/ground/pier'
import { crates } from './pieces/ground/crates'
import { PATH_KEEP_CLEAR, paths } from './pieces/ground/paths'
import { PAVER } from './pieces/ground/paving'
import { POND_KEEP_CLEAR, pond } from './pieces/ground/pond'
import { shadows, type Caster } from './pieces/ground/shadow'
import { reeds } from './pieces/ground/reeds'
import { ducks } from './pieces/movers/duck'
import { quay } from './pieces/ground/quay'
import { seats } from './pieces/ground/seat'
import { treeFootprints, trees } from './pieces/ground/trees'
import { plotGround, yard, yardSlabs } from './pieces/ground/yard'
import { waves } from './pieces/ground/waves'
import { boats } from './pieces/movers/boats'
import { ecoBuses } from './pieces/movers/ecoBus'
import { gulls } from './pieces/movers/gull'
import { scooters } from './pieces/movers/scooter'
import { chimney, smoke } from './pieces/movers/smoke'
import { VANS, vans } from './pieces/movers/van'
import { isNearWalker, standers, walkers } from './pieces/movers/walker'
import { hall, isDoorKit } from './pieces/movers/halls'
import { buildingNameSpots, schoolNameSpots, settleNames, type NameSpot } from './names'
import { signposts } from './pieces/roads/signpost'
import { roadGround } from './pieces/roads/trunkRoad'
import { CIVIC_LABEL_PX, placePart } from './places'
import { block, C, disc, faceRect, faces, faceText, flatRect, floorText, line, poly, shade } from './shapes'
import { slotCentre } from './slots'

export type Level = 'campus' | 'school' | 'plot' | 'course' | 'room' | 'item' | 'road' | 'civic'

export type Target = {
  id: string
  level: Level
  name: string // accessible name
  title: string // breadcrumb text
  frame: Box3 // what the camera frames when flying here
  parent: string | null
  course?: string // the course this target belongs to
  comingSoon?: boolean
  announce?: string // said when a coming soon target is picked
  tip?: string // a tooltip for pointer hover and keyboard focus
  // Clicking this opens a floating window: the Notes (with the TA panel focused for the cubicle) or the Course window.
  opens?: { window: 'notes' | 'course'; ta?: boolean }
  planned?: { code: string; title: string; n: number; open: boolean } // a planned school's site, or the slabs of an open school's courses still to come (`open`): its plan code and title, and how many courses; the campus opens its school card
  visit?: string // once the camera arrives, the app opens this route (the Registrar, a desk folder's part in the Episode window)
}

export type Label = {
  id: string
  level: 'school' | 'plot' | 'course' | 'room' | 'item'
  text: string
  at: Vec3
  ref: string // target whose on screen size decides visibility
  building: number // -1 when not inside a building
  planned?: boolean // a planned school's name: shown in the far band, whether picked or not
  code?: string // a planned school's plan code, written in place of its title on a view under 600 pixels wide
  civic?: boolean // a civic building has no rooms to hand over to, so its name stays however close the camera comes
  minPx?: number // a room label shows from this screen width of its ref (default 90); a course label (default 50)
  drop?: boolean // the name hangs under its anchor, its top edge there; otherwise it stands on it
  side?: 1 | -1 // the name starts at its anchor and runs to the right (1), or ends there (-1); otherwise its middle is there
  spots?: NameSpot[] // the places the name may take, best first; `assemble` settles on one, and `at` is then that one
}

export type Seasons = Record<string, number> // course id to 0 based season

export type World = {
  targets: Map<string, Target>
  items: DrawItem[] // painter's order: the ground sheets, then everything that stands, sorted by depth
  ground: number // how many items at the front of `items` are ground sheets
  labels: Label[]
  buildings: { id: string; box: Box3 }[]
  credits?: Credit[] // who is to be credited on the page: the distinct credit of each icograms-basic picture drawn (doc-19 section 5)
  buildMs: number
}

export type Credit = { name: string; href: string }

// Heights above the ground a thing stands on. Buildings, the plaza and the
// classrooms are drawn as if that ground were at z = 0 and then raised to the
// island top (`raise`), so these are the same numbers on every island.
const Z_PLAZA = 0.006
const Z_ROAD = 0.01
const STAND = 0.05
const SLAB_TOP = 0.28
const FZ = 0.32 // interior floor level for standing things
const WT = 0.4 // wall thickness
const FOOT = 0.4 // footing left standing when front walls fade

// Wobble amplitude (iso units) by how big the thing is drawn.
// What the learner sees from outside is drawn as the A4 stills draw it, with crisp, even outlines: a hall's slab and
// footings, the Registrar's Office, the plaza, its fountain and its lamps (spec, "The A4 look", item 2). The classroom inside keeps its wobble.
const CRISP = 0 // rule: outside-outlines-crisp
const AMP = { ground: 0.5, lawn: 0.3, road: 0.12, hedge: 0.18, tree: 0.12, building: 0.22, sign: 0.08, floor: 0.06, furniture: 0.04, prop: 0.018 }

// `sheets` are ground sheets: flat things on the water or on the island top,
// painted before everything that stands and never depth sorted (assemble).
export type Part = { items: DrawItem[]; targets: Map<string, Target>; labels: Label[]; sheets?: DrawItem[]; credits?: Credit[] }

// A thing drawn on ground at z = 0, raised by `dz` world units: straight up the screen.
function raiseItem(it: DrawItem, dz: number): DrawItem {
  const dy = dz * ZS
  const up = (pts: number[]) => pts.map((v, k) => (k % 2 === 1 ? v - dy : v))
  return {
    ...it,
    box: { ...it.box, z: it.box.z + dz },
    shapes: it.shapes.map((sh): Shape => (sh.kind === 'text' ? { ...sh, m: [sh.m[0], sh.m[1], sh.m[2], sh.m[3], sh.m[4], sh.m[5] - dy] } : { ...sh, pts: up(sh.pts) })),
  }
}

function raise(p: Part, dz: number): Part {
  // (the credits stand as they are: they say who drew a picture, not where)
  const targets = new Map<string, Target>()
  const up = (v: Vec3): Vec3 => ({ ...v, z: v.z + dz })
  for (const [id, t] of p.targets) targets.set(id, { ...t, frame: { ...t.frame, z: t.frame.z + dz } })
  return { ...(p.credits ? { credits: p.credits } : {}), items: p.items.map((it) => raiseItem(it, dz)), targets, labels: p.labels.map((l) => ({ ...l, at: up(l.at), ...(l.spots ? { spots: l.spots.map((q) => ({ ...q, at: up(q.at) })) } : {}) })) }
}

const item = (id: string, box: Box3, shapes: Shape[], amp: number, extra: Partial<DrawItem> = {}): DrawItem => ({
  id,
  box,
  shapes: jitterShapes(shapes, amp),
  ...extra,
})

const boxRectOf = (b: Box3) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

const pad = (b: Box3, m: number): Box3 => ({ x: b.x - m, y: b.y - m, z: b.z, w: b.w + 2 * m, d: b.d + 2 * m, h: b.h })

// Arrows painted on a road, pointing from the prerequisite to the course that needs it.
export function roadArrows(pts: [number, number][]): { at: [number, number]; dir: [number, number] }[] {
  const out: { at: [number, number]; dir: [number, number] }[] = []
  const lens = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i]![0], b[1] - pts[i]![1]))
  const total = lens.reduce((a, b) => a + b, 0)
  for (let d = 3; d < total - 2; d += 6) {
    let acc = 0
    for (let i = 0; i < lens.length; i++) {
      const len = lens[i]!
      if (d <= acc + len) {
        const a = pts[i]!
        const b = pts[i + 1]!
        const dir: [number, number] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
        const t = d - acc
        out.push({ at: [a[0] + dir[0] * t, a[1] + dir[1] * t], dir })
        break
      }
      acc += len
    }
  }
  return out
}

// ---------------------------------------------------------------- campus

const PLAZA_R = 11 // the round plaza at the middle of the hub
const overlap = (a: Box3, b: Box3) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m })
const mid = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 })
const around = (x: number, y: number, m: number): Rect => ({ x0: x - m, y0: y - m, x1: x + m, y1: y + m })

// The campus itself (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md for the roads, the plaza and the scenery; the ground is
// the one peninsula of LLS-171 slice 1): the sea's waves, the land with its coast, crust, beach and harbour quay, a yard for each school and
// the ground of each plot, the trunk and ring roads, the plaza, and the scenery. Assembled from the pieces of pieces/; nothing here is drawn
// for one school.
function campusPart(_cat: Catalogue, layout: CampusLayout, opts: { reducedMotion?: boolean; art?: ArtAsset[] } = {}): Part {
  const items: DrawItem[] = []
  const sheets: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const reducedMotion = opts.reducedMotion ?? false
  targets.set('campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: layout.built, parent: null }) // rule: first-frame-fits-the-built-campus

  // Where nothing may grow: the roads, and every footprint.
  const lines: Rect[] = layout.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, y0: r.at, x1: r.to, y1: r.at } : { x0: r.at, y0: r.from, x1: r.at, y1: r.to }))
  for (const road of layout.roads) for (let k = 1; k < road.pts.length; k++) lines.push({ x0: road.pts[k - 1]![0], y0: road.pts[k - 1]![1], x1: road.pts[k]![0], y1: road.pts[k]![1] })
  const roundabouts = [{ i: 1, j: 0 }, ...layout.districts.map((d) => d.slot)]
  const footprints: Rect[] = treeFootprints({
    // A roof overhangs its walls, and a place its footprint by up to a unit; the door of each stands clear of trees.
    buildings: [...layout.buildings, ...layout.civics].map((b) => rectOf(b.box)),
    others: [
      ...roundabouts.map((s) => around(slotCentre(s).x, slotCentre(s).y, 4.9)),
      around(0, 0, PLAZA_R),
      ...layout.plotRects,
      ...layout.slabs.map((s) => s.rect),
      { x0: -32, y0: 92, x1: 32, y1: 96 }, // the quay apron
      { x0: 28, y0: 92, x1: 32, y1: 134 },
      ...PATH_KEEP_CLEAR, // rule: world-trees-off-the-paths
      ...POND_KEEP_CLEAR, // rule: world-trees-off-the-pond
      around(LIGHTHOUSE.x, LIGHTHOUSE.y, 2),
      ...HOUSES,
    ],
  })

  // The land and its coast, then the ground that carries a click: a yard for each school, the ground of each plot.
  sheets.push(...coast(), ...land(), ...quay(), ...pond(), ...paths())
  for (const y of layout.yards) sheets.push(...yard({ slug: y.id, rect: y.rect }))
  layout.plots.forEach((p, k) => sheets.push(...plotGround({ n: p.n, rect: layout.plotRects[k]!, ...(p.planned ? { slabs: p.slabs ?? p.planned.n } : {}) })))
  for (const s of layout.slabs) sheets.push(...yardSlabs({ slug: s.school, rect: s.rect, n: s.shown, hit: `more:${s.school}` }))
  for (const d of layout.districts) {
    const r = d.rect
    targets.set(d.id, { id: d.id, level: 'school', name: `School: ${d.title}`, title: d.title, frame: { x: r.x0, y: r.y0, z: 0, w: r.x1 - r.x0, d: r.y1 - r.y0, h: ISLAND_TOP + WALL_H }, parent: 'campus' })
    // The school's name stands beside its roundabout, across no hall and over no road.
    const spots = schoolNameSpots(d.centre, ISLAND_TOP, d.title)
    labels.push({ id: `${d.id}/label`, level: 'school', text: d.title, at: spots[0]!.at, ref: d.id, building: -1, spots })
  }
  // A plot is a coming soon target: flying there shows the plot and the land round it. A plot that holds a planned school is the school's site.
  const ROOM = 28
  for (const p of layout.plots) {
    const c = p.slot && !p.planned ? slotCentre(p.slot) : mid(layout.plotRects[p.n - 1]!) // rule: planned-plot-framed-on-its-rect
    const plot: Target = { id: p.hit, level: 'plot', name: p.name, title: p.name, frame: { x: c.x - ROOM, y: c.y - ROOM, z: 0, w: 2 * ROOM, d: 2 * ROOM, h: ISLAND_TOP }, parent: 'campus' }
    Object.assign(plot, { comingSoon: true, announce: p.announce }) // rule: plot-is-coming-soon
    if (p.planned) Object.assign(plot, { planned: { code: p.planned.code, title: p.planned.title, n: p.planned.n, open: false }, tip: p.planned.title }) // rule: planned-tip-is-the-name
    if (p.planned) plot.title = p.planned.title // rule: planned-crumb-is-the-school-title
    targets.set(p.hit, plot)
    labels.push({ ...p.label, level: 'plot', building: -1 })
  }
  // The slabs of an open school's courses still to come: a coming soon target of the plot level, framed as the school is.
  for (const s of layout.slabs) {
    const d = layout.districts.find((x) => x.id === s.school)!
    const r = d.rect
    const name = `${s.title}: ${s.n === 1 ? '1 more course planned' : `${s.n} more courses planned`}`
    targets.set(`more:${s.school}`, {
      id: `more:${s.school}`, level: 'plot', name, title: s.title, parent: 'campus', comingSoon: true, announce: name, tip: name,
      frame: { x: r.x0, y: r.y0, z: 0, w: r.x1 - r.x0, d: Math.max(r.y1, s.rect.y1) - r.y0, h: ISLAND_TOP + WALL_H }, // the school's yard, grown in front to take in the strip of slabs
      planned: { code: s.code, title: s.title, n: s.n, open: true },
    })
  }
  items.push(...signposts(layout.plots.flatMap((p) => (p.slot ? [p.slot] : [])))) // rule: annex-site-has-no-signpost

  // The roads: the ground of every road is one sheet.
  sheets.push(...roadGround(layout.network, { roundabouts }))

  // The plaza, as the A4 stills draw it: a round disc of stone flags (PAVER, the footpath's paint) over the crossing of the trunks, a dashed ring
  // inside its edge and a gold ring under each lamp; on it a round fountain and four lamp posts.
  const pz = Z_PLAZA + 0.002
  const lampAt = 6 // on the paving inside the dashed ring, clear of the fountain's basin and of both trunks
  const lamps = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]): [number, number] => [sx! * lampAt, sy! * lampAt])
  const gold: Shape = { kind: 'poly', pts: joinRings(lamps.map(([x, y]) => (disc(x, y, pz, 1.1, C.cheese, null, 14) as { pts: number[] }).pts)), fill: C.cheese, stroke: null } // rule: lamp-on-gold-ring
  const plazaFill: Paint = PAVER // rule: plaza-is-paved
  const plaza = item(
    'plaza',
    { x: -PLAZA_R, y: -PLAZA_R, z: Z_PLAZA, w: 2 * PLAZA_R, d: 2 * PLAZA_R, h: 0.002 },
    [disc(0, 0, pz, PLAZA_R, plazaFill, ink(), 40), ringLine(0, 0, pz, PLAZA_R - 1.4, { color: C.dough, width: 0.4, unit: 'iso', dash: [1.6, 1.2] }), gold],
    CRISP,
    { inert: true },
  )
  sheets.push(raiseItem(plaza, ISLAND_TOP))
  const standing = [fountain(), ...lamps.map(([x, y]) => lamp(x, y))]
  items.push(...standing.map((it) => raiseItem(it, ISLAND_TOP)))

  // The harbour and the shore: the breakwater and its beacon, the two piers, the buoys of the mouth, the lighthouse on the tip, the houses
  // of the mainland, and the trees.
  const piers = [...pier(FERRY_PIER), ...pier(MARINA_PIER)]
  const arms = breakwater()
  const mouth = [buoy({ id: 'buoy/mouth-tomato', x: MOUTH.x0, y: MOUTH.y }), buoy({ id: 'buoy/mouth-basil', x: MOUTH.x1, y: MOUTH.y, colour: C.basil })]
  const treeItems = trees({ roads: lines, footprints })
  items.push(...arms, ...piers, ...mouth, ...lighthouse(LIGHTHOUSE), ...mainland(), ...treeItems)
  sheets.push(...shadows(campusCasters(layout, treeItems, opts.art ?? []))) // rule: shadows-know-no-motion

  // The sea: open water is off the land and 2 units off every coast, and off the piers, the arms and the buoys of the mouth.
  const taken: Rect[] = [...piers, ...arms.filter((a) => a.id.startsWith('breakwater/arm-'))].map((d) => rectOf(d.box))
  taken.push(around(MOUTH.x0, MOUTH.y, 1.5), around(MOUTH.x1, MOUTH.y, 1.5))
  const water = openSea(taken)
  sheets.push(...waves({ bounds: layout.sea, isWater: water }))
  items.push(...boats({ water, reducedMotion }), ...ecoBuses({ reducedMotion }))
  return { items, targets, labels, sheets }
}

/** Open water: off the land and 2 units off every coast, and not within 1 unit of a rect of `taken` (a pier, an arm of the breakwater, a buoy). */
export function openSea(taken: Rect[]): (x: number, y: number) => boolean {
  return (x, y) => {
    if (onLand(x, y) || coastDistance(x, y) < 2) return false // rule: water-off-the-coast
    return !taken.some((r) => x >= r.x0 - 1 && x <= r.x1 + 1 && y >= r.y0 - 1 && y <= r.y1 + 1)
  }
}

// Where the lighthouse stands, on the tip of the peninsula, and the two buoys that mark the mouth of the harbour (spec section 6).
const LIGHTHOUSE = { x: 146, y: 146 }

// A place the art holds a picture for casts no shadow at first (doc-19 ruling 3): one line brings the footprint shadow back.
const drawnByPicture = (art: ArtAsset[], place: string): boolean => art.some((a) => a.place === place) // rule: picture-casts-no-shadow

// What each place keeps off its caster: the depth of the forecourt, steps or porch on the door side, from places.ts (shop FRONT, library STEPS_D, stadium FORE).
const SHOP_FRONT = 2.4
const LIBRARY_STEPS = 2.4
const STADIUM_FORE = 2.6
/** A lot's drawn body: the lot less `front` on the door side, the door being at the far end of y ('y') or of x ('x'). */
const bodyRect = (c: CivicLayout, front: number): Rect => (c.door === 'y' ? { x0: c.box.x, y0: c.box.y, x1: c.box.x + c.box.w, y1: c.box.y + c.box.d - front } : { x0: c.box.x, y0: c.box.y, x1: c.box.x + c.box.w - front, y1: c.box.y + c.box.d })

/**
 * Who casts a shadow on the one shadows sheet (spec, "Shadows"): every hall and the roofed places, the pavilion of the Meditation Room, the
 * houses, the lighthouse, the fountain, the parked vans and the trees. The Hang Out, the pool and the garden are flat. Nothing that moves
 * casts. Fixed data plus the layout: it knows no band and no motion mode.
 */
export function campusCasters(layout: CampusLayout, treeItems: DrawItem[], art: ArtAsset[] = []): Caster[] {
  const box = (id: string, h: number, b: Box3): Caster => ({ id, h, rect: rectOf(b) })
  const civic = (id: string, h: number, front = 0): Caster[] => layout.civics.filter((c) => c.id === id).map((c): Caster => ({ id: c.id, h, rect: bodyRect(c, front) })) // rule: shadow-from-the-drawn-body
  // The Stadium's bowl, an ellipse in the lot's own frame (places.ts: a and b are the half sides less 0.2, the forecourt FORE taken off the depth, and the bowl is drawn with N = 24 points).
  const bowl = (c: CivicLayout): Caster => {
    const [lu, lv] = c.door === 'y' ? [c.box.w, c.box.d - STADIUM_FORE] : [c.box.d, c.box.w - STADIUM_FORE]
    const [a, b] = [lu / 2 - 0.2, lv / 2 - 0.2]
    return c.door === 'y'
      ? { id: c.id, h: 5, at: [c.box.x + lu / 2, c.box.y + lv / 2], rx: a, ry: b, n: 24 }
      : { id: c.id, h: 5, at: [c.box.x + lv / 2, c.box.y + c.box.d - lu / 2], rx: b, ry: a, n: 24 }
  }
  const s = MEDITATION_SITE
  const parked = VANS.filter((v) => v.by === undefined).map((v): Caster => {
    const [along, across] = [2.5, 0.95]
    const [hx, hy] = v.axis === 'x' ? [along, across] : [across, along]
    return { id: v.id, h: 2.25, rect: { x0: v.at[0] - hx, y0: v.at[1] - hy, x1: v.at[0] + hx, y1: v.at[1] + hy } }
  })
  return [
    ...layout.buildings.map((b) => box(b.id, 5, b.box)),
    ...civic('registrar', 5),
    ...layout.civics.filter((c) => c.id === 'stadium' && !drawnByPicture(art, c.id)).map(bowl), // rule: stadium-shadow-from-the-bowl
    ...civic('library', 3.6, LIBRARY_STEPS),
    ...civic('pizza', 3.6, SHOP_FRONT),
    ...civic('coffee', 3.6, SHOP_FRONT),
    { id: 'pavilion', h: 3.3, rect: { x0: s.x + 0.1, y0: s.y - 6.7, x1: s.x + 6.7, y1: s.y - 1.1 } },
    ...HOUSES.map((r, k): Caster => ({ id: `house/${k + 1}`, h: 2.6, rect: r })),
    { id: 'lighthouse', h: 6, rect: around(LIGHTHOUSE.x, LIGHTHOUSE.y, 1.5) }, // rule: lighthouse-shadow-joins-the-base
    { id: 'fountain', h: 1.5, at: [0, 0], r: 3.6, n: 16 },
    ...parked,
    ...treeItems.map((t): Caster => {
      const cypress = t.id.split('/')[1] === 'cypress'
      return { id: t.id, h: cypress ? 1 : 2.2, at: [t.box.x + t.box.w / 2, t.box.y + t.box.d / 2], r: cypress ? 0.9 : 1.9 }
    }),
  ]
}
const MOUTH = { x0: 6, x1: 29, y: 146 }

// A lamp post of the plaza: a post standing at (x, y) under a round gold lantern.
function lamp(x: number, y: number): DrawItem {
  const h = 3.4
  const r = 0.55
  const top = project(x, y, STAND + h)
  const lantern: number[] = []
  for (let i = 0; i < 12; i++) lantern.push(r3(top.x + r * Math.cos((Math.PI * i) / 6)), r3(top.y - r * 0.4 + r * Math.sin((Math.PI * i) / 6)))
  return item(
    `lamp-${x}-${y}`,
    { x: x - 0.3, y: y - 0.3, z: STAND, w: 0.6, d: 0.6, h: h + (2 * r) / ZS },
    [line([[x, y, STAND], [x, y, STAND + h]], ink(1.6)), { kind: 'poly', pts: lantern, fill: C.cheese, stroke: ink(0.8) }],
    CRISP,
  )
}

// The fountain at the middle of the plaza, as the A4 stills draw it: a round basin of water, and on a post in its
// middle a slice of pizza, point down, under its crust.
function fountain(): DrawItem {
  const R = 3.6 // the basin, in world units
  const H = 0.9
  const z0 = STAND
  const [low, high] = [project(0, 0, z0), project(0, 0, z0 + H)]
  const rx = R * Math.SQRT2
  // The wall of the basin the viewer sees: the near half of the rim at the ground, and straight up to the rim at the top.
  const wall: number[] = []
  for (let i = 0; i <= 16; i++) wall.push(r3(low.x + rx * Math.cos((Math.PI * i) / 16)), r3(low.y + (rx / 2) * Math.sin((Math.PI * i) / 16)))
  wall.push(r3(high.x - rx), r3(high.y), r3(high.x + rx), r3(high.y))
  // The slice stands in the upright plane that faces the viewer: `u` to the right, `z` up.
  const up = (u: number, z: number): [number, number, number] => [u / 2, -u / 2, z0 + z]
  const dot = (u: number, z: number, r: number): number[] => {
    const c = project(...up(u, z))
    const out: number[] = []
    for (let i = 0; i < 8; i++) out.push(r3(c.x + r * Math.cos((Math.PI * i) / 4)), r3(c.y + r * Math.sin((Math.PI * i) / 4)))
    return out
  }
  const shapes: Shape[] = [
    { kind: 'poly', pts: wall, fill: C.paper, stroke: ink() },
    disc(0, 0, z0 + H, R, C.paperLight, ink(), 32),
    disc(0, 0, z0 + H, R - 0.75, C.glass, ink(0.8), 32), // rule: fountain-round-basin
    line([[0, 0, z0 + H], [0, 0, z0 + 2.4]], ink(1.6)),
    poly([up(-1.9, 6.4), up(1.9, 6.4), up(0, 2.2)], C.cheese), // rule: fountain-slice-on-top
    poly([up(-2.1, 6.4), up(2.1, 6.4), up(2.1, 7.2), up(-2.1, 7.2)], C.dough),
    { kind: 'poly', pts: joinRings([dot(-0.5, 5.5, 0.42), dot(0.55, 4.7, 0.36)]), fill: C.roof, stroke: null },
  ]
  return item('fountain', { x: -R, y: -R, z: z0, w: 2 * R, d: 2 * R, h: 7.2 }, shapes, CRISP)
}

const r3 = (n: number) => Math.round(n * 1000) / 1000

// A dashed ring lying flat (for the plaza).
function ringLine(x: number, y: number, z: number, rad: number, stroke: Stroke): Shape {
  const list: [number, number, number][] = []
  for (let i = 0; i <= 48; i++) {
    const a = (2 * Math.PI * i) / 48
    list.push([x + rad * Math.cos(a), y + rad * Math.sin(a), z])
  }
  return line(list, stroke)
}

function boundsOf(pts: [number, number][], half: number, z: number, h: number): Box3 {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const x0 = Math.min(...xs) - half
  const y0 = Math.min(...ys) - half
  return { x: x0, y: y0, z, w: Math.max(...xs) + half - x0, d: Math.max(...ys) + half - y0, h }
}

// ---------------------------------------------------------------- roads

// Three lanes fit the carriageway of a trunk, 4 world units wide.
const LANES = 3
const LANE_W = 1.1
const LANE_PITCH = 1.25

// The length two lines share: the sum, over their stretches that lie on one straight line, of the overlap.
function sharedLength(a: [number, number][], b: [number, number][]): number {
  let sum = 0
  for (let i = 0; i + 1 < a.length; i++) {
    const [ax, ay] = a[i]!
    const [dx, dy] = [a[i + 1]![0] - ax, a[i + 1]![1] - ay]
    const len = Math.hypot(dx, dy)
    if (len < 1e-9) continue
    for (let j = 0; j + 1 < b.length; j++) {
      // Along the stretch of a (t) and off it (off), for both ends of the stretch of b.
      const [t0, t1] = [b[j]!, b[j + 1]!].map(([x, y]) => ((x - ax) * dx + (y - ay) * dy) / len) as [number, number]
      const [off0, off1] = [b[j]!, b[j + 1]!].map(([x, y]) => ((x - ax) * dy - (y - ay) * dx) / len) as [number, number]
      if (Math.abs(off0) > 1e-6 || Math.abs(off1) > 1e-6) continue
      sum += Math.max(0, Math.min(len, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)))
    }
  }
  return sum
}

// The lane of each road, in list order: the lowest lane that no earlier road sharing a stretch with it holds. Where
// more roads share one stretch than there are lanes, the road takes the lane in which it shares the least length.
export function roadLanes(lines: [number, number][][]): number[] {
  const lanes: number[] = []
  lines.forEach((line, i) => {
    const shared = Array.from({ length: LANES }, () => 0)
    for (let k = 0; k < i; k++) shared[lanes[k]!]! += sharedLength(line, lines[k]!)
    const lane = shared.indexOf(Math.min(...shared)) // rule: road-lane-by-shared-stretch
    lanes.push(lane)
  })
  return lanes
}

// A prerequisite road is a ground sheet: a strip painted on the land top and along the trunk and ring roads.
function roadsPart(layout: CampusLayout): Part {
  const sheets: DrawItem[] = []
  const targets = new Map<string, Target>()
  const byId = new Map(layout.buildings.map((b) => [b.id, b]))
  // Run the road up to each door.
  const stub = (b: BuildingLayout): [number, number] => (b.door === 'y' ? [b.doorPt[0], b.box.y + b.box.d] : [b.box.x + b.box.w, b.doorPt[1]])
  const lines = layout.roads.map((road): [number, number][] => [stub(byId.get(road.from)!), ...road.pts, stub(byId.get(road.to)!)])
  const lanes = roadLanes(lines)
  layout.roads.forEach((road, i) => {
    const from = byId.get(road.from)!
    const to = byId.get(road.to)!
    // On the land top, over the road ground.
    const z = ISLAND_TOP + Z_ROAD + i * 0.002
    // Roads that share a trunk run side by side, each in its own lane of the carriageway, so each can be seen and picked.
    const lane = (lanes[i]! - (LANES - 1) / 2) * LANE_PITCH
    // Moving the whole line by the lane along x and along y moves every stretch of it across its own road.
    const pts: [number, number][] = lines[i]!.map(([x, y]): [number, number] => [x + lane, y + lane])
    const k = 2 / Math.sqrt(5) // axis aligned strips project to this screen width per world unit
    const list = pts.map(([x, y]): [number, number, number] => [x, y, z + 0.001])
    const shapes: Shape[] = [
      line(list, { color: C.ink, width: LANE_W * k + 0.08, unit: 'iso', join: 'miter' }),
      line(list, { color: C.cheese, width: (LANE_W - 0.2) * k, unit: 'iso', join: 'miter' }),
      line(list, { color: C.tomato, width: 0.1, unit: 'iso', dash: [0.6, 0.5] }),
    ]
    const A = LANE_W / ROAD_W // the arrows, drawn for a road ROAD_W wide, fit the lane
    for (const a of roadArrows(road.pts)) {
      const [ax, ay] = [a.at[0] + lane, a.at[1] + lane]
      const [dx, dy] = [a.dir[0] * A, a.dir[1] * A]
      const px = -dy
      const py = dx
      shapes.push(
        poly(
          [
            [ax + dx * 0.8, ay + dy * 0.8, z + 0.001],
            [ax - dx * 0.5 + px * 0.75, ay - dy * 0.5 + py * 0.75, z + 0.001],
            [ax - dx * 0.1, ay - dy * 0.1, z + 0.001],
            [ax - dx * 0.5 - px * 0.75, ay - dy * 0.5 - py * 0.75, z + 0.001],
          ],
          C.tomato,
          ink(1),
        ),
      )
    }
    const fb = from.box
    const tb = to.box
    const x0 = Math.min(fb.x, tb.x)
    const y0 = Math.min(fb.y, tb.y)
    targets.set(road.id, {
      id: road.id,
      level: 'road',
      name: `Prerequisite road: ${from.title} to ${to.title}`,
      title: `${from.title} to ${to.title}`,
      frame: { x: x0, y: y0, z: ISLAND_TOP, w: Math.max(fb.x + fb.w, tb.x + tb.w) - x0, d: Math.max(fb.y + fb.d, tb.y + tb.d) - y0, h: WALL_H },
      parent: 'campus',
    })
    sheets.push(item(road.id, boundsOf(pts, LANE_W / 2, z, 0.0015), shapes, AMP.road, { hit: road.id, primary: true }))
  })
  return { items: [], targets, labels: [], sheets }
}

// ---------------------------------------------------------------- buildings

// A course building: the classroom, drawn on ground at z = 0 and raised to the
// island top, inside its hall (pieces/movers/halls.ts), which is the two front
// walls, the roof and, in the near band only, the door kit. `tests` says whether the course has a published
// episode, and so a test: without one its teacher's desk does not say "tests" (docs/specs/classroom.md, "A
// planned course", item 4).
export function buildingPart(b: BuildingLayout, index: number, band: Band = 'near', tests = true): Part {
  const inside = raise(classroomPart(b, index, tests), b.box.z)
  const id = b.id
  const outside = hall(b, index, { band, glow: tests })
  inside.targets.set(id, { id, level: 'course', name: `Course: ${b.title}`, title: b.title, frame: b.box, parent: id.split('/')[0]!, course: id, opens: { window: 'course' } })
  // The course's name stands just above its hall.
  // The door kit is left out, so the name stands in one place in both zoom bands.
  const spots = buildingNameSpots([...inside.items, ...outside.filter((it) => !isDoorKit(it))], b.box, b.title)
  inside.labels.push({ id: `${id}/label`, level: 'course', text: b.title, at: spots[0]!.at, ref: id, building: index, spots })
  return { items: [...inside.items, ...outside], targets: inside.targets, labels: inside.labels }
}

function classroomPart(b: BuildingLayout, index: number, tests: boolean): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const { x: bx, y: by } = b.box
  const id = b.id

  items.push(item(`${id}/slab`, { x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }, block({ x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }, { top: C.paperLight, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }, { hatch: false }), CRISP, { hit: id }))
  // Back walls: the dollhouse backdrop.
  const backX: Box3 = { x: bx, y: by, z: FZ, w: BW, d: WT, h: WALL_H - FZ }
  const backY: Box3 = { x: bx, y: by + WT, z: FZ, w: WT, d: BD - WT, h: WALL_H - FZ }
  items.push(item(`${id}/wall-bx`, backX, backWall(backX, true), AMP.building))
  items.push(item(`${id}/wall-by`, backY, backWall(backY, false), AMP.building))
  // Front walls fade as the camera comes in; their footings stay.
  const fy: Box3 = { x: bx + WT, y: by + BD - WT, z: FZ + FOOT, w: BW - 2 * WT, d: WT, h: WALL_H - FZ - FOOT }
  const fx: Box3 = { x: bx + BW - WT, y: by + WT, z: FZ + FOOT, w: WT, d: BD - WT, h: WALL_H - FZ - FOOT }
  items.push(item(`${id}/foot-fy`, { ...fy, z: FZ, h: FOOT }, block({ ...fy, z: FZ, h: FOOT }, faces(shade(C.dough, 0.1)), { hatch: false }), CRISP))
  items.push(item(`${id}/foot-fx`, { ...fx, z: FZ, h: FOOT }, block({ ...fx, z: FZ, h: FOOT }, faces(shade(C.dough, 0.1)), { hatch: false }), CRISP))
  // The classroom: one floor, the desk area's rug, the fixed furniture.
  const ix = bx + WT
  const iy = by + WT
  const world = (q: Box3): Box3 => ({ x: ix + q.x, y: iy + q.y, z: FZ + q.z, w: q.w, d: q.d, h: q.h })
  const fl: Box3 = { x: ix, y: iy, z: SLAB_TOP, w: BW - 2 * WT, d: BD - 2 * WT, h: 0.02 }
  items.push(item(`${id}/floor`, fl, [flatRect(fl.x, fl.y, fl.x + fl.w, fl.y + fl.d, fl.z + fl.h, { pattern: 'checker', a: C.paperLight, b: C.doughTint, cell: 1 }, ink(0.8))], AMP.floor, { hit: id }))
  const rug: Box3 = { ...world(DESK_ZONE), z: SLAB_TOP + 0.02, h: 0.002 }
  items.push(item(`${id}/desks/rug`, rug, [flatRect(rug.x, rug.y, rug.x + rug.w, rug.y + rug.d, rug.z + rug.h, { pattern: 'grid', a: C.basilTint, b: shade(C.basil, -0.3), cell: 1 }, ink(0.8))], AMP.floor, { hit: `${id}/room/desks`, primary: true }))
  const NAMES: Record<AreaKind, string> = {
    lecture: '', // named by the roadmap and progress: channelPart
    desks: `Your desk: notes, reminders and bookmarks, ${b.title}`,
    teacher: tests ? `Teacher's desk: tests, ${b.title}` : `Teacher's desk, ${b.title}`, // rule: desk-says-tests-only-with-a-test
    whiteboard: '', // named by today's lesson: channelPart
    ta: `TA: opening soon, ${b.title}`,
  }
  for (const a of AREAS) {
    const rid = `${id}/room/${a.kind}`
    if (a.kind !== 'lecture' && a.kind !== 'whiteboard') {
      targets.set(rid, {
        id: rid,
        level: 'room',
        name: NAMES[a.kind],
        title: a.title,
        frame: world(a.frame),
        parent: id,
        course: id,
        ...(a.kind === 'ta' ? { comingSoon: true, announce: `TA room, ${b.title}: coming soon`, opens: { window: 'notes' as const, ta: true } } : {}),
        ...(a.kind === 'desks' ? { opens: { window: 'notes' as const } } : {}),
      })
    }
    const [lx, ly, lz] = a.label
    // The teacher's desk is labelled for what is on it, small as it is on a phone; with no test on it, it has no label.
    const desk = a.kind === 'teacher'
    if (desk && !tests) continue // rule: desk-label-only-with-a-test
    labels.push({ id: `${rid}/label`, level: 'room', text: desk ? 'Tests' : a.title, at: { x: ix + lx, y: iy + ly, z: FZ + lz }, ref: rid, building: index, ...(desk ? { minPx: 40 } : {}) })
  }
  // The one item of each part that carries its name. The screen and the
  // whiteboard change with the learner's progress: channelPart draws them.
  const PRIMARY = new Set(['teacherdesk', 'tadesk'])
  for (const f of classroomFurniture()) {
    if (DRAWN_BY_CHANNEL.has(f.kind)) continue
    const wb = world(f.box)
    items.push(item(`${id}/${f.id}`, wb, furnitureShapes(f, wb, tests), AMP.furniture, { hit: `${id}/room/${f.area}`, ...(PRIMARY.has(f.kind) ? { primary: true } : {}) }))
  }
  return { items, targets, labels }
}

const DRAWN_BY_CHANNEL = new Set(['screen', 'whiteboard'])

function backWall(b: Box3, alongX: boolean): Shape[] {
  const top = b.z + b.h
  const out = block(b, { top: C.inkSoft, left: C.paperLight, right: C.doughTint }, { hatch: !alongX })
  if (alongX) {
    out.push(faceRect('y', b.y + b.d, b.x + WT, b.x + b.w, b.z + 0.9, b.z + 1.8, C.tomatoTint, ink(0.8)))
    out.push(faceRect('y', b.y + b.d, b.x + WT, b.x + b.w, top - 0.25, top, C.tomato, ink(0.8)))
  } else {
    out.push(faceRect('x', b.x + b.w, b.y, b.y + b.d, b.z + 0.9, b.z + 1.8, C.tomatoTint, ink(0.8)))
    out.push(faceRect('x', b.x + b.w, b.y, b.y + b.d, top - 0.25, top, C.tomato, ink(0.8)))
  }
  return out
}

// The Registrar's roof: a gable in the roof reds of the stills, with two rows of tiles in one line.
function roofShapes(b: Box3): Shape[] {
  const { x, y, z, w, d, h } = b
  const zr = z + h
  const ym = y + d / 2
  const at = (t: number): [number, number] => [ym + (y + d - ym) * t, zr + (z - zr) * t]
  const [y1, z1] = at(0.36)
  const [y2, z2] = at(0.7)
  return [
    poly([[x, y, z], [x + w, y, z], [x + w, ym, zr], [x, ym, zr]], C.roofShade),
    poly([[x + w - 0.7, y + 0.7, z], [x + w - 0.7, y + d - 0.7, z], [x + w - 0.7, ym, zr - 0.5]], shade(C.doughTint, 0.15)),
    poly([[x, ym, zr], [x + w, ym, zr], [x + w, y + d, z], [x, y + d, z]], C.roof), // rule: registrar-roof-in-roof-reds
    line([[x, y1, z1], [x + w, y1, z1], [x + w, y2, z2], [x, y2, z2]], { color: C.roofShade, width: 0.9, unit: 'px', join: 'round', cap: 'round' }),
  ]
}

function furnitureShapes(f: Furniture, b: Box3, tests: boolean): Shape[] {
  switch (f.kind) {
    case 'platform':
      return block(b, { top: C.doughTint, left: C.dough, right: shade(C.dough, 0.25) })
    case 'studentdesk':
      return deskShapes(b)
    case 'studentchair':
      return chairShapes(b, 'back')
    case 'notepad':
      return notepadShapes(b)
    case 'sticky':
      return stickyShapes(b)
    case 'teacherdesk':
      return teacherDeskShapes(b, tests)
    case 'teacherchair':
      return chairShapes(b, 'front')
    case 'pizza':
      return pizzaShapes(b)
    case 'tapartx':
      return taPartitionShapes(b, true)
    case 'taparty':
      return taPartitionShapes(b, false)
    case 'tadesk':
      return taDeskShapes(b)
    case 'tachair':
      return taChairShapes(b)
    case 'talaptop':
      return taLaptopShapes(b)
    case 'talamp':
      return taLampShapes(b)
    case 'taplate':
      return taPlateShapes(b)
  }
  return block(b, faces(C.dough))
}

// The teacher's desk: a solid wooden desk, "Tests" painted on a plate on its front; a plain front, with no
// plate, while the course has no test.
function teacherDeskShapes(b: Box3, tests: boolean): Shape[] {
  const at = b.y + b.d
  const mid = b.x + b.w / 2
  const desk = [...block(b, { top: shade(C.dough, -0.2), left: C.dough, right: shade(C.dough, 0.25) }), faceRect('y', at, b.x + 0.15, b.x + b.w - 0.15, b.z + b.h - 0.2, b.z + b.h - 0.08, C.tomato, null)]
  if (!tests) return desk // rule: desk-paint-only-with-a-test
  return [...desk, faceRect('y', at, mid - 0.85, mid + 0.85, b.z + 0.12, b.z + 0.52, C.paperLight, ink(0.8)), faceText('y', mid - 0.62, at, b.z + 0.2, 'Tests', 0.36, C.tomato, 'display')]
}

// A chair: legs, seat and back. 'back' puts the backrest toward the viewer
// (a student facing the front); 'front' toward the wall (the teacher, facing the class).
function chairShapes(b: Box3, rest: 'back' | 'front'): Shape[] {
  const seatZ = b.z + 0.45
  const legs = [
    [0.05, 0.05],
    [b.w - 0.13, 0.05],
    [0.05, b.d - 0.13],
    [b.w - 0.13, b.d - 0.13],
  ].map(([dx, dy]): Box3 => ({ x: b.x + dx!, y: b.y + dy!, z: b.z, w: 0.08, d: 0.08, h: 0.45 }))
  const seat: Box3 = { ...b, z: seatZ, h: 0.07 }
  const back: Box3 = rest === 'back' ? { ...b, y: b.y + b.d - 0.1, d: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 } : { ...b, d: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 }
  const seatShapes = block(seat, faces(C.tomato), { hatch: false })
  const backShapes = block(back, faces(C.tomato))
  const legShapes = legs.flatMap((l) => block(l, faces(C.inkSoft), { hatch: false, stroke: null }))
  return rest === 'back' ? [...legShapes, ...seatShapes, ...backShapes] : [...legShapes, ...backShapes, ...seatShapes]
}

// A small pizza on its board, for charm.
function pizzaShapes(b: Box3): Shape[] {
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const z = b.z + b.h
  return [
    ...block({ ...b, h: 0.03 }, faces(shade(C.dough, 0.2)), { hatch: false }),
    disc(cx, cy, z, 0.31, C.dough),
    disc(cx, cy, z, 0.25, C.tomato, null),
    disc(cx - 0.08, cy - 0.05, z, 0.06, C.cheese, null),
    disc(cx + 0.09, cy + 0.06, z, 0.06, C.cheese, null),
    disc(cx + 0.05, cy - 0.12, z, 0.045, C.basil, null),
    disc(cx - 0.1, cy + 0.11, z, 0.045, C.basil, null),
  ]
}

// The student's whiteboard on the x = 0 wall (its face is +x; u runs along y,
// and the viewer's left is high y): sticky notes, a pinned bookmark ribbon
// and marker scribbles. A placeholder until the classroom canvas.
// The whiteboard: today's lesson in marker, its stop number big, and an
// "Open lesson" button drawn under it; or one line: "Coming soon" while the
// course has no published stop, else that every published lesson is done.
export type Today = { label: string; lesson: string } | 'coming' | null

// Where the whiteboard's text goes on its face (u along y, read from high to
// low; z up): the heading, the stop number big, the lesson in lines to the
// right of it (as the viewer reads), and the "Open lesson" button under the
// number, clear of the lesson's lines however long the lesson is: the lesson
// shrinks until it fits in three lines (60 characters at most). Without a
// lesson, one line says all are done, or "Coming soon" when `none` says no
// stop is published yet.
export type BoardText = { text: string; u: number; z: number; size: number; font: 'body' | 'display'; color: string }
export type BoardFace = { u0: number; u1: number; z0: number; z1: number }
export function whiteboardLayout(f: BoardFace, lesson: string | null, label = '', none: 'done' | 'coming' = 'done'): { lines: BoardText[]; button: BoardFace & { label: BoardText } } {
  const lines: BoardText[] = [{ text: "Today's lesson", u: f.u1 - 0.25, z: f.z1 - 0.38, size: 0.28, font: 'display', color: C.tomato }]
  const button = { u0: f.u1 - 1.3, u1: f.u1 - 0.15, z0: f.z0 + 0.12, z1: f.z0 + 0.5, label: { text: 'Open lesson', u: f.u1 - 0.22, z: f.z0 + 0.24, size: 0.16, font: 'display' as const, color: C.paperLight } }
  if (lesson === null) {
    lines.push(
      none === 'coming'
        ? { text: 'Coming soon', u: f.u1 - 0.25, z: f.z1 - 0.85, size: 0.24, font: 'body', color: C.inkSoft }
        : { text: 'Every published lesson is done', u: f.u1 - 0.25, z: f.z1 - 0.85, size: 0.24, font: 'body', color: C.basil },
    )
    return { lines, button }
  }
  const NUMBER = 0.5
  lines.push({ text: label, u: f.u1 - 0.25, z: f.z1 - 0.95, size: NUMBER, font: 'display', color: C.ink })
  // The lesson starts after the number, however long it is, and takes the largest size that fits in three
  // lines above the bottom of the board (a character is about 0.55 of its size wide).
  const start = Math.min(f.u1 - 1.4, f.u1 - 0.25 - label.length * NUMBER * 0.55 - 0.15)
  const top = f.z1 - 0.78
  for (const size of [0.24, 0.2, 0.17, 0.14, 0.12]) {
    const n = Math.floor((start - f.u0 - 0.05) / (size * 0.55))
    const fit = wrap(lesson, n)
    const gap = size + 0.08
    // wrap gives a word longer than a line a line of its own, so each line's length is checked too.
    if (fit.length <= 3 && fit.every((ln) => ln.length <= n) && top - (fit.length - 1) * gap - 0.05 >= f.z0 + 0.05) {
      fit.forEach((ln, i) => lines.push({ text: ln, u: start, z: top - i * gap, size, font: 'body', color: C.ink }))
      return { lines, button }
    }
  }
  // Longer than any size fits (the schema stops at 60 characters, so it does not happen): the smallest, all lines.
  wrap(lesson, Math.floor((start - f.u0 - 0.05) / (0.12 * 0.55))).forEach((ln, i) => lines.push({ text: ln, u: start, z: top - i * 0.2, size: 0.12, font: 'body', color: C.ink }))
  return { lines, button }
}

function whiteboardShapes(b: Box3, today: Today): Shape[] {
  const ledge: Box3 = { ...b, h: 0.1 }
  const board: Box3 = { ...b, z: b.z + 0.1, h: b.h - 0.1, w: 0.1 }
  const at = board.x + board.w
  const face = { u0: board.y + 0.1, u1: board.y + board.d - 0.1, z0: board.z + 0.1, z1: board.z + board.h - 0.1 }
  const out: Shape[] = [...block(board, faces(C.inkSoft), { hatch: false }), faceRect('x', at, face.u0, face.u1, face.z0, face.z1, C.paperLight, ink(0.8))]
  const lesson = today && today !== 'coming' ? today : null
  const l = whiteboardLayout(face, lesson ? lesson.lesson : null, lesson?.label, today === 'coming' ? 'coming' : 'done')
  for (const t of l.lines) out.push(faceText('x', at, t.u, t.z, t.text, t.size, t.color, t.font))
  if (lesson) {
    const k = l.button
    out.push(faceRect('x', at, k.u0, k.u1, k.z0, k.z1, C.basil, ink(0.8)))
    out.push(faceText('x', at, k.label.u, k.label.z, k.label.text, k.label.size, k.label.color, k.label.font))
  }
  // The marker ledge, with two markers on it.
  out.push(...block(ledge, faces(C.dough), { hatch: false }))
  out.push(...block({ x: ledge.x + 0.1, y: ledge.y + 1.0, z: ledge.z + ledge.h, w: 0.08, d: 0.5, h: 0.06 }, faces(C.basil), { hatch: false }))
  out.push(...block({ x: ledge.x + 0.1, y: ledge.y + 1.7, z: ledge.z + ledge.h, w: 0.08, d: 0.5, h: 0.06 }, faces(C.tomato), { hatch: false }))
  return out
}

// Words in lines of at most n characters (a longer word has a line of its own).
function wrap(text: string, n: number): string[] {
  const out: string[] = []
  for (const w of text.split(' ')) {
    const last = out[out.length - 1]
    if (last !== undefined && last.length + 1 + w.length <= n) out[out.length - 1] = `${last} ${w}`
    else out.push(w)
  }
  return out
}

// A low cubicle partition: a painted panel with a cap along its top. The one on
// the +x side carries the pinned "opening soon" card, face on to the viewer.
function taPartitionShapes(b: Box3, card: boolean): Shape[] {
  const out = block(b, { top: shade(C.dough, -0.2), left: C.basilTint, right: shade(C.basilTint, 0.18) }, { hatch: false })
  const cap = 0.1
  if (!card) {
    out.push(faceRect('y', b.y + b.d, b.x + 0.1, b.x + b.w - 0.1, b.z + b.h - cap - 0.03, b.z + b.h - 0.03, C.dough, ink(0.6)))
    return out
  }
  const at = b.x + b.w
  const u0 = b.y + 0.2
  const u1 = b.y + b.d - 0.2
  out.push(faceRect('x', at, b.y + 0.05, b.y + b.d - 0.05, b.z + b.h - cap - 0.03, b.z + b.h - 0.03, C.dough, ink(0.6)))
  out.push(faceRect('x', at, u0, u1, b.z + 0.2, b.z + 0.92, C.paperLight, { color: C.tomato, width: 2, unit: 'px' }))
  out.push(faceRect('x', at, (u0 + u1) / 2 - 0.05, (u0 + u1) / 2 + 0.05, b.z + 0.9, b.z + 1.0, C.tomato, ink(0.6))) // the pin
  out.push(faceText('x', at, u1 - 0.1, b.z + 0.58, 'opening', 0.29, C.tomato, 'display'))
  out.push(faceText('x', at, u1 - 0.1, b.z + 0.3, 'soon', 0.29, C.tomato, 'display'))
  return out
}

function taDeskShapes(b: Box3): Shape[] {
  const at = b.x + b.w
  return [
    ...block(b, { top: shade(C.dough, -0.2), left: C.dough, right: shade(C.dough, 0.25) }),
    faceRect('x', at, b.y + 0.25, b.y + b.d - 0.25, b.z + 0.45, b.z + 0.65, shade(C.dough, 0.12), ink(0.7)),
    faceRect('x', at, b.y + b.d / 2 - 0.15, b.y + b.d / 2 + 0.15, b.z + 0.52, b.z + 0.58, C.cheese, ink(0.6)),
    faceRect('x', at, b.y + 0.25, b.y + b.d - 0.25, b.z + 0.1, b.z + 0.38, shade(C.dough, 0.12), ink(0.7)),
  ]
}

// The TA's chair faces the wall (-x): seat, a short post and a backrest toward the viewer.
function taChairShapes(b: Box3): Shape[] {
  const seatZ = b.z + 0.45
  const seat: Box3 = { ...b, z: seatZ, h: 0.07 }
  const back: Box3 = { ...b, x: b.x + b.w - 0.1, w: 0.1, z: seatZ + 0.07, h: b.z + b.h - seatZ - 0.07 }
  const post: Box3 = { x: b.x + b.w / 2 - 0.05, y: b.y + b.d / 2 - 0.05, z: b.z, w: 0.1, d: 0.1, h: 0.45 }
  const foot: Box3 = { x: b.x + 0.05, y: b.y + 0.05, z: b.z, w: b.w - 0.1, d: b.d - 0.1, h: 0.04 }
  return [...block(foot, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(post, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(seat, faces(C.tomato), { hatch: false }), ...block(back, faces(C.tomato))]
}

// A laptop: a flat base and a screen standing at its back (the wall side), facing the viewer.
function taLaptopShapes(b: Box3): Shape[] {
  const base: Box3 = { ...b, h: 0.04 }
  const lid: Box3 = { x: b.x, y: b.y, z: b.z + 0.04, w: 0.06, d: b.d, h: b.h - 0.04 }
  const at = lid.x + lid.w
  return [
    ...block(base, faces(C.inkSoft), { hatch: false }),
    ...block(lid, faces(C.inkSoft), { hatch: false }),
    faceRect('x', at, b.y + 0.06, b.y + b.d - 0.06, lid.z + 0.05, lid.z + lid.h - 0.05, C.water, ink(0.6)),
    faceText('x', at, b.y + b.d - 0.12, lid.z + 0.2, 'Hi!', 0.2, C.basil, 'display'),
  ]
}

// A desk lamp: weighted foot, upright arm and a cone shade.
function taLampShapes(b: Box3): Shape[] {
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const foot: Box3 = { ...b, h: 0.05 }
  const pole: Box3 = { x: cx - 0.025, y: cy - 0.025, z: b.z + 0.05, w: 0.05, d: 0.05, h: b.h - 0.25 }
  const shade_: Box3 = { x: b.x + 0.02, y: b.y + 0.02, z: b.z + b.h - 0.22, w: b.w - 0.04, d: b.d - 0.04, h: 0.22 }
  return [...block(foot, faces(C.inkSoft), { hatch: false }), ...block(pole, faces(C.inkSoft), { hatch: false, stroke: null }), ...block(shade_, faces(C.cheese), { hatch: false })]
}

// A little name plate on the desk's front edge: "TA" on a stand.
function taPlateShapes(b: Box3): Shape[] {
  const at = b.x + b.w
  return [...block(b, faces(C.paperLight), { hatch: false }), faceText('x', at, b.y + b.d - 0.08, b.z + 0.05, 'TA', 0.2, C.tomato, 'display')]
}

// ---------------------------------------------------------------- channels

// What changes in one classroom: the lecture screen, drawn as the course
// roadmap with each stop in its state; the whiteboard, naming today's lesson,
// or saying "Coming soon" while no stop is published; the folders the learner
// bookmarked, on their desk; and on the teacher's desk only what exists: the
// test of the season `season` holds (the last published season when that one
// is not published, none for a course with no episode) and the final exam of
// a course with any episode. `roadmap` is null until it arrives; the map is
// then roadmapOf. Rebuilt only when its channel changes.
export type ChannelView = { season: number; done: Set<string>; started: Set<string>; roadmap: Roadmap | null; folders: DeskFolder[] }

export function channelPart(b: BuildingLayout, index: number, course: Course, view: ChannelView): Part {
  return raise(channelOnGround(b, index, course, view), b.box.z)
}

function channelOnGround(b: BuildingLayout, index: number, course: Course, view: ChannelView): Part {
  const items: DrawItem[] = []
  const targets = new Map<string, Target>()
  const labels: Label[] = []
  const ix = b.box.x + WT
  const iy = b.box.y + WT
  const world = (q: Box3): Box3 => ({ x: ix + q.x, y: iy + q.y, z: FZ + q.z, w: q.w, d: q.d, h: q.h })
  const [schoolSlug = '', courseSlug = ''] = b.id.split('/')
  const map = view.roadmap ?? roadmapOf(course)
  const sets = { done: view.done, started: view.started }
  const furniture = classroomFurniture()
  const area = (k: AreaKind) => AREAS.find((a) => a.kind === k)!

  // The lecture screen: the roadmap. One target; it opens the Roadmap window.
  const states = map.seasons.map((s, si) => s.stops.map((stop) => stopState(b.id, course, si, stop, sets)))
  const total = states.reduce((n, s) => n + s.length, 0)
  const doneCount = states.flat().filter((x) => x === 'done').length
  // The screen paints a number on each season's room, so the name lists them (WCAG 2.5.3).
  const seasonsRun = `${states.length === 1 ? 'season' : 'seasons'} ${states.map((_, i) => i + 1).join(' ')}` // rule: roadmap-name-holds-its-season-numbers
  const lecture = area('lecture')
  targets.set(`${b.id}/room/lecture`, {
    id: `${b.id}/room/lecture`,
    level: 'room',
    name: `Roadmap: ${total} stops, ${doneCount} done, ${seasonsRun}, ${course.title}`,
    title: lecture.title,
    frame: world(lecture.frame),
    parent: b.id,
    course: b.id,
    opens: { window: 'course' },
  })
  const screen = furniture.find((f) => f.kind === 'screen')!
  const sb = world(screen.box)
  items.push(item(`${b.id}/${screen.id}`, sb, roadmapShapes(sb, map, states, (x, z) => [ix + x, FZ + z]), AMP.furniture, { hit: `${b.id}/room/lecture`, primary: true, channel: index }))

  // The whiteboard: today's lesson, which it opens; the roadmap once every published lesson is done, and
  // while the course is planned, with no stop published yet (docs/specs/classroom.md, "A planned course").
  const today = todayStop(b.id, course, map, view.done)
  const planned = states.every((s) => s.every((x) => x === 'coming')) // rule: planned-board-says-coming-soon
  const wbArea = area('whiteboard')
  // The name holds each phrase painted on the board as one unbroken run, in the order the board shows
  // them: the heading, the number, the lesson, then the button's "Open lesson" (WCAG 2.5.3).
  const boardName = today // rule: whiteboard-name-holds-its-phrases
    ? `Whiteboard: today's lesson, ${today.season + 1}.${today.stop.number}, ${today.stop.lesson}, Open lesson, ${course.title}`
    : `Whiteboard: today's lesson, ${planned ? 'coming soon' : 'every published lesson is done'}, ${course.title}`
  const todayLabel = today ? `${today.season + 1}.${today.stop.number}` : ''
  targets.set(`${b.id}/room/whiteboard`, {
    id: `${b.id}/room/whiteboard`,
    level: 'room',
    name: boardName,
    title: wbArea.title,
    frame: world(wbArea.frame),
    parent: b.id,
    course: b.id,
    ...(today?.stop.episode ? { visit: pageUrl(schoolSlug, courseSlug, today.stop.episode, 'lecture') } : { opens: { window: 'course' as const } }),
  })
  const board = furniture.find((f) => f.kind === 'whiteboard')!
  const bb = world(board.box)
  items.push(item(`${b.id}/${board.id}`, bb, whiteboardShapes(bb, today ? { label: todayLabel, lesson: today.stop.lesson } : planned ? 'coming' : null), AMP.furniture, { hit: `${b.id}/room/whiteboard`, primary: true, channel: index }))

  // The desk folders and the tests. A folder opens its part's page, once the camera is there.
  const PAGE = { sheet: 'handout', cards: 'deck' } as const
  const page = (p: Prop) => (p.slug && (p.kind === 'sheet' || p.kind === 'cards') ? { visit: pageUrl(schoolSlug, courseSlug, p.slug, PAGE[p.kind]) } : {})
  for (const p of classroomProps(b.id, course, view.season, view.done, view.folders)) {
    const wb = world(p.box)
    targets.set(p.id, { id: p.id, level: 'item', name: p.name, title: p.title, frame: pad(wb, 0.5), parent: `${b.id}/room/${p.area}`, course: b.id, ...(p.tip ? { tip: p.tip } : {}), ...page(p) })
    items.push(item(p.id, wb, propShapes(p, wb), AMP.prop, { hit: p.id, primary: true, channel: index }))
    // The tests are named as soon as the classroom opens: room level labels.
    if (p.area === 'teacher') labels.push({ id: `${p.id}/label`, level: 'room', text: p.title, at: { x: wb.x + wb.w / 2, y: wb.y, z: wb.z + wb.h + 0.3 }, ref: p.id, building: index })
  }
  return { items, targets, labels }
}

// The roadmap on the screen's face: a header band, one room per season with
// its number, and a square per stop, its state told by shape first: done is
// filled with a tick, started is half filled, open is an empty square, and a
// stop still to come is a short bar. `at` maps interior x and z to the world.
function roadmapShapes(b: Box3, map: Roadmap, states: StopState[][], at: (x: number, z: number) => [number, number]): Shape[] {
  const face = b.y + b.d
  const l = roadmapLayout(map)
  const rect = (r: { x0: number; x1: number; z0: number; z1: number }) => {
    const [u0, z0] = at(r.x0, r.z0)
    const [u1, z1] = at(r.x1, r.z1)
    return { u0, u1, z0, z1 }
  }
  const out: Shape[] = [...block(b, faces(C.inkSoft), { hatch: false }), faceRect('y', face, b.x + 0.1, b.x + b.w - 0.1, b.z + 0.1, b.z + b.h - 0.1, C.paperLight, ink(0.8))]
  const h = rect(l.header)
  out.push(faceRect('y', face, h.u0, h.u1, h.z0, h.z1, C.tomato, null))
  out.push(faceText('y', h.u0 + 0.12, face, h.z0 + 0.08, 'Roadmap', 0.24, C.paperLight, 'display'))
  for (const r of l.rooms) {
    const q = rect(r)
    const published = states[r.season]!.some((x) => x !== 'coming')
    out.push(faceRect('y', face, q.u0, q.u1, q.z0, q.z1, published ? C.paperLight : C.doughTint, ink(0.6)))
    out.push(faceText('y', q.u0 + 0.06, face, q.z1 - 0.2, String(r.season + 1), 0.16, C.ink, 'display'))
  }
  for (const s of l.stops) {
    const q = rect(s)
    const st = states[s.season]![s.index]!
    const size = q.u1 - q.u0
    if (st === 'coming') {
      const mid = (q.z0 + q.z1) / 2
      out.push(faceRect('y', face, q.u0 + size * 0.15, q.u1 - size * 0.15, mid - size * 0.1, mid + size * 0.1, C.inkSoft, null))
      continue
    }
    out.push(faceRect('y', face, q.u0, q.u1, q.z0, q.z1, st === 'done' ? C.basilTint : C.paperLight, ink(1)))
    if (st === 'started') out.push(faceRect('y', face, q.u0, q.u1, q.z0, (q.z0 + q.z1) / 2, C.cheese, ink(0.6)))
    if (st === 'done') {
      out.push(line([[q.u0 + size * 0.2, face, q.z0 + size * 0.5], [q.u0 + size * 0.42, face, q.z0 + size * 0.25], [q.u0 + size * 0.82, face, q.z0 + size * 0.78]], { color: C.basil, width: 2.4, unit: 'px', cap: 'round', join: 'round' }))
    }
  }
  return out
}

// The learner's desk: four legs and a top.
function deskShapes(b: Box3): Shape[] {
  const topZ = b.z + DESK_H - 0.08
  const legs = [
    [0.08, 0.08],
    [b.w - 0.18, 0.08],
    [0.08, b.d - 0.18],
    [b.w - 0.18, b.d - 0.18],
  ].map(([dx, dy]): Box3 => ({ x: b.x + dx!, y: b.y + dy!, z: b.z, w: 0.1, d: 0.1, h: topZ - b.z }))
  return [
    ...legs.flatMap((l) => block(l, faces(C.inkSoft), { hatch: false, stroke: null })),
    ...block({ ...b, z: topZ, h: 0.08 }, { top: shade(C.dough, -0.25), left: C.dough, right: shade(C.dough, 0.25) }),
  ]
}

// The notes: a lined notepad lying on the desk.
function notepadShapes(b: Box3): Shape[] {
  const top = b.z + b.h
  const out: Shape[] = [...block(b, faces(C.paperLight), { hatch: false })]
  out.push(flatRect(b.x, b.y, b.x + b.w, b.y + 0.12, top, C.tomato, ink(0.6)))
  for (const t of [0.35, 0.5, 0.65, 0.8]) out.push(line([[b.x + 0.1, b.y + b.d * t, top], [b.x + b.w - 0.1, b.y + b.d * t, top]], ink(0.5)))
  return out
}

// The reminders: a sticky note with two scribbled lines.
function stickyShapes(b: Box3): Shape[] {
  const top = b.z + b.h
  return [
    ...block(b, faces(C.cheese), { hatch: false }),
    line([[b.x + 0.08, b.y + b.d * 0.4, top], [b.x + b.w - 0.1, b.y + b.d * 0.4, top]], ink(0.7)),
    line([[b.x + 0.08, b.y + b.d * 0.65, top], [b.x + b.w - 0.18, b.y + b.d * 0.65, top]], ink(0.7)),
  ]
}

function propShapes(p: Prop, b: Box3): Shape[] {
  const at = b.y + b.d
  const x0 = b.x
  const x1 = b.x + b.w
  const y0 = b.y
  const y1 = b.y + b.d
  const z0 = b.z
  const z1 = b.z + b.h
  switch (p.kind) {
    case 'sheet':
    case 'cards': {
      // A labelled folder lying on the desk: a tab, a paper sticker with the
      // episode number big on it and what the folder holds beneath.
      const cheat = p.kind === 'sheet'
      const colour = cheat ? C.tomato : C.cheese
      const out: Shape[] = [...block(b, { top: colour, left: shade(colour, 0.15), right: shade(colour, 0.3) }, { hatch: false })]
      out.push(flatRect(x0 + 0.06, y0 - 0.0, x0 + 0.44, y0 + 0.17, z1, colour, ink(1)))
      out.push(flatRect(x0 + 0.07, y0 + 0.2, x1 - 0.07, y1 - 0.05, z1, C.paperLight, ink(0.8)))
      out.push(floorText(x0 + 0.13, y0 + 0.46, z1, p.label ?? '', (p.label ?? '').length > 4 ? 0.27 : 0.34, C.ink))
      out.push(floorText(x0 + 0.13, y0 + 0.6, z1, cheat ? 'Cheat' : 'Cards', 0.17, C.inkSoft))
      if (p.done) out.push(disc(x1 - 0.2, y0 + 0.36, z1, 0.09, C.basil, ink(0.8)))
      return out
    }
    case 'seasontest':
    case 'final': {
      // A stack of exam papers: sheet edges on the sides, a coloured header
      // and the title on the top sheet.
      const head = p.kind === 'final' ? C.cheese : C.tomato
      const out: Shape[] = [...block(b, { top: C.paperLight, left: shade(C.paperLight, 0.06), right: shade(C.paperLight, 0.2) }, { hatch: false })]
      for (const t of [0.25, 0.5, 0.75]) {
        out.push(line([[x0, y1, z0 + (z1 - z0) * t], [x1, y1, z0 + (z1 - z0) * t]], ink(0.5)))
        out.push(line([[x1, y0, z0 + (z1 - z0) * t], [x1, y1, z0 + (z1 - z0) * t]], ink(0.5)))
      }
      out.push(flatRect(x0 + 0.06, y0 + 0.06, x1 - 0.06, y0 + 0.28, z1, head, ink(0.6)))
      out.push(floorText(x0 + 0.1, y0 + 0.62, z1, p.title, 0.17, C.ink))
      if (p.kind === 'final') out.push(disc(x1 - 0.24, y0 + 0.17, z1, 0.1, C.tomato, ink(0.8)))
      return out
    }
  }
}

// ---------------------------------------------------------------- registrar

const PORCH = 2.6 // depth of the columned porch, inside the footprint
const FLAT = { hatch: false } // an A4 face is one flat colour
const COLUMNS = 6

// A clock face lying on a vertical face of the tower, with its hands.
function clockFace(face: 'x' | 'y', at: number, u: number, z: number, rad: number): Shape[] {
  const pt = (a: number, r: number): [number, number, number] => (face === 'y' ? [u + r * Math.cos(a), at, z + r * Math.sin(a)] : [at, u - r * Math.cos(a), z + r * Math.sin(a)])
  const ring: [number, number, number][] = Array.from({ length: 20 }, (_, i) => pt((2 * Math.PI * i) / 20, rad))
  return [
    poly(ring, C.paperLight, ink(1)),
    line([pt(Math.PI / 2, 0), pt(Math.PI / 2, rad * 0.75)], ink(1.4)),
    line([pt(0, 0), pt(0, rad * 0.55)], ink(1.4)),
  ]
}

// The Registrar's Office: the fixed building footprint, a columned porch on
// the face that looks toward the plaza, a clock tower on the ridge and a
// Registrar sign over the door. Clicking it flies there and opens the
// registration desk (target.visit). It has no classroom, so nothing fades.
export function registrarPart(c: CivicLayout): Part {
  return raise(registrarOnGround({ ...c, box: { ...c.box, z: 0 } }), c.box.z)
}

function registrarOnGround(c: CivicLayout): Part {
  const { x: bx, y: by } = c.box
  const id = c.id
  const onY = c.door === 'y'
  const items: DrawItem[] = []
  const hit = { hit: id }
  const slab: Box3 = { x: bx, y: by, z: STAND, w: BW, d: BD, h: SLAB_TOP - STAND }
  items.push(item(`${id}/slab`, slab, block(slab, { top: C.paperLight, left: shade(C.dough, 0.05), right: shade(C.dough, 0.25) }, FLAT), CRISP, hit))

  // The body keeps back from the door face by the porch.
  const body: Box3 = { x: bx, y: by, z: SLAB_TOP, w: onY ? BW : BW - PORCH, d: onY ? BD - PORCH : BD, h: WALL_H - SLAB_TOP }
  const shapes = block(body, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) }, FLAT)
  // Door face (toward the plaza) and the other visible face.
  const faceAt = onY ? body.y + body.d : body.x + body.w
  const span: [number, number] = onY ? [bx, bx + BW] : [by, by + BD]
  const mid = (span[0] + span[1]) / 2
  const door = c.door
  // A brick base under the sills, on the door face and on the other face the viewer sees, as the halls have.
  const brickTop = SLAB_TOP + 0.8
  shapes.push(faceRect(door, faceAt, span[0], span[1], SLAB_TOP, brickTop, onY ? C.brick : shade(C.brick, 0.13), ink(0.8))) // rule: registrar-brick-base
  shapes.push(faceRect(door, faceAt, mid - 0.9, mid + 0.9, SLAB_TOP, SLAB_TOP + 2.1, shade(C.dough, 0.25), ink(0.8)))
  for (const k of [-2, -1, 1, 2]) {
    const u = mid + k * 3.4
    shapes.push(faceRect(door, faceAt, u - 0.6, u + 0.6, SLAB_TOP + 0.8, SLAB_TOP + 2.0, C.glass, ink(0.8))) // rule: registrar-windows-glass
  }
  // The sign over the door: a long board with the office's name.
  const word = 'Registrar'
  const size = 0.62
  shapes.push(faceRect(door, faceAt, mid - 3.6, mid + 3.6, SLAB_TOP + 2.35, SLAB_TOP + 3.0, C.paperLight, ink(0.8)))
  shapes.push(onY ? faceText('y', mid - 3.4, faceAt, SLAB_TOP + 2.5, word, size, C.ink, 'display') : faceText('x', faceAt, mid + 3.4, SLAB_TOP + 2.5, word, size, C.ink, 'display'))
  // The side face: three windows.
  const other: 'x' | 'y' = onY ? 'x' : 'y'
  const otherAt = onY ? bx + BW : by + BD
  const o0 = onY ? by : bx
  const olen = onY ? body.d : body.w
  shapes.push(faceRect(other, otherAt, o0, o0 + olen, SLAB_TOP, brickTop, onY ? shade(C.brick, 0.13) : C.brick, ink(0.8)))
  for (let k = 0; k < 3; k++) {
    const u = o0 + ((k + 0.5) * olen) / 3
    shapes.push(faceRect(other, otherAt, u - 0.6, u + 0.6, SLAB_TOP + 0.8, SLAB_TOP + 2.0, C.glass, ink(0.8)))
  }
  items.push(item(`${id}/body`, body, shapes, CRISP, hit))

  // Columns across the front of the porch.
  const lo = (onY ? bx : by) + 1.5
  const hi = (onY ? bx + BW : by + BD) - 1.5
  const cw = 0.9
  for (let k = 0; k < COLUMNS; k++) {
    const u = lo + ((hi - lo - cw) * k) / (COLUMNS - 1)
    const col: Box3 = onY
      ? { x: u, y: by + BD - 1.4, z: SLAB_TOP, w: cw, d: cw, h: WALL_H - SLAB_TOP }
      : { x: bx + BW - 1.4, y: u, z: SLAB_TOP, w: cw, d: cw, h: WALL_H - SLAB_TOP }
    items.push(item(`${id}/column-${k}`, col, block(col, faces(C.paperLight), { hatch: false }), CRISP, hit))
  }

  // Roof, the building's named button at campus zoom.
  const o = 0.7
  const rh = Math.min(8, BD * 0.32)
  const roof: Box3 = { x: bx - o, y: by - o, z: WALL_H, w: BW + 2 * o, d: BD + 2 * o, h: rh }
  items.push(item(`${id}/roof`, roof, roofShapes(roof), CRISP, { ...hit, primary: true }))

  // The clock tower stands on the ridge; its foot is drawn down to the slope.
  const tw = 3.2
  const cx = bx + BW / 2
  const cy = roof.y + roof.d / 2
  const base = WALL_H + rh
  const th = 3.4
  const tower: Box3 = { x: cx - tw / 2, y: cy - tw / 2, z: base, w: tw, d: tw, h: th }
  const foot: Box3 = { ...tower, z: base - 1.6, h: th + 1.6 }
  const cap: Box3 = { x: tower.x - 0.35, y: tower.y - 0.35, z: base + th, w: tw + 0.7, d: tw + 0.7, h: 0.5 }
  const zc = base + th / 2 + 0.3
  items.push(
    item(
      `${id}/clock`,
      tower,
      [
        ...block(foot, { top: C.paperLight, left: C.doughTint, right: shade(C.doughTint, 0.15) }, FLAT),
        ...clockFace('y', tower.y + tw, cx, zc, 1.1),
        ...clockFace('x', tower.x + tw, cy, zc, 1.1),
        ...block(cap, { top: C.roofSide, left: C.roof, right: C.roofShade }, FLAT),
      ],
      CRISP,
      hit,
    ),
  )

  const targets = new Map<string, Target>()
  targets.set(id, { id, level: 'civic', name: c.title, title: c.title, frame: c.box, parent: 'campus', visit: '/registrar' })
  const labels: Label[] = [{ id: `${id}/label`, level: 'course', text: c.title, at: { x: cx, y: cy, z: WALL_H }, ref: id, building: -1, minPx: CIVIC_LABEL_PX, civic: true, spots: buildingNameSpots(items, c.box, c.title) }]
  return { items, targets, labels }
}

// Every civic building: the Registrar's Office and the amenities (places.ts).
export function civicPart(layout: CampusLayout, art: ArtAsset[] = []): Part {
  // places.ts draws each amenity on ground at z = 0; here it is raised to its island's top.
  const parts = [registrarPart(layout.registrar), ...layout.places.map((c) => raise(placePart({ ...c, box: { ...c.box, z: 0 } }, art), c.box.z))]
  return {
    items: parts.flatMap((p) => p.items),
    targets: new Map(parts.flatMap((p) => [...p.targets])),
    labels: parts.flatMap((p) => p.labels),
    credits: parts.flatMap((p) => p.credits ?? []),
  }
}

// ---------------------------------------------------------------- the life layer

// The life layer of LLS-171 slice 2 (spec, "Parts and bands"): scenery that makes the campus a place people use. It is inert, unnamed and
// out of the tab order. Fixed data, drawn the same for every campus; `campusPart` knows nothing of it, so the land is not rebuilt when a band
// changes.
const noTargets = (items: DrawItem[]): Part => ({ items, targets: new Map(), labels: [] })

/** What both bands show: the chimney and its smoke, the vans, the scooters, the gulls and the walkers of the walk and the quay. */
export function lifePart(o: { reducedMotion: boolean }): Part {
  return noTargets([...chimney(), ...smoke(o), ...vans(o), ...scooters(o), ...gulls(o), ...walkers(o).filter((w) => !isNearWalker(w.id))])
}

// A lamp post of the walk or the quay edge stands on the island top, as the plaza lamps do.
const LAMPS: [number, number][] = [[-30, 18.4], [-6, 18.4], [8, 18.4], [36, 18.4], [48, 18.4], [58, 18.4], [-18, 95.4], [-6, 95.4], [6, 95.4], [18, 95.4]]

/** Near detail only: the seats, the lamps beside the walk and the quay, the crates, the people standing and the walkers of the plaza. */
export function lifeDetailPart(o: { reducedMotion: boolean }): Part {
  return noTargets([...seats(), ...standers(), ...walkers(o).filter((w) => isNearWalker(w.id)), ...reeds(), ...ducks(o), ...LAMPS.map(([x, y]): DrawItem => ({ ...raiseItem(lamp(x, y), ISLAND_TOP), inert: true })), ...crates()])
}

/** The parts of the life layer a band shows: the near detail joins them only in the near band. */
export const lifeOf = (band: Band, far: Part, near: Part): Part[] => (band === 'near' ? [far, near] : [far]) // rule: life-detail-near-only

// ---------------------------------------------------------------- assemble

export type Parts = { campus: Part; roads: Part; civic: Part; buildings: Part[]; channels: Part[]; life: Part[] }

// The order the ground sheets are painted in (LLS-171 slice 1). The shallows and the waves first, the cliff under the sand, the lawn on the
// sand, the beach on the lawn, the yards and plots on it, the crust, the quay, the pond, then the footpath, so a road paints over it where they cross, then the roads and the plaza.
const SHEET_ORDER = [
  'coast/shallows', 'waves', 'coast/cliff', 'coast/sand', 'land', 'coast/beach', 'yard/', 'plot/', 'slabs/', 'crust', 'quay',
  'pond', 'paths', // rule: pond-under-the-footpath
  'roads/ground', 'road:', 'plaza', 'shadows', // rule: shadows-over-every-ground
]
const sheetRank = (id: string) => SHEET_ORDER.findIndex((p) => id.startsWith(p))

export function assemble(parts: Parts, buildings: { id: string; box: Box3 }[], t0 = performance.now()): World {
  const all = [parts.campus, parts.roads, parts.civic, ...parts.buildings, ...parts.channels, ...parts.life]
  // The ground sheets are not depth sorted: the cliff, the quay and the crust are sheets whose boxes hold water or stand
  // beside what stands. Everything that stands is sorted, and painted after them.
  const sheets = all.flatMap((p) => p.sheets ?? [])
  const rank = sheets.map((it) => sheetRank(it.id))
  for (const [k, r] of rank.entries()) if (r < 0) throw new Error(`Ground sheet "${sheets[k]!.id}" has no place in SHEET_ORDER`) // rule: sheet-has-a-rank
  const flat = sheets.map((_, k) => k)
  flat.sort((a, b) => rank[a]! - rank[b]! || a - b) // rule: sheets-in-their-order
  const items = all.flatMap((p) => p.items)
  const order = depthSort(items.map((i) => i.box))
  const targets = new Map<string, Target>()
  for (const p of all) for (const [k, v] of p.targets) targets.set(k, v)
  const painted: DrawItem[] = []
  painted.push(...flat.map((k) => sheets[k]!)) // rule: sheets-painted-first
  const ground = painted.length
  painted.push(...order.map((i) => items[i]!))
  return {
    targets,
    items: painted,
    ground,
    labels: settleNames(all.flatMap((p) => p.labels), painted),
    buildings,
    credits: [...new Map(all.flatMap((p) => p.credits ?? []).map((c) => [`${c.name}|${c.href}`, c])).values()],
    buildMs: performance.now() - t0,
  }
}

export function coursesOf(cat: Catalogue, layout: CampusLayout): Course[] {
  return layout.buildings.map((b) => cat.schools[b.school]!.courses[b.course]!)
}

/** What else a campus shows, by course id: progress begun (done counts as begun when this is left out), roadmaps and bookmarked folders. */
// `band` is the zoom band the items are built for (camera.ts bandOf): the far band leaves the near detail out. `reducedMotion` stands
// every boat and bus in its still frame.
export type CampusView = { started?: Set<string>; roadmaps?: Record<string, Roadmap>; folders?: Record<string, DeskFolder[]>; band?: Band; reducedMotion?: boolean; art?: ArtAsset[] }

export function buildWorld(cat: Catalogue, layout: CampusLayout, seasons: Seasons, done: Set<string>, view: CampusView = {}): World {
  const t0 = performance.now()
  const courses = coursesOf(cat, layout)
  const life = { reducedMotion: view.reducedMotion ?? false }
  const parts: Parts = {
    campus: campusPart(cat, layout, { reducedMotion: view.reducedMotion ?? false, art: view.art ?? [] }),
    roads: roadsPart(layout),
    civic: civicPart(layout, view.art ?? []),
    buildings: layout.buildings.map((b, i) => buildingPart(b, i, view.band ?? 'near', hasEpisodes(courses[i]!))),
    life: lifeOf(view.band ?? 'near', lifePart(life), lifeDetailPart(life)),
    channels: layout.buildings.map((b, i) =>
      channelPart(b, i, courses[i]!, { season: seasons[b.id] ?? 0, done, started: view.started ?? done, roadmap: view.roadmaps?.[b.id] ?? null, folders: view.folders?.[b.id] ?? [] }),
    ),
  }
  return assemble(parts, layout.buildings.map((b) => ({ id: b.id, box: b.box })), t0)
}

export { campusPart, roadsPart }
