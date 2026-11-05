import type { RouteObject } from 'react-router'
import { DemoCampus, LiveCampus } from './CampusPage'
import { Layout } from './AppLayout'
import { PLACES } from './iso/placeSpecs'
import { EpisodeLoading, ErrorPage, NotFound, RootError } from './pages'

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
            // An episode's lecture, handout or deck: a page of its own, loaded on
            // demand so KaTeX never reaches the campus (docs/specs/episode-pages.md).
            {
              path: 'course/:school/:course/:episode/:part',
              HydrateFallback: EpisodeLoading,
              // The function form: the object form breaks a second router built from the same routes (React Router 8.5.1).
              lazy: async () => ({ Component: (await import('./episode/EpisodePage')).EpisodePage }),
            },
            ...extra,
            { path: '*', Component: NotFound },
          ],
        },
      ],
    },
  ]
}

export const routes = makeRoutes()
