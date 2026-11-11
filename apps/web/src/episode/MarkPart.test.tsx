import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth, type Auth } from '../auth/AuthContext'
import { createProgressStore, ProgressDb } from '../progress/store'
import { MarkPart } from './MarkPart'

// MarkPart under the real AuthProvider and no ProgressProvider: it uses a private store on the default
// database, which the test seeds, so the device's owner is under the test's control.
let auth: Auth
function Grab() {
  auth = useAuth()
  return null
}
const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
let meCalls: number
let logout: () => Response | Promise<Response>

beforeEach(async () => {
  await Dexie.delete('lls-progress')
  meCalls = 0
  logout = () => new Response(null, { status: 204 })
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/logout') return logout()
      if (url === '/api/me') {
        meCalls++
        return new Response(JSON.stringify(me), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

async function mount() {
  render(
    <AuthProvider>
      <Grab />
      <MarkPart course="c" episode="e" part="lecture" />
    </AuthProvider>,
  )
  await waitFor(() => expect(auth.state.status).toBe('in'))
  return screen.getByRole('button', { name: 'Mark lecture finished' })
}
const rows = () => new ProgressDb('lls-progress').progress.toArray()
const ownDevice = (owner: string | null) => (owner === null ? Promise.resolve() : createProgressStore(new ProgressDb('lls-progress')).adoptUser(owner))

describe('MarkPart, signed in', () => {
  it('marks when the device belongs to the signed in account', async () => {
    await ownDevice('u1')
    const button = await mount()
    await userEvent.click(button)
    await waitFor(async () => expect(await rows()).toHaveLength(1))
  })

  it('is refused, writes no row and asks /api/me again when the device now belongs to another account', async () => {
    await ownDevice('other')
    const button = await mount()
    const before = meCalls
    await userEvent.click(button)
    await waitFor(() => expect(meCalls).toBeGreaterThan(before))
    expect(await rows()).toEqual([])
  })

  it('is refused when another tab signed out and left the device with no owner', async () => {
    const button = await mount()
    const before = meCalls
    await userEvent.click(button)
    await waitFor(() => expect(meCalls).toBeGreaterThan(before))
    expect(await rows()).toEqual([])
  })
})

describe('MarkPart during a sign out', () => {
  it('is disabled while the logout request is in flight, and enabled again when it fails', async () => {
    await ownDevice('u1')
    let answer!: (r: Response) => void
    logout = () => new Promise<Response>((r) => (answer = r))
    const button = await mount()
    expect(button).toBeEnabled()
    let done!: Promise<void>
    act(() => {
      done = auth.signOut().catch(() => {})
    })
    await waitFor(() => expect(button).toBeDisabled())
    await act(async () => {
      answer(new Response(null, { status: 500 }))
      await done
    })
    expect(auth.state.status).toBe('in')
    expect(button).toBeEnabled()
  })
})
