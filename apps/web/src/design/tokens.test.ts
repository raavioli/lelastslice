import { describe, expect, it } from 'vitest'
import css from './tokens.css?raw'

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
})
