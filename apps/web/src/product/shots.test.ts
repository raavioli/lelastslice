import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PAGES } from '../episode/pageList'
import { SHOTS, SHOT_SIZE } from './shots'

const read = (rel: string) => readFileSync(join(import.meta.dirname, rel))

describe('the screenshots of the real pages', () => {
  it.each([...PAGES.map((p) => p.page), 'test', 'roadmap', 'campus'])('there is a shot for %s', (id) => {
    expect(SHOTS[id], id).toEqual(expect.any(String))
    expect(SHOTS[id]).not.toBe('')
  })

  it('there is no shot beyond the six pages, the test, the roadmap and the campus', () => {
    expect(Object.keys(SHOTS).sort()).toEqual([...PAGES.map((p) => p.page), 'test', 'roadmap', 'campus'].sort())
  })

  it('every shot has the size the cards give it', () => {
    for (const id of Object.keys(SHOTS)) {
      const png = read(`./shots/${id}.png`)
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], id).toEqual([SHOT_SIZE.width, SHOT_SIZE.height])
    }
  })

  it('the avatar copy equals brand/avatar.svg byte for byte', () => {
    expect(read('./avatar.svg').equals(read('../../../../brand/avatar.svg'))).toBe(true)
  })
})
