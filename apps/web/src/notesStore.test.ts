import { beforeEach, describe, expect, it } from 'vitest'
import { addBookmark, addNote, addReminder, emptyNotes, loadNotes, NOTES_KEY, removeItem, saveNotes } from './notesStore'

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
