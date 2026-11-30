import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { render, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Layout } from '../AppLayout'
import { NotFound } from '../pages'
import { addNote, createNotesStore } from '../notesStore'
import { stubMapLayout } from '../test-helpers'

// The real Layout around the 404 page: a run that ends because another tab cleared the device must ask the auth
// session who is signed in, as a stale session does (doc-7 section 5), so this tab does not keep the old account.
const routes: RouteObject[] = [{ path: '/', Component: Layout, children: [{ path: '*', element: <NotFound /> }] }]
const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
let authCalls: number
let pullStatus: number
let pulls: number

beforeEach(async () => {
  stubMapLayout()
  localStorage.clear()
  await Dexie.delete('lls-progress')
  authCalls = 0
  pullStatus = 200
  pulls = 0
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/me') {
        // The auth provider asks first (twice under StrictMode); the notes run's whoami comes from syncNotes: another
        // tab signs out and wipes while it waits.
        const from = String(new Error().stack)
        if (from.includes('AuthContext')) authCalls++
        if (from.includes('syncNotes') && pullStatus === 200) createNotesStore(localStorage).clear()
        return Response.json(me)
      }
      if (url === '/api/sync/push') return Response.json({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 })
      if (url === '/api/sync/pull') {
        // Only the notes run's pull counts; progress pulls the same URL for its own entity.
        if (JSON.parse(String(init?.body ?? '{}')).entity === 'note') pulls++
        if (pullStatus !== 200) return new Response('{}', { status: pullStatus })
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

describe('a_run_ended_by_another_tabs_wipe_refreshes_the_session', () => {
  it('the auth provider asks /api/me again (more than its two StrictMode loads)', async () => {
    createNotesStore(localStorage).update((d) => addNote(d, 'isogridz/math', 'n'))
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/no/such/page'] })} />)
    await waitFor(() => expect(authCalls).toBeGreaterThan(2))
  })

  it('an_ordinary_failed_run_does_not_ask_the_auth_session_again', async () => {
    pullStatus = 500
    createNotesStore(localStorage).update((d) => addNote(d, 'isogridz/math', 'n'))
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/no/such/page'] })} />)
    await waitFor(() => expect(pulls).toBeGreaterThan(0))
    await new Promise((r) => setTimeout(r, 200))
    expect(authCalls).toBe(2) // only the auth provider's two StrictMode loads
  })
})
