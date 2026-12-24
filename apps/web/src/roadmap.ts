// A course's roadmap: every season of its plan and every stop, published or
// still to come (GET /api/courses/:course/roadmap; packages/course-format,
// "Roadmap"). The lecture screen draws it, the Roadmap window lists it and
// the whiteboard names today's lesson from it.
import type { Catalogue, Course } from './catalogue'
import type { Snapshot } from './progress/store'
import { withTimeout } from './auth/client'

/** episode: the published episode's slug; null for a stop still to come. */
export type RoadmapStop = { number: number; title: string; lesson: string; episode: string | null }
export type RoadmapSeason = { number: number; title: string; room: string | null; stops: RoadmapStop[] }
export type Roadmap = { seasons: RoadmapSeason[] }

/**
 * The map of a course whose roadmap has not arrived, or that has none: every season of the catalogue, each with
 * its published episodes as its stops, as the server answers then. A season with no episode has no stops.
 * It reads the seasons alone, so a course as the catalogue serves it and a course.json both fit.
 */
export function roadmapOf(course: Pick<Course, 'seasons'>): Roadmap {
  return {
    seasons: course.seasons.map((s, si) => ({
      number: si + 1,
      title: s.title,
      room: null,
      stops: s.episodes.map((e, ei) => ({ number: ei + 1, title: e.title, lesson: e.lesson, episode: e.slug })),
    })),
  }
}

const isStop = (v: unknown): v is RoadmapStop => {
  const o = v as Record<string, unknown> | null
  return !!o && typeof o.number === 'number' && typeof o.title === 'string' && typeof o.lesson === 'string' && (o.episode === null || typeof o.episode === 'string')
}
const isSeason = (v: unknown): v is RoadmapSeason => {
  const o = v as Record<string, unknown> | null
  return !!o && typeof o.number === 'number' && typeof o.title === 'string' && (o.room === null || typeof o.room === 'string') && Array.isArray(o.stops) && o.stops.every(isStop)
}

/**
 * The roadmap, or null when the server does not know the course or answers
 * with something not shaped like one (the course then shows the map of
 * roadmapOf); rejects on any other failure, including no answer within
 * REQUEST_TIMEOUT_MS.
 */
export async function fetchRoadmap(course: string): Promise<Roadmap | null> {
  return withTimeout(async (signal) => {
    const res = await fetch(`/api/courses/${encodeURIComponent(course)}/roadmap`, { signal }) // rule: roadmap-request-times-out
    if (res.status === 404) return null
    if (res.status !== 200) throw new Error(`Roadmap request failed with status ${res.status}`)
    const body = (await res.json()) as { seasons?: unknown } | null
    return body && Array.isArray(body.seasons) && body.seasons.every(isSeason) ? { seasons: body.seasons } : null
  })
}

/**
 * The campus's view of progress, by episode id (school/course/season/episode):
 * done once the lecture and the deck are (docs roadmap.md, "The learner's
 * state on the map"), started once any part is.
 */
export type ProgressSets = { done: Set<string>; started: Set<string> }

export function progressSets(cat: Catalogue, progress: Snapshot): ProgressSets {
  const done = new Set<string>()
  const started = new Set<string>()
  for (const school of cat.schools) {
    for (const c of school.courses) {
      for (const s of c.seasons) {
        for (const e of s.episodes) {
          const t = progress[`${c.slug}/${e.slug}`]
          if (!t) continue
          const id = `${school.slug}/${c.slug}/${s.slug}/${e.slug}`
          if (t.lectureDoneAt || t.handoutSeenAt || t.deckDoneAt) started.add(id)
          if (t.lectureDoneAt && t.deckDoneAt) done.add(id)
        }
      }
    }
  }
  return { done, started }
}

/** The campus id of a published stop in season `si` (0 based), or null for a stop to come. */
export function stopEpisodeId(courseId: string, course: Course, si: number, stop: RoadmapStop): string | null {
  const s = course.seasons[si]
  return stop.episode && s ? `${courseId}/${s.slug}/${stop.episode}` : null
}

export type StopState = 'done' | 'started' | 'open' | 'coming'

export function stopState(courseId: string, course: Course, si: number, stop: RoadmapStop, sets: ProgressSets): StopState {
  const id = stopEpisodeId(courseId, course, si, stop)
  if (!id) return 'coming'
  return sets.done.has(id) ? 'done' : sets.started.has(id) ? 'started' : 'open'
}

/** Today's lesson: the first published stop not done, in course order; null once every published stop is done, and when none is published. */
export function todayStop(courseId: string, course: Course, map: Roadmap, done: Set<string>): { season: number; stop: RoadmapStop } | null {
  for (const [si, s] of map.seasons.entries()) {
    for (const stop of s.stops) {
      const id = stopEpisodeId(courseId, course, si, stop)
      if (id && !done.has(id)) return { season: si, stop }
    }
  }
  return null
}
