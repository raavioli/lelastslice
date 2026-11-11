import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { mergeTimes, type Times } from './merge'
import { createProgressStore, ProgressDb, SignedOutError, StaleSessionError, type ProgressStore } from './store'

let n = 0
let store: ProgressStore
let db: ProgressDb
beforeEach(() => {
  db = new ProgressDb(`test-${n++}`)
  store = createProgressStore(db)
})

const none: Times = { lectureDoneAt: null, handoutSeenAt: null, deckDoneAt: null }
const T1 = '2026-11-05T10:00:00.000Z'
const T2 = '2026-11-06T10:00:00.000Z'

describe('mergeTimes', () => {
  it('lets a value beat none, and the earlier of two values win', () => {
    expect(mergeTimes(none, { ...none, lectureDoneAt: T2 })).toEqual({ ...none, lectureDoneAt: T2 })
    expect(mergeTimes({ ...none, lectureDoneAt: T2 }, none)).toEqual({ ...none, lectureDoneAt: T2 })
    expect(mergeTimes({ ...none, deckDoneAt: T2 }, { ...none, deckDoneAt: T1 }).deckDoneAt).toBe(T1)
    expect(mergeTimes({ ...none, deckDoneAt: T1 }, { ...none, deckDoneAt: T2 }).deckDoneAt).toBe(T1)
  })
  it('is idempotent and commutative', () => {
    const a: Times = { lectureDoneAt: T1, handoutSeenAt: null, deckDoneAt: T2 }
    const b: Times = { lectureDoneAt: T2, handoutSeenAt: T2, deckDoneAt: null }
    expect(mergeTimes(a, a)).toEqual(a)
    expect(mergeTimes(a, b)).toEqual(mergeTimes(b, a))
  })
})

describe('marking progress', () => {
  it('records a part with the time, pending, and tells subscribers', async () => {
    let calls = 0
    store.subscribe(() => calls++)
    await store.adoptUser('u')
    await store.mark('math', 'ep1', 'lecture', new Date(T1), 'u')
    expect(store.snapshot()['math/ep1']).toEqual({ ...none, lectureDoneAt: T1 })
    expect((await store.pending()).map((r) => `${r.courseSlug}/${r.episodeSlug}`)).toEqual(['math/ep1'])
    expect(calls).toBeGreaterThan(0)
  })
  it('keeps the first time when a part is marked again, and does not turn pending back on', async () => {
    await store.adoptUser('u')
    await store.mark('math', 'ep1', 'handout', new Date(T1), 'u')
    const [row] = await store.pending()
    await store.confirmPushed([row!])
    expect(await store.pending()).toEqual([])
    await store.mark('math', 'ep1', 'handout', new Date(T2), 'u')
    expect(store.snapshot()['math/ep1']?.handoutSeenAt).toBe(T1)
    expect(await store.pending()).toEqual([])
  })
  it('refuses a mark when the device now belongs to another account', async () => {
    await store.adoptUser('a')
    await store.adoptUser('b')
    await expect(store.mark('m', 'e', 'lecture', new Date(T1), 'a')).rejects.toBeInstanceOf(StaleSessionError)
    expect(await store.pending()).toEqual([])
    expect(store.snapshot()).toEqual({})
  })
  it('accepts a mark for the current owner', async () => {
    await store.adoptUser('a')
    await store.mark('m', 'e', 'lecture', new Date(T1), 'a')
    await store.mark('m', 'e', 'deck', new Date(T1), 'a')
    expect(store.snapshot()['m/e']).toEqual({ ...none, lectureDoneAt: T1, deckDoneAt: T1 })
  })
  it('survives a reload: a new store on the same database sees the rows', async () => {
    const db = new ProgressDb('persist')
    const first = createProgressStore(db)
    await first.adoptUser('u')
    await first.mark('math', 'ep1', 'deck', new Date(T1), 'u')
    const again = createProgressStore(new ProgressDb('persist'))
    await again.load()
    expect(again.snapshot()['math/ep1']?.deckDoneAt).toBe(T1)
  })
})

describe('local change subscribers', () => {
  it('hear about marks but not about rows applied from the server', async () => {
    await store.adoptUser('u')
    let local = 0
    store.subscribeLocal(() => local++)
    await store.applyPull('u', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 1)
    expect(local).toBe(0)
    await store.mark('m', 'e', 'deck', new Date(T1), 'u')
    expect(local).toBe(1)
  })
})

