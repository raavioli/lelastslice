import { describe, expect, it } from 'vitest'
import { PAGES } from '../episode/pageList'
import { AROUND, EPISODE_LINES } from './features'
import type { Live } from './live'

const live: Live = {
  school: 'mathematics',
  seasons: 1,
  episodes: 1,
  firstSeason: { slug: 'season-1', title: 'Season 1' },
  firstEpisode: { slug: 'a', title: 'Story a', lesson: 'x' },
}

describe('the feature words', () => {
  it('has a short line for every page of PAGES: at least 3 and at most 8 words', () => {
    for (const p of PAGES) {
      const words = EPISODE_LINES[p.page].trim().split(/\s+/).length
      expect(words, p.page).toBeGreaterThanOrEqual(3)
      expect(words, p.page).toBeLessThanOrEqual(8) // rule: lesson-line-eight-words
    }
  })

  it('says each page in the words of the spec', () => {
    expect(EPISODE_LINES).toEqual({
      lecture: 'The story, then the maths, with figures.',
      practice: 'Questions, each checked as you answer.',
      handout: 'The whole lesson in short, ready to print.',
      deck: 'Cards to flip until you know them.',
      formulas: 'Each formula beside the code for it.',
      takeaways: 'The few lines to remember.',
    })
  })

  it('has four items around the episodes, in order, named as the Also line names them, with no prose line', () => {
    expect(AROUND.map((a) => a.id)).toEqual(['test', 'roadmap', 'notes', 'campus'])
    expect(AROUND.map((a) => a.name)).toEqual(['Season tests', 'The Roadmap', 'Notes and bookmarks', 'The campus'])
    // The page shows a name and a link target only: no line, link text, shot or alt text is kept.
    for (const a of AROUND) expect(Object.keys(a).sort(), a.id).toEqual(['id', 'name', 'to'])
  })

  it('builds each address from live', () => {
    expect(AROUND.map((a) => a.to(live))).toEqual(['/course/mathematics/math-101/seasons/season-1/test', '/course/mathematics/math-101', '/notes', '/'])
  })
})
