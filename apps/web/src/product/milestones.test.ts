import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MILESTONES } from './milestones'

const DIR = join(import.meta.dirname, '../../../../backlog/milestones/')
const board = () =>
  readdirSync(DIR)
    .filter((f) => /^m-\d+ - .*\.md$/.test(f))
    .sort((a, b) => Number(/^m-(\d+)/.exec(a)![1]) - Number(/^m-(\d+)/.exec(b)![1]))
    .map((f) => {
      const text = readFileSync(join(DIR, f), 'utf8')
      const title = /^title:\s*"(.*)"\s*$/m.exec(text)![1]!
      return { id: /^(m-\d+)/.exec(f)![1]!, title: title.replace(/^M\d+ /, '') }
    })

describe('the milestones on the page', () => {
  it('are six, m-1 to m-6 in order', () => {
    expect(MILESTONES.map((m) => m.id)).toEqual(['m-1', 'm-2', 'm-3', 'm-4', 'm-5', 'm-6'])
  })

  it("each name is a prefix of the board's title without its M and number", () => {
    const titles = board()
    expect(titles.map((t) => t.id)).toEqual(MILESTONES.map((m) => m.id))
    MILESTONES.forEach((m, i) => {
      expect(titles[i]!.title.startsWith(m.name), `${m.id}: "${m.name}" of "${titles[i]!.title}"`).toBe(true)
    })
  })

  it('has a line for each', () => {
    for (const m of MILESTONES) {
      expect(m.name.trim().length, m.id).toBeGreaterThan(0)
      expect(m.line.length, m.id).toBeGreaterThan(10)
    }
  })
})
