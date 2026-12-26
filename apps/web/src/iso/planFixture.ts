import type { Catalogue } from '../catalogue'
import { curriculum } from '../product/curriculum'
import { PLAN, STARTED } from '../product/plan'
import { planView } from '../product/planView'
import { planOnMap, type PlanOnMap } from './planSites'

// For tests only: the real plan joined to a catalogue, as the campus page does it.
export const planFor = (cat: Catalogue): PlanOnMap => planOnMap(planView(PLAN, STARTED, curriculum(cat, {})), cat)

const ep = { slug: 'e1', title: 'E1', lesson: 'L1' }
const seasons = [{ slug: 's1', title: 'Season 1', episodes: [ep] }]
// The live campus as courses/campus.json draws it: Mathematics on slot (0, 1) with two halls, the sample school hidden.
export const liveCatalogue: Catalogue = {
  schools: [
    {
      slug: 'mathematics',
      title: 'Mathematics',
      slot: { i: 0, j: 1 },
      courses: [
        { slug: 'essential-maths', title: 'Essential Maths and Stats', seasons },
        { slug: 'math-101', title: 'MATH 101: Maths for AI, the essentials', seasons },
      ],
    },
  ],
}