describe('confirming a push', () => {
  it('clears pending only for rows unchanged since they were pushed', async () => {
    await store.adoptUser('u')
    await store.mark('m', 'a', 'lecture', new Date(T1), 'u')
    await store.mark('m', 'b', 'lecture', new Date(T1), 'u')
    const pushed = await store.pending()
    await store.mark('m', 'b', 'deck', new Date(T2), 'u') // changed while the push was in flight
    await store.confirmPushed(pushed)
    expect((await store.pending()).map((r) => r.episodeSlug)).toEqual(['b'])
  })
})

describe('applying remote rows', () => {
  it('merges by the rule and leaves nothing pending when the server already has everything', async () => {
    await store.adoptUser('u')
    await store.applyPull('u', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 1)
    expect(store.snapshot()['m/e']).toEqual({ ...none, lectureDoneAt: T1 })
    expect(await store.pending()).toEqual([])
  })
  it('keeps what only the device has, pending', async () => {
    await store.adoptUser('u')
    await store.mark('m', 'e', 'deck', new Date(T1), 'u')
    await store.applyPull('u', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T2 } }], 1)
    expect(store.snapshot()['m/e']).toEqual({ ...none, lectureDoneAt: T2, deckDoneAt: T1 })
    expect((await store.pending()).length).toBe(1)
  })
  it('does not move an earlier local time to a later remote one', async () => {
    await store.adoptUser('u')
    await store.mark('m', 'e', 'lecture', new Date(T1), 'u')
    await store.applyPull('u', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T2 } }], 1)
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
    expect((await store.pending()).length).toBe(1)
  })
})

describe('applying a pulled page for the wrong owner', () => {
  it('throws StaleSessionError and stores no row and no cursor', async () => {
    await store.adoptUser('u')
    await expect(store.applyPull('other', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 5)).rejects.toBeInstanceOf(StaleSessionError)
    expect(store.snapshot()).toEqual({})
    expect(await store.pending()).toEqual([])
    expect(await store.cursor()).toBe(0)
  })
})

describe('adopting a user on sign in', () => {
  it('does nothing for the same account again', async () => {
    await store.adoptUser('user-a')
    await store.applyPull('user-a', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 7)
    expect(await store.adoptUser('user-a')).toBe('same')
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
    expect(await store.cursor()).toBe(7)
  })
  it('drops another account\'s rows and cursor, so progress never leaks between accounts', async () => {
    await store.adoptUser('user-a')
    await store.mark('m', 'e', 'lecture', new Date(T1), 'user-a')
    await store.applyPull('user-a', [], 7)
    expect(await store.adoptUser('user-b')).toBe('switched')
    expect(store.snapshot()).toEqual({})
    expect(await store.pending()).toEqual([])
    expect(await store.cursor()).toBe(0)
    expect(await store.owner()).toBe('user-b')
  })
  it('keeps one device id per account, stable across switches, and different between accounts', async () => {
    const a = await store.deviceId('user-a')
    const b = await store.deviceId('user-b')
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(b).not.toBe(a)
    await store.adoptUser('user-a')
    await store.adoptUser('user-b')
    await store.adoptUser('user-a')
    expect(await store.deviceId('user-a')).toBe(a)
    expect(await store.deviceId('user-b')).toBe(b)
  })
  it('knows its owner at once, and whether it has loaded', async () => {
    expect(store.isLoaded()).toBe(false)
    await store.load()
    expect(store.isLoaded()).toBe(true)
    expect(store.ownerNow()).toBeNull()
    await store.adoptUser('user-a')
    expect(store.ownerNow()).toBe('user-a')
  })
  it('an adoption that read the owner earlier cannot wipe a mark made after another adoption finished', async () => {
    // Pause the first adoption between its read of the owner and its write.
    let open!: () => void
    const gate = new Promise<void>((r) => (open = r))
    let first = false
    const slow = createProgressStore(new ProgressDb('race'), {
      afterOwnerRead: () => {
        if (!first) return
        first = false
        return Dexie.waitFor(gate)
      },
    })
    await slow.adoptUser('user-a')
    first = true
    const p1 = slow.adoptUser('user-b') // reads owner a, then waits
    await new Promise((r) => setTimeout(r, 30))
    const p2 = slow.adoptUser('user-b')
    const m = slow.mark('m', 'e', 'lecture', new Date(T1), 'user-b')
    await new Promise((r) => setTimeout(r, 60))
    open()
    await Promise.all([p1, p2, m])
    expect(await slow.owner()).toBe('user-b')
    expect(slow.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
  })
})

describe('changes that must belong to the account that asked', () => {
  it('a push confirmation for another owner is refused and leaves the rows pending', async () => {
    await store.adoptUser('user-a')
    await store.mark('m', 'e', 'lecture', new Date(T1), 'user-a')
    const rows = await store.pending()
    await expect(store.confirmPushed(rows, 'user-b')).rejects.toBeInstanceOf(StaleSessionError)
    expect((await store.pending()).length).toBe(1)
    await store.confirmPushed(rows, 'user-a')
    expect(await store.pending()).toEqual([])
  })
  it('a pulled page for another owner applies neither rows nor cursor; for the owner it applies both together', async () => {
    await store.adoptUser('user-a')
    const page = [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }]
    await expect(store.applyPull('user-b', page, 12)).rejects.toBeInstanceOf(StaleSessionError)
    expect(store.snapshot()).toEqual({})
    expect(await store.cursor()).toBe(0)
    await store.applyPull('user-a', page, 12)
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
    expect(await store.cursor()).toBe(12)
  })
  it('claiming an ownerless store resets a cursor left over from the previous account', async () => {
    await db.meta.put({ key: 'cursor', value: 9000 }) // left over from before cursors were cleared with the owner
    expect(await store.adoptUser('user-b')).toBe('claimed')
    expect(await store.cursor()).toBe(0)
  })
})

