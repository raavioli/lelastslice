import type { RouteObject } from 'react-router'
import { DemoCampus, LiveCampus } from './CampusPage'
import { Layout } from './AppLayout'
import { PLACES } from './iso/placeSpecs'
import { ErrorPage, NotFound, RootError } from './pages'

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
            {
              Component: LiveCampus,
              children: ['', 'registrar', 'registrar/confirm', 'notes', 'course/:school/:course', ...PLACES.map((p) => `place/${p.id}`)].map((path) => (path === '' ? { index: true, Component: NoPage } : { path, Component: NoPage })),
            },
            { path: 'demo', Component: DemoCampus },
            ...extra,
            { path: '*', Component: NotFound },
          ],
        },
      ],
    },
  ]
}

export const routes = makeRoutes()
