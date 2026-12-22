// Takeaways page (LLS-101): every takeaway mark of the lecture, in beat order, with no mark chrome.
import type { Lecture } from '@lelastslice/course-format/types'
import { takeawaysOf, type TakeawayBeat } from '@lelastslice/course-format/notes'
import { useId } from 'react'
import { BEATS } from './LecturePage'
import { NotesInline } from './NotesText'

const beatTitle = (beat: TakeawayBeat) => BEATS.find(([k]) => k === beat)![1]

export function TakeawaysPage({ lecture }: { lecture: Lecture }) {
  const id = useId()
  const listed = takeawaysOf(lecture.notes)
  return (
    <div className="takeaways-page">
      <section className="takeaways" aria-labelledby={id}>
        <h2 id={id}>Takeaways</h2>
        {listed.length === 0 ? (
          <p className="takeaways-none">This episode marks no takeaways yet.</p>
        ) : (
          <ol className="takeaway-list">
            {listed.map((t, i) => (
              <li key={i}>
                <p className="takeaway-line">
                  <NotesInline nodes={t.inlines} />
                </p>
                <p className="takeaway-from">From: {beatTitle(t.beat)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}