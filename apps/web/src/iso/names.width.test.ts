// The width of a name is the width its font gives it, letter by letter, and not an estimate
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"). The table of advance
// widths in names.ts is held here to the font files main.tsx loads, and a name of wide letters is held off the roads
// with the width read from the file itself, not from the table.
import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { bandOf } from './camera'
import { openness } from './fade'
import { FONT_FILES, readFont } from './fontFile'
import { screenBounds } from './iso'
import iso from './iso.css?raw'
import { labelPx, visibleLabels } from './labels'
import { buildCampusLayout } from './layout'
import { faceOf, inkOf, liesAcross, nameBox, nameMasses, NAME_ADVANCE, NAME_HALO, widthOf } from './names'
import { PLOT_LABEL } from './pieces/roads/plotMarker'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

const ASCII = Array.from({ length: 95 }, (_, k) => String.fromCharCode(32 + k))
const FACES = ['display', 'body'] as const

describe('the width of a name, from the font it is written in', () => {
  for (const face of FACES) {
    it(`holds the advance width of every printable ASCII character to the installed font file (${face})`, () => {
      const font = readFont(FONT_FILES[face])
      expect(font.advance.size).toBe(95)
      expect(NAME_ADVANCE[face].em).toBe(font.em)
      expect(NAME_ADVANCE[face].adv).toEqual(ASCII.map((ch) => font.advance.get(ch))) // rule: name-advance-table
    })
  }

  it('reads the wide letters of Gochi Hand as the review measured them', () => {
    expect(['M', 'W', 'm', 'w'].map((ch) => Math.round(widthOf(ch) * 100) / 100)).toEqual([0.69, 0.85, 0.71, 0.77])
  })

  it('takes a name to be as wide as the advances of its letters, in ems, and a character outside the table to be as wide as the widest of them, and never less than an em', () => {
    for (const face of FACES) {
      const font = readFont(FONT_FILES[face])
      const sum = (text: string) => [...text].reduce((a, ch) => a + font.advance.get(ch)!, 0) / font.em
      for (const text of ['WWW Workshop', 'MOMA Museum', "Registrar's Office", PLOT_LABEL, 'iii', '']) expect(widthOf(text, face)).toBeCloseTo(sum(text), 10)
      const widest = Math.max(...font.advance.values()) / font.em
      // No letter of either font is an em wide: Gochi Hand's widest, the '@', is 0.988 of one, and Patrick Hand's, the 'm', 0.68.
      expect(widest).toBeLessThan(1)
      // An emoji is not in either font: the browser draws it from another, and the review measured it a full em wide.
      expect(widthOf('\u{1f355}', face)).toBe(1) // rule: name-width-unmeasured-at-least-an-em
      const unmeasured = Math.max(widest, 1)
      expect(widthOf('\u00c9', face)).toBe(unmeasured) // rule: name-width-unmeasured-letter
      expect(widthOf('a\u00e9\tb', face)).toBeCloseTo(sum('ab') + 2 * unmeasured, 10)
      expect(widthOf('Pizza \u{1f355}', face)).toBeCloseTo(sum('Pizza ') + 1, 10)
    }
    // Half an em for each letter, the earlier estimate, is 6 ems for "WWW Workshop": the font makes it wider.
    expect(widthOf('WWW Workshop')).toBeGreaterThan(6.8)
    expect(widthOf("Registrar's Office")).toBeLessThan(9)
  })

  it('boxes a name by that width', () => {
    const b = nameBox('WWW Workshop', 100, 50, 16, 1.5)
    expect([b.x0, b.x1].map((v) => Math.round(v * 100) / 100)).toEqual([100 - (widthOf('WWW Workshop') * 16) / 2 - 1.5, 100 + (widthOf('WWW Workshop') * 16) / 2 + 1.5].map((v) => Math.round(v * 100) / 100))
    const p = nameBox(PLOT_LABEL, 0, 0, 13, 0, { up: 0.72, down: 0.01 }, widthOf(PLOT_LABEL, 'body'))
    expect(p.x1 - p.x0).toBeCloseTo(widthOf(PLOT_LABEL, 'body') * 13, 10)
  })

  it('writes each level of name in the font the style sheet gives it', () => {
    const display = (level: string) => new RegExp(`\\.iso \\.lbl-${level} \\{[^}]*font-family: var\\(--font-display\\)`).test(iso)
    expect(/\.iso \.lbl \{[^}]*font-family: var\(--font-body\)/.test(iso)).toBe(true)
    for (const level of ['school', 'course', 'room', 'item', 'plot']) expect([level, faceOf(level)]).toEqual([level, display(level) ? 'display' : 'body']) // rule: name-face-by-level
    expect(['school', 'course', 'room', 'item', 'plot'].map(faceOf)).toEqual(['display', 'display', 'display', 'body', 'body'])
  })
})

// The case of the review: a course whose name is all wide letters, in the hall where Algebra stands, next to a road.
describe('a name of wide letters lies over no road', () => {
  const font = readFont(FONT_FILES.display)
  const painted = (text: string) => [...text].reduce((a, ch) => a + font.advance.get(ch)!, 0) / font.em

  for (const name of ['WWW Workshop', 'MOMA Museum']) {
    it(`${name}, in the hall of Algebra, as wide as the font file makes it: a 21 by 21 grid of cameras at 1280 by 800, three scales of the near band`, () => {
      const cat: Catalogue = { ...campusCatalogue, schools: campusCatalogue.schools.map((s) => ({ ...s, courses: s.courses.map((c) => (c.slug === 'algebra' ? { ...c, title: name } : c)) })) }
      const world = buildWorld(cat, buildCampusLayout(cat), {}, new Set())
      const masses = nameMasses(world.items)
      const r = screenBounds(world.targets.get('campus')!.frame)
      const [vw, vh] = [1280, 800]
      const over: string[] = []
      let seen = 0
      for (const s of [5, 5.6, 8.2]) {
        for (let i = 0; i <= 20; i++) {
          for (let j = 0; j <= 20; j++) {
            const cam = { cx: r.x + (r.w * i) / 20, cy: r.y + (r.h * j) / 20, s }
            const l = visibleLabels(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').find((x) => x.text === name)
            if (!l) continue
            seen++
            const f = labelPx(l.level, bandOf(s) === 'far')
            const [half, ink] = [(painted(name) * f) / 2, inkOf(name)]
            const [ix, iy] = [(x: number) => (x - vw / 2) / s + cam.cx, (y: number) => (y - vh / 2) / s + cam.cy]
            const box = { x0: ix(l.x - half - NAME_HALO), x1: ix(l.x + half + NAME_HALO), y0: iy(l.y - ink.up * f - NAME_HALO), y1: iy(l.y + ink.down * f + NAME_HALO) }
            if (liesAcross(masses, box)) over.push(`s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})`)
          }
        }
      }
      // The name shows, so the check is not empty.
      expect(seen).toBeGreaterThan(300)
      expect([over.length, ...over.slice(0, 3)]).toEqual([0]) // rule: name-width-from-its-font
    })
  }
})
