// The box of a name is the ink it paints, not its em box (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Zoom bands and labels"). The numbers of that box are read here from the font the names are written in, the Gochi
// Hand file that main.tsx loads, so a new release of the font cannot quietly make them wrong.
import { describe, expect, it } from 'vitest'
import { FONT_FILES, readFont } from './fontFile'
import iso from './iso.css?raw'
import { FOCUS_HALO, inkOf, NAME_HALO, NAME_INK, PLOT_INK, PLOT_PX, plannedInkOf } from './names'
import { PLAN } from '../product/plan'
import { PLOT_LABEL } from './pieces/roads/plotMarker'

describe('the ink of a name, from the font it is written in', () => {
  const glyphs = readFont(FONT_FILES.display).bounds

  it('reads every letter, digit and mark of the font', () => {
    expect(glyphs.size).toBe(94)
    expect([glyphs.get('g')!.down, glyphs.get('y')!.down, glyphs.get('m')!.down].map((v) => Math.round(v * 1000) / 1000)).toEqual([0.301, 0.33, 0.076])
  })

  it('holds the ink of every glyph: no glyph reaches further over its baseline, or under it, than its name is taken to', () => {
    const out: string[] = []
    for (const [ch, b] of glyphs) {
      const ink = inkOf(ch)
      if (b.up > ink.up) out.push(`${ch} reaches ${b.up.toFixed(3)} em up`)
      if (b.down > ink.down) out.push(`${ch} reaches ${b.down.toFixed(3)} em down`)
    }
    expect(out).toEqual([]) // rule: name-ink
  })

  it('takes a name to have a tail only where a letter of it has one, and no more room than the font needs', () => {
    expect(NAME_INK).toEqual({ up: 0.7, down: 0.11, tail: 0.34 })
    expect([inkOf('Stadium').down, inkOf('Mathematics').down, inkOf('Algebra').down, inkOf('Library').down, inkOf('Pizza Center').down]).toEqual([0.11, 0.11, 0.34, 0.34, 0.34]) // rule: name-tail-by-its-letters
    // The deepest tail and the highest letter are within 0.03 em of the numbers, and the deepest letter with no tail within 0.02.
    const tails = [...glyphs].filter(([ch]) => inkOf(ch).down === NAME_INK.tail)
    const flat = [...glyphs].filter(([ch]) => inkOf(ch).down === NAME_INK.down)
    expect(NAME_INK.tail - Math.max(...tails.map(([, b]) => b.down))).toBeLessThan(0.03)
    expect(NAME_INK.down - Math.max(...flat.map(([, b]) => b.down))).toBeLessThan(0.02)
    expect(NAME_INK.up - Math.max(...[...glyphs.values()].map((b) => b.up))).toBeLessThan(0.03)
    // Every glyph taken to have a tail has one: it reaches further down than a letter with none may.
    expect(tails.filter(([, b]) => b.down <= NAME_INK.down).map(([ch]) => ch)).toEqual([])
    // A letter outside ASCII is not measured here: it is given the whole em over the baseline and a tail under it.
    expect(inkOf('\u00c9cole')).toEqual({ up: 1, down: 0.34 }) // rule: name-ink-unmeasured-letter
  })

  // "new school" is not a name in Gochi Hand: it is written in the body font, Patrick Hand, the file main.tsx loads.
  it('holds the ink of "new school" to the letters of its own font, Patrick Hand, at the size the style sheet writes it', () => {
    const body = readFont(FONT_FILES.body).bounds
    const letters = [...new Set(PLOT_LABEL.replaceAll(' ', ''))]
    expect(letters.join('')).toBe('newschol')
    const out: string[] = []
    for (const ch of letters) {
      const b = body.get(ch)!
      if (b.up > PLOT_INK.up) out.push(`${ch} reaches ${b.up.toFixed(3)} em up`)
      if (b.down > PLOT_INK.down) out.push(`${ch} reaches ${b.down.toFixed(3)} em down`)
    }
    expect(out).toEqual([]) // rule: plot-name-ink
    // No more room than the letters need: the 'h' is within 0.01 em of the top, and no letter has a tail.
    expect(PLOT_INK).toEqual({ up: 0.72, down: 0.01 })
    expect(PLOT_INK.up - Math.max(...letters.map((ch) => body.get(ch)!.up))).toBeLessThan(0.01)
    expect(/\.iso \.lbl-plot \{[^}]*font-size: (\d+)px/.exec(iso)?.[1]).toBe(String(PLOT_PX))
    expect(/\.iso \.lbl \{[^}]*font-family: var\(--font-body\)/.test(iso)).toBe(true)
  })

  // A planned school's name is written in the same body font as "new school", but its letters are its own: it has descenders.
  it('holds the ink of every planned school name and code to the letters of Patrick Hand', () => {
    const body = readFont(FONT_FILES.body).bounds
    const words = PLAN.flatMap((s) => [s.title, s.code])
    const out: string[] = []
    for (const w of words) {
      const ink = plannedInkOf(w)
      for (const ch of w.replaceAll(' ', '')) {
        const b = body.get(ch)!
        if (b.up > ink.up) out.push(`${w}: ${ch} reaches ${b.up.toFixed(3)} em up`)
        if (b.down > ink.down) out.push(`${w}: ${ch} reaches ${b.down.toFixed(3)} em down`)
      }
    }
    expect(out).toEqual([])
    expect(plannedInkOf('Language Models').down).toBeGreaterThan(PLOT_INK.down)
    expect(plannedInkOf('Production').down).toBeLessThan(inkOf('Language Models').down)
  })

  it('takes the halo of a name to be half the outline the style sheet draws round it', () => {
    expect(Number(/\.iso \.lbl \{[^}]*stroke-width: (\d+)px/.exec(iso)?.[1]) / 2).toBe(NAME_HALO) // rule: name-halo
  })

  it('takes the halo of a focused name to be half the cheese outline the style sheet draws round it', () => {
    expect(Number(/\.iso \.lbl-focus \{[^}]*stroke-width: (\d+)px/.exec(iso)?.[1]) / 2).toBe(FOCUS_HALO) // rule: focus-halo
  })
})
