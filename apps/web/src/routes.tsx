import type { RouteObject } from 'react-router'
import { DemoCampus, LiveCampus } from './CampusPage'
import { Layout } from './AppLayout'
import { ErrorPage, NotFound, RootError } from './pages'
import { CAMPUS_PATHS, DEMO_PATH, NOT_FOUND_PATH } from './routePaths'

// The campus component draws everything for these addresses; the child routes only claim the paths.
const NoPage = () => null

/**
 * Data mode routes. A pathless child route carries the errorElement so a
 * throwing page keeps the header and footer around the error page.
 * `extra` lets tests add routes inside that boundary.
 */
export function makeRoutes(extra: RouteObject[] = []): RouteObject[] {
  return [
    {
      path: '/',
      Component: Layout,
      errorElement: <RootError />,
      children: [
        {
          errorElement: <ErrorPage />,
          children: [
            // The campus and its windows: one component serves every address
            // that opens a window, so the campus stays mounted between them.
            // An episode's lecture, practice, handout or deck opens in the Episode window
            // (docs/specs/episode-pages.md); any other part is not found. The addresses
            // live in routePaths.ts, which the accessibility scan reads too.
            {
              Component: LiveCampus,
              children: CAMPUS_PATHS.map((path) => (path === '' ? { index: true, Component: NoPage } : { path, Component: NoPage })),
            },
            { path: DEMO_PATH, Component: DemoCampus },
            ...extra,
            { path: NOT_FOUND_PATH, Component: NotFound },
          ],
        },
      ],
    },
  ]
}

export const routes = makeRoutes()
