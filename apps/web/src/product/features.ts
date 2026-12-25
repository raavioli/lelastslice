// The words of "Inside every lesson" on the product page (docs/specs/product-page.md, "Inside every lesson"). Only what exists
// today: the six episode pages, one short line each, and the four items of the Also line.
import type { PageId } from '../episode/pageList'
import { FEATURED_COURSE, type Live } from './live'

// By page id: a page added to pageList.ts fails the typecheck here until it has its line.
export const EPISODE_LINES: Record<PageId, string> = {
  lecture: 'The story, then the maths, with figures.', // rule: lesson-line-eight-words
  practice: 'Questions, each checked as you answer.',
  handout: 'The whole lesson in short, ready to print.',
  deck: 'Cards to flip until you know them.',
  formulas: 'Each formula beside the code for it.',
  takeaways: 'The few lines to remember.',
}

export type Around = {
  id: 'test' | 'roadmap' | 'notes' | 'campus'
  name: string
  to: (live: Live) => string
}

const home = (live: Live) => `/course/${live.school}/${FEATURED_COURSE}`

export const AROUND: Around[] = [
  {
    id: 'test',
    name: 'Season tests', // rule: around-keeps-name-and-target-only
    to: (live) => `${home(live)}/seasons/${live.firstSeason.slug}/test`,
  },
  {
    id: 'roadmap',
    name: 'The Roadmap',
    to: home,
  },
  {
    id: 'notes',
    name: 'Notes and bookmarks',
    to: () => '/notes',
  },
  {
    id: 'campus',
    name: 'The campus',
    to: () => '/',
  },
]
