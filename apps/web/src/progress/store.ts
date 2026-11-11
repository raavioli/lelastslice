// The device's copy of the learner's progress, in Dexie on IndexedDB. Every
// mark is written here first and flagged pending; the sync client pushes
// pending rows when signed in. See docs/specs/synced-progress.md.
import Dexie, { type Table } from 'dexie'
import { FIELD, mergeTimes, normTime, sameTimes, type Part, type Times } from './merge'

export type ProgressRow = Times & {
  courseSlug: string
  episodeSlug: string
  /** 1 while the server may lack something this row holds. */
  pending: 0 | 1
  /** Bumped on every change, so a push can tell whether the row moved meanwhile. */
  rev: number
}
type Meta = { key: string; value: unknown }

export class ProgressDb extends Dexie {
  progress!: Table<ProgressRow, [string, string]>
  meta!: Table<Meta, string>
  constructor(name = 'lls-progress') {
    super(name)
    this.version(1).stores({ progress: '[courseSlug+episodeSlug], pending', meta: 'key' })
  }
}

/** The cookie's account is not the one this client thinks is signed in, or the device changed hands mid-sync. */
export class StaleSessionError extends Error {
  constructor(what: string) {
    super(`Stale session: ${what}`)
  }
}

/** A mark made with nobody signed in: refused, nothing is kept (decision-7). */
export class SignedOutError extends Error {
  constructor() {
    super('Sign in to save progress')
  }
}

export type Snapshot = Readonly<Record<string, Times>>
export type Adopted = 'claimed' | 'same' | 'switched'

export const keyOf = (course: string, episode: string) => `${course}/${episode}`
const timesFrom = (r: Times): Times => ({ lectureDoneAt: r.lectureDoneAt, handoutSeenAt: r.handoutSeenAt, deckDoneAt: r.deckDoneAt })

/** Test seams: `afterOwnerRead` runs inside adoptUser's transaction, between its read and its write. */
export type StoreHooks = { afterOwnerRead?: () => void | Promise<void> }

export function createProgressStore(db: ProgressDb = new ProgressDb(), hooks: StoreHooks = {}) {
  let snap: Snapshot = {}
  const subs = new Set<() => void>()
  const localSubs = new Set<() => void>()
  let ownerCache: string | null = null
  let loaded = false

  async function load() {
    const next: Record<string, Times> = {}
    for (const r of await db.progress.toArray()) next[keyOf(r.courseSlug, r.episodeSlug)] = timesFrom(r)
    snap = next
    ownerCache = (await db.meta.get('owner'))?.value as string | null ?? null
    loaded = true
    subs.forEach((f) => f())
  }

  type RemoteRow = { course: string; episode: string; times: Times }
  async function checkOwner(expect: string | undefined) {
    if (expect === undefined) return
    const owner = ((await db.meta.get('owner'))?.value as string | null | undefined) ?? null
    if (owner !== expect) throw new StaleSessionError('the device changed owner during the sync')
  }
  async function putRemote(rows: RemoteRow[]) {
    for (const { course, episode, times: remote } of rows) {
      const cur = await db.progress.get([course, episode])
      const local: Times = cur ? timesFrom(cur) : { lectureDoneAt: null, handoutSeenAt: null, deckDoneAt: null }
      const merged = mergeTimes(local, remote)
      const pending = sameTimes(merged, remote) ? 0 : 1
      if (cur && sameTimes(local, merged) && cur.pending === pending) continue
      await db.progress.put({ ...merged, courseSlug: course, episodeSlug: episode, pending, rev: (cur?.rev ?? 0) + 1 })
    }
  }

  const getMeta = async <T>(key: string, fallback: T) => ((await db.meta.get(key))?.value as T | undefined) ?? fallback
  const setMeta = (key: string, value: unknown) => db.meta.put({ key, value })

  return {
    load,
    snapshot: () => snap,
    /** The account the rows belong to, as last read; null before any account or after sign out. */
    ownerNow: () => ownerCache,
    isLoaded: () => loaded,
    subscribe(fn: () => void) {
      subs.add(fn)
      return () => void subs.delete(fn)
    },

    /** Called after a mark made on this device, never after rows applied from the server. */
    subscribeLocal(fn: () => void) {
      localSubs.add(fn)
      return () => void localSubs.delete(fn)
    },

    /**
     * Record that `part` of an episode happened at `at`; the first time stays.
     * Needs the signed in account in `expectOwner`: with none, nothing is kept
     * (SignedOutError); otherwise refused in the same transaction unless the
     * device still belongs to that account.
     */
    async mark(course: string, episode: string, part: Part, at: Date = new Date(), expectOwner?: string | null) {
      if (typeof expectOwner !== 'string') throw new SignedOutError()
      const time = normTime(at.toISOString())!
      await db.transaction('rw', db.progress, db.meta, async () => {
        await checkOwner(expectOwner)
        const cur = await db.progress.get([course, episode])
        const before: Times = cur ? timesFrom(cur) : { lectureDoneAt: null, handoutSeenAt: null, deckDoneAt: null }
        const merged = mergeTimes(before, { ...{ lectureDoneAt: null, handoutSeenAt: null, deckDoneAt: null }, [FIELD[part]]: time })
        if (cur && sameTimes(before, merged)) return
        await db.progress.put({ ...merged, courseSlug: course, episodeSlug: episode, pending: 1, rev: (cur?.rev ?? 0) + 1 })
      })
      await load()
      localSubs.forEach((f) => f())
    },

    pending: () => db.progress.where('pending').equals(1).toArray(),

    /**
     * After a push the server accepted: clear pending on rows that did not move
     * meanwhile. With `expectOwner`, refused (in the same transaction) unless
     * the device still belongs to that account.
     */
    async confirmPushed(rows: ProgressRow[], expectOwner?: string) {
      await db.transaction('rw', db.progress, db.meta, async () => {
        await checkOwner(expectOwner)
        for (const p of rows) {
          const cur = await db.progress.get([p.courseSlug, p.episodeSlug])
          if (cur && cur.rev === p.rev) await db.progress.put({ ...cur, pending: 0 })
        }
      })
    },

    /**
     * One pulled page: its rows and the new cursor, in one transaction that
     * first checks the device still belongs to `owner`, so a page for an
     * account that has since signed out (or been replaced) lands nowhere.
     * The only way server rows reach the device.
     */
    async applyPull(owner: string, rows: RemoteRow[], lastSeq: number) {
      await db.transaction('rw', db.progress, db.meta, async () => {
        await checkOwner(owner)
        await putRemote(rows)
        await setMeta('cursor', lastSeq)
      })
      await load()
    },

    owner: () => getMeta<string | null>('owner', null),
    cursor: () => getMeta<number>('cursor', 0),

    /** This device's id for `userId`: one per account, made on first use, because the server ties a device to one account. */
    async deviceId(userId: string) {
      const key = `deviceId:${userId}`
      const have = await getMeta<string | null>(key, null)
      if (have) return have
      const id = crypto.randomUUID()
      await setMeta(key, id)
      return id
    },

    /**
     * Sign in as `userId`. The same account changes nothing; rows on a device
     * with no owner (made signed out by an older version) and another
     * account's rows are dropped with the cursor, so nothing leaks between accounts.
     */
    async adoptUser(userId: string): Promise<Adopted> {
      // One transaction, so two adoptions at once cannot both act on a stale owner.
      const result = await db.transaction('rw', db.progress, db.meta, async (): Promise<Adopted> => {
        const owner = ((await db.meta.get('owner'))?.value as string | null | undefined) ?? null
        await hooks.afterOwnerRead?.()
        if (owner === userId) return 'same'
        // Nothing marked signed out is kept for a later account (decision-7), so an ownerless device's rows go too.
        // A cursor left over from the previous account would hide this account's early entries.
        await db.progress.clear()
        await setMeta('cursor', 0)
        await setMeta('owner', userId)
        return owner === null ? 'claimed' : 'switched'
      })
      if (result !== 'same' || !loaded) await load()
      return result
    },

    /**
     * An explicit sign out of `expectOwner`, after one last push: forget the rows, the cursor
     * and the owner (only while the device still belongs to `expectOwner`), so the next account starts clean. Unpushed rows are never thrown away: if any remain,
     * nothing is cleared and false is returned.
     */
    async clearForSignOut(expectOwner: string): Promise<boolean> {
      const cleared = await db.transaction('rw', db.progress, db.meta, async () => {
        // A sign out that hung and finishes late must not clear whoever signed in since.
        const owner = ((await db.meta.get('owner'))?.value as string | null | undefined) ?? null
        if (owner !== expectOwner) return false
        if ((await db.progress.where('pending').equals(1).count()) > 0) return false
        await db.progress.clear()
        await db.meta.bulkDelete(['cursor', 'owner'])
        return true
      })
      if (cleared) await load()
      return cleared
    },
  }
}

export type ProgressStore = ReturnType<typeof createProgressStore>
