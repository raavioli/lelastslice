// @vitest-environment node
// scripts/art-check.mjs (doc-19 sections 1 and 4): the checks that run on the art folder before it is served.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { afterAll, describe, expect, it } from 'vitest'
import { PLACES } from '../iso/placeSpecs'

const FIXTURE = join(process.cwd(), 'src/art/fixture')
const SCRIPT = join(process.cwd(), 'scripts/art-check.mjs')
const made: string[] = []
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })))

// A copy of the fixture folder, with its manifest as given.
function folder(edit?: (m: { assets: Record<string, unknown>[] }) => void, manifest?: unknown): string {
  const d = mkdtempSync(join(tmpdir(), 'lls-art-'))
  made.push(d)
  cpSync(join(FIXTURE, 'stand-in.svg'), join(d, 'stand-in.svg'))
  const m = manifest ?? JSON.parse(readFileSync(join(FIXTURE, 'manifest.json'), 'utf8'))
  if (edit) edit(m as { assets: Record<string, unknown>[] })
  writeFileSync(join(d, 'manifest.json'), JSON.stringify(m))
  return d
}
const run = (dir: string, env: Record<string, string> = {}) => {
  const r = spawnSync('node', [SCRIPT, dir], { encoding: 'utf8', env: { ...process.env, LLS_COMMERCIAL: '', ...env } })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}
const icograms = (m: { assets: Record<string, unknown>[] }) => Object.assign(m.assets[0]!, { licence: 'icograms-basic', nonCommercial: true, source: 'icograms.com designer, test', credit: { name: 'Icograms', href: 'https://icograms.com' } })

// A PNG with only its signature and IHDR, wide by tall pixels.
function png(w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 6, 0, 0, 0], 8)
  const type = Buffer.from('IHDR')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(13)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([type, ihdr])))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), len, type, ihdr, crc])
}

describe('art-check.mjs', () => {
  it('passes the fixture folder and names one asset', () => {
    const r = run(folder())
    expect(r.code).toBe(0)
    expect(r.out).toMatch(/1 asset.*stadium/)
  })

  const cases = JSON.parse(readFileSync(join(FIXTURE, 'cases.json'), 'utf8')) as { name: string; manifest: unknown }[]
  it.each(cases.map((c) => [c.name, c.manifest] as const))('refuses %s', (_n, manifest) => {
    const r = run(folder(undefined, manifest))
    expect([r.code, r.out]).toEqual([1, expect.stringMatching(/^art-check: refused /)])
  })

  it('refuses a copy of the fixture with one byte changed, naming the file', () => {
    const d = folder()
    const f = join(d, 'stand-in.svg')
    writeFileSync(f, readFileSync(f, 'utf8').replace('#d9c9a3', '#d9c9a4'))
    const r = run(d)
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/stand-in\.svg.*sha256/)
  })

  it('refuses a commercial build while an icograms-basic asset remains, and passes one with only our own art', () => {
    const flagged = run(folder(icograms), { LLS_COMMERCIAL: '1' })
    expect(flagged.code).toBe(1)
    expect(flagged.out).toContain('commercial build refused: stadium is licensed icograms-basic')
    expect(run(folder(icograms)).code).toBe(0)
    expect(run(folder(), { LLS_COMMERCIAL: '1' }).code).toBe(0)
  })

  it('refuses an icograms-basic entry without the non commercial flag, and one with an empty source', () => {
    expect(run(folder((m) => Object.assign(icograms(m), { nonCommercial: false }))).out).toMatch(/nonCommercial/)
    expect(run(folder((m) => Object.assign(m.assets[0]!, { source: '' }))).out).toMatch(/source/)
  })

  it('refuses a PNG wider or taller than 800 pixels, and takes one of 800', () => {
    const asset = (w: number, h: number) => (m: { assets: Record<string, unknown>[] }) => {
      const bytes = png(w, h)
      Object.assign(m.assets[0]!, { file: 'x.png', type: 'image/png', sha256: createHash('sha256').update(bytes).digest('hex'), size: [w, h] })
      return bytes
    }
    for (const [w, h, code] of [[801, 560, 1], [800, 801, 1], [800, 560, 0]] as const) {
      const d = folder()
      const m = JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8'))
      writeFileSync(join(d, 'x.png'), asset(w, h)(m))
      writeFileSync(join(d, 'manifest.json'), JSON.stringify(m))
      const r = run(d)
      expect([w, h, r.code], r.out).toEqual([w, h, code])
      if (code === 1) expect(r.out).toMatch(/800/)
    }
  })

  it('refuses an SVG whose viewBox is not the size in the manifest', () => {
    expect(run(folder((m) => Object.assign(m.assets[0]!, { size: [300, 140] }))).code).toBe(1)
  })

  it('reads the same lots as the campus', () => {
    // art-check.mjs has no TypeScript import; it reads placeSpecs.ts as text, so the two cannot drift apart unseen.
    const d = folder((m) => Object.assign(m.assets[0]!, { footprint: { w: PLACES.find((p) => p.id === 'stadium')!.w + 0.5, d: 14.35 } }))
    expect(run(d).out).toMatch(/larger than the lot/)
  })
})
