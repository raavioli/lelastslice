// The learner's notes, bookmarks and reminders, per course, kept in this
// browser. Notes also sync to the server (LLS-2, backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md); bookmarks and reminders
// get their tables later. Every item already has an id of its own and an updatedAt, and a deletion
// is kept as a tombstone: that is what lets tabs now, and devices later, merge
// without one writing over the other.
import { useSyncExternalStore } from 'react'
import { normTime } from './progress/merge'

export type Note = { id: string; text: string; at: string; updatedAt: string }
// A bookmark is a web address, or a folder: an episode's cheat sheet or its
// flash card deck, which then lies on the classroom desk.
export type LinkBookmark = { id: string; title: string; url: string; updatedAt: string }
export type FolderPart = 'handout' | 'deck'
export type FolderBookmark = { id: string; episode: string; part: FolderPart; updatedAt: string }
export type Bookmark = LinkBookmark | FolderBookmark
export type Reminder = { id: string; text: string; due?: string; updatedAt: string }
export type TombstoneKind = 'note' | 'bookmark' | 'reminder'
/**
 * An item that was deleted: its kind, id and when. It beats an add or edit of that kind and id with an earlier or
 * equal updatedAt, and never touches another kind's item of the same id. Ids are text, not UUIDs: a v1 item's id
 * is whatever the older build made, so LLS-2's server id column must be text.
 */
export type Tombstone = { id: string; kind: TombstoneKind; deletedAt: string }
export type CourseNotes = { notes: Note[]; bookmarks: Bookmark[]; reminders: Reminder[]; tombstones: Tombstone[] }
export type NotesData = Record<string, CourseNotes>
export type Kind = 'notes' | 'bookmarks' | 'reminders'

/**
 * Where this build keeps the notes (format v2). The v1 blob stays under {@link LEGACY_NOTES_KEY}: an older build
 * still running in another tab treats anything but v1 there as empty and would write over it, so v2 lives apart.
 * This build reads the v1 key and merges it in; it writes it only to take the notes out at a sign out or account switch.
 */
export const NOTES_KEY = 'lls.notes.v2'
export const LEGACY_NOTES_KEY = 'lls.notes.v1'
// A change in the meaning of an existing field (top level, course level or item level) needs a version bump: a build
// that does not know the change would carry the field through unchanged and read it wrongly. Only a field that is
// new, and means nothing to this build, may be added at v 2, and only on a record that carries unknown fields: notes,
// bookmarks and reminders (item level), the top level of the blob and a course. A tombstone is rebuilt as
// { id, kind, deletedAt } on every parse and merge, so a new tombstone field needs a version bump.
// v3 (LLS-2) adds the sync keys (epoch, owner, cursor, pushed, refused) at the top level. A build that knows only v2
// treats v3 as protected and never writes it, so a tab on an older build cannot save wiped notes back; this build
// reads v1, v2 and v3 and writes v3.
const FORMAT = 3 // rule: format-3
// What a v1 item with no time of its own is dated: so old, any tombstone beats it, and every parse gives the same answer.
const EPOCH = '1970-01-01T00:00:00.000Z'
/** How long a tombstone is kept; a copy that has been away longer may bring a deleted item back. */
export const TOMBSTONE_DAYS = 30
export const emptyNotes = (): CourseNotes => ({ notes: [], bookmarks: [], reminders: [], tombstones: [] })

const newId = () => crypto.randomUUID()
const KIND_OF: Record<Kind, TombstoneKind> = { notes: 'note', bookmarks: 'bookmark', reminders: 'reminder' }
const TOMBSTONE_KINDS: readonly string[] = Object.values(KIND_OF)
// Strictly increasing within this page (it follows real time), so items made in one millisecond still sort in the order they were made.
let lastMs = 0
// `after` is a time (in the stored form) that this one stamp must lie beyond: a deletion of an item dated ahead of this
// clock. The floor lifts that stamp only; later stamps keep following real time.
const nowIso = (after?: string) => {
  lastMs = Math.max(Date.now(), lastMs + 1)
  const floor = after ? Date.parse(after) + 1 : 0
  return new Date(Number.isNaN(floor) ? lastMs : Math.max(lastMs, floor)).toISOString()
}

