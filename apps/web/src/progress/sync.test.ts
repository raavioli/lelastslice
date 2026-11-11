import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mergeTimes, type Times } from './merge'
import { createProgressStore, ProgressDb } from './store'
import { REQUEST_TIMEOUT_MS } from '../auth/client'
import { createSyncRunner, StaleSessionError, syncForUser, type Post } from './sync'

// A small stand-in for the server's two endpoints with the same rules: one
// session user per request (the cookie), a device id tied to the user who
// first used it, merge per field (earliest wins), log only real changes, page
// by seq, and the expectUser and userId checks.
type Entry = { seq: number; entity: string; key: { courseSlug: string; episodeSlug: string }; op: 'upsert'; row: Times; at: string }
type Account = { rows: Map<string, Times>; log: Entry[] }
const blank: Times = { lectureDoneAt: null, handoutSeenAt: null, deckDoneAt: null }

class FakeServer {
  accounts = new Map<string, Account>()
  devices = new Map<string, string>()
  calls: { path: string; body: any; user: string | null }[] = []
  failNext: { status: number; path?: string; body?: unknown } | null = null
  /** Called with each request before it is answered. */
  hook: ((path: string) => Promise<void>) | null = null
  /** Answer with this user id whatever the session says (a server that does not check expectUser). */
  lie: string | null = null
  ignoreExpect = false
  sessionUser: string | null = 'u1'
  /** Like the real bigserial, one counter for every account. */
  seq = 0
  /** A push holding this episode is refused with 400. */
  rejectEpisode: string | null = null
  /** Answer every push as if no episode were in the catalogue. */
  skipAll = false
  /** Refuse every push with 400, naming this change (undefined: naming none). */
  refuseAll: { index?: number } | null = null

  /** /api/me for a cookie that belongs to `u`. */
  whoami(u: string | null) {
    return async () => (u === null ? null : { id: u })
  }

  account(u: string): Account {
    let a = this.accounts.get(u)
    if (!a) this.accounts.set(u, (a = { rows: new Map(), log: [] }))
    return a
  }
  rowsOf = (u: string) => this.account(u).rows
  logOf = (u: string) => this.account(u).log

  /** A transport whose cookie belongs to `u`. */
  as(u: string | null): Post {
    return (path, body) => {
      this.sessionUser = u
      return this.post(path, body)
    }
  }

  post: Post = async (path, body) => {
    const b = body as any
    this.calls.push({ path, body: structuredClone(body), user: this.sessionUser })
    await this.hook?.(path)
    if (this.failNext && (!this.failNext.path || this.failNext.path === path)) {
      const { status, body } = this.failNext
      this.failNext = null
      return new Response(JSON.stringify(body ?? {}), { status })
    }
    const user = this.sessionUser
    if (user === null) return Response.json({ error: 'signed_out' }, { status: 401 })
    if (!this.ignoreExpect && b.expectUser && b.expectUser !== user) return Response.json({ error: 'wrong_user' }, { status: 409 })
    const owner = this.devices.get(b.deviceId)
    if (owner && owner !== user) return Response.json({ error: 'device' }, { status: 403 })
    this.devices.set(b.deviceId, user)
    const acct = this.account(user)
    const userId = this.lie ?? user
    if (path === '/api/sync/push') {
      if (this.refuseAll) return Response.json({ error: 'invalid', ...this.refuseAll }, { status: 400 })
      const bad = this.rejectEpisode ? b.changes.findIndex((c: any) => c.key.episodeSlug === this.rejectEpisode) : -1
      if (bad >= 0) return Response.json({ error: 'invalid', index: bad }, { status: 400 })
      if (this.skipAll) return Response.json({ userId, applied: 0, skipped: b.changes.length, lastSeq: 0 })
      let applied = 0
      for (const c of b.changes) {
        const k = `${c.key.courseSlug}/${c.key.episodeSlug}`
        const cur = acct.rows.get(k) ?? blank
        const merged = mergeTimes(cur, { lectureDoneAt: c.row.lectureDoneAt ?? null, handoutSeenAt: c.row.handoutSeenAt ?? null, deckDoneAt: c.row.deckDoneAt ?? null })
        if (JSON.stringify(merged) === JSON.stringify(cur)) continue
        acct.rows.set(k, merged)
        acct.log.push({ seq: ++this.seq, entity: 'episode_progress', key: c.key, op: 'upsert', row: merged, at: 'x' })
        applied++
      }
      return Response.json({ userId, applied, skipped: 0, lastSeq: acct.log.at(-1)?.seq ?? 0 })
    }
    const after: number = b.after ?? 0
    const limit: number = b.limit ?? 200
    const rest = acct.log.filter((e) => e.seq > after)
    const page = rest.slice(0, limit)
    return Response.json({ userId, changes: page, lastSeq: page.at(-1)?.seq ?? after, more: rest.length > limit })
  }
}

