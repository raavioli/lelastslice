// The Course window: the course's seasons (picking one sets the season the
// classroom shows) and the selected season's episodes.
import { useEffect, useRef, useState } from 'react'
import { Highlight } from '../design'
import { FIELD, type Part } from '../progress/merge'
import { useProgress, useProgressReady, useProgressStore } from '../progress/ProgressProvider'
import { useSeasons } from '../seasonStore'
import { findCourse } from './courses'
import { useWindows } from './WindowsProvider'

/** The learner's own calendar day for a stored UTC time. */
const localDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
// The episode pages do not exist yet, so each part has a placeholder button
// that records the same progress the pages will.
const PARTS: { part: Part; name: string; mark: string; done: string }[] = [
  { part: 'lecture', name: 'Lecture', mark: 'Mark lecture finished', done: 'Finished' },
  { part: 'handout', name: 'Cheat sheet', mark: 'Mark handout seen', done: 'Seen' },
  { part: 'deck', name: 'Flash cards', mark: 'Mark deck done', done: 'Done' },
]

export function CourseWindow() {
  const w = useWindows()
  const found = findCourse(w.catalogue, w.state.course)
  const picked = useSeasons(w.seasons)
  const progressStore = useProgressStore()
  const progress = useProgress(progressStore)
  const ready = useProgressReady()
  // Read the device's saved progress when the window opens; without IndexedDB it simply starts empty.
  useEffect(() => {
    progressStore.load().catch(() => {})
  }, [progressStore])
  const body = useRef<HTMLDivElement>(null)
  const [mark, setMark] = useState<string | null>(null)
  const intent = w.state.intent?.id === 'course' ? w.state.intent : null

  // Scroll to the episode a desk folder asked for, and mark it.
  useEffect(() => {
    if (!intent?.episode) return
    setMark(intent.episode)
    const row = [...(body.current?.querySelectorAll<HTMLElement>('[data-episode]') ?? [])].find((r) => r.dataset.episode === intent.episode)
    row?.scrollIntoView?.({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [intent?.nonce, intent?.episode])

  if (!found) {
    return (
      <p className="win-empty">
        {w.catalogue ? 'That course is not on the menu.' : 'Loading the campus...'}
      </p>
    )
  }
  const { id, course } = found
  const index = Math.min(picked[id] ?? 0, course.seasons.length - 1)
  const season = course.seasons[index]
  return (
    <div ref={body} className="course-win">
      <h3 className="win-heading">
        <Highlight>{course.title}</Highlight>
      </h3>
      <p className="win-sub">{found.school.title}</p>
      <h4>Seasons</h4>
      <ul className="seasons" aria-label="Seasons">
        {course.seasons.map((s, i) => (
          <li key={s.slug}>
            <button type="button" className="season-pick" aria-pressed={i === index} onClick={() => w.seasons.set(id, i)}>
              {`${s.title}, ${s.episodes.length} ${s.episodes.length === 1 ? 'episode' : 'episodes'}`}
            </button>
          </li>
        ))}
      </ul>
      {season && (
        <>
          <h4>{`Episodes: ${season.title}`}</h4>
          <ol className="episodes" aria-label={`Episodes of ${season.title}`}>
            {season.episodes.map((e, i) => (
              <li key={e.slug} data-episode={e.slug} className={mark === e.slug ? 'episode-mark' : undefined} aria-current={mark === e.slug ? 'true' : undefined}>
                <strong>{`Ep ${i + 1}: ${e.title}`}</strong>
                <ul className="parts">
                  {PARTS.map((p) => {
                    const at = progress[`${course.slug}/${e.slug}`]?.[FIELD[p.part]]
                    return (
                      <li key={p.part}>
                        <span>{p.name}</span>{' '}
                        {at ? (
                          <em className="done">{`${p.done} ${localDate(at)}`}</em>
                        ) : (
                          <button type="button" className="mark" disabled={!ready} aria-label={`${p.mark}, Ep ${i + 1}`} onClick={() => progressStore.mark(course.slug, e.slug, p.part).catch(() => {})}>
                            {p.mark}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
