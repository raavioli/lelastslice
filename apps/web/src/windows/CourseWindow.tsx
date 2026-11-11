// The Roadmap window (the Course window's id and address): every season of
// the course and every stop, published or still to come. A published stop
// links its lecture, cheat sheet and flash cards, and the cheat sheet and the
// deck can be bookmarked onto the classroom desk. Picking a season sets the
// season test on the teacher's desk.
import { useEffect } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { pageUrl } from '../episode/api'
import { DESK_FOLDERS, deskCount, isFolderBookmarked, toggleFolder, useNotes, type FolderPart } from '../notesStore'
import { FIELD } from '../progress/merge'
import { localDate, PARTS } from '../progress/parts'
import { useProgress, useProgressStore } from '../progress/ProgressProvider'
import { useMark } from '../progress/useMark'
import { roadmapOf } from '../roadmap'
import { useSeasons } from '../seasonStore'
import { findCourse } from './courses'
import { useWindows } from './WindowsProvider'

// Each part links to its address, which opens it in the Episode window. The mark buttons stay as a quick way to
// record a part without opening it; the pages record the same progress.

export function CourseWindow() {
  const w = useWindows()
  const found = findCourse(w.catalogue, w.state.course)
  const picked = useSeasons(w.seasons)
  const notes = useNotes(w.notes)
  const progressStore = useProgressStore()
  const progress = useProgress(progressStore)
  const { mark, canMark, signInPrompt } = useMark()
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
  const map = w.roadmaps[id] ?? roadmapOf(course)
  // The desk draws only folders of episodes the course still lists; so does this count.
  const slugs = new Set(course.seasons.flatMap((s) => s.episodes.map((e) => e.slug)))
  const listed = (episode: string) => slugs.has(episode)
  const deskFull = deskCount(notes, id, listed) >= DESK_FOLDERS
  return (
    <div className="course-win">
      <h3 className="win-heading">
        <Highlight>{course.title}</Highlight>
      </h3>
      <p className="win-sub">{found.school.title}</p>
      <h4>Season test on the teacher&apos;s desk</h4>
      <ul className="seasons" aria-label="Seasons">
        {course.seasons.map((s, i) => (
          <li key={s.slug}>
            <button type="button" className="season-pick" aria-pressed={i === index} onClick={() => w.seasons.set(id, i)}>
              {`${s.title}, ${s.episodes.length} ${s.episodes.length === 1 ? 'episode' : 'episodes'}`}
            </button>
          </li>
        ))}
      </ul>
      <h4>Roadmap</h4>
      <p className="win-sub" role="status">
        {signInPrompt}
      </p>
      {deskFull && <p className="win-sub">Your desk holds eight folders. Take one off to add another.</p>}
      <ol className="roadmap" aria-label="Roadmap">
        {map.seasons.map((s) => (
          <li key={s.number} data-season={s.number}>
            <h5>{`Season ${s.number}: ${s.title}${s.room ? `, ${s.room}` : ''}`}</h5>
            <ol className="episodes" aria-label={`Stops of ${s.title}`}>
              {s.stops.map((stop) => {
                const n = `${s.number}.${stop.number}`
                const slug = stop.episode
                return (
                  <li key={stop.number} {...(slug ? { 'data-episode': slug } : {})}>
                    <strong>{`${n}: ${stop.title}`}</strong>
                    <span className="lesson">{`Lesson: ${stop.lesson}`}</span>
                    {slug ? (
                      <ul className="parts">
                        {PARTS.map((p) => {
                          const at = progress[`${course.slug}/${slug}`]?.[FIELD[p.part]]
                          const folder: FolderPart | null = p.part === 'lecture' ? null : p.part
                          const marked = folder !== null && isFolderBookmarked(notes, id, slug, folder)
                          return (
                            <li key={p.part}>
                              <Link to={pageUrl(found.school.slug, course.slug, slug, p.part)} aria-label={`${p.name}, ${n}`}>
                                {p.name}
                              </Link>{' '}
                              {at ? (
                                <em className="done">{`${p.done} ${localDate(at)}`}</em>
                              ) : (
                                <button type="button" className="mark" disabled={!canMark} aria-label={`${p.mark}, ${n}`} onClick={() => mark(course.slug, slug, p.part).catch(() => {})}>
                                  {p.mark}
                                </button>
                              )}
                              {folder && (
                                <>
                                  {' '}
                                  <button type="button" className="mark bookmark" aria-pressed={marked} disabled={!marked && deskFull} aria-label={`Bookmark ${p.name}, ${n}`} onClick={() => w.notes.update((d) => toggleFolder(d, id, slug, folder, listed))}>
                                    Bookmark
                                  </button>
                                </>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    ) : (
                      <em className="coming">Coming soon</em>
                    )}
                  </li>
                )
              })}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  )
}
