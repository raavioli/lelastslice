import type { RouteObject } from 'react-router'
import { DemoCampus, LiveCampus } from './CampusPage'
import { Layout } from './AppLayout'
import { ErrorPage, NotFound, RootError } from './pages'
import { ConfirmPage } from './ConfirmPage'
import { RegistrarPage } from './RegistrarPage'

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
            { index: true, Component: LiveCampus },
            { path: 'demo', Component: DemoCampus },
            { path: 'registrar', Component: RegistrarPage },
            { path: 'registrar/confirm', Component: ConfirmPage },
            ...extra,
            { path: '*', Component: NotFound },
          ],
        },
      ],
    },
  ]
}

export const routes = makeRoutes()
