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

  // shade() needs real hex values, so the palette stays in code;
  // this keeps it from drifting from tokens.css.
  it('the drawing palette equals the tokens', () => {
    // A plain string key, so the test runs red (not a type error) while a key is missing.
    const palette: Record<string, string | undefined> = C
    const pairs: [string, string][] = [
      ['paper', '--paper'], ['paperLight', '--paper-light'], ['ink', '--ink'], ['inkSoft', '--ink-soft'],
      ['tomato', '--tomato'], ['cheese', '--cheese'], ['basil', '--basil'], ['olive', '--olive'],
      ['dough', '--dough'], ['tomatoTint', '--tomato-tint'], ['basilTint', '--basil-tint'], ['doughTint', '--dough-tint'],
      // The island campus (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue", new colours).
      ['sea', '--sea'], ['seaDeep', '--sea-deep'], ['lawn', '--lawn'], ['lawnDark', '--lawn-dark'],
      ['leaf', '--leaf'], ['glass', '--glass'],
      // The A4 look pass: the three roof reds and the brick, measured on the stills (spec, "The A4 look").
      ['roof', '--roof'], ['roofSide', '--roof-side'], ['roofShade', '--roof-shade'], ['brick', '--brick'],
      // The peninsula ground (LLS-171 slice 1, spec section 5): sand, shallows, quay stone, the second tree greens, bark.
      ['sand', '--sand'], ['shallows', '--shallows'], ['stone', '--stone'], ['stoneSide', '--stone-side'],
      ['stoneDark', '--stone-dark'], ['leafLight', '--leaf-light'], ['pine', '--pine'], ['pineLight', '--pine-light'],
      ['bark', '--bark'],
    ]
    for (const [key, name] of pairs) {
      // Without these two a pair missing from both sides passes as undefined equals undefined.
      expect(token(name), name).toMatch(/^#[0-9a-f]{6}$/i) // rule: token-is-hex
      expect(palette[key], name).toBeDefined() // rule: palette-has-key
      expect(palette[key], name).toBe(token(name)) // rule: palette-equals-token
    }
  })

  // Measured on direction-A4-near.png, 2026-11-17: the lit roof slope, the slope toward +x, the far slope, the lit brick.
  it('holds the roof reds and the brick the A4 stills paint', () => {
    expect([token('--roof'), token('--roof-side'), token('--roof-shade'), token('--brick')]).toEqual(['#c4472f', '#ac432e', '#963f2e', '#d1715d']) // rule: roof-reds-as-measured
  })
})
