import { hasEpisodes, type Catalogue } from '../catalogue'
import type { PlaceSpec } from '../iso/placeSpecs'
import { FEATURED_COURSE } from '../product/live'
import { testUrl } from '../testpage/api'

export type Next = { label: string; to: string }

const BACK: Next = { label: 'Back to the campus', to: '/' }

/** The featured course when a drawn school has it with an episode, else the first drawn course with an episode, and its first published season. */
function firstCourse(cat: Catalogue | null) {
  const found: { school: string; course: string; season: string }[] = []
  for (const school of cat?.schools ?? []) {
    if (school.hidden) continue // rule: closed-place-next-skips-hidden
    for (const course of school.courses) {
      const season = course.seasons.find((s) => s.episodes.length > 0)
      if (hasEpisodes(course) && season) found.push({ school: school.slug, course: course.slug, season: season.slug })
    }
  }
  return found.find((f) => f.course === FEATURED_COURSE) ?? found[0] ?? null // rule: closed-place-next-prefers-the-featured-course
}

/**
 * The one next step a closed place offers (docs/specs/classroom.md, "The closed places"): the Library and the Stadium go
 * to the featured course where a drawn school has it with an episode, else to the first drawn course with one, and back to the campus when there is none; the rest have a fixed address.
 */
export function placeNext(place: PlaceSpec, cat: Catalogue | null): Next | null {
  switch (place.next) {
    case 'lecture': {
      const f = firstCourse(cat)
      return f ? { label: 'Read a lecture now', to: `/course/${encodeURIComponent(f.school)}/${encodeURIComponent(f.course)}` } : BACK
    }
    case 'test': {
      const f = firstCourse(cat)
      return f ? { label: 'Take a season test', to: testUrl(f.school, f.course, f.season) } : BACK
    }
    case 'meditation':
      return { label: 'Take a breath in the Meditation Room', to: '/place/meditation' }
    case 'notes':
      return { label: 'Open your notes', to: '/notes' }
    case 'pizza':
      return { label: 'See what Le Last Slice is', to: '/place/pizza' }
    default:
      return null
  }
}
