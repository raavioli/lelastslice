import { hasEpisodes, testSeason, type Course } from '../catalogue'
import { DESK_FOLDERS, type FolderBookmark } from '../notesStore'
import type { Roadmap, RoadmapStop } from '../roadmap'
import type { Box3 } from './iso'

// One cooking school classroom fills the floor. The front of the class is
// the back wall along x (y = 0, the one the viewer faces): the lecture screen
// hangs there over a low platform, showing the course roadmap, with the
// teacher's desk beside it. The learner's own desk stands in the middle,
// facing the front, its chair on the side toward the viewer: notes,
// reminders and the folders they bookmarked lie on it. The whiteboard, on the
// other back wall (x = 0), names today's lesson; the TA's cubicle fills the
// back corner where the two meet.

// Interior size: the fixed building (layout.ts BW x BD) less its walls.
export const IW = 19.2
export const ID = 13.2

const box = (x: number, y: number, z: number, w: number, d: number, h: number): Box3 => ({ x, y, z, w, d, h })

export type AreaKind = 'lecture' | 'desks' | 'teacher' | 'whiteboard' | 'ta'
// frame: what the camera frames when flying to the area (interior
// coordinates); label: where its name sits, clear of the furniture.
export type Area = { kind: AreaKind; title: string; frame: Box3; label: [number, number, number] }
export type PropKind = 'sheet' | 'cards' | 'seasontest' | 'final'

// One clickable thing showing part of the selected season.
export type Prop = {
  id: string
  area: AreaKind
  kind: PropKind
  title: string
  name: string // accessible name
  episode?: string // episode id: school/course/season/episode
  slug?: string // the episode's own slug, for its pages
  label?: string // text drawn on the prop: a desk folder's stop number, "1.2"
  tip?: string // shown on hover and keyboard focus: a desk folder's "1.2: the lesson"
  done: boolean
  box: Box3 // interior coordinates; z = 0 is the floor
}

// Fixed furniture (does not change with the season).
export type Furniture = { id: string; area: AreaKind; kind: string; box: Box3 }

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

// The desk area's frame (its rug).
export const DESK_ZONE = box(3.2, 3.9, 0, 13.2, 8.8, 1.2)

// The learner's desk, centred on the rug with its chair behind it: a notepad
// for the notes at its left end, a sticky note for the reminders at its
// right, and between them up to eight bookmarked folders, four to a row.
export const DESK_H = 0.78
const DESK_W = 6.0
const DESK_D = 1.6
const CHAIR_W = 0.7
const CHAIR_D = 0.6
const CHAIR_GAP = 0.15
const DESK_Y = DESK_ZONE.y + (DESK_ZONE.d - (DESK_D + CHAIR_GAP + CHAIR_D)) / 2
export const STUDENT_DESK = box(DESK_ZONE.x + (DESK_ZONE.w - DESK_W) / 2, DESK_Y, 0, DESK_W, DESK_D, DESK_H)
export const STUDENT_CHAIR = box(STUDENT_DESK.x + (DESK_W - CHAIR_W) / 2, DESK_Y + DESK_D + CHAIR_GAP, 0, CHAIR_W, CHAIR_D, 0.95)
const NOTEPAD = box(STUDENT_DESK.x + 0.12, DESK_Y + 0.35, DESK_H, 0.7, 0.9, 0.04)
const STICKY = box(STUDENT_DESK.x + DESK_W - 0.15 - 0.55, DESK_Y + 0.5, DESK_H, 0.55, 0.55, 0.02)
export const MAX_DESK_FOLDERS = DESK_FOLDERS
const FOLDER_W = 0.92
const FOLDER_D = 0.66
const FOLDER_GAP = 0.1
const FOLDER_X0 = STUDENT_DESK.x + 1.12
const FOLDER_Y0 = DESK_Y + (DESK_D - (2 * FOLDER_D + FOLDER_GAP)) / 2

