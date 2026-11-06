// The Course window: the course's seasons (picking one sets the season the
// classroom shows) and the selected season's episodes.
import { useEffect } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { pageUrl } from '../episode/api'
import { FIELD } from '../progress/merge'
import { localDate, PARTS } from '../progress/parts'
import { useProgress, useProgressReady, useProgressStore } from '../progress/ProgressProvider'
import { useSeasons } from '../seasonStore'
import { findCourse } from './courses'
import { useWindows } from './WindowsProvider'

// Each part links to its address, which opens it in the Episode window. The mark buttons stay as a quick way to
// record a part without opening it; the pages record the same progress.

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
    <div className="course-win">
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
              <li key={e.slug} data-episode={e.slug}>
                <strong>{`Ep ${i + 1}: ${e.title}`}</strong>
                <span className="lesson">{`Lesson: ${e.lesson}`}</span>
                <ul className="parts">
                  {PARTS.map((p) => {
                    const at = progress[`${course.slug}/${e.slug}`]?.[FIELD[p.part]]
                    return (
                      <li key={p.part}>
                        <Link to={pageUrl(found.school.slug, course.slug, e.slug, p.part)} aria-label={`${p.name}, Ep ${i + 1}`}>
                          {p.name}
                        </Link>{' '}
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
