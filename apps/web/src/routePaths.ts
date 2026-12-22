import { PAGES } from './episode/pageList'
import { PLACES } from './iso/placeSpecs'

// Every address the app answers, as plain data: no component and no stylesheet is imported here, so the
// browser suite can read the list too (backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md, "Scope"). routes.tsx builds the route
// table from it; routes.test.tsx fails when the two differ.

/** The addresses the live campus serves: the map itself ('') and every address that opens a window over it. */
export const CAMPUS_PATHS: string[] = [
  '',
  'registrar',
  'registrar/confirm',
  'notes',
  'course/:school/:course',
  // An episode's pages: lecture, practice, cheat sheet, flash cards, formulas and takeaways (docs/specs/episode-pages.md, "Routes").
  ...PAGES.map((p) => `course/:school/:course/:episode/${p.page}`),
  // The practice tests: a season's test and the course's final exam (docs/specs/practice-tests.md, "Addresses and the Test window").
  'course/:school/:course/seasons/:season/test',
  'course/:school/:course/test',
  ...PLACES.map((p) => `place/${p.id}`),
]

/** The sample campus. */
export const DEMO_PATH = 'demo'

/** Any other address: the not found page. */
export const NOT_FOUND_PATH = '*'

export const ROUTE_PATHS: string[] = [...CAMPUS_PATHS, DEMO_PATH, NOT_FOUND_PATH]
