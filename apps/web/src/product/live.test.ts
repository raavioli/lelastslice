import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { FEATURED_COURSE, liveCount, startPath } from './live'

const ep = (slug: string) => ({ slug, title: `Title ${slug}`, lesson: 'x' })
const catalogue = (seasons: Catalogue['schools'][number]['courses'][number]['seasons'], slug = FEATURED_COURSE): Catalogue => ({
  schools: [
    { slug: 'other', title: 'Other', courses: [{ slug: 'sample', title: 'Sample', seasons: [{ slug: 's', title: 'S', episodes: [ep('z')] }] }] },
    { slug: 'mathematics', title: 'Mathematics', courses: [{ slug, title: 'MATH 101: The essentials', seasons }] },
  ],
})

describe('liveCount', () => {
  it('counts seasons and episodes of the featured course and names its first season and episode', () => {
    const live = liveCount(
      catalogue([
        { slug: 'season-1', title: 'Lists', episodes: [ep('a'), ep('b')] },
        { slug: 'season-2', title: 'Charts', episodes: [ep('c')] },
      ]),
    )
    expect(live).toEqual({
      school: 'mathematics',
      courseTitle: 'MATH 101: The essentials',
      seasons: 2,
      episodes: 3,
      firstSeason: { slug: 'season-1', title: 'Lists' },
      firstEpisode: { slug: 'a', title: 'Title a', lesson: 'x' },
    })
  })

  it('startPath is the lecture address of the first episode', () => {
    const live = liveCount(catalogue([{ slug: 'season-1', title: 'Lists', episodes: [ep('a')] }]))!
    expect(startPath(live)).toBe('/course/mathematics/math-101/a/lecture')
  })

  it('is null when the course is absent', () => {
    expect(liveCount(catalogue([{ slug: 's', title: 'S', episodes: [ep('a')] }], 'not-math'))).toBeNull()
    expect(liveCount({ schools: [] })).toBeNull()
  })

  it('does not count a season with no episode, and starts at the first season that has one', () => {
    const live = liveCount(
      catalogue([
        { slug: 'season-1', title: 'Planned', episodes: [] },
        { slug: 'season-2', title: 'Open', episodes: [ep('a')] },
      ]),
    )
    expect(live?.seasons).toBe(1)
    expect(live?.firstSeason.slug).toBe('season-2')
  })

  it('is null when the course has no episode at all', () => {
    expect(liveCount(catalogue([{ slug: 's', title: 'S', episodes: [] }]))).toBeNull()
  })
})
