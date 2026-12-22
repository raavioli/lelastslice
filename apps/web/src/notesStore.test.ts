import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
import { classroomProps } from './iso/interior'
import { addBookmark, addNote, addReminder, createNotesStore, DESK_FOLDERS, deskCount, deskFolders, emptyNotes, folderBookmarks, isFolderBookmarked, loadNotes, mergeNotes, NOTES_KEY, removeItem, saveNotes, toggleFolder, type NotesData } from './notesStore'

// The key an older build wrote its v1 blob under; this build reads it and writes it only in the notes wipe, without the notes.
const V1 = 'lls.notes.v1'
beforeEach(() => localStorage.clear())

describe('notes store', () => {
  it('keeps notes, bookmarks and reminders as separate lists per course', () => {
    let d = loadNotes(localStorage)
    d = addNote(d, 'a/b', 'Remember the base case')
    d = addBookmark(d, 'a/b', 'Wikipedia', 'https://example.com/x')
    d = addReminder(d, 'a/b', 'Revise episode 3', '2026-12-01')
    d = addNote(d, 'c/d', 'Other course')
    expect(d['a/b']!.notes.map((n) => n.text)).toEqual(['Remember the base case'])
    expect(d['a/b']!.bookmarks[0]).toMatchObject({ title: 'Wikipedia', url: 'https://example.com/x' })
    expect(d['a/b']!.reminders[0]).toMatchObject({ text: 'Revise episode 3', due: '2026-12-01' })
    expect(d['c/d']!.notes).toHaveLength(1)
    expect(d['c/d']!.bookmarks).toEqual([])
  })

  it('ignores blank text', () => {
    const d = addNote(addReminder(addBookmark({}, 'a/b', '  ', ''), 'a/b', '', undefined), 'a/b', '   ')
    expect(d).toEqual({})
  })

  it('refuses a bookmark address that is not http or https (no javascript: links)', () => {
    expect(addBookmark({}, 'a/b', 'Bad', 'javascript:alert(1)')).toEqual({})
    expect(addBookmark({}, 'a/b', 'Fine', 'http://example.com')['a/b']!.bookmarks).toHaveLength(1)
  })

  it('removes one item by id and leaves the rest', () => {
    let d = addNote({}, 'a/b', 'one')
    d = addNote(d, 'a/b', 'two')
    const id = d['a/b']!.notes[0]!.id
    d = removeItem(d, 'a/b', 'notes', id)
    expect(d['a/b']!.notes.map((n) => n.text)).toEqual(['two'])
  })

  it('round trips through localStorage under a versioned key', () => {
    expect(NOTES_KEY).toBe('lls.notes.v2')
    saveNotes(addNote({}, 'a/b', 'kept'), localStorage)
    expect(loadNotes(localStorage)['a/b']!.notes[0]!.text).toBe('kept')
  })

  it('starts empty on bad or foreign data and when storage throws', () => {
    for (const bad of ['{nope', '{"v":9}', '[]', '{"v":1,"courses":{"a/b":{"notes":"x"}}}']) {
      localStorage.setItem(NOTES_KEY, bad)
      expect(loadNotes(localStorage), bad).toEqual({})
    }
    expect(loadNotes({ getItem: () => { throw new Error('no') } } as unknown as Storage)).toEqual({})
    expect(emptyNotes()).toEqual({ notes: [], bookmarks: [], reminders: [], tombstones: [] })
  })
})

describe('folder bookmarks: a cheat sheet or a flash card deck, kept on the desk', () => {
  it('toggles on and off by episode and part, in the order they were made', () => {
    let d = toggleFolder({}, 'a/b', 'e2', 'deck')
    d = toggleFolder(d, 'a/b', 'e1', 'handout')
    expect(isFolderBookmarked(d, 'a/b', 'e2', 'deck')).toBe(true)
    expect(isFolderBookmarked(d, 'a/b', 'e2', 'handout')).toBe(false)
    expect(folderBookmarks(d, 'a/b').map((b) => [b.episode, b.part])).toEqual([['e2', 'deck'], ['e1', 'handout']])
    d = toggleFolder(d, 'a/b', 'e2', 'deck')
    expect(folderBookmarks(d, 'a/b').map((b) => [b.episode, b.part])).toEqual([['e1', 'handout']])
  })

  it(`stop at ${8}, the folders the desk holds: a ninth is refused, and one can still be taken off`, () => {
    expect(DESK_FOLDERS).toBe(8)
    let d = {}
    for (let i = 1; i <= 8; i++) d = toggleFolder(d, 'a/b', `e${i}`, 'deck')
    const full = d
    expect(toggleFolder(full, 'a/b', 'e9', 'deck')).toBe(full)
    expect(folderBookmarks(toggleFolder(full, 'a/b', 'e1', 'deck'), 'a/b')).toHaveLength(7)
    // Another course has a desk of its own.
    expect(folderBookmarks(toggleFolder(full, 'c/d', 'e9', 'deck'), 'c/d')).toHaveLength(1)
  })

  it('count only folders whose episode the course lists, as the desk draws only those', () => {
    let d = toggleFolder({}, 'a/b', 'gone', 'deck')
    for (let i = 1; i <= 7; i++) d = toggleFolder(d, 'a/b', `e${i}`, 'deck')
    const listed = (e: string) => e !== 'gone'
    expect(folderBookmarks(toggleFolder(d, 'a/b', 'e8', 'deck', listed), 'a/b')).toHaveLength(9)
    // Without the list every folder counts: the desk is full.
    expect(toggleFolder(d, 'a/b', 'e8', 'deck')).toBe(d)
  })

  it('are listed per course for the desks, leaving out courses with none, so a first note changes nothing there', () => {
    let d = addNote({}, 'a/b', 'a note')
    expect(deskFolders(d)).toEqual({})
    d = toggleFolder(addReminder(d, 'c/d', 'soon'), 'c/d', 'e1', 'deck')
    expect(deskFolders(d)).toEqual({ 'c/d': [{ episode: 'e1', part: 'deck' }] })
  })

  it('sit beside web link bookmarks, which still load as they were saved', () => {
    localStorage.setItem(V1, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [], reminders: [], bookmarks: [{ id: 'x', title: 'Old', url: 'https://example.com' }] } } }))
    let d = loadNotes(localStorage)
    d = toggleFolder(d, 'a/b', 'e1', 'deck')
    saveNotes(d, localStorage)
    const back = loadNotes(localStorage)
    expect(back['a/b']!.bookmarks).toHaveLength(2)
    expect(back['a/b']!.bookmarks[0]).toMatchObject({ id: 'x', title: 'Old', url: 'https://example.com' })
    expect(folderBookmarks(back, 'a/b').map((b) => b.part)).toEqual(['deck'])
  })

  it('refuse a part that is not a cheat sheet or a deck, on load as on toggle', () => {
    expect(toggleFolder({}, 'a/b', 'e1', 'lecture' as never)).toEqual({})
    localStorage.setItem(V1, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [], reminders: [], bookmarks: [{ id: 'x', episode: 'e1', part: 'lecture' }] } } }))
    expect(loadNotes(localStorage)['a/b']!.bookmarks).toEqual([])
  })
})

