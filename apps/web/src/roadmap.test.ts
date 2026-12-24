import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Catalogue, Course } from './catalogue'
import { REQUEST_TIMEOUT_MS } from './auth/client'
import { fetchRoadmap, progressSets, roadmapOf, stopState, todayStop, type Roadmap } from './roadmap'

const course: Course = {
  slug: 'maths',
  title: 'Maths',
  seasons: [
    { slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }, { slug: 'e2', title: 'E2', lesson: 'L2' }] },
  ],
}
const ID = 'sci/maths'
const map: Roadmap = {
  seasons: [
    { number: 1, title: 'S1', room: 'the pantry', stops: [
      { number: 1, title: 'E1', lesson: 'L1', episode: 'e1' },
      { number: 2, title: 'E2', lesson: 'L2', episode: 'e2' },
    ] },
    { number: 2, title: 'S2', room: 'the prep table', stops: [{ number: 1, title: 'E3', lesson: 'L3', episode: null }] },
  ],
}

describe('roadmapOf: the map of a course with no roadmap.json', () => {
  test('is its published seasons, every stop open, with no room', () => {
    expect(roadmapOf(course)).toEqual({
      seasons: [{ number: 1, title: 'S1', room: null, stops: [
        { number: 1, title: 'E1', lesson: 'L1', episode: 'e1' },
        { number: 2, title: 'E2', lesson: 'L2', episode: 'e2' },
      ] }],
    })
  })
})

describe('stopState', () => {
  const sets = (done: string[], started: string[]) => ({ done: new Set(done), started: new Set(started) })
  test('a stop with no episode is coming', () => {
    expect(stopState(ID, course, 1, map.seasons[1]!.stops[0]!, sets([], []))).toBe('coming')
  })
  test('a published stop is open, started or done', () => {
    const e1 = map.seasons[0]!.stops[0]!
    expect(stopState(ID, course, 0, e1, sets([], []))).toBe('open')
    expect(stopState(ID, course, 0, e1, sets([], ['sci/maths/s1/e1']))).toBe('started')
    expect(stopState(ID, course, 0, e1, sets(['sci/maths/s1/e1'], ['sci/maths/s1/e1']))).toBe('done')
  })
})

describe("todayStop: today's lesson", () => {
  test('is the first published stop not done, in course order', () => {
    expect(todayStop(ID, course, map, new Set())).toEqual({ season: 0, stop: map.seasons[0]!.stops[0] })
    expect(todayStop(ID, course, map, new Set(['sci/maths/s1/e1']))).toEqual({ season: 0, stop: map.seasons[0]!.stops[1] })
  })
  test('is none once every published stop is done; a stop to come is never it', () => {
    expect(todayStop(ID, course, map, new Set(['sci/maths/s1/e1', 'sci/maths/s1/e2']))).toBeNull()
  })
})

describe('progressSets: the campus view of the progress store', () => {
  const cat: Catalogue = { schools: [{ slug: 'sci', title: 'Science', courses: [course] }] }
  const t = '2026-11-07T10:00:00.000Z'
  test('done needs the lecture and the deck; any part starts an episode', () => {
    const { done, started } = progressSets(cat, {
      'maths/e1': { lectureDoneAt: t, handoutSeenAt: null, deckDoneAt: t },
      'maths/e2': { lectureDoneAt: null, handoutSeenAt: t, deckDoneAt: null },
    })
    expect([...done]).toEqual(['sci/maths/s1/e1'])
    expect([...started].sort()).toEqual(['sci/maths/s1/e1', 'sci/maths/s1/e2'])
  })
  test('the cheat sheet alone does not make an episode done', () => {
    const { done } = progressSets(cat, { 'maths/e1': { lectureDoneAt: t, handoutSeenAt: t, deckDoneAt: null } })
    expect(done.size).toBe(0)
  })
})

describe('fetchRoadmap', () => {
  afterEach(() => vi.unstubAllGlobals())
  test('asks the server for the course by slug', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify(map), { status: 200 }))
    vi.stubGlobal('fetch', f)
    expect(await fetchRoadmap('maths')).toEqual(map)
    expect(f).toHaveBeenCalledWith('/api/courses/maths/roadmap', { signal: expect.any(AbortSignal) })
  })
  test('is null for an answer not shaped like a roadmap, so the course keeps its published seasons', async () => {
    for (const body of [{ schools: [] }, { seasons: 'x' }, { seasons: [{ number: 1, title: 'S', room: null }] }, { seasons: [{ number: 1, title: 'S', room: null, stops: [{ number: 1, title: 'T' }] }] }, null]) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })))
      expect(await fetchRoadmap('maths'), JSON.stringify(body)).toBeNull()
    }
  })

  test('is null when the server does not know the course, and rejects on another failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
    expect(await fetchRoadmap('nope')).toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    await expect(fetchRoadmap('maths')).rejects.toThrow('500')
  })
})

describe('fetchRoadmap on a hung network', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const hungBody = async (_url: string, init?: RequestInit) =>
    new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener('abort', () => c.error(init.signal!.reason)) } }), { status: 200 })
  const hang = (_url: string, init?: RequestInit) =>
    new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))

  for (const [name, mock] of [['request', hang], ['body', hungBody]] as const) {
    test(`gives up on a hung ${name}`, async () => {
      vi.useFakeTimers()
      vi.stubGlobal('fetch', vi.fn(mock))
      let settled = false
      const result = fetchRoadmap('maths').then(
        () => 'resolved',
        (e: Error) => ((settled = true), e.message), // rule: roadmap-request-times-out
      )
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 100)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(200)
      expect(await result).toBe('The server did not answer in time')
    })
  }
})
