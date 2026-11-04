import type { RouteObject } from 'react-router'
import { CampusMap } from './CampusMap'
import { Layout } from './AppLayout'
import { ErrorPage, NotFound, RootError } from './pages'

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
            { index: true, Component: CampusMap },
            ...extra,
            { path: '*', Component: NotFound },
          ],
        },
      ],
    },
  ]
}

export const routes = makeRoutes()