describe('createNotesStore: one copy the windows and the desk share', () => {
  it('starts from storage, saves every change and tells each subscriber', () => {
    saveNotes(addNote({}, 'a/b', 'kept'), localStorage)
    const store = createNotesStore(localStorage)
    expect(store.snapshot()['a/b']!.notes).toHaveLength(1)
    const heard = vi.fn()
    const stop = store.subscribe(heard)
    store.update((d) => toggleFolder(d, 'a/b', 'e1', 'deck'))
    expect(heard).toHaveBeenCalledTimes(1)
    expect(folderBookmarks(loadNotes(localStorage), 'a/b')).toHaveLength(1)
    stop()
    store.update((d) => addNote(d, 'a/b', 'more'))
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('reloads what another tab saved, and tells each subscriber', () => {
    const store = createNotesStore(localStorage)
    const heard = vi.fn()
    store.subscribe(heard)
    saveNotes(addNote({}, 'a/b', 'from the other tab'), localStorage)
    store.reload()
    expect(store.snapshot()['a/b']!.notes[0]!.text).toBe('from the other tab')
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('tells no one when a change changes nothing', () => {
    const store = createNotesStore(localStorage)
    const heard = vi.fn()
    store.subscribe(heard)
    store.update((d) => addNote(d, 'a/b', '   '))
    expect(heard).not.toHaveBeenCalled()
  })
})

// A tab's view of the storage: its own store over the one shared storage.
const tab = () => createNotesStore(localStorage)
const texts = (d: NotesData, course = 'a/b') => (d[course]?.notes ?? []).map((n) => n.text)

describe('two tabs: a change starts from what is saved, not from a stale copy', () => {
  it('update keeps a note another tab saved that this store never heard of', () => {
    const one = tab()
    const two = tab()
    one.update((d) => addNote(d, 'a/b', 'from one'))
    two.update((d) => addNote(d, 'a/b', 'from two')) // no reload: its storage event has not come
    expect(texts(loadNotes(localStorage))).toEqual(['from one', 'from two'])
    expect(texts(two.snapshot())).toEqual(['from one', 'from two'])
  })

  it('does not bring back a note deleted in another tab when a stale tab adds', () => {
    const one = tab()
    one.update((d) => addNote(d, 'a/b', 'doomed'))
    const two = tab() // has the note
    const id = one.snapshot()['a/b']!.notes[0]!.id
    one.update((d) => removeItem(d, 'a/b', 'notes', id))
    two.update((d) => addNote(d, 'a/b', 'fresh')) // stale: still holds "doomed"
    expect(texts(loadNotes(localStorage))).toEqual(['fresh'])
    one.reload()
    expect(texts(one.snapshot())).toEqual(['fresh'])
  })

  it('reload merges what storage holds into this copy and does not replace it', () => {
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'local'))
    // The other tab wrote a blob that lacks our note (it had not heard of it).
    const other = addNote({}, 'a/b', 'remote')
    saveNotes(other, localStorage)
    store.reload()
    expect(texts(store.snapshot())).toEqual(['local', 'remote'])
  })

  it('reload tells no one when nothing changed', () => {
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'kept'))
    const heard = vi.fn()
    store.subscribe(heard)
    store.reload()
    store.reload()
    expect(heard).not.toHaveBeenCalled()
  })

  it('two tabs that each bookmarked the same folder show one bookmark, and taking it off removes every copy', () => {
    const one = tab()
    one.update((d) => toggleFolder(d, 'a/b', 'e1', 'deck'))
    const mine = folderBookmarks(one.snapshot(), 'a/b')[0]!
    // The other tab, in its own storage, bookmarked the same folder under an id of its own.
    const theirs = { ...mine, id: mine.id < 'm' ? 'zzz-other' : '000-other' }
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: { 'a/b': { notes: [], reminders: [], tombstones: [], bookmarks: [theirs] } } }))
    one.reload()
    // Both copies are kept (no tombstone is written for the dupe); the learner sees one.
    expect(one.snapshot()['a/b']!.bookmarks).toHaveLength(2)
    expect(one.snapshot()['a/b']!.tombstones).toEqual([])
    expect(folderBookmarks(one.snapshot(), 'a/b')).toHaveLength(1)
    expect(deskFolders(one.snapshot())).toEqual({ 'a/b': [{ episode: 'e1', part: 'deck' }] })
    expect(deskCount(one.snapshot(), 'a/b')).toBe(1)
    // The learner taps the one bookmark off: both copies go, and the store holds no live copy.
    one.update((d) => toggleFolder(d, 'a/b', 'e1', 'deck'))
    expect(one.snapshot()['a/b']!.bookmarks).toEqual([])
    expect(one.snapshot()['a/b']!.tombstones.map((t) => t.id).sort()).toEqual([mine.id, theirs.id].sort())
    expect(isFolderBookmarked(one.snapshot(), 'a/b', 'e1', 'deck')).toBe(false)
  })

  it('toggling a folder off tombstones every copy, so none comes back', () => {
    const f = (id: string) => ({ id, episode: 'e1', part: 'deck' as const, updatedAt: '2026-11-01T00:00:00.000Z' })
    const d: NotesData = { 'a/b': { ...emptyNotes(), bookmarks: [f('m'), f('z')] } }
    const off = toggleFolder(d, 'a/b', 'e1', 'deck')
    expect(off['a/b']!.bookmarks).toEqual([])
    expect(off['a/b']!.tombstones.map((t) => t.id).sort()).toEqual(['m', 'z'])
    // The notes window removes by id; the learner sees one row, so that takes every copy too.
    const removed = removeItem(d, 'a/b', 'bookmarks', 'm')
    expect(folderBookmarks(removed, 'a/b')).toEqual([])
    expect(isFolderBookmarked(removed, 'a/b', 'e1', 'deck')).toBe(false)
  })

  it('the desk cap counts distinct folders, and more than eight stored cannot crash it', () => {
    const f = (id: string, episode: string) => ({ id, episode, part: 'deck' as const, updatedAt: '2026-11-01T00:00:00.000Z' })
    // Seven distinct folders, one of them twice: eight stored, seven distinct, so an eighth distinct is allowed.
    const d: NotesData = { 'a/b': { ...emptyNotes(), bookmarks: [...[1, 2, 3, 4, 5, 6, 7].map((i) => f(`id${i}`, `e${i}`)), f('dupe', 'e1')] } }
    expect(deskCount(d, 'a/b')).toBe(7)
    expect(folderBookmarks(toggleFolder(d, 'a/b', 'e8', 'deck'), 'a/b')).toHaveLength(8)
    // More than eight stored (merged from tabs) does not crash and refuses a further folder.
    const many: NotesData = { 'a/b': { ...emptyNotes(), bookmarks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => f(`id${i}`, `e${i}`)) } }
    expect(() => deskFolders(many)).not.toThrow()
    expect(toggleFolder(many, 'a/b', 'e11', 'deck')).toBe(many)
  })

  it('the desk cap is checked on what storage holds now, so a stale tab cannot add a ninth', () => {
    const stale = tab()
    const other = tab()
    for (let i = 1; i <= DESK_FOLDERS; i++) other.update((d) => toggleFolder(d, 'a/b', `e${i}`, 'deck'))
    stale.update((d) => toggleFolder(d, 'a/b', 'e9', 'deck'))
    expect(folderBookmarks(loadNotes(localStorage), 'a/b')).toHaveLength(DESK_FOLDERS)
  })
})

