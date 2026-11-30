// A small stand-in for the server's note endpoints, with the same rules as backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md: one session
// user per request, expectUser and userId checks, merge by the shared rule, a change log paged by seq, the future cap
// and the live cap refused whole with the index of the change. Used by the tests of this folder only.
import { mergeWire, type WireRow } from './merge'
import type { Post } from '../progress/sync'

const DAY = 86_400_000
const blank: WireRow = { text: null, at: null, updatedAt: null, deletedAt: null }
const live = (r: WireRow) => r.text !== null
type Change = { entity: string; key: { courseKey: string; id: string }; row: Partial<WireRow> }

export class FakeNoteServer {
  rows = new Map<string, Map<string, WireRow>>()
  log: { seq: number; user: string; key: string }[] = []
  calls: { path: string; body: any }[] = []
  seq = 0
  sessionUser: string | null = 'u1'
  cap = 2000
  now = () => Date.now()
  /** Answer the next request with this instead (status, body). */
  failNext: { status: number; body?: unknown; path?: string } | null = null
  /** Called with each request before it is answered. */
  hook: ((path: string) => Promise<void>) | null = null

  rowsOf = (u: string) => this.rows.get(u) ?? new Map<string, WireRow>()
  pushes = () => this.calls.filter((c) => c.path === '/api/sync/push')
  pulls = () => this.calls.filter((c) => c.path === '/api/sync/pull')
  whoami = (u: string | null) => async () => (u === null ? null : { id: u })

  as(u: string | null): Post {
    return (path, body) => {
      this.sessionUser = u
      return this.post(path, body)
    }
  }

  post: Post = async (path, body) => {
    const b = body as any
    this.calls.push({ path, body: structuredClone(body) })
    await this.hook?.(path)
    if (this.failNext && (!this.failNext.path || this.failNext.path === path)) {
      const { status, body } = this.failNext
      this.failNext = null
      return new Response(JSON.stringify(body ?? {}), { status })
    }
    const user = this.sessionUser
    if (user === null) return Response.json({ error: 'signed_out' }, { status: 401 })
    if (b.expectUser && b.expectUser !== user) return Response.json({ error: 'wrong_user' }, { status: 409 })
    const table = this.rows.get(user) ?? this.rows.set(user, new Map()).get(user)!
    if (path === '/api/sync/push') return this.push(user, table, b.changes as Change[])
    if (path === '/api/sync/pull') return this.pull(user, table, b)
    return new Response('{}', { status: 404 })
  }

  private push(user: string, table: Map<string, WireRow>, changes: Change[]): Response {
    const staged = new Map(table)
    let liveCount = [...staged.values()].filter(live).length
    for (const [index, c] of changes.entries()) {
      const k = `${c.key.courseKey}\u0000${c.key.id}`
      const r = { ...blank, ...c.row }
      const stamps = [r.updatedAt, r.deletedAt].filter((x): x is string => typeof x === 'string')
      if (c.entity !== 'note' || !c.key.courseKey.includes('/') || stamps.length === 0 || stamps.some((s) => Date.parse(s) > this.now() + DAY) || (typeof r.text === 'string' && ([...r.text].length > 20_000 || r.text.includes('\u0000'))) || (typeof r.at === 'string' && ([...r.at].length > 64 || /\p{Cc}/u.test(r.at))) || [...c.key.id].length > 200 || /\p{Cc}/u.test(c.key.id)) return Response.json({ error: 'invalid', index }, { status: 400 })
      const before = staged.get(k) ?? blank
      const after = mergeWire(before, r)
      if (live(after) && !live(before) && ++liveCount > this.cap) return Response.json({ error: 'over_cap', index }, { status: 400 })
      if (!live(after) && live(before)) liveCount--
      staged.set(k, after)
    }
    let applied = 0
    for (const [k, v] of staged) {
      if (JSON.stringify(table.get(k)) === JSON.stringify(v)) continue
      table.set(k, v)
      this.log.push({ seq: ++this.seq, user, key: k })
      applied++
    }
    return Response.json({ userId: user, applied, skipped: 0, lastSeq: this.seq })
  }

  private pull(user: string, table: Map<string, WireRow>, b: { entity?: string; after: number; limit: number }): Response {
    // Absent entity means progress, which this stand-in does not hold.
    const mine = b.entity === 'note' ? this.log.filter((l) => l.user === user && l.seq > b.after) : []
    const page = mine.slice(0, b.limit)
    const changes = page.map((l) => {
      const [courseKey, id] = l.key.split('\u0000')
      return { seq: l.seq, entity: 'note', key: { courseKey, id }, row: table.get(l.key) }
    })
    return Response.json({ userId: user, changes, lastSeq: page.length ? page[page.length - 1]!.seq : b.after, more: mine.length > page.length })
  }
}

/** A Storage that lives in memory: one per simulated device. */
export function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  }
}
