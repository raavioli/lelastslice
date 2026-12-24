// The words of "What you get" on the product page (docs/specs/product-page.md, "What you get"). Only what exists today:
// the six episode pages and the four items around them. Each shot is a key into SHOTS, not a URL.
import type { PageId } from '../episode/pageList'
import { FEATURED_COURSE, type Live } from './live'

// By page id: a page added to pageList.ts fails the typecheck here until it has its line.
export const EPISODE_LINES: Record<PageId, string> = {
  lecture: 'The story first, on video with captions where the episode has one, then the maths written out with drawn figures and a worked example.',
  practice: 'Questions on the episode. Each answer is checked the moment you give it, and nothing is saved.',
  handout: 'The whole episode in short form, laid out to print.',
  deck: 'Cards to flip through. Mark the ones you know and go round the rest again.',
  formulas: 'Each formula of the episode beside the code that computes it.',
  takeaways: 'The few lines to remember, each naming the part of the lecture it comes from.',
}

export type Around = {
  id: 'test' | 'roadmap' | 'notes' | 'campus'
  name: string
  line: string
  link: string
  to: (live: Live) => string
  shot: string | null
  alt: (live: Live) => string
}

const home = (live: Live) => `/course/${live.school}/${FEATURED_COURSE}`

export const AROUND: Around[] = [
  {
    id: 'test',
    name: 'Tests',
    line: 'A test for each season and a final exam for the course. You get your score when you submit, and every miss links to the lecture that teaches it.',
    link: 'Open the test',
    to: (live) => `${home(live)}/seasons/${live.firstSeason.slug}/test`,
    shot: 'test',
    alt: (live) => `The practice test of ${live.firstSeason.title}, as it looks in the app.`,
  },
  {
    id: 'roadmap',
    name: 'The Roadmap',
    line: 'Every season and every episode of a course in order, showing what is open now and what is still to come.',
    link: 'Open the Roadmap',
    to: home,
    shot: 'roadmap',
    alt: (live) => `The Roadmap of ${live.courseTitle}, as it looks in the app.`,
  },
  {
    id: 'notes',
    name: 'Notes and bookmarks',
    line: 'A notepad for your own notes, and up to eight cheat sheets or card decks bookmarked on your desk. They are kept on this device.',
    link: 'Open your notes',
    to: () => '/notes',
    shot: null,
    alt: () => '',
  },
  {
    id: 'campus',
    name: 'The campus',
    line: 'The home screen is a map. Each school has its own yard on one campus, and whatever you open floats in a window over the map, so a lecture can stay open beside your notes. On a phone a window fills the screen.',
    link: 'Go to the campus',
    to: () => '/',
    shot: 'campus',
    alt: () => 'The campus map, as it looks in the app.',
  },
]
