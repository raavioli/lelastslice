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
let meSignedOut: boolean
let logout: () => Response | Promise<Response>

beforeEach(async () => {
  await Dexie.delete('lls-progress')
  meCalls = 0
  meSignedOut = false
  logout = () => new Response(null, { status: 204 })
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/logout') return logout()
      if (url === '/api/me') {
        meCalls++
        if (meSignedOut) return new Response('{"error":"signed_out"}', { status: 401 })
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

describe('MarkPart, in plain words', () => {
  it.each([
    ['handout', 'Mark cheat sheet read'],
    ['deck', 'Mark flash cards done'],
  ] as const)('names the %s button %s', async (part, name) => {
    render(
      <AuthProvider>
        <Grab />
        <MarkPart course="c" episode="e" part={part} />
      </AuthProvider>,
    )
    await waitFor(() => expect(auth.state.status).toBe('in'))
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })
})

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

  it('tells the learner to sign in on the first click after another tab signed out', async () => {
    const button = await mount()
    meSignedOut = true // the other tab signed out: the cookie is gone
    await userEvent.click(button)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sign in to save your progress.'))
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

describe('MarkPart, signed out (decision-7: refused)', () => {
  const signedOut = async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"signed_out"}', { status: 401 })))
    render(
      <AuthProvider>
        <Grab />
        <MarkPart course="c" episode="e" part="lecture" />
      </AuthProvider>,
    )
    await waitFor(() => expect(auth.state.status).toBe('out'))
  }
  const SAY = 'Sign in to save your progress.'

  it('saves nothing, keeps nothing on the device and tells the learner to sign in', async () => {
    await signedOut()
    const button = screen.getByRole('button', { name: 'Mark lecture finished' })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await userEvent.click(button)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(SAY))
    expect(await rows()).toEqual([])
    expect(screen.getByRole('button', { name: 'Mark lecture finished' })).toBeInTheDocument()
  })

  it('has its status line in the page before any click, and says it again on a second refused click', async () => {
    await signedOut()
    const line = screen.getByRole('status')
    const seen: string[] = []
    new MutationObserver(() => seen.push(line.textContent ?? '')).observe(line, { childList: true, characterData: true, subtree: true })
    const button = screen.getByRole('button', { name: 'Mark lecture finished' })
    await userEvent.click(button)
    await waitFor(() => expect(seen).toEqual([SAY]))
    await userEvent.click(button)
    await waitFor(() => expect(seen).toEqual([SAY, '', SAY])) // cleared and set again, so a screen reader announces it again
    expect(screen.getByRole('status')).toBe(line)
  })

  it('stops showing the prompt once the learner is signed in', async () => {
    await signedOut()
    await userEvent.click(screen.getByRole('button', { name: 'Mark lecture finished' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(SAY))
    await ownDevice('u1')
    act(() => auth.signIn(me))
    await waitFor(() => expect(auth.state.status).toBe('in'))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('does not tell a signed in learner to sign in', async () => {
    await ownDevice('u1')
    await userEvent.click(await mount())
    await waitFor(async () => expect(await rows()).toHaveLength(1))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
