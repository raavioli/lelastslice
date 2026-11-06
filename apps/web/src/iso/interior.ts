import type { Course, Episode } from '../catalogue'
import type { Box3 } from './iso'

// One cooking school classroom fills the floor. The front of the class is
// the back wall along x (y = 0, the one the viewer faces): the lecture screen
// hangs there over a low platform, with the teacher's desk beside it. The
// students' desks stand in rows down the middle, facing the front, their
// chairs on the side toward the viewer. The whiteboard is on the other back
// wall (x = 0); the TA's cubicle fills the back corner where the two meet.

// Interior size: the fixed building (layout.ts BW x BD) less its walls.
export const IW = 19.2
export const ID = 13.2

const box = (x: number, y: number, z: number, w: number, d: number, h: number): Box3 => ({ x, y, z, w, d, h })

// Columns for a grid of n items, at most `max` wide.
function cols(n: number, max: number): number {
  if (n <= 3) return Math.max(1, n)
  if (n <= 4) return 2
  if (n <= 9) return 3
  return Math.min(max, Math.ceil(Math.sqrt(n)))
}

export type AreaKind = 'lecture' | 'desks' | 'teacher' | 'whiteboard' | 'ta'
// frame: what the camera frames when flying to the area (interior
// coordinates); label: where its name sits, clear of the furniture.
export type Area = { kind: AreaKind; title: string; frame: Box3; label: [number, number, number] }
export type PropKind = 'slide' | 'sheet' | 'cards' | 'seasontest' | 'final'

// One clickable thing showing part of the selected season.
export type Prop = {
  id: string
  area: AreaKind
  kind: PropKind
  title: string
  name: string // accessible name
  episode?: string // episode id: school/course/season/episode
  slug?: string // the episode's own slug, for its pages
  label?: string // text drawn on the prop: a desk folder's "Ep 3"
  tip?: string // shown on hover and keyboard focus: a desk folder's "Ep 3: the lesson"
  done: boolean
  box: Box3 // interior coordinates; z = 0 is the floor
}

// Fixed furniture (does not change with the season).
export type Furniture = { id: string; area: AreaKind; kind: string; box: Box3 }

// A student's desk and the chair behind it.
export type Desk = { desk: Box3; chair: Box3 }

export const PLATFORM = box(4.0, 0, 0, 10.0, 1.9, 0.22)
export const LECTURE_SCREEN = box(4.4, 0, 0.75, 9.2, 0.12, 2.3)
export const TEACHER_DESK = box(14.6, 1.0, 0, 4.3, 1.3, 0.8)
const TEACHER_CHAIR = box(16.45, 0.2, 0, 0.6, 0.55, 1.05)
const PIZZA = box(16.15, 1.25, TEACHER_DESK.h, 0.7, 0.7, 0.06)
// Exam paper stacks, far enough apart that their labels both fit.
const SEASON_TEST = box(14.8, 1.15, TEACHER_DESK.h, 1.25, 0.95, 0.3)
const FINAL_EXAM = box(17.0, 1.15, TEACHER_DESK.h, 1.25, 0.95, 0.3)
// On the x = 0 wall, facing +x.
export const WHITEBOARD = box(0, 3.4, 0.75, 0.3, 6.0, 1.95)

// The TA's cubicle in the back corner (x = 0, y = 0): low partitions (about
// chest height) on its two open sides, with a way in between them, and a small
// desk against the x = 0 wall with the chair pulled up to it.
export const PART_H = 1.1
const PART_T = 0.12
export const TA_DESK = box(0.05, 0.3, 0, 1.0, 1.7, 0.75)
export const TA_PART_X = box(3.08, 0, 0, PART_T, 1.5, PART_H) // the +x side; the pinned card hangs on it
export const TA_PART_Y = box(0, 2.78, 0, 3.2, PART_T, PART_H) // the +y side
const TA_CHAIR = box(1.25, 0.85, 0, 0.6, 0.6, 0.95)
const TA_LAPTOP = box(0.1, 0.8, TA_DESK.h, 0.75, 0.65, 0.45)
const TA_LAMP = box(0.15, 0.4, TA_DESK.h, 0.3, 0.3, 0.7)
const TA_PLATE = box(0.72, 1.5, TA_DESK.h, 0.2, 0.45, 0.2)

// Where the desks go; also the desk area's frame (its rug).
export const DESK_ZONE = box(3.2, 3.9, 0, 13.2, 8.8, 1.2)

export const AREAS: Area[] = [
  { kind: 'lecture', title: 'Lecture', frame: box(3.6, 0, 0, 10.7, 1.9, 3.05), label: [9.0, 1.9, 0.22] },
  { kind: 'desks', title: 'Desks', frame: DESK_ZONE, label: [9.8, 12.85, 0] },
  { kind: 'teacher', title: "Teacher's desk", frame: box(14.3, 0.1, 0, 4.8, 2.5, 1.4), label: [16.75, 2.9, 0] },
  { kind: 'whiteboard', title: 'Whiteboard', frame: box(0, 3.0, 0, 2.2, 6.8, 3.0), label: [0.3, 6.4, 0.45] },
  { kind: 'ta', title: 'TA room', frame: box(0, 0, 0, 3.5, 3.0, 3.0), label: [1.6, 3.3, 0] },
]

