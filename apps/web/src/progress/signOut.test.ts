import { describe, expect, it, vi } from 'vitest'
import { lastSyncAndClear } from './signOut'

const base = () => ({
  userId: 'u1' as string | null,
  signal: new AbortController().signal,
  pause: vi.fn(async () => {}),
  sync: vi.fn(async (_u: string) => {}),
  clear: vi.fn(async (_u: string) => true),
})

describe('lastSyncAndClear', () => {
  it('pauses, makes the last sync, then clears for that account', async () => {
    const a = base()
    await lastSyncAndClear(a)
    expect(a.pause).toHaveBeenCalled()
    expect(a.sync).toHaveBeenCalledWith('u1')
    expect(a.clear).toHaveBeenCalledWith('u1')
  })
  it('clears even when the last sync fails (clearing itself keeps unpushed rows)', async () => {
    const a = base()
    a.sync.mockRejectedValue(new Error('offline'))
    await lastSyncAndClear(a)
    expect(a.clear).toHaveBeenCalledWith('u1')
  })
  it('does not clear if the sign out timed out while the sync was still going', async () => {
    const a = base()
    const ctl = new AbortController()
    a.signal = ctl.signal
    a.sync.mockImplementation(async () => {
      ctl.abort() // the five seconds ran out; then the sync finally returns
    })
    await lastSyncAndClear(a)
    expect(a.clear).not.toHaveBeenCalled()
  })
  it('does nothing at all if it timed out before the runner even paused', async () => {
    const a = base()
    const ctl = new AbortController()
    a.signal = ctl.signal
    a.pause.mockImplementation(async () => ctl.abort())
    await lastSyncAndClear(a)
    expect(a.sync).not.toHaveBeenCalled()
    expect(a.clear).not.toHaveBeenCalled()
  })
  it('does nothing when nobody was signed in', async () => {
    const a = base()
    a.userId = null
    await lastSyncAndClear(a)
    expect(a.sync).not.toHaveBeenCalled()
    expect(a.clear).not.toHaveBeenCalled()
  })
})