function put<K extends Kind>(d: NotesData, course: string, kind: K, item: CourseNotes[K][number]): NotesData {
  const cur = d[course] ?? emptyNotes()
  return { ...d, [course]: { ...cur, [kind]: [...cur[kind], item] } }
}

export function addNote(d: NotesData, course: string, text: string): NotesData {
  const t = text.trim()
  const at = nowIso()
  return t ? put(d, course, 'notes', { id: newId(), text: t, at, updatedAt: at }) : d
}

export function addBookmark(d: NotesData, course: string, title: string, url: string): NotesData {
  const t = title.trim()
  const u = url.trim()
  // Only web addresses: a bookmark is shown as a link.
  if (!t || !/^https?:\/\//i.test(u)) return d
  return put(d, course, 'bookmarks', { id: newId(), title: t, url: u, updatedAt: nowIso() })
}

const FOLDER_PARTS: readonly string[] = ['handout', 'deck']
/**
 * How many folders a course's desk holds. A bookmark past them is refused on the data this tab holds, merged with what
 * storage holds at that moment. Two saves that really overlap (browsers do not rule that out across tabs) can still
 * end at nine distinct ones; {@link deskFolders} lists them in one order in every tab and the desk draws the first
 * eight it lists, so the ninth is listed in Notes but not drawn.
 */
export const DESK_FOLDERS = 8
const sameFolder = (b: Bookmark, episode: string, part: FolderPart) => 'part' in b && b.episode === episode && b.part === part

/**
 * The folders as the learner sees them: one per episode and part, the earliest made. Copies made in two tabs stay
 * side by side in the data (a store that deleted one would give a result that depends on the order of merging), so
 * every reader goes through this view.
 */
export function folderBookmarks(d: NotesData, course: string): FolderBookmark[] {
  const seen = new Set<string>()
  return sorted((d[course]?.bookmarks ?? []).filter((b): b is FolderBookmark => 'part' in b)).filter((b) => {
    const k = `${b.episode}\u0000${b.part}`
    return !seen.has(k) && !!seen.add(k)
  })
}

/** A course's bookmarks as the Notes window lists them: web links, and one entry per folder. */
export function visibleBookmarks(c: CourseNotes): Bookmark[] {
  const seen = new Set<string>()
  return c.bookmarks.filter((b) => {
    if (!('part' in b)) return true
    const k = `${b.episode}\u0000${b.part}`
    return !seen.has(k) && !!seen.add(k)
  })
}

/** How many of the course's distinct folders lie on its desk: those whose episode the course lists. */
export const deskCount = (d: NotesData, course: string, listed: (episode: string) => boolean = () => true) => folderBookmarks(d, course).filter((b) => listed(b.episode)).length

/** Each course's folders in the order made (episode and part), leaving out courses with none; the desk cuts them to DESK_FOLDERS. */
export function deskFolders(d: NotesData): Record<string, Pick<FolderBookmark, 'episode' | 'part'>[]> {
  const out: Record<string, Pick<FolderBookmark, 'episode' | 'part'>[]> = {}
  for (const course of Object.keys(d)) {
    const f = folderBookmarks(d, course)
    // folderBookmarks is in the order made (updatedAt, then id), the same in every tab. Not cut here: the desk drops
    // folders whose episode the course no longer lists and only then cuts to DESK_FOLDERS (classroomProps).
    if (f.length) out[course] = f.map((b) => ({ episode: b.episode, part: b.part }))
  }
  return out
}

export const isFolderBookmarked = (d: NotesData, course: string, episode: string, part: FolderPart) =>
  (d[course]?.bookmarks ?? []).some((b) => sameFolder(b, episode, part))

/** Takes the listed items out of a course and leaves a tombstone for each, dated after the item so it beats it. */
const withdraw = (cur: CourseNotes, kind: Kind, gone: { id: string; updatedAt: string }[]): CourseNotes => {
  const ids = new Set(gone.map((x) => x.id))
  return { ...cur, [kind]: (cur[kind] as { id: string }[]).filter((x) => !ids.has(x.id)), tombstones: [...cur.tombstones, ...gone.map((x) => ({ id: x.id, kind: KIND_OF[kind], deletedAt: nowIso(x.updatedAt) }))] }
}

/**
 * Bookmark the folder, or take the bookmark off when it has one (every copy of it). A full desk takes no more;
 * `listed` says which episodes the course still has, since the desk draws only those (without it, every
 * folder counts).
 */
export function toggleFolder(d: NotesData, course: string, episode: string, part: FolderPart, listed: (episode: string) => boolean = () => true): NotesData {
  if (!episode || !FOLDER_PARTS.includes(part)) return d
  const cur = d[course]
  if (cur && isFolderBookmarked(d, course, episode, part)) return { ...d, [course]: withdraw(cur, 'bookmarks', cur.bookmarks.filter((b) => sameFolder(b, episode, part))) }
  if (deskCount(d, course, listed) >= DESK_FOLDERS) return d
  return put(d, course, 'bookmarks', { id: newId(), episode, part, updatedAt: nowIso() })
}

export function addReminder(d: NotesData, course: string, text: string, due?: string): NotesData {
  const t = text.trim()
  return t ? put(d, course, 'reminders', { id: newId(), text: t, ...(due ? { due } : {}), updatedAt: nowIso() }) : d
}

export function removeItem(d: NotesData, course: string, kind: Kind, id: string): NotesData {
  const cur = d[course]
  const item = (cur?.[kind] as { id: string; updatedAt: string }[] | undefined)?.find((x) => x.id === id)
  if (!cur || !item) return d
  // The learner sees one entry per folder, so removing it takes every copy.
  const gone = kind === 'bookmarks' && 'part' in item ? cur.bookmarks.filter((b) => sameFolder(b, (item as FolderBookmark).episode, (item as FolderBookmark).part)) : [item]
  return { ...d, [course]: withdraw(cur, kind, gone) }
}

const strs = (v: unknown, keys: string[]) => {
  const o = v as Record<string, unknown> | null
  return !!o && typeof o === 'object' && keys.every((k) => typeof o[k] === 'string')
}
const isFolder = (v: unknown) => strs(v, ['id', 'episode', 'part']) && FOLDER_PARTS.includes((v as { part: string }).part)
const isBookmark = (v: unknown) => strs(v, ['id', 'title', 'url']) || isFolder(v)

// A time in one form (UTC, milliseconds) and a four digit year: a year past 9999 normalises to +010000-..., which does
// not compare as text with the rest, so it is dropped like any value that is no time.
const stored = (v: unknown): string | null => {
  const t = normTime(v)
  return t !== null && /^\d{4}-/.test(t) ? t : null
}

// An item as it should be kept, its updatedAt in one form (UTC, milliseconds): the updatedAt it has, else `at` (v1
// notes), else the epoch (v1 reminders and bookmarks had no time at all).
const upgrade = <T extends { updatedAt?: unknown }>(x: T): T & { updatedAt: string } => ({ ...x, updatedAt: stored(x.updatedAt) ?? stored((x as { at?: unknown }).at) ?? EPOCH })

type Blob = { v?: unknown; courses?: Record<string, Record<string, unknown>> }

function parse(j: Blob): NotesData {
  const out: NotesData = {}
  for (const [course, c] of Object.entries(j.courses!)) {
    // A course that is not even a record, or whose lists are not lists, is dropped; the others stay.
    if (!c || typeof c !== 'object' || !Array.isArray(c.notes) || !Array.isArray(c.bookmarks) || !Array.isArray(c.reminders)) continue
    const keep = <T,>(list: unknown[], ok: (x: unknown) => boolean): T[] => list.filter(ok).map((x) => upgrade(x as { updatedAt?: unknown }) as T)
    const tombstones: Tombstone[] = []
    for (const t of Array.isArray(c.tombstones) ? (c.tombstones as unknown[]) : []) {
      const deletedAt = strs(t, ['id', 'deletedAt']) ? stored((t as Tombstone).deletedAt) : null
      if (!deletedAt) continue
      const { id, kind } = t as { id: string; kind?: unknown }
      // Nothing has shipped, so a tombstone with no kind (written by this unreleased build) is kept as one for every
      // kind: a deletion never comes back, and the next save writes the kinds out.
      if (kind === undefined) for (const k of TOMBSTONE_KINDS) tombstones.push({ id, kind: k as TombstoneKind, deletedAt })
      else if (typeof kind === 'string' && TOMBSTONE_KINDS.includes(kind)) tombstones.push({ id, kind: kind as TombstoneKind, deletedAt })
    }
    out[course] = {
      notes: keep<Note>(c.notes, (x) => strs(x, ['id', 'text', 'at'])),
      bookmarks: keep<Bookmark>(c.bookmarks, isBookmark),
      reminders: keep<Reminder>(c.reminders, (x) => strs(x, ['id', 'text'])),
      tombstones,
    }
  }
  return canonical(out)
}

// One key as storage holds it: absent, readable (a v1 or v2 blob), corrupt (text that is no notes object), or
// protected (a newer format than this code knows, or storage that will not say), which this code never writes over.
type Key = { state: 'none' | 'ok' | 'corrupt' | 'protected'; data: NotesData; raw?: string }
function readKey(storage: Storage, key: string): Key {
  let raw: string | null
  try {
    raw = storage.getItem(key)
  } catch {
    return { state: 'protected', data: {} }
  }
  if (raw === null) return { state: 'none', data: {} }
  try {
    const j = JSON.parse(raw) as Blob | null
    if (j && typeof j === 'object' && typeof j.v === 'number' && j.v > FORMAT) return { state: 'protected', data: {} }
    if (j && typeof j === 'object' && (j.v === 1 || j.v === 2 || j.v === FORMAT) && j.courses && typeof j.courses === 'object' && !Array.isArray(j.courses)) return { state: 'ok', data: parse(j) }
  } catch {
    // Corrupt: below.
  }
  return { state: 'corrupt', data: {}, raw }
}

// What storage holds: the v2 blob alone, the v1 blob an older build may still be writing, and the two merged.
function readStored(storage: Storage): { v2: NotesData; legacy: NotesData; all: NotesData } {
  const v2 = readKey(storage, NOTES_KEY)
  const legacy = readKey(storage, LEGACY_NOTES_KEY).data
  return { v2: v2.data, legacy, all: mergeNotes(v2.data, legacy) }
}

export const loadNotes = (storage: Storage): NotesData => readStored(storage).all

// Items in the order they were made, then by id, so equal data is equal text.
const byTime = (a: { updatedAt: string; id: string }, b: { updatedAt: string; id: string }) => (a.updatedAt < b.updatedAt ? -1 : a.updatedAt > b.updatedAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
// Fields in a fixed order too, so equal items are equal text whichever tab or build wrote them.
const keyed = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) as T
const sorted = <T extends { updatedAt: string; id: string }>(xs: T[]): T[] => xs.map(keyed).sort(byTime)
const byId = (a: Tombstone, b: Tombstone) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0)
const canonicalCourse = (c: CourseNotes): CourseNotes => ({ notes: sorted(c.notes), bookmarks: sorted(c.bookmarks), reminders: sorted(c.reminders), tombstones: [...c.tombstones].sort(byId) })
function canonical(d: NotesData): NotesData {
  const out: NotesData = {}
  for (const k of Object.keys(d).sort()) out[k] = canonicalCourse(d[k]!)
  return out
}