describe('loading: a bad item or course costs only itself, and the old format moves up', () => {
  const good = { id: 'n1', text: 'kept', at: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z' }
  it('one corrupt course does not blank the rest', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: { 'a/b': { notes: [good], bookmarks: [], reminders: [], tombstones: [] }, 'c/d': { notes: 'broken' }, 'e/f': null } }))
    expect(Object.keys(loadNotes(localStorage))).toEqual(['a/b'])
    expect(texts(loadNotes(localStorage))).toEqual(['kept'])
  })

  it('one corrupt item drops that item only', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: { 'a/b': { notes: [good, { id: 'n2' }, 7], bookmarks: [{ id: 'b1', title: 'T', url: 'https://x.org', updatedAt: good.at }], reminders: [], tombstones: [{ id: 'z' }] } } }))
    const d = loadNotes(localStorage)
    expect(texts(d)).toEqual(['kept'])
    expect(d['a/b']!.bookmarks).toHaveLength(1)
    expect(d['a/b']!.tombstones).toEqual([])
  })

  it('migrates v1 to v2 with nothing lost: ids kept, updatedAt from at where there is one, else the fixed epoch', () => {
    const v1 = { v: 1, courses: { 'a/b': { notes: [{ id: 'n1', text: 'old note', at: '2026-01-02T03:04:05.000Z' }], bookmarks: [{ id: 'b1', title: 'T', url: 'https://x.org' }, { id: 'f1', episode: 'e1', part: 'deck' }], reminders: [{ id: 'r1', text: 'soon', due: '2026-12-01' }] } } }
    localStorage.setItem(V1, JSON.stringify(v1))
    const store = tab()
    const c = store.snapshot()['a/b']!
    expect(c.notes[0]).toEqual({ id: 'n1', text: 'old note', at: '2026-01-02T03:04:05.000Z', updatedAt: '2026-01-02T03:04:05.000Z' })
    expect(c.bookmarks.map((b) => b.id).sort()).toEqual(['b1', 'f1'])
    expect(c.reminders[0]).toMatchObject({ id: 'r1', text: 'soon', due: '2026-12-01' })
    for (const x of [...c.bookmarks, ...c.reminders]) expect(x.updatedAt).toBe('1970-01-01T00:00:00.000Z')
    // Written once as v2 under its own key; the v1 blob is left exactly as it was.
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(raw.v).toBe(3)
    expect(raw.courses['a/b'].notes[0].id).toBe('n1')
    expect(raw.courses['a/b'].tombstones).toEqual([])
    expect(JSON.parse(localStorage.getItem(V1)!)).toEqual(v1)
  })

  it('prunes tombstones older than 30 days when it saves, and keeps newer ones', () => {
    const now = Date.parse('2026-11-11T00:00:00.000Z')
    const day = 86_400_000
    const d: NotesData = { 'a/b': { ...emptyNotes(), tombstones: [{ id: 'old', kind: 'note', deletedAt: new Date(now - 31 * day).toISOString() }, { id: 'new', kind: 'note', deletedAt: new Date(now - 29 * day).toISOString() }] } }
    saveNotes(d, localStorage, now)
    expect(loadNotes(localStorage)['a/b']!.tombstones.map((t) => t.id)).toEqual(['new'])
  })
})

