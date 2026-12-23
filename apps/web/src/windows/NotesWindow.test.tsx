import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from '../iso/campusFixture'
import { addBookmark, addNote, addReminder, createNotesStore, loadNotes, NOTES_KEY, removeItem } from '../notesStore'
import { routes } from '../routes'
import { resetStandIn } from '../storage'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import { allCourses } from './courses'
import { STORAGE_KEY } from './store'

// The Notes window in the whole app, around an account switch (doc-7 section 5): while the device's notes belong to
// another account, it shows no note and takes none. Bookmarks and reminders are not gated.
campusTestBudget()

const COURSE = allCourses(campusCatalogue)[0]!.id
const u2 = { id: 'u2', email: 'b@example.com', displayName: 'B', roles: ['learner'], identities: [] }
let signedIn: boolean
// What GET /api/catalogue serves in this test.
let served: Catalogue = campusCatalogue
// The notes run's own /api/me call waits here, so the store stays the previous owner's until a test lets it go.
let letSyncAskWho: () => void
let syncAsked: number

function boot() {
  let open: () => void = () => {}
  const gate = new Promise<void>((r) => (open = r))
  letSyncAskWho = open
  syncAsked = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/catalogue') return Response.json(served)
      if (url === '/api/auth/providers') return Response.json([{ id: 'email', enabled: true }])
      if (!signedIn) return Response.json({ error: 'signed_out' }, { status: 401 })
      if (url === '/api/me') {
        // The auth provider and the progress run are answered at once; the notes run (syncNotes) waits at the gate.
        if (String(new Error().stack).includes('syncNotes')) {
          syncAsked++
          await gate
        }
        return Response.json(u2)
      }
      if (url === '/api/sync/push') return Response.json({ userId: 'u2', applied: 0, skipped: 0, lastSeq: 0 })
      if (url === '/api/sync/pull') return Response.json({ userId: 'u2', changes: [], lastSeq: 0, more: false })
      return new Response('{}', { status: 404 })
    }),
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {} } as DOMRect)
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/notes'] })} />)
}

/** The device as `owner` left it: a note, a bookmark and a reminder. */
function seed(owner: string | null) {
  const s = createNotesStore(localStorage)
  s.update((d) => addReminder(addBookmark(addNote(d, COURSE, 'the secret of u1'), COURSE, 'A kept bookmark', 'https://example.com/x'), COURSE, 'A kept reminder'))
  if (owner) s.setMeta((m) => ({ ...m, owner }))
}
/** What another tab does to the device, heard here as its storage event. */
async function fromAnotherTab(change: (other: ReturnType<typeof createNotesStore>) => void) {
  change(createNotesStore(localStorage))
  await act(async () => void window.dispatchEvent(new StorageEvent('storage', { key: NOTES_KEY })))
}
const stored = () => localStorage.getItem(NOTES_KEY) ?? ''
const notesSection = async () => within(await screen.findByRole('dialog', { name: 'Notes' })).findByRole('region', { name: 'Notes' })