// Of two versions of one item: the later updatedAt; on a tie the one whose JSON.stringify is smaller (UTF-16 order, as `<=`
// compares), so both sides choose alike (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 2).
const later = <T extends { updatedAt: string }>(a: T, b: T): T => (a.updatedAt !== b.updatedAt ? (a.updatedAt > b.updatedAt ? a : b) : JSON.stringify(a) <= JSON.stringify(b) ? a : b) // rule: tie-by-utf16-text

const tkey = (kind: TombstoneKind, id: string) => `${kind}\u0000${id}`

function mergeList<T extends { id: string; updatedAt: string }>(a: T[], b: T[], gone: Map<string, Tombstone>, kind: TombstoneKind): T[] {
  const m = new Map<string, T>()
  for (const x of [...a, ...b]) {
    const have = m.get(x.id)
    m.set(x.id, have ? later(have, x) : x)
  }
  // A tombstone of this kind beats an add or edit with an earlier or equal updatedAt.
  return [...m.values()].filter((x) => !((gone.get(tkey(kind, x.id))?.deletedAt ?? '') >= x.updatedAt)) // rule: tombstone-wins-ties
}

/**
 * Two copies of the notes as one. Per item the later updatedAt wins; a tombstone beats an add or edit that is
 * not later than it. Commutative, associative and idempotent, so tabs and devices can merge in any order.
 * Folder bookmarks that name one episode and part stay side by side here (dropping one would make the result
 * depend on the order of merging); {@link folderBookmarks} is the view that shows one.
 */
