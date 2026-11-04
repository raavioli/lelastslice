// The learner's notes, bookmarks and reminders, per course, kept in this
// browser for now. The server tables (their own rows each) come later.
export type Note = { id: string; text: string; at: string }
export type Bookmark = { id: string; title: string; url: string }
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

export function loadNotes(storage: Storage): NotesData {
  try {
    const j = JSON.parse(storage.getItem(NOTES_KEY) ?? 'null') as { v?: unknown; courses?: Record<string, Record<string, unknown>> } | null
    if (!j || j.v !== 1 || !j.courses || typeof j.courses !== 'object') return {}
    const out: NotesData = {}
    for (const [course, c] of Object.entries(j.courses)) {
      const list = (k: string, keys: string[]) => (Array.isArray(c?.[k]) && (c![k] as unknown[]).every((x) => strs(x, keys)) ? (c![k] as never[]) : null)
      const notes = list('notes', ['id', 'text', 'at'])
      const bookmarks = list('bookmarks', ['id', 'title', 'url'])
      const reminders = list('reminders', ['id', 'text'])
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
