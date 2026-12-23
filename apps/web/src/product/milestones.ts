// The six milestones of the board, in the words of the product page (docs/specs/product-page.md, "Section 5: What is coming").
// Each name is the start of the board's title without the M and the number; milestones.test.ts reads backlog/milestones
// and fails when one drifts. No dates: a pizza is done when it is done.
export type Milestone = { id: string; name: string; line: string }

export const MILESTONES: Milestone[] = [
  { id: 'm-1', name: 'MATH 101 complete and a pilot launch', line: 'The whole first course, then a pilot for friends. You are in it now.' },
  { id: 'm-2', name: 'A 12 course path', line: 'Twelve courses in a row, with features that help you remember what you learned.' },
  { id: 'm-3', name: 'The whole catalogue on the campus', line: 'Every course gets its own building on the map.' },
  { id: 'm-4', name: 'The app on every device', line: 'Apps for phones and desktop, beside the web.' },
  { id: 'm-5', name: 'Public launch', line: 'Open to everyone.' },
  { id: 'm-6', name: 'Shared classes and payments', line: 'Classes you take with other people, and a way to pay.' },
]
