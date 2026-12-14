import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addNote, createNotesStore, emptyNotes, mergeNotes, removeItem, type NotesData } from '../notesStore'
import { StaleSessionError } from '../progress/store'
import { dataOfRow } from './merge'
import { DeviceClearedError, syncNotes } from './sync'
import { FakeNoteServer, memoryStorage } from './test-server'

const COURSE = 'isogridz/math'
const dev = async () => 'dev1'
const texts = (d: NotesData) => Object.values(d).flatMap((c) => c.notes.map((n) => n.text)).sort()
const device = () => createNotesStore(memoryStorage())
const run = (store: ReturnType<typeof device>, server: FakeNoteServer, user = 'u1', opts: Parameters<typeof syncNotes>[4] = {}) =>
  syncNotes(store, user, dev, server.as(user), { whoami: server.whoami(user), ...opts })

describe('syncing notes', () => {
  it('a_note_made_on_one_device_appears_on_another_after_sign_in', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'Two cups of flour'))
    await run(a, server)
    const b = device()
    expect(texts(b.snapshot())).toEqual([])
    await run(b, server)
    expect(texts(b.snapshot())).toEqual(['Two cups of flour'])
    expect(b.snapshot()[COURSE]!.notes[0]).toEqual(a.snapshot()[COURSE]!.notes[0])
    expect(b.meta().owner).toBe('u1')
  })

  it('a_lone_surrogate_in_a_note_is_pushed_as_the_replacement_character', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'half \ud800 a pair \ud83c\udf55 end'))
    await run(a, server)
    const sent = server.pushes().flatMap((p) => p.body.changes.map((c: any) => c.row.text as string))
    expect(sent).toEqual(['half \ufffd a pair \ud83c\udf55 end'])
    expect(JSON.stringify(sent)).not.toMatch(/\\ud800/i)
  })
  it('pulls the note stream with the note entity and its own cursor, and does not push back what it pulled', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'one'))
    await run(a, server)
    const b = device()
    await run(b, server)
    expect(server.pulls().every((p) => p.body.entity === 'note')).toBe(true)
    expect(b.meta().cursor).toBe(server.seq)
    await run(b, server)
    expect(server.pushes().length).toBe(1) // only a's push: b did not send back the note it had pulled
    expect(server.pulls().at(-1)!.body.after).toBe(server.seq)
  })

  it('carries an edit and a delete to the other device', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'one'))
    await run(a, server)
    const b = device()
    await run(b, server)
    const id = b.snapshot()[COURSE]!.notes[0]!.id
    b.update((d) => removeItem(d, COURSE, 'notes', id))
    await run(b, server)
    await run(a, server)
    expect(texts(a.snapshot())).toEqual([])
    expect(a.snapshot()[COURSE]!.tombstones.map((t) => t.id)).toEqual([id])
  })

  it('signed_out_notes_upload_at_first_sign_in', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'made signed out'))
    expect(a.meta().owner).toBeNull()
    await run(a, server, 'u2')
    expect([...server.rowsOf('u2').values()].map((r) => r.text)).toEqual(['made signed out'])
    expect(a.meta().owner).toBe('u2')
  })

  it('a_stale_owner_in_memory_does_not_wipe_the_next_accounts_unpushed_note', async () => {
    const server = new FakeNoteServer()
    const storage = memoryStorage()
    const a = createNotesStore(storage)
    await run(a, server, 'u1') // tab A holds owner u1 in memory
    // Tab B: u1 signs out (wipe), u2 signs in and writes a note that is not pushed yet. Tab A never hears of it.
    const b = createNotesStore(storage)
    b.clear()
    b.setMeta((m) => ({ ...m, owner: 'u2' }))
    b.update((d) => addNote(d, COURSE, 'u2 unpushed'))
    expect(a.meta().owner).toBe('u1')
    await run(a, server, 'u2') // tab A restored from the back/forward cache: its sync now runs for u2
    expect([...server.rowsOf('u2').values()].map((r) => r.text)).toEqual(['u2 unpushed'])
    expect(texts(a.snapshot())).toEqual(['u2 unpushed'])
    expect(texts(createNotesStore(storage).snapshot())).toEqual(['u2 unpushed'])
  })

  it('a_wipe_written_by_another_tab_while_this_run_waits_for_whoami_ends_the_run', async () => {
    const server = new FakeNoteServer()
    const storage = memoryStorage()
    const t1 = createNotesStore(storage)
    const t2 = createNotesStore(storage)
    await run(t1, server, 'u1')
    await run(t2, server, 'u1')
    // T2 starts another sync; its /api/me answer is delayed until T1 has signed out and wiped.
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const slow = async () => {
      await gate
      return { id: 'u1' }
    }
    const pending = syncNotes(t2, 'u1', dev, server.as('u1'), { whoami: slow })
    const settled = pending.then(() => null, (e: Error) => e)
    t1.clear()
    // A real browser tells T2 of the wipe (a storage event) while it waits; the run must still not adopt it.
    t2.reload()
    release()
    const err = await settled
    expect(err).toBeInstanceOf(DeviceClearedError)
    expect(err?.message).toMatch(/sync abandoned/)
    const stored = createNotesStore(storage).meta()
    expect(stored.epoch).toBe(1)
    expect(stored.owner).toBeNull()
  })

  it('a_next_accounts_note_written_while_this_run_waits_for_whoami_is_not_wiped_by_the_old_owner', async () => {
    const server = new FakeNoteServer()
    const storage = memoryStorage()
    const t1 = createNotesStore(storage)
    const t2 = createNotesStore(storage)
    await run(t2, server, 'u1') // T2 holds owner u1 in memory
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const slow = async () => {
      await gate
      return { id: 'u2' }
    }
    const settled = syncNotes(t2, 'u2', dev, server.as('u2'), { whoami: slow }).then(() => null, (e: Error) => e)
    t1.clear()
    t1.setMeta((m) => ({ ...m, owner: 'u2' }))
    t1.update((d) => addNote(d, COURSE, 'u2 unpushed'))
    release()
    await settled
    expect(texts(createNotesStore(storage).snapshot())).toEqual(['u2 unpushed'])
  })

  it('does not push or apply anything when the cookie belongs to someone else', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'x'))
    await expect(syncNotes(a, 'u1', dev, server.as('u2'), { whoami: server.whoami('u2') })).rejects.toBeInstanceOf(StaleSessionError)
    expect(server.calls).toEqual([])
    expect(a.meta().owner).toBeNull()
  })

  it('a pull answered for another account is a stale session and changes nothing', async () => {
    const server = new FakeNoteServer()
    const a = device()
    const lying = async (path: string, body: unknown) => {
      const res = await server.as('u1')(path, body)
      const j = await res.json()
      return Response.json({ ...j, userId: 'u9' })
    }
    await expect(syncNotes(a, 'u1', dev, lying, { whoami: server.whoami('u1') })).rejects.toBeInstanceOf(StaleSessionError)
    expect(a.meta().cursor).toBe(0)
  })

  it('pulls in pages', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => ['1', '2', '3', '4', '5'].reduce((x, t) => addNote(x, COURSE, t), d))
    await run(a, server)
    const b = device()
    await run(b, server, 'u1', { pageSize: 2 })
    expect(texts(b.snapshot())).toEqual(['1', '2', '3', '4', '5'])
    expect(server.pulls().filter((p) => p.body.limit === 2).length).toBe(3)
  })

  it('a_first_upload_of_2000_notes_goes_in_batches_of_at_most_500', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => Array.from({ length: 2000 }, (_, i) => `n${i}`).reduce((x, t) => addNote(x, COURSE, t), d))
    await run(a, server)
    const sizes = server.pushes().map((p) => p.body.changes.length)
    expect(sizes).toEqual([500, 500, 500, 500])
    expect(server.rowsOf('u1').size).toBe(2000)
  })

  it('a_future_dated_note_is_checked_at_push_time_not_inside_the_merge', async () => {
    const server = new FakeNoteServer()
    const a = device()
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString()
    a.update((d) => addNote(d, COURSE, 'fine'))
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: [...d[COURSE]!.notes, { at: future, id: 'far', text: 'from a fast clock', updatedAt: future }] } }))
    // The merge keeps it: the store never looks at a clock.
    expect(texts(a.snapshot())).toEqual(['fine', 'from a fast clock'])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(a, server)
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['fine'])
    expect(texts(a.snapshot())).toEqual(['fine', 'from a fast clock'])
    // Kept, not given up: set aside before the push (it costs no round trip), recorded, and still on the device.
    expect(Object.keys(a.meta().refused).length).toBe(1)
    await run(a, server)
    expect(server.pushes().flatMap((p) => p.body.changes.map((c: any) => c.row.text))).not.toContain('from a fast clock')
    expect(texts(a.snapshot())).toEqual(['fine', 'from a fast clock'])
  })

  it('many_refused_notes_do_not_keep_a_delete_or_an_edit_from_landing', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => ['gone', 'kept'].reduce((x, t) => addNote(x, COURSE, t), d))
    await run(a, server)
    const [gone, kept] = a.snapshot()[COURSE]!.notes
    a.update((d) => removeItem(d, COURSE, 'notes', gone!.id))
    const later = new Date(Date.parse(kept!.updatedAt) + 1000).toISOString()
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: d[COURSE]!.notes.map((n) => (n.id === kept!.id ? { ...n, text: 'edited', updatedAt: later } : n)) } }))
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString()
    const fast = Array.from({ length: 30 }, (_, i) => ({ at: future, id: `fast${i}`, text: `fast ${i}`, updatedAt: future }))
    const long = Array.from({ length: 30 }, (_, i) => ({ at: later, id: `long${i}`, text: 'x'.repeat(20_001), updatedAt: later }))
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: [...d[COURSE]!.notes, ...fast, ...long] } }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(a, server)
    const rows = [...server.rowsOf('u1').values()]
    expect(rows.some((r) => r.text === 'edited')).toBe(true) // rule: invalid-changes-set-aside-before-push
    expect(rows.some((r) => r.deletedAt !== null && r.text === null)).toBe(true)
    expect(rows.length).toBe(2)
    expect(Object.keys(a.meta().refused).length).toBe(60)
    expect(server.pushes().length).toBe(2) // the first push, then one with nothing refused
  })

  it('many_notes_refused_on_their_face_do_not_keep_a_delete_or_an_edit_from_landing', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => ['gone', 'kept'].reduce((x, t) => addNote(x, COURSE, t), d))
    await run(a, server)
    const [gone, kept] = a.snapshot()[COURSE]!.notes
    a.update((d) => removeItem(d, COURSE, 'notes', gone!.id))
    const later = new Date(Date.parse(kept!.updatedAt) + 1000).toISOString()
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: d[COURSE]!.notes.map((n) => (n.id === kept!.id ? { ...n, text: 'edited', updatedAt: later } : n)) } }))
    const bad = (i: number) => {
      const base = { at: later, id: `b${i}`, text: `bad ${i}`, updatedAt: later }
      return [{ ...base, text: `nul\u0000${i}` }, { ...base, at: 'a'.repeat(65) }, { ...base, at: `x\u0007${i}` }, { ...base, id: `i${i}`.padEnd(201, 'i') }, { ...base, id: `c\u0007${i}` }][i % 5]!
    }
    const faulty = Array.from({ length: 30 }, (_, i) => bad(i))
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: [...d[COURSE]!.notes, ...faulty] } }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(a, server)
    const rows = [...server.rowsOf('u1').values()]
    expect(rows.some((r) => r.text === 'edited')).toBe(true)
    expect(rows.some((r) => r.deletedAt !== null && r.text === null)).toBe(true)
    expect(rows.length).toBe(2)
    expect(Object.keys(a.meta().refused).length).toBe(30)
    expect(server.pushes().length).toBe(2)
  })

  it('a_note_is_over_the_limit_by_characters_not_by_utf16_units', async () => {
    const server = new FakeNoteServer()
    const a = device()
    const now = new Date().toISOString()
    const pizza = '\u{1F355}'
    const mk = (id: string, n: number) => ({ at: now, id, text: pizza.repeat(n), updatedAt: now })
    a.update((d) => ({ ...d, [COURSE]: { ...(d[COURSE] ?? emptyNotes()), notes: [mk('fits', 10_001), mk('edge', 20_000), mk('over', 20_001)] } }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(a, server)
    expect([...server.rowsOf('u1').values()].map((r) => [...(r.text ?? '')].length).sort()).toEqual([10_001, 20_000])
    expect(Object.keys(a.meta().refused)).toEqual([`${COURSE}/over`])
  })

  it('an_over_cap_answer_keeps_the_note_unpushed_and_blocks_the_wipe', async () => {
    const server = new FakeNoteServer()
    server.cap = 1
    const a = device()
    a.update((d) => ['first', 'second'].reduce((x, t) => addNote(x, COURSE, t), d))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(a, server)
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['first'])
    const refusedKey = Object.keys(a.meta().refused)[0]!
    expect(refusedKey).toMatch(new RegExp(`^${COURSE}/`)) // rule: refused-is-recorded
    expect(Object.keys(a.meta().pushed)).not.toContain(refusedKey)
    const { clearNotesForSignOut } = await import('./signOut')
    expect(clearNotesForSignOut(a, 'u1')).toBe(false)
    expect(texts(a.snapshot())).toEqual(['first', 'second'])
    // It is sent again at the next sync (and refused again here), not forgotten.
    await run(a, server)
    expect(server.pushes().at(-1)!.body.changes.map((c: any) => c.row.text)).toContain('second')
    // Once the server has room it is taken, and the refusal ends.
    server.cap = 5
    await run(a, server)
    expect([...server.rowsOf('u1').values()].map((r) => r.text).sort()).toEqual(['first', 'second'])
    expect(a.meta().refused).toEqual({})
    expect(clearNotesForSignOut(a, 'u1')).toBe(true)
  })

  it('at_the_cap_deletes_and_edits_are_pushed_before_new_adds', async () => {
    const server = new FakeNoteServer()
    server.cap = 30
    const a = device()
    a.update((d) => Array.from({ length: 30 }, (_, i) => `old${i}`).reduce((x, t) => addNote(x, COURSE, t), d))
    await run(a, server)
    const b = device()
    await run(b, server)
    const [gone, edited] = b.snapshot()[COURSE]!.notes
    b.update((d) => removeItem(d, COURSE, 'notes', gone!.id))
    // After the note's own stamp: the store's clock can run ahead of Date.now() after a burst of adds in one millisecond.
    const later = new Date(Date.parse(edited!.updatedAt) + 1000).toISOString()
    b.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: d[COURSE]!.notes.map((n) => (n.id === edited!.id ? { ...n, text: 'edited', updatedAt: later } : n)) } }))
    b.update((d) => Array.from({ length: 30 }, (_, i) => `new${i}`).reduce((x, t) => addNote(x, COURSE, t), d))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(b, server).catch(() => {}) // the surplus adds are refused; the run may end in an error
    const rows = [...server.rowsOf('u1').entries()]
    expect(rows.some(([, r]) => r.text === 'edited')).toBe(true)
    expect(rows.some(([, r]) => r.deletedAt !== null && r.text === null)).toBe(true)
  })

  it('an answer that names no change fails the push and keeps everything pending, but still pulls', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'x'))
    server.failNext = { status: 400, body: { error: 'invalid' }, path: '/api/sync/push' }
    await expect(run(a, server)).rejects.toThrow(/400/)
    expect(server.pulls().length).toBe(1)
    await run(a, server)
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['x'])
  })

  // A server clock two days behind the device refuses every change dated now, and the client cannot screen them
  // (it measures a day against its own clock), so each costs one round trip and one drop. Spec section 5.
  const refusedRun = async (refused: number) => {
    const server = new FakeNoteServer()
    server.now = () => Date.now() - 2 * 86_400_000
    const a = device()
    a.update((d) => Array.from({ length: refused }, (_, i) => `late${i}`).reduce((x, t) => addNote(x, COURSE, t), d))
    a.update((d) => addNote(d, COURSE, 'valid'))
    const old = new Date(Date.now() - 3 * 86_400_000).toISOString()
    a.update((d) => ({ ...d, [COURSE]: { ...d[COURSE]!, notes: d[COURSE]!.notes.map((n) => (n.text === 'valid' ? { ...n, updatedAt: old } : n)) } }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const outcome = await run(a, server).then(() => 'ok', (e: Error) => e.message)
    return { server, outcome }
  }

  it('max_drops_25_a_run_with_25_refused_changes_still_lands_the_valid_one', async () => {
    const { server, outcome } = await refusedRun(25)
    expect(outcome).toBe('ok')
    expect(server.pushes().length).toBe(26)
    expect([...server.rowsOf('u1').values()].map((r) => r.text)).toEqual(['valid'])
  })

  it('max_drops_25_the_26th_refused_change_stops_the_push_and_nothing_lands', async () => {
    const { server, outcome } = await refusedRun(26)
    expect(outcome).toMatch(/Notes push failed with status 400/)
    expect(server.pushes().length).toBe(26)
    expect([...server.rowsOf('u1').values()]).toEqual([])
  })

  it('does nothing to a device that was wiped while its sync was waiting', async () => {
    const server = new FakeNoteServer()
    const other = device()
    other.update((d) => addNote(d, COURSE, 'server side'))
    await run(other, server)
    const a = device()
    a.update((d) => addNote(d, COURSE, 'local'))
    server.hook = async (path) => {
      if (path === '/api/sync/pull') a.clear()
    }
    const err = await run(a, server).then(() => null, (e: Error) => e)
    expect(err).toBeInstanceOf(DeviceClearedError)
    expect(err?.message).toMatch(/abandoned/)
    expect(a.snapshot()).toEqual({})
    expect(a.meta().cursor).toBe(0)
  })

  it('a_wipe_by_another_tab_during_the_push_ends_the_run_as_a_cleared_device', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'local'))
    server.hook = async (path) => {
      if (path === '/api/sync/push') a.clear()
    }
    const err = await run(a, server).then(() => null, (e: Error) => e)
    expect(err).toBeInstanceOf(DeviceClearedError)
    expect(err?.message).toMatch(/abandoned/)
    expect(a.snapshot()).toEqual({})
    // No confirmation from before the wipe reaches the new epoch's sync state.
    const after = a.meta()
    expect([after.epoch, after.owner]).toEqual([1, null])
    expect(after.pushed).toEqual({})
    expect(after.refused).toEqual({})
    // The run ends at the refused confirm: it never goes on to pull.
    expect(server.pulls()).toEqual([])
  })

  it('stops when its owner has gone away', async () => {
    const server = new FakeNoteServer()
    const a = device()
    a.update((d) => addNote(d, COURSE, 'x'))
    await expect(run(a, server, 'u1', { alive: () => false })).rejects.toThrow(/abandoned/)
    expect(server.calls).toEqual([])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('a_wire_fixture_round_trips_on_server_and_client', async () => {
    // Tombstones prune after 30 days; the fixture deletes n2 on 2026-11-12, so freeze the clock inside that window.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-13T00:00:00Z'))
    // The file the server test asserts too: what this client sends, and what it makes of what the server answers.
    const wire = JSON.parse(readFileSync(resolve(process.cwd(), '../../server/tests/fixtures/notes-wire.json'), 'utf8')) as {
      push: { changes: { entity: string; key: { courseKey: string; id: string }; row: Record<string, unknown> }[] }
      pull: { changes: { entity: string; key: { courseKey: string; id: string }; row: Record<string, unknown> }[] }
    }
    const a = device()
    a.update((d) => wire.push.changes.reduce((x, c) => mergeNotes(x, dataOfRow(c.key.courseKey, c.key.id, c.row)), d))
    const sent: unknown[] = []
    const answers = wire.pull.changes.map((c, i) => ({ seq: i + 1, ...c }))
    const post = async (path: string, body: unknown) => {
      if (path === '/api/sync/push') {
        sent.push(...(body as { changes: unknown[] }).changes)
        return Response.json({ userId: 'u1', applied: 2, skipped: 0, lastSeq: 2 })
      }
      return Response.json({ userId: 'u1', changes: answers, lastSeq: answers.length, more: false })
    }
    await syncNotes(a, 'u1', dev, post, { whoami: async () => ({ id: 'u1' }) })
    expect(sent).toEqual(wire.push.changes) // rule: wire-shape-matches-the-fixture
    // A second device is told those answers and ends in the same state.
    const b = device()
    await syncNotes(b, 'u1', dev, post, { whoami: async () => ({ id: 'u1' }) })
    expect(b.snapshot()).toEqual(a.snapshot())
    expect(texts(b.snapshot())).toEqual(['Two cups of flour.'])
    expect(Object.values(b.snapshot())[0]!.tombstones.map((t) => t.id)).toEqual(['n2'])
  })
})
