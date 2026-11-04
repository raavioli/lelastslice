import { describe, expect, it } from 'vitest'
import type { DrawItem, Shape } from '../drawlist'
import { buildCommands, labelCommands, type Cmd, type Scene } from './commands'

const box = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1 }
const sq = (x: number, y: number, s: number, extra: Partial<Extract<Shape, { kind: 'poly' }>> = {}): Shape => ({
  kind: 'poly',
  pts: [x, y, x + s, y, x + s, y + s, x, y + s],
  fill: '#fff',
  stroke: null,
  ...extra,
})
const it_ = (id: string, shapes: Shape[], extra: Partial<DrawItem> = {}): DrawItem => ({ id, box, shapes, ...extra })

// Camera: iso (0,0) at the centre of a 200 x 100 viewport, 10 px per iso unit.
const scene = (items: DrawItem[], over: Partial<Scene> = {}): Scene => ({
  items,
  cam: { cx: 0, cy: 0, s: 10 },
  vw: 200,
  vh: 100,
  open: [],
  marked: new Set(),
  channel: null,
  ...over,
})
const ops = (c: Cmd[]) => c.map((x) => x.op)

describe('buildCommands', () => {
  it('starts with the paper background and keeps draw list order', () => {
    const cmds = buildCommands(scene([it_('a', [sq(0, 0, 1, { fill: '#111' })]), it_('b', [sq(1, 0, 1, { fill: '#222' })])]))
    expect(cmds[0]).toEqual({ op: 'clear', color: '#f8f0df', w: 200, h: 100 })
    const fills = cmds.filter((c) => c.op === 'poly').map((c) => (c.op === 'poly' ? c.fill : null))
    expect(fills).toEqual(['#111', '#222'])
  })

  it('maps iso points to pixels: (p - c) * s + viewport / 2', () => {
    const cmds = buildCommands(scene([it_('a', [sq(1, 2, 1)])], { cam: { cx: 1, cy: 1, s: 10 } }))
    const poly = cmds.find((c) => c.op === 'poly')!
    expect(poly.op === 'poly' && poly.pts).toEqual([100, 60, 110, 60, 110, 70, 100, 70])
  })

  it('keeps px strokes constant and scales iso strokes and their dashes with the zoom', () => {
    const px = { color: '#000', width: 1.5, unit: 'px' as const, dash: [2, 3] }
    const iso = { color: '#000', width: 0.2, unit: 'iso' as const, dash: [0.5, 1] }
    for (const s of [4, 10, 40]) {
      const cmds = buildCommands(
        scene([it_('a', [sq(0, 0, 1, { stroke: px }), sq(2, 0, 1, { stroke: iso })])], { cam: { cx: 0, cy: 0, s } }),
      )
      const [a, b] = cmds.filter((c) => c.op === 'poly')
      expect(a!.op === 'poly' && a!.stroke).toMatchObject({ width: 1.5, dash: [2, 3] })
      expect(b!.op === 'poly' && b!.stroke).toMatchObject({ width: 0.2 * s, dash: [0.5 * s, 1 * s] })
    }
  })

  it('carries join and cap with their SVG defaults (round join, butt cap)', () => {
    const cmds = buildCommands(
      scene([
        it_('a', [
          sq(0, 0, 1, { stroke: { color: '#000', width: 1, unit: 'px' } }),
          { kind: 'line', pts: [0, 0, 1, 1], stroke: { color: '#000', width: 1, unit: 'px', join: 'miter', cap: 'round' } },
        ]),
      ]),
    )
    const p = cmds.find((c) => c.op === 'poly')!
    const l = cmds.find((c) => c.op === 'line')!
    expect(p.op === 'poly' && p.stroke).toMatchObject({ join: 'round', cap: 'butt', dash: null })
    expect(l.op === 'line' && l.stroke).toMatchObject({ join: 'miter', cap: 'round' })
  })

  it('lays ground patterns on the ground plane: matrix [1 0.5 -1 0.5 0 0] scaled and moved by the camera', () => {
    const fill = { pattern: 'checker' as const, a: '#aaa', b: '#bbb', cell: 2 }
    const cmds = buildCommands(scene([it_('a', [sq(0, 0, 5, { fill })])], { cam: { cx: 3, cy: 1, s: 10 } }))
    const poly = cmds.find((c) => c.op === 'poly')!
    expect(poly.op === 'poly' && poly.fill).toEqual({ ...fill, m: [10, 5, -10, 5, 100 - 30, 50 - 10] })
  })

  it('hatches at a fixed 6 px screen spacing whatever the zoom, clipped to the polygon', () => {
    const counts: number[] = []
    for (const s of [10, 40]) {
      const cmds = buildCommands(scene([it_('a', [sq(0, 0, 60 / s, { hatch: true })])], { cam: { cx: 0, cy: 0, s } }))
      const h = cmds.find((c) => c.op === 'hatch')!
      expect(h.op === 'hatch' && h.clip.length).toBe(8)
      expect(h.op === 'hatch' && h.spacing).toBe(6)
      expect(h.op === 'hatch' && h.alpha).toBeCloseTo(0.32)
      counts.push(h.op === 'hatch' ? h.segs.length / 4 : 0)
    }
    expect(counts[0]).toBe(counts[1]) // same screen size, same number of lines
    expect(counts[0]).toBeGreaterThan(8)
    // Consecutive lines are 6 px apart.
    const h = buildCommands(scene([it_('a', [sq(0, 0, 6, { hatch: true })])])).find((c) => c.op === 'hatch')!
    if (h.op !== 'hatch') throw new Error('no hatch')
    const [x1, y1, x2, y2] = [h.segs[0]!, h.segs[1]!, h.segs[4]!, h.segs[5]!]
    expect(Math.hypot(x2 - x1, y2 - y1)).toBeGreaterThan(0)
    const dx = h.segs[4]! - h.segs[0]!
    const dy = h.segs[5]! - h.segs[1]!
    const ex = [Math.cos((40 * Math.PI) / 180), Math.sin((40 * Math.PI) / 180)]
    expect(Math.abs(dx * ex[0]! + dy * ex[1]!)).toBeCloseTo(6, 5)
  })

  it('builds the text matrix: camera times the iso matrix, glyph size folded in', () => {
    const t: Shape = { kind: 'text', text: 'Hi', m: [1, 0.5, 0, 1, 2, 3], size: 50, font: 'display', fill: '#123' }
    const cmds = buildCommands(scene([it_('a', [t])], { cam: { cx: 1, cy: 1, s: 10 } }))
    const c = cmds.find((x) => x.op === 'text')!
    if (c.op !== 'text') throw new Error('no text')
    expect(c.m).toEqual([5, 2.5, 0, 5, 100 + 10 * (2 - 1), 50 + 10 * (3 - 1)])
    expect(c).toMatchObject({ text: 'Hi', font: 'display', fill: '#123', size: 100 })
  })

  it('applies fades: roof lifts and fades, a shut building is untouched, hidden items are skipped', () => {
    const roof = it_('roof', [sq(0, 0, 1)], { fade: { building: 0, part: 'roof' } })
    const wall = it_('wall', [sq(0, 0, 1)], { fade: { building: 0, part: 'front' } })
    const shut = buildCommands(scene([roof, wall], { open: [0] }))
    expect(shut.filter((c) => c.op === 'poly').map((c) => (c.op === 'poly' ? c.alpha : -1))).toEqual([1, 1])
    const mid = buildCommands(scene([roof, wall], { open: [0.3] }))
    const [r, w] = mid.filter((c) => c.op === 'poly')
    expect(r!.op === 'poly' && r!.alpha).toBeLessThan(1)
    expect(r!.op === 'poly' && r!.pts[1]).toBeCloseTo(50 - 0.3 * 7 * 10) // lifted by t * 7 iso units
    expect(w!.op === 'poly' && w!.alpha).toBe(1)
    const open = buildCommands(scene([roof, wall], { open: [1] }))
    expect(open.filter((c) => c.op === 'poly')).toHaveLength(0)
  })

  it('flickers items of the switching channel only', () => {
    const a = it_('a', [sq(0, 0, 1)], { channel: 1 })
    const b = it_('b', [sq(0, 0, 1)], { channel: 0 })
    const cmds = buildCommands(scene([a, b], { channel: { index: 1, alpha: 0.2 } }))
    expect(cmds.filter((c) => c.op === 'poly').map((c) => (c.op === 'poly' ? c.alpha : -1))).toEqual([0.2, 1])
  })

  it('draws the selection like the SVG highlight: ink strokes of the marked primary item go basil, 3 px', () => {
    const ink = { color: '#2b2b2b', width: 1.4, unit: 'px' as const }
    const other = { color: '#c4472f', width: 1, unit: 'px' as const }
    const a = it_('a', [sq(0, 0, 1, { stroke: ink }), sq(2, 0, 1, { stroke: other })], { hit: 't', primary: true })
    const b = it_('b', [sq(0, 0, 1, { stroke: ink })], { hit: 't' })
    const cmds = buildCommands(scene([a, b], { marked: new Set(['t']) }))
    const strokes = cmds.filter((c) => c.op === 'poly').map((c) => (c.op === 'poly' ? c.stroke : null))
    expect(strokes[0]).toMatchObject({ color: '#3e7c4f', width: 3 })
    expect(strokes[1]).toMatchObject({ color: '#c4472f', width: 1 })
    expect(strokes[2]).toMatchObject({ color: '#2b2b2b', width: 1.4 })
  })

  it('culls items wholly outside the viewport', () => {
    const far = it_('far', [sq(500, 500, 1)], { box: { x: 500, y: 500, z: 0, w: 1, d: 1, h: 1 } })
    expect(ops(buildCommands(scene([far])))).toEqual(['clear'])
  })
})

describe('labelCommands', () => {
  it('stamps each label at its pixel with the level font and the focus halo', () => {
    const cmds = labelCommands([
      { id: 'a', text: 'School', x: 10, y: 20, level: 'school', focus: false },
      { id: 'b', text: 'Item', x: 30, y: 40, level: 'item', focus: true },
    ])
    expect(cmds[0]).toMatchObject({ op: 'label', text: 'School', x: 10, y: 20, size: 22, font: 'display', halo: { color: '#faf6ef', width: 4 } })
    expect(cmds[1]).toMatchObject({ op: 'label', size: 13, font: 'body', halo: { color: '#f2cf5b', width: 9 } })
  })
})
