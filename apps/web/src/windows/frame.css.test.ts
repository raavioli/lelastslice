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

  it('makes a page link and a Mark button of a Roadmap row a tap wide as well as a tap tall (a short name such as Lecture)', () => {
    expect(rule('.parts a')).toContain('min-width: var(--tap)')
    expect(rule('.parts .mark')).toContain('min-width: var(--tap)')
  })

  it('makes the next step link of a closed place a tap tall, on a selector that outranks .sketch-button', () => {
    const r = rule('.sketch-button.place-next')
    expect(r, 'a rule on .sketch-button.place-next').not.toBe('') // rule: place-next-tap
    expect(r).toContain('min-height: var(--tap)')
    expect(r).toContain('display: inline-flex')
  })

  it('sizes a window button by the tap token', () => {
    expect(rule('.sketch-button.win-btn')).toContain('min-width: var(--tap)')
    expect(rule('.sketch-button.win-btn')).toContain('min-height: var(--tap)')
  })

  it('sets the "Coming soon" of the Roadmap (.coming) as it sets the .soon of Sign in: plain, soft ink, the smallest text token', () => {
    const line = css.split('\n').find((l) => /^\.soon,\s*\.coming \{/.test(l)) ?? ''
    expect(line, 'a rule for .soon and .coming together').not.toBe('') // rule: coming-styled-as-soon
    expect(line).toContain('font-style: normal')
    expect(line).toContain('color: var(--ink-soft)')
    expect(line).toContain('font-size: var(--text-xs)')
  })

  it('caps a tab chip at 60% of the bar and cuts a long name with an ellipsis (which needs the overflow hidden and the one line the chip sets)', () => {
    expect(rule('.win-tabs .win-tab')).toContain('max-width: 60%')
    expect(rule('.sketch-button.win-tab')).not.toContain('max-width') // rule: tray-chip-keeps-its-name
    expect(rule('.sketch-button.win-tab')).toContain('white-space: nowrap')
    expect(rule('.sketch-button.win-tab')).toContain('min-height: var(--tap)') // rule: tab-chip-is-tap-size
    expect(rule('.win-tab-name')).toContain('text-overflow: ellipsis')
    expect(rule('.win-tab-name')).toContain('overflow: hidden')
  })

  it('shows a border on a Mark tick under the pointer or the keyboard, since its resting border is transparent', () => {
    const line = css.split('\n').find((l) => /^\.mark\.tick:hover,\s*\.mark\.tick:focus-visible \{/.test(l)) ?? ''
    expect(line, 'a hover and focus rule for the tick').not.toBe('') // rule: tick-border-shows-on-hover
    expect(line).toContain('border-color: currentColor')
  })

  it('lets the pages of a stop narrow to the window, so a narrow Roadmap window never scrolls sideways', () => {
    expect(rule('.parts')).toContain('minmax(min(11rem, 100%), 1fr)') // rule: parts-grid-never-wider-than-the-window
  })

  it('draws a visible focus ring on a Mark tick, whose border is transparent', () => {
    expect(rule('.mark.tick')).toContain('border-color: transparent')
    const ring = css.split('\n').find((l) => /^\.mark:hover,\s*\.mark:focus-visible \{/.test(l)) ?? ''
    expect(ring).not.toBe('')
    expect(css.split('\n').some((l) => /^\.mark:focus-visible \{/.test(l) && l.includes('outline: var(--focus-ring)')), 'a focus ring on .mark:focus-visible').toBe(true) // rule: mark-tick-has-a-focus-ring
  })

  it('draws the tab bar fade above the chips, not behind them', () => {
    const first = rule('.win-tabs')
    expect(first).not.toContain('background')
    expect(css.split('\n').some((l) => /^\.win-tabs \{ background: var\(--paper-light\); \}/.test(l)), 'the bar is plain paper').toBe(true)
    const fade = rule('.win-tabs::after')
    expect(fade, 'an overlay on the bar').not.toBe('')
    expect(fade).toContain('position: sticky') // rule: tab-fade-above-the-chips
    expect(fade).toContain('pointer-events: none')
    expect(fade).toMatch(/z-index: [1-9]/)
    expect(fade).toContain('color-mix(in srgb, var(--ink) 30%, transparent)')
    expect(css).toMatch(/@supports \(animation-timeline: scroll\(\)\)/)
    // The pseudo element does not scroll, so its timeline is the bar it sits in, the nearest scroller.
    expect(css).toContain('animation-timeline: scroll(nearest inline)')
    expect(css).not.toContain('scroll(self')
  })

  it('gives a pressed Bookmark a border colour of its own, so it shows at rest', () => {
    const line = rule(".bookmark[aria-pressed='true']")
    expect(line).toContain('border-style: solid')
    expect(line).toContain('border-color: currentColor') // rule: pressed-bookmark-border-colour
  })

  it('writes a formula in a window with no rem literal, so its size comes from the scale', () => {
    expect(lineOf(css, '.win-body .formula'), 'the formula rule').not.toBe('')
    expect(lineOf(css, '.win-body .formula')).not.toMatch(/\d(?:\.\d+)?rem/) // rule: formula-size-from-the-scale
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
  })

  it('keeps the lines of code as written on a phone, scrolling sideways, at 14 px or more, inside a screen only query', () => {
    const at = episodeCss.indexOf('@media screen and (max-width: 640px)')
    expect(at, 'the phone query, for screens only').toBeGreaterThan(-1)
    const end = episodeCss.indexOf('\n}', at)
    expect(end, 'the phone query ends').toBeGreaterThan(at)
    const block = episodeCss.slice(at, end)
    expect(block).toContain('.code-block pre')
    expect(block).toMatch(/white-space: pre;/) // rule: phone-code-keeps-its-lines
    expect(block).toContain('font-size: var(--text-xs)')
    expect(block).not.toContain('pre-wrap')
    expect(block).not.toContain('overflow-wrap')
  })

  it('never makes a picture smaller when it is made Larger: at least 600 px, or the whole box where that is wider', () => {
    expect(lineOf(episodeCss, '.figure-large img')).toContain('width: max(100%, 600px)') // rule: larger-never-shrinks
  })

  it('keeps the Larger button at the tap size in both directions', () => {
    const r = lineOf(episodeCss, '.figure-larger')
    expect(r).toContain('min-height: var(--tap)')
    expect(r).toContain('min-width: var(--tap)')
  })

  it('scrolls a line of code sideways in its box, and the phone query keeps the line whole', () => {
    const base = episodeCss.slice(episodeCss.indexOf('.code-block pre {'), episodeCss.indexOf('}', episodeCss.indexOf('.code-block pre {')))
    expect(base).toContain('overflow-x: auto')
    const at = episodeCss.indexOf('@media screen and (max-width: 640px)')
    const mediaEnd = episodeCss.indexOf('\n}', at)
    expect(mediaEnd, 'the phone query ends').toBeGreaterThan(at)
    const decl = lineOf(episodeCss.slice(at, mediaEnd), '.code-block pre') // rule: phone-code-slice-bounded
    expect(decl).toContain('white-space: pre;')
    expect(decl).toContain('font-size: var(--text-xs)')
  })

  it('lifts the figure cap while large, so the picture grows whole where the window has room', () => {
    expect(lineOf(episodeCss, '.figure-large'), 'a rule for .figure-large itself').toContain('max-width: none') // rule: large-figure-lifts-its-cap
  })

  it('keeps the Larger button and the large picture inside the screen only block, so none of it reaches print', () => {
    const at = episodeCss.indexOf('@media screen {\n  .figure-larger')
    expect(at, 'the screen block that holds .figure-larger').toBeGreaterThan(-1)
    const end = episodeCss.indexOf('\n}', at)
    expect(end, 'the screen block ends').toBeGreaterThan(at)
    const block = episodeCss.slice(at, end)
    expect(block).toContain('.figure-larger')
    expect(block).toContain('.figure-large {')
    expect(block).toContain('.figure-large img')
    expect(block).toContain('.figure-large .figure-scroll')
  })
})
