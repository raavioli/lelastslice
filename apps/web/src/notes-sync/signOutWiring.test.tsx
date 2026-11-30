import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, render, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout } from '../AppLayout'
import { DemoCampus } from '../CampusPage'
import { useAuth, type Auth } from '../auth/AuthContext'
import { addNote, createNotesStore, NOTES_KEY } from '../notesStore'
import { NotFound } from '../pages'
import { stubMapLayout } from '../test-helpers'

// The real Layout (AuthProvider, ProgressProvider, NotesSyncProvider) around the pages that have no campus windows:
// the demo and the 404 route. The provider wraps every route, so a sign out (made on the Registrar page) runs the
// notes' last push and wipe whichever route is mounted.
let auth: Auth
const Probe = ({ children }: { children: React.ReactNode }) => {
  auth = useAuth()
  return <>{children}</>
}
const routes: RouteObject[] = [
  {
    path: '/',
    Component: Layout,
    children: [
      { path: 'demo', element: <Probe><DemoCampus /></Probe> },
      { path: '*', element: <Probe><NotFound /></Probe> },
    ],
  },
]
const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
let pushed: { entity?: string; changes?: { entity: string; row: { text?: string } }[] }[]
let order: string[]
const PUSH_ANSWER_MS = 40

beforeEach(async () => {
  stubMapLayout()
  localStorage.clear()
  await Dexie.delete('lls-progress')
  pushed = []
  order = []
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      if (url === '/api/auth/logout') {
        order.push('logout')
        return new Response(null, { status: 204 })
      }
      if (url === '/api/me') return Response.json(me)
      if (url === '/api/sync/push') {
        if (body.changes?.some((c: { entity: string }) => c.entity === 'note')) {
          pushed.push(body)
          // The answer arrives well after the request, so a sign out that does not wait for the last push logs out first.
          await new Promise((r) => setTimeout(r, PUSH_ANSWER_MS))
          order.push(`push: ${body.changes.map((c: { row: { text?: string } }) => c.row.text).join(',')}`)
        }
        return Response.json({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 })
      }
      if (url === '/api/sync/pull') return Response.json({ userId: 'u1', changes: [], lastSeq: 0, more: false })
      return new Response('{}', { status: 404 })
    }),
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

describe('sign_out_on_demo_and_on_the_404_route_runs_the_notes_last_push_and_wipe', () => {
  it.each([['/demo'], ['/no/such/page']])('on %s', async (path) => {
    createNotesStore(localStorage).update((d) => addNote(d, 'isogridz/math', 'written signed out'))
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
    await waitFor(() => expect(auth?.state.status).toBe('in'))
    await waitFor(() => expect(pushed.length).toBeGreaterThan(0)) // first sign in uploads it
    expect(localStorage.getItem(NOTES_KEY)).toContain('written signed out')
    // Written after the sign in upload, so nothing pending is left for any push but the last one before the logout.
    createNotesStore(localStorage).update((d) => addNote(d, 'isogridz/math', 'written after sign in'))
    await act(() => auth.signOut())
    expect(order.at(-1)).toBe('logout')
    const late = order.findIndex((x) => x.includes('written after sign in'))
    expect(late).toBeGreaterThan(-1)
    expect(late).toBeLessThan(order.indexOf('logout'))
    expect(localStorage.getItem(NOTES_KEY) ?? '').not.toContain('written signed out')
    expect(auth.state.status).toBe('out')
  })
})
