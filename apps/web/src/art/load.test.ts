// loadArt (doc-19 section 2, "Loading"): the page asks for /art/manifest.json once, before its first render.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadArt } from './load'
import { getArt, setArt } from './store'

const fixture = readFileSync(join(process.cwd(), 'src/art/fixture/manifest.json'), 'utf8')
const reply = (body: string, init: { status?: number; type?: string } = {}) => async () => new Response(body, { status: init.status ?? 200, headers: { 'content-type': init.type ?? 'application/json' } })
const LINE = 'lls-art: no art at /art/; the campus keeps its drawn stadium'

afterEach(() => {
  vi.restoreAllMocks()
  setArt([])
})

describe('loadArt', () => {
  for (const [name, f] of [
    ['a 404 that carries a good manifest', reply(fixture, { status: 404 })],
    ['a good manifest served as HTML (a preview server answers an unknown path with index.html)', reply(fixture, { type: 'text/html' })],
    ['invalid JSON', reply('{ nope')],
    ['a manifest that breaks a rule', reply('{"version":1,"assets":[{"id":"x"}]}')],
    ['a fetch that fails', async () => Promise.reject(new TypeError('offline'))],
    ['no answer within the cap', () => new Promise<Response>(() => {})],
  ] as const) {
    it(`gives no art and says so on ${name}`, async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {})
      expect(await loadArt(f, 20)).toEqual([])
      expect(info.mock.calls).toEqual([[LINE]])
    })
  }

  it('gives the fixture manifest as one asset whose url is /art/<file>, and names it', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const art = await loadArt(reply(fixture))
    expect(art).toHaveLength(1)
    expect(art[0]).toMatchObject({ id: 'stadium', url: '/art/stand-in.svg' })
    expect(String((info.mock.calls[0] as unknown[])[0])).toMatch(/lls-art: .*stadium/)
  })

  it('asks for exactly /art/manifest.json', async () => {
    const f = vi.fn((_url: string) => reply(fixture)())
    await loadArt(f)
    expect(f.mock.calls[0]?.[0]).toBe('/art/manifest.json')
  })

  it('keeps the loaded art in a store that is empty until main.tsx sets it', async () => {
    expect(getArt()).toEqual([])
    setArt(await loadArt(reply(fixture)))
    expect(getArt()).toHaveLength(1)
  })
})
