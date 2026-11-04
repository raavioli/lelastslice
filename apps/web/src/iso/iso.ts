// Isometric (2:1 dimetric) projection for the campus spike.
//
// World space: x runs to the lower right of the screen, y to the lower left,
// z straight up. One world unit along x or y becomes a 2 by 1 diamond edge
// on screen. The vertical scale ZS = sqrt(1.5) makes the projection a true
// orthographic one (both projection rows orthogonal and of equal length), so
// a cube looks like a cube and the depth rule below is exact.

export const ZS = Math.sqrt(1.5)

export type Vec3 = { x: number; y: number; z: number }
export type Pt = { x: number; y: number }

// An axis aligned box: origin corner (x, y, z) and size (w along x, d along y, h along z).
export type Box3 = { x: number; y: number; z: number; w: number; d: number; h: number }

// World to iso screen units (before the camera scale and offset).
export function project(x: number, y: number, z = 0): Pt {
  return { x: x - y, y: (x + y) / 2 - z * ZS }
}

// Iso screen units back to the world point on the horizontal plane at height z.
export function unproject(sx: number, sy: number, z = 0): Vec3 {
  const sum = 2 * (sy + z * ZS) // x + y
  return { x: (sum + sx) / 2, y: (sum - sx) / 2, z }
}

// Distance toward the viewer along the view direction (1, 1, 1 / ZS).
// Larger means nearer, so it is drawn later.
export function depthOf(x: number, y: number, z: number): number {
  return x + y + z / ZS
}

export type Rect = { x: number; y: number; w: number; h: number }

// The screen rectangle that bounds a box's projection.
export function screenBounds(b: Box3): Rect {
  const left = b.x - (b.y + b.d)
  const right = b.x + b.w - b.y
  const top = (b.x + b.y) / 2 - (b.z + b.h) * ZS
  const bottom = (b.x + b.w + b.y + b.d) / 2 - b.z * ZS
  return { x: left, y: top, w: right - left, h: bottom - top }
}

// SVG points string for a list of world points.
export function pts(list: [number, number, number][]): string {
  return list
    .map(([x, y, z]) => {
      const p = project(x, y, z)
      return `${r(p.x)},${r(p.y)}`
    })
    .join(' ')
}

export const r = (n: number) => Math.round(n * 1000) / 1000
