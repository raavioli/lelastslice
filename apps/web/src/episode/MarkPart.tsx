// Records that the learner finished this part of the episode, in the same
// synced progress store the Course window uses (docs/specs/synced-progress.md).
import { useEffect, useRef } from 'react'
import { Button } from '../design'
import { FIELD, type Part } from '../progress/merge'
import { localDate, partInfo } from '../progress/parts'
import { useProgress, useProgressReady, useProgressStore } from '../progress/ProgressProvider'
import { keyOf } from '../progress/store'

export function MarkPart({ course, episode, part }: { course: string; episode: string; part: Part }) {
  const store = useProgressStore()
  const progress = useProgress(store)
  const ready = useProgressReady()
  // Read the device's saved progress; without IndexedDB it simply starts empty.
  useEffect(() => {
    store.load().catch(() => {})
  }, [store])
  const info = partInfo(part)
  const at = progress[keyOf(course, episode)]?.[FIELD[part]]
  const said = useRef<HTMLParagraphElement>(null)
  const marked = useRef(false)
  // The button goes once it is used; focus moves to the line that replaces it.
  useEffect(() => {
    if (at && marked.current) {
      marked.current = false
      said.current?.focus()
    }
  }, [at])
  return (
    <div className="mark-part no-print">
      {at ? (
        <p ref={said} tabIndex={-1} className="mark-done">
          {`${info.doneOn} ${localDate(at)}`}
        </p>
      ) : (
        <Button
          primary
          disabled={!ready}
          onClick={() => {
            marked.current = true
            store.mark(course, episode, part).catch(() => {
              marked.current = false
            })
          }}
        >
          {info.mark}
        </Button>
      )}
    </div>
  )
}
