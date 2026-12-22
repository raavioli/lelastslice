// Takeaways page (LLS-101): every takeaway mark of the lecture, in beat order, with no mark chrome.
import type { Lecture } from '@lelastslice/course-format/types'
import { takeawaysOf } from '@lelastslice/course-format/notes'
import { useId } from 'react'
import { NotesInline } from './NotesText'

export function TakeawaysPage({ lecture }: { lecture: Lecture }) {
  const id = useId()
  const listed = takeawaysOf(lecture.notes)
  return (
    <div className="takeaways-page">
      <section className="takeaways" aria-labelledby={id}>
        <h2 id={id}>What to keep from this episode</h2>
        {listed.length === 0 ? (
          <p className="takeaways-none">No takeaways for this episode yet.</p>
        ) : (
          <ol className="takeaway-list">
            {listed.map((t, i) => (
              <li key={i}>
                <p className="takeaway-line">
                  <NotesInline nodes={t.inlines} />
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}