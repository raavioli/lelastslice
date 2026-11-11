// The sync client: push what the device has not had accepted, then pull the
// server's log from the device's cursor. Protocol and rules:
// docs/specs/synced-progress.md.
import { ensureCsrf, getMe, postJson, REQUEST_TIMEOUT_MS } from '../auth/client'
import { timesOf } from './merge'
import { StaleSessionError, type ProgressRow, type ProgressStore } from './store'

export { StaleSessionError }

export type Post = (path: string, body: unknown) => Promise<Response>
/** Who the session cookie belongs to right now (null: nobody). */
export type WhoAmI = () => Promise<{ id: string } | null>

const PUSH_BATCH = 500
/** Rows one sync may give up on the server's say so; past it, something is wrong with the requests, not the rows. */
const MAX_DROPS = 25
const ENTITY = 'episode_progress'

type Change = { seq: number; entity: string; key?: { courseSlug?: unknown; episodeSlug?: unknown }; row?: unknown }
type PullBody = { userId?: unknown; changes: Change[]; lastSeq: number; more: boolean }

class HttpError extends Error {
  constructor(
    what: string,
    readonly status: number,
  ) {
    super(`${what} failed with status ${status}`)
  }
}

/** The answer's body for a 200; a stale session for 401 and 409; any other status is an HttpError. */
async function answer(res: Response, what: string, userId: string): Promise<unknown> {
  if (res.status === 401 || res.status === 409) throw new StaleSessionError(`${what} answered ${res.status}`)
  if (res.status !== 200) throw new HttpError(what, res.status)
  const body = (await res.json()) as { userId?: unknown }
  if (body.userId !== userId) throw new StaleSessionError(`${what} was answered for another account`)
  return body
}

/**
 * Push and pull until the device is level with the server, as `userId`.
 *
 * Identity is proved before the store is touched: `/api/me` must say the
 * cookie belongs to `userId`, else nothing at all happens (a tab that went
 * stale must not adopt, claim or wipe rows on the strength of old state).
 * After that every request carries `expectUser`, every answer is checked, and
 * what is confirmed or applied is checked against the store's owner in the
 * same transaction that writes it.
 *
 * A failed push does not stop the pull; it is reported at the end and the
 * rows stay pending. A 400 that names a row gives up that row only.
 */
export async function syncForUser(store: ProgressStore, userId: string, post: Post = defaultPost, opts: { pageSize?: number; whoami?: WhoAmI; alive?: () => boolean } = {}): Promise<void> {
  const me = await (opts.whoami ?? getMe)()
  if (!me || me.id !== userId) throw new StaleSessionError('the cookie does not belong to the expected account')
  // Asked before a sign out and answered after it: adopting now would claim the cleared device for the old account.
  if (opts.alive && !opts.alive()) throw new Error('sync abandoned: its owner has gone away')
  // A run still going after its owner (the provider) is gone must not send anything: its request would land on whatever replaced it.
  const send: Post = (path, body) => {
    if (opts.alive && !opts.alive()) throw new Error('sync abandoned: its owner has gone away')
    return post(path, body)
  }
  await store.adoptUser(userId)
  const deviceId = await store.deviceId(userId)

  let drops = 0
  /**
   * Push `batch`. A 400 that names a row (`index`) gives up just that row, once
   * the rest is pushed; a 400 that names none is a fault of the whole request
   * (say a version mismatch), so every row stays pending and the push fails.
   * Skipped (unknown) episodes count as accepted.
   */
  async function pushBatch(batch: ProgressRow[]): Promise<void> {
    let rows = batch
    while (rows.length > 0) {
      const res = await send('/api/sync/push', {
        deviceId,
        expectUser: userId,
        platform: 'web',
        label: 'Web browser',
        changes: rows.map((r) => ({
          entity: ENTITY,
          key: { courseSlug: r.courseSlug, episodeSlug: r.episodeSlug },
          row: { lectureDoneAt: r.lectureDoneAt, handoutSeenAt: r.handoutSeenAt, deckDoneAt: r.deckDoneAt },
        })),
      })
      if (res.status === 400) {
        const named = ((await res.json().catch(() => null)) as { index?: unknown } | null)?.index
        if (typeof named !== 'number' || !Number.isInteger(named) || named < 0 || named >= rows.length || drops >= MAX_DROPS) throw new HttpError('Progress push', 400)
        drops++
        const bad = rows[named]!
        console.error(`Progress push refused ${bad.courseSlug}/${bad.episodeSlug} as invalid (400); giving this row up`)
        await store.confirmPushed([bad], userId)
        rows = rows.filter((_, i) => i !== named)
        continue
      }
      await answer(res, 'Progress push', userId)
      await store.confirmPushed(rows, userId)
      return
    }
  }

  let pushError: Error | null = null
  const pending = await store.pending()
  for (let i = 0; i < pending.length && !pushError; i += PUSH_BATCH) {
    try {
      await pushBatch(pending.slice(i, i + PUSH_BATCH))
    } catch (e) {
      if (e instanceof StaleSessionError || !(e instanceof Error)) throw e
      pushError = e
    }
  }

  for (;;) {
    const after = await store.cursor()
    const body = (await answer(await send('/api/sync/pull', { deviceId, expectUser: userId, after, limit: opts.pageSize ?? 200 }), 'Progress pull', userId)) as PullBody
    // A cursor that is not a number, goes backwards, or (with more to come) stands still would be stored or looped on forever.
    if (typeof body.lastSeq !== 'number' || !Number.isFinite(body.lastSeq) || body.lastSeq < after || (body.more && body.lastSeq <= after)) {
      throw new Error('Progress pull answered with a cursor that does not advance')
    }
    const rows = body.changes.flatMap((c) =>
      c.entity === ENTITY && typeof c.key?.courseSlug === 'string' && typeof c.key.episodeSlug === 'string' ? [{ course: c.key.courseSlug, episode: c.key.episodeSlug, times: timesOf(c.row) }] : [],
    )
    await store.applyPull(userId, rows, body.lastSeq)
    if (!body.more) break
  }
  if (pushError) throw pushError
}

/**
 * Runs syncs one at a time. A request that arrives during a run is remembered
 * (the latest wins) and runs when the current one ends, so a sign in is never
 * lost behind a sync that was already going. `pause` waits for the run in
 * flight and holds back new ones until `resume`, so a sign out can be the only
 * thing touching the store.
 */
export function createSyncRunner(run: (userId: string) => Promise<void>, onError: (e: unknown, userId: string) => void) {
  let current: Promise<void> | null = null
  let next: string | null = null
  let paused = false

  function start() {
    if (current || paused || next === null) return
    current = (async () => {
      try {
        while (next !== null && !paused) {
          const u: string = next
          next = null
          try {
            await run(u)
          } catch (e) {
            onError(e, u)
          }
        }
      } finally {
        current = null
      }
    })()
  }

  return {
    request(userId: string): Promise<void> {
      next = userId
      start()
      return current ?? Promise.resolve()
    },
    async pause(): Promise<void> {
      paused = true
      await current
    },
    resume() {
      paused = false
      start()
    },
    cancel() {
      next = null
    },
  }
}

async function defaultPost(path: string, body: unknown): Promise<Response> {
  // The timer is left to run out: aborting after the body is read does nothing, and until then it bounds the csrf fetch, the headers and the body alike.
  const stop = new AbortController()
  setTimeout(() => stop.abort(), REQUEST_TIMEOUT_MS)
  await ensureCsrf(stop.signal)
  return postJson(path, body, stop.signal)
}
