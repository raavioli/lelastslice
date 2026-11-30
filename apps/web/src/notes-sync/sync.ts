// The notes sync client: push what the server has not confirmed, then pull the server's note stream from the
// device's cursor. Protocol and rules: backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md; the same runner shape as progress/sync.ts.
// The device's copy is the notes store; its sync state (owner, cursor, pushed, epoch) lives in the store's blob.
import { ensureCsrf, getMe, postJson, REQUEST_TIMEOUT_MS } from '../auth/client'
import { emptyNotes, mergeNotes, type NotesData, type NotesStore } from '../notesStore'
import { StaleSessionError } from '../progress/store'
import type { Post, WhoAmI } from '../progress/sync'
import { dataOfRow, pendingChanges, stampKey, type NoteChange } from './merge'

const ENTITY = 'note'
/** The server's limit on changes in one push. */
const PUSH_BATCH = 500
/** Refusing answers (400s naming a change) one sync may take; an over_cap answer counts once however many adds it sets aside; past it, something is wrong with the requests, not the notes. */
const MAX_DROPS = 25

class HttpError extends Error {
  constructor(
    what: string,
    readonly status: number,
  ) {
    super(`${what} failed with status ${status}`)
  }
}
const abandoned = (why: string) => new Error(`sync abandoned: ${why}`)
/**
 * A run that ended because the store's epoch moved under it, thrown at three places: after the `/api/me` wait (another
 * tab cleared the device meanwhile), by any later meta write of the run (setting changes aside, confirming a push,
 * claiming the device), and by the pull's store update. The caller
 * refreshes the auth session.
 */
export class DeviceClearedError extends Error {
  constructor() {
    super('sync abandoned: the device was cleared')
  }
}

