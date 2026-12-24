import { describe, expect, it } from 'vitest'
import { PAGES } from '../episode/pageList'
import { AROUND, EPISODE_LINES } from './features'
import type { Live } from './live'

const live: Live = {
  school: 'mathematics',
  courseTitle: 'MATH 101: Maths for AI',
  seasons: 1,
  episodes: 1,
  firstSeason: { slug: 'season-1', title: 'Season 1' },
  firstEpisode: { slug: 'a', title: 'Story a', lesson: 'x' },
}

describe('the feature words', () => {
  it('has a line for every page of PAGES', () => {
    for (const p of PAGES) expect(EPISODE_LINES[p.page].length, p.page).toBeGreaterThan(10)
  })

  it('has four items around the episodes, in order', () => {
    expect(AROUND.map((a) => a.id)).toEqual(['test', 'roadmap', 'notes', 'campus'])
    expect(AROUND.filter((a) => a.shot === null).map((a) => a.id)).toEqual(['notes'])
  })

  // LLS-171: the campus is one peninsula, so the line may not say a school is an island (its screenshot shows the peninsula).
  it('describes the campus as one land with a yard for each school, not as islands', () => {
    const line = AROUND.find((a) => a.id === 'campus')!.line
    expect(line).not.toMatch(/island/i)
    expect(line).toContain('Each school has its own yard on one campus')
  })

  it('builds each address from live', () => {
    expect(AROUND.map((a) => a.to(live))).toEqual(['/course/mathematics/math-101/seasons/season-1/test', '/course/mathematics/math-101', '/notes', '/'])
  })
})