export function classroomFurniture(): Furniture[] {
  const f: Furniture[] = []
  const add = (area: AreaKind, kind: string, b: Box3) => f.push({ id: `${area}/${kind}/${f.length}`, area, kind, box: b })
  add('lecture', 'platform', PLATFORM)
  add('lecture', 'screen', LECTURE_SCREEN)
  add('teacher', 'teacherchair', TEACHER_CHAIR)
  add('teacher', 'teacherdesk', TEACHER_DESK)
  add('teacher', 'pizza', PIZZA)
  add('whiteboard', 'whiteboard', WHITEBOARD)
  add('ta', 'tapartx', TA_PART_X)
  add('ta', 'taparty', TA_PART_Y)
  add('ta', 'tadesk', TA_DESK)
  add('ta', 'tachair', TA_CHAIR)
  add('ta', 'talaptop', TA_LAPTOP)
  add('ta', 'talamp', TA_LAMP)
  add('ta', 'taplate', TA_PLATE)
  return f
}

const DESK_W = 2.2
const FOLDER_W = 0.92
const FOLDER_GAP = (DESK_W - 2 * FOLDER_W) / 3 // between and around the two folders
const DESK_D = 1.0
export const DESK_H = 0.78
const CHAIR_W = 0.7
const CHAIR_D = 0.6
const CHAIR_GAP = 0.15
const PITCH_X = 4.2 // at most, between desk centres along a row
const PITCH_Y = 2.9 // at most, between rows

// Desks for n episodes: rows of at most four, every row centred across the
// room and the block of rows centred front to back.
export function deskLayout(n: number): Desk[] {
  if (n <= 0) return []
  const rows = Math.ceil(n / 4)
  const cols = Math.ceil(n / rows)
  const z = DESK_ZONE
  const px = Math.min(PITCH_X, z.w / cols)
  const py = Math.min(PITCH_Y, z.d / rows)
  const unit = DESK_D + CHAIR_GAP + CHAIR_D
  const cx = z.x + z.w / 2
  const top = z.y + (z.d - rows * py) / 2
  const out: Desk[] = []
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols)
    const k = i % cols
    const inRow = Math.min(cols, n - row * cols)
    const mx = cx + (k - (inRow - 1) / 2) * px
    const y = top + row * py + (py - unit) / 2
    out.push({
      desk: box(mx - DESK_W / 2, y, 0, DESK_W, DESK_D, DESK_H),
      chair: box(mx - CHAIR_W / 2, y + DESK_D + CHAIR_GAP, 0, CHAIR_W, CHAIR_D, 0.95),
    })
  }
  return out
}

export function seasonProps(courseId: string, course: Course, season: number, done: Set<string>): Prop[] {
  const s = course.seasons[season]
  if (!s) return []
  const eps = s.episodes
  const n = eps.length
  const out: Prop[] = []
  const epId = (slug: string) => `${courseId}/${s.slug}/${slug}`
  const named = (what: string, e: Episode, d: boolean) => `${what}: ${e.title}, lesson ${e.lesson}, ${course.title}${d ? ', done' : ''}`
  const folderName = (what: string, n: number, e: Episode, d: boolean) => `${what}: Ep ${n}, lesson ${e.lesson}, ${s.title}, ${course.title}${d ? ', done' : ''}`

  // The lecture screen: one slide per lecture on its face.
  {
    const S = LECTURE_SCREEN
    const c = cols(n, 4)
    const rows = Math.ceil(n / c)
    const u0 = S.x + 0.2
    const uw = S.w - 0.4
    const zTop = S.z + S.h - 0.1
    const zh = S.h - 0.3
    const cw = uw / c
    const ch = zh / rows
    eps.forEach((e, i) => {
      const id = epId(e.slug)
      const d = done.has(id)
      out.push({
        id: `${courseId}/lecture/${s.slug}/${e.slug}`,
        area: 'lecture',
        kind: 'slide',
        title: e.title,
        name: named('Lecture', e, d),
        episode: id,
        slug: e.slug,
        done: d,
        box: box(u0 + (i % c) * cw + 0.08, S.y + S.d, zTop - (Math.floor(i / c) + 1) * ch + 0.06, cw - 0.16, 0.02, ch - 0.12),
      })
    })
  }

  // Each desk: two labelled folders lying side by side, the cheat sheet on
  // the left and the flash cards on the right, each marked "Ep n" (the
  // episode's number within its season).
  const desks = deskLayout(n)
  eps.forEach((e, i) => {
    const id = epId(e.slug)
    const d = done.has(id)
    const k = desks[i]!.desk
    const base = `${courseId}/desks/${s.slug}/${e.slug}`
    const label = `Ep ${i + 1}`
    const common = { area: 'desks' as const, title: e.title, episode: id, slug: e.slug, label, tip: `${label}: ${e.lesson}`, done: d }
    out.push({ ...common, id: `${base}/sheet`, kind: 'sheet', name: folderName('Cheat sheet', i + 1, e, d), box: box(k.x + FOLDER_GAP, k.y + 0.14, DESK_H, FOLDER_W, 0.72, 0.05) })
    out.push({ ...common, id: `${base}/cards`, kind: 'cards', name: folderName('Flash cards', i + 1, e, d), box: box(k.x + 2 * FOLDER_GAP + FOLDER_W, k.y + 0.14, DESK_H, FOLDER_W, 0.72, 0.05) })
  })

  // The teacher's desk: the season test and the course's final exam.
  out.push({ id: `${courseId}/teacher/test/${s.slug}`, area: 'teacher', kind: 'seasontest', title: 'Season test', name: `Season test: ${s.title}, ${course.title}`, done: false, box: SEASON_TEST })
  out.push({ id: `${courseId}/teacher/final`, area: 'teacher', kind: 'final', title: 'Final exam', name: `Final exam: ${course.title}`, done: false, box: FINAL_EXAM })
  return out
}
