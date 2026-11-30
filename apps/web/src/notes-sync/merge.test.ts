import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mergeWire, pendingChanges, stampKey, type WireRow } from './merge'
import { addNote, removeItem } from '../notesStore'

// The same file the server test reads: one truth for the note merge rule (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 2).
const fixture = JSON.parse(readFileSync(resolve(process.cwd(), '../../server/tests/fixtures/notes-merge.json'), 'utf8')) as {
  courseKey: string
  cases: { name: string; a: WireRow; b: WireRow; expect: WireRow }[]
}

describe('notes_merge_matches_the_shared_fixture', () => {
  it('has cases, including the astral against U+FFxx pair and a tombstone tie', () => {
    expect(fixture.cases.length).toBeGreaterThanOrEqual(8)
    expect(fixture.courseKey).toContain('/')
    expect(fixture.cases.map((c) => c.name).join('|')).toMatch(/astral/)
    expect(fixture.cases.map((c) => c.name).join('|')).toMatch(/tombstone beats a live item with an equal/)
  })
  for (const c of fixture.cases) {
    it(`${c.name}, in both orders`, () => {
      expect(mergeWire(c.a, c.b)).toEqual(c.expect)
      expect(mergeWire(c.b, c.a)).toEqual(c.expect)
      expect(mergeWire(c.expect, c.expect)).toEqual(c.expect)
    })
  }
})

describe('pending_changes_order', () => {
  it('lists deletes, then edits of notes the server holds, then new adds', () => {
    const c = 'isogridz/math'
    let d = addNote(addNote({}, c, 'held'), c, 'edited')
    const [held, edited] = d[c]!.notes
    const pushed = { [stampKey(c, held!.id)]: held!.updatedAt, [stampKey(c, edited!.id)]: '1970-01-01T00:00:00.000Z' }
    d = removeItem(d, c, 'notes', held!.id)
    d = addNote(d, c, 'fresh')
    const kinds = pendingChanges(d, pushed).map((p) => ('deletedAt' in p.row ? 'delete' : p.id === edited!.id ? 'edit' : 'add'))
    expect(kinds).toEqual(['delete', 'edit', 'add']) // rule: deletes-edits-before-adds
  })
})