describe('mergeNotes: the rule tabs use now and devices will use later', () => {
  const T = (n: number) => new Date(Date.UTC(2026, 10, 1, 0, 0, n)).toISOString()
  const note = (id: string, text: string, n: number) => ({ id, text, at: T(n), updatedAt: T(n) })
  const course = (over: Partial<NotesData[string]>) => ({ ...emptyNotes(), ...over })

  it('last writer wins per item by updatedAt, whichever side it is on', () => {
    const a = { 'a/b': course({ notes: [note('n1', 'old', 1)] }) }
    const b = { 'a/b': course({ notes: [note('n1', 'new', 2)] }) }
    expect(texts(mergeNotes(a, b))).toEqual(['new'])
    expect(texts(mergeNotes(b, a))).toEqual(['new'])
  })

  it('a tombstone wins over an add or edit with an earlier or equal updatedAt, not a later one', () => {
    const tomb = (n: number) => ({ 'a/b': course({ tombstones: [{ id: 'n1', kind: 'note' as const, deletedAt: T(n) }] }) })
    const item = (n: number) => ({ 'a/b': course({ notes: [note('n1', 'x', n)] }) })
    expect(texts(mergeNotes(item(1), tomb(2)))).toEqual([])
    expect(texts(mergeNotes(tomb(2), item(2)))).toEqual([])
    expect(texts(mergeNotes(item(3), tomb(2)))).toEqual(['x'])
    expect(mergeNotes(item(1), tomb(2))['a/b']!.tombstones).toEqual([{ id: 'n1', kind: 'note', deletedAt: T(2) }])
  })

  it('keeps both sides courses and leaves its inputs alone', () => {
    const a = { 'a/b': course({ notes: [note('n1', 'x', 1)] }) }
    const b = { 'c/d': course({ notes: [note('n2', 'y', 1)] }) }
    const frozen = JSON.stringify([a, b])
    expect(Object.keys(mergeNotes(a, b)).sort()).toEqual(['a/b', 'c/d'])
    expect(JSON.stringify([a, b])).toBe(frozen)
  })

  // A small deterministic generator (mulberry32) over a handful of ids and times, so ties and clashes are common.
  const rng = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // Yesterday midnight, so the generated tombstones are never old enough to be pruned.
  const DAY0 = Math.floor(Date.now() / 86_400_000) * 86_400_000 - 86_400_000
  // The same instant in a mix of valid ISO forms (whole seconds, milliseconds, an offset), as old or foreign copies may hold it.
  // `spread` also moves the instant by whole days, up to over a year either way, so times can lie more than 30 days apart.
  const stampAt = (r: () => number, n: number, spread = false) => {
    const d = new Date(DAY0 + n * 500 + (spread ? Math.floor(r() * 5 - 2) * 200 * 86_400_000 : 0))
    const iso = d.toISOString()
    const forms = [iso, iso.replace(/\.000Z$/, 'Z'), iso.replace('Z', '+00:00'), iso.replace(/\.(\d{3})Z$/, (_m, ms) => `.${ms}000Z`)]
    return forms[Math.floor(r() * forms.length)]!
  }
  // Raw stored blobs: link and folder bookmarks, reminders with and without due, unknown extra fields, varied key order.
  const genBlob = (r: () => number, spread = false) => {
    const pick = <X,>(xs: X[]) => xs[Math.floor(r() * xs.length)]!
    const stamp = (rr: () => number, n: number) => stampAt(rr, n, spread)
    const shuffled = <O extends object>(o: O): O => Object.fromEntries(Object.entries(o).sort(() => r() - 0.5)) as O
    const courses: Record<string, unknown> = {}
    for (const c of ['a/b', 'c/d']) {
      if (r() < 0.2) continue
      const notes = []
      const bookmarks = []
      const reminders = []
      const tombstones = []
      for (const id of ['n1', 'n2', 'n3']) if (r() < 0.6) notes.push(shuffled({ id, text: pick(['p', 'q']), at: stamp(r, 1), updatedAt: stamp(r, pick([1, 2, 3, 4])), ...(r() < 0.3 ? { extra: pick(['x', 'y']) } : {}) }))
      for (const id of ['f1', 'f2', 'f3']) if (r() < 0.6) bookmarks.push(shuffled({ id, episode: pick(['e1', 'e2']), part: pick(['deck', 'handout']), updatedAt: stamp(r, pick([1, 2, 3, 4])) }))
      for (const id of ['l1', 'l2']) if (r() < 0.5) bookmarks.push(shuffled({ id, title: pick(['t', 'u']), url: pick(['https://x.org', 'http://y.org']), updatedAt: stamp(r, pick([1, 2, 3, 4])), ...(r() < 0.3 ? { note: 'z' } : {}) }))
      for (const id of ['r1', 'r2']) if (r() < 0.6) reminders.push(shuffled({ id, text: pick(['p', 'q']), ...(r() < 0.5 ? { due: pick(['2026-12-01', '2026-12-02']) } : {}), ...(r() < 0.5 ? { updatedAt: stamp(r, pick([1, 2, 3, 4])) } : {}) }))
      for (const id of ['n1', 'f1', 'r1', 'n2', 'l1']) if (r() < 0.3) tombstones.push(shuffled({ id, deletedAt: stamp(r, pick([1, 2, 3, 4])) }))
      courses[c] = { notes, bookmarks, reminders, tombstones }
    }
    return { v: 2, courses }
  }
  // Notes as the store would load them from that blob (this is where the times are normalised).
  // The legacy v1 blob an older build may still hold: no tombstones, and no times but a note's `at`.
  const genLegacy = (r: () => number) => {
    const courses: Record<string, unknown> = {}
    for (const c of ['a/b', 'c/d']) {
      if (r() < 0.3) continue
      const has = () => r() < 0.6
      courses[c] = {
        notes: ['n1', 'n2', 'n3'].filter(has).map((id) => ({ id, text: r() < 0.5 ? 'p' : 'q', at: stampAt(r, 1, true) })),
        bookmarks: [...['l1', 'l2'].filter(has).map((id) => ({ id, title: 't', url: 'https://x.org' })), ...['f1', 'f2'].filter(has).map((id) => ({ id, episode: r() < 0.5 ? 'e1' : 'e2', part: 'deck' }))],
        reminders: ['r1', 'r2'].filter(has).map((id) => ({ id, text: 'p' })),
      }
    }
    return { v: 1, courses }
  }
  const loaded = (blob: unknown, legacy?: unknown): NotesData =>
    loadNotes({ getItem: (k: string) => (k === NOTES_KEY ? JSON.stringify(blob) : k === V1 && legacy ? JSON.stringify(legacy) : null) } as unknown as Storage)
  // Times may span more than 30 days, and the legacy key is sometimes present.
  const gen = (r: () => number): NotesData => loaded(genBlob(r, true), r() < 0.4 ? genLegacy(r) : undefined)
  // Without the spread: a store prunes tombstones past 30 days, which the pure merge does not, so the two are compared on recent times.
  const genNear = (r: () => number): NotesData => loaded(genBlob(r), r() < 0.4 ? genLegacy(r) : undefined)
  const same = (x: NotesData, y: NotesData) => expect(JSON.stringify(x)).toBe(JSON.stringify(y))
  // What the learner sees of a course after the reader's view: item ids and one entry per folder.
  const view = (d: NotesData) =>
    Object.fromEntries(
      Object.entries(d).map(([k, c]) => [k, { notes: c.notes.map((n) => n.id), reminders: c.reminders.map((x) => x.id), links: c.bookmarks.filter((b) => !('part' in b)).map((b) => b.id), folders: folderBookmarks(d, k).map((b) => `${b.episode}/${b.part}`) }]),
    )

  // The two 1000 case loops below take 0.6 to 1.0 s alone and 2.6 to 5.2 s in a full parallel run under load (measured 2026-12-19, LLS-50).
  // Only they get this room; the 5 s default stays in force for every other test. A timeout set lower on the command line is overridden by it.
  // 15 s matches the budget the long campus tests already use (campusTestBudget), about 3 times the worst loaded time seen.
  const PROPERTY_TIMEOUT = 15_000

  it('is commutative, associative and idempotent over 1000 generated cases', () => {
    const r = rng(20261111)
    for (let i = 0; i < 1000; i++) {
      const a = gen(r)
      const b = gen(r)
      const c = gen(r)
      same(mergeNotes(a, b), mergeNotes(b, a))
      same(mergeNotes(mergeNotes(a, b), c), mergeNotes(a, mergeNotes(b, c)))
      // Idempotent: merging a copy with itself, or with something already merged in, changes nothing.
      same(mergeNotes(a, a), loaded({ v: 2, courses: a }))
      same(mergeNotes(mergeNotes(a, b), b), mergeNotes(a, b))
      same(mergeNotes(mergeNotes(a, b), a), mergeNotes(a, b))
      same(mergeNotes(mergeNotes(a, b), mergeNotes(a, b)), mergeNotes(a, b))
    }
  }, PROPERTY_TIMEOUT)

  it('the store result, as the learner sees it, is the same for both groupings of three copies', () => {
    const r = rng(777)
    for (let i = 0; i < 1000; i++) {
      const a = genNear(r)
      const b = genNear(r)
      const c = genNear(r)
      const left = mergeNotes(mergeNotes(a, b), c)
      const right = mergeNotes(a, mergeNotes(b, c))
      expect(view(left)).toEqual(view(right))
      expect(deskFolders(left)).toEqual(deskFolders(right))
      // A store holding a, hearing of b then c, lands on the same thing as one hearing of c then b.
      for (const [first, second] of [[b, c], [c, b]] as const) {
        localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: a }))
        const s = tab()
        localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: first }))
        s.reload()
        localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: second }))
        s.reload()
        expect(view(s.snapshot())).toEqual(view(left))
      }
      localStorage.clear()
    }
  }, PROPERTY_TIMEOUT)

  it('every v1 item deleted through a store stays deleted after the clock moves past the 30 days, in a fresh tab, over 300 generated cases', () => {
    const r = rng(4242)
    try {
      for (let i = 0; i < 300; i++) {
        localStorage.clear()
        localStorage.setItem(V1, JSON.stringify(genLegacy(r)))
        const store = tab()
        const keepers = new Set<string>()
        // Delete a random part of what the store holds; the rest must stay.
        store.update((d) => {
          let out = d
          for (const [course, c] of Object.entries(d)) {
            for (const [kind, list] of [['notes', c.notes], ['bookmarks', c.bookmarks], ['reminders', c.reminders]] as const) {
              for (const x of list) {
                if (r() < 0.6) out = removeItem(out, course, kind, x.id)
                else keepers.add(`${course}/${kind}/${x.id}`)
              }
            }
          }
          return out
        })
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(Date.now() + [0, 29, 31, 400][Math.floor(r() * 4)]! * 86_400_000)
        const left = new Set<string>()
        for (const d of [tab().snapshot(), loadNotes(localStorage)]) for (const [course, c] of Object.entries(d)) for (const kind of ['notes', 'bookmarks', 'reminders'] as const) for (const x of c[kind]) left.add(`${course}/${kind}/${x.id}`)
        // Folder copies go together, so a kept folder entry may take a copy with it: only a deleted item coming back is a failure.
        for (const k of left) if (!keepers.has(k)) throw new Error(`case ${i}: ${k} came back`)
        vi.useRealTimers()
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('an item at a whole second loses to a tombstone half a second later, whatever form the times are written in', () => {
    const blob = { v: 2, courses: { 'a/b': { notes: [{ id: 'n1', text: 'x', at: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T10:00:00Z' }], bookmarks: [], reminders: [], tombstones: [{ id: 'n1', deletedAt: '2026-11-01T10:00:00.500Z' }] } } }
    expect(texts(loaded(blob))).toEqual([])
    // A time is kept in one form, and a value that is no time at all is dropped.
    const odd = { v: 2, courses: { 'a/b': { notes: [{ id: 'n2', text: 'y', at: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T11:00:00+01:00' }], bookmarks: [], reminders: [], tombstones: [{ id: 'z', deletedAt: 'junk' }] } } }
    const d = loaded(odd)['a/b']!
    expect(d.notes[0]!.updatedAt).toBe('2026-11-01T10:00:00.000Z')
    expect(d.tombstones).toEqual([])
  })
})

describe('old v1 items and tombstones', () => {
  it('a v1 item with no time is dated the epoch on every parse, so any tombstone beats it and parsing is deterministic', () => {
    const v1 = { v: 1, courses: { 'a/b': { notes: [], bookmarks: [], reminders: [{ id: 'r1', text: 'soon' }] } } }
    localStorage.setItem(V1, JSON.stringify(v1))
    const first = loadNotes(localStorage)['a/b']!.reminders[0]!
    expect(first.updatedAt).toBe('1970-01-01T00:00:00.000Z')
    expect(loadNotes(localStorage)['a/b']!.reminders[0]).toEqual(first)
    // A deleted reminder stays deleted when an old tab writes its v1 blob again.
    const store = createNotesStore(localStorage)
    store.update((d) => removeItem(d, 'a/b', 'reminders', 'r1'))
    localStorage.setItem(V1, JSON.stringify(v1))
    store.reload()
    expect(store.snapshot()['a/b']!.reminders).toEqual([])
    expect(loadNotes(localStorage)['a/b']!.reminders).toEqual([])
  })
})

describe('storage the store shares with an older build and with a newer one', () => {
  it('reload saves what this tab knows and storage lost, so the data does not live only in memory', () => {
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'one'))
    store.update((d) => addNote(d, 'a/b', 'two'))
    // Storage lost "two" (another tab wrote over it); this tab still has it.
    const lost = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    lost.courses['a/b'].notes = lost.courses['a/b'].notes.slice(0, 1)
    localStorage.setItem(NOTES_KEY, JSON.stringify(lost))
    store.reload()
    expect(texts(loadNotes(localStorage))).toEqual(['one', 'two'])
    // Tabs converge and then stop writing: a second reload writes nothing.
    const writes = vi.spyOn(Storage.prototype, 'setItem')
    store.reload()
    store.reload()
    expect(writes).not.toHaveBeenCalled()
    writes.mockRestore()
  })

  it('an older build writing its v1 blob does not cost anything in v2, and its item is merged in', () => {
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'v2 note'))
    const id = store.snapshot()['a/b']!.notes[0]!.id
    // main's writer: a v1 blob under the old key, holding a note of its own.
    localStorage.setItem(V1, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [{ id: 'old', text: 'v1 note', at: '2026-11-02T00:00:00.000Z' }], bookmarks: [], reminders: [] } } }))
    store.reload()
    expect(texts(store.snapshot())).toEqual(['v1 note', 'v2 note'])
    expect(texts(loadNotes(localStorage))).toEqual(['v1 note', 'v2 note'])
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).v).toBe(3)
    // A deletion in v2 beats the same item still in the v1 blob.
    store.update((d) => removeItem(d, 'a/b', 'notes', id))
    store.reload()
    expect(texts(store.snapshot())).toEqual(['v1 note'])
    // Saving never writes the v1 key (only the notes wipe rewrites it).
    expect(JSON.parse(localStorage.getItem(V1)!).courses['a/b'].notes.map((n: { id: string }) => n.id)).toEqual(['old'])
  })

  it('never writes over a blob of a newer format: it keeps working in memory', () => {
    const v3 = JSON.stringify({ v: 4, courses: { 'a/b': { future: true } } })
    localStorage.setItem(NOTES_KEY, v3)
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'in memory'))
    saveNotes(store.snapshot(), localStorage)
    expect(localStorage.getItem(NOTES_KEY)).toBe(v3)
    expect(texts(store.snapshot())).toEqual(['in memory'])
    store.reload()
    expect(localStorage.getItem(NOTES_KEY)).toBe(v3)
  })

  it('keeps corrupt JSON under the unreadable key before it saves over it', () => {
    localStorage.setItem(NOTES_KEY, '{nope')
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'saved'))
    expect(localStorage.getItem('lls.notes.v2.unreadable')).toBe('{nope')
    expect(texts(loadNotes(localStorage))).toEqual(['saved'])
  })

  it('writes nothing over corrupt JSON when the backup cannot be made', () => {
    localStorage.setItem(NOTES_KEY, '{nope')
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    try {
      const store = tab()
      store.update((d) => addNote(d, 'a/b', 'in memory'))
      expect(texts(store.snapshot())).toEqual(['in memory'])
    } finally {
      set.mockRestore()
    }
    expect(localStorage.getItem(NOTES_KEY)).toBe('{nope')
  })
})

