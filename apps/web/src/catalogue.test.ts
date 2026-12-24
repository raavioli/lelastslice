import { afterEach, describe, expect, it, vi } from 'vitest'
import { REQUEST_TIMEOUT_MS } from './auth/client'
import { drawnSchools, fetchCatalogue, type Catalogue } from './catalogue'

const school = (slug: string, hidden?: boolean) => ({ slug, title: slug, courses: [], ...(hidden === undefined ? {} : { hidden }) })

describe('drawnSchools', () => {
  it('leaves out each school marked hidden and keeps the others in order', () => {
    const cat: Catalogue = { schools: [school('a'), school('b', true), school('c', false), school('d')] }
    expect(drawnSchools(cat).schools.map((s) => s.slug)).toEqual(['a', 'c', 'd']) // rule: hidden-school-not-drawn
  })

  it('names the courses of each hidden school as undrawn, so a prerequisite of theirs is known and not drawn', () => {
    const hidden = { ...school('b', true), courses: [{ slug: 'x', title: 'x', seasons: [] }, { slug: 'y', title: 'y', seasons: [] }] }
    expect(drawnSchools({ schools: [school('a'), hidden] }).undrawn).toEqual(['x', 'y']) // rule: hidden-course-is-undrawn
    expect(drawnSchools({ schools: [school('a')] }).undrawn).toBeUndefined()
  })

  it('does not change the catalogue it is given', () => {
    const cat: Catalogue = { schools: [school('a', true)] }
    drawnSchools(cat)
    expect(cat.schools).toHaveLength(1)
  })
})

describe('fetchCatalogue on a hung network', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const hungBody = async (_url: string, init?: RequestInit) =>
    new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener('abort', () => c.error(init.signal!.reason)) } }), { status: 200 })
  const hang = (_url: string, init?: RequestInit) =>
    new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))

  for (const [name, mock] of [['request', hang], ['body', hungBody]] as const) {
    it(`gives up on a hung ${name}`, async () => {
      vi.useFakeTimers()
      vi.stubGlobal('fetch', vi.fn(mock))
      let settled = false
      const result = fetchCatalogue().then(
        () => 'resolved',
        (e: Error) => ((settled = true), e.message), // rule: catalogue-request-times-out
      )
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 100)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(200)
      expect(await result).toBe('The server did not answer in time')
    })
  }
})