beforeEach(async () => {
  served = campusCatalogue
  localStorage.clear()
  resetStandIn()
  await Dexie.delete('lls-progress')
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
  document.cookie = 'lls_csrf=tok; path=/'
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

describe('the Notes window while the device\'s notes belong to another account', () => {
  it('signed in as u2 on a device u1 owns: no note is shown and the note controls are disabled, until the store is u2\'s', async () => {
    signedIn = true
    seed('u1')
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    const add = within(notes).getByRole('button', { name: 'Add' })
    expect(within(notes).queryByText('the secret of u1')).toBeNull() // rule: unready-shows-no-notes
    expect(within(notes).queryByRole('button', { name: /^Remove note/ })).toBeNull()
    expect(box).toBeDisabled() // rule: unready-disables-note-controls
    expect(add).toBeDisabled()
    // Bookmarks and reminders are not gated: the switch wipe keeps them.
    const win = screen.getByRole('dialog', { name: 'Notes' })
    expect(within(win).getByText('A kept bookmark')).toBeInTheDocument()
    expect(within(win).getByText('A kept reminder')).toBeInTheDocument()
    expect(within(win).getByRole('textbox', { name: 'New reminder' })).toBeEnabled()

    // The owner becomes u2 (the run passes the owner check, wipes u1's notes and claims the device): the controls open.
    letSyncAskWho()
    await waitFor(() => expect(box).toBeEnabled())
    expect(add).toBeEnabled()
    expect(JSON.parse(stored()).owner).toBe('u2')
    expect(within(notes).queryByText('the secret of u1')).toBeNull()
    fireEvent.change(box, { target: { value: 'a note of u2' } })
    fireEvent.submit(box.closest('form')!)
    expect(await within(notes).findByText('a note of u2')).toBeInTheDocument()
  })

  it('a note form submitted while the store is not ready writes nothing', async () => {
    signedIn = true
    seed('u1')
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    fireEvent.change(box, { target: { value: 'lost at the switch' } })
    fireEvent.submit(box.closest('form')!)
    expect(stored()).not.toContain('lost at the switch') // rule: unready-refuses-note-submit
    expect(stored()).toContain('the secret of u1')
  })

  it('signed in on a device nobody owns yet: not gated, the notes written signed out show and a note can be added before the sync claims it', async () => {
    signedIn = true
    seed(null)
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await waitFor(() => expect(box).toBeEnabled())
    expect(within(notes).getByRole('button', { name: 'Add' })).toBeEnabled()
    expect(within(notes).getByText('the secret of u1')).toBeInTheDocument()
    expect(JSON.parse(stored()).owner).toBeUndefined()
    fireEvent.change(box, { target: { value: 'written before the claim' } })
    fireEvent.submit(box.closest('form')!)
    expect(await within(notes).findByText('written before the claim')).toBeInTheDocument()
    // The claim wipes nothing: both notes are still there, now the account's.
    letSyncAskWho()
    await waitFor(() => expect(JSON.parse(stored()).owner).toBe('u2'))
    expect(within(notes).getByText('the secret of u1')).toBeInTheDocument()
    expect(within(notes).getByText('written before the claim')).toBeInTheDocument()
  })

  it('signed out, nothing changes: the notes on the device are shown and the controls work', async () => {
    signedIn = false
    seed('u1')
    boot()
    const notes = await notesSection()
    expect(await within(notes).findByText('the secret of u1')).toBeInTheDocument()
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await waitFor(() => expect(box).toBeEnabled())
    expect(within(notes).getByRole('button', { name: 'Add' })).toBeEnabled()
    expect(within(notes).getByRole('button', { name: 'Remove note: the secret of u1' })).toBeEnabled()
    fireEvent.change(box, { target: { value: 'written signed out' } })
    fireEvent.submit(box.closest('form')!)
    expect(await within(notes).findByText('written signed out')).toBeInTheDocument()
  })
})

describe('the words typed in the new note box and not yet added', () => {
  it('only the owner changes (another tab claims the device for another account, no note changes): the box is disabled and emptied, and focus stays in the window', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await waitFor(() => expect(box).toBeEnabled())
    await userEvent.setup().type(box, 'half a private note')
    expect(box).toHaveFocus()
    const before = JSON.parse(stored() || '{"courses":{}}').courses
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    expect(JSON.parse(stored()).courses).toEqual(before)
    await waitFor(() => expect(box).toBeDisabled())
    expect(box).toHaveValue('') // rule: gate-close-clears-draft
    expect(win).toHaveFocus() // rule: lost-focus-stays-in-window
  })

  it('the gate closing takes focus only from the note form: focus elsewhere in the window stays where it is', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    const user = userEvent.setup()
    await user.type(box, 'x')
    const reminder = within(win).getByRole('textbox', { name: 'New reminder' })
    await user.click(reminder)
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(box).toBeDisabled())
    expect(reminder).toHaveFocus()
  })

  it('another tab\'s sign out wipes the device: this signed out tab keeps its box open, and the box is emptied', async () => {
    signedIn = false
    seed('u1')
    boot()
    const notes = await notesSection()
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await waitFor(() => expect(box).toBeEnabled())
    await userEvent.setup().type(box, 'u1 private draft')
    await fromAnotherTab((other) => other.clear())
    await waitFor(() => expect(within(notes).queryByText('the secret of u1')).toBeNull())
    expect(box).toBeEnabled()
    expect(box).toHaveValue('') // rule: owner-leaving-clears-draft
    expect(box).toHaveFocus()
  })

  it('a claim of a device nobody owned empties nothing: the words typed before the first sync stay', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await userEvent.setup().type(box, 'typed before the claim')
    letSyncAskWho()
    await waitFor(() => expect(JSON.parse(stored()).owner).toBe('u2'))
    expect(box).toBeEnabled()
    expect(box).toHaveValue('typed before the claim')
  })

  it('the gate closes while focus is on a remove button in the list: the button goes, and focus moves to the window, not the page', async () => {
    signedIn = true
    seed(null)
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const remove = await within(notes).findByRole('button', { name: 'Remove note: the secret of u1' })
    await act(async () => remove.focus())
    expect(remove).toHaveFocus()
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(within(notes).queryByRole('button', { name: /^Remove note/ })).toBeNull())
    expect(win).toHaveFocus()
  })

  it('another tab\'s wipe removes the list in a signed out tab while focus is on a remove button: focus moves to the window', async () => {
    signedIn = false
    seed('u1')
    boot()
    const notes = await notesSection()
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const remove = await within(notes).findByRole('button', { name: 'Remove note: the secret of u1' })
    await act(async () => remove.focus())
    expect(remove).toHaveFocus()
    await fromAnotherTab((other) => other.clear())
    await waitFor(() => expect(within(notes).queryByRole('button', { name: /^Remove note/ })).toBeNull())
    expect(within(notes).getByRole('textbox', { name: 'New note' })).toBeEnabled()
    expect(win).toHaveFocus()
  })

  it('focus that was never in the Notes section is not taken: on the page when the gate closes, it stays on the page', async () => {
    signedIn = true
    seed(null)
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await act(async () => (document.activeElement as HTMLElement | null)?.blur())
    expect(document.body).toHaveFocus()
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(box).toBeDisabled())
    expect(document.body).toHaveFocus()
  })

  it('the learner is in another tab or window when the gate closes (the box got blur with no element taking focus): focus is still moved to the window', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await userEvent.setup().type(box, 'half a note')
    // What a tab or window switch sends: blur and focusout with no related element; the page's focus stays on the box.
    fireEvent.blur(box)
    fireEvent.focusOut(box)
    expect(box).toHaveFocus()
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(box).toBeDisabled())
    expect(win).toHaveFocus()
  })

  it('focus that really moved to a control outside the section, and then to the page, is not taken when the gate closes', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    const user = userEvent.setup()
    await user.type(box, 'x')
    const reminder = within(win).getByRole('textbox', { name: 'New reminder' })
    await user.click(reminder)
    expect(reminder).toHaveFocus()
    await act(async () => reminder.blur())
    expect(document.body).toHaveFocus()
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(box).toBeDisabled())
    expect(document.body).toHaveFocus() // rule: only-a-real-move-out-clears-inside
  })

  it('once focus has been moved to the window, a later owner change with focus back on the page does not take it again', async () => {
    signedIn = true
    seed(null)
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const remove = await within(notes).findByRole('button', { name: 'Remove note: the secret of u1' })
    await act(async () => remove.focus())
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(win).toHaveFocus())
    await act(async () => win.blur())
    expect(document.body).toHaveFocus()
    // The device stops being u1's (a wipe in another tab): a second owner change, with focus on the page.
    await fromAnotherTab((other) => other.clear())
    await waitFor(() => expect(within(notes).getByRole('textbox', { name: 'New note' })).toBeEnabled())
    expect(document.body).toHaveFocus() // rule: focus-move-resets-inside
  })

  it('focus moves from the box to Add, both inside the section, before the gate closes: that is no move out, and focus goes to the window', async () => {
    signedIn = true
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    const add = within(notes).getByRole('button', { name: 'Add' })
    const user = userEvent.setup()
    await user.type(box, 'half a note')
    await user.tab()
    expect(add).toHaveFocus()
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(add).toBeDisabled())
    expect(win).toHaveFocus()
  })

  it('focus stays on the usable box through another tab\'s wipe, so a later claim by another account that disables the box still moves it to the window', async () => {
    signedIn = true
    seed('u2')
    boot()
    const notes = await notesSection()
    await waitFor(() => expect(syncAsked).toBeGreaterThan(0))
    const win = screen.getByRole('dialog', { name: 'Notes' })
    const box = within(notes).getByRole('textbox', { name: 'New note' })
    await waitFor(() => expect(box).toBeEnabled())
    await userEvent.setup().type(box, 'x')
    // The device stops being u2's: the box stays usable (nobody owns the device) and keeps focus.
    await fromAnotherTab((other) => other.clear())
    await waitFor(() => expect(within(notes).queryByText('the secret of u1')).toBeNull())
    expect(box).toBeEnabled()
    expect(box).toHaveFocus()
    // Then another tab claims it for another account: the box is disabled under the focus it still holds.
    await fromAnotherTab((other) => other.setMeta((m) => ({ ...m, owner: 'u1' })))
    await waitFor(() => expect(box).toBeDisabled())
    expect(win).toHaveFocus()
  })
})

