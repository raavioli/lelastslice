// The featured course as it is live now (docs/specs/product-page.md): found in any school of the catalogue. It supplies the
// Start link and the first lesson only; the open counts and the tiles come from planView.ts.
import type { Catalogue } from '../catalogue'

/** The course whose first lesson the Start link opens, on the page and in the pop up. */
export const FEATURED_COURSE = 'math-101'

export type Live = {
  school: string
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