let n = 0
/** Sync as `u`, with the cookie belonging to `as` (default: `u`). */
const sync = (s: ReturnType<typeof createProgressStore>, u: string, as: string | null = u, o: { pageSize?: number } = {}) => syncForUser(s, u, server.as(as), { whoami: server.whoami(as), ...o })
/** A mark made by the signed in account `u`: the device is adopted by it first, as a sign in does. */
const markAs = async (s: ReturnType<typeof createProgressStore>, u: string, course: string, episode: string, part: 'lecture' | 'handout' | 'deck', at: Date) => {
  await s.adoptUser(u)
  await s.mark(course, episode, part, at, u)
}
const device = () => createProgressStore(new ProgressDb(`sync-${n++}`))
const T1 = '2026-11-05T10:00:00.000Z'
const T2 = '2026-11-06T10:00:00.000Z'
let server: FakeServer
beforeEach(() => {
  server = new FakeServer()
})
const paths = () => server.calls.map((c) => c.path)

describe('syncing a device', () => {
  it('pushes pending rows with the account\'s device id, confirms them, then pulls and stores the cursor', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await sync(a, 'u1')
    const push = server.calls.find((c) => c.path === '/api/sync/push')!
    expect(push.body.deviceId).toBe(await a.deviceId('u1'))
    expect(push.body.expectUser).toBe('u1')
    expect(push.body.changes).toEqual([{ entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: 'ep1' }, row: { lectureDoneAt: T1, handoutSeenAt: null, deckDoneAt: null } }])
    expect(server.calls.find((c) => c.path === '/api/sync/pull')!.body.expectUser).toBe('u1')
    expect(await a.pending()).toEqual([])
    expect(await a.cursor()).toBe(server.seq)
  })

  it('sends no request once its owner has gone away, even for a run already under way', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    let alive = true
    server.hook = async () => {} // no request may reach the server after the owner is gone
    const run = syncForUser(a, 'u1', server.as('u1'), { whoami: async () => ((alive = false), { id: 'u1' }), alive: () => alive })
    await expect(run).rejects.toThrow(/abandoned/)
    expect(server.calls).toEqual([])
    expect(await a.pending()).toHaveLength(1)
  })

  describe('a pull answer that cannot be trusted', () => {
    const pullWith = (extra: Record<string, unknown>, pulls: { n: number }): Post => async (path, body) => {
      if (path === '/api/sync/push') return Response.json({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 })
      pulls.n++
      void body
      return Response.json({ userId: 'u1', changes: [], ...extra })
    }
    it('stops after one round with an error when more is true but lastSeq does not advance', async () => {
      const a = device()
      await a.adoptUser('u1')
      await a.applyPull('u1', [], 5)
      const pulls = { n: 0 }
      await expect(syncForUser(a, 'u1', pullWith({ lastSeq: 5, more: true }, pulls), { whoami: server.whoami('u1') })).rejects.toThrow(/cursor/)
      expect(pulls.n).toBe(1)
      expect(await a.cursor()).toBe(5)
    })
    it.each([[undefined], ['9'], [null], [Number.NaN], [3]])('never stores %s as the cursor', async (bad) => {
      const a = device()
      await a.adoptUser('u1')
      await a.applyPull('u1', [], 5)
      const pulls = { n: 0 }
      await expect(syncForUser(a, 'u1', pullWith({ lastSeq: bad, more: false }, pulls), { whoami: server.whoami('u1') })).rejects.toThrow(/cursor/)
      expect(pulls.n).toBe(1)
      expect(await a.cursor()).toBe(5)
    })
    it('accepts an empty page that leaves the cursor where it was (negative control)', async () => {
      const a = device()
      await a.adoptUser('u1')
      await a.applyPull('u1', [], 5)
      const pulls = { n: 0 }
      await syncForUser(a, 'u1', pullWith({ lastSeq: 5, more: false }, pulls), { whoami: server.whoami('u1') })
      expect(await a.cursor()).toBe(5)
    })
  })

  it('does not push when nothing is pending', async () => {
    const a = device()
    await sync(a, 'u1')
    expect(paths()).toEqual(['/api/sync/pull'])
  })

  it('shows progress made on one device on another signed in as the same user', async () => {
    const a = device()
    const b = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await markAs(a, 'u1', 'math', 'ep1', 'deck', new Date(T2))
    await sync(a, 'u1')
    await sync(b, 'u1')
    expect(b.snapshot()['math/ep1']).toEqual({ lectureDoneAt: T1, handoutSeenAt: null, deckDoneAt: T2 })
    expect(await b.pending()).toEqual([])
  })

  it('merges a device\'s unpushed marks with the account\'s rows on sync, both ways', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await sync(a, 'u1')

    const b = device() // a second device of the account, with its own unpushed marks
    await markAs(b, 'u1', 'math', 'ep1', 'handout', new Date(T2))
    await markAs(b, 'u1', 'math', 'ep2', 'deck', new Date(T2))
    await sync(b, 'u1')
    const merged = { lectureDoneAt: T1, handoutSeenAt: T2, deckDoneAt: null }
    expect(b.snapshot()['math/ep1']).toEqual(merged)
    expect(b.snapshot()['math/ep2']?.deckDoneAt).toBe(T2)
    expect(server.rowsOf('u1').get('math/ep1')).toEqual(merged)

    await sync(a, 'u1')
    expect(a.snapshot()['math/ep1']).toEqual(merged)
    expect(a.snapshot()['math/ep2']?.deckDoneAt).toBe(T2)
  })

  it('lets a second account on the same browser sync, with its own device id, and keeps both accounts\' data apart', async () => {
    const shared = device()
    await markAs(shared, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await sync(shared, 'u1')

    await sync(shared, 'u2') // switched: u1's rows dropped locally
    expect(shared.snapshot()).toEqual({})
    await markAs(shared, 'u2', 'math', 'ep2', 'deck', new Date(T2))
    await sync(shared, 'u2')
    expect(await shared.pending()).toEqual([])
    expect(server.rowsOf('u2').get('math/ep2')?.deckDoneAt).toBe(T2)
    expect(server.rowsOf('u2').has('math/ep1')).toBe(false)

    await sync(shared, 'u1') // and back again
    expect(Object.keys(shared.snapshot())).toEqual(['math/ep1'])
    expect(server.rowsOf('u1').has('math/ep2')).toBe(false)
    const ids = new Set(server.calls.map((c) => c.body.deviceId))
    expect(ids.size).toBe(2)
    expect(server.devices.get(await shared.deviceId('u1'))).toBe('u1')
    expect(server.devices.get(await shared.deviceId('u2'))).toBe('u2')
  })

  it('does not push a previous account\'s progress to the next one', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await sync(a, 'u1')
    await markAs(a, 'u1', 'math', 'ep2', 'lecture', new Date(T1)) // pending, never pushed
    server.calls.length = 0
    await sync(a, 'u2')
    expect(paths()).toEqual(['/api/sync/pull'])
    expect(a.snapshot()).toEqual({})
  })

  it('pulls every page', async () => {
    for (let i = 0; i < 5; i++) server.logOf('u1').push({ seq: i + 1, entity: 'episode_progress', key: { courseSlug: 'm', episodeSlug: `e${i}` }, op: 'upsert', row: { ...blank, lectureDoneAt: T1 }, at: 'x' })
    const a = device()
    await sync(a, 'u1', undefined, { pageSize: 2 })
    expect(Object.keys(a.snapshot())).toHaveLength(5)
    expect(await a.cursor()).toBe(5)
    expect(paths().filter((p) => p === '/api/sync/pull')).toHaveLength(3)
  })

  it('ignores log entries for entities it does not know', async () => {
    server.logOf('u1').push({ seq: 1, entity: 'note', key: { courseSlug: 'm', episodeSlug: 'e' }, op: 'upsert', row: {} as Times, at: 'x' })
    const a = device()
    await sync(a, 'u1')
    expect(a.snapshot()).toEqual({})
    expect(await a.cursor()).toBe(1)
  })
})

