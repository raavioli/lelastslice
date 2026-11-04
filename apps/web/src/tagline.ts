// The footer lines; each visit shows one, picked when the page loads.
export const TAGLINES = [
  'Hard ideas, down to the last slice.',
  'Save room for the last slice.',
  'The last slice is the one that sticks.',
  'Every hard idea, one slice at a time.',
] as const

/** The line for a draw r in [0, 1). */
export function pickTagline(r: number = Math.random()): string {
  return TAGLINES[Math.min(TAGLINES.length - 1, Math.floor(r * TAGLINES.length))]!
}
