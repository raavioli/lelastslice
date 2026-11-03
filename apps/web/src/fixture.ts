import type { Catalogue } from './catalogue'

const eps = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    slug: `${prefix}-e${i + 1}`,
    title: `${prefix} Episode ${i + 1}`,
  }))

// 2 schools, 3 courses, several seasons and episodes.
export const fixture: Catalogue = {
  schools: [
    {
      slug: 'sample',
      title: 'Sample School',
      courses: [
        {
          slug: 'sample-course',
          title: 'Sample Course',
          seasons: [
            { slug: 's1', title: 'Season 1', episodes: eps('SC1', 3) },
            { slug: 's2', title: 'Season 2', episodes: eps('SC2', 2) },
          ],
        },
        {
          slug: 'second-course',
          title: 'Second Course',
          seasons: [{ slug: 's1', title: 'Season 1', episodes: eps('SE1', 2) }],
        },
      ],
    },
    {
      slug: 'maths',
      title: 'Mathematics',
      courses: [
        {
          slug: 'algebra',
          title: 'Algebra',
          seasons: [
            { slug: 's1', title: 'Season 1', episodes: eps('AL1', 2) },
            { slug: 's2', title: 'Season 2', episodes: eps('AL2', 1) },
          ],
        },
      ],
    },
  ],
}
