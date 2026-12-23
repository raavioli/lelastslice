import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { block } from './cssBlock'

// The sticky pager sits above whatever a beat positions (a figure, a plot), as the sticky switch does.
const raw = readFileSync(join(import.meta.dirname, 'episode.css'), 'utf8')

const zIndex = (decls: string) => Number(/(?:^|[;\s])z-index:\s*(-?\d+)\s*(?:;|$)/.exec(decls)?.[1] ?? Number.NaN)

describe('the sticky pager layer', () => {
  it('has a z-index above the page, like the switch', () => {
    expect(zIndex(block(raw, '.show-switch', 'position: sticky'))).toBeGreaterThanOrEqual(1)
    expect(zIndex(block(raw, '.pager', 'position: sticky'))).toBeGreaterThanOrEqual(1) // rule: pager-above-beat-contents
  })

  it('reads a rule over several lines, and a z-index of 0 or one inside a comment is none (negative control)', () => {
    const spread = '.pager {\n  position: sticky;\n  z-index: 3;\n}'
    expect(zIndex(block(spread, '.pager', 'position: sticky'))).toBe(3)
    expect(zIndex(block('.pager { position: sticky; z-index: 0; }', '.pager', 'position: sticky'))).toBe(0)
    expect(zIndex(block('.pager { position: sticky; /* z-index: 3 */ }', '.pager', 'position: sticky'))).toBeNaN()
    expect(block('.pager { color: red; }', '.pager', 'position: sticky')).toBe('')
  })
})

describe('the scroll padding of the Episode window body', () => {
  const body = '.win-episode .win-body'

  it('clears the sticky switch only where there is one, and the pager only where there is one', () => {
    expect(block(raw, `${body}:has(.show-switch)`, 'scroll-padding-top')).toMatch(/scroll-padding-top: calc\(var\(--tap\)/) // rule: scroll-padding-where-sticky
    expect(block(raw, `${body}:has(.pager)`, 'scroll-padding-bottom')).toMatch(/scroll-padding-bottom: calc\(var\(--tap\)/)
  })

  it('has no padding on every body: Practice, Handout and Takeaways keep their whole scroll area', () => {
    expect(block(raw, body, 'scroll-padding')).toBe('')
  })
})

describe('the tap size of the switch buttons', () => {
  it('is tap sized in both directions, like the pager buttons', () => {
    const picks = block(raw, '.show-switch .read-pick, .watch-in-roadmap .read-pick', 'min-height')
    expect(picks).toContain('min-height: var(--tap)')
    expect(picks).toContain('min-width: var(--tap)') // rule: switch-buttons-tap-sized
    const turns = block(raw, '.pager-btn', 'min-width')
    expect(turns).toContain('min-width: var(--tap)')
    expect(turns).toContain('min-height: var(--tap)')
  })
})