export function mergeNotes(a: NotesData, b: NotesData): NotesData {
  const out: NotesData = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? emptyNotes()
    const y = b[k] ?? emptyNotes()
    const gone = new Map<string, Tombstone>()
    for (const t of [...x.tombstones, ...y.tombstones]) if (t.deletedAt > (gone.get(tkey(t.kind, t.id))?.deletedAt ?? '')) gone.set(tkey(t.kind, t.id), { id: t.id, kind: t.kind, deletedAt: t.deletedAt })
    out[k] = {
      notes: mergeList(x.notes, y.notes, gone, 'note'),
      bookmarks: mergeList(x.bookmarks, y.bookmarks, gone, 'bookmark'),
      reminders: mergeList(x.reminders, y.reminders, gone, 'reminder'),
      tombstones: [...gone.values()],
    }
  }
  return canonical(out)
}

// Drops tombstones older than TOMBSTONE_DAYS, except one whose id the legacy v1 blob still holds: this build writes v1
// only in the notes wipe (without notes) and merges it on every read, so without that tombstone the item would come back once it aged out.
// A note tombstone the server has not confirmed (the device has an owner and pushed[course/id] differs) is kept too:
// ageing it out would leave the delete live on the server and every other device (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 5).
const prune = (d: NotesData, now: number, legacy: NotesData, meta: SyncMeta): NotesData => {
  const cut = new Date(now - TOMBSTONE_DAYS * 86_400_000).toISOString()
  return Object.fromEntries(
    Object.entries(d).map(([k, c]) => {
      const l = legacy[k]
      const old = new Set([...(l?.notes ?? []), ...(l?.bookmarks ?? []), ...(l?.reminders ?? [])].map((x) => x.id))
      return [k, { ...c, tombstones: c.tombstones.filter((t) => t.deletedAt >= cut || old.has(t.id) || (t.kind === 'note' && meta.owner !== null && meta.pushed[`${k}/${t.id}`] !== t.deletedAt)) }] // rule: unconfirmed-tombstone-kept
    }),
  )
}