describe('when the push fails', () => {
  it('still pulls, keeps the rows pending and reports the failure; a retry finishes the job', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    server.logOf('u1').push({ seq: 1, entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: 'ep9' }, op: 'upsert', row: { ...blank, deckDoneAt: T1 }, at: 'x' })
    server.failNext = { status: 500, path: '/api/sync/push' }
    await expect(sync(a, 'u1')).rejects.toThrow(/500/)
    expect(paths()).toEqual(['/api/sync/push', '/api/sync/pull'])
    expect(a.snapshot()['math/ep9']?.deckDoneAt).toBe(T1)
    expect((await a.pending()).length).toBe(1)
    await sync(a, 'u1')
    expect(await a.pending()).toEqual([])
    expect(server.logOf('u1').length).toBe(2)
  })

  it('drops a row the server names in a 400, logs it, and does not retry it forever', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    server.failNext = { status: 400, path: '/api/sync/push', body: { error: 'invalid', index: 0 } }
    await sync(a, 'u1') // does not throw
    expect(err).toHaveBeenCalled()
    expect(await a.pending()).toEqual([])
    expect(a.snapshot()['math/ep1']?.lectureDoneAt).toBe(T1) // still shown on this device
    err.mockRestore()
  })

  it('treats a 429 as temporary: the rows stay pending', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    server.failNext = { status: 429, path: '/api/sync/push' }
    await expect(sync(a, 'u1')).rejects.toThrow(/429/)
    expect((await a.pending()).length).toBe(1)
  })
})

