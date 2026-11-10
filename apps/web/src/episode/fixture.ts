// For tests only: what the server answers for an episode, and the catalogue
// it serves, built from course files the same way server/src/content.rs and
// server/src/lib.rs build them. fixture.test.ts and server/tests/content.rs
// check both sides against one golden file. The unit tests feed it files
// through Vite, the browser tests through node:fs.
import type { Campus, Course, Deck, Handout, Lecture, Roadmap as RoadmapFile } from '@lelastslice/course-format/types'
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

/** GET /api/catalogue for these files. */
export function composeCatalogue(f: CourseFiles): Catalogue {
  return {
    schools: f.campus.schools.map((s) => ({
      slug: s.slug,
      title: s.title,
      ...(s.place ? { place: s.place } : {}),
      courses: s.courses.flatMap((slug) => {
        const c = f.courses.find((x) => x.slug === slug)
        return c ? [{ slug: c.slug, title: c.title, prerequisites: c.prerequisites, seasons: c.seasons.map((se) => ({ slug: se.slug, title: se.title, episodes: se.episodes.map((e) => ({ slug: e.slug, title: e.title, lesson: e.lesson })) })) }] : []
      }),
    })),
  }
}