/**
 * What the blob carries for sync (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 5): `epoch` counts the wipes at sign out;
 * `owner` is the account the notes are synced with (null: nobody yet); `cursor` is the server position of the note
 * stream; `pushed` maps `course/id` to the stamp (updatedAt, or deletedAt for a tombstone) the server last confirmed;
 * `refused` maps `course/id` to the stamp of a change the server refused (over the cap, dated too far ahead, invalid):
 * it stays on the device, unpushed, and is retried.
 */
export type SyncMeta = { epoch: number; owner: string | null; cursor: number; pushed: Record<string, string>; refused: Record<string, string> }
const noMeta = (): SyncMeta => ({ epoch: 0, owner: null, cursor: 0, pushed: {}, refused: {} })

function metaOf(j: unknown): SyncMeta {
  const o = (j && typeof j === 'object' ? j : {}) as Record<string, unknown>
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  const stamps = (v: unknown): Record<string, string> =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')) : {}
  return { epoch: Math.floor(num(o.epoch)), owner: typeof o.owner === 'string' ? o.owner : null, cursor: num(o.cursor), pushed: stamps(o.pushed), refused: stamps(o.refused) }
}
function readMeta(storage: Storage): SyncMeta {
  try {
    const j = JSON.parse(storage.getItem(NOTES_KEY) ?? 'null')
    // Only a blob this build reads as v2 speaks for the sync state; a corrupt one is replaced whole.
    return j && typeof j === 'object' && (j.v === 2 || j.v === FORMAT) && j.courses && typeof j.courses === 'object' ? metaOf(j) : noMeta()
  } catch {
    return noMeta()
  }
}
// Only the keys that differ from the default are written, so a blob that never synced looks as it always did.
const metaKeys = (m: SyncMeta): Record<string, unknown> => ({
  ...(m.epoch > 0 ? { epoch: m.epoch } : {}),
  ...(m.owner !== null ? { owner: m.owner } : {}),
  ...(m.cursor > 0 ? { cursor: m.cursor } : {}),
  ...(Object.keys(m.pushed).length ? { pushed: m.pushed } : {}),
  ...(Object.keys(m.refused).length ? { refused: m.refused } : {}),
})
// The higher epoch wins whole. Within one epoch: the stored owner (else ours), the larger cursor, per key the later stamp.
function mergeMeta(stored: SyncMeta, mem: SyncMeta): SyncMeta {
  if (stored.epoch !== mem.epoch) return stored.epoch > mem.epoch ? stored : mem
  const later = (a: Record<string, string>, b: Record<string, string>) => {
    const out = { ...a }
    for (const [k, v] of Object.entries(b)) if (v > (out[k] ?? '')) out[k] = v
    return out
  }
  const pushed = later(mem.pushed, stored.pushed)
  // A refusal ends once that stamp, or a later one, is confirmed: the set only ever shrinks that way, whatever tab merges it.
  const refused = Object.fromEntries(Object.entries(later(mem.refused, stored.refused)).filter(([k, v]) => (pushed[k] ?? '') < v)) // rule: refused-ends-when-confirmed
  return { epoch: mem.epoch, owner: stored.owner ?? mem.owner, cursor: Math.max(stored.cursor, mem.cursor), pushed, refused }
}

