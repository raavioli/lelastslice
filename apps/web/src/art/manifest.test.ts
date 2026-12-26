// The art manifest (doc-19 section 4): the fixture parses, and every bad manifest of fixture/cases.json is refused.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseManifest } from './manifest'

const read = (f: string): unknown => JSON.parse(readFileSync(join(process.cwd(), 'src/art/fixture', f), 'utf8'))
const cases = read('cases.json') as { name: string; manifest: unknown }[]

describe('parseManifest', () => {
  it('parses the stand in fixture, our own art', () => {
    const [a, ...rest] = parseManifest(read('manifest.json'))
    expect(rest).toEqual([])
    expect(a).toMatchObject({ id: 'stadium', place: 'stadium', licence: 'own', nonCommercial: false, size: [200, 140], footprint: { w: 20, d: 14 } })
  })

  it('lists the eight bad cases of the spec', () => {
    expect(cases).toHaveLength(8)
  })

  it.each(cases.map((c) => [c.name, c.manifest] as const))('refuses %s', (_name, manifest) => {
    expect(() => parseManifest(manifest)).toThrow()
  })

  it('refuses an Icograms entry without the non commercial flag, by name', () => {
    const c = cases.find((x) => x.name === 'an Icograms entry without the flag')!
    expect(() => parseManifest(c.manifest)).toThrow(/nonCommercial/)
  })

  it('accepts an Icograms entry that carries the flag, source and credit', () => {
    const m = read('manifest.json') as { assets: Record<string, unknown>[] }
    const ic = { ...m.assets[0], licence: 'icograms-basic', nonCommercial: true, source: 'icograms.com designer, test', credit: { name: 'Icograms', href: 'https://icograms.com' } }
    expect(parseManifest({ version: 1, assets: [ic] })[0]!.licence).toBe('icograms-basic')
  })
})
