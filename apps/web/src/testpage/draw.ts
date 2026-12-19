// The draw of a practice test: up to 20 questions of the bank, spread across
// its episodes (docs/specs/practice-tests.md, "The draw"). Pure and seeded.
import type { TestQuestion } from '@lelastslice/course-format/types'
import { shuffled } from '../episode/check'

/** How many questions a test holds, when the bank has that many. */
export const TEST_SIZE = 20

/**
 * The questions of one test: one from each episode in turn, the episodes in a shuffled order, until the test is
 * full or the bank is empty; shown in the order of the bank. The same seed gives the same test.
 */
export function draw(bank: readonly TestQuestion[], seed: string, cap: number = TEST_SIZE): TestQuestion[] {
  if (bank.length <= cap) return [...bank]
  const byEpisode = new Map<string, TestQuestion[]>()
  for (const q of bank) byEpisode.set(q.episode, [...(byEpisode.get(q.episode) ?? []), q])
  // Each episode's questions in a drawn order, and the episodes in a drawn order too: which ones get the extra question changes with the seed.
  const piles = shuffled(`${seed}:episodes`, [...byEpisode.keys()]).map((e) => shuffled(`${seed}:${e}`, byEpisode.get(e)!))
  const picked = new Set<TestQuestion>()
  while (picked.size < cap && piles.some((p) => p.length > 0)) {
    for (const pile of piles) {
      const q = pile.shift()
      if (q && picked.size < cap) picked.add(q) // rule: one-from-each-episode-in-turn
    }
  }
  return bank.filter((q) => picked.has(q))
}
