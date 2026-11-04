import { describe, expect, it } from 'vitest'
import tokens from '../design/tokens.css?raw'
import iso from './iso.css?raw'
import { C } from './shapes'

const token = (name: string) => new RegExp(`^\\s*${name}\\s*:\\s*([^;]+);`, 'm').exec(tokens)?.[1]?.trim()

describe('iso uses the design tokens', () => {
  it('iso.css does not redefine a token or restyle the page', () => {
    expect(iso).not.toMatch(/^\s*--(paper|paper-light|ink|ink-soft|tomato|cheese|basil|dough|dough-tint|font-body|font-display)\s*:/m)
    expect(iso).not.toMatch(/^(html|body)\b/m)
  })

  it('iso.css holds no copy of a token colour or shadow', () => {
    // [stroke='#2b2b2b'] matches the colour attribute the draw list writes; it is a selector, not a style.
    const style = iso.replace(/\[stroke='[^']*'\]/g, '')
    for (const name of ['--paper', '--paper-light', '--ink', '--ink-soft', '--tomato', '--cheese', '--basil', '--dough', '--dough-tint']) {
      expect(style.toLowerCase(), name).not.toContain(token(name)!.toLowerCase())
    }
    expect(style).not.toContain('rgb(43 43 43')
  })

  // Canvas and shade() need real hex values, so the palette stays in code;
  // this keeps it from drifting from tokens.css.
  it('the drawing palette equals the tokens', () => {
    const pairs: [keyof typeof C, string][] = [
      ['paper', '--paper'], ['paperLight', '--paper-light'], ['ink', '--ink'], ['inkSoft', '--ink-soft'],
      ['tomato', '--tomato'], ['cheese', '--cheese'], ['basil', '--basil'], ['olive', '--olive'],
      ['dough', '--dough'], ['tomatoTint', '--tomato-tint'], ['basilTint', '--basil-tint'], ['doughTint', '--dough-tint'],
    ]
    for (const [key, name] of pairs) expect(C[key], name).toBe(token(name))
  })
})
