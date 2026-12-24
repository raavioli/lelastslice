// The chimney of the wood oven of the Pizza Center, and its smoke (LLS-171 slice 2, spec section 6, "Chimney and smoke"). This file
// holds the chimney and the three puffs that rise from it.
import type { DrawItem } from '../../drawlist'
import type { Stroke } from '../../drawlist'
import { block, C, faces } from '../../shapes'
import { mover, type Mover } from './mover'
import { ball, sketch } from './sketch'

/** The chimney: a brick block on the back of the Pizza Center roof, over the oven. Three shapes. */
export function chimney(): DrawItem[] {
  const b = { x: 12.4, y: 5, z: 5.5, w: 1.2, d: 1.2, h: 1.6 }
  return [{ id: 'smoke/chimney', box: b, shapes: block(b, faces(C.brick), { hatch: false }), inert: true }]
}

const PUFF: Stroke = { color: C.inkSoft, width: 0.6, unit: 'px', join: 'round' }

/** The smoke: three puffs, a third of a cycle apart, each rising 1.3 in 5 seconds. In the still frame they stand stacked up the plume. */
export function smoke(opts: { reducedMotion: boolean }): Mover[] {
  return [0, 1, 2].map((k) => {
    const s = sketch()
    s.poly(ball([13, 5.6, 7.6 + 2.5 * k], 0.45 + 0.15 * k), C.paperLight, PUFF)
    const it = s.item(`smoke/puff-${k + 1}`, 0)
    return mover(it.id, it.box, it.shapes, { axis: 'z', by: 1.3, seconds: 5, phase: k / 3 }, opts)
  })
}
