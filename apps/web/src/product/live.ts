// What the product page counts as live (docs/specs/product-page.md, section 2.2): the featured course, found in any
// school of the catalogue. The hero count and the Start link come from here; the curriculum counts come from curriculum.ts.
import type { Catalogue } from '../catalogue'

/** The one course the page counts and links to. The page and the pop up count and link this one; the curriculum lists the others too, never the Sample. */
export const FEATURED_COURSE = 'math-101'

export type Live = {
  school: string
  courseTitle: string
  /** Seasons that have an episode. */
  seasons: number
  episodes: number
  firstSeason: { slug: string; title: string }
  firstEpisode: { slug: string; title: string; lesson: string }
}

/** The featured course as it is live now, or null when it is absent or has no published episode. */
export function liveCount(catalogue: Catalogue): Live | null {
  for (const school of catalogue.schools) {
    const course = school.courses.find((c) => c.slug === FEATURED_COURSE)
    if (!course) continue
    const published = course.seasons.filter((s) => s.episodes.length > 0)
    const season = published[0]
    const episode = season?.episodes[0]
    if (!season || !episode) return null
    return {
      school: school.slug,
      courseTitle: course.title,
      seasons: published.length,
      episodes: published.reduce((n, s) => n + s.episodes.length, 0),
      firstSeason: { slug: season.slug, title: season.title },
      firstEpisode: { slug: episode.slug, title: episode.title, lesson: episode.lesson },
    }
  }
  return null
}

/** The one place the Start address is built. */
export const startPath = (live: Live): string => `/course/${live.school}/${FEATURED_COURSE}/${live.firstEpisode.slug}/lecture`
