// The advertised courses of the live catalogue, with their seasons, stops and live counts (docs/specs/product-page.md,
// section 2.4). The product page no longer lists seasons or stops: planView.ts uses this as its join, taking each course's
// live and total counts to mark a planned course Live. A pure rule, so the page and its tests share one reading.
import type { Catalogue } from '../catalogue'
import { roadmapOf, type Roadmap } from '../roadmap'
import { FEATURED_COURSE } from './live'

/** Courses that are never advertised. */
export const NOT_ADVERTISED = new Set(['sample'])
export type Stop = { number: number; title: string; lesson: string; to: string | null }
export type SeasonRow = { number: number; title: string; live: number; total: number; stops: Stop[] }
export type CourseRow = { slug: string; title: string; to: string; live: number; total: number; featured: boolean; seasons: SeasonRow[] }
export type SchoolRow = { slug: string; title: string; courses: CourseRow[] }
export type Curriculum = { schools: SchoolRow[]; courses: number; episodes: number }

const featuredFirst = <T,>(items: T[], isFeatured: (t: T) => boolean): T[] => [...items.filter(isFeatured), ...items.filter((t) => !isFeatured(t))]

export function curriculum(catalogue: Catalogue, roadmaps: Record<string, Roadmap>): Curriculum {
  const schools: SchoolRow[] = catalogue.schools
    .map((school) => {
      const courses: CourseRow[] = school.courses
        .filter((course) => !NOT_ADVERTISED.has(course.slug))
        .map((course) => {
          const map = roadmaps[`${school.slug}/${course.slug}`] ?? roadmapOf(course)
          const seasons: SeasonRow[] = map.seasons
            .filter((s) => s.stops.length > 0)
            .map((s) => {
              const stops: Stop[] = s.stops.map((stop) => ({
                number: stop.number,
                title: stop.title,
                lesson: stop.lesson,
                to: stop.episode !== null ? `/course/${school.slug}/${course.slug}/${stop.episode}/lecture` : null,
              }))
              return { number: s.number, title: s.title, live: stops.filter((x) => x.to !== null).length, total: stops.length, stops }
            })
          return {
            slug: course.slug,
            title: course.title,
            to: `/course/${school.slug}/${course.slug}`,
            live: seasons.reduce((n, s) => n + s.live, 0),
            total: seasons.reduce((n, s) => n + s.total, 0),
            featured: course.slug === FEATURED_COURSE,
            seasons,
          }
        })
        // A course with no stops has nothing to list, so it is neither shown nor counted.
        .filter((course) => course.total > 0)
      return { slug: school.slug, title: school.title, courses: featuredFirst(courses, (c) => c.featured) }
    })
    .filter((s) => s.courses.length > 0)
  const ordered = featuredFirst(schools, (s) => s.courses.some((c) => c.featured))
  const rows = ordered.flatMap((s) => s.courses)
  return { schools: ordered, courses: rows.length, episodes: rows.reduce((n, c) => n + c.live, 0) }
}