describe('a deletion beats an item dated ahead of this clock', () => {
  const future = new Date(Date.now() + 3_600_000).toISOString()
  it('removeItem and toggleFolder stamp the tombstone after the item', () => {
    const d: NotesData = { 'a/b': { ...emptyNotes(), notes: [{ id: 'n1', text: 'x', at: future, updatedAt: future }], bookmarks: [{ id: 'f1', episode: 'e1', part: 'deck', updatedAt: future }] } }
    const afterNote = removeItem(d, 'a/b', 'notes', 'n1')
    expect(afterNote['a/b']!.tombstones[0]!.deletedAt > future).toBe(true)
    expect(mergeNotes(d, afterNote)['a/b']!.notes).toEqual([])
    const afterFolder = toggleFolder(d, 'a/b', 'e1', 'deck')
    expect(afterFolder['a/b']!.tombstones[0]!.deletedAt > future).toBe(true)
    expect(mergeNotes(d, afterFolder)['a/b']!.bookmarks).toEqual([])
  })
})

// A v1 blob as an older build wrote it: it never grows tombstones, and this build writes it only in the notes wipe.
const v1Blob = () => ({
  v: 1,
  courses: {
    'a/b': {
      notes: [{ id: 'n1', text: 'old note', at: '2026-01-02T03:04:05.000Z' }],
      reminders: [{ id: 'r1', text: 'soon' }],
      bookmarks: [{ id: 'b1', title: 'T', url: 'https://x.org' }],
    },
  },
})
const ids = (d: NotesData, course = 'a/b') => [...(d[course]?.notes ?? []), ...(d[course]?.bookmarks ?? []), ...(d[course]?.reminders ?? [])].map((x) => x.id).sort()
const DAY = 86_400_000

describe('a v1 item deleted after the upgrade stays deleted, however long the v1 blob lingers', () => {
  afterEach(() => vi.useRealTimers())
  for (const days of [31, 400]) {
    it(`${days} days later, in the same tab and in a fresh one`, () => {
      localStorage.setItem(V1, JSON.stringify(v1Blob()))
      const store = tab()
      expect(ids(store.snapshot())).toEqual(['b1', 'n1', 'r1'])
      store.update((d) => removeItem(removeItem(removeItem(d, 'a/b', 'notes', 'n1'), 'a/b', 'reminders', 'r1'), 'a/b', 'bookmarks', 'b1'))
      expect(ids(store.snapshot())).toEqual([])
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(Date.now() + days * DAY)
      store.reload()
      expect(ids(store.snapshot())).toEqual([])
      const fresh = tab()
      expect(ids(fresh.snapshot())).toEqual([])
      expect(ids(loadNotes(localStorage))).toEqual([])
      expect(ids(JSON.parse(localStorage.getItem(NOTES_KEY)!).courses, 'a/b')).toEqual([])
    })
  }

  it('a tombstone for an id the v1 blob does not hold is still pruned after 30 days', () => {
    const now = Date.parse('2026-11-11T00:00:00.000Z')
    const d: NotesData = { 'a/b': { ...emptyNotes(), tombstones: [{ id: 'n1', kind: 'note', deletedAt: new Date(now - 40 * DAY).toISOString() }, { id: 'zzz', kind: 'note', deletedAt: new Date(now - 40 * DAY).toISOString() }] } }
    localStorage.setItem(V1, JSON.stringify(v1Blob()))
    saveNotes(d, localStorage, now)
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).courses['a/b'].tombstones.map((t: { id: string }) => t.id)).toEqual(['n1'])
  })
})

