import { withTimeout } from './auth/client'

// lesson: the maths lesson the episode teaches, shown beside its story title.
export type Episode = { slug: string; title: string; lesson: string }
export type Season = { slug: string; title: string; episodes: Episode[] }
// The course card's picture, the course's memory hook: the address the server serves it at and what it shows, for a
// screen reader (docs/specs/course-card.md, "Server").
export type KitchenPicture = { src: string; alt: string }
// prerequisites: slugs of the courses a learner should take first, in the order the server sends them, which is code
// unit order (COLLATE "C", LLS-105) and not the order course.json names them in. Course slugs are unique across the
// whole catalogue.
// code, summary, kitchenPicture: the course card's fields; the server leaves out each one a course lacks, never null.
export type Course = { slug: string; title: string; code?: string; summary?: string; kitchenPicture?: KitchenPicture; seasons: Season[]; prerequisites?: string[] }
// slot: the school's slot on the campus lattice from campus.json (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Lattice and slots"). The server serves it when the school has one; campus.json
// always gives one, so it is absent only before the first import after the slots migration.
export type Slot = { i: number; j: number }
// hidden: campus.json marks the school not to be drawn on the campus; the server serves the key only when true. Its
// courses stay in the catalogue, so every address of theirs still opens (courses/campus.json, packages/course-format README).
export type School = { slug: string; title: string; slot?: Slot; hidden?: boolean; courses: Course[] }
// undrawn: set by `drawnSchools` only, the slugs of the courses of the schools it left out, so a prerequisite that names
// one is known to the campus layout, and not drawn (it has no road, as a school with no slot has none).
export type Catalogue = { schools: School[]; undrawn?: string[] }

/** The catalogue as the campus draws it: without each school marked hidden. Windows keep the whole catalogue. */
export function drawnSchools(cat: Catalogue): Catalogue {
  const undrawn = cat.schools.filter((s) => s.hidden).flatMap((s) => s.courses.map((c) => c.slug)) // rule: hidden-course-is-undrawn
  return { ...cat, schools: cat.schools.filter((s) => !s.hidden), ...(undrawn.length > 0 ? { undrawn } : {}) } // rule: hidden-school-not-drawn
}

/** Whether the course has a published episode. One with none has no final exam yet (docs/specs/classroom.md, "A planned course"). */
export const hasEpisodes = (course: Course): boolean => course.seasons.some((s) => s.episodes.length > 0)

/**
 * The season whose test the teacher's desk shows and the Roadmap window presses: the season held as picked,
 * clamped to the last published season; -1 when no season is published, since a season with no episode has no
 * test. A course publishes its seasons in plan order (the validator refuses a published season after a planned
 * one), so the published seasons are the first ones and an index that is not published lies after them: a
 * later, planned season, or a stale index past the last season (docs/specs/classroom.md, "A planned course").
 */
export function testSeason(course: Course, picked: number): number {
  const published = course.seasons.filter((s) => s.episodes.length > 0).length
  return Math.min(picked, published - 1) // rule: season-test-needs-an-episode
}

// GET /api/catalogue; rejects on a network error, a non 200 answer, or no answer within REQUEST_TIMEOUT_MS.
export async function fetchCatalogue(): Promise<Catalogue> {
  return withTimeout(async (signal) => {
    const res = await fetch('/api/catalogue', { signal }) // rule: catalogue-request-times-out
    if (res.status !== 200) {
      throw new Error(`Catalogue request failed with status ${res.status}`)
    }
    return (await res.json()) as Catalogue
  })
}
