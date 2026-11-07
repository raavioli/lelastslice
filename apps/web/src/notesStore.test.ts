import { beforeEach, describe, expect, it } from 'vitest'
import { vi } from 'vitest'
import { addBookmark, addNote, addReminder, createNotesStore, DESK_FOLDERS, deskFolders, emptyNotes, folderBookmarks, isFolderBookmarked, loadNotes, NOTES_KEY, removeItem, saveNotes, toggleFolder } from './notesStore'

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
    expect(NOTES_KEY).toMatch(/v1$/)
    saveNotes(addNote({}, 'a/b', 'kept'), localStorage)
    expect(loadNotes(localStorage)['a/b']!.notes[0]!.text).toBe('kept')
  })

  it('starts empty on bad or foreign data and when storage throws', () => {
    for (const bad of ['{nope', '{"v":9}', '[]', '{"v":1,"courses":{"a/b":{"notes":"x"}}}']) {
      localStorage.setItem(NOTES_KEY, bad)
      expect(loadNotes(localStorage), bad).toEqual({})
    }
    expect(loadNotes({ getItem: () => { throw new Error('no') } } as unknown as Storage)).toEqual({})
    expect(emptyNotes()).toEqual({ notes: [], bookmarks: [], reminders: [] })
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
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [], reminders: [], bookmarks: [{ id: 'x', title: 'Old', url: 'https://example.com' }] } } }))
    let d = loadNotes(localStorage)
    d = toggleFolder(d, 'a/b', 'e1', 'deck')
    saveNotes(d, localStorage)
    const back = loadNotes(localStorage)
    expect(back['a/b']!.bookmarks).toHaveLength(2)
    expect(back['a/b']!.bookmarks[0]).toEqual({ id: 'x', title: 'Old', url: 'https://example.com' })
    expect(folderBookmarks(back, 'a/b').map((b) => b.part)).toEqual(['deck'])
  })

  it('refuse a part that is not a cheat sheet or a deck, on load as on toggle', () => {
    expect(toggleFolder({}, 'a/b', 'e1', 'lecture' as never)).toEqual({})
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { 'a/b': { notes: [], reminders: [], bookmarks: [{ id: 'x', episode: 'e1', part: 'lecture' }] } } }))
    expect(loadNotes(localStorage)).toEqual({})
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
