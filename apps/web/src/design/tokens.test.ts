import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import css from './tokens.css?raw'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The font sizes of the rules marked `LLS-163` that are not a text token, with the number of rules checked.
 * A rule is marked by the comment inside its braces (before or after a rule nested in it) or right after its closing
 * brace on the same line; a mark after a nested rule's closing brace is that rule's alone.
 */
export function marked(source: string): { rules: number; bad: string[]; colours: string[] } {
  const bad: string[] = []
  const colours: string[] = []
  let rules = 0
  // A tree of blocks: each keeps its own declarations (a nested block's text is not part of its parent's), so a marked
  // @media rule covers the rules inside it, and a mark inside an inner rule covers that rule alone.
  type Block = { text: string; marked: boolean }
  const root: Block = { text: '', marked: false }
  const stack: Block[] = [root]
  const all: Array<{ block: Block }> = []
  let seg = ''
  const MARK = /\/\*\s*LLS-163\s*\*\//
  // A comment that is not the mark is blanked, so a brace or a word inside it is not read as CSS.
  source = source.replace(/\/\*[\s\S]*?\*\//g, (c) => (MARK.test(c) ? c : ' '))
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!
    const top = stack[stack.length - 1]!
    if (ch === '{') {
      // A mark inside a block, before a rule nested in it, marks that block; the root is never marked.
      if (top !== root && MARK.test(seg)) top.marked = true
      stack.push({ text: '', marked: false })
      seg = ''
    } else if (ch === '}') {
      top.text += seg
      seg = ''
      stack.pop()
      const parent = stack[stack.length - 1]
      if (!parent) break // an unbalanced close brace ends the read
      // A mark right after the close brace is this rule's, and is read past, so it never marks the block around it.
      const after = /^[ \t]*\/\*\s*LLS-163\s*\*\//.exec(source.slice(i + 1))
      top.marked = top.marked || MARK.test(top.text) || after !== null
      if (after) i += after[0].length
      all.push({ block: top })
      ;(top as Block & { parent?: Block }).parent = parent
    } else if (ch === ';') {
      top.text += seg + ';'
      seg = ''
    } else seg += ch
  }
  // A block is read when it, or any block around it, is marked.
  const parentOf = (b: Block) => (b as Block & { parent?: Block }).parent
  const isMarked = (b: Block | undefined): boolean => (b ? b.marked || isMarked(parentOf(b)) : false)
  for (const { block } of all) {
    if (block.marked) rules++
    if (!isMarked(block)) continue
    const body = block.text
    for (const f of body.matchAll(/(?<![-\w])font-size\s*:\s*([^;}]+)/gi)) {
      const value = (f[1] ?? '').trim()
      if (!/^(clamp\()?var\(--text-/.test(value)) bad.push(value) // a clamp is held to a token floor
    }
    // A colour is a token, or a mix of tokens (color-mix); never a literal one.
    for (const c of body.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^)]*\)/gi)) colours.push(c[0]) // rule: marked-colour-is-token
    // Nor a named colour in a property that holds a colour. A token's own name is taken out first; its fallback stays, so var(--x, white) is read.
    for (const d of body.matchAll(/(?<![-\w])(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|fill|stroke|text-shadow|box-shadow)\s*:\s*([^;}]+)/gi)) {
      const value = (d[1] ?? '').replace(/var\(\s*--[\w-]+\s*(?:,|\))/g, ' ')
      for (const n of value.matchAll(new RegExp(`(?<![-\\w])(?:${NAMED})(?![-\\w])`, 'gi'))) colours.push(n[0])
    }
  }
  return { rules, bad, colours }
}
// The named colours of CSS a rule could use in place of a token; `transparent`, `currentColor` and the keywords are not colours of their own.
const NAMED = 'white|black|red|green|blue|gray|grey|silver|yellow|orange|purple|pink|brown|navy|teal|maroon|lime|aqua|fuchsia|gold|ivory|beige|tan|salmon|tomato|crimson|coral|khaki|cyan|magenta|indigo|violet|olive|plum|wheat|linen|snow|lavender|turquoise'
export const unmarkedSizes = (source: string): string[] => marked(source).bad
export const rawColours = (source: string): string[] => marked(source).colours

