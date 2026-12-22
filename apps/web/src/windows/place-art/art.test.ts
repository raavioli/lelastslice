import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLACES } from '../../iso/placeSpecs'
import { PLACE_ART_FILES } from './files'

// The web image copies only apps/web and packages/course-format, so each picture of a closed place is a byte copy of
// its source in brand/illustrations/kit/ (docs/specs/classroom.md, "The closed places").
const here = (rel: string) => readFileSync(join(import.meta.dirname, rel))
const KIT = '../../../../../brand/illustrations/kit/'

describe('the pictures of the closed places', () => {
  it.each(PLACE_ART_FILES)('the copy of %s equals its source in brand/illustrations/kit byte for byte', (file) => {
    expect(here(file).equals(here(KIT + file))).toBe(true) // rule: place-art-is-a-byte-copy
  })

  it('every closed place names a picture that is copied here, and the folder holds no other', () => {
    const named = PLACES.flatMap((p) => (p.picture ? [`${p.picture}.svg`] : []))
    expect(named.sort()).toEqual(['olive.svg', 'oven.svg', 'pantry-ledger.svg', 'pizza-margherita-family.svg', 'tally-board.svg'])
    for (const n of named) expect(PLACE_ART_FILES).toContain(n)
  })
})
