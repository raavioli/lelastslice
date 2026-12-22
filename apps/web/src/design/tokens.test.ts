import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import css from './tokens.css?raw'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The font sizes of the rules marked `LLS-163` that are not a text token, with the number of rules checked.
 * A rule is marked by the comment inside its braces or right after its closing brace on the same line.
 */
export function marked(source: string): { rules: number; bad: string[] } {
  const bad: string[] = []
  let rules = 0
  for (const m of source.matchAll(/([^{}]*)\{([^{}]*)\}([ \t]*\/\*\s*LLS-163\s*\*\/)?/g)) {
    const body = m[2] ?? ''
    if (!m[3] && !/\/\*\s*LLS-163\s*\*\//.test(body)) continue
    rules++
    for (const f of body.matchAll(/(?<![-\w])font-size\s*:\s*([^;}]+)/g)) {
      const value = (f[1] ?? '').trim()
      if (!/^(clamp\()?var\(--text-/.test(value)) bad.push(value) // a clamp is held to a token floor
    }
  }
  return { rules, bad }
}
export const unmarkedSizes = (source: string): string[] => marked(source).bad

const REQUIRED = [
  '--paper', '--ink', '--tomato', '--cheese', '--basil', '--olive', '--dough',
  '--font-body', '--font-display', '--font-mono',
  '--space-1', '--space-2', '--space-3', '--space-4', '--space-5',
  '--radius-sm', '--radius-md', '--radius-lg',
  '--stroke', '--stroke-thick',
  '--shadow-paper', '--shadow-lift',
]

describe('design tokens', () => {
  it.each(REQUIRED)('defines %s', (name) => {
    expect(css).toMatch(new RegExp(`^\\s*${name}\\s*:\\s*\\S`, 'm'))
  })

  it('uses the brand kit values for tomato, basil, dough', () => {
    expect(css).toMatch(/--tomato:\s*#C4472F/i)
    expect(css).toMatch(/--basil:\s*#3E7C4F/i)
    expect(css).toMatch(/--dough:\s*#E8C07D/i)
  })

  it('names Patrick Hand and Gochi Hand with fallbacks', () => {
    expect(css).toMatch(/--font-body:[^;]*Patrick Hand[^;]*,[^;]*cursive/)
    expect(css).toMatch(/--font-display:[^;]*Gochi Hand[^;]*,[^;]*cursive/)
  })

  it('defines the five text sizes, the smallest 14 px at a 16 px root', () => {
    const sizes = ['xs', 'sm', 'md', 'lg', 'xl'].map((k) => {
      const m = css.match(new RegExp(`^\\s*--text-${k}\\s*:\\s*([0-9.]+)rem\\s*;`, 'm'))
      expect(m, `--text-${k}`).not.toBeNull()
      return Number(m![1]) * 16
    })
    expect(sizes[0]).toBe(14)
    expect(Math.min(...sizes)).toBe(sizes[0])
  })

  it('defines --tap as 44px', () => {
    expect(css).toMatch(/^\s*--tap\s*:\s*44px\s*;/m)
  })

  // rule: marked-font-size-is-token
  it('the marked-rule checker accepts a token and refuses a raw size', () => {
    expect(unmarkedSizes('.a { font-size: var(--text-sm); /* LLS-163 */ }')).toEqual([])
    expect(unmarkedSizes('.a { font-size: 1rem; /* LLS-163 */ }')).toEqual(['1rem'])
    expect(unmarkedSizes('.a { font-size: 1rem; }')).toEqual([])
    expect(unmarkedSizes('.a { font-size: var(--text-md); /* LLS-163 */ }')).toEqual([])
    // A clamp passes when its floor is a token, and fails when its floor is a raw size.
    expect(unmarkedSizes('.a { font-size: clamp(var(--text-xs), 2.9cqi, 1.1rem); /* LLS-163 */ }')).toEqual([])
    expect(unmarkedSizes('.a { font-size: clamp(0.6rem, 2.9cqi, 1.1rem); /* LLS-163 */ }')).toEqual(['clamp(0.6rem, 2.9cqi, 1.1rem)'])
    // A mark after the closing brace belongs to that rule alone, not to the next one.
    expect(unmarkedSizes('.a { font-size: 1rem; } /* LLS-163 */')).toEqual(['1rem'])
    expect(unmarkedSizes('.a { font-size: var(--text-sm); } /* LLS-163 */\n.b { font-size: 1rem; }')).toEqual([])
    expect(marked('.a { color: red; } /* LLS-163 */\n.b { font-size: 1rem; /* LLS-163 */ }\n.c { font-size: 1rem; }').rules).toBe(2)
  })

  // The check is only worth something while it reads rules: a floor on how many it reads, raised as slices mark more.
  it.each([
    ['windows/windows.css', 26],
    ['episode/episode.css', 8],
  ] as const)('reads at least the marked rules it read before in %s', (file, floor) => {
    expect(marked(readFileSync(join(SRC, file), 'utf8')).rules).toBeGreaterThanOrEqual(floor)
  })

  it.each(['windows/windows.css', 'episode/episode.css'])(
    'every font-size in an LLS-163 rule of %s is a --text- token',
    (file) => {
      expect(unmarkedSizes(readFileSync(join(SRC, file), 'utf8'))).toEqual([])
    },
  )
})
