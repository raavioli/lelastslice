// The Course window: the course's seasons (picking one sets the season the
// classroom shows) and the selected season's episodes.
import { useEffect, useRef, useState } from 'react'
import { Highlight } from '../design'
import { useSeasons } from '../seasonStore'
import { findCourse } from './courses'
import { useWindows } from './WindowsProvider'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const PARTS = ['Lecture', 'Cheat sheet', 'Flash cards']

export function CourseWindow() {
  const w = useWindows()
  const found = findCourse(w.catalogue, w.state.course)
  const picked = useSeasons(w.seasons)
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
                  {PARTS.map((p) => (
                    <li key={p}>
                      <span>{p}</span> <em className="soon">coming soon</em>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