export const AREAS: Area[] = [
  { kind: 'lecture', title: 'Roadmap', frame: box(3.6, 0, 0, 10.7, 1.9, 3.05), label: [9.0, 1.9, 0.22] },
  { kind: 'desks', title: 'Your desk', frame: DESK_ZONE, label: [9.8, 12.85, 0] },
  { kind: 'teacher', title: "Teacher's desk", frame: box(14.3, 0.1, 0, 4.8, 2.5, 1.4), label: [16.75, 2.9, 0] },
  { kind: 'whiteboard', title: 'Whiteboard', frame: box(0, 3.0, 0, 2.2, 6.8, 3.0), label: [0.3, 5.0, 0.45] },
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
  add('desks', 'studentdesk', STUDENT_DESK)
  add('desks', 'studentchair', STUDENT_CHAIR)
  add('desks', 'notepad', NOTEPAD)
  add('desks', 'sticky', STICKY)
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

// --------------------------------------------------------------- roadmap

// Where the roadmap lies on the lecture screen's face (interior x and z; the
// face is y = LECTURE_SCREEN.y + d): one room per season, left to right in
// course order, under a header band, and each room's stops in rows, left to
// right then down. Each stop is a square as large as its room allows.
export type ScreenRect = { x0: number; x1: number; z0: number; z1: number }
export type RoadmapLayout = {
  header: ScreenRect
  rooms: (ScreenRect & { season: number })[]
  stops: (ScreenRect & { season: number; index: number; stop: RoadmapStop })[]
}

const ROOM_GAP = 0.08
const ROOM_LABEL = 0.25
const ROOM_PAD = 0.06
const STOP_GAP = 0.06
const STOP_MAX = 0.45

export function roadmapLayout(map: Roadmap): RoadmapLayout {
  const S = LECTURE_SCREEN
  const x0 = S.x + 0.2
  const x1 = S.x + S.w - 0.2
  const top = S.z + S.h
  const header = { x0: S.x + 0.08, x1: S.x + S.w - 0.08, z0: top - 0.4, z1: top - 0.08 }
  const z0 = S.z + 0.15
  const z1 = header.z0 - 0.1
  const n = Math.max(1, map.seasons.length)
  const rw = (x1 - x0 - (n - 1) * ROOM_GAP) / n
  const out: RoadmapLayout = { header, rooms: [], stops: [] }
  map.seasons.forEach((season, si) => {
    const r = { season: si, x0: x0 + si * (rw + ROOM_GAP), x1: x0 + si * (rw + ROOM_GAP) + rw, z0, z1 }
    out.rooms.push(r)
    const k = season.stops.length
    const aw = rw - 2 * ROOM_PAD
    const ah = z1 - z0 - ROOM_LABEL - ROOM_PAD
    // The column count that gives the largest square.
    let best = { c: 1, size: 0 }
    for (let c = 1; c <= Math.max(1, k); c++) {
      const rows = Math.ceil(k / c)
      const size = Math.min(STOP_MAX, (aw - (c - 1) * STOP_GAP) / c, (ah - (rows - 1) * STOP_GAP) / rows)
      if (size > best.size + 1e-9) best = { c, size }
    }
    const { c, size } = best
    const used = Math.min(c, k) * size + (Math.min(c, k) - 1) * STOP_GAP
    const left = r.x0 + ROOM_PAD + (aw - used) / 2
    const zTop = z1 - ROOM_LABEL
    season.stops.forEach((stop, i) => {
      const sx = left + (i % c) * (size + STOP_GAP)
      const sz = zTop - Math.floor(i / c) * (size + STOP_GAP)
      out.stops.push({ season: si, index: i, stop, x0: sx, x1: sx + size, z0: sz - size, z1: sz })
    })
  })
  return out
}

// ---------------------------------------------------------- what changes

/** A bookmarked folder: an episode's cheat sheet (handout) or flash cards (deck). */
export type DeskFolder = Pick<FolderBookmark, 'episode' | 'part'>

/**
 * The clickable things that change: the learner's bookmarked folders on the
 * desk (the first eight, in the order they were made; one whose episode the
 * course does not list is skipped), and on the teacher's desk only what
 * exists: the test of season `season`, or of the last published season when
 * that one is not published (testSeason), and the course's final exam. A
 * course with no published episode has neither.
 */
export function classroomProps(courseId: string, course: Course, season: number, done: Set<string>, folders: DeskFolder[]): Prop[] {
  const out: Prop[] = []
  const placed = folders.flatMap((f) => {
    for (const [si, s] of course.seasons.entries()) {
      const ei = s.episodes.findIndex((e) => e.slug === f.episode)
      if (ei >= 0) return [{ f, si, ei, s, e: s.episodes[ei]! }]
    }
    return []
  })
  placed.slice(0, MAX_DESK_FOLDERS).forEach(({ f, si, ei, s, e }, i) => {
    const id = `${courseId}/${s.slug}/${e.slug}`
    const d = done.has(id)
    const label = `${si + 1}.${ei + 1}`
    const what = f.part === 'handout' ? 'Cheat sheet' : 'Flash cards'
    const col = i % 4
    const row = Math.floor(i / 4)
    out.push({
      id: `${courseId}/desks/${s.slug}/${e.slug}/${f.part === 'handout' ? 'sheet' : 'cards'}`,
      area: 'desks',
      kind: f.part === 'handout' ? 'sheet' : 'cards',
      title: e.title,
      name: `${what}: ${label}, lesson ${e.lesson}, ${s.title}, ${course.title}, bookmarked${d ? ', done' : ''}`,
      episode: id,
      slug: e.slug,
      label,
      tip: `${label}: ${e.lesson}`,
      done: d,
      box: box(FOLDER_X0 + col * (FOLDER_W + FOLDER_GAP), FOLDER_Y0 + row * (FOLDER_D + FOLDER_GAP), DESK_H, FOLDER_W, FOLDER_D, 0.05),
    })
  })

  // The teacher's desk: the season test and the course's final exam. Only what exists is drawn: a season
  // with no episode has no test, and a course with none has no final exam (docs/specs/classroom.md, "A planned course").
  const s = course.seasons[testSeason(course, season)]
  if (s) out.push({ id: `${courseId}/teacher/test/${s.slug}`, area: 'teacher', kind: 'seasontest', title: 'Season test', name: `Season test: ${s.title}, ${course.title}`, done: false, box: SEASON_TEST })
  if (hasEpisodes(course)) out.push({ id: `${courseId}/teacher/final`, area: 'teacher', kind: 'final', title: 'Final exam', name: `Final exam: ${course.title}`, done: false, box: FINAL_EXAM }) // rule: final-exam-needs-an-episode
  return out
}
