// Notes with the TA: the learner's notes, bookmarks and reminders for one
// course, kept on this device for now, beside the TA chat panel (coming soon).
// A bookmark is a web address, or a cheat sheet or deck bookmarked from the
// Roadmap window, which links to its page and lies on the classroom desk.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../design'
import { pageUrl } from '../episode/api'
import { addBookmark, addNote, addReminder, emptyNotes, removeItem, useNotes, visibleBookmarks, type Bookmark, type Kind, type NotesData } from '../notesStore'
import { allCourses, type Found } from './courses'
import { useNotesOwner, useNotesReady } from '../notes-sync/NotesSyncProvider'
import { useWindows } from './WindowsProvider'

export function NotesWindow() {
  const w = useWindows()
  const courses = allCourses(w.catalogue)
  const courseId = w.state.notesCourse && courses.some((c) => c.id === w.state.notesCourse) ? w.state.notesCourse : (courses[0]?.id ?? null)
  const data = useNotes(w.notes)
  const update = w.notes.update
  const ta = useRef<HTMLElement>(null)
  const intent = w.state.intent?.id === 'notes' ? w.state.intent : null
  useEffect(() => {
    if (intent?.ta) ta.current?.focus({ preventScroll: true })
  }, [intent?.nonce, intent?.ta])

  const mine = (courseId && data[courseId]) || emptyNotes()
  // While the device's notes belong to another account, no note is shown and none is taken (doc-7 section 5).
  // Bookmarks and reminders are not gated: an account switch keeps them on the device.
  const ready = useNotesReady()
  const owner = useNotesOwner()
  let notes = mine.notes
  if (!ready) notes = [] // rule: unready-shows-no-notes
  const found = courses.find((c) => c.id === courseId)
  const title = found?.course.title
  return (
    <div className="notes-win">
      <section className="notes-side" aria-label="Your notes">
        <p className="win-sub">Kept on this device for now. They move to your account when the server side arrives.</p>
        {courses.length > 0 && (
          <label className="notes-course">
            Course{' '}
            <select value={courseId ?? ''} onChange={(e) => w.setNotesCourse(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {courseId ? (
          <>
            <Section
              title="Notes"
              kind="notes"
              course={courseId}
              update={update}
              label="New note"
              multiline
              add={(d, t) => addNote(d, courseId, t)}
              disabled={!ready} // rule: unready-disables-note-controls
              owner={owner}
            >
              {notes.map((n) => (
                <Row key={n.id} text={n.text} kind="notes" id={n.id} course={courseId} update={update} />
              ))}
            </Section>
            <BookmarkSection course={courseId} update={update}>
              {visibleBookmarks(mine).map((b) => (
                <Row key={b.id} {...bookmarkShown(b, found)} kind="bookmarks" id={b.id} course={courseId} update={update} />
              ))}
            </BookmarkSection>
            <ReminderSection course={courseId} update={update}>
              {mine.reminders.map((r) => (
                <Row key={r.id} text={r.due ? `${r.text} (${r.due})` : r.text} kind="reminders" id={r.id} course={courseId} update={update} />
              ))}
            </ReminderSection>
          </>
        ) : (
          <p className="win-empty">{w.catalogue ? 'No courses yet.' : 'Loading the campus...'}</p>
        )}
      </section>
      <section ref={ta} tabIndex={-1} className="ta-panel" aria-label="TA chat">
        <h3>TA{title ? `: ${title}` : ''}</h3>
        <p className="ta-soon">TA: coming soon</p>
        <p>Your teaching assistant will answer questions about the course here. It is not open yet.</p>
        <label htmlFor="ta-ask">Ask the TA</label>
        <textarea id="ta-ask" disabled rows={3} placeholder="Coming soon" />
        <Button disabled>Send</Button>
      </section>
    </div>
  )
}

type Update = (f: (d: NotesData) => NotesData) => void

// A web bookmark opens in a new tab; a folder bookmark links to its part's page, as "Flash cards, 1.4: the lesson".
// A folder whose episode the course no longer lists has no page, but is listed so it can be taken off.
function bookmarkShown(b: Bookmark, found: Found | undefined): { text: string; href?: string; to?: string } {
  if (!('part' in b)) return { text: b.title, href: b.url }
  const what = b.part === 'handout' ? 'Cheat sheet' : 'Flash cards'
  for (const [si, s] of (found?.course.seasons ?? []).entries()) {
    const ei = s.episodes.findIndex((e) => e.slug === b.episode)
    if (ei < 0) continue
    return { text: `${what}, ${si + 1}.${ei + 1}: ${s.episodes[ei]!.lesson}`, to: pageUrl(found!.school.slug, found!.course.slug, b.episode, b.part) }
  }
  return { text: `${what} of an episode no longer in the course` }
}

function Row({ text, href, to, kind, id, course, update }: { text: string; href?: string; to?: string; kind: Kind; id: string; course: string; update: Update }) {
  return (
    <li>
      {to ? (
        <Link to={to}>{text}</Link>
      ) : href ? (
        <a href={href} target="_blank" rel="noreferrer noopener">
          {text}
        </a>
      ) : (
        <span>{text}</span>
      )}{' '}
      <button type="button" className="row-remove" aria-label={`Remove ${kind === 'notes' ? 'note' : kind === 'bookmarks' ? 'bookmark' : 'reminder'}: ${text}`} onClick={() => update((d) => removeItem(d, course, kind, id))}>
        remove
      </button>
    </li>
  )
}

function Section({ title, label, multiline, add, update, disabled = false, owner = null, children }: { title: string; kind: Kind; course: string; label: string; multiline?: boolean; add: (d: NotesData, text: string) => NotesData; update: Update; disabled?: boolean; owner?: string | null; children: React.ReactNode }) {
  const [text, setText] = useState('')
  // The words typed and not yet added are one account's too (doc-7 section 5): they go when the gate closes, and when
  // the device stops belonging to the account it belonged to (a wipe, here or in another tab), gate or no gate.
  // Before the browser paints, so they are never shown beside the next account.
  const section = useRef<HTMLElement>(null)
  // Whether focus is in this section (the list or the form). A control disabled or removed while it holds focus sends
  // no blur, so this still says so then. It also stays set while the learner is in another tab or window: that sends
  // blur with no element taking focus, and the control still holds the page's focus for their return.
  const inside = useRef(false)
  const was = useRef({ disabled, owner })
  // A layout effect, not a plain effect: the words must go before the browser paints them beside the next account,
  // and the focus check must run before the browser moves focus off a disabled control by itself.
  useLayoutEffect(() => {
    const before = was.current
    was.current = { disabled, owner }
    const closed = disabled && !before.disabled
    const left = before.owner !== null && owner !== before.owner
    if (closed) setText('') // rule: gate-close-clears-draft
    if (left) setText('') // rule: owner-leaving-clears-draft
    if (!closed && !left) return
    // Focus that was in this section and is now on a control that is disabled or gone (a remove button of a list
    // just emptied) goes to the window, as Escape from a box does, never to the page. Focus on a usable control stays.
    const node = section.current
    const at = document.activeElement
    const lost = !at || at === document.body || (!!node?.contains(at) && at.matches(':disabled'))
    if (inside.current && lost) node?.closest<HTMLElement>('.win')?.focus({ preventScroll: true }) // rule: lost-focus-stays-in-window
    inside.current = !!node?.contains(document.activeElement) // rule: focus-move-resets-inside
  }, [disabled, owner])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (disabled) return // rule: unready-refuses-note-submit
    update((d) => add(d, text))
    setText('')
  }
  return (
    <section
      ref={section}
      className="notes-section"
      aria-label={title}
      onFocus={() => (inside.current = true)}
      onBlur={(e) => {
        // Only a move to an element outside the section clears the flag. The inside test is for the reader: a move
        // between two controls of the section is followed by a focus event here, which sets the flag again anyway.
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) inside.current = false // rule: only-a-real-move-out-clears-inside
      }}
    >
      <h3>{title}</h3>
      <ul>{children}</ul>
      <form onSubmit={submit}>
        <label>
          {label}
          {multiline ? <textarea rows={2} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} /> : <input value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} />}
        </label>
        <Button type="submit" disabled={disabled}>
          Add
        </Button>
      </form>
    </section>
  )
}