describe('when the cookie is not the user the client thinks', () => {
  it('stops on a 409 before anything is applied or confirmed', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    // /api/me said u1, then the cookie changed before the push (a tab switch in between)
    await expect(syncForUser(a, 'u1', server.as('u2'), { whoami: server.whoami('u1') })).rejects.toBeInstanceOf(StaleSessionError)
    expect((await a.pending()).length).toBe(1)
    expect(server.logOf('u2')).toEqual([])
  })

  it('stops when an answer names another user, applying and confirming nothing', async () => {
    server.ignoreExpect = true
    server.lie = 'u2'
    server.logOf('u2').push({ seq: 1, entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: 'ep9' }, op: 'upsert', row: { ...blank, deckDoneAt: T1 }, at: 'x' })
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await expect(sync(a, 'u1')).rejects.toBeInstanceOf(StaleSessionError)
    expect((await a.pending()).length).toBe(1) // not confirmed
    expect(a.snapshot()['math/ep9']).toBeUndefined() // nothing from the other account
    expect(await a.cursor()).toBe(0)
  })

  it('stops on a 401: the session is gone', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await expect(syncForUser(a, 'u1', server.as(null), { whoami: server.whoami('u1') })).rejects.toBeInstanceOf(StaleSessionError)
    expect((await a.pending()).length).toBe(1)
  })

  it('applies nothing if the device changed owner while the request was in flight', async () => {
    server.logOf('u1').push({ seq: 1, entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: 'ep9' }, op: 'upsert', row: { ...blank, deckDoneAt: T1 }, at: 'x' })
    const a = device()
    server.hook = async (path) => {
      if (path === '/api/sync/pull') await a.adoptUser('u2')
    }
    await expect(sync(a, 'u1')).rejects.toThrow()
    expect(a.snapshot()).toEqual({})
    expect(await a.owner()).toBe('u2')
  })
})

describe('proving who is signed in before touching the store', () => {
  /** Two tabs: the same IndexedDB database, two store objects. */
  const twoTabs = () => {
    const name = `tabs-${n++}`
    return [createProgressStore(new ProgressDb(name)), createProgressStore(new ProgressDb(name))] as const
  }

  it('a stale tab that thinks A is signed in cannot wipe B\'s unpushed rows (the cookie is B\'s)', async () => {
    const [tabB, tabA] = twoTabs()
    await tabB.adoptUser('u2')
    await markAs(tabB, 'u2', 'math', 'ep1', 'lecture', new Date(T1)) // B's, unpushed
    await expect(sync(tabA, 'u1', 'u2')).rejects.toBeInstanceOf(StaleSessionError)
    expect(await tabB.owner()).toBe('u2')
    expect((await tabB.pending()).map((r) => r.episodeSlug)).toEqual(['ep1'])
    expect(server.calls).toEqual([]) // nothing was even sent
  })

  it('a stale tab cannot adopt an ownerless device for A when the cookie is B\'s', async () => {
    const [tabA] = twoTabs()
    await expect(sync(tabA, 'u1', 'u2')).rejects.toBeInstanceOf(StaleSessionError)
    expect(await tabA.owner()).toBeNull()
  })

  it('offline, it changes nothing either, and the failure is the network\'s, not a stale session', async () => {
    const [tabB, tabA] = twoTabs()
    await tabB.adoptUser('u2')
    await markAs(tabB, 'u2', 'math', 'ep1', 'lecture', new Date(T1))
    const offline = async () => {
      throw new TypeError('Failed to fetch')
    }
    const err = await syncForUser(tabA, 'u1', server.as('u2'), { whoami: offline }).catch((e) => e)
    expect(err).toBeInstanceOf(TypeError)
    expect(await tabB.owner()).toBe('u2')
    expect((await tabB.pending()).length).toBe(1)
  })

  it('a signed out cookie (401 from /api/me) is a stale session and changes nothing', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    await expect(sync(a, 'u1', null)).rejects.toBeInstanceOf(StaleSessionError)
    expect(await a.owner()).toBe('u1')
    expect((await a.pending()).length).toBe(1)
  })
})

