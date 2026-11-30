import { describe, expect, it } from 'vitest'
import { notesReady } from './NotesSyncProvider'

// doc-7 section 5: while the device's notes belong to another account, no note is shown and none is written.
describe('notesReady', () => {
  it('signed out, the notes on the device are open whoever owns them (decision-10)', () => {
    expect(notesReady({ status: 'out' }, null)).toBe(true)
    expect(notesReady({ status: 'out' }, 'u1')).toBe(true) // rule: notes-open-signed-out
  })
  it('signed in, gated only while the device belongs to another account', () => {
    expect(notesReady({ status: 'in', userId: 'u2' }, 'u1')).toBe(false)
    expect(notesReady({ status: 'in', userId: 'u2' }, 'u2')).toBe(true)
  })
  it('signed in on a device nobody owns: open, as its notes go up to this account and no wipe follows (decision-10)', () => {
    expect(notesReady({ status: 'in', userId: 'u2' }, null)).toBe(true)
  })
  it('while the auth session is loading: a device with an owner waits, one with none is open (no empty flash for a new visitor)', () => {
    expect(notesReady({ status: 'loading' }, 'u1')).toBe(false) // rule: owned-notes-need-their-account
    expect(notesReady({ status: 'loading' }, null)).toBe(true) // rule: unowned-notes-are-open
  })
})