describe('the course picker of the Notes window and a hidden school', () => {
  const hideFirst: Catalogue = { schools: campusCatalogue.schools.map((s, i) => (i === 0 ? { ...s, hidden: true } : s)) }
  const hiddenCourse = campusCatalogue.schools[0]!.courses[0]!
  const options = async () => {
    const win = await screen.findByRole('dialog', { name: 'Notes' })
    const select = await within(win).findByRole('combobox', { name: /Course/ })
    return within(select).getAllByRole('option').map((o) => o.textContent)
  }

  it('lists no course of a hidden school, and starts on the first course that is drawn', async () => {
    signedIn = false
    served = hideFirst
    boot()
    const titles = await options()
    expect(titles).not.toContain(hiddenCourse.title) // rule: hidden-school-not-drawn
    expect(titles).toContain('Algebra')
    expect(screen.getByRole('combobox', { name: /Course/ })).toHaveValue(allCourses(hideFirst).find((c) => !c.school.hidden)!.id)
  })

  it('keeps a hidden school\'s course in the list while it is the one picked', async () => {
    signedIn = false
    served = hideFirst
    const id = allCourses(campusCatalogue)[0]!.id
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: { notes: { open: true, minimised: false, maximised: false, rect: { x: 10, y: 10, w: 600, h: 500 } } }, order: ['notes'], course: null, notesCourse: id, place: null, episode: null, test: null }))
    boot()
    expect(await options()).toContain(hiddenCourse.title)
    expect(screen.getByRole('combobox', { name: /Course/ })).toHaveValue(id) // the pick itself is kept, not moved to another course
  })

  it('keeps a hidden school\'s course, and starts on it, while this device holds items for it', async () => {
    signedIn = false
    served = hideFirst
    const id = allCourses(campusCatalogue)[0]!.id
    createNotesStore(localStorage).update((d) => addNote(d, id, 'old note'))
    boot()
    expect(await options()).toContain(hiddenCourse.title) // rule: hidden-school-held-items-stay-listed
    expect(screen.getByRole('combobox', { name: /Course/ })).toHaveValue(id)
    expect(await within(await notesSection()).findByText('old note')).toBeInTheDocument()
  })

  it('lists no course of a hidden school whose items on this device are all removed', async () => {
    signedIn = false
    served = hideFirst
    const id = allCourses(campusCatalogue)[0]!.id
    const s = createNotesStore(localStorage)
    s.update((d) => addNote(d, id, 'gone note'))
    s.update((d) => removeItem(d, id, 'notes', d[id]!.notes[0]!.id))
    expect(loadNotes(localStorage)[id]).toMatchObject({ notes: [], bookmarks: [], reminders: [], tombstones: [{ kind: 'note' }] }) // only a tombstone is left
    boot()
    expect(await options()).not.toContain(hiddenCourse.title)
  })
})

describe('the TA panel of the Notes window', () => {
  it('reads only "TA: coming soon" under its heading: no second sentence, no box and no Send', async () => {
    signedIn = false
    boot()
    const panel = within(await screen.findByRole('dialog', { name: 'Notes' })).getByLabelText('TA chat')
    expect(within(panel).getByText('TA: coming soon')).toBeInTheDocument()
    expect(within(panel).queryByText(/teaching assistant/i)).toBeNull()
    expect([...panel.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['TA: coming soon'])
    expect(within(panel).queryByRole('textbox')).toBeNull()
    expect(within(panel).queryByRole('button')).toBeNull()
  })
})