describe('a sync in flight when the device is signed out or changes hands', () => {
  it('applies nothing and carries no cursor into the ownerless store', async () => {
    const a = device()
    for (let i = 0; i < 3; i++) server.logOf('u1').push({ seq: ++server.seq, entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: `ep${i}` }, op: 'upsert', row: { ...blank, deckDoneAt: T1 }, at: 'x' })
    server.hook = async (path) => {
      if (path === '/api/sync/pull') expect(await a.clearForSignOut('u1')).toBe(true) // the sign out lands mid-sync
    }
    await expect(sync(a, 'u1')).rejects.toBeInstanceOf(StaleSessionError)
    expect(a.snapshot()).toEqual({})
    expect(await a.cursor()).toBe(0)
    expect(await a.owner()).toBeNull()
  })

  it('a push confirmed after the owner changed leaves the new owner\'s rows pending', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'ep1', 'lecture', new Date(T1))
    server.hook = async (path) => {
      if (path === '/api/sync/push') await a.adoptUser('u2') // switched under the push
    }
    await expect(sync(a, 'u1')).rejects.toBeInstanceOf(StaleSessionError)
    expect(await a.owner()).toBe('u2')
  })

  it('a store claimed after sign out starts its cursor at 0, so the new account pulls its own early entries', async () => {
    const db = new ProgressDb(`sync-${n++}`)
    const a = createProgressStore(db)
    await db.meta.put({ key: 'cursor', value: 9000 }) // left over from the previous account
    server.logOf('u2').push({ seq: ++server.seq, entity: 'episode_progress', key: { courseSlug: 'math', episodeSlug: 'ep1' }, op: 'upsert', row: { ...blank, deckDoneAt: T1 }, at: 'x' })
    await sync(a, 'u2')
    expect(a.snapshot()['math/ep1']?.deckDoneAt).toBe(T1)
  })
})

describe('episodes the server skips', () => {
  it('count as accepted: the row stops being pending and is never resent', async () => {
    const a = device()
    await markAs(a, 'u1', 'math', 'gone', 'lecture', new Date(T1))
    server.skipAll = true
    await sync(a, 'u1')
    expect(await a.pending()).toEqual([])
    server.calls.length = 0
    await sync(a, 'u1')
    expect(paths()).toEqual(['/api/sync/pull'])
    expect(a.snapshot()['math/gone']?.lectureDoneAt).toBe(T1) // still shown on this device
  })
})

