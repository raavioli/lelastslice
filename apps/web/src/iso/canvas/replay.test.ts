import { describe, expect, it } from 'vitest'
import type { Cmd } from './commands'
import { replay, type Ctx, type ReplayEnv } from './replay'

// A recording fake of the parts of CanvasRenderingContext2D the renderer uses.
function fake() {
  const log: string[] = []
  const rec = (name: string) => (...a: unknown[]) => void log.push(`${name}(${a.map((x) => (Array.isArray(x) ? `[${x}]` : String(x))).join(',')})`)
  const state: Record<string, unknown> = {}
  const ctx = new Proxy(
    {
      createPattern: (tile: unknown) => {
        log.push('createPattern')
        return { tile, setTransform: (m: unknown) => log.push(`pat.setTransform(${JSON.stringify(m)})`) }
      },
    } as Record<string, unknown>,
    {
      get: (t, k: string) => (k in t ? t[k] : k in state ? state[k] : rec(k)),
      set: (_t, k: string, v) => {
        state[k] = v
        log.push(`${k}=${typeof v === 'object' ? 'pattern' : v}`)
        return true
      },
    },
  ) as unknown as Ctx
  return { ctx, log }
}
const env: ReplayEnv = {
  dpr: 2,
  tile: (w, h) => ({ w, h, getContext: () => fake().ctx }) as never,
}
const poly = (over: Partial<Extract<Cmd, { op: 'poly' }>> = {}): Cmd => ({
  op: 'poly',
  pts: [0, 0, 10, 0, 10, 10],
  fill: '#abc',
  stroke: null,
  alpha: 1,
  ...over,
})

describe('replay', () => {
  it('works in css pixels under the device pixel ratio', () => {
    const { ctx, log } = fake()
    replay(ctx, [{ op: 'clear', color: '#f8f0df', w: 200, h: 100 }, poly()], env)
    expect(log[0]).toBe('setTransform(2,0,0,2,0,0)')
    expect(log).toContain('fillRect(0,0,200,100)')
  })

  it('traces polygons in order, fills then strokes, with width, dash, join and cap set', () => {
    const { ctx, log } = fake()
    replay(ctx, [poly({ stroke: { color: '#000', width: 2.5, dash: [4, 2], join: 'miter', cap: 'round' } })], env)
    const at = (s: string) => log.findIndex((l) => l.startsWith(s))
    expect(at('moveTo(0,0)')).toBeLessThan(at('lineTo(10,0)'))
    expect(at('fill()')).toBeLessThan(at('stroke()'))
    expect(log).toContain('lineWidth=2.5')
    expect(log).toContain('setLineDash([4,2])')
    expect(log).toContain('lineJoin=miter')
    expect(log).toContain('lineCap=round')
    expect(log).toContain('closePath()')
  })

  it('clears the dash for solid strokes so one shape cannot leak into the next', () => {
    const { ctx, log } = fake()
    replay(ctx, [poly({ stroke: { color: '#000', width: 1, dash: null, join: 'round', cap: 'butt' } })], env)
    expect(log).toContain('setLineDash([])')
  })

  it('sets text through its own matrix, under the pixel ratio', () => {
    const { ctx, log } = fake()
    replay(ctx, [{ op: 'text', text: 'Hi', m: [5, 2.5, 0, 5, 110, 70], size: 100, font: 'display', fill: '#123', alpha: 1 }], env)
    expect(log).toContain('setTransform(10,5,0,10,220,140)')
    expect(log.some((l) => l.startsWith('font=100px') && l.includes('Gochi Hand'))).toBe(true)
    expect(log).toContain('fillText(Hi,0,0)')
  })

  it('fills a ground pattern from one tile per replay, placed by the pattern matrix', () => {
    const { ctx, log } = fake()
    const p = poly({ fill: { pattern: 'checker', a: '#aaa', b: '#bbb', cell: 2, m: [10, 5, -10, 5, 70, 40] } })
    replay(ctx, [p, p], env)
    expect(log.filter((l) => l === 'createPattern')).toHaveLength(1)
    const sets = log.filter((l) => l.startsWith('pat.setTransform'))
    expect(sets).toHaveLength(2)
    expect(sets[0]).toContain('"e":70,"f":40') // translation passes through unscaled
  })

  it('draws hatch lines clipped to the polygon at their alpha', () => {
    const { ctx, log } = fake()
    replay(ctx, [{ op: 'hatch', clip: [0, 0, 10, 0, 10, 10], segs: [1, 1, 2, 2, 3, 3, 4, 4], spacing: 6, alpha: 0.32, color: '#2b2b2b', width: 0.5 }], env)
    expect(log).toContain('clip()')
    expect(log.filter((l) => l.startsWith('moveTo')).length).toBeGreaterThanOrEqual(3)
    expect(log).toContain('globalAlpha=0.32')
    expect(log).toContain('lineWidth=0.5')
    expect(log.indexOf('save()')).toBeLessThan(log.indexOf('clip()'))
    expect(log.lastIndexOf('restore()')).toBeGreaterThan(log.indexOf('stroke()'))
  })

  it('paints a label halo under its fill', () => {
    const { ctx, log } = fake()
    replay(ctx, [{ op: 'label', text: 'A', x: 5, y: 6, size: 22, font: 'display', fill: '#2b2b2b', halo: { color: '#faf6ef', width: 4 } }], env)
    expect(log.indexOf('strokeText(A,5,6)')).toBeGreaterThan(-1)
    expect(log.indexOf('strokeText(A,5,6)')).toBeLessThan(log.indexOf('fillText(A,5,6)'))
    expect(log).toContain('textAlign=center')
  })
})
