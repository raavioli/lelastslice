import type { Catalogue, Course, School } from '../catalogue'
import type { CourseNotes, NotesData } from '../notesStore'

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

/** Whether this device holds a note, bookmark or reminder for the course; tombstones do not count. */
const holds = (n?: CourseNotes) => !!n && (n.notes.length > 0 || n.bookmarks.length > 0 || n.reminders.length > 0)

/**
 * The courses the Notes picker lists, in catalogue order: those of drawn schools, and a hidden school's course that is
 * picked or already holds items on this device, so no item already filed is left out of reach.
 */
export const pickerCourses = (all: Found[], picked: string | null, data: NotesData): Found[] => all.filter((c) => !c.school.hidden || c.id === picked || holds(data[c.id])) // rule: hidden-school-not-drawn
