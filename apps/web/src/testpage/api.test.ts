// The addresses of the test pages and the call that fetches a bank (docs/specs/practice-tests.md).
import { afterEach, describe, expect, it, vi } from 'vitest'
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