describe('a refused batch', () => {
  it('drops only the row the server names, and pushes the rest at once', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const a = device()
    for (const e of ['ep1', 'ep2', 'ep3', 'ep4', 'ep5']) await markAs(a, 'u1', 'math', e, 'lecture', new Date(T1))
    server.rejectEpisode = 'ep4'
    await sync(a, 'u1')
    expect([...server.rowsOf('u1').keys()].sort()).toEqual(['math/ep1', 'math/ep2', 'math/ep3', 'math/ep5'])
    expect(await a.pending()).toEqual([]) // the bad row was given up
    expect(a.snapshot()['math/ep4']?.lectureDoneAt).toBe(T1) // but still shown here
    expect(paths().filter((p) => p === '/api/sync/push')).toHaveLength(2) // refused once, then accepted
    expect(err).toHaveBeenCalledTimes(1)
    err.mockRestore()
  })

  it('a 400 that names no row is a fault of the whole request: one request, every row stays pending', async () => {
    const a = device()
    for (const e of ['ep1', 'ep2', 'ep3']) await markAs(a, 'u1', 'math', e, 'lecture', new Date(T1))
    server.refuseAll = {}
    await expect(sync(a, 'u1')).rejects.toThrow(/400/)
    expect(paths().filter((p) => p === '/api/sync/push')).toHaveLength(1)
    expect((await a.pending()).length).toBe(3)
  })

  it('caps how many rows one sync may drop; past it the rest stay pending', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const a = device()
    for (let i = 0; i < 60; i++) await markAs(a, 'u1', 'math', `ep${i}`, 'lecture', new Date(T1))
    server.refuseAll = { index: 0 } // a server that names a row on every request
    await expect(sync(a, 'u1')).rejects.toThrow(/400/)
    const pushes = paths().filter((p) => p === '/api/sync/push').length
    expect(pushes).toBeLessThanOrEqual(26)
    expect((await a.pending()).length).toBeGreaterThan(30)
    err.mockRestore()
  })
})

describe('the sync runner, paused for a sign out', () => {
  it('pause waits for the run in flight, blocks new runs, and resume runs the latest request', async () => {
    const ran: string[] = []
    let release!: () => void
    const runner = createSyncRunner(
      async (u) => {
        ran.push(u)
        if (ran.length === 1) await new Promise<void>((r) => (release = r))
      },
      () => {},
    )
    void runner.request('u1')
    await Promise.resolve()
    let paused = false
    const p = runner.pause().then(() => (paused = true))
    await new Promise((r) => setTimeout(r, 10))
    expect(paused).toBe(false) // the run is still going
    void runner.request('u2')
    release()
    await p
    expect(ran).toEqual(['u1']) // u2 is held back
    runner.resume()
    await new Promise((r) => setTimeout(r, 10))
    expect(ran).toEqual(['u1', 'u2'])
  })

  it('cancel drops what was waiting', async () => {
    const ran: string[] = []
    const runner = createSyncRunner(async (u) => void ran.push(u), () => {})
    await runner.pause()
    void runner.request('u1')
    runner.cancel()
    runner.resume()
    await new Promise((r) => setTimeout(r, 10))
    expect(ran).toEqual([])
  })
})

describe('the sync runner', () => {
  it('never loses a request that arrives while a run is going: the latest user runs next', async () => {
    const ran: string[] = []
    let release!: () => void
    const runner = createSyncRunner(
      async (u) => {
        ran.push(u)
        if (u === 'u1') await new Promise<void>((r) => (release = r))
      },
      () => {},
    )
    const first = runner.request('u1')
    await Promise.resolve()
    void runner.request('u2')
    release()
    await first
    expect(ran).toEqual(['u1', 'u2'])
  })

  it('runs again once for several requests during a run, and reports errors', async () => {
    const ran: string[] = []
    const errors: unknown[] = []
    let release!: () => void
    const runner = createSyncRunner(
      async (u) => {
        ran.push(u)
        if (ran.length === 1) await new Promise<void>((r) => (release = r))
        else throw new Error('boom')
      },
      (e) => errors.push(e),
    )
    const first = runner.request('u1')
    await Promise.resolve()
    void runner.request('u1')
    void runner.request('u1')
    release()
    await first
    expect(ran).toEqual(['u1', 'u1'])
    expect(errors).toHaveLength(1)
  })
})

describe('the default transport', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })
  it('sends the CSRF header and same-origin credentials on both calls', async () => {
    document.cookie = 'lls_csrf=tok9; path=/'
    const fetchMock = vi.fn(async (url: string) => url === '/api/me' ? Response.json({ id: 'u1', email: 'a@example.com', displayName: null, roles: [], identities: [] }) : Response.json(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false }))
    vi.stubGlobal('fetch', fetchMock)
    const a = device()
    await markAs(a, 'u1', 'm', 'e', 'lecture', new Date(T1))
    await syncForUser(a, 'u1')
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/me', '/api/sync/push', '/api/sync/pull'])
    for (const [, init] of (fetchMock.mock.calls as unknown as [string, RequestInit][]).slice(1)) {
      expect(new Headers(init.headers).get('X-CSRF-Token')).toBe('tok9')
      expect(init.credentials).toBe('same-origin')
      expect(init.method).toBe('POST')
    }
  })
})

