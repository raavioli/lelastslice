import type { Catalogue, Course, School } from '../catalogue'

export type Found = { id: string; school: School; course: Course }

/** Every course of the catalogue, with its "school/course" id (the id the campus uses). */
export function allCourses(cat: Catalogue | null): Found[] {
  return (cat?.schools ?? []).flatMap((school) => school.courses.map((course) => ({ id: `${school.slug}/${course.slug}`, school, course })))
}

export function findCourse(cat: Catalogue | null, id: string | null): Found | null {
  return id ? (allCourses(cat).find((c) => c.id === id) ?? null) : null
}

/** The course with this slug, wherever its school: course slugs are unique across the catalogue, and a prerequisite names one by its slug alone. */
export function findCourseBySlug(cat: Catalogue | null, slug: string): Found | null {
  return allCourses(cat).find((c) => c.course.slug === slug) ?? null
}
