import { describe, expect, it, vi } from 'vitest'
import { addNote, createNotesStore, NOTES_KEY } from '../notesStore'
import { afterSignOut, clearNotesForSignOut, lastSync } from './signOut'
import { syncNotes } from './sync'
import { FakeNoteServer, memoryStorage } from './test-server'

const dev = async () => 'dev1'
// The two steps of a sign out, as the provider runs them: lastSync before the logout, afterSignOut once it is done.
async function signOut(store: ReturnType<typeof createNotesStore>, server: FakeNoteServer, user: string, loggedOut = true) {
  await lastSync({ userId: user, signal: new AbortController().signal, pause: async () => {}, sync: (u) => syncNotes(store, u, dev, server.as(u), { whoami: server.whoami(u) }) })
  await afterSignOut(loggedOut, { userId: user, clear: async (u) => clearNotesForSignOut(store, u), resume: () => {} })
}

describe('sign out and the notes', () => {
  it('sign_out_does_a_last_push_then_wipes_the_device_copy', async () => {
    const server = new FakeNoteServer()
    const storage = memoryStorage()
    const store = createNotesStore(storage)
    store.update((d) => addNote(d, 'isogridz/math', 'secret plan'))
    await signOut(store, server, 'u1')
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['secret plan'])
    expect(store.snapshot()).toEqual({})
    expect(storage.getItem(NOTES_KEY)).not.toContain('secret plan')
    expect(store.meta().owner).toBeNull()
  })

  it('keeps the notes when the logout failed', async () => {
    const server = new FakeNoteServer()
    const store = createNotesStore(memoryStorage())
    store.update((d) => addNote(d, 'isogridz/math', 'still mine'))
    await signOut(store, server, 'u1', false)
    expect(Object.values(store.snapshot())[0]!.notes).toHaveLength(1)
  })

  it('a_failing_last_push_clears_nothing', async () => {
    const server = new FakeNoteServer()
    const store = createNotesStore(memoryStorage())
    store.update((d) => addNote(d, 'isogridz/math', 'not yet on the server'))
    server.failNext = { status: 500, path: '/api/sync/push' }
    await signOut(store, server, 'u1')
    expect(server.rowsOf('u1').size).toBe(0)
    expect(Object.values(store.snapshot())[0]!.notes.map((n) => n.text)).toEqual(['not yet on the server'])
    expect(clearNotesForSignOut(store, 'u1')).toBe(false)
  })

  it('account_switch_does_not_leak_notes_to_the_next_account', async () => {
    const server = new FakeNoteServer()
    const store = createNotesStore(memoryStorage())
    store.update((d) => addNote(d, 'isogridz/math', 'u1 private'))
    // u1 signs out but the last push fails, so the notes stay on the device (nothing is cleared).
    server.failNext = { status: 500, path: '/api/sync/push' }
    await signOut(store, server, 'u1')
    expect(store.meta().owner).toBe('u1')
    // u2 signs in on the same device.
    await syncNotes(store, 'u2', dev, server.as('u2'), { whoami: server.whoami('u2') })
    expect(server.rowsOf('u2').size).toBe(0)
    expect(server.pushes().filter((p) => p.body.expectUser === 'u2').every((p) => p.body.changes.length === 0)).toBe(true)
    expect(store.snapshot()).toEqual({})
    expect(store.meta().owner).toBe('u2')
  })

  it('a_late_sign_out_for_u1_does_not_clear_the_device_that_u2_now_owns', async () => {
    const server = new FakeNoteServer()
    const store = createNotesStore(memoryStorage())
    store.update((d) => addNote(d, 'isogridz/math', 'u2 note'))
    await syncNotes(store, 'u2', dev, server.as('u2'), { whoami: server.whoami('u2') })
    expect(store.meta().owner).toBe('u2')
    expect(clearNotesForSignOut(store, 'u1')).toBe(false)
    expect(Object.values(store.snapshot())[0]!.notes.map((n) => n.text)).toEqual(['u2 note'])
    expect(store.meta().owner).toBe('u2')
    expect(clearNotesForSignOut(store, 'u2')).toBe(true)
  })

  it('a_second_account_pulls_only_its_own_notes', async () => {
    const server = new FakeNoteServer()
    const a = createNotesStore(memoryStorage())
    a.update((d) => addNote(d, 'isogridz/math', 'u1 only'))
    await syncNotes(a, 'u1', dev, server.as('u1'), { whoami: server.whoami('u1') })
    const b = createNotesStore(memoryStorage())
    await syncNotes(b, 'u2', dev, server.as('u2'), { whoami: server.whoami('u2') })
    expect(b.snapshot()).toEqual({})
    vi.restoreAllMocks()
  })

  it('a_refused_note_blocks_the_wipe_and_is_kept', async () => {
    const server = new FakeNoteServer()
    server.cap = 1
    const store = createNotesStore(memoryStorage())
    store.update((d) => ['first', 'second'].reduce((x, t) => addNote(x, 'isogridz/math', t), d))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await signOut(store, server, 'u1')
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['first'])
    // The server will not take the second note; it stays on the device, in the refused set, and nothing is wiped.
    expect(Object.keys(store.meta().refused)).toHaveLength(1)
    expect(Object.values(store.snapshot())[0]!.notes.map((n) => n.text)).toEqual(['first', 'second'])
    expect(clearNotesForSignOut(store, 'u1')).toBe(false)
    expect(store.meta().owner).toBe('u1')
    vi.restoreAllMocks()
  })
})
