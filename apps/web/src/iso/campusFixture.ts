import type { Catalogue, Season } from '../catalogue'
import { fixture } from '../fixture'

// Local campus data until the catalogue API serves prerequisites and progress.
// Placeholder titles only, no real course content.

const seasons = (n: number, eps: (s: number) => number): Season[] =>
  Array.from({ length: n }, (_, i) => ({
    slug: `s${i + 1}`,
    title: `Season ${i + 1}`,
    episodes: Array.from({ length: eps(i + 1) }, (_, j) => ({
      slug: `s${i + 1}-e${j + 1}`,
      title: `S${i + 1} E${j + 1}`,
    })),
  }))

const sample = fixture.schools.find((s) => s.slug === 'sample')!

export const campusCatalogue: Catalogue = {
  schools: [
    {
      slug: 'ai-engineering',
      title: 'AI Engineering',
      courses: [
        {
          slug: 'large-course',
          title: 'Large Course',
          seasons: seasons(20, (s) => (s % 7 === 0 ? 8 : 9)),
          prerequisites: ['algebra', 'geometry'],
        },
      ],
    },
    {
      slug: 'maths',
      title: 'Mathematics',
      courses: [
        { slug: 'algebra', title: 'Algebra', seasons: seasons(3, (s) => [4, 3, 2][s - 1]!) },
        { slug: 'geometry', title: 'Geometry', seasons: seasons(2, (s) => [3, 4][s - 1]!), prerequisites: ['algebra'] },
      ],
    },
    sample,
  ],
}

// Episodes the learner has finished, by episode id (school/course/season/episode).
export const campusDone = new Set<string>([
  'ai-engineering/large-course/s1/s1-e1',
  'ai-engineering/large-course/s1/s1-e2',
  'ai-engineering/large-course/s1/s1-e3',
  'maths/algebra/s1/s1-e1',
])
