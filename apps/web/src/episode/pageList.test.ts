import { describe, expect, expectTypeOf, it } from 'vitest'
import type { Part } from '../progress/merge'
import { PARTS } from '../progress/parts'
import { PAGES, pageInfo, type PageId } from './pageList'

// The pages of an episode are not its progress parts (docs/specs/episode-pages.md, "Practice page"): the Practice
// page is a tab and an address, and it records nothing, so it is a page with no part.
describe('the page list', () => {
  it('names the tabs in order: Lecture, Practice, Cheat sheet, Flash cards, Formulas, Takeaways', () => {
    expect(PAGES.map((p) => [p.page, p.name])).toEqual([
      ['lecture', 'Lecture'],
      ['practice', 'Practice'],
      ['handout', 'Cheat sheet'],
      ['deck', 'Flash cards'],
      ['formulas', 'Formulas'],
      ['takeaways', 'Takeaways'],
    ])
  })

  it('holds every progress part once, by the name the Roadmap gives it, and nothing else that records progress', () => {
    const parts = PAGES.flatMap((p) => (p.part === null ? [] : [{ page: p.page, part: p.part, name: p.name }]))
    expect(parts).toEqual(PARTS.map((p) => ({ page: p.part, part: p.part, name: p.name })))
  })

  it('gives the Practice page no part, so it has no mark and writes no progress', () => {
    expect(pageInfo('practice')).toEqual({ page: 'practice', name: 'Practice', part: null })
  })

  it('gives the Formulas and Takeaways pages no part, so they have no mark and write no progress', () => {
    expect(pageInfo('formulas')).toEqual({ page: 'formulas', name: 'Formulas', part: null })
    expect(pageInfo('takeaways')).toEqual({ page: 'takeaways', name: 'Takeaways', part: null })
  })

  it('knows no other page', () => {
    for (const id of ['quiz', '', 'Practice', undefined]) expect(pageInfo(id), String(id)).toBeUndefined()
  })

  it('keeps practice out of the progress Part type, which stays lecture, handout and deck', () => {
    // Checked by the typecheck, which reads every test file: adding 'practice' to Part fails it here.
    expectTypeOf<'practice'>().not.toExtend<Part>()
    expectTypeOf<Part>().toEqualTypeOf<'lecture' | 'handout' | 'deck'>()
    expectTypeOf<PageId>().toEqualTypeOf<Part | 'practice' | 'formulas' | 'takeaways'>()
  })
})
