// The Roadmap window (the Course window's id and address): every season of
// the course and every stop, published or still to come. A published stop
// links its six pages (Lecture, Practice, Cheat sheet, Flash cards, Formulas
// and Takeaways), and the cheat sheet and the deck can be bookmarked onto the
// classroom desk. Picking a season sets the season test on the teacher's desk. Each published season links its test,
// and the course its final exam, which open in the Test window.
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { hasEpisodes, testSeason } from '../catalogue'
import { Highlight } from '../design'
import { pageUrl } from '../episode/api'
import { PAGES } from '../episode/pageList'
import { DESK_FOLDERS, deskCount, isFolderBookmarked, toggleFolder, useNotes, type FolderPart } from '../notesStore'
import { FIELD } from '../progress/merge'
import { localDate, partInfo } from '../progress/parts'
import { useProgress, useProgressStore } from '../progress/ProgressProvider'
import { useMark } from '../progress/useMark'
import { roadmapOf, type RoadmapSeason } from '../roadmap'
import { useSeasons } from '../seasonStore'
import { testUrl } from '../testpage/api'
import { CourseCard } from './CourseCard'
import { RoadmapVideo } from './RoadmapVideo'
import { findCourse } from './courses'
import { useWindows } from './WindowsProvider'

// Each part links to its address, which opens it in the Episode window. The mark buttons stay as a quick way to
// record a part without opening it; the pages record the same progress.

