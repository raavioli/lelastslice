// Text in a course figure must not inherit an ink stroke: a stroke of 2 px or
// more drawn round letters fills them in and the label reads as a black blob.
// The ink group may stroke shapes; text sits outside it or sets stroke="none".
// A halo is allowed: text that sets paint-order="stroke" itself, so its stroke is
// drawn under the fill as a paper coloured outline.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

const EPISODES = resolve(import.meta.dirname, '../../../courses/math-101/episodes')

type Ink = { stroke: string | null; width: number }

const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)
  return m ? m[1]! : null
}

// Returns the text elements whose inherited or own stroke is 2 px or more.
export function strokedText(svg: string): string[] {
  const bad: string[] = []
  const stack: Ink[] = [{ stroke: null, width: 1 }]
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, closing, name, rest, selfClose] = m
    if (closing) {
      if (stack.length > 1) stack.pop()
      continue
    }
    const parent = stack[stack.length - 1]!
    const stroke = attr(rest!, 'stroke') ?? parent.stroke
    const w = attr(rest!, 'stroke-width')
    const width = w === null ? parent.width : Number.parseFloat(w)
    const halo = (attr(rest!, 'paint-order') ?? '').startsWith('stroke')
    if (name === 'text' && !halo && stroke !== null && stroke !== 'none' && width >= 2) {
      const after = svg.slice(m.index! + m[0].length, m.index! + m[0].length + 60)
      bad.push(after.split('<')[0]!.trim() || '(text)')
    }
    if (!selfClose) stack.push({ stroke, width })
  }
  return bad
}

const files: string[] = []
for (const ep of readdirSync(EPISODES)) {
  const dir = join(EPISODES, ep, 'figures')
  if (!existsSync(dir)) continue
  for (const f of readdirSync(dir)) if (f.endsWith('.svg')) files.push(join(dir, f))
}

describe('figure text carries no stroke of 2 px or more', () => {
  test('finds the figures', () => {
    expect(files.length).toBeGreaterThan(20)
  })

  test('the checker catches an inherited stroke', () => {
    const svg = '<svg><g stroke="#2B2B2B" stroke-width="4"><text x="1" y="1">blob</text></g><text>fine</text></svg>'
    expect(strokedText(svg)).toEqual(['blob'])
    expect(strokedText('<svg><g stroke="#2B2B2B" stroke-width="4"><text stroke="none">ok</text></g></svg>')).toEqual([])
  })

  test.each(files)('%s', (file) => {
    expect(strokedText(readFileSync(file, 'utf8'))).toEqual([])
  })
})
