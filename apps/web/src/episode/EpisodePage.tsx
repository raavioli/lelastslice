// An episode's lecture, practice, cheat sheet, flash cards, formulas or takeaways, at
// /course/:school/:course/:episode/:page (docs/specs/episode-pages.md). The
// Episode window loads this module on demand, so KaTeX stays out of the campus.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { EpisodeLoading, NotFound } from '../pages'
import { useWindows } from '../windows/WindowsProvider'
import { fetchEpisode, pageUrl, videoUrls, type EpisodeContent, type PageId } from './api'
import { DeckPage } from './DeckPage'
import { FormulasPage } from './FormulasPage'
import { TakeawaysPage } from './TakeawaysPage'
import { EpisodeVideo } from './EpisodeVideo'
import { HandoutPage } from './HandoutPage'
import { LecturePage } from './LecturePage'
import { MarkPart } from './MarkPart'
import { PAGES, pageInfo } from './pageList'
import { PracticePage } from './PracticePage'
import './episode.css'

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ready'; e: EpisodeContent }

export function EpisodePage({ school, course, episode, part }: { school: string; course: string; episode: string; part: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    const ac = new AbortController()
    setLoad({ state: 'loading' })
    fetchEpisode(course, episode, ac.signal).then(
      (e) => !ac.signal.aborted && setLoad(e && e.school.slug === school ? { state: 'ready', e } : { state: 'missing' }),
      (err: unknown) => !ac.signal.aborted && setLoad({ state: 'error', message: err instanceof Error ? err.message : 'Unknown error' }),
    )
    return () => ac.abort()
  }, [school, course, episode])

  const info = pageInfo(part)
  const name = info?.name
  const title = load.state === 'ready' ? load.e.episode.title : null
  useEffect(() => {
    if (!title || !name) return
    const before = document.title
    document.title = `${name}: ${title}`
    return () => {
      document.title = before
    }
  }, [title, name])

  // Another page in this window (a tab, the lecture's "Practice check" link, a "Before this one" link, Back or
  // Forward; docs/specs/episode-pages.md, "Windows over the campus"). The window body is what scrolls, and it keeps
  // its offset when its content changes, so the new page starts at the top. Focus goes to the tab of the page now
  // shown: a tab that was pressed is that tab, and a link at the end of a page went with the page. Only when focus
  // was in this window or had dropped to the page, and the window is the front one; the window opening takes focus
  // itself (Window.tsx). The focus scrolls nothing, so the page behind the window never jumps.
  const windows = useWindows()
  const nav = useRef<HTMLElement>(null)
  const shown = load.state === 'ready' ? `${load.e.school.slug}/${load.e.course.slug}/${load.e.episode.slug}/${part}` : null
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (shown === null) return
    const was = last.current
    last.current = shown
    const n = nav.current
    if (was === null || was === shown || !n) return
    const body = n.closest('.win-body')
    if (body) body.scrollTop = 0 // rule: changed-page-starts-at-top
    if (windows.frontNow() !== 'episode') return
    const at = document.activeElement
    if (at === document.body || n.closest('.win')?.contains(at)) n.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true }) // rule: changed-page-focuses-its-tab
  }, [shown])

  if (!info || load.state === 'missing') return <NotFound />
  if (load.state === 'loading') return <EpisodeLoading />
  if (load.state === 'error') {
    return (
      <p role="alert" className="status error">
        Could not load this episode: {load.message}
      </p>
    )
  }
  const e = load.e
  const at = (p: PageId) => pageUrl(e.school.slug, e.course.slug, e.episode.slug, p)
  const home = { course: e.course.slug, episode: e.episode.slug }
  // The Lecture page keeps the whole header; every other page is the title and the tabs, so its content starts high on a phone.
  const full = part === 'lecture' // rule: full-header-on-lecture-only
  const sheet = !full && part === 'handout' // rule: handout-keeps-its-header-for-print
  return (
    <div className="episode-page">
      {full && (
      <nav className="crumbs no-print" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Campus</Link>
          </li>
          <li>
            <Link to={`/course/${encodeURIComponent(e.school.slug)}/${encodeURIComponent(e.course.slug)}`}>{e.course.title}</Link>
          </li>
          <li aria-current="page">{`Episode ${e.episode.number}`}</li>
        </ol>
      </nav>
      )}
      <header className={full ? 'episode-head' : 'episode-head episode-head-short'}>
        {(full || sheet) && <p className={full ? 'kicker' : 'kicker print-kicker'}>{`Season ${e.season.number}: ${e.season.title}. Episode ${e.episode.number}.`}</p>}
        <h1>
          <Highlight>{e.episode.title}</Highlight>
        </h1>
        {full && <p className="lesson" id="episode-lesson">{e.episode.lesson}</p>}
        {full && <p className="summary">{e.lecture.summary}</p>}
        {/* The short header of the cheat sheet drops its season line, lesson and summary from the screen; the sheet on paper keeps them, the season line above the title (docs/specs/episode-pages.md, "The sheet on paper"). */}
        {sheet && (
          <div className="print-head">
            <p className="lesson">{e.episode.lesson}</p>
            <p className="summary">{e.lecture.summary}</p>
          </div>
        )}
      </header>
      <nav ref={nav} className="part-nav no-print" aria-label="Episode pages">
        <ul>
          {PAGES.map((p) => (
            <li key={p.page}>
              <Link to={at(p.page)} aria-current={p.page === part ? 'page' : undefined}>
                {p.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* A lecture with a video starts with it; what to read first and the notes follow. */}
      {part === 'lecture' && e.lecture.video && <EpisodeVideo title={e.episode.title} {...videoUrls(home)} durationSeconds={e.lecture.video.durationSeconds} />}
      {part === 'lecture' && e.needs.length > 0 && (
        <section className="needs no-print" aria-labelledby="needs-title">
          <h2 id="needs-title">Before this one</h2>
          <p>You may want to read these first:</p>
          <ul>
            {e.needs.map((n) => (
              <li key={`${n.course.slug}/${n.episode.slug}`}>
                <Link to={pageUrl(n.school, n.course.slug, n.episode.slug, 'lecture')}>{n.episode.title}</Link>
                {n.course.slug !== e.course.slug && ` (${n.course.title})`}
              </li>
            ))}
          </ul>
        </section>
      )}
      {part === 'lecture' ? (
        <LecturePage lecture={e.lecture} figures={home} practice={at('practice')} />
      ) : part === 'practice' ? (
        <PracticePage questions={e.lecture.practiceCheck} school={e.school.slug} course={e.course.slug} season={e.season} />
      ) : part === 'handout' ? (
        <HandoutPage handout={e.handout} figures={home} />
      ) : part === 'formulas' ? (
        <FormulasPage lecture={e.lecture} figures={home} />
      ) : part === 'takeaways' ? (
        <TakeawaysPage lecture={e.lecture} />
      ) : (
        <DeckPage deck={e.deck} figures={home} />
      )}
      {/* Only a page with a part of progress has a mark; Practice, Formulas and Takeaways have none. */}
      {info.part && <MarkPart course={e.course.slug} episode={e.episode.slug} part={info.part} />}
    </div>
  )
}
