// Notes on the wire and the device's copy side by side (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, sections 1 and 2). The merge rule
// itself is the store's mergeNotes, shared with the tabs; this file only converts rows to and from the store's shape,
// so one fixture can pin the rule for the server and for this client.
import { emptyNotes, mergeNotes, type Note, type NotesData } from '../notesStore'
import { normTime } from '../progress/merge'

/** A note as the server holds it, in a pull and (with the groups left out as needed) in a push. */
export type WireRow = { text: string | null; at: string | null; updatedAt: string | null; deletedAt: string | null }
export type NoteChange = { courseKey: string; id: string; stamp: string; row: Partial<WireRow> }

/** The key of `pushed` in the sync state: the course, a '/', the note id. */
export const stampKey = (courseKey: string, id: string) => `${courseKey}/${id}`

/** One wire row as the store's data for that course and id: a live note and/or a tombstone. */
export function dataOfRow(courseKey: string, id: string, row: unknown): NotesData {
  const r = (row ?? {}) as Record<string, unknown>
  const updatedAt = normTime(r.updatedAt)
  const deletedAt = normTime(r.deletedAt)
  const live = typeof r.text === 'string' && typeof r.at === 'string' && updatedAt !== null
  // Keys in sorted order, as the store keeps them: the tie in the merge compares the item as JSON text.
  const notes: Note[] = live ? [{ at: r.at as string, id, text: r.text as string, updatedAt }] : []
  const tombstones = deletedAt !== null ? [{ id, kind: 'note' as const, deletedAt }] : []
  return notes.length || tombstones.length ? { [courseKey]: { ...emptyNotes(), notes, tombstones } } : {}
}

/** The wire row of one note in the store's data (all four keys, null where it holds nothing). */
export function rowOfData(d: NotesData, courseKey: string, id: string): WireRow {
  const c = d[courseKey]
  const live = c?.notes.find((n) => n.id === id)
  const gone = c?.tombstones.find((t) => t.kind === 'note' && t.id === id)
  return { text: live?.text ?? null, at: live?.at ?? null, updatedAt: live?.updatedAt ?? null, deletedAt: gone?.deletedAt ?? null }
}

/** Two wire rows of one note as one, by the store's merge rule. */
export function mergeWire(a: WireRow, b: WireRow): WireRow {
  const course = 'fixture/course'
  return rowOfData(mergeNotes(dataOfRow(course, 'n', a), dataOfRow(course, 'n', b)), course, 'n')
}

/**
 * What the server may lack: every live note and every tombstone (without a live note of its id) whose stamp,
 * updatedAt or deletedAt, differs from the one the server last confirmed.
 */
export function pendingChanges(d: NotesData, pushed: Record<string, string>): NoteChange[] {
  // Order is load bearing at the account cap (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md section 5): deletes first, then edits of notes
  // the server already holds, then new adds, so a refused add never keeps a delete or an edit from landing.
  const deletes: NoteChange[] = []
  const edits: NoteChange[] = []
  const adds: NoteChange[] = []
  for (const [courseKey, c] of Object.entries(d)) {
    const live = new Set(c.notes.map((n) => n.id))
    for (const n of c.notes) {
      const key = stampKey(courseKey, n.id)
      if (pushed[key] === n.updatedAt) continue
      ;(key in pushed ? edits : adds).push({ courseKey, id: n.id, stamp: n.updatedAt, row: { text: n.text, at: n.at, updatedAt: n.updatedAt } })
    }
    for (const t of c.tombstones) {
      if (t.kind !== 'note' || live.has(t.id)) continue
      if (pushed[stampKey(courseKey, t.id)] !== t.deletedAt) deletes.push({ courseKey, id: t.id, stamp: t.deletedAt, row: { deletedAt: t.deletedAt } })
    }
  }
  return [...deletes, ...edits, ...adds] // rule: deletes-edits-before-adds
}
