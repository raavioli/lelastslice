import oliveUrl from './olive.svg'
import orderTicketUrl from './order-ticket.svg'
import ovenUrl from './oven.svg'
import pantryLedgerUrl from './pantry-ledger.svg'
import pizzaFamilyUrl from './pizza-margherita-family.svg'
import tallyBoardUrl from './tally-board.svg'

/** The address of each picture, by the kit name a place spec gives it (iso/placeSpecs.ts). */
export const placeArt: Record<string, string> = {
  'pantry-ledger': pantryLedgerUrl,
  'tally-board': tallyBoardUrl,
  olive: oliveUrl,
  'pizza-margherita-family': pizzaFamilyUrl,
  oven: ovenUrl,
  'order-ticket': orderTicketUrl,
}

/** The viewBox size of each picture (art.test.ts holds it to the file), so an img is given its own ratio and does not leave empty space. */
export const PLACE_ART_BOX: Record<string, readonly [number, number]> = {
  'pantry-ledger': [380, 300],
  'tally-board': [320, 240],
  olive: [110, 80],
  'pizza-margherita-family': [260, 260],
  oven: [380, 360],
  'order-ticket': [170, 240],
}

/** The width and height attributes of a picture drawn `width` wide, in the ratio of its viewBox. */
export function artSize(name: string, width: number): { width: number; height: number } {
  const [w, h] = PLACE_ART_BOX[name]!
  return { width, height: Math.round((width * h) / w) }
}
