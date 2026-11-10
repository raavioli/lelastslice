// The learner's notes, bookmarks and reminders, per course, kept in this
// browser for now. The server tables (their own rows each) come later.
import { useSyncExternalStore } from 'react'

export type Note = { id: string; text: string; at: string }
// A bookmark is a web address, or a folder: an episode's cheat sheet or its
// flash card deck, which then lies on the classroom desk.
export type LinkBookmark = { id: string; title: string; url: string }
export type FolderPart = 'handout' | 'deck'
export type FolderBookmark = { id: string; episode: string; part: FolderPart }
export type Bookmark = LinkBookmark | FolderBookmark
export type Reminder = { id: string; text: string; due?: string }
export type CourseNotes = { notes: Note[]; bookmarks: Bookmark[]; reminders: Reminder[] }
export type NotesData = Record<string, CourseNotes>
export type Kind = keyof CourseNotes

export const NOTES_KEY = 'lls.notes.v1'
export const emptyNotes = (): CourseNotes => ({ notes: [], bookmarks: [], reminders: [] })

let seq = 0
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`

function put<K extends Kind>(d: NotesData, course: string, kind: K, item: CourseNotes[K][number]): NotesData {
  const cur = d[course] ?? emptyNotes()
  return { ...d, [course]: { ...cur, [kind]: [...cur[kind], item] } }
}

export function addNote(d: NotesData, course: string, text: string): NotesData {
  const t = text.trim()
  return t ? put(d, course, 'notes', { id: newId(), text: t, at: new Date().toISOString() }) : d
}

export function addBookmark(d: NotesData, course: string, title: string, url: string): NotesData {
  const t = title.trim()
  const u = url.trim()
  // Only web addresses: a bookmark is shown as a link.
  if (!t || !/^https?:\/\//i.test(u)) return d
  return put(d, course, 'bookmarks', { id: newId(), title: t, url: u })
}

const FOLDER_PARTS: readonly string[] = ['handout', 'deck']
/** How many folders a course's desk holds; a bookmark past them is refused. */
export const DESK_FOLDERS = 8
const sameFolder = (b: Bookmark, episode: string, part: FolderPart) => 'part' in b && b.episode === episode && b.part === part

export function folderBookmarks(d: NotesData, course: string): FolderBookmark[] {
  return (d[course]?.bookmarks ?? []).filter((b): b is FolderBookmark => 'part' in b)
}

/** How many of the course's folders lie on its desk: those whose episode the course lists. */
export const deskCount = (d: NotesData, course: string, listed: (episode: string) => boolean = () => true) => folderBookmarks(d, course).filter((b) => listed(b.episode)).length

/** Each course's folders as its desk draws them (episode and part), leaving out courses with none. */
export function deskFolders(d: NotesData): Record<string, Pick<FolderBookmark, 'episode' | 'part'>[]> {
  const out: Record<string, Pick<FolderBookmark, 'episode' | 'part'>[]> = {}
  for (const course of Object.keys(d)) {
    const f = folderBookmarks(d, course)
    if (f.length) out[course] = f.map((b) => ({ episode: b.episode, part: b.part }))
  }
  return out
}

export const isFolderBookmarked = (d: NotesData, course: string, episode: string, part: FolderPart) =>
  (d[course]?.bookmarks ?? []).some((b) => sameFolder(b, episode, part))

/**
 * Bookmark the folder, or take the bookmark off when it has one. A full desk
 * takes no more; `listed` says which episodes the course still has, since
 * the desk draws only those (without it, every folder counts).
 */
export function toggleFolder(d: NotesData, course: string, episode: string, part: FolderPart, listed: (episode: string) => boolean = () => true): NotesData {
  if (!episode || !FOLDER_PARTS.includes(part)) return d
  const cur = d[course]
  if (cur && isFolderBookmarked(d, course, episode, part)) {
    return { ...d, [course]: { ...cur, bookmarks: cur.bookmarks.filter((b) => !sameFolder(b, episode, part)) } }
  }
  if (deskCount(d, course, listed) >= DESK_FOLDERS) return d
  return put(d, course, 'bookmarks', { id: newId(), episode, part })
}

export function addReminder(d: NotesData, course: string, text: string, due?: string): NotesData {
  const t = text.trim()
  return t ? put(d, course, 'reminders', { id: newId(), text: t, ...(due ? { due } : {}) }) : d
}

export function removeItem(d: NotesData, course: string, kind: Kind, id: string): NotesData {
  const cur = d[course]
  if (!cur) return d
  return { ...d, [course]: { ...cur, [kind]: (cur[kind] as { id: string }[]).filter((x) => x.id !== id) } }
}

const strs = (v: unknown, keys: string[]) => {
  const o = v as Record<string, unknown> | null
  return !!o && keys.every((k) => typeof o[k] === 'string')
}
const isBookmark = (v: unknown) => strs(v, ['id', 'title', 'url']) || (strs(v, ['id', 'episode', 'part']) && FOLDER_PARTS.includes((v as { part: string }).part))

export function loadNotes(storage: Storage): NotesData {
  try {
    const j = JSON.parse(storage.getItem(NOTES_KEY) ?? 'null') as { v?: unknown; courses?: Record<string, Record<string, unknown>> } | null
    if (!j || j.v !== 1 || !j.courses || typeof j.courses !== 'object') return {}
    const out: NotesData = {}
    for (const [course, c] of Object.entries(j.courses)) {
      const list = (k: string, ok: (x: unknown) => boolean) => (Array.isArray(c?.[k]) && (c![k] as unknown[]).every(ok) ? (c![k] as never[]) : null)
      const notes = list('notes', (x) => strs(x, ['id', 'text', 'at']))
      const bookmarks = list('bookmarks', isBookmark)
      const reminders = list('reminders', (x) => strs(x, ['id', 'text']))
      if (!notes || !bookmarks || !reminders) return {}
      out[course] = { notes, bookmarks, reminders }
    }
    return out
  } catch {
    return {}
  }
}

export function saveNotes(d: NotesData, storage: Storage): void {
  try {
    storage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: d }))
  } catch {
    // Not remembered; the window still works for this visit.
  }
}

/** One copy of the notes that the windows and the classroom desk share; every change is saved and announced. */
export type NotesStore = {
  snapshot: () => NotesData
  update: (f: (d: NotesData) => NotesData) => void
  // Read storage again: another tab saved (the window's storage event), so a change here starts from that.
  reload: () => void
  subscribe: (fn: () => void) => () => void
}

/** Re-renders when the notes change. */
export const useNotes = (store: NotesStore): NotesData => useSyncExternalStore(store.subscribe, store.snapshot)

export function createNotesStore(storage: Storage): NotesStore {
  let snap = loadNotes(storage)
  const subs = new Set<() => void>()
  return {
    snapshot: () => snap,
    update(f) {
      const next = f(snap)
      if (next === snap) return
      snap = next
      saveNotes(snap, storage)
      subs.forEach((fn) => fn())
    },
    reload() {
      snap = loadNotes(storage)
      subs.forEach((fn) => fn())
    },
    subscribe(fn) {
      subs.add(fn)
      return () => void subs.delete(fn)
    },
  }
}
