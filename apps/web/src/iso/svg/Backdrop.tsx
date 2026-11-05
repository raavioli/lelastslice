// The map's backdrop: grass, and beyond the ground a far jungle of trees, so the
// map never shows bare paper whatever the window size or the pan. Rects in the
// scene's own coordinates, each sized to the viewport; the ground sheet
// (world.ts) paints the same grass over the first, and the jungle is clipped to
// beyond the ground. Drawn with SVG patterns, so the draw list does not grow.
import { memo } from 'react'
import type { Cam } from '../camera'
import { project, unproject } from '../iso'
import type { Rect } from '../layout'
import { hash3 } from '../jitter'
import { C, GRASS, shade } from '../shapes'
import { patternId } from '../drawlist'

const GRASS_FILL = `url(#${patternId(GRASS)})`
export const JUNGLE_ID = 'far-jungle'
const FEET_ID = 'far-jungle-feet'
const CLIP_ID = 'outside-ground'
const TILE_W = 144 // iso units; the tile repeats
const TILE_H = 72
const TREES = 52
const ZS_ = Math.sqrt(1.5) // iso.ts ZS, the vertical scale

const n3 = (v: number) => Math.round(v * 1000) / 1000

// One tile of trees drawn like the real ones (a trunk, a round crown, a soft
// shadow), seeded so every load draws the same. A tree near the tile's edge is
// drawn again on the far side, so the repeat has no seam.
const jungle = (() => {
  const out: { x: number; y: number; rad: number }[] = []
  for (let i = 0; i < TREES; i++) {
    out.push({ x: hash3(i, 1, 7) * TILE_W, y: hash3(i, 2, 7) * TILE_H, rad: 1 + hash3(i, 3, 7) * 0.6 })
  }
  return out.sort((a, b) => a.y - b.y) // lower trees paint over the ones behind
})()

// The tile in two layers, so each can be clipped by where its own pixels stand:
// the feet (shadow and trunk) and the crowns.
function Layer({ id, part }: { id: string; part: 'feet' | 'crowns' }) {
  const stroke = { stroke: C.ink, strokeWidth: 0.3, strokeLinejoin: 'round' as const }
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={TILE_W} height={TILE_H}>
      {jungle.flatMap((t, i) => {
        const crown = (2.4 + t.rad) * ZS_ // crown centre above the foot
        const R = t.rad * Math.SQRT2 * 0.82
        return [-1, 0, 1].flatMap((ox) =>
          [-1, 0, 1].flatMap((oy) => {
            const x = t.x + ox * TILE_W
            const y = t.y + oy * TILE_H
            // Skip a copy that lies wholly outside the tile.
            if (x + R < 0 || x - R > TILE_W || y + 1.5 < 0 || y - crown - R > TILE_H) return []
            return [
              part === 'feet' ? (
                <g key={`${i}:${ox}:${oy}`}>
                  <ellipse cx={n3(x + 0.8)} cy={n3(y + 0.4)} rx={n3(t.rad * 1.2)} ry={n3(t.rad * 0.6)} fill={shade(C.basilTint, 0.18)} />
                  <rect x={n3(x - 0.5)} y={n3(y - 2.4 * ZS_)} width={1} height={n3(2.4 * ZS_)} fill={shade(C.dough, 0.6)} {...stroke} />
                </g>
              ) : (
                <g key={`${i}:${ox}:${oy}`}>
                  <circle cx={n3(x)} cy={n3(y - crown)} r={n3(R)} fill={C.basil} {...stroke} />
                  <circle cx={n3(x - R * 0.3)} cy={n3(y - crown - R * 0.3)} r={n3(R * 0.45)} fill={shade(C.basil, -0.2)} />
                </g>
              ),
            ]
          }),
        )
      })}
    </pattern>
  )
}

// Memoised: it has no props and hundreds of elements, so a camera frame must not re-render it.
export const BackdropDefs = memo(function BackdropDefs() {
  return (
    <>
      <Layer id={FEET_ID} part="feet" />
      <Layer id={JUNGLE_ID} part="crowns" />
    </>
  )
})

// A rect as big as the viewport is in scene units, centred on the camera.
const viewBox = (cam: Cam, vw: number, vh: number) => {
  const w = vw / cam.s + 4
  const h = vh / cam.s + 4
  return { x: n3(cam.cx - w / 2), y: n3(cam.cy - h / 2), width: n3(w), height: n3(h) }
}

// The campus grass, under everything, wherever the camera looks.
export function Backdrop({ cam, vw, vh }: { cam: Cam; vw: number; vh: number }) {
  return <rect data-id="backdrop" pointerEvents="none" {...viewBox(cam, vw, vh)} fill={GRASS_FILL} />
}

// A tree stands on its foot and its crown rises above it, so a crown reaching
// onto the ground belongs to a tree standing beyond it. Each layer is clipped to
// outside the ground moved up by the height its pixels sit above the foot (the
// trunk about 1.5, the crown about 4.5): a tree whose foot is off the ground
// shows whole, one whose foot is on it not at all, give or take a unit or two.
const RISE = { feet: 1.5, crowns: 4.5 }

// The far jungle: painted just over the ground sheet, under everything on it.
export function FarJungle({ cam, vw, vh, ground }: { cam: Cam; vw: number; vh: number; ground: Rect }) {
  const b = viewBox(cam, vw, vh)
  // A view wholly inside the ground (with the rise of the clip) shows none of the jungle: draw nothing.
  const inside = [0, b.width].every((dx) =>
    [0, b.height].every((dy) =>
      [RISE.feet, RISE.crowns].every((rise) => {
        const w = unproject(b.x + dx, b.y + dy + rise)
        return w.x >= ground.x0 && w.x <= ground.x1 && w.y >= ground.y0 && w.y <= ground.y1
      }),
    ),
  )
  if (inside) return null
  const outer = `M${b.x} ${b.y}h${b.width}v${b.height}h${-b.width}Z`
  const hole = (rise: number) => {
    const corner = (x: number, y: number) => {
      const p = project(x, y)
      return `${n3(p.x)} ${n3(p.y - rise)}`
    }
    return `M${corner(ground.x0, ground.y0)}L${corner(ground.x1, ground.y0)}L${corner(ground.x1, ground.y1)}L${corner(ground.x0, ground.y1)}Z`
  }
  return (
    <>
      <clipPath id={`${CLIP_ID}-feet`}>
        <path d={outer + hole(RISE.feet)} clipRule="evenodd" />
      </clipPath>
      <clipPath id={`${CLIP_ID}-crowns`}>
        <path d={outer + hole(RISE.crowns)} clipRule="evenodd" />
      </clipPath>
      <rect data-id={FEET_ID} pointerEvents="none" {...b} fill={`url(#${FEET_ID})`} clipPath={`url(#${CLIP_ID}-feet)`} />
      <rect data-id={JUNGLE_ID} pointerEvents="none" {...b} fill={`url(#${JUNGLE_ID})`} clipPath={`url(#${CLIP_ID}-crowns)`} />
    </>
  )
}
