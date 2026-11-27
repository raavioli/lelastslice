// The campus lattice: where a school stands and which slot the next school
// takes (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Lattice and slots", "Slot order" and
// "Island sizes and the islet"). Pure functions of slots, nothing drawn here.
// Replacing `slotOrder` changes the order everywhere that asks for it.
import type { Slot } from '../catalogue'

export type { Slot }
export type Point = { x: number; y: number }

/** World units between two neighbouring slot centres. */
export const PITCH = 64

/** Slots held by islands that are not schools: the hub and the sports island. Same set as the validator's slot-reserved rule. */
export const RESERVED_SLOTS: readonly Slot[] = [
  { i: 0, j: 0 },
  { i: 1, j: 0 },
]

const isReserved = (s: Slot) => RESERVED_SLOTS.some((r) => r.i === s.i && r.j === s.j)

/** The world point of a slot's centre. */
export const slotCentre = (s: Slot): Point => ({ x: PITCH * s.i, y: PITCH * s.j })

// The 4r slots of ring r, clockwise on screen, from the ring's top row on the
// centre line (or just left of it). Screen x grows with i - j, screen y with i + j.
// The diamond is walked vertex to vertex from (-r, 0); one of the 4r steps is the start.
function ring(r: number): Slot[] {
  const walk: Slot[] = []
  const corners: [number, number][] = [[-r, 0], [0, -r], [r, 0], [0, r]]
  for (let c = 0; c < 4; c++) {
    const [ai, aj] = corners[c]!
    const [bi, bj] = corners[(c + 1) % 4]!
    for (let k = 0; k < r; k++) walk.push({ i: ai + ((bi - ai) * k) / r, j: aj + ((bj - aj) * k) / r })
  }
  const start = { i: -Math.ceil(r / 2), j: -Math.floor(r / 2) }
  const at = walk.findIndex((s) => s.i === start.i && s.j === start.j)
  return [...walk.slice(at), ...walk.slice(0, at)]
}

/** Every slot of rings 1 to `rings`, in the order schools take them, reserved slots skipped. */
export function slotOrder(rings: number): Slot[] {
  const out: Slot[] = []
  for (let r = 1; r <= rings; r++) {
    for (const s of ring(r)) if (!isReserved(s)) out.push(s) // rule: reserved-skipped
  }
  return out
}

/** The first `count` slots in slot order that no school holds; plot 1 is the slot the next school takes. */
export function freeSlots(held: readonly Slot[], count: number): Slot[] {
  const taken = new Set(held.map((s) => `${s.i},${s.j}`))
  const out: Slot[] = []
  for (let r = 1; out.length < count; r++) {
    for (const s of slotOrder(r).filter((x) => Math.abs(x.i) + Math.abs(x.j) === r)) {
      if (!taken.has(`${s.i},${s.j}`) && out.length < count) out.push(s) // rule: free-first
    }
  }
  return out
}

// How far an islet candidate stands from its slot's centre, toward the plaza, along each axis.
const ISLET_OFFSET = 22

// The slot a candidate point belongs to has neither index 0; (1, 1) comes first.
function* isletCandidates(): Generator<{ slot: Slot; at: Point }> {
  const first: Slot = { i: 1, j: 1 }
  const at = (s: Slot): Point => ({ x: PITCH * s.i - ISLET_OFFSET * Math.sign(s.i), y: PITCH * s.j - ISLET_OFFSET * Math.sign(s.j) })
  yield { slot: first, at: at(first) }
  for (let r = 2; ; r++) {
    for (const s of slotOrder(r).filter((x) => Math.abs(x.i) + Math.abs(x.j) === r)) {
      if (s.i !== 0 && s.j !== 0) yield { slot: s, at: at(s) }
    }
  }
}

/**
 * Where the olive islet stands: the first candidate whose slot holds no
 * school and for which `keepsGap` says the islet keeps the gap rule against
 * every island shown. `keepsGap` is the world's check; by default every
 * candidate keeps it.
 */
export function isletSite(schools: readonly Slot[], keepsGap: (site: Point) => boolean = () => true): Point {
  const held = new Set(schools.map((s) => `${s.i},${s.j}`))
  for (const c of isletCandidates()) {
    if (held.has(`${c.slot.i},${c.slot.j}`)) continue // rule: islet-slot-held
    if (keepsGap(c.at)) return c.at // rule: islet-gap
  }
  throw new Error('unreachable: the candidates never run out')
}