/** The data without any course's notes and note tombstones (a course left with nothing is dropped). */
function withoutNotes(d: NotesData): NotesData {
  const out: NotesData = {}
  for (const [k, c] of Object.entries(d)) {
    const rest = { ...c, notes: [], tombstones: c.tombstones.filter((t) => t.kind !== 'note') }
    if (rest.bookmarks.length || rest.reminders.length || rest.tombstones.length) out[k] = rest
  }
  return out
}

/** The v1 blob an older build may still read, rewritten without its notes; any other field stays as it was. */
function wipeLegacyNotes(storage: Storage): void {
  const raw = storage.getItem(LEGACY_NOTES_KEY)
  if (raw === null) return
  let j: { courses?: unknown } | null = null
  try {
    j = JSON.parse(raw)
  } catch {
    return // not readable by this build, so not merged into the device's notes either
  }
  if (!j || typeof j !== 'object' || !j.courses || typeof j.courses !== 'object') return
  const courses = Object.fromEntries(Object.entries(j.courses as Record<string, unknown>).map(([k, c]) => [k, c && typeof c === 'object' ? { ...c, notes: [] } : c]))
  storage.setItem(LEGACY_NOTES_KEY, JSON.stringify({ ...j, courses }))
}

/** Where the text of a v2 blob this code could not read is kept, once, before saving replaces it. */
export const UNREADABLE_KEY = 'lls.notes.v2.unreadable'

// The keys of the stored blob that this build does not know, at the top and per course: a later build may have added
// some. The sync keys (epoch, owner, cursor, pushed, refused) are this build's own (format 3), so they are known below
// and not carried. The stored side wins on a key the stored blob holds: this build never writes such an unknown key, so
// whatever is stored is the newer build's latest word. Read at save time, so a tab that loaded before the newer build
// wrote still carries the latest.
const KNOWN_TOP = ['v', 'courses', 'epoch', 'owner', 'cursor', 'pushed', 'refused'] // rule: sync-keys-are-known
const KNOWN_COURSE = ['notes', 'bookmarks', 'reminders', 'tombstones']
const unknown = (o: unknown, known: string[]): Record<string, unknown> => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k]) => !known.includes(k))) : {})
function carried(storage: Storage, courses: NotesData, have: Key, meta?: SyncMeta): Record<string, unknown> {
  // A blob judged unreadable is replaced whole: what it holds is in the backup, not carried.
  if (have.state === 'corrupt') return { ...metaKeys(meta ?? noMeta()), v: FORMAT, courses }
  let j: { courses?: unknown } | null = null
  try {
    j = JSON.parse(storage.getItem(NOTES_KEY) ?? 'null')
  } catch {
    // Corrupt: nothing to carry.
  }
  const old = j && typeof j === 'object' && j.courses && typeof j.courses === 'object' ? (j.courses as Record<string, unknown>) : {}
  const merged = Object.fromEntries(Object.entries(courses).map(([k, c]) => [k, { ...c, ...unknown(old[k], KNOWN_COURSE) }]))
  return { ...unknown(j, KNOWN_TOP), ...metaKeys(meta ?? metaOf(j)), v: FORMAT, courses: merged }
}

