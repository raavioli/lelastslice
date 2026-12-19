// The draw of a practice test (docs/specs/practice-tests.md, "The draw").
import type { TestQuestion } from '@lelastslice/course-format/types'
import { describe, expect, it } from 'vitest'
import { draw, TEST_SIZE } from './draw'

const q = (episode: string, n: number): TestQuestion => ({ id: `${episode}-q${n}`, kind: 'number', prompt: `P ${episode} ${n}`, answer: n, tolerance: 0, fact: 'f', episode })
/** A bank with `each` questions for every episode, episode by episode. */
const bank = (episodes: string[], each: number) => episodes.flatMap((e) => Array.from({ length: each }, (_, i) => q(e, i + 1)))
const SIX = ['a', 'b', 'c', 'd', 'e', 'f']
const perEpisode = (drawn: TestQuestion[]) => {
  const count: Record<string, number> = {}
  for (const x of drawn) count[x.episode] = (count[x.episode] ?? 0) + 1
  return count
}

describe('the draw', () => {
  it('holds 20 questions when the bank has more', () => {
    expect(TEST_SIZE).toBe(20)
    expect(draw(bank(SIX, 12), 'seed')).toHaveLength(20)
  })

  it('gives a bank of 20 questions or fewer whole, in the order of the bank', () => {
    const small = bank(['a', 'b'], 3)
    expect(draw(small, 'seed')).toEqual(small)
    const twenty = bank(SIX.slice(0, 4), 5)
    expect(draw(twenty, 'seed')).toEqual(twenty)
  })

  it('draws only questions of the bank, none twice, and shows them in the order of the bank', () => {
    const all = bank(SIX, 12)
    const drawn = draw(all, 'seed')
    expect(new Set(drawn.map((x) => x.id)).size).toBe(drawn.length)
    const at = drawn.map((x) => all.indexOf(x))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((x, y) => x - y))
  })

  it('spreads the questions across every episode: none is left out, and none has two more than another', () => {
    for (const seed of ['one', 'two', 'three', 'four', 'five']) {
      const counts = Object.values(perEpisode(draw(bank(SIX, 12), seed)))
      expect(counts, seed).toHaveLength(6)
      expect(Math.max(...counts) - Math.min(...counts), seed).toBeLessThanOrEqual(1)
    }
  })

  it('takes every question of an episode that runs out, and fills the test from the others', () => {
    const uneven = [...bank(['a'], 2), ...bank(['b', 'c'], 30)]
    const counts = perEpisode(draw(uneven, 'seed'))
    expect(counts).toEqual({ a: 2, b: 9, c: 9 })
  })

  it('is the same test for the same seed, and another test for another seed', () => {
    const all = bank(SIX, 12)
    const ids = (seed: string) => draw(all, seed).map((x) => x.id)
    expect(ids('seed')).toEqual(ids('seed'))
    const others = ['one', 'two', 'three', 'four', 'five'].map(ids)
    expect(others.some((o) => o.join() !== ids('seed').join())).toBe(true)
    // Which episodes get the extra question changes with the seed too, so no episode is always the short one.
    const firstShort = new Set(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'].map((s) => JSON.stringify(perEpisode(draw(all, s)))))
    expect(firstShort.size).toBeGreaterThan(1)
  })

  it('takes a smaller cap, and draws nothing from an empty bank', () => {
    expect(draw(bank(SIX, 12), 'seed', 7)).toHaveLength(7)
    expect(draw([], 'seed')).toEqual([])
  })
})