describe('signing out', () => {
  it('clears rows, cursor and owner once everything is pushed, and keeps the device ids', async () => {
    await store.adoptUser('user-a')
    const id = await store.deviceId('user-a')
    await store.applyPull('user-a', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 4)
    expect(await store.clearForSignOut('user-a')).toBe(true)
    expect(store.snapshot()).toEqual({})
    expect(await store.cursor()).toBe(0)
    expect(await store.owner()).toBeNull()
    expect(store.ownerNow()).toBeNull()
    expect(await store.deviceId('user-a')).toBe(id)
  })
  it('keeps unpushed rows and the owner rather than lose them', async () => {
    await store.adoptUser('user-a')
    await store.mark('m', 'e', 'lecture', new Date(T1), 'user-a')
    expect(await store.clearForSignOut('user-a')).toBe(false)
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
    expect(await store.owner()).toBe('user-a')
  })
  it('does nothing if the device now belongs to someone else: a late sign out must not clear the next account', async () => {
    await store.adoptUser('user-a')
    await store.adoptUser('user-b') // B signed in while A's sign out was still hanging
    await store.applyPull('user-b', [{ course: 'm', episode: 'e', times: { ...none, lectureDoneAt: T1 } }], 4)
    expect(await store.clearForSignOut('user-a')).toBe(false)
    expect(store.snapshot()['m/e']?.lectureDoneAt).toBe(T1)
    expect(await store.owner()).toBe('user-b')
    expect(await store.cursor()).toBe(4)
  })
  it('refuses a mark made after the sign out, so the next account is handed nothing', async () => {
    await store.adoptUser('user-a')
    await store.clearForSignOut('user-a')
    await expect(store.mark('m', 'e', 'deck', new Date(T2), 'user-a')).rejects.toBeInstanceOf(StaleSessionError)
    await expect(store.mark('m', 'e', 'deck', new Date(T2))).rejects.toBeInstanceOf(SignedOutError)
    expect(await store.adoptUser('user-b')).toBe('claimed')
    expect(store.snapshot()).toEqual({})
    expect(await store.pending()).toEqual([])
  })
})

describe('marking while signed out (decision-7: refused)', () => {
  it.each([['no owner expected', undefined], ['null', null]])('refuses a mark with %s and keeps nothing', async (_name, who) => {
    await expect(store.mark('m', 'e', 'lecture', new Date(T1), who)).rejects.toBeInstanceOf(SignedOutError)
    expect(await db.progress.count()).toBe(0)
    expect(store.snapshot()).toEqual({})
  })
  it('refuses it even when the device still has an owner left over from a failed clear', async () => {
    await store.adoptUser('a')
    await expect(store.mark('m', 'e', 'lecture', new Date(T1), undefined)).rejects.toBeInstanceOf(SignedOutError)
    expect(await db.progress.count()).toBe(0)
  })
  it('hands the next account no rows that were on an ownerless device', async () => {
    await db.progress.put({ courseSlug: 'm', episodeSlug: 'e', lectureDoneAt: T1, handoutSeenAt: null, deckDoneAt: null, pending: 1, rev: 1 }) // left by an older version
    expect(await store.adoptUser('user-a')).toBe('claimed')
    expect(await db.progress.count()).toBe(0)
    expect(store.snapshot()).toEqual({})
    expect(await store.pending()).toEqual([])
  })
})
