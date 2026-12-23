import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLACES } from '../../iso/placeSpecs'
import { PLACE_ART_FILES } from './files'
import { artSize, PLACE_ART_BOX, placeArt } from './index'

// The web image copies only apps/web and packages/course-format, so each picture of a closed place is a byte copy of
// its source in brand/illustrations/kit/ (docs/specs/classroom.md, "The closed places").
const here = (rel: string) => readFileSync(join(import.meta.dirname, rel))
const KIT = '../../../../../brand/illustrations/kit/'

describe('the pictures of the closed places', () => {
  it.each(PLACE_ART_FILES)('the copy of %s equals its source in brand/illustrations/kit byte for byte', (file) => {
    expect(here(file).equals(here(KIT + file))).toBe(true) // rule: place-art-is-a-byte-copy
  })

  it('every closed place names a picture that is copied here', () => {
    const named = PLACES.flatMap((p) => (p.picture ? [`${p.picture}.svg`] : []))
    expect(named.sort()).toEqual(['olive.svg', 'oven.svg', 'pantry-ledger.svg', 'pizza-margherita-family.svg', 'tally-board.svg'])
    for (const n of named) expect(PLACE_ART_FILES).toContain(n)
  })

  it('every picture of the list has its address in placeArt, under its kit name, and no other key is there', () => {
    const names = PLACE_ART_FILES.map((f) => f.replace(/\.svg$/, ''))
    expect(Object.keys(placeArt).sort()).toEqual([...names].sort()) // rule: place-art-map-holds-the-list
    for (const n of names) expect(placeArt[n], n).toBeTruthy()
  })

  it.each(PLACE_ART_FILES)('the box of %s in PLACE_ART_BOX is its viewBox, so a picture is given its own ratio', (file) => {
    const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(here(file).toString('utf8'))
    expect(vb, `${file} has a viewBox from 0 0`).not.toBeNull()
    expect(PLACE_ART_BOX[file.replace(/\.svg$/, '')]).toEqual([Number(vb![1]), Number(vb![2])]) // rule: place-art-size-follows-viewbox
  })

  it('gives a width and the height that keeps the ratio of the picture', () => {
    expect(artSize('olive', 128)).toEqual({ width: 128, height: 93 }) // 110 by 80
    expect(artSize('order-ticket', 144)).toEqual({ width: 144, height: 203 }) // 170 by 240
  })

  it('draws every picture through an img address only, never inlined, so the ids inside the files (t, d, lls-ink) cannot meet in one document', () => {
    const walk = (dir: string): string[] => readdirSync(join(import.meta.dirname, '..', '..', dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
    const sources = walk('.').filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f))
    expect(sources.length).toBeGreaterThan(20)
    for (const f of sources) {
      const code = readFileSync(join(import.meta.dirname, '..', '..', f), 'utf8')
      expect(/place-art[^'"\n]*\.svg\?(raw|inline|react)|\.svg\?(raw|inline|react)/.test(code), `${f} does not inline an svg`).toBe(false) // rule: place-art-only-through-img
    }
  })

  it('the folder holds exactly the pictures of the list: no stray .svg, and none missing', () => {
    const onDisk = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.svg')).sort()
    expect(onDisk).toEqual([...PLACE_ART_FILES].sort()) // rule: place-art-folder-holds-only-the-list
  })
})
