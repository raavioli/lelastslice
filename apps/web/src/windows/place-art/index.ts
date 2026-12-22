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
