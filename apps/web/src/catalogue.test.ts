import { describe, expect, it } from 'vitest'
import { drawnSchools, type Catalogue } from './catalogue'

const school = (slug: string, hidden?: boolean) => ({ slug, title: slug, courses: [], ...(hidden === undefined ? {} : { hidden }) })

describe('drawnSchools', () => {
  it('leaves out each school marked hidden and keeps the others in order', () => {
    const cat: Catalogue = { schools: [school('a'), school('b', true), school('c', false), school('d')] }
    expect(drawnSchools(cat).schools.map((s) => s.slug)).toEqual(['a', 'c', 'd']) // rule: hidden-school-not-drawn
  })

  it('does not change the catalogue it is given', () => {
    const cat: Catalogue = { schools: [school('a', true)] }
    drawnSchools(cat)
    expect(cat.schools).toHaveLength(1)
  })
})