/** A drawn tick box: empty, or ticked. Decoration only; the button or the words beside it say what it is. */
function TickBox({ ticked }: { ticked: boolean }) {
  return (
    <svg className={ticked ? 'tick-box ticked' : 'tick-box'} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      {ticked && <path d="M6 10.5l3 3 5-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

// A season with no stop on the map: a planned season whose roadmap has not arrived, since the catalogue names
// its seasons and none of its stops (docs/specs/classroom.md, "A planned course"). It says "Coming soon".
const seasonComing = (s: RoadmapSeason) => s.stops.length === 0 // rule: empty-season-says-coming-soon

export function CourseWindow() {
  const w = useWindows()
  const found = findCourse(w.catalogue, w.state.course)
  const picked = useSeasons(w.seasons)
  const notes = useNotes(w.notes)
  const progressStore = useProgressStore()
  const progress = useProgress(progressStore)
  const { mark, canMark, signedIn, signInPrompt } = useMark()
  // Read the device's saved progress when the window opens; without IndexedDB it simply starts empty.
  useEffect(() => {
    progressStore.load().catch(() => {})
  }, [progressStore])
  // A Requires link, or Back after one, shows another course in this same window. The link that held focus is gone
  // by then, or is a link of the new course, so focus goes to the new course's title: inside the window, and read
  // out. Each course has a title element of its own (its key, below), so the move is a real one every time: focus
  // already on a title that only changed its words would fire no focus event, and a screen reader would say nothing.
  // Only when focus was in this window or had dropped to the page, and the window is the front one: a course
  // opened from the campus leaves focus to the window itself (Window.tsx), as does the window opening.
  // The window body is what scrolls, and it keeps its offset when its content changes, so a new course starts at
  // the top: its title is in view however far the last course was scrolled. The focus itself scrolls nothing, so
  // the page behind the window never jumps.
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(found?.id)
  useEffect(() => {
    const changed = shown.current !== undefined && found?.id !== undefined && shown.current !== found.id
    shown.current = found?.id
    const h = heading.current
    if (!changed || !h) return
    const at = document.activeElement
    // The watch button just sent focus to the player, which scrolled it into view: the course starts at the top by that, not by
    // scrolling the player away again (rule: followed-course-leaves-the-player-in-view).
    const onPlayer = at instanceof Element && at.closest('.roadmap-video') !== null
    const body = h.closest('.win-body')
    if (body && !onPlayer) body.scrollTop = 0 // rule: changed-course-starts-at-top
    if (w.frontNow() !== 'course') return
    if (onPlayer) return // rule: followed-course-leaves-the-player-focus
    if (at === document.body || h.closest('.win')?.contains(at)) h.focus({ preventScroll: true }) // rule: followed-course-takes-focus
  }, [found?.id])

  if (!found) {
    return (
      <p className="win-empty">
        {w.catalogue ? 'That course is not on the menu.' : 'Loading the campus...'}
      </p>
    )
  }
  const { id, course } = found
  // The season whose test is on the teacher's desk, which is the one pressed below whatever index the store
  // holds; -1 for a planned course, which has no season test to pick.
  const index = testSeason(course, picked[id] ?? 0) // rule: picker-presses-the-season-the-desk-shows
  // Pressing the season already pressed changes nothing, even when the store holds another index for it, so
  // the classroom is not redrawn and does not flicker.
  const pick = (i: number) => {
    if (i !== index) w.seasons.set(id, i) // rule: pressed-season-click-changes-nothing
  }
  const map = w.roadmaps[id] ?? roadmapOf(course)
  // The roadmap holds every season of the course, in the course's order, so a season's number places it in the catalogue.
  const seasonOf = (number: number) => course.seasons[number - 1]
  // The desk draws only folders of episodes the course still lists; so does this count.
  const slugs = new Set(course.seasons.flatMap((s) => s.episodes.map((e) => e.slug)))
  const listed = (episode: string) => slugs.has(episode)
  const deskFull = deskCount(notes, id, listed) >= DESK_FOLDERS
  return (
    <div className="course-win">
      <h3
        key={id} // rule: each-course-has-its-own-title
        ref={heading}
        tabIndex={-1}
        className="win-heading"
      >
        <Highlight>{course.title}</Highlight>
      </h3>
      <p className="win-sub">{found.school.title}</p>
      <CourseCard course={course} catalogue={w.catalogue} />
      <RoadmapVideo course={course.slug} />
      {/* Only what exists: a planned course has no season test to pick, and a season with no episode has none. */}
      {index >= 0 /* rule: planned-course-has-no-test-picker */ && (
        <>
          <h4>Which season are you on?</h4>
          <p className="win-sub">Pick it below. That season&apos;s test waits on the teacher&apos;s desk in the classroom.</p>
          <ul className="seasons" aria-label="Seasons">
            {course.seasons.map((s, i) =>
              s.episodes.length === 0 /* rule: picker-lists-published-seasons-only */ ? null : (
                <li key={s.slug}>
                  <button type="button" className="season-pick" aria-pressed={i === index} onClick={() => pick(i)}>
                    {`${s.title}, ${s.episodes.length} ${s.episodes.length === 1 ? 'episode' : 'episodes'}`}
                  </button>
                </li>
              ),
            )}
          </ul>
        </>
      )}
      <h4>Roadmap</h4>
      <p className="win-sub" role="status">
        {signInPrompt}
      </p>
      {deskFull && <p className="win-sub">Your desk holds eight folders. Take one off to add another.</p>}
      <ol className="roadmap" aria-label="Roadmap">
        {map.seasons.map((s) => (
          <li key={s.number} data-season={s.number}>
            <h5>{`Season ${s.number}: ${s.title}${s.room ? `, ${s.room}` : ''}`}</h5>
            {seasonComing(s) ? (
              <p className="win-sub">
                <em className="coming">Coming soon</em>
              </p>
            ) : (
              <ol className="episodes" aria-label={`Stops of ${s.title}`}>
                {s.stops.map((stop) => {
                  const n = `${s.number}.${stop.number}`
                  const slug = stop.episode
                  return (
                    <li key={stop.number} {...(slug ? { 'data-episode': slug } : {})}>
                      <strong>{`${n} ${stop.title}`}</strong>
                      <span className="lesson">{stop.lesson}</span>
                      {slug ? (
                        <ul className="parts">
                          {PAGES.map((p) => {
                            const part = p.part
                            const at = part ? progress[`${course.slug}/${slug}`]?.[FIELD[part]] : undefined
                            const info = part ? partInfo(part) : null
                            const folder: FolderPart | null = part === 'handout' || part === 'deck' ? part : null
                            const marked = folder !== null && isFolderBookmarked(notes, id, slug, folder)
                            return (
                              <li key={p.page}>
                                <Link to={pageUrl(found.school.slug, course.slug, slug, p.page)} aria-label={`${p.name}, ${n}`}>
                                  {p.name}
                                </Link>
                                {info && part && (
                                  at ? (
                                    <em className="done">
                                      <TickBox ticked />
                                      {`${info.done} ${localDate(at)}`}
                                    </em>
                                  ) : signedIn /* rule: no-mark-tick-while-signed-out */ ? (
                                    <button type="button" className="mark tick" disabled={!canMark} aria-label={`${info.mark}, ${n}`} onClick={() => mark(course.slug, slug, part).catch(() => {})}>
                                      <TickBox ticked={false} />
                                      Mark
                                    </button>
                                  ) : null
                                )}
                                {folder && (
                                  <button type="button" className="mark tick bookmark" aria-pressed={marked} disabled={!marked && deskFull} aria-label={`Bookmark ${p.name}, ${n}`} onClick={() => w.notes.update((d) => toggleFolder(d, id, slug, folder, listed))}>
                                    <TickBox ticked={marked} />
                                    Bookmark
                                  </button>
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
            )}
            {/* A season with a published episode has a test (docs/specs/practice-tests.md); a planned one has none, so no link. */}
            {seasonOf(s.number) && seasonOf(s.number)!.episodes.length > 0 /* rule: test-link-needs-a-published-season */ && (
              <p className="take-test">
                <Link to={testUrl(found.school.slug, course.slug, seasonOf(s.number)!.slug)} aria-label={`Take the season test, season ${s.number}`}>
                  Take the season test
                </Link>
              </p>
            )}
          </li>
        ))}
      </ol>
      {hasEpisodes(course) /* rule: final-link-needs-a-published-episode */ && (
        <p className="take-test take-final">
          <Link to={testUrl(found.school.slug, course.slug, null)}>Take the final exam</Link>
        </p>
      )}
    </div>
  )
}
