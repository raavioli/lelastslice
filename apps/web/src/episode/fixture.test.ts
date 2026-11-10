// The web tests serve episodes they build themselves (fixture.ts). This pins
// that builder to the server: server/tests/content.rs checks the server's
// answer for the sample course's episode 2 against the same golden file.
import { describe, expect, it } from 'vitest'
import golden from '../../../../server/tests/fixtures/episode-sample-2.golden.json?raw'
import roadmapGolden from '../../../../server/tests/fixtures/roadmap-essential-maths.golden.json?raw'
import { composeRoadmap, type CourseFiles } from './fixture'
import { realEpisode, realRoadmap } from './realEpisodes'

describe('the test fixture', () => {
  it('builds exactly what the server answers for an episode', () => {
    expect(realEpisode('sample', 'episode-2')).toEqual(JSON.parse(golden))
  })

  it('builds exactly what the server answers for a roadmap (server/tests/roadmap.rs pins the same file)', () => {
    expect(realRoadmap('essential-maths')).toEqual(JSON.parse(roadmapGolden))
  })

  it('builds a course with no roadmap.json from its published seasons, as the server does', () => {
    const map = realRoadmap('sample')!
    expect(map.seasons.every((s) => s.room === null && s.stops.every((x) => x.episode !== null))).toBe(true)
  })

  it('refuses a roadmap that leaves out, moves or reorders a published episode, as the server refuses the load', () => {
    const course = { formatVersion: 1, slug: 'c', title: 'C', school: 's', prerequisites: [], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1', sources: [] }] }] }
    const files = (stops: unknown[]): CourseFiles => ({ campus: { formatVersion: 1, schools: [] }, courses: [course], episode: () => { throw new Error('unused') }, roadmap: () => ({ formatVersion: 1, seasons: [{ title: 'S1', room: 'r', stops }] }) as never })
    expect(composeRoadmap(files([{ episode: 'e1' }]), 'c')!.seasons[0]!.stops[0]!.episode).toBe('e1')
    for (const stops of [[{ title: 'T', lesson: 'L' }], [{ title: 'T', lesson: 'L' }, { episode: 'e1' }], [{ episode: 'e9' }]]) {
      expect(() => composeRoadmap(files(stops), 'c'), JSON.stringify(stops)).toThrow()
    }
  })
})