describe('a v2 blob this code cannot read', () => {
  const UNREADABLE = 'lls.notes.v2.unreadable'
  it('is backed up once and then replaced, so saving resumes; the v1 merge and tombstones still hold', () => {
    localStorage.setItem(NOTES_KEY, '{nope')
    localStorage.setItem(V1, JSON.stringify(v1Blob()))
    const store = tab()
    expect(localStorage.getItem(UNREADABLE)).toBe('{nope')
    expect(ids(store.snapshot())).toEqual(['b1', 'n1', 'r1'])
    store.update((d) => addNote(d, 'a/b', 'new'))
    store.update((d) => removeItem(d, 'a/b', 'notes', 'n1'))
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).v).toBe(3)
    expect(texts(loadNotes(localStorage))).toEqual(['new'])
    expect(texts(tab().snapshot())).toEqual(['new'])
    // A second unreadable blob does not replace the first backup.
    localStorage.setItem(NOTES_KEY, 'second junk')
    store.update((d) => addNote(d, 'a/b', 'again'))
    expect(localStorage.getItem(UNREADABLE)).toBe('{nope')
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).v).toBe(3)
    expect(texts(loadNotes(localStorage))).toEqual(['new', 'again'])
  })

  it('carries nothing from a blob it judged unreadable into the fresh one', () => {
    localStorage.setItem(NOTES_KEY, '{"v":"2","owner":"u9","courses":{}}')
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'saved'))
    expect(localStorage.getItem(UNREADABLE)).toBe('{"v":"2","owner":"u9","courses":{}}')
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(saved.v).toBe(3)
    expect(saved).not.toHaveProperty('owner')
  })

  it('counts a blob that parses but is no notes object as unreadable', () => {
    localStorage.setItem(NOTES_KEY, '[1,2]')
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'saved'))
    expect(localStorage.getItem(UNREADABLE)).toBe('[1,2]')
    expect(texts(loadNotes(localStorage))).toEqual(['saved'])
  })

  it('is not backed up or overwritten when it is a newer format (a newer build owns it)', () => {
    const v3 = JSON.stringify({ v: 4, courses: {} })
    localStorage.setItem(NOTES_KEY, v3)
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'in memory'))
    store.reload()
    expect(localStorage.getItem(NOTES_KEY)).toBe(v3)
    expect(localStorage.getItem(UNREADABLE)).toBeNull()
    expect(texts(store.snapshot())).toEqual(['in memory'])
  })
})

describe('a tombstone says what it deletes', () => {
  it('removeItem and toggleFolder record the kind', () => {
    let d = addReminder(addBookmark(addNote({}, 'a/b', 'n'), 'a/b', 'T', 'https://x.org'), 'a/b', 'r')
    const c = d['a/b']!
    d = removeItem(removeItem(removeItem(d, 'a/b', 'notes', c.notes[0]!.id), 'a/b', 'bookmarks', c.bookmarks[0]!.id), 'a/b', 'reminders', c.reminders[0]!.id)
    expect(d['a/b']!.tombstones.map((t) => t.kind).sort()).toEqual(['bookmark', 'note', 'reminder'])
    expect(toggleFolder(toggleFolder({}, 'a/b', 'e1', 'deck'), 'a/b', 'e1', 'deck')['a/b']!.tombstones.map((t) => t.kind)).toEqual(['bookmark'])
  })

  it('deletes only an item of its own kind with that id', () => {
    const T = '2026-11-01T00:00:00.000Z'
    const L = '2026-11-02T00:00:00.000Z'
    const d: NotesData = {
      'a/b': { ...emptyNotes(), notes: [{ id: 'x', text: 'n', at: T, updatedAt: T }], reminders: [{ id: 'x', text: 'r', updatedAt: T }], tombstones: [{ id: 'x', kind: 'note', deletedAt: L }] },
    }
    const m = mergeNotes(d, emptyCourse())
    expect(m['a/b']!.notes).toEqual([])
    expect(m['a/b']!.reminders).toHaveLength(1)
  })

  it('a tombstone with no kind, written by the unreleased build, applies to every kind', () => {
    const T = '2026-11-01T00:00:00.000Z'
    const blob = { v: 2, courses: { 'a/b': { notes: [{ id: 'x', text: 'n', at: T, updatedAt: T }], reminders: [{ id: 'x', text: 'r', updatedAt: T }], bookmarks: [], tombstones: [{ id: 'x', deletedAt: '2026-11-02T00:00:00.000Z' }, { id: 'y', kind: 'nonsense', deletedAt: T }] } } }
    localStorage.setItem(NOTES_KEY, JSON.stringify(blob))
    const d = loadNotes(localStorage)
    expect(ids(d)).toEqual([])
    expect(d['a/b']!.tombstones.map((t) => t.kind).sort()).toEqual(['bookmark', 'note', 'reminder'])
  })
})
const emptyCourse = (): NotesData => ({})

describe('stamps', () => {
  afterEach(() => vi.useRealTimers())
  it('a deletion of a future dated item floors that one stamp only; later stamps follow real time', () => {
    const future = new Date(Date.now() + 3_600_000).toISOString()
    const d: NotesData = { 'a/b': { ...emptyNotes(), notes: [{ id: 'n1', text: 'x', at: future, updatedAt: future }] } }
    const gone = removeItem(d, 'a/b', 'notes', 'n1')
    expect(gone['a/b']!.tombstones[0]!.deletedAt > future).toBe(true)
    const next = addNote({}, 'a/b', 'later')['a/b']!.notes[0]!
    expect(next.updatedAt < future).toBe(true)
  })

  it('stamps with no floor are still strictly increasing within a millisecond', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 10 * DAY)
    const a = addNote({}, 'a/b', 'a')['a/b']!.notes[0]!.updatedAt
    const b = addNote({}, 'a/b', 'b')['a/b']!.notes[0]!.updatedAt
    expect(b > a).toBe(true)
  })

  it('a time that is not a four digit year is dropped on parse', () => {
    const far = '+010000-01-01T00:00:00.000Z'
    const good = '2026-11-01T10:00:00.000Z'
    const blob = { v: 2, courses: { 'a/b': { notes: [{ id: 'n1', text: 'x', at: good, updatedAt: far }, { id: 'n2', text: 'y', at: far, updatedAt: far }], bookmarks: [], reminders: [], tombstones: [{ id: 'n1', kind: 'note', deletedAt: far }] } } }
    localStorage.setItem(NOTES_KEY, JSON.stringify(blob))
    const c = loadNotes(localStorage)['a/b']!
    expect(c.tombstones).toEqual([])
    expect(c.notes.map((n) => [n.id, n.updatedAt])).toEqual([['n2', '1970-01-01T00:00:00.000Z'], ['n1', good]])
  })
})

describe('a v2 blob with keys this build does not know', () => {
  const course = { notes: [], bookmarks: [], reminders: [], tombstones: [], cursor: { at: 5 } }
  it('keeps an unknown top level key and an unknown course level key through an update', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, owner: 'u1', courses: { 'a/b': course } }))
    const store = tab()
    store.update((d) => addNote(d, 'a/b', 'hello'))
    store.update((d) => addNote(d, 'c/d', 'new course'))
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(saved.owner).toBe('u1')
    expect(saved.courses['a/b'].cursor).toEqual({ at: 5 })
    expect(saved.courses['a/b'].notes).toHaveLength(1)
    expect(saved.courses['c/d'].cursor).toBeUndefined()
  })

  it('takes the stored value when a newer build changed an unknown key after this tab loaded', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, owner: 'u1', courses: { 'a/b': course } }))
    const store = tab()
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, owner: 'u2', courses: { 'a/b': { ...course, cursor: { at: 9 } } } }))
    store.update((d) => addNote(d, 'a/b', 'hello'))
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(saved.owner).toBe('u2')
    expect(saved.courses['a/b'].cursor).toEqual({ at: 9 })
  })
})

