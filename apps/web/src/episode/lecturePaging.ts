// The lecture read as pages (docs/specs/episode-pages.md, "Lecture page"): plain functions for a beat's address,
// a turn, the arrow keys and a swipe, so the rules can be tested without a browser.

/** A beat's address: its title in lower case with dashes, such as "the-trick". */
export const beatSlug = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** The beat a `#` part names, by the titles in their order on screen; null for nothing, or a name that is none of them. */
export function beatOfHash(hash: string, titles: readonly string[]): number | null {
  if (hash === '' || hash === '#') return null // a title with no letters has an empty slug: that is no address
  const i = titles.findIndex((t) => `#${beatSlug(t)}` === hash)
  return i < 0 ? null : i
}

/** The beat being read in a scroll: the first whose bottom is below the top of the window, else the last. */
export function firstBelow(bottoms: readonly number[], top: number): number {
  const i = bottoms.findIndex((b) => b > top)
  return i < 0 ? Math.max(0, bottoms.length - 1) : i // rule: reading-place-is-never-lost
}

/** The page after a turn of `dir`, never past either end. */
export const turn = (at: number, dir: 1 | -1, count: number): number => Math.max(0, Math.min(count - 1, Math.max(0, at + dir))) // rule: turn-stops-at-the-ends

/** What keeps its own arrow keys: text fields, the video, code, formulas, plot handles' tip and a larger figure. */
export const KEY_SKIP = 'input, textarea, select, video, pre, .formula, .plot-tip, .figure-large'

type KeyLike = { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; defaultPrevented: boolean; target: EventTarget | null }

/**
 * +1 for the right arrow and -1 for the left, only when the key started inside `scope` (the lecture's own window;
 * with none, anywhere), no modifier is held, nothing has taken the key already, and its owner is not a thing that
 * uses arrows itself.
 */
export function keyTurn(e: KeyLike, scope: Element | null = null): -1 | 0 | 1 {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return 0
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return 0 // rule: arrows-stay-with-their-owner
  const t = e.target
  if (!(t instanceof Element)) return 0
  if (scope && !scope.contains(t)) return 0
  if (t.closest(KEY_SKIP)) return 0
  return e.key === 'ArrowRight' ? 1 : -1
}

/** A swipe that starts here keeps its own meaning: code and formulas scroll sideways, figures and video have gestures. */
export const SWIPE_SKIP = 'pre, .formula, .figure, video'
export const SWIPE_MIN_PX = 60
export const SWIPE_MAX_MS = 800

export type SwipeStart = { x: number; y: number; t: number; fingers: number; target: EventTarget | null }

/** +1 (forward) for a swipe left and -1 for a swipe right: one finger, 60 px or more sideways, at least twice as far sideways as up or down, under 800 ms, and not begun on code, a formula, a figure or the video. */
export function swipeTurn(from: SwipeStart, to: { x: number; y: number; t: number }): -1 | 0 | 1 {
  if (from.fingers !== 1) return 0
  if (!(from.target instanceof Element) || from.target.closest(SWIPE_SKIP)) return 0
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (to.t - from.t >= SWIPE_MAX_MS) return 0
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < 2 * Math.abs(dy)) return 0 // rule: swipe-turns-one-page
  return dx < 0 ? 1 : -1
}