/**
 * Writes the notes under {@link NOTES_KEY}, dropping tombstones older than TOMBSTONE_DAYS (bar those the legacy v1
 * blob still needs). A v2 blob of a newer format belongs to a newer build and is never written over: the notes then
 * live in memory for this visit. A v2 blob that is corrupt is copied once to {@link UNREADABLE_KEY} (an existing
 * copy stays) and then replaced, so saving resumes; if that copy cannot be made, nothing is written.
 */
export function saveNotes(d: NotesData, storage: Storage, now: number = Date.now(), meta?: SyncMeta): void {
  const have = readKey(storage, NOTES_KEY)
  if (have.state === 'protected') return
  try {
    if (have.state === 'corrupt' && storage.getItem(UNREADABLE_KEY) === null) storage.setItem(UNREADABLE_KEY, have.raw!)
    storage.setItem(NOTES_KEY, JSON.stringify(carried(storage, prune(d, now, readKey(storage, LEGACY_NOTES_KEY).data, meta ?? readMeta(storage)), have, meta)))
  } catch {
    // Not remembered; the window still works for this visit.
  }
}

/** One copy of the notes that the windows and the classroom desk share; every change is saved and announced. */
export type NotesStore = {
  snapshot: () => NotesData
  /** Applies `f` to the notes. With `ifEpoch`, only while the device is still in that epoch (false: refused). */
  update: (f: (d: NotesData) => NotesData, ifEpoch?: number) => boolean
  // Read storage again: another tab saved (the window's storage event), so a change here starts from that.
  reload: () => void
  subscribe: (fn: () => void) => () => void
  /** Hears when the owner changes (a claim, a wipe, another tab's write): a claim changes no note, so `subscribe` is silent then. */
  subscribeOwner: (fn: () => void) => () => void
  /** The sync state of the blob (see {@link SyncMeta}). */
  meta: () => SyncMeta
  /** Changes the sync state; with `ifEpoch`, only while the device is still in that epoch (false: refused). */
  setMeta: (f: (m: SyncMeta) => SyncMeta, ifEpoch?: number) => boolean
  /**
   * Sign out: forgets every note and note tombstone and the sync state, rewrites the v1 blob without its notes, and
   * starts a new epoch. Bookmarks, reminders and their tombstones stay (they have no server copy yet), and so does
   * the unreadable backup (the one copy of a blob whose notes never reached the server).
   */
  clear: () => void
}

/** Re-renders when the notes change. */
export const useNotes = (store: NotesStore): NotesData => useSyncExternalStore(store.subscribe, store.snapshot)

