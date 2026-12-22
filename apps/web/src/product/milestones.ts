// The six milestones of the board, in the words of the product page (docs/specs/product-page.md, "Where it is going").
// Each name is the start of the board's title without the M and the number; milestones.test.ts reads backlog/milestones
// and fails when one drifts. No dates: a pizza is done when it is done.
export type Milestone = { id: string; name: string; line: string }

export const MILESTONES: Milestone[] = [
  { id: 'm-1', name: 'MATH 101 complete and a pilot launch', line: 'The whole course, with its course card, practice tests and drawn figures, then a pilot for friends and the pilot group. You are standing in it.' },
  { id: 'm-2', name: 'A 12 course path', line: 'Twelve courses in a row, walked first by the founder, with programs, paths and features that help you remember.' },
  { id: 'm-3', name: 'The whole catalogue on the campus', line: 'Every course gets its building here, and a drafting studio writes them.' },
  { id: 'm-4', name: 'The app on every device', line: 'Phones and desktop beside the web. It is built alongside the two before it, not after them.' },
  { id: 'm-5', name: 'Public launch', line: 'The doors open to everyone.' },
  { id: 'm-6', name: 'Shared classes and payments', line: 'Classes you take with other people, and a way to pay.' },
]
