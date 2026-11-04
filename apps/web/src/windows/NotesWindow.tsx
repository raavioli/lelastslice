// Notes with the TA: the learner's notes, bookmarks and reminders for one
// course, kept on this device for now, beside the TA chat panel (coming soon).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../design'
import { addBookmark, addNote, addReminder, emptyNotes, loadNotes, removeItem, saveNotes, type Kind, type NotesData } from '../notesStore'
import { allCourses } from './courses'
import { useWindows } from './WindowsProvider'

export function NotesWindow() {
  const w = useWindows()
  const courses = allCourses(w.catalogue)
  const courseId = w.state.notesCourse && courses.some((c) => c.id === w.state.notesCourse) ? w.state.notesCourse : (courses[0]?.id ?? null)
  const [data, setData] = useState<NotesData>(() => loadNotes(localStorage))
  const update = (f: (d: NotesData) => NotesData) =>
    setData((d) => {
      const n = f(d)
      saveNotes(n, localStorage)
      return n
    })
  const ta = useRef<HTMLElement>(null)
  const intent = w.state.intent?.id === 'notes' ? w.state.intent : null
  useEffect(() => {
    if (intent?.ta) ta.current?.focus({ preventScroll: true })
  }, [intent?.nonce, intent?.ta])

  const mine = (courseId && data[courseId]) || emptyNotes()
  const title = courses.find((c) => c.id === courseId)?.course.title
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
            <Section title="Notes" kind="notes" course={courseId} update={update} label="New note" multiline add={(d, t) => addNote(d, courseId, t)}>
              {mine.notes.map((n) => (
                <Row key={n.id} text={n.text} kind="notes" id={n.id} course={courseId} update={update} />
              ))}
            </Section>
            <BookmarkSection course={courseId} update={update}>
              {mine.bookmarks.map((b) => (
                <Row key={b.id} text={b.title} href={b.url} kind="bookmarks" id={b.id} course={courseId} update={update} />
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

function Row({ text, href, kind, id, course, update }: { text: string; href?: string; kind: Kind; id: string; course: string; update: Update }) {
  return (
    <li>
      {href ? (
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

function Section({ title, label, multiline, add, update, children }: { title: string; kind: Kind; course: string; label: string; multiline?: boolean; add: (d: NotesData, text: string) => NotesData; update: Update; children: React.ReactNode }) {
  const [text, setText] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    update((d) => add(d, text))
    setText('')
  }
  return (
    <section className="notes-section" aria-label={title}>
      <h3>{title}</h3>
      <ul>{children}</ul>
      <form onSubmit={submit}>
        <label>
          {label}
          {multiline ? <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} /> : <input value={text} onChange={(e) => setText(e.target.value)} />}
        </label>
        <Button type="submit">Add</Button>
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
