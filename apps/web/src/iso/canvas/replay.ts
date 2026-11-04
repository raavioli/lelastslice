// Executes canvas commands (commands.ts) on a 2D context. Everything is in CSS
// pixels; the device pixel ratio is applied once, as the base transform.
import type { Cmd, Matrix, PxFill, PxStroke } from './commands'

export type Ctx = CanvasRenderingContext2D
export type TileCanvas = { getContext(id: '2d'): Ctx | null }
export type ReplayEnv = {
  dpr: number
  tile: (w: number, h: number) => TileCanvas // an offscreen canvas for pattern tiles
  cache?: Map<string, CanvasPattern> // keeps pattern tiles between frames
}

const FAMILY = {
  body: `"Patrick Hand", "Marker Felt", "Comic Sans MS", cursive`,
  display: `"Gochi Hand", "Patrick Hand", "Marker Felt", "Comic Sans MS", cursive`,
}

function trace(ctx: Ctx, pts: number[], close: boolean) {
  ctx.beginPath()
  ctx.moveTo(pts[0]!, pts[1]!)
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!)
  if (close) ctx.closePath()
}

function applyStroke(ctx: Ctx, s: PxStroke) {
  ctx.strokeStyle = s.color
  ctx.lineWidth = s.width
  ctx.lineJoin = s.join
  ctx.lineCap = s.cap
  if (s.join === 'miter') ctx.miterLimit = 10
  ctx.setLineDash(s.dash ?? [])
}

const pow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(1, n)))

// One period of the pattern drawn on a tile, mirroring the SVG pattern definitions.
function drawTile(c: Ctx, p: Exclude<PxFill, string>, size: number) {
  const u = size / (p.pattern === 'checker' ? 2 * p.cell : p.cell) // tile px per world unit
  c.fillStyle = p.a
  c.fillRect(0, 0, size, size)
  if (p.pattern === 'checker') {
    c.fillStyle = p.b
    c.fillRect(0, 0, size / 2, size / 2)
    c.fillRect(size / 2, size / 2, size / 2, size / 2)
  } else {
    // The SVG grid line is centred on the tile edge, so only half of it shows.
    const w = p.cell * 0.01 * u
    c.fillStyle = p.b
    c.fillRect(0, 0, size, w)
    c.fillRect(0, 0, w, size)
  }
}

function patternFor(ctx: Ctx, p: Exclude<PxFill, string>, env: ReplayEnv, cache: Map<string, CanvasPattern>): CanvasPattern | null {
  const period = p.pattern === 'checker' ? 2 * p.cell : p.cell
  const worldPx = Math.hypot(p.m[0], p.m[1]) * env.dpr
  const size = Math.min(1024, Math.max(16, pow2(period * worldPx)))
  const key = `${p.pattern}|${p.a}|${p.b}|${p.cell}|${size}`
  let pat = cache.get(key)
  if (!pat) {
    const tile = env.tile(size, size)
    const c = tile.getContext('2d')
    if (!c) return null
    drawTile(c, p, size)
    pat = ctx.createPattern(tile as unknown as CanvasImageSource, 'repeat') ?? undefined
    if (!pat) return null
    cache.set(key, pat)
  }
  const g = period / size // tile px to world units
  const [a, b, c, d, e, f] = p.m as Matrix
  pat.setTransform({ a: a * g, b: b * g, c: c * g, d: d * g, e, f })
  return pat
}

export function replay(ctx: Ctx, cmds: Cmd[], env: ReplayEnv): void {
  const cache = env.cache ?? new Map<string, CanvasPattern>()
  const base = () => ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0)
  base()
  for (const c of cmds) {
    if (c.op === 'clear') {
      ctx.globalAlpha = 1
      ctx.fillStyle = c.color
      ctx.fillRect(0, 0, c.w, c.h)
    } else if (c.op === 'poly') {
      ctx.globalAlpha = c.alpha
      trace(ctx, c.pts, true)
      if (c.fill !== null) {
        ctx.fillStyle = typeof c.fill === 'string' ? c.fill : (patternFor(ctx, c.fill, env, cache) ?? c.fill.a)
        ctx.fill()
      }
      if (c.stroke) {
        applyStroke(ctx, c.stroke)
        ctx.stroke()
      }
    } else if (c.op === 'line') {
      ctx.globalAlpha = c.alpha
      trace(ctx, c.pts, false)
      applyStroke(ctx, c.stroke)
      ctx.stroke()
    } else if (c.op === 'hatch') {
      if (c.segs.length === 0) continue
      ctx.save()
      trace(ctx, c.clip, true)
      ctx.clip()
      ctx.globalAlpha = c.alpha
      ctx.strokeStyle = c.color
      ctx.lineWidth = c.width
      ctx.setLineDash([])
      ctx.beginPath()
      for (let i = 0; i < c.segs.length; i += 4) {
        ctx.moveTo(c.segs[i]!, c.segs[i + 1]!)
        ctx.lineTo(c.segs[i + 2]!, c.segs[i + 3]!)
      }
      ctx.stroke()
      ctx.restore()
    } else if (c.op === 'text') {
      const [a, b, cc, d, e, f] = c.m
      ctx.setTransform(a * env.dpr, b * env.dpr, cc * env.dpr, d * env.dpr, e * env.dpr, f * env.dpr)
      ctx.globalAlpha = c.alpha
      ctx.font = `${c.size}px ${FAMILY[c.font]}`
      ctx.textAlign = 'start'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = c.fill
      ctx.fillText(c.text, 0, 0)
      base()
    } else {
      ctx.globalAlpha = 1
      ctx.font = `${c.size}px ${FAMILY[c.font]}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.lineJoin = 'round'
      ctx.setLineDash([])
      ctx.lineWidth = c.halo.width
      ctx.strokeStyle = c.halo.color
      ctx.strokeText(c.text, c.x, c.y)
      ctx.fillStyle = c.fill
      ctx.fillText(c.text, c.x, c.y)
    }
  }
  ctx.globalAlpha = 1
}
