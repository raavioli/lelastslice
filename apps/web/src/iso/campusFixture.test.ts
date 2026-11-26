import { describe, expect, it } from 'vitest'
import { campusCatalogue } from './campusFixture'

// backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Lattice and slots", the slots in use.
describe('the demo campus fixture', () => {
  it('every fixture school has a slot', () => {
    for (const s of campusCatalogue.schools) {
      expect(Number.isInteger(s.slot?.i), s.slug).toBe(true)
      expect(Number.isInteger(s.slot?.j), s.slug).toBe(true)
    }
  })

  it('holds the A4 slots: sample (-1,0), maths (0,1), ai-engineering (0,-1)', () => {
    const by = Object.fromEntries(campusCatalogue.schools.map((s) => [s.slug, s.slot]))
    expect(by).toEqual({ sample: { i: -1, j: 0 }, maths: { i: 0, j: 1 }, 'ai-engineering': { i: 0, j: -1 } })
  })

  it('no two schools share a slot and none is reserved', () => {
    const keys = campusCatalogue.schools.map((s) => `${s.slot?.i},${s.slot?.j}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).not.toContain('0,0')
    expect(keys).not.toContain('1,0')
  })
})