describe('deskFolders: the same order in every tab, cut by the desk', () => {
  const f = (id: string, updatedAt: string) => ({ id, episode: `e-${id}`, part: 'deck' as const, updatedAt })
  const nine = [f('i', '2026-11-01T00:00:09.000Z'), f('a', '2026-11-01T00:00:01.000Z'), f('h', '2026-11-01T00:00:08.000Z'), f('b', '2026-11-01T00:00:01.000Z'), f('g', '2026-11-01T00:00:07.000Z'), f('c', '2026-11-01T00:00:03.000Z'), f('f', '2026-11-01T00:00:06.000Z'), f('d', '2026-11-01T00:00:04.000Z'), f('e', '2026-11-01T00:00:05.000Z')]
  it('lists every folder earliest first, ties by id, whatever the stored order', () => {
    const want = ['e-a', 'e-b', 'e-c', 'e-d', 'e-e', 'e-f', 'e-g', 'e-h', 'e-i']
    for (const order of [nine, [...nine].reverse()]) {
      const got = deskFolders({ 'a/b': { ...emptyNotes(), bookmarks: order } })['a/b']!
      expect(got.map((x) => x.episode)).toEqual(want)
    }
  })

  it('draws eight on the desk, the newest listed one included, when an unlisted folder sits among the earliest eight', () => {
    // The course no longer lists e-a (withdrawn), so the desk counts 8 of the 9 and draws them all.
    const course = { slug: 'c', title: 'C', seasons: [{ slug: 's1', title: 'S1', episodes: 'bcdefghi'.split('').map((x) => ({ slug: `e-${x}`, title: x, lesson: x })) }] }
    const d = { 'a/b': { ...emptyNotes(), bookmarks: nine } }
    const drawn = classroomProps('a/b', course, 0, new Set(), deskFolders(d)['a/b']!).filter((p) => p.kind === 'cards')
    expect(drawn.map((p) => p.slug)).toEqual('bcdefghi'.split('').map((x) => `e-${x}`))
  })
})

// LLS-2: the wipe at sign out, and the sync state the blob carries (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 5).
describe('the epoch: a wipe against another open tab', () => {
  const texts = (s: ReturnType<typeof tab>) => Object.values(s.snapshot()).flatMap((c) => c.notes.map((n) => n.text))
  it('a_tab_holding_pre_wipe_notes_cannot_save_them_back', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'before the wipe'))
    const b = tab()
    expect(texts(b)).toEqual(['before the wipe'])
    a.clear()
    // Tab B still holds the note in memory and now saves something else: the old note must not come back.
    b.update((d) => addNote(d, 'a/b', 'after the wipe'))
    expect(texts(b)).toEqual(['after the wipe'])
    expect(JSON.stringify(JSON.parse(localStorage.getItem(NOTES_KEY)!))).not.toContain('before the wipe')
    a.reload()
    expect(texts(a)).toEqual(['after the wipe'])
  })
  it('a tab that adopts a newer epoch keeps the notes written after the wipe', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'before'))
    const b = tab()
    a.clear()
    a.update((d) => addNote(d, 'a/b', 'signed out note'))
    // Tab B never heard of the wipe (back/forward cache) and now saves a bookmark.
    b.update((d) => addBookmark(d, 'a/b', 'link', 'https://x.org'))
    expect(JSON.stringify(JSON.parse(localStorage.getItem(NOTES_KEY)!))).toContain('signed out note')
    expect(JSON.stringify(JSON.parse(localStorage.getItem(NOTES_KEY)!))).not.toContain('before')
    expect(texts(b)).toEqual(['signed out note'])
  })
  it('clear on a freshly loaded corrupt blob keeps one copy of it', () => {
    localStorage.setItem(NOTES_KEY, '{not json')
    const a = tab()
    a.clear()
    expect(localStorage.getItem('lls.notes.v2.unreadable')).toBe('{not json')
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).epoch).toBe(1)
  })
  it('a reload after another tab wiped adopts the wipe', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    const b = tab()
    a.clear()
    b.reload()
    expect(b.snapshot()).toEqual({})
    expect(b.meta().epoch).toBe(a.meta().epoch)
  })
  it('clear writes a higher epoch and a v2 blob without notes, rewrites the v1 blob without its notes, and keeps the unreadable backup', () => {
    localStorage.setItem(V1, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [{ id: 'o', text: 'v1 note', at: '2026-01-01T00:00:00.000Z' }], bookmarks: [{ id: 'bm', title: 't', url: 'https://x.org' }], reminders: [] } } }))
    localStorage.setItem('lls.notes.v2.unreadable', 'old text')
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    a.clear()
    const v1 = JSON.parse(localStorage.getItem(V1)!)
    expect(v1.courses['a/b'].notes).toEqual([]) // rule: wipe-rewrites-v1-without-notes
    expect(v1.courses['a/b'].bookmarks.map((b: { id: string }) => b.id)).toEqual(['bm'])
    expect(localStorage.getItem('lls.notes.v2.unreadable')).toBe('old text')
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(JSON.stringify(saved)).not.toContain('"x"')
    expect(saved.epoch).toBe(1)
    expect(a.meta()).toEqual({ epoch: 1, owner: null, cursor: 0, pushed: {}, refused: {} })
  })
  it('clear drops every course\'s notes and note tombstones and keeps bookmarks, reminders and their tombstones', () => {
    const a = tab()
    a.update((d) => {
      let x = addNote(d, 'a/b', 'gone')
      x = addNote(x, 'a/b', 'deleted')
      x = removeItem(x, 'a/b', 'notes', x['a/b']!.notes[1]!.id)
      x = addBookmark(x, 'a/b', 'link', 'https://x.org')
      x = addReminder(x, 'a/b', 'remind', '2026-12-01T10:00:00.000Z')
      x = addBookmark(x, 'a/b', 'dead link', 'https://y.org')
      x = removeItem(x, 'a/b', 'bookmarks', x['a/b']!.bookmarks[1]!.id)
      return addNote(x, 'c/d', 'only a note')
    })
    a.clear()
    for (const s of [a.snapshot(), tab().snapshot()]) {
      expect(Object.keys(s)).toEqual(['a/b']) // a course left with nothing is not kept
      expect(s['a/b']!.notes).toEqual([])
      expect(s['a/b']!.bookmarks.map((b) => (b as { title: string }).title)).toEqual(['link'])
      expect(s['a/b']!.reminders.map((r) => r.text)).toEqual(['remind'])
      expect(s['a/b']!.tombstones.map((t) => t.kind)).toEqual(['bookmark'])
    }
  })
  it('a_format_2_only_store_cannot_write_over_a_wiped_blob', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    a.clear()
    // A build that knows only format 2 treats a higher v as protected and never writes it (readKey: v > FORMAT).
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).v).toBeGreaterThan(2) // rule: format-3
    a.update((d) => addNote(d, 'a/b', 'y'))
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).v).toBeGreaterThan(2)
  })
  it('still reads a v2 blob an earlier build wrote', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 2, courses: { 'a/b': { notes: [{ id: 'n', text: 'old build', at: 'T', updatedAt: '2026-01-01T00:00:00.000Z' }], bookmarks: [], reminders: [], tombstones: [] } } }))
    expect(texts(tab())).toEqual(['old build'])
  })
  it('clear tells subscribers', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    const seen = vi.fn()
    a.subscribe(seen)
    a.clear()
    expect(seen).toHaveBeenCalledTimes(1)
  })
  it('a change made for an older epoch is refused', () => {
    const a = tab()
    a.clear()
    expect(a.update((d) => addNote(d, 'a/b', 'late'), 0)).toBe(false)
    expect(a.setMeta((m) => ({ ...m, cursor: 9 }), 0)).toBe(false)
    expect(a.snapshot()).toEqual({})
    expect(a.meta().cursor).toBe(0)
  })
  it('a refused setMeta still adopts the stored epoch: its notes are merged, nothing is written', () => {
    const a = tab()
    const b = tab()
    a.clear()
    a.update((d) => addNote(d, 'a/b', 'written after the wipe'))
    const stored = localStorage.getItem(NOTES_KEY)
    expect(b.setMeta((m) => ({ ...m, cursor: 9 }), 0)).toBe(false)
    expect(JSON.stringify(b.snapshot())).toContain('written after the wipe')
    expect(localStorage.getItem(NOTES_KEY)).toBe(stored)
  })
})