const STYLES_FLOOR = 2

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

  // rule: tray-room-holds-a-chip
  it('keeps the room of the tray at least one tap tall, so the first visit note stands wholly above a chip', () => {
    const m = css.match(/^\s*--tray-height\s*:\s*([0-9.]+)rem\s*;/m)
    expect(m, '--tray-height in rem').not.toBeNull()
    expect(Number(m![1]) * 16).toBeGreaterThanOrEqual(44)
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
    // A mark inside a block, before a rule nested in it, marks that block, so the nested rule is read.
    expect(unmarkedSizes('@media (max-width: 640px) { /* LLS-163 */ .a { font-size: 1rem; } }')).toEqual(['1rem'])
    expect(unmarkedSizes('.a { color: var(--ink); /* LLS-163 */ .b { font-size: 1rem; } }')).toEqual(['1rem'])
    // A mark after a nested rule's close brace belongs to that rule alone, not to the block around it.
    expect(unmarkedSizes('@media (x) { .a { font-size: var(--text-sm); } /* LLS-163 */ .b { font-size: 1rem; } }')).toEqual([])
    expect(marked('.a { color: red; } /* LLS-163 */\n.b { font-size: 1rem; /* LLS-163 */ }\n.c { font-size: 1rem; }').rules).toBe(2)
    // A marked @media rule is read, whether the mark follows the inner brace, the outer brace or sits inside the inner rule.
    expect(unmarkedSizes('@media (max-width: 640px) { .a { font-size: 1rem; } } /* LLS-163 */')).toEqual(['1rem'])
    expect(unmarkedSizes('@media (max-width: 640px) { .a { font-size: 1rem; } /* LLS-163 */ }')).toEqual(['1rem'])
    expect(unmarkedSizes('@media (max-width: 640px) {\n  .a { font-size: 1rem; /* LLS-163 */ }\n  .b { font-size: 2rem; }\n}')).toEqual(['1rem'])
    expect(marked('@media (x) { .a { color: red; } } /* LLS-163 */').rules).toBe(1)
    // The property name in capitals is still a font size.
    expect(unmarkedSizes('.a { FONT-SIZE: 1rem; /* LLS-163 */ }')).toEqual(['1rem'])
  })

  it('the marked-rule checker refuses a literal colour and accepts a token or a mix of tokens', () => {
    expect(rawColours('.a { color: var(--ink); /* LLS-163 */ }')).toEqual([])
    expect(rawColours('.a { background: color-mix(in srgb, var(--ink) 30%, transparent); /* LLS-163 */ }')).toEqual([])
    expect(rawColours('.a { background: linear-gradient(to left, rgb(43 43 43 / 0.3), transparent); } /* LLS-163 */')).toEqual(['rgb(43 43 43 / 0.3)'])
    expect(rawColours('.a { color: #2b2b2b; /* LLS-163 */ }')).toEqual(['#2b2b2b'])
    expect(rawColours('.a { color: hsl(0 0% 17%); /* LLS-163 */ }')).toEqual(['hsl(0 0% 17%)'])
    expect(rawColours('.a { color: #2b2b2b; }')).toEqual([]) // a rule that is not marked is not read
    // The functions in capitals, and a named colour in a property that holds one; a token whose name is a colour (--olive) is not a literal.
    expect(rawColours('.a { color: RGB(0 0 0); /* LLS-163 */ }')).toEqual(['RGB(0 0 0)'])
    expect(rawColours('.a { background: white; /* LLS-163 */ }')).toEqual(['white'])
    expect(rawColours('.a { border: 2px solid Black; /* LLS-163 */ }')).toEqual(['Black'])
    expect(rawColours('@media (x) { .a { color: #fff; } } /* LLS-163 */')).toEqual(['#fff'])
    // A fallback inside var() is read: var(--x, white) is a literal colour when the token is missing.
    expect(rawColours('.a { color: var(--x, white); /* LLS-163 */ }')).toEqual(['white'])
    expect(rawColours('.a { color: var(--olive); background: var(--paper, var(--tomato)); /* LLS-163 */ }')).toEqual([])
    expect(rawColours('.a { color: var(--olive); background: var(--tomato) transparent; border-color: currentColor; /* LLS-163 */ }')).toEqual([])
    // The property name in capitals still holds a colour (rule: checker-reads-capital-properties).
    expect(rawColours('.a { COLOR: white; /* LLS-163 */ }')).toEqual(['white'])
    expect(rawColours('.a { BACKGROUND: Black; /* LLS-163 */ }')).toEqual(['Black'])
    // A brace inside a comment does not move the block stack, and an extra close brace in one does not end the read (rule: checker-skips-comments).
    expect(rawColours('/* a } b */ .a { color: #fff; /* LLS-163 */ }')).toEqual(['#fff'])
    expect(rawColours('.a { color: #fff; /* { */ /* LLS-163 */ }\n.b { color: #000; } /* LLS-163 */')).toEqual(['#fff', '#000'])
    expect(unmarkedSizes('/* } */\n.a { font-size: 1rem; /* LLS-163 */ }')).toEqual(['1rem'])
  })

  // The check is only worth something while it reads rules: a floor on how many it reads, raised as slices mark more.
  it.each([
    ['windows/windows.css', 26],
    ['episode/episode.css', 8],
    ['styles.css', STYLES_FLOOR],
  ] as const)('reads at least the marked rules it read before in %s', (file, floor) => {
    expect(marked(readFileSync(join(SRC, file), 'utf8')).rules).toBeGreaterThanOrEqual(floor)
  })

  it.each(['windows/windows.css', 'episode/episode.css', 'styles.css'])(
    'every font-size in an LLS-163 rule of %s is a --text- token',
    (file) => {
      expect(unmarkedSizes(readFileSync(join(SRC, file), 'utf8'))).toEqual([])
    },
  )

  it.each(['windows/windows.css', 'episode/episode.css', 'styles.css'])('no LLS-163 rule of %s holds a literal colour', (file) => {
    expect(rawColours(readFileSync(join(SRC, file), 'utf8'))).toEqual([])
  })
})
