// The lecture: the six beats, each with its story scenes and its notes, read
// side by side on a laptop or one track at a time; then the practice check.
import type { Beats, Lecture } from '@lelastslice/course-format/types'
import { useEffect, useId, useState } from 'react'
import { CodeBlock } from './CodeBlock'
import { Formula } from './Formula'
import { PracticeCheck } from './PracticeCheck'

type Beat = keyof Beats<unknown>
const BEATS: [Beat, string][] = [
  ['coldOpen', 'Cold open'],
  ['theTrick', 'The trick'],
  ['whatThisReallyIs', 'What this really is'],
  ['formulaBesideCode', 'Formula beside code'],
  ['theCatch', 'The catch'],
  ['next', 'Next'],
]

type View = 'story' | 'notes' | 'both'
const VIEWS: [View, string][] = [
  ['story', 'Story'],
  ['notes', 'Notes'],
  ['both', 'Side by side'],
]

/** From this width the two tracks fit side by side. */
export const SIDE_BY_SIDE = '(min-width: 1024px)'

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setMatches(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [query])
  return matches
}

function Notes({ lecture, beat }: { lecture: Lecture; beat: Beat }) {
  const id = useId()
  const n = lecture.notes
  switch (beat) {
    case 'whatThisReallyIs': {
      const ex = n.whatThisReallyIs.workedExample
      return (
        <>
          <ol className="note-steps">
            {n.whatThisReallyIs.steps.map((s, i) => (
              <li key={i}>{s.text}</li>
            ))}
          </ol>
          <section className="worked" aria-labelledby={id}>
            <h3 id={id}>Worked example</h3>
            <p>{ex.problem}</p>
            <ol>
              {ex.steps.map((s, i) => (
                <li key={i}>{s.text}</li>
              ))}
            </ol>
            <p className="worked-answer">
              <strong>Answer:</strong> {ex.answer}
            </p>
          </section>
        </>
      )
    }
    case 'formulaBesideCode':
      return (
        <div className="formula-code">
          <Formula tex={n.formulaBesideCode.formula.tex} />
          <CodeBlock code={n.formulaBesideCode.code} />
        </div>
      )
    default:
      return <p>{n[beat].text}</p>
  }
}

export function LecturePage({ lecture }: { lecture: Lecture }) {
  const wide = useMedia(SIDE_BY_SIDE)
  const [picked, setPicked] = useState<View>(() => (wide ? 'both' : 'story'))
  // Side by side needs the width; on a narrow screen the story shows instead.
  const view: View = picked === 'both' && !wide ? 'story' : picked
  const base = useId()
  return (
    <div className={`lecture lecture-${view}`}>
      <div className="read-switch no-print" role="group" aria-label="Read">
        {VIEWS.filter(([v]) => v !== 'both' || wide).map(([v, name]) => (
          <button key={v} type="button" className="read-pick" aria-pressed={view === v} onClick={() => setPicked(v)}>
            {name}
          </button>
        ))}
      </div>
      {BEATS.map(([beat, name]) => (
        <section key={beat} className="beat" aria-labelledby={`${base}-${beat}`}>
          <h2 id={`${base}-${beat}`}>{name}</h2>
          <div className="tracks">
            {view !== 'notes' && (
              <div className="track track-story">
                {view === 'both' && <h3 className="track-name">Story</h3>}
                {lecture.story[beat].map((s, i) => (
                  <p key={i} className="scene paper">
                    {s.text}
                  </p>
                ))}
              </div>
            )}
            {view !== 'story' && (
              <div className="track track-notes">
                {view === 'both' && <h3 className="track-name">Notes</h3>}
                <Notes lecture={lecture} beat={beat} />
              </div>
            )}
          </div>
        </section>
      ))}
      <PracticeCheck questions={lecture.practiceCheck} />
    </div>
  )
}
