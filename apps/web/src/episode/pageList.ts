// The pages of an episode, in the order of the "Episode pages" tabs
// (docs/specs/episode-pages.md, "Practice page"). Plain data, so the browser
// suite can read it too. Not the progress parts (progress/parts.ts): a page
// that records progress names its part; the Practice page records none.
import type { Part } from '../progress/merge'

export type PageId = Part | 'practice' | 'formulas' | 'takeaways'

export type PageInfo = { page: PageId; name: string; part: Part | null }

export const PAGES: PageInfo[] = [
  { page: 'lecture', name: 'Lecture', part: 'lecture' },
  { page: 'practice', name: 'Practice', part: null },
  { page: 'handout', name: 'Cheat sheet', part: 'handout' },
  { page: 'deck', name: 'Flash cards', part: 'deck' },
  { page: 'formulas', name: 'Formulas', part: null },
  { page: 'takeaways', name: 'Takeaways', part: null },
]

/** The page an address names by its last part, or undefined for any other. */
export const pageInfo = (id: string | undefined): PageInfo | undefined => PAGES.find((p) => p.page === id)
