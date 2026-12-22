// The window frame rules of LLS-163 that only the stylesheet holds (the sizes and the tab bar are measured in e2e/polish.spec.ts).
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'windows.css'), 'utf8')
const rule = (selector: string) => css.split('\n').find((l) => l.startsWith(`${selector} {`)) ?? ''

describe('the window frame stylesheet', () => {
  it('draws the focus ring on the paper, with its radius, and not on the box of the window', () => {
    expect(rule('.win:focus-visible .win-paper')).toContain('outline: var(--focus-ring)')
    expect(rule('.win:focus-visible .win-paper')).toContain('border-radius: var(--radius-md)')
    expect(rule('.win:focus-visible')).toContain('outline: none')
  })

  it('gives the body a solid top rule, not a dashed one', () => {
    expect(rule('.win-body')).toContain('border-top: var(--stroke) solid var(--ink)')
    expect(rule('.win-body')).not.toContain('dashed')
  })

  it('sizes a window button by the tap token', () => {
    expect(rule('.sketch-button.win-btn')).toContain('min-width: var(--tap)')
    expect(rule('.sketch-button.win-btn')).toContain('min-height: var(--tap)')
  })

  it('caps a tab chip at 60% of the bar and cuts a long name with an ellipsis', () => {
    expect(rule('.sketch-button.win-tab')).toContain('max-width: 60%')
    expect(rule('.win-tab-name')).toContain('text-overflow: ellipsis')
  })
})

// Code and figures on a phone (LLS-163, slice 10): the rules that only the stylesheets hold.
const episodeCss = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'episode', 'episode.css'), 'utf8')
const lineOf = (source: string, selector: string) => source.split('\n').find((l) => l.trim().startsWith(`${selector} {`)) ?? ''

describe('code and figures on a phone', () => {
  it('floors the formula in a window at the smallest text token, not 0.6rem', () => {
    const r = lineOf(css, '.win-body .formula')
    expect(r).toContain('clamp(var(--text-xs),') // rule: formula-floor-is-text-xs
    expect(r).not.toContain('0.6rem')
    expect(r).toContain('/* LLS-163 */')
  })

  it('wraps code on a phone, inside the narrow screen query', () => {
    const at = episodeCss.indexOf('@media (max-width: 640px)')
    expect(at, 'the phone query').toBeGreaterThan(-1)
    const block = episodeCss.slice(at, episodeCss.indexOf('\n}', at))
    expect(block).toContain('.code-block pre')
    expect(block).toContain('white-space: pre-wrap') // rule: phone-code-wraps
    expect(block).toContain('overflow-wrap: anywhere')
  })

  it('keeps the Larger button and the large picture out of print', () => {
    const at = episodeCss.indexOf('@media screen {\n  .figure-larger')
    expect(at, 'the screen block that holds .figure-larger').toBeGreaterThan(-1)
    const block = episodeCss.slice(at, episodeCss.indexOf('\n}', at))
    expect(block).toContain('.figure-large img')
  })
})
