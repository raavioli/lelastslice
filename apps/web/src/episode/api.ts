// GET /api/courses/:course/episodes/:episode, the one call the episode
// pages make (docs/specs/episode-pages.md, "Content: one endpoint").
import type { Deck, Handout, Lecture } from '@lelastslice/course-format/types'
import { withTimeout } from '../auth/client'
import type { Part } from '../progress/merge'
import type { PageId } from './pageList'

export type { PageId, Part }

export type Named = { slug: string; title: string }
export type Numbered = Named & { number: number }
/** A `needs` link, with the titles and school of the episode it names. */
export type NeedLink = { school: string; course: Named; episode: Named }

export type EpisodeContent = {
  school: Named
  course: Named
  season: Numbered
  episode: Numbered & { lesson: string }
  lecture: Lecture
  handout: Handout
  deck: Deck
  needs: NeedLink[]
}

/** The address of one of an episode's pages. */
export const pageUrl = (school: string, course: string, episode: string, page: PageId) =>
  `/course/${encodeURIComponent(school)}/${encodeURIComponent(course)}/${encodeURIComponent(episode)}/${page}`

/** The episode a figure belongs to, by slug, which places its file. */
export type FigureHome = { course: string; episode: string }

/** The address of a still figure's file (docs/specs/figures.md, "Server"). */
export const figureUrl = (home: FigureHome, file: string) =>
  `/api/courses/${encodeURIComponent(home.course)}/episodes/${encodeURIComponent(home.episode)}/figures/${encodeURIComponent(file)}`

/** The addresses of an episode's video, its captions and its poster (docs/specs/episode-pages.md, "Episode video, served with seeking"). */
export function videoUrls(home: FigureHome): { src: string; captions: string; poster: string } {
  const src = `/api/courses/${encodeURIComponent(home.course)}/episodes/${encodeURIComponent(home.episode)}/video`
  return { src, captions: `${src}/captions`, poster: `${src}/poster` }
}

/**
 * The episode, or null when the server does not know it; rejects on any other failure. The request
 * gives up when no answer starts within REQUEST_TIMEOUT_MS, and the body of an answer that has started
 * gets BODY_TIMEOUT_MS; the caller's signal stops it too.
 */
export async function fetchEpisode(course: string, episode: string, signal?: AbortSignal): Promise<EpisodeContent | null> {
  const url = `/api/courses/${encodeURIComponent(course)}/episodes/${encodeURIComponent(episode)}`
  return withTimeout(async (own, answered) => {
    const res = await fetch(url, { signal: own }) // rule: episode-request-times-out
    answered() // rule: episode-body-gets-the-long-bound
    if (res.status === 404) return null
    if (res.status !== 200) throw new Error(`Episode request failed with status ${res.status}`)
    return (await res.json()) as EpisodeContent
  }, signal)
}
