// The web tests serve episodes they build themselves (fixture.ts). This pins
// that builder to the server: server/tests/content.rs checks the server's
// answer for the sample course's episode 2 against the same golden file.
import { describe, expect, it } from 'vitest'
import golden from '../../../../server/tests/fixtures/episode-sample-2.golden.json?raw'
import { realEpisode } from './realEpisodes'

describe('the test fixture', () => {
  it('builds exactly what the server answers for an episode', () => {
    expect(realEpisode('sample', 'episode-2')).toEqual(JSON.parse(golden))
  })
})
