// The addresses of the test pages and the call that fetches a bank (docs/specs/practice-tests.md).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BODY_TIMEOUT_MS, REQUEST_TIMEOUT_MS } from '../auth/client'
import { fetchTest, testApiUrl, testUrl } from './api'

afterEach(() => vi.unstubAllGlobals())

const BANK = { questions: [{ id: 'q1', kind: 'number', prompt: 'P', answer: 1, tolerance: 0, episode: 'e1', fact: 'f' }] }
const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

describe('the test addresses', () => {
  it('are a season test and a final, with every part escaped', () => {
    expect(testUrl('sample-school', 'sample', 'season-1')).toBe('/course/sample-school/sample/seasons/season-1/test')
    expect(testUrl('sample-school', 'sample', null)).toBe('/course/sample-school/sample/test')
    expect(testUrl('a b', 'c/d', 'e?')).toBe('/course/a%20b/c%2Fd/seasons/e%3F/test')
    expect(testApiUrl('sample', 'season-1')).toBe('/api/courses/sample/seasons/season-1/test')
    expect(testApiUrl('sample', null)).toBe('/api/courses/sample/test')
  })
})

describe('fetchTest', () => {
  it('asks the server for the season test or the final, and gives the bank', async () => {
    answer(BANK)
    expect(await fetchTest('sample', 'season-1')).toEqual(BANK)
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toBe('/api/courses/sample/seasons/season-1/test')
    await fetchTest('sample', null)
    expect(String(vi.mocked(fetch).mock.calls[1]![0])).toBe('/api/courses/sample/test')
  })

  it('gives null for a test the server does not have', async () => {
    answer({ error: 'test' }, 404)
    expect(await fetchTest('sample', 'season-9')).toBeNull()
  })

  it('rejects on any other status, and on an answer that is not a bank of questions', async () => {
    answer({ error: 'boom' }, 500)
    await expect(fetchTest('sample', null)).rejects.toThrow('Test request failed with status 500')
    for (const bad of [null, {}, { questions: [] }, { questions: 'x' }, { questions: [{ id: 'q1' }] }]) {
      answer(bad)
      await expect(fetchTest('sample', null), JSON.stringify(bad)).rejects.toThrow('The test the server sent could not be read')
    }
  })
})

describe('fetchTest on a slow or hung network', () => {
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
    }
  }

  for (const [label, season] of [['a season test', 'season-1'], ['the final', null]] as const) {
    it(`gives up when no answer starts, for ${label}`, () =>
      withClock(async () => {
        vi.stubGlobal('fetch', vi.fn(hang))
        const s = track(fetchTest('sample', season)) // rule: test-request-times-out
        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 100)
        expect(s.settled).toBe(false)
        await vi.advanceTimersByTimeAsync(200)
        expect(s.settled).toBe(true)
        expect(s.error?.name).toBe('TimeoutError')
        expect(s.error?.message).toBe('The server did not answer in time')
      }))

    it(`does not cut a body that takes 12 s, for ${label}`, () =>
      withClock(async () => {
        vi.stubGlobal('fetch', vi.fn(slowBody(BANK, 12000)))
        const s = track(fetchTest('sample', season))
        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
        expect(s.settled).toBe(false) // rule: test-body-gets-the-long-bound
        await vi.advanceTimersByTimeAsync(12100 - REQUEST_TIMEOUT_MS - 100)
        expect(s.settled).toBe(true)
        expect(s.value).toEqual(BANK)
        expect(vi.getTimerCount()).toBe(0)
      }))

    it(`gives up on a body that never ends, for ${label}`, () =>
      withClock(async () => {
        vi.stubGlobal('fetch', vi.fn(slowBody(BANK, null)))
        const s = track(fetchTest('sample', season))
        await vi.advanceTimersByTimeAsync(BODY_TIMEOUT_MS - 100)
        expect(s.settled).toBe(false)
        await vi.advanceTimersByTimeAsync(200)
        expect(s.settled).toBe(true)
        expect(s.error?.name).toBe('TimeoutError')
      }))

    it(`still stops on the caller's abort, before and after it started, for ${label}`, () =>
      withClock(async () => {
        vi.stubGlobal('fetch', vi.fn(hangOrAborted))
        const stop = new AbortController()
        const s = track(fetchTest('sample', season, stop.signal))
        stop.abort(new DOMException('gone', 'AbortError'))
        await vi.advanceTimersByTimeAsync(0)
        expect(s.settled).toBe(true)
        expect(s.error?.name).toBe('AbortError')
        expect(vi.getTimerCount()).toBe(0)

        const early = new AbortController()
        early.abort(new DOMException('gone', 'AbortError'))
        const e = track(fetchTest('sample', season, early.signal))
        await vi.advanceTimersByTimeAsync(0)
        expect(e.settled).toBe(true)
        expect(e.error?.name).toBe('AbortError')
        expect(vi.getTimerCount()).toBe(0)

        vi.stubGlobal('fetch', vi.fn(slowBody(BANK, null)))
        const mid = new AbortController()
        const m = track(fetchTest('sample', season, mid.signal))
        await vi.advanceTimersByTimeAsync(1000)
        expect(m.settled).toBe(false)
        mid.abort(new DOMException('gone', 'AbortError'))
        await vi.advanceTimersByTimeAsync(0)
        expect(m.error?.name).toBe('AbortError')
        expect(vi.getTimerCount()).toBe(0)
      }))
  }
})
