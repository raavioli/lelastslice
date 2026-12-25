import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { curriculum } from './curriculum'
import type { PlanSchool } from './plan'
import { planView } from './planView'

const ep = (slug: string) => ({ slug, title: `Story ${slug}`, lesson: `Lesson ${slug}` })
const plan: PlanSchool[] = [
  { code: 'MATH', title: 'Mathematics', purpose: 'the maths', courses: [{ code: 'MATH 101', title: 'Maths for AI' }, { code: 'MATH 201', title: 'Linear algebra' }, { code: 'MATH 202', title: 'Calculus' }] },
  { code: 'ML', title: 'Machine Learning', purpose: 'learning', courses: [{ code: 'ML 101', title: 'Foundations' }] },
]
const catalogue = (extra: Catalogue['schools'] = []): Catalogue => ({
  schools: [
    {
      slug: 'mathematics',
      title: 'Mathematics',
      courses: [
        { slug: 'essential-maths', title: 'Essential Maths and Stats', seasons: [{ slug: 's1', title: 'S1', episodes: [ep('e1')] }] },
        { slug: 'math-101', title: 'MATH 101: Maths for AI', seasons: [{ slug: 'season-1', title: 'Season 1', episodes: [ep('a'), ep('b')] }] },
      ],
    },
    ...extra,
  ],
})
const view = (cat: Catalogue, started: string[] = [], roadmaps = {}) => planView(plan, started, curriculum(cat, roadmaps))
const tile = (blocks: ReturnType<typeof view>, code: string) => blocks.flatMap((b) => b.tiles).find((t) => t.code === code)!

describe('planView', () => {
  it('links a live course to its Roadmap with its counts', () => {
    const t = tile(view(catalogue()), 'MATH 101')
    expect(t).toMatchObject({ state: 'live', to: '/course/mathematics/math-101', live: 2, total: 2, title: 'Maths for AI' })
  })

  it('counts a course with a stop to come as some of its episodes live', () => {
    const roadmaps = { 'mathematics/math-101': { seasons: [{ number: 1, title: 'S', room: null, stops: [{ number: 1, title: 'a', lesson: 'x', episode: 'a' }, { number: 2, title: 'b', lesson: 'y', episode: null }] }] } }
    expect(tile(view(catalogue(), [], roadmaps), 'MATH 101')).toMatchObject({ live: 1, total: 2 })
  })

  it('marks a started code as started, with no link', () => {
    const t = tile(view(catalogue(), ['MATH 201']), 'MATH 201')
    expect(t).toMatchObject({ state: 'started', to: null })
  })

  it('marks the rest planned, with no link', () => {
    const blocks = view(catalogue(), ['MATH 201'])
    expect(tile(blocks, 'MATH 202')).toMatchObject({ state: 'planned', to: null })
    expect(tile(blocks, 'ML 101')).toMatchObject({ state: 'planned', to: null })
  })

  it('lets live beat started', () => {
    expect(tile(view(catalogue(), ['MATH 101']), 'MATH 101').state).toBe('live') // rule: plan-live-beats-started
  })

  it('does not make a course live when every stop of its roadmap is still to come', () => {
    const idle = { seasons: [{ number: 1, title: 'S', room: null, stops: [{ number: 1, title: 'x', lesson: 'y', episode: null }] }] }
    const cat = catalogue()
    cat.schools[0]!.courses.push({ slug: 'linear-algebra', title: 'MATH 201: Linear algebra', seasons: [{ slug: 's1', title: 'S1', episodes: [] }] })
    const roadmaps = { 'mathematics/linear-algebra': idle }
    expect(tile(view(cat, [], roadmaps), 'MATH 201')).toMatchObject({ state: 'planned', to: null, live: 0 }) // rule: plan-zero-live-not-live
    expect(tile(view(cat, ['MATH 201'], roadmaps), 'MATH 201')).toMatchObject({ state: 'started', to: null })
    expect(view(cat, [], roadmaps)[0]!.tiles.filter((t) => t.code === null)).toHaveLength(1) // only Essential Maths and Stats is outside the plan
  })

  it('keeps the plan order and every plan course', () => {
    const blocks = view(catalogue())
    expect(blocks.map((b) => b.title)).toEqual(['Mathematics', 'Machine Learning'])
    expect(blocks[0]!.tiles.filter((t) => t.code).map((t) => t.code)).toEqual(['MATH 101', 'MATH 201', 'MATH 202'])
    expect(blocks[0]!.purpose).toBe('the maths')
  })

  it('puts a live course outside the plan last in the school its catalogue school names, with no code', () => {
    const blocks = view(catalogue())
    const last = blocks[0]!.tiles.at(-1)! // rule: plan-extra-last-in-school
    expect(last).toMatchObject({ code: null, title: 'Essential Maths and Stats', state: 'live', to: '/course/mathematics/essential-maths', live: 1, total: 1 })
  })

  it('gives a live course in a school the plan lacks its own block after the others', () => {
    const blocks = view(catalogue([{ slug: 'other', title: 'Other', courses: [{ slug: 'oc', title: 'Other course', seasons: [{ slug: 's', title: 'S', episodes: [ep('o')] }] }] }]))
    expect(blocks.map((b) => b.title)).toEqual(['Mathematics', 'Machine Learning', 'Other'])
    expect(blocks[2]).toMatchObject({ purpose: null })
    expect(blocks[2]!.tiles).toHaveLength(1)
    expect(blocks[2]!.tiles[0]).toMatchObject({ code: null, state: 'live' })
  })

  it('never shows the Sample course', () => {
    const sample = { slug: 'sample-school', title: 'Sample School', courses: [{ slug: 'sample', title: 'Sample', seasons: [{ slug: 's', title: 'S', episodes: [ep('z')] }] }] }
    const blocks = view(catalogue([sample]))
    expect(JSON.stringify(blocks)).not.toMatch(/sample/i)
    expect(blocks).toHaveLength(2)
  })

  it('draws every course planned when nothing is live', () => {
    const blocks = view({ schools: [] })
    expect(blocks.flatMap((b) => b.tiles).every((t) => t.state === 'planned')).toBe(true)
    expect(blocks.flatMap((b) => b.tiles)).toHaveLength(4)
  })
})