function BookmarkSection({ course, update, children }: { course: string; update: Update; children: React.ReactNode }) {
  const [t, setT] = useState('')
  const [u, setU] = useState('')
  return (
    <section className="notes-section" aria-label="Bookmarks">
      <h3>Bookmarks</h3>
      <ul>{children}</ul>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update((d) => addBookmark(d, course, t, u))
          setT('')
          setU('')
        }}
      >
        <label>
          Bookmark title
          <input value={t} onChange={(e) => setT(e.target.value)} />
        </label>
        <label>
          Bookmark address
          <input type="url" placeholder="https://" value={u} onChange={(e) => setU(e.target.value)} />
        </label>
        <Button type="submit">Add</Button>
      </form>
    </section>
  )
}

function ReminderSection({ course, update, children }: { course: string; update: Update; children: React.ReactNode }) {
  const [t, setT] = useState('')
  const [due, setDue] = useState('')
  return (
    <section className="notes-section" aria-label="Reminders">
      <h3>Reminders</h3>
      <ul>{children}</ul>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update((d) => addReminder(d, course, t, due || undefined))
          setT('')
          setDue('')
        }}
      >
        <label>
          New reminder
          <input value={t} onChange={(e) => setT(e.target.value)} />
        </label>
        <label>
          Due date
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <Button type="submit">Add</Button>
      </form>
    </section>
  )
}