describe('a sync whose request hangs', () => {
  const ME = { id: 'u1', email: 'a@example.com', displayName: null, roles: [], identities: [] }
  const hang = (init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
  beforeEach(() => {
    // fake-indexeddb schedules with setImmediate, so only the timeout timers are faked.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    document.cookie = 'lls_csrf=tok9; path=/'
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  /** Hang the first request to `hung`; answer everything else as a healthy server would. */
  async function runnerWith(hung: string) {
    let hungOnce = false
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url === hung && !hungOnce) {
        hungOnce = true
        return hang(init)
      }
      if (url === '/api/me') return Response.json(ME)
      return Response.json(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false })
    })
    vi.stubGlobal('fetch', fetchMock)
    const a = device()
    await markAs(a, 'u1', 'm', 'e', 'lecture', new Date(T1))
    const errors: unknown[] = []
    const runner = createSyncRunner((u) => syncForUser(a, u), (e) => errors.push(e))
    return { fetchMock, errors, runner, a }
  }

  for (const hung of ['/api/me', '/api/sync/push', '/api/sync/pull']) {
    it(`aborts a hung ${hung} after a bounded wait, and the runner starts again`, async () => {
      const { fetchMock, errors, runner, a } = await runnerWith(hung)
      const first = runner.request('u1')
      // The store runs on real timers; wait until the request to hang has been sent.
      while (!fetchMock.mock.calls.some((c) => c[0] === hung)) await new Promise((r) => setImmediate(r))
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
      await first
      expect(errors).toHaveLength(1)
      // current was cleared: the next request runs a fresh sync that completes.
      await runner.request('u1')
      expect(errors).toHaveLength(1)
      expect(await a.pending()).toEqual([])
      expect(fetchMock.mock.calls.filter((c) => c[0] === hung).length).toBeGreaterThanOrEqual(2)
    })
  }
})

describe('a sync whose answer stalls part way', () => {
  const ME = { id: 'u1', email: 'a@example.com', displayName: null, roles: [], identities: [] }
  /** A 200 whose body starts and never ends, until the request is aborted. */
  const stalled = (init: RequestInit) =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode('{"userId":'))
          init.signal?.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')))
        },
      }),
      { status: 200 },
    )
  const hang = (init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  async function runWith(fetchMock: ReturnType<typeof vi.fn>, sent: string) {
    vi.stubGlobal('fetch', fetchMock)
    const a = device()
    await markAs(a, 'u1', 'm', 'e', 'lecture', new Date(T1))
    const errors: unknown[] = []
    const runner = createSyncRunner((u) => syncForUser(a, u), (e) => errors.push(e))
    const first = runner.request('u1')
    while (!fetchMock.mock.calls.some((c) => c[0] === sent)) await new Promise((r) => setImmediate(r))
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
    await first
    return errors
  }

  it('aborts a push whose body never finishes', async () => {
    document.cookie = 'lls_csrf=tok9; path=/'
    let stall = true
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/me') return Response.json(ME)
      if (url.endsWith('push') && stall) {
        stall = false
        return stalled(init)
      }
      return Response.json({ userId: 'u1', changes: [], lastSeq: 0, more: false })
    })
    const errors = await runWith(fetchMock, '/api/sync/push')
    expect(errors).toHaveLength(1)
  })

  it('aborts the csrf fetch when it hangs, so the request is not left waiting', async () => {
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    let calls = 0
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url === '/api/me') {
        // First call is whoami, second is ensureCsrf (hang); later ones answer.
        return ++calls === 2 ? hang(init) : Response.json(ME)
      }
      // Like a real fetch, refuse a request whose signal has already fired.
      if (init.signal?.aborted) throw new DOMException('aborted', 'AbortError')
      return Response.json({ userId: 'u1', applied: 1, skipped: 0, lastSeq: 1, changes: [], more: false })
    })
    vi.stubGlobal('fetch', fetchMock)
    const a = device()
    await markAs(a, 'u1', 'm', 'e', 'lecture', new Date(T1))
    const errors: unknown[] = []
    const runner = createSyncRunner((u) => syncForUser(a, u), (e) => errors.push(e))
    const first = runner.request('u1')
    while (calls < 2) await new Promise((r) => setImmediate(r))
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
    await first
    expect(errors).toHaveLength(1)
  })
})
