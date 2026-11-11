import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { afterSignOut, lastSync } from './signOut'
import { createProgressStore, ProgressDb } from './store'

const base = () => ({
  userId: 'u1' as string | null,
  signal: new AbortController().signal,
  pause: vi.fn(async () => {}),
  sync: vi.fn(async (_u: string) => {}),
})
const post = () => ({
  userId: 'u1' as string | null,
  clear: vi.fn(async (_u: string) => true),
  resume: vi.fn(),
})

describe('lastSync (before logout)', () => {
  it('pauses, then makes the last sync, and clears nothing', async () => {
    const a = base()
    await lastSync(a)
    expect(a.pause).toHaveBeenCalled()
    expect(a.sync).toHaveBeenCalledWith('u1')
  })
  it('does not throw when the last sync fails', async () => {
    const a = base()
    a.sync.mockRejectedValue(new Error('offline'))
    await expect(lastSync(a)).resolves.toBeUndefined()
  })
  it('does not sync if the sign out timed out before the runner even paused', async () => {
    const a = base()
    const ctl = new AbortController()
    a.signal = ctl.signal
    a.pause.mockImplementation(async () => ctl.abort())
    await lastSync(a)
    expect(a.sync).not.toHaveBeenCalled()
  })
  it('does nothing when nobody was signed in', async () => {
    const a = base()
    a.userId = null
    await lastSync(a)
    expect(a.sync).not.toHaveBeenCalled()
  })
})

describe('afterSignOut (after logout)', () => {
  it('clears for that account and resumes when the logout succeeded', async () => {
    const a = post()
    await afterSignOut(true, a)
    expect(a.clear).toHaveBeenCalledWith('u1')
    expect(a.resume).toHaveBeenCalled()
  })
  it('only resumes when the logout failed', async () => {
    const a = post()
    await afterSignOut(false, a)
    expect(a.clear).not.toHaveBeenCalled()
    expect(a.resume).toHaveBeenCalled()
  })
  it('resumes even if clearing throws', async () => {
    const a = post()
    a.clear.mockRejectedValue(new Error('idb'))
    await expect(afterSignOut(true, a)).rejects.toThrow()
    expect(a.resume).toHaveBeenCalled()
  })
  it.each([['resolves', true], ['rejects', false]])('resumes only after a clear that %s has settled', async (_name, ok) => {
    const a = post()
    let settle!: () => void
    a.clear.mockImplementation(() => new Promise<boolean>((res, rej) => (settle = () => (ok ? res(true) : rej(new Error('idb'))))))
    const done = afterSignOut(true, a).catch(() => {})
    await new Promise((r) => setTimeout(r, 20))
    expect(a.clear).toHaveBeenCalled()
    expect(a.resume).not.toHaveBeenCalled() // the clear is still running
    settle()
    await done
    expect(a.resume).toHaveBeenCalledTimes(1)
  })
  it('does not clear when nobody was signed in', async () => {
    const a = post()
    a.userId = null
    await afterSignOut(true, a)
    expect(a.clear).not.toHaveBeenCalled()
  })
  it('with the real store: rows and owner survive a failed logout, and go after a good one', async () => {
    const store = createProgressStore(new ProgressDb('signout-survive'))
    await store.adoptUser('u1')
    await store.mark('m', 'e', 'lecture', new Date('2026-11-05T10:00:00.000Z'), 'u1')
    const [row] = await store.pending()
    await store.confirmPushed([row!], 'u1')
    const steps = { userId: 'u1', clear: (u: string) => store.clearForSignOut(u), resume: () => {} }
    await afterSignOut(false, steps)
    expect(await store.owner()).toBe('u1')
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe('2026-11-05T10:00:00.000Z')
    await afterSignOut(true, steps)
    expect(await store.owner()).toBeNull()
    expect(store.snapshot()).toEqual({})
  })
})
