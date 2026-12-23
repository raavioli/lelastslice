// For tests only: what the server answers for an episode, and the catalogue
// it serves, built from course files the same way server/src/content.rs and
// server/src/lib.rs build them. fixture.test.ts and server/tests/content.rs
// check both sides against one golden file. The unit tests feed it files
// through Vite, the browser tests through node:fs.
import type { Campus, Course, Deck, Handout, Lecture, Roadmap as RoadmapFile, Test } from '@lelastslice/course-format/types'
import type { Catalogue } from '../catalogue'
import { roadmapOf, type Roadmap } from '../roadmap'
import type { EpisodeContent, NeedLink } from './api'

export type EpisodeFiles = { lecture: Lecture; handout: Handout; deck: Deck }
// roadmap: the course's roadmap.json, or undefined when it has none.
export type CourseFiles = { campus: Campus; courses: Course[]; episode: (course: string, episode: string) => EpisodeFiles; roadmap: (course: string) => RoadmapFile | undefined }

/** GET /api/courses/:course/roadmap for these files, as server/src/content.rs builds it; null for a course not listed. */
export function composeRoadmap(f: CourseFiles, course: string): Roadmap | null {
  const c = f.courses.find((x) => x.slug === course)
  if (!c) return null
  const file = f.roadmap(course)
  if (!file) return roadmapOf(c)
  // As the server refuses the load: every season of course.json, and in each its episodes as the first stops, in order.
  if (file.seasons.length < c.seasons.length) throw new Error(`${course} roadmap: fewer seasons than course.json`)
  return {
    seasons: file.seasons.map((s, si) => {
      const listed = c.seasons[si]?.episodes ?? []
      const stops = s.stops.map((stop, ei) => {
        if ('lesson' in stop) return { number: ei + 1, title: stop.title, lesson: stop.lesson, episode: null }
        const e = listed[ei]
        if (!e || e.slug !== stop.episode) throw new Error(`${course} roadmap: season ${si + 1} stop ${ei + 1} names ${stop.episode}, not course.json's episode there`)
        return { number: ei + 1, title: e.title, lesson: e.lesson, episode: e.slug }
      })
      if (stops.filter((x) => x.episode !== null).length !== listed.length) throw new Error(`${course} roadmap: season ${si + 1} leaves out a published episode`)
      return { number: si + 1, title: s.title, room: s.room, stops }
    }),
  }
}

/** What a course needs to say for its tests: its seasons and the episodes each has published. A course.json and a course of the catalogue both fit. */
export type TestCourse = { slug: string; seasons: { slug: string; episodes: { slug: string }[] }[] }
/** A season's `seasons/<season>/test.json`, or with null the course's own `test.json`; undefined when the file is absent. */
export type TestFiles = (course: string, season: string | null) => Test | undefined

/**
 * GET /api/courses/:course/seasons/:season/test, or with a null season GET /api/courses/:course/test, as
 * server/src/content.rs answers them (docs/specs/practice-tests.md): the file as it is, with no field added or
 * removed; null where the server answers 404. A planned season or course has no test, and its file is never read.
 */
export function composeTest(courses: TestCourse[], read: TestFiles, course: string, season: string | null): Test | null {
  const c = courses.find((x) => x.slug === course)
  if (!c) return null
  const published = season === null ? c.seasons.some((s) => s.episodes.length > 0) : (c.seasons.find((s) => s.slug === season)?.episodes.length ?? 0) > 0
  if (!published) return null // rule: planned-has-no-test
  return read(course, season) ?? null // rule: test-served-as-it-is
}

export function composeEpisode(f: CourseFiles, course: string, episode: string): EpisodeContent | null {
  const c = f.courses.find((x) => x.slug === course)
  if (!c) return null
  const school = f.campus.schools.find((s) => s.slug === c.school)
  for (const [si, s] of c.seasons.entries()) {
    const ei = s.episodes.findIndex((e) => e.slug === episode)
    const e = s.episodes[ei]
    if (!e) continue
    const files = f.episode(course, episode)
    const needs: NeedLink[] = files.lecture.needs.flatMap((n) => {
      const nc = f.courses.find((x) => x.slug === n.course)
      const ne = nc?.seasons.flatMap((x) => x.episodes).find((x) => x.slug === n.episode)
      return nc && ne ? [{ school: nc.school, course: { slug: nc.slug, title: nc.title }, episode: { slug: ne.slug, title: ne.title } }] : []
    })
    return {
      school: { slug: c.school, title: school?.title ?? '' },
      course: { slug: c.slug, title: c.title },
      season: { slug: s.slug, title: s.title, number: si + 1 },
      episode: { slug: e.slug, title: e.title, lesson: e.lesson, number: ei + 1 },
      ...files,
      needs,
    }
  }
  return null
}

/** The address of a course's kitchen picture, as kitchen_picture_address in server/src/content.rs builds it. */
export const kitchenPictureAddress = (course: string) => `/api/courses/${course}/kitchen-picture`

// By code unit. The server sorts prerequisites with COLLATE "C" (LLS-105), which for the slug alphabet gives the same
// order as JavaScript's < on strings: see composeCatalogue.
const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** GET /api/catalogue for these files. */
export function composeCatalogue(f: CourseFiles): Catalogue {
  return {
    schools: f.campus.schools.map((s) => ({
      slug: s.slug,
      title: s.title,
      ...(s.slot ? { slot: s.slot } : {}),
      ...(s.hidden ? { hidden: true } : {}),
      courses: s.courses.flatMap((slug) => {
        const c = f.courses.find((x) => x.slug === slug)
        if (!c) return []
        // The card fields as the server gives them (docs/specs/course-card.md, "Server"): each key only when course.json
        // has the field, a JSON null read as absent, and the picture as its address and its alt, never its file name.
        const card = {
          ...(c.code != null ? { code: c.code } : {}),
          ...(c.summary != null ? { summary: c.summary } : {}),
          ...(c.kitchenPicture != null ? { kitchenPicture: { src: kitchenPictureAddress(c.slug), alt: c.kitchenPicture.alt } } : {}),
        }
        // The server sends the prerequisites in code unit order, whatever order course.json names them in: it reads the
        // edges back sorted by slug under COLLATE "C" (LLS-105). This fixture sorts the same way, by code unit.
        const prerequisites = [...c.prerequisites]
        prerequisites.sort(byCodeUnit) // rule: fixture-prerequisites-sorted
        return [{ slug: c.slug, title: c.title, ...card, prerequisites, seasons: c.seasons.map((se) => ({ slug: se.slug, title: se.title, episodes: se.episodes.map((e) => ({ slug: e.slug, title: e.title, lesson: e.lesson })) })) }]
      }),
    })),
  }
}
