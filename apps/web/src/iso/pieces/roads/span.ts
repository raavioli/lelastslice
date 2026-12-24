// The road layers are drawn as one shape each, by `unionPoly`. The bridge spans that once shared this file (LLS-45) went with the
// islands in LLS-171 slice 1: the peninsula is one landmass and has no road over water.
import type { Shape } from '../../drawlist'
import { poly } from '../../shapes'

type P3 = [number, number, number]

/**
 * Many flat rectangles as one shape, so a whole road layer is one SVG element.
 * The ring walks each rectangle, then steps to the next one and at the end
 * walks the same steps back; a step out and back encloses nothing, and with
 * no stroke it paints nothing. Every rectangle is walked the same way round,
 * so two that overlap, as roads do where they cross, stay filled.
 */
export function unionPoly(rects: readonly (readonly [number, number, number, number])[], z: number, fill: Parameters<typeof poly>[1]): Shape {
  const list: P3[] = []
  const firsts: P3[] = []
  for (const [x0, y0, x1, y1] of rects) {
    const first: P3 = [x0, y0, z]
    list.push(first, [x1, y0, z], [x1, y1, z], [x0, y1, z], first)
    firsts.push(first)
  }
  for (let k = firsts.length - 2; k >= 1; k--) list.push(firsts[k]!)
  return poly(list, fill, null)
}
