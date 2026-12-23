// Which lecture video the Roadmap window shows, and each video's place (docs/specs/episode-pages.md, "Video first
// lecture"). The lecture read as pages has no video of its own: the Episode window publishes the episode's video here,
// and the Roadmap of that course draws the player beside the episode list. A small store read with
// useSyncExternalStore, so both windows see a change at once. It holds no page state: nothing here is stored on disk.
import { useSyncExternalStore } from 'react'

/** The video an open lecture offers: its course and episode (the player's addresses), its title and its length. */
export type PublishedVideo = { course: string; episode: string; title: string; durationSeconds: number }

let published: PublishedVideo | null = null
let watching = false
const listeners = new Set<() => void>()
const tell = () => {
  for (const l of [...listeners]) l()
}

const same = (a: PublishedVideo | null, b: PublishedVideo | null) => a === b || (a !== null && b !== null && a.course === b.course && a.episode === b.episode && a.title === b.title && a.durationSeconds === b.durationSeconds)

export const publishedVideo = (): PublishedVideo | null => published

/** The episode shows its lecture as pages with a video: publish it; null takes it back. The same value is never set twice. */
export function publishVideo(v: PublishedVideo | null): void {
  if (same(published, v)) return // rule: same-video-is-not-set-twice
  // Nobody is left to watch it: the video went, or another episode took its place (a request to watch is for the one shown).
  if (v === null || (published !== null && (published.course !== v.course || published.episode !== v.episode))) watching = false // rule: watch-request-ends-with-its-episode
  published = v
  tell()
}

export function subscribeVideo(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The learner pressed "Watch the video in the Roadmap": the player takes focus once it is in view. */
export function requestWatch(): void {
  if (watching) return
  watching = true
  tell()
}

/** True while a request to watch waits. */
export const watchPending = (): boolean => watching

/** Answers whether a request waited, and clears it. */
export function takeWatch(): boolean {
  const was = watching
  if (was) {
    watching = false
    tell()
  }
  return was
}

const places = new Map<string, number>()

/** The last second watched of the video at `src`, 0 for one not watched. */
export const getPlace = (src: string): number => places.get(src) ?? 0

/** Keeps where a video stopped, so a player that is drawn again (another window, another mode) starts there. */
export function rememberPlace(src: string, seconds: number): void {
  if (Number.isFinite(seconds) && seconds >= 0) places.set(src, seconds)
}

/** For tests. */
export const forgetPlaces = (): void => places.clear()

export const usePublishedVideo = (): PublishedVideo | null => useSyncExternalStore(subscribeVideo, publishedVideo, () => null)
export const useWatchPending = (): boolean => useSyncExternalStore(subscribeVideo, watchPending, () => false)
