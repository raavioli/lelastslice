// No text in a figure may render under 10 px when the SVG is drawn 900 px
// wide (font size times every ancestor scale, times 900 over the viewBox
// width). Covers every MATH 101 episode, read from its episodes folder, so a
// new episode is covered too (LLS-161); see docs/specs/figures.md.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const COURSES = join(import.meta.dirname, '../../../courses')
const MIN_PX = 10
const DRAWN_WIDTH = 900

// Every MATH 101 episode, as its folders stand.
const EPISODES = readdirSync(join(COURSES, 'math-101', 'episodes'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `math-101/${d.name}`)

export type Small = { file: string; text: string; px: number }

function scaleOf(transform: string | undefined): number {
  if (!transform) return 1
  let s = 1
  for (const m of transform.matchAll(/scale\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/g)) s *= Math.abs(Number(m[1]))
  return s
}

const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]

// Rendered size in px of every text element in one SVG source.
export function renderedSizes(svg: string): { text: string; px: number }[] {
  const vb = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)/.exec(svg)
  const unit = DRAWN_WIDTH / Number(vb?.[1] ?? 1200)
  const out: { text: string; px: number }[] = []
  const stack: { scale: number; font?: number }[] = [{ scale: 1 }]
  const tokens = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>|([^<]+)/g
  let text: { scale: number; font: number; body: string } | null = null
  for (const m of svg.matchAll(tokens)) {
    const [, close, name = '', rest = '', selfClose, chars] = m
    if (chars !== undefined) {
      if (text) text.body += chars
      continue
    }
    const top = stack[stack.length - 1] ?? { scale: 1 }
    if (close) {
      if (name === 'text' && text) {
        const body = text.body.trim()
        if (body) out.push({ text: body, px: text.font * text.scale * unit })
        text = null
      }
      stack.pop()
      continue
    }
    const scale = top.scale * scaleOf(attr(rest, 'transform'))
    const own = attr(rest, 'font-size')
    const font = own === undefined ? top.font : Number(own)
    if (name === 'text') text = { scale, font: font ?? 16, body: '' }
    if (name === 'tspan' && text && own !== undefined) text.font = Number(own)
    if (!selfClose) stack.push({ scale, font })
  }
  return out
}

export function smallText(file: string, svg: string): Small[] {
  return renderedSizes(svg)
    .filter((t) => t.px < MIN_PX)
    .map((t) => ({ file, text: t.text, px: Math.round(t.px * 10) / 10 }))
}

const figuresOf = (episode: string): string[] => {
  const [course = '', slug = ''] = episode.split('/')
  const dir = join(COURSES, course, 'episodes', slug, 'figures')
  return readdirSync(dir).filter((f) => f.endsWith('.svg')).map((f) => join(dir, f))
}

describe('figure text size at 900 px wide', () => {
  test('the measure sees scale and viewBox width', () => {
    const svg = '<svg viewBox="0 0 1800 900"><g transform="scale(2)"><text font-size="10">x</text></g></svg>'
    expect(renderedSizes(svg)).toEqual([{ text: 'x', px: 10 }])
  })

  test('the rule catches text under 10 px', () => {
    const svg = '<svg viewBox="0 0 1200 800"><text font-size="13">a</text><text font-size="14">b</text></svg>'
    expect(smallText('f.svg', svg)).toEqual([{ file: 'f.svg', text: 'a', px: 9.8 }])
  })

  test('every MATH 101 episode is measured', () => {
    expect(EPISODES).toHaveLength(7)
  })

  for (const episode of EPISODES) {
    test(`${episode}: no text renders under ${MIN_PX} px`, () => {
      const small = figuresOf(episode).flatMap((f) => smallText(f.split('/').pop()!, readFileSync(f, 'utf8')))
      expect(small).toEqual([])
    })
  }
})