describe('the sync state in the blob', () => {
  it('is saved and read back by another tab', () => {
    const a = tab()
    a.setMeta((m) => ({ ...m, owner: 'u1', cursor: 7, pushed: { 'a/b/n1': 'T1' } }))
    expect(tab().meta()).toEqual({ epoch: 0, owner: 'u1', cursor: 7, pushed: { 'a/b/n1': 'T1' }, refused: {} })
  })
  it('keeps the larger cursor within one epoch', () => {
    const a = tab()
    const b = tab()
    a.setMeta((m) => ({ ...m, cursor: 9 }))
    b.setMeta((m) => ({ ...m, cursor: 4 }))
    expect(b.meta().cursor).toBe(9)
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).cursor).toBe(9)
  })
  it('keeps the later stamp per key of the pushed map', () => {
    const a = tab()
    const b = tab()
    a.setMeta((m) => ({ ...m, pushed: { x: 'T2', y: 'T1' } }))
    b.setMeta((m) => ({ ...m, pushed: { x: 'T1', z: 'T3' } }))
    expect(b.meta().pushed).toEqual({ x: 'T2', y: 'T1', z: 'T3' })
  })
  it('takes the owner a tab has set when the stored blob has none, and the stored one otherwise', () => {
    const a = tab()
    const b = tab()
    a.setMeta((m) => ({ ...m, owner: 'u1' }))
    b.setMeta((m) => ({ ...m, owner: 'u2' }))
    expect(b.meta().owner).toBe('u1')
  })
  it('the higher epoch wins whole: owner, cursor and pushed of the older epoch are dropped', () => {
    const a = tab()
    a.setMeta((m) => ({ ...m, owner: 'u1', cursor: 5, pushed: { k: 'T' } }))
    const b = tab()
    b.clear()
    a.setMeta((m) => ({ ...m, cursor: 99 }))
    expect(a.meta()).toEqual({ epoch: 1, owner: null, cursor: 0, pushed: {}, refused: {} })
  })
  it('keeps a refused change until a later stamp of that note is confirmed, and merges the set across tabs', () => {
    const a = tab()
    const b = tab()
    a.setMeta((m) => ({ ...m, refused: { 'a/b/n1': 'T2' } }))
    b.setMeta((m) => ({ ...m, refused: { ...m.refused, 'a/b/n2': 'T1' } }))
    expect(b.meta().refused).toEqual({ 'a/b/n1': 'T2', 'a/b/n2': 'T1' })
    // A later stamp confirmed for n1 makes the refusal history: it drops out and does not come back from the other tab.
    b.setMeta((m) => ({ ...m, pushed: { ...m.pushed, 'a/b/n1': 'T3' } }))
    a.reload()
    expect(a.meta().refused).toEqual({ 'a/b/n2': 'T1' }) // rule: refused-ends-when-confirmed
  })
  it('a blob with no sync keys has the default state, and a save writes no empty keys', () => {
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(Object.keys(saved).sort()).toEqual(['courses', 'v'])
    expect(a.meta()).toEqual({ epoch: 0, owner: null, cursor: 0, pushed: {}, refused: {} })
  })
})

describe('a wipe whose write failed', () => {
  it('does not bring the old notes or the old owner back at the next save', () => {
    const a = tab()
    a.setMeta((m) => ({ ...m, owner: 'u1', cursor: 5 }))
    a.update((d) => addNote(d, 'a/b', 'old text'))
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('quota')
    })
    a.clear()
    set.mockRestore()
    expect(a.meta().epoch).toBe(1)
    a.update((d) => addNote(d, 'c/d', 'new text'))
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(JSON.stringify(saved)).not.toContain('old text')
    expect(saved.owner).toBeUndefined()
    expect(saved.cursor).toBeUndefined()
    expect(saved.epoch).toBe(1)
  })
})

describe('an old tombstone the server has not confirmed is never aged out', () => {
  const OLD = new Date(Date.now() - 40 * 86_400_000).toISOString()
  const blob = (extra: Record<string, unknown>) =>
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 3, courses: { 'a/b': { notes: [], bookmarks: [], reminders: [], tombstones: [{ id: 'n1', kind: 'note', deletedAt: OLD }] } }, ...extra }))
  const held = () => tab().snapshot()['a/b']?.tombstones.length ?? 0
  it('is kept while the device has an owner and the delete is not confirmed', () => {
    blob({ owner: 'u1' })
    expect(held()).toBe(1) // rule: unconfirmed-tombstone-kept
  })
  it('is dropped once the server confirmed that delete', () => {
    blob({ owner: 'u1', pushed: { 'a/b/n1': OLD } })
    expect(held()).toBe(0)
  })
  it('is dropped on a device with no owner (nothing to confirm)', () => {
    blob({})
    expect(held()).toBe(0)
  })
  it('is kept through a save by the store too', () => {
    blob({ owner: 'u1' })
    const a = tab()
    a.update((d) => addNote(d, 'a/b', 'x'))
    expect(tab().snapshot()['a/b']?.tombstones.length).toBe(1)
  })
})

describe('the notes store announces a change of owner', () => {
  it('tells subscribeOwner listeners when a claim, a wipe or another tab changes the owner, and not when only a note changes', () => {
    const a = createNotesStore(localStorage)
    let heard = 0
    const off = a.subscribeOwner(() => heard++)
    a.update((d) => addNote(d, 'a/b', 'x'))
    a.setMeta((m) => ({ ...m, cursor: 3 }))
    expect(heard).toBe(0)
    a.setMeta((m) => ({ ...m, owner: 'u1' }))
    expect(heard).toBe(1) // rule: owner-change-is-announced
    a.clear()
    expect(heard).toBe(2) // rule: wipe-announces-owner
    // Another tab claims the device; this one hears of it when it reads storage.
    createNotesStore(localStorage).setMeta((m) => ({ ...m, owner: 'u2' }))
    a.reload()
    expect(a.meta().owner).toBe('u2')
    expect(heard).toBe(3)
    off()
    a.clear()
    expect(heard).toBe(3)
  })
  it('a refused call that adopts another tab\'s wipe and claim announces the new owner', () => {
    const a = createNotesStore(localStorage)
    a.setMeta((m) => ({ ...m, owner: 'u1' }))
    const b = createNotesStore(localStorage)
    b.clear()
    b.setMeta((m) => ({ ...m, owner: 'u2' }))
    let heard = 0
    a.subscribeOwner(() => heard++)
    // The call names the epoch a held before the wipe, so it is refused; it still takes what storage holds.
    expect(a.setMeta((m) => ({ ...m, cursor: 9 }), 0)).toBe(false)
    expect(a.meta().owner).toBe('u2')
    expect(heard).toBe(1)
  })
})
