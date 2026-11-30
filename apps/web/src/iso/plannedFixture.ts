import type { Catalogue, Course } from '../catalogue'
import type { Roadmap } from '../roadmap'
import { campusCatalogue } from './campusFixture'

// For tests only: a planned course (docs/specs/classroom.md, "A planned course"), as the server sends one. The
// catalogue lists its seasons with no episode; its roadmap has every stop still to come. Beside it a mixed
// course: one season published, with a stop to come after its episodes, and one season planned. A course
// publishes its seasons in plan order (founder ruling 2026-11-30; the validator refuses a published season
// after a planned one), so every course here has its published seasons first.
// Placeholder titles only, no real course content.

export const PLANNED = 'planned-school/planned-course'
export const MIXED = 'planned-school/mixed-course'

export const plannedCourse: Course = {
  slug: 'planned-course',
  title: 'Planned Course',
  seasons: [
    { slug: 's1', title: 'First Room', episodes: [] },
    { slug: 's2', title: 'Second Room', episodes: [] },
  ],
}

export const mixedCourse: Course = {
  slug: 'mixed-course',
  title: 'Mixed Course',
  seasons: [
    { slug: 's1', title: 'Open Room', episodes: [1, 2].map((n) => ({ slug: `m-e${n}`, title: `Mixed ${n}`, lesson: `Maths of Mixed ${n}` })) },
    { slug: 's2', title: 'Later Room', episodes: [] },
  ],
}

/** Two seasons published and a third planned: the course that tells the last published season from the first. */
export const TWO_OPEN = 'planned-school/two-open-course'
export const twoOpenCourse: Course = {
  slug: 'two-open-course',
  title: 'Two Open Course',
  seasons: [
    { slug: 's1', title: 'Open Room', episodes: [1, 2].map((n) => ({ slug: `t-e${n}`, title: `Two Open ${n}`, lesson: `Maths of Two Open ${n}` })) },
    { slug: 's2', title: 'Next Room', episodes: [{ slug: 't-e3', title: 'Two Open 3', lesson: 'Maths of Two Open 3' }] },
    { slug: 's3', title: 'Later Room', episodes: [] },
  ],
}

const coming = (prefix: string, n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => ({ number: from + i, title: `${prefix} Stop ${from + i}`, lesson: `Maths of ${prefix} Stop ${from + i}`, episode: null }))

/** GET /api/courses/{course}/roadmap for each, by course slug. */
export const plannedRoadmaps: Record<string, Roadmap> = {
  'planned-course': {
    seasons: [
      { number: 1, title: 'First Room', room: 'the first room', stops: coming('First', 3) },
      { number: 2, title: 'Second Room', room: 'the second room', stops: coming('Second', 2) },
    ],
  },
  'mixed-course': {
    seasons: [
      { number: 1, title: 'Open Room', room: 'the open room', stops: [...mixedCourse.seasons[0]!.episodes.map((e, i) => ({ number: i + 1, title: e.title, lesson: e.lesson, episode: e.slug })), ...coming('Open', 1, 3)] },
      { number: 2, title: 'Later Room', room: 'the later room', stops: coming('Later', 2) },
    ],
  },
}

/** How many stops the planned course has, all still to come. */
export const PLANNED_STOPS = plannedRoadmaps['planned-course']!.seasons.reduce((n, s) => n + s.stops.length, 0)

/** GET /api/catalogue: the sample campus and one more school, holding the planned course and the mixed one. */
export const plannedCatalogue: Catalogue = {
  schools: [...campusCatalogue.schools, { slug: 'planned-school', title: 'Planned School', slot: { i: -1, j: -1 }, courses: [plannedCourse, mixedCourse] }],
}

/** The same campus with the two open course in the planned school too; it has no roadmap, so it shows the catalogue's seasons. */
export const twoOpenCatalogue: Catalogue = {
  schools: [...campusCatalogue.schools, { slug: 'planned-school', title: 'Planned School', slot: { i: -1, j: -1 }, courses: [plannedCourse, mixedCourse, twoOpenCourse] }],
}
