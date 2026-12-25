// The flags of the plaza and the footpath: one stone paint, so one lattice from the fountain to the shop door and the kitchen bay
// (LLS-171 ground slice, spec section 6, "Flags"). The grid paint is anchored at the world origin.
import type { Paint } from '../../drawlist'
import { C, shade } from '../../shapes'

export const PAVER: Paint = { pattern: 'grid', a: C.doughTint, b: shade(C.dough, 0.1), cell: 1, joint: 0.08 }
