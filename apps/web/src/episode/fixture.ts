// For tests only: what the server answers for an episode, and the catalogue
// it serves, built from course files the same way server/src/content.rs and
// server/src/lib.rs build them. fixture.test.ts and server/tests/content.rs
// check both sides against one golden file. The unit tests feed it files
// through Vite, the browser tests through node:fs.
import type { Campus, Course, Deck, Handout, Lecture } from '@lelastslice/course-format/types'
import type { Catalogue } from '../catalogue'
import type { EpisodeContent, NeedLink } from './api'

export type EpisodeFiles = { lecture: Lecture; handout: Handout; deck: Deck }
export type CourseFiles = { campus: Campus; courses: Course[]; episode: (course: string, episode: string) => EpisodeFiles }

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
