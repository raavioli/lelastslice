import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth, type Auth } from '../auth/AuthContext'
import { ProgressProvider, useProgress, useProgressStore } from './ProgressProvider'
import type { ProgressStore } from './store'

// The real AuthProvider around the real ProgressProvider: what a sign out does to the device's rows
// depends on whether the logout request succeeded.
let auth: Auth
let store: ProgressStore
// Every render's pair: what the auth state says and which account the device's rows belong to.
let seen: [string, string | null][]
function Grab() {
  auth = useAuth()
  store = useProgressStore()
  useProgress(store)
  seen.push([auth.state.status, store.ownerNow()])
  return null
}
const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
let logoutStatus: number
// /api/me: while hangMe is set, an ask made once the page knows the account (the sync's) waits here until the test releases it.
let hangMe: boolean
let urls: string[]
let hung: ((r: Response) => void)[]
const T1 = '2026-11-05T10:00:00.000Z'

beforeEach(async () => {
  seen = []
  await Dexie.delete('lls-progress')
  logoutStatus = 204
  hung = []
  hangMe = false
  urls = []
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url)
      if (url === '/api/auth/logout') return new Response(null, { status: logoutStatus })
      if (url === '/api/me') return hangMe && auth?.state.status === 'in' ? new Promise<Response>((r) => hung.push(r)) : Response.json(me)
      if (url === '/api/sync/push') return Response.json({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 })
      if (url === '/api/sync/pull') return Response.json({ userId: 'u1', changes: [], lastSeq: 0, more: false })
      return new Response('{}', { status: 404 })
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

async function signedInWithOnePushedRow() {
  render(
    <AuthProvider>
      <ProgressProvider>
        <Grab />
      </ProgressProvider>
    </AuthProvider>,
  )
  await waitFor(() => expect(store.ownerNow()).toBe('u1'))
  await store.mark('m', 'e', 'lecture', new Date(T1), 'u1')
  await store.confirmPushed(await store.pending(), 'u1')
}

describe('sign out through the providers', () => {
  it('keeps the rows and the owner when the logout fails, and stays signed in', async () => {
    logoutStatus = 500
    await signedInWithOnePushedRow()
    await act(async () => {
      await expect(auth.signOut()).rejects.toThrow()
    })
    expect(auth.state.status).toBe('in')
    expect(await store.owner()).toBe('u1')
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
  })

  it('has cleared the rows and the owner by the time sign out resolves', async () => {
    await signedInWithOnePushedRow()
    await act(() => auth.signOut())
    expect(await store.owner()).toBeNull()
    expect(store.snapshot()).toEqual({})
  })

  it('never shows the signed out state while the old account\'s rows are still on the device', async () => {
    await signedInWithOnePushedRow()
    await act(() => auth.signOut())
    expect(seen.some(([status]) => status === 'out')).toBe(true) // the control: the state did go out
    expect(seen.filter(([status, owner]) => status === 'out' && owner === 'u1')).toEqual([])
  })

  it('a sync that was hung before the sign out cannot adopt the old account again once the device is cleared', async () => {
    hangMe = true
    render(
      <AuthProvider>
        <ProgressProvider>
          <Grab />
        </ProgressProvider>
      </AuthProvider>,
    )
    await waitFor(() => expect(store.ownerNow()).toBe('u1'))
    await waitFor(() => expect(hung.length).toBeGreaterThan(0)) // the page's sync (once per StrictMode mount) is waiting on /api/me
    await act(() => auth.signOut()) // before() gives up waiting after about five seconds; the logout succeeds; the device is cleared
    expect(await store.owner()).toBeNull()
    await act(async () => {
      hung.forEach((r) => r(Response.json(me))) // the old sync's /api/me finally answers: u1
      await new Promise((r) => setTimeout(r, 200))
    })
    expect(await store.owner()).toBeNull()
  }, 20_000)

  it.each([['u1'], ['u2']])('a sync started after a successful sign out is alive: signing in again as %s syncs and owns the device', async (again) => {
    await signedInWithOnePushedRow()
    await act(() => auth.signOut())
    expect(await store.owner()).toBeNull()
    const pulls = () => urls.filter((u) => u === '/api/sync/pull').length
    const before = pulls()
    // The cookie now belongs to the account signing in.
    const next = { ...me, id: again }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url)
        if (url === '/api/me') return Response.json(next)
        if (url === '/api/sync/push') return Response.json({ userId: again, applied: 0, skipped: 0, lastSeq: 0 })
        if (url === '/api/sync/pull') return Response.json({ userId: again, changes: [], lastSeq: 0, more: false })
        return new Response('{}', { status: 404 })
      }),
    )
    act(() => auth.signIn(next))
    await waitFor(() => expect(pulls()).toBeGreaterThan(before))
    await waitFor(async () => expect(await store.owner()).toBe(again))
  })
})
