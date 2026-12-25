import { describe, expect, it } from 'vitest'
import tokens from '../design/tokens.css?raw'
import css from './product.css?raw'

describe('product.css', () => {
  it('has content', () => {
    expect(css.length).toBeGreaterThan(100)
  })

  it('keeps the page body to a readable column, from a token', () => {
    expect(tokens).toMatch(/--measure:\s*\d/)
    expect(css).toMatch(/\.product-page\s*\{[^}]*max-width:\s*var\(--measure\)/)
  })

  it('centres the column in a wide window', () => {
    expect(css).toMatch(/\.product-page\s*\{[^}]*margin-inline:\s*auto/)
  })

  it('holds no colour literal: tokens only', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/rgba?\(/i)
    expect(css).not.toMatch(/hsla?\(/i)
  })

  it('never sets a colour on every link of the pop up, which would beat the primary button text', () => {
    expect(css).not.toMatch(/\.start-here-actions a\s*\{[^}]*color/)
    expect(css).toMatch(/\.start-here-actions a:not\(\.sketch-button\)\s*\{[^}]*color:\s*var\(--ink\)/)
  })

  it('lays the cards out by the container, not the viewport', () => {
    expect(css).toMatch(/\.product-page\s*\{[^}]*container-type:\s*inline-size/)
    expect(css).toMatch(/@container\s*\(min-width:\s*720px\)/)
    expect(css).not.toMatch(/@media/)
  })

  // The rest of this block is the university, the lesson grid and the first screen (docs/specs/product-page.md, "Layout").
  const rule = (selector: string) => {
    const m = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css)
    return m ? m[1]! : null
  }
  const inContainer = (min: number) => {
    const m = new RegExp(`@container\\s*\\(min-width:\\s*${min}px\\)\\s*\\{([\\s\\S]*?)\\n\\}`).exec(css)
    return m ? m[1]! : ''
  }

  it('shrinks the avatar to 3.5rem', () => {
    expect(rule('.pp-avatar')).toMatch(/width:\s*3\.5rem/) // rule: avatar-3-5-rem
  })

  it('stacks the count lines under 480px and puts them on one row from 480px', () => {
    expect(rule('.pp-counts')).toMatch(/flex-direction:\s*column/)
    expect(inContainer(480)).toMatch(/\.pp-counts\s*\{[^}]*flex-direction:\s*row/)
  })

  it('lays the course tiles in 1 column, then 2 from 480px, then 3 from 720px', () => {
    expect(rule('.pp-tiles')).toMatch(/grid-template-columns:\s*1fr\s*[;}]/)
    expect(inContainer(480)).toMatch(/\.pp-tiles\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*1fr\)/)
    expect(inContainer(720)).toMatch(/\.pp-tiles\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*1fr\)/) // rule: tiles-three-columns
  })

  it('keeps the native disclosure triangle: the summary is not a flex box; its inner row is inline and only the strip is an inline flex box', () => {
    expect(rule('.pp-school summary')).not.toMatch(/display:\s*(flex|inline-flex|grid|block)/) // rule: summary-keeps-triangle
    // The inner row is inline, so its text wraps after the triangle; only the strip of marks is an inline flex box.
    expect(rule('.pp-summary')).toMatch(/display:\s*inline\s*;/) // rule: summary-text-wraps-after-triangle
    expect(rule('.pp-strip')).toMatch(/display:\s*inline-flex/)
    expect(rule('.pp-strip')).toMatch(/vertical-align:\s*middle/)
    expect(rule('.pp-strip')).toMatch(/margin-right:/)
  })

  it('lays the lesson pictures in 2 columns, then 3 from 480px', () => {
    expect(rule('.pp-lessons')).toMatch(/grid-template-columns:\s*repeat\(2,\s*1fr\)/)
    expect(inContainer(480)).toMatch(/\.pp-lessons\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*1fr\)/)
  })

  it('draws live as filled and solid, being written as half filled and solid, planned as empty and dashed', () => {
    expect(rule('.pp-mark-live')).toMatch(/background:\s*var\(--ink\)/)
    expect(rule('.pp-mark-live')).not.toMatch(/dashed/)
    expect(rule('.pp-mark-started')).toMatch(/linear-gradient\([^)]*var\(--ink\)\s*50%/)
    expect(rule('.pp-mark-started')).not.toMatch(/dashed/)
    expect(rule('.pp-mark-planned')).toMatch(/border-style:\s*dashed/) // rule: planned-mark-dashed
    expect(rule('.pp-mark-planned')).toMatch(/background:\s*transparent/)
  })

  it('keeps each legend mark with its word', () => {
    expect(rule('.pp-legend span')).toMatch(/white-space:\s*nowrap/) // rule: legend-mark-with-word
  })

  it('gives a planned tile no pointer cursor and no hover lift', () => {
    expect(css).not.toMatch(/\.pp-tile[^{]*:hover/)
    expect(rule('.pp-tile')).not.toMatch(/cursor/) // rule: planned-tile-not-pressable-look
    // The planned look lives on selectors that exist: the tag is dashed and neither it nor the tile sets a pointer or a lift.
    expect(rule('.pp-tag-planned')).toMatch(/border-style:\s*dashed/)
    expect(rule('.pp-tag-planned')).not.toMatch(/cursor|shadow/)
    expect(rule('.pp-tile')).not.toMatch(/shadow/)
  })

  it('sets text on a tile in --ink, never grey, and keeps the focus ring on links and summaries at 32px', () => {
    expect(rule('.pp-tile')).toMatch(/color:\s*var\(--ink\)\s*;/)
    expect(rule('.pp-tag-planned')).not.toMatch(/(^|[;\s])color:|opacity/)
    expect(rule('.pp-tile')).not.toMatch(/opacity/)
    expect(css).toMatch(/\.pp-school summary\s*\{[^}]*min-height:\s*32px/)
    expect(css).toMatch(/\.pp-school summary:focus-visible[^{]*\{[^}]*outline:\s*var\(--focus-ring\)/)
    expect(css).toMatch(/\.pp-tile a:focus-visible[^{]*\{[^}]*outline:\s*var\(--focus-ring\)/)
  })
})
