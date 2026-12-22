// What the product page counts as live (docs/specs/product-page.md, "What is live"): the featured course, found in any
// school of the catalogue. Every count and every link on the page comes from here, never from a typed number.
import type { Catalogue } from '../catalogue'

/** The one course the page counts and links to. The Sample course and any other are never advertised. */
export const FEATURED_COURSE = 'math-101'

export type Live = {
  school: string
  courseTitle: string
  /** Seasons that have an episode. */
  seasons: number
  episodes: number
  firstSeason: { slug: string; title: string }
  firstEpisode: { slug: string; title: string }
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
      firstEpisode: { slug: episode.slug, title: episode.title },
    }
  }
  return null
}
