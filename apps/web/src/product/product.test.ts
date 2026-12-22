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
})
