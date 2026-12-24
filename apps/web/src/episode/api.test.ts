// fetchEpisode: the answer, null on 404, and the two phase bound (LLS-38,
// docs/specs/episode-pages.md, "Content: one endpoint").
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BODY_TIMEOUT_MS, REQUEST_TIMEOUT_MS } from '../auth/client'
import { fetchEpisode, type EpisodeContent } from './api'

const EPISODE = { episode: { slug: 'e1', title: 'E', number: 1, lesson: 'l' } } as unknown as EpisodeContent
const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

// No answer at all, until the request is aborted.
const hang = (_url: string, init?: RequestInit) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))
// An answer that starts at once, with a body that ends after afterMs, or never; an abort fails the read.
const slowBody = (body: unknown, afterMs: number | null) => (_url: string, init?: RequestInit) =>
  Promise.resolve({
    status: 200,
    json: () =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
        if (afterMs !== null) setTimeout(() => resolve(body), afterMs)
      }),
  })
// Like a real fetch: a signal that is already aborted rejects at once.
const hangOrAborted = (_url: string, init?: RequestInit) =>
  new Promise((_, reject) => {
    if (init?.signal?.aborted) return reject(init.signal.reason)
    init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
  })

const track = <T,>(p: Promise<T>) => {
  const state: { settled: boolean; value?: unknown; error?: { name: string; message: string } } = { settled: false }
  p.then(
    (v) => ((state.settled = true), (state.value = v)),
    (e) => ((state.settled = true), (state.error = e as { name: string; message: string })),
  )
  return state
}
const withClock = async (run: () => Promise<void>) => {
  vi.useFakeTimers()
  try {
    await run()
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('fetchEpisode', () => {
  it('gives the episode, null on 404, and rejects on another status', async () => {
    answer(EPISODE)
    expect(await fetchEpisode('math-101', 'e1')).toEqual(EPISODE)
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toBe('/api/courses/math-101/episodes/e1')
    answer({ error: 'episode' }, 404)
    expect(await fetchEpisode('math-101', 'e9')).toBeNull()
    answer({ error: 'boom' }, 500)
    await expect(fetchEpisode('math-101', 'e1')).rejects.toThrow('Episode request failed with status 500')
  })

  it('gives up when no answer starts', () =>
    withClock(async () => {
      vi.stubGlobal('fetch', vi.fn(hang))
      const s = track(fetchEpisode('math-101', 'e1')) // rule: episode-request-times-out
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 100)
      expect(s.settled).toBe(false)
      await vi.advanceTimersByTimeAsync(200)
      expect(s.settled).toBe(true)
      expect(s.error?.name).toBe('TimeoutError')
      expect(s.error?.message).toBe('The server did not answer in time')
    }))

  it('does not cut a body that takes 12 s', () =>
    withClock(async () => {
      vi.stubGlobal('fetch', vi.fn(slowBody(EPISODE, 12000)))
      const s = track(fetchEpisode('math-101', 'e1'))
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
      expect(s.settled).toBe(false) // rule: episode-body-gets-the-long-bound
      await vi.advanceTimersByTimeAsync(12100 - REQUEST_TIMEOUT_MS - 100)
      expect(s.settled).toBe(true)
      expect(s.value).toEqual(EPISODE)
      expect(vi.getTimerCount()).toBe(0)
    }))

  it('gives up on a body that never ends', () =>
    withClock(async () => {
      vi.stubGlobal('fetch', vi.fn(slowBody(EPISODE, null)))
      const s = track(fetchEpisode('math-101', 'e1'))
      await vi.advanceTimersByTimeAsync(BODY_TIMEOUT_MS - 100)
      expect(s.settled).toBe(false)
      await vi.advanceTimersByTimeAsync(200)
      expect(s.settled).toBe(true)
      expect(s.error?.name).toBe('TimeoutError')
    }))

  it("still stops on the caller's abort, before and after it started", () =>
    withClock(async () => {
      vi.stubGlobal('fetch', vi.fn(hangOrAborted))
      const stop = new AbortController()
      const s = track(fetchEpisode('math-101', 'e1', stop.signal))
      stop.abort(new DOMException('gone', 'AbortError'))
      await vi.advanceTimersByTimeAsync(0)
      expect(s.settled).toBe(true)
      expect(s.error?.name).toBe('AbortError') // rule: caller-abort-is-forwarded
      expect(vi.getTimerCount()).toBe(0)

      const early = new AbortController()
      early.abort(new DOMException('gone', 'AbortError'))
      const e = track(fetchEpisode('math-101', 'e1', early.signal))
      await vi.advanceTimersByTimeAsync(0)
      expect(e.settled).toBe(true)
      expect(e.error?.name).toBe('AbortError')
      expect(vi.getTimerCount()).toBe(0)

      vi.stubGlobal('fetch', vi.fn(slowBody(EPISODE, null)))
      const mid = new AbortController()
      const m = track(fetchEpisode('math-101', 'e1', mid.signal))
      await vi.advanceTimersByTimeAsync(1000)
      expect(m.settled).toBe(false)
      mid.abort(new DOMException('gone', 'AbortError'))
      await vi.advanceTimersByTimeAsync(0)
      expect(m.error?.name).toBe('AbortError')
      expect(vi.getTimerCount()).toBe(0)
    }))
})