type PulledChange = { seq: number; entity: string; key?: { courseKey?: unknown; id?: unknown }; row?: unknown }
type PullBody = { userId?: unknown; changes: PulledChange[]; lastSeq: number; more: boolean }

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
 * Identity is proved first (`/api/me` must say the cookie belongs to `userId`). A device whose notes belong to
 * another account is wiped before this account's sync starts, so nothing leaks to the next account; notes made
 * signed out (no owner) go up to this account. The run notes the epoch before it waits for `/api/me`; if a wipe
 * (another tab's sign out or account switch) moved the epoch meanwhile, the run ends. Every later change to the store is made for the
 * epoch the run then holds (its own switch of account starts a new one), so a wipe at sign out ends the run. A failed push does not stop the pull; it is reported at the end and the notes stay
 * pending. A 400 that names a change (`invalid`, `over_cap`) sets that change aside for this run (`over_cap` also sets aside every later new add, as one refusing answer) and records it in the refused
 * set; it stays on the device unpushed (so sign out does not wipe it) and is sent again at the next sync.
 */
export async function syncNotes(
  store: NotesStore,
  userId: string,
  deviceId: (userId: string) => Promise<string>,
  post: Post = defaultPost,
  opts: { pageSize?: number; whoami?: WhoAmI; alive?: () => boolean } = {},
): Promise<void> {
  // This tab's copy may be stale (a tab restored from the back/forward cache misses storage events): decide on what
  // storage holds now, so another tab's sign out and the next account's unpushed note are not wiped by an old owner.
  // The epoch is captured here, before the first await, so a wipe written while the run waits is never adopted as its own.
  store.reload() // rule: owner-check-reads-storage-first
  const epoch0 = store.meta().epoch
  const me = await (opts.whoami ?? getMe)()
  if (!me || me.id !== userId) throw new StaleSessionError('the cookie does not belong to the expected account')
  const alive = () => {
    if (opts.alive && !opts.alive()) throw abandoned('its owner has gone away')
  }
  alive()
  const send: Post = (path, body) => {
    alive()
    return post(path, body)
  }
  // A no-op write that refuses if storage moved to another epoch (a wipe by another tab) during the wait; it also
  // reloads, so the owner below is what storage holds now.
  if (!store.setMeta((m) => m, epoch0)) throw new DeviceClearedError() // rule: wipe-while-waiting-for-whoami-ends-the-run
  const owner = store.meta().owner
  if (owner !== null && owner !== userId) store.clear() // rule: owner-switch-clears
  // From here every write is for the epoch the run now holds (a switch of account starts a new one).
  const epoch = store.meta().epoch
  // A wipe in the meantime makes a write refuse, and the run ends.
  const meta = (f: Parameters<NotesStore['setMeta']>[0]) => {
    if (!store.setMeta(f, epoch)) throw new DeviceClearedError()
  }
  meta((m) => ({ ...m, owner: userId }))
  if (store.meta().owner !== userId) throw new StaleSessionError('another tab claimed the device for another account')
  const device = await deviceId(userId)

  let drops = 0
  const confirm = (done: { courseKey: string; id: string; stamp: string }[]) =>
    meta((m) => ({ ...m, pushed: { ...m.pushed, ...Object.fromEntries(done.map((c) => [stampKey(c.courseKey, c.id), c.stamp])) } }))

  // The server refuses JSON holding a lone surrogate for the whole body, so one is sent as U+FFFD.
  const wellFormed = (row: NoteChange['row']): NoteChange['row'] =>
    'text' in row && typeof row.text === 'string' ? { ...row, text: row.text.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd') } : row // rule: lone-surrogate-replaced

  async function pushBatch(batch: NoteChange[]): Promise<void> {
    let rows = batch
    while (rows.length > 0) {
      const res = await send('/api/sync/push', {
        deviceId: device,
        expectUser: userId,
        platform: 'web',
        label: 'Web browser',
        changes: rows.map((c) => ({ entity: ENTITY, key: { courseKey: c.courseKey, id: c.id }, row: wellFormed(c.row) })),
      })
      if (res.status === 400) {
        const refused = (await res.json().catch(() => null)) as { index?: unknown; error?: unknown } | null
        const named = refused?.index
        if (typeof named !== 'number' || !Number.isInteger(named) || named < 0 || named >= rows.length || drops >= MAX_DROPS) throw new HttpError('Notes push', 400) // rule: max-drops-25
        drops++
        const bad = rows[named]!
        console.error(`Notes push refused ${bad.courseKey}/${bad.id} (${String(refused?.error)}, 400); keeping it on this device and retrying later`)
        // At the cap every later new add would be refused one round trip at a time, so they are set aside together and
        // the deletes and edits ahead of them land.
        const pushed = store.meta().pushed
        const aside = new Set([named])
        if (refused?.error === 'over_cap') {
          rows.forEach((c, i) => {
            if (i > named && typeof c.row.text === 'string' && !(stampKey(c.courseKey, c.id) in pushed)) aside.add(i) // rule: over-cap-sets-aside-later-adds
          })
        }
        // Kept, not confirmed: it stays pending (and so blocks the wipe at sign out), and is sent again at the next sync.
        meta((m) => ({
          ...m,
          refused: { ...m.refused, ...Object.fromEntries([...aside].map((i) => [stampKey(rows[i]!.courseKey, rows[i]!.id), rows[i]!.stamp])) }, // rule: refused-is-recorded
        }))
        rows = rows.filter((_, i) => !aside.has(i))
        continue
      }
      await answer(res, 'Notes push', userId)
      confirm(rows)
      return
    }
  }

  // The server refuses a change dated over a day ahead of ITS clock, text over 20000 characters or holding U+0000, a
  // `at` over 64 characters or holding a control character, and an id over 200 characters or holding one, each one per
  // round trip. Such a change is set aside here, before any push, so it costs no round trip and no drop and the rest
  // lands. The day check uses this device's clock, so a device whose own clock is a day fast sets nothing aside by it.
  const MAX_AHEAD_MS = 86_400_000
  const MAX_TEXT = 20_000
  const MAX_AT = 64
  const MAX_ID = 200
  const control = /\p{Cc}/u
  const refusable = (c: NoteChange) => {
    const limit = Date.now() + MAX_AHEAD_MS
    const late = [c.row.updatedAt, c.row.deletedAt].some((t) => typeof t === 'string' && Date.parse(t) > limit)
    const { text, at } = c.row
    const badText = typeof text === 'string' && ((text.length > MAX_TEXT && [...text].length > MAX_TEXT) || text.includes('\u0000'))
    const badAt = typeof at === 'string' && ((at.length > MAX_AT && [...at].length > MAX_AT) || control.test(at))
    const badId = (c.id.length > MAX_ID && [...c.id].length > MAX_ID) || control.test(c.id)
    return late || badText || badAt || badId
  }
  const all = pendingChanges(store.snapshot(), store.meta().pushed)
  const setAside = all.filter(refusable) // rule: invalid-changes-set-aside-before-push
  if (setAside.length > 0) {
    meta((m) => ({ ...m, refused: { ...m.refused, ...Object.fromEntries(setAside.map((c) => [stampKey(c.courseKey, c.id), c.stamp])) } }))
  }
  let pushError: Error | null = null
  const pending = all.filter((c) => !refusable(c))
  for (let i = 0; i < pending.length && !pushError; i += PUSH_BATCH) { // rule: batch-500
    try {
      await pushBatch(pending.slice(i, i + PUSH_BATCH))
    } catch (e) {
      if (e instanceof StaleSessionError || !(e instanceof Error) || e.message.startsWith('sync abandoned')) throw e
      pushError = e
    }
  }

  for (;;) {
    const after = store.meta().cursor
    const body = (await answer(await send('/api/sync/pull', { deviceId: device, expectUser: userId, entity: ENTITY, after, limit: opts.pageSize ?? 200 }), 'Notes pull', userId)) as PullBody // rule: pull-names-the-note-entity
    if (typeof body.lastSeq !== 'number' || !Number.isFinite(body.lastSeq) || body.lastSeq < after || (body.more && body.lastSeq <= after)) {
      throw new Error('Notes pull answered with a cursor that does not advance')
    }
    const frag: NotesData = {}
    const stamps: Record<string, string> = {}
    for (const c of body.changes) {
      const { courseKey, id } = c.key ?? {}
      if (c.entity !== ENTITY || typeof courseKey !== 'string' || typeof id !== 'string') continue
      const one = dataOfRow(courseKey, id, c.row)[courseKey]
      if (!one) continue
      const into = (frag[courseKey] ??= emptyNotes())
      into.notes.push(...one.notes)
      into.tombstones.push(...one.tombstones)
      // What the server holds is what the device has now been told: not pushed back.
      stamps[stampKey(courseKey, id)] = one.notes[0]?.updatedAt ?? one.tombstones[0]!.deletedAt // rule: pulled-not-pushed-back
    }
    // This write and every meta write name the epoch the run began in.
    if (!store.update((d) => mergeNotes(d, frag), epoch)) throw new DeviceClearedError() // rule: epoch-guard
    meta((m) => ({ ...m, cursor: body.lastSeq, pushed: { ...m.pushed, ...stamps } }))
    if (!body.more) break
  }
  if (pushError) throw pushError
}

async function defaultPost(path: string, body: unknown): Promise<Response> {
  // As in progress/sync.ts: the timer runs out on its own and bounds the csrf fetch, the headers and the body alike.
  const stop = new AbortController()
  setTimeout(() => stop.abort(), REQUEST_TIMEOUT_MS)
  await ensureCsrf(stop.signal)
  return postJson(path, body, stop.signal)
}
