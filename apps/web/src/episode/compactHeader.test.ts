import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { block } from './cssBlock'

// The compact header of a lecture read as pages (docs/specs/episode-pages.md, "Compact header in Pages"): read from the sheet itself.
const raw = readFileSync(join(import.meta.dirname, 'episode.css'), 'utf8')

const zIndex = (decls: string) => Number(/(?:^|[;\s])z-index:\s*(-?\d+)\s*(?:;|$)/.exec(decls)?.[1] ?? Number.NaN)

/** The row is one sticky line above the page: sticky, never wrapping, on a layer. */
const oneStickyLine = (css: string) => {
  const row = block(css, '.head-row-compact', 'position: sticky')
  return row.includes('position: sticky') && row.includes('flex-wrap: nowrap') && zIndex(row) >= 1
}
/** The tab strip scrolls sideways and never wraps. */
const stripScrolls = (css: string) => {
  const ul = block(css, '.head-row-compact .part-nav ul', 'overflow-x: auto')
  return ul.includes('overflow-x: auto') && ul.includes('flex-wrap: nowrap')
}
/** The row's links and pills are tap sized in both directions. */
const tapSized = (css: string) => {
  const pills = block(css, '.head-row-compact .part-nav a, .head-row-compact .read-pick', 'min-height')
  return pills.includes('min-height: var(--tap)') && pills.includes('min-width: var(--tap)')
}

describe('the compact header sheet', () => {
  it('the compact row is one sticky line above the page', () => {
    expect(oneStickyLine(raw)).toBe(true) // rule: compact-row-is-one-sticky-line
  })

  it("the row's pills are tap sized", () => {
    expect(tapSized(raw)).toBe(true) // rule: compact-row-pills-tap-sized
  })

  it('the tab strip scrolls sideways and never wraps', () => {
    expect(stripScrolls(raw)).toBe(true) // rule: tab-strip-scrolls-not-wraps
  })

  it('the intro hides off page 1', () => {
    expect(block(raw, '.lecture-paged:not(.lecture-first) .lecture-intro', 'display: none')).not.toBe('') // rule: intro-on-page-1-only
  })

  it('the intro hides on screen only, so print gives it on every print', () => {
    const screen = /@media screen\s*\{([\s\S]*?)\n\}/.exec(raw)?.[1] ?? ''
    expect(screen).toContain('.lecture-paged:not(.lecture-first) .lecture-intro')
    expect(raw.replace(/@media screen\s*\{[\s\S]*?\n\}/, '')).not.toContain('.lecture-intro { display: none')
  })

  it('outside Pages the row is no box', () => {
    expect(block(raw, '.head-row, .head-slot', 'display: contents')).not.toBe('') // rule: row-is-no-box-outside-pages
  })

  it('the title takes two lines at most, and a smaller size in a narrow window body', () => {
    expect(block(raw, '.episode-head-compact h1', '-webkit-line-clamp: 2')).not.toBe('')
    expect(block(raw, '.episode-head-compact h1', 'font-size: var(--text-lg)')).not.toBe('')
    expect(raw).toMatch(/@container \(max-width: 640px\)\s*\{\s*\.episode-head-compact h1 \{[^}]*font-size: var\(--text-md\)/)
  })

  it('reads a broken sheet as broken (negative control)', () => {
    const good = '.head-row-compact { position: sticky; flex-wrap: nowrap; z-index: 3; }\n.head-row-compact .part-nav ul { flex-wrap: nowrap; overflow-x: auto; }\n.head-row-compact .part-nav a, .head-row-compact .read-pick { min-height: var(--tap); min-width: var(--tap); }'
    expect([oneStickyLine(good), stripScrolls(good), tapSized(good)]).toEqual([true, true, true])
    expect(oneStickyLine(good.replace('nowrap; z-index', 'wrap; z-index'))).toBe(false)
    expect(oneStickyLine(good.replace('position: sticky', 'position: static'))).toBe(false)
    expect(oneStickyLine(good.replace('z-index: 3', 'z-index: 0'))).toBe(false)
    expect(stripScrolls(good.replace('overflow-x: auto', 'overflow-x: visible'))).toBe(false)
    expect(stripScrolls(good.replace('flex-wrap: nowrap; overflow', 'flex-wrap: wrap; overflow'))).toBe(false)
    expect(tapSized(good.replace('min-width: var(--tap)', 'min-width: 0'))).toBe(false)
    expect(tapSized(good.replace(/min-height: var\(--tap\)/, 'min-height: 30px'))).toBe(false)
  })
})
