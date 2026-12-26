// What the campus map shows of the plan (backlog/docs/specs, the campus catalogue): which planned schools take a staked site and
// which open school has courses still to come. A pure rule over the product page's own join (product/planView.ts), so the map
// and the Pizza Center read one plan and one set of states.
import type { Catalogue } from '../catalogue'
import type { SchoolBlock, Tile } from '../product/planView'

/** A planned school with no drawn school: its plan code, its title, how many courses the plan gives it, and its block as the Pizza Center draws it (`tiles`, for the school card). */
export type PlanSite = { code: string; title: string; n: number; tiles: Tile[] }
/** A drawn school that is in the plan: its slug, its plan code and title, how many of its planned courses are not live, and its block (`tiles`). */
export type PlanMore = { school: string; code: string; title: string; n: number; tiles: Tile[] }
export type PlanOnMap = { sites: PlanSite[]; more: PlanMore[] }

/** The plan's own blocks have a purpose; a block of live courses the plan does not list has none. */
const planned = (b: SchoolBlock) => b.purpose !== null

export function planOnMap(view: SchoolBlock[], drawn: Catalogue): PlanOnMap {
  const sites: PlanSite[] = []
  const more: PlanMore[] = []
  for (const block of view.filter(planned)) {
    const courses = block.tiles.filter((t) => t.code !== null)
    // The coded tiles count and set the slabs; the card gets the whole block, a live course the plan does not list included.
    const school = drawn.schools.find((s) => s.title === block.title) // rule: planned-school-has-no-drawn-school
    if (!school) {
      sites.push({ code: block.key, title: block.title, n: courses.length, tiles: block.tiles })
      continue
    }
    const n = courses.filter((t) => t.state !== 'live').length
    if (n > 0) more.push({ school: school.slug, code: block.key, title: block.title, n, tiles: block.tiles })
  }
  return { sites, more }
}
