// The lecture: the six beats, each with its story scenes and its notes, read
// side by side on a laptop or one track at a time; then a link to its practice
// check, which has a page of its own (docs/specs/episode-pages.md, "Practice page").
// The notes are notes text, drawn by NotesText; the story is shown as written.
// An episode with a video shows the notes, with the story's figures under them and
// none of its prose: the page puts the video first.
import type { Beats, Lecture } from '@lelastslice/course-format/types'
import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router'
import type { FigureHome } from './api'
import { CodeBlock } from './CodeBlock'
import { Figure } from './Figure'
import { Formula } from './Formula'
import { NotesText } from './NotesText'

type Beat = keyof Beats<unknown>
export const BEATS: [Beat, string][] = [
  ['coldOpen', 'Cold open'],
  ['theTrick', 'The trick'],
  ['whatThisReallyIs', 'What this really is'],
  ['formulaBesideCode', 'Formula beside code'],
  ['theCatch', 'The catch'],
  ['next', 'Next'],
]

/** "1 question", "3 questions". */
const questionCount = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`

type View = 'story' | 'notes' | 'both'
const VIEWS: [View, string][] = [
  ['story', 'Story'],
  ['notes', 'Notes'],
  ['both', 'Side by side'],
]

/** From this width of the lecture itself, in its window, the two tracks fit side by side with a formula in each half. */
export const SIDE_BY_SIDE = 1080

function useWide(el: RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(false)
  const last = useRef(false)
  useLayoutEffect(() => {
    const node = el.current
    if (!node) return
    const measure = () => {
      const now = node.getBoundingClientRect().width >= SIDE_BY_SIDE
      // Set the state only when the answer changes. React still queues a state
      // set to the value it already held; a later route change drawn at low
      // priority skips that update, which then comes due as urgent work right
      // after the change is drawn (LLS-106).
      if (now === last.current) return
      last.current = now
      setWide(now)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(node)
    return () => ro.disconnect()
  }, [el])
  return wide
}

function Notes({ lecture, beat, home }: { lecture: Lecture; beat: Beat; home: FigureHome }) {
  const id = useId()
  const n = lecture.notes
  switch (beat) {
    case 'whatThisReallyIs': {
      const ex = n.whatThisReallyIs.workedExample
      return (
        <>
          <ol className="note-steps">
            {n.whatThisReallyIs.steps.map((s, i) => (
              <li key={i}>
                <NotesText text={s.text} />
                {s.figure && <Figure figure={s.figure} home={home} loading="lazy" />}
              </li>
            ))}
          </ol>
          <section className="worked" aria-labelledby={id}>
            <h3 id={id}>Worked example</h3>
            <NotesText text={ex.problem} />
            <ol className="note-steps">
              {ex.steps.map((s, i) => (
                <li key={i}>
                  <NotesText text={s.text} />
                  {s.figure && <Figure figure={s.figure} home={home} loading="lazy" />}
                </li>
              ))}
            </ol>
            <div className="worked-answer">
              <NotesText text={ex.answer} lead={<strong>Answer:</strong>} />
            </div>
          </section>
        </>
      )
    }
    case 'formulaBesideCode':
      return (
        <div className="formula-code">
          <Formula tex={n.formulaBesideCode.formula.tex} />
          <CodeBlock code={n.formulaBesideCode.code} />
          {n.formulaBesideCode.figure && <Figure figure={n.formulaBesideCode.figure} home={home} loading="lazy" />}
        </div>
      )
    case 'next':
      return <NotesText text={n.next.text} />
    default: {
      const note = n[beat]
      return (
        <>
          <NotesText text={note.text} />
          {note.figure && <Figure figure={note.figure} home={home} loading="lazy" />}
        </>
      )
    }
  }
}

/** The lecture; `figures` names the episode its still figures belong to, and `practice` is the address of its Practice page. */
export function LecturePage({ lecture, figures, practice }: { lecture: Lecture; figures: FigureHome; practice: string }) {
  const root = useRef<HTMLDivElement>(null)
  const wide = useWide(root)
  const [picked, setPicked] = useState<View | null>(null)
  // Side by side needs the width, and is the default where it fits; without it the story shows instead.
  const chosen = picked ?? (wide ? 'both' : 'story')
  // The video tells the story, so a lecture with one shows no story prose and offers no Read switch.
  const watched = lecture.video !== undefined
  const view: View = watched ? 'notes' : chosen === 'both' && !wide ? 'story' : chosen
  const base = useId()
  return (
    <div ref={root} className={`lecture lecture-${view}`}>
      {!watched && (
        <div className="read-switch no-print" role="group" aria-label="Read">
          {VIEWS.filter(([v]) => v !== 'both' || wide).map(([v, name]) => (
            <button key={v} type="button" className="read-pick" aria-pressed={view === v} onClick={() => setPicked(v)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {BEATS.map(([beat, name]) => (
        <section key={beat} className="beat" aria-labelledby={`${base}-${beat}`}>
          <h2 id={`${base}-${beat}`}>{name}</h2>
          <div className="tracks">
            {view !== 'notes' && (
              <div className="track track-story">
                {view === 'both' && <h3 className="track-name">Story</h3>}
                {lecture.story[beat].map((s, i) =>
                  s.figure ? (
                    <div key={i} className="scene paper scene-figure">
                      <p>{s.text}</p>
                      <Figure figure={s.figure} home={figures} loading="lazy" />
                    </div>
                  ) : (
                    <p key={i} className="scene paper">
                      {s.text}
                    </p>
                  ),
                )}
              </div>
            )}
            {view !== 'story' && (
              <div className="track track-notes">
                {view === 'both' && <h3 className="track-name">Notes</h3>}
                <Notes lecture={lecture} beat={beat} home={figures} />
                {/* With a video the story prose is not shown, but its figures are: each stays in its beat, under the notes (founder 2026-12-14). */}
                {watched && lecture.story[beat].some((s) => s.figure) && (
                  <div className="story-figures">
                    {lecture.story[beat].map((s, i) => s.figure && <Figure key={i} figure={s.figure} home={figures} loading="lazy" />)}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ))}
      {/* Where the practice check sat: the way to it, with its size. */}
      <p className="next-step no-print">
        <Link className="go" to={practice}>{`Practice check: ${questionCount(lecture.practiceCheck.length)}`}</Link>
      </p>
    </div>
  )
}
