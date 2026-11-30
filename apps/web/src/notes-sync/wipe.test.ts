import { describe, expect, it } from 'vitest'
import { addBookmark, addNote, addReminder, createNotesStore, LEGACY_NOTES_KEY, NOTES_KEY, UNREADABLE_KEY } from '../notesStore'
import { clearNotesForSignOut } from './signOut'
import { syncNotes } from './sync'
import { FakeNoteServer, memoryStorage } from './test-server'

const alltext = (s: Storage) => JSON.stringify([s.getItem(NOTES_KEY), s.getItem(LEGACY_NOTES_KEY)])

describe('the wipe against another tab and the legacy key', () => {
  it('a_second_store_over_the_same_storage_does_not_restore_wiped_notes', () => {
    const storage = memoryStorage()
    const tabA = createNotesStore(storage)
    tabA.update((d) => addNote(d, 'isogridz/math', 'to be wiped'))
    const tabB = createNotesStore(storage) // tab B holds the note in memory
    tabA.clear()
    tabB.reload() // tab B hears the storage event and reloads
    expect(tabB.snapshot()).toEqual({})
    tabB.update((d) => addNote(d, 'isogridz/math', 'after'))
    expect(alltext(storage)).not.toContain('to be wiped')
    // A tab that opens now sees the wipe too.
    expect(JSON.stringify(createNotesStore(storage).snapshot())).not.toContain('to be wiped')
  })

  it('sign_out_refuses_the_wipe_for_a_note_another_tab_saved_that_this_tab_has_not_reloaded', () => {
    const storage = memoryStorage()
    const tabA = createNotesStore(storage)
    tabA.setMeta((m) => ({ ...m, owner: 'u1' })) // the device belongs to the account signing out, so only the pending note can block
    const tabC = createNotesStore(storage)
    tabC.update((d) => addNote(d, 'isogridz/math', 'only in tab C')) // tab A has not heard the storage event
    expect(JSON.stringify(tabA.snapshot())).not.toContain('only in tab C')
    expect(clearNotesForSignOut(tabA, 'u1')).toBe(false)
    expect(alltext(storage)).toContain('only in tab C')
    expect(JSON.stringify(createNotesStore(storage).snapshot())).toContain('only in tab C')
  })

  it('a_seeded_v1_blob_does_not_survive_the_wipe', () => {
    const storage = memoryStorage()
    const at = '2026-11-01T10:00:00.000Z'
    storage.setItem(LEGACY_NOTES_KEY, JSON.stringify({ v: 1, courses: { 'isogridz/math': { notes: [{ id: 'old', text: 'v1 text', at }], bookmarks: [], reminders: [] } } }))
    const store = createNotesStore(storage)
    expect(JSON.stringify(store.snapshot())).toContain('v1 text')
    store.clear()
    // The v1 blob is rewritten without its notes (a bookmark in it would survive), not removed.
    expect(storage.getItem(LEGACY_NOTES_KEY)).not.toContain('v1 text')
    const notes = (st: ReturnType<typeof createNotesStore>) => Object.values(st.snapshot()).flatMap((c) => c.notes)
    expect(notes(createNotesStore(storage))).toEqual([])
    store.reload()
    expect(notes(store)).toEqual([])
  })

  it('sign_out_keeps_bookmarks_and_reminders_until_they_sync', async () => {
    const dev = async () => 'dev1'
    const server = new FakeNoteServer()
    const kept = (store: ReturnType<typeof createNotesStore>) => {
      const c = store.snapshot()['isogridz/math']!
      return { notes: c.notes.length, bookmarks: c.bookmarks.length, reminders: c.reminders.length }
    }
    const fill = (store: ReturnType<typeof createNotesStore>) =>
      store.update((d) => addReminder(addBookmark(addNote(d, 'isogridz/math', 'a note'), 'isogridz/math', 'link', 'https://x.org'), 'isogridz/math', 'a reminder'))
    // The sign out path: last push, then the wipe.
    const s1 = createNotesStore(memoryStorage())
    fill(s1)
    await syncNotes(s1, 'u1', dev, server.as('u1'), { whoami: server.whoami('u1') })
    expect(clearNotesForSignOut(s1, 'u1')).toBe(true)
    expect(kept(s1)).toEqual({ notes: 0, bookmarks: 1, reminders: 1 })
    // The owner switch path: the next account signs in on a device that held the first account's items.
    const s2 = createNotesStore(memoryStorage())
    fill(s2)
    await syncNotes(s2, 'u1', dev, server.as('u1'), { whoami: server.whoami('u1') })
    await syncNotes(s2, 'u2', dev, server.as('u2'), { whoami: server.whoami('u2') })
    expect(kept(s2)).toEqual({ notes: 0, bookmarks: 1, reminders: 1 })
    expect(server.rowsOf('u2').size).toBe(0)
  })

  it('sign_out_keeps_the_unreadable_copy', () => {
    const storage = memoryStorage()
    storage.setItem(NOTES_KEY, '{not json')
    const store = createNotesStore(storage)
    store.update((d) => addNote(d, 'isogridz/math', 'after the corrupt blob'))
    expect(storage.getItem(UNREADABLE_KEY)).toBe('{not json')
    store.clear()
    expect(storage.getItem(UNREADABLE_KEY)).toBe('{not json')
  })
})
