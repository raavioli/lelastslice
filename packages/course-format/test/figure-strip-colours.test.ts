// A strip of rim keeps its item's colour in every figure (cookie #F3DDAA, dip #E9B8A5, salad #BFD8A5; the two
// buttons Add #7FB069 and No thanks #E9E2D3), in the order the figure draws its items. Strips are the rounded
// rects (rx 3) with an item fill; they are read top to bottom, then left to right.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

const FIGURES = resolve(import.meta.dirname, '../../../courses/math-101/episodes/softmax/figures')
const COLOUR: Record<string, string> = {
  '#F3DDAA': 'cookie', '#E9B8A5': 'dip', '#BFD8A5': 'salad', '#7FB069': 'add', '#E9E2D3': 'no-thanks', '#E6DCC6': 'start',
}
const CDS = ['cookie', 'dip', 'salad']
const ORDER: Record<string, string[]> = {
  'friday-same-wedges.svg': CDS,
  'strips-the-scale-cannot-hold-deck.svg': CDS,
  'strips-the-scale-cannot-hold.svg': [...CDS, ...CDS],
  'strips-of-rim.svg': CDS,
  'strips-joined-into-a-ring.svg': CDS,
  'strips-joined-into-a-ring-deck.svg': CDS,
  'score-to-a-strip.svg': ['start', 'salad', 'start', 'dip', 'start', 'cookie'],   // each row: the 10 cm start strip, then the item's strip
  'spokes-make-the-wedges.svg': CDS,
  'strips-and-wedges-to-formula.svg': CDS,
  'the-temperature-dial-divides.svg': CDS,
  'temperature-dial-below-one.svg': CDS,
  'two-buttons-on-the-wheel.svg': ['add', 'no-thanks'],
  'two-buttons-on-the-wheel-deck.svg': ['add', 'no-thanks'],
}

export function stripItems(svg: string): string[] {
  const rows: { y: number; x: number; item: string }[] = []
  for (const m of svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="[\d.]+" height="[\d.]+" rx="3" fill="(#[0-9A-Fa-f]{6})"/g)) {
    const fill = m[3]!.toUpperCase()
    rows.push({ x: Number(m[1]), y: Number(m[2]), item: COLOUR[fill] ?? `unknown ${fill}` })
  }
  return rows.sort((a, b) => a.y - b.y || a.x - b.x).map((r) => r.item)
}

describe('every strip is its item\'s colour', () => {
  test('the checker catches a swapped pair', () => {
    const a = '<rect x="10" y="5" width="60" height="40" rx="3" fill="#F3DDAA"/><rect x="70" y="5" width="20" height="40" rx="3" fill="#BFD8A5"/>'
    const swapped = '<rect x="10" y="5" width="60" height="40" rx="3" fill="#BFD8A5"/><rect x="70" y="5" width="20" height="40" rx="3" fill="#F3DDAA"/>'
    expect(stripItems(a)).toEqual(['cookie', 'salad'])
    expect(stripItems(swapped)).not.toEqual(['cookie', 'salad'])
  })

  test.each(Object.keys(ORDER))('%s', (name) => {
    expect(stripItems(readFileSync(join(FIGURES, name), 'utf8'))).toEqual(ORDER[name])
  })
})