export function createNotesStore(storage: Storage): NotesStore {
  const subs = new Set<() => void>()
  const ownerSubs = new Set<() => void>()
  const text = (d: NotesData) => JSON.stringify(d)
  const first = readStored(storage)
  let meta = readMeta(storage)
  let snap = prune(first.all, Date.now(), first.legacy, meta)
  // Whatever was only in the v1 blob is moved up once, so every tab holds the same ids and times from then on.
  if (text(snap) !== text(first.v2)) saveNotes(snap, storage)
  // Reads storage, merges it into this copy (nothing another tab saved is lost, nothing deleted comes back), applies
  // `f`, and takes the result. It is saved when it differs from what storage held, so what storage lost is put back;
  // the merge is a semilattice, so tabs converge and then stop writing. Subscribers hear only of a change to this copy.
  // A wipe by another tab (a higher stored epoch) comes first: this tab's own notes are dropped and the stored state (the
  // newer epoch's truth, notes written after the wipe included) is merged in, so nothing this tab held from before the
  // wipe is merged back.
  const apply = (f?: (d: NotesData) => NotesData, mf?: (m: SyncMeta) => SyncMeta, ifEpoch?: number): boolean => {
    const stored = readStored(storage)
    const sm = readMeta(storage)
    const before = text(snap)
    const adopted = sm.epoch > meta.epoch // rule: epoch-check
    if (adopted) snap = withoutNotes(snap)
    // Stored notes of an older epoch (a wipe whose write failed) are what the wipe removed: not merged back.
    const lost = sm.epoch < meta.epoch
    meta = mergeMeta(sm, meta)
    if (ifEpoch !== undefined && ifEpoch !== meta.epoch) {
      // A newer epoch in storage was adopted above: take its notes as a reload does, but write nothing.
      if (adopted) snap = prune(mergeNotes(stored.all, snap), Date.now(), stored.legacy, meta) // rule: refused-call-merges-stored-notes
      if (before !== text(snap)) subs.forEach((fn) => fn())
      return false
    }
    if (mf && !adopted) meta = mergeMeta(sm, metaOf(mf(meta)))
    const base = prune(lost ? snap : mergeNotes(stored.all, snap), Date.now(), stored.legacy, meta)
    const next = f ? f(base) : base
    const out = next === base ? base : canonical(next)
    snap = out
    if (text(out) !== text(stored.v2) || JSON.stringify(metaKeys(meta)) !== JSON.stringify(metaKeys(sm))) saveNotes(out, storage, Date.now(), meta)
    if (text(out) !== before) subs.forEach((fn) => fn())
    return true
  }
  // Every read and write goes through here, so a change of owner is announced wherever it came from, a refused call included.
  const sync = (f?: (d: NotesData) => NotesData, mf?: (m: SyncMeta) => SyncMeta, ifEpoch?: number): boolean => {
    const was = meta.owner
    const ok = apply(f, mf, ifEpoch)
    if (meta.owner !== was) ownerSubs.forEach((fn) => fn()) // rule: owner-change-is-announced
    return ok
  }
  return {
    snapshot: () => snap,
    update: (f, ifEpoch) => sync(f, undefined, ifEpoch),
    reload: () => void sync(),
    subscribe(fn) {
      subs.add(fn)
      return () => void subs.delete(fn)
    },
    subscribeOwner(fn) {
      ownerSubs.add(fn)
      return () => void ownerSubs.delete(fn)
    },
    meta: () => meta,
    setMeta: (f, ifEpoch) => sync(undefined, f, ifEpoch),
    // The wipe keeps only the fields this build knows (doc-7 section 5; open founder call).
    clear() {
      const was = meta.owner
      const epoch = Math.max(readMeta(storage).epoch, meta.epoch) + 1
      // What other tabs saved of bookmarks and reminders is kept with this copy's; no note is.
      snap = mergeNotes(withoutNotes(readKey(storage, NOTES_KEY).data), withoutNotes(snap)) // rule: wipe-drops-notes-only
      meta = { ...noMeta(), epoch }
      try {
        // A corrupt blob is copied once before the wipe replaces it (as saveNotes does).
        const was = readKey(storage, NOTES_KEY)
        if (was.state === 'corrupt' && storage.getItem(UNREADABLE_KEY) === null) storage.setItem(UNREADABLE_KEY, was.raw!) // rule: wipe-keeps-unreadable-copy
        wipeLegacyNotes(storage) // rule: wipe-rewrites-v1-without-notes
        // A v2 blob of a newer format belongs to a newer build and is not written over (as in saveNotes).
        if (readKey(storage, NOTES_KEY).state !== 'protected') storage.setItem(NOTES_KEY, JSON.stringify({ ...metaKeys(meta), v: FORMAT, courses: snap }))
      } catch {
        // Not remembered; this tab is wiped for this visit.
      }
      subs.forEach((fn) => fn())
      if (was !== null) ownerSubs.forEach((fn) => fn()) // rule: wipe-announces-owner
    },
  }
}
