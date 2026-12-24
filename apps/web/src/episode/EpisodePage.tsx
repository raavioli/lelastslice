// An episode's lecture, practice, cheat sheet, flash cards, formulas or takeaways, at
// /course/:school/:course/:episode/:page (docs/specs/episode-pages.md). The
// Episode window loads this module on demand, so KaTeX stays out of the campus.
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Highlight } from '../design'
import { withNextStep } from '../loadFailure'
import { EpisodeLoading, NotFound } from '../pages'
import { useWindows } from '../windows/WindowsProvider'
import { fetchEpisode, pageUrl, videoUrls, type EpisodeContent, type PageId } from './api'
import { DeckPage } from './DeckPage'
import { FormulasPage } from './FormulasPage'
import { TakeawaysPage } from './TakeawaysPage'
import { EpisodeVideo } from './EpisodeVideo'
import { HandoutPage } from './HandoutPage'
import { BEATS, LecturePage } from './LecturePage'
import { useLectureMode } from './lectureMode'
import { beatOfHash } from './lecturePaging'
import { publishVideo, requestWatch } from './lectureVideo'
import { MarkPart } from './MarkPart'
import { PAGES, pageInfo } from './pageList'
import { PracticePage } from './PracticePage'
import './episode.css'

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ready'; e: EpisodeContent }

export function EpisodePage({ school, course, episode, part }: { school: string; course: string; episode: string; part: string }) {
  const location = useLocation()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [mode, setMode] = useLectureMode()
  // The empty place in the compact row where the lecture draws its Read switch (LecturePage, `slot`); held in state, and only while the lecture is read as pages (the one mode that draws into it), so the lecture draws again once it exists. In a scroll no state is set from the ref: a set in the commit is urgent work right after it (LLS-106, e2e/windows.spec.ts "F6 pressed before a closed window").
  const [slot, setSlot] = useState<HTMLElement | null>(null)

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

  // The lecture read as pages shows no video of its own: the Roadmap of the course plays it (docs/specs/episode-pages.md,
  // "Video first lecture"). Published only while this window shows the lecture of an episode with a video as pages.
  const video = load.state === 'ready' && part === 'lecture' && mode === 'pages' ? load.e.lecture.video : undefined
  useEffect(() => {
    if (!video || !title) return
    if (load.state !== 'ready') return
    // The address and the title of the same loaded episode, never the new props with the old title.
    publishVideo({ course: load.e.course.slug, episode: load.e.episode.slug, title, durationSeconds: video.durationSeconds })
    return () => publishVideo(null) // rule: video-published-only-while-shown
  }, [video?.durationSeconds, load.state === 'ready' ? load.e.course.slug : null, load.state === 'ready' ? load.e.episode.slug : null, title])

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
    // The one page that places itself: a lecture read by scrolling, opened from another page of the episode at an address that names a beat,
    // has already scrolled to that heading (LecturePage, rule scroll-mode-lands-on-the-shown-heading), which this must not undo.
    const placed = part === 'lecture' && mode === 'scroll' && beatOfHash(location.hash, BEATS.map(([, b]) => b)) !== null
    if (body && !placed) body.scrollTop = 0 // rule: changed-page-starts-at-top
    if (windows.frontNow() !== 'episode') return
    const at = document.activeElement
    if (at === document.body || n.closest('.win')?.contains(at)) n.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true }) // rule: changed-page-focuses-its-tab
  }, [shown])

  if (!info || load.state === 'missing') return <NotFound />
  if (load.state === 'loading') return <EpisodeLoading />
  if (load.state === 'error') {
    return (
      <p role="alert" className="status error">
        Could not load this episode: {withNextStep(load.message)}
      </p>
    )
  }
  const e = load.e
  const at = (p: PageId) => pageUrl(e.school.slug, e.course.slug, e.episode.slug, p)
  const home = { course: e.course.slug, episode: e.episode.slug }
  // The tab of the page shown keeps the address only while that address is this page's own: another front window (the Roadmap, the campus) may own it.
  const own = (p: PageId) => p === part && location.pathname.replace(/(.)\/$/, '$1') === at(p) // rule: active-tab-keeps-only-its-own-address
  // Three headers (docs/specs/episode-pages.md, "Compact header in Pages"): the lecture read by scrolling keeps the whole one; the
  // lecture read as pages is the title and one row of controls, its other elements moved onto page 1; every other page is the
  // title and the tabs, so its content starts high on a phone (LLS-163).
  const lectureNow = part === 'lecture'
  const compact = lectureNow && mode === 'pages' // rule: compact-row-in-pages-only
  const full = lectureNow && mode === 'scroll' // rule: full-header-in-scroll-only
  const crumbs = (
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
  )
  const season = `Season ${e.season.number}: ${e.season.title}. Episode ${e.episode.number}.`
  const kicker = <p className="kicker">{season}</p>
  const sheet = part === 'handout' // rule: handout-keeps-its-header-for-print
  const lesson = (
    <p className="lesson" id="episode-lesson">
      {e.episode.lesson}
    </p>
  )
  const summary = <p className="summary">{e.lecture.summary}</p>
  const needs =
    lectureNow && e.needs.length > 0 ? (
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
    ) : null
  // Built once: in the full header they sit where they always did; in the compact header they head page 1 of the lecture.
  const intro = compact ? (
    <>
      {crumbs}
      {kicker}
      {lesson}
      {summary}
      {needs}
    </>
  ) : undefined
  return (
    <div className={compact ? 'episode-page episode-page-compact' : 'episode-page'}>
      {full && crumbs}
      <header className={full ? 'episode-head' : compact ? 'episode-head episode-head-compact' : 'episode-head episode-head-short'}>
        {full && kicker}
        {sheet && <p className="kicker print-kicker">{season}</p>}
        <h1 {...(compact ? { title: e.episode.title } : {})}>
          <Highlight>{e.episode.title}</Highlight>
        </h1>
        {full && lesson}
        {full && summary}
        {/* The short header of the cheat sheet drops its season line, lesson and summary from the screen; the sheet on paper keeps them, the season line above the title (docs/specs/episode-pages.md, "The sheet on paper"). */}
        {sheet && (
          <div className="print-head">
            <p className="lesson">{e.episode.lesson}</p>
            <p className="summary">{e.lecture.summary}</p>
          </div>
        )}
      </header>
      {/* The tabs, the switch and the video button in one row, on every page and in both modes so no button is remounted when the mode changes (LLS-167). */}
      <div className={`head-row no-print${compact ? ' head-row-compact' : ''}`}>
        <nav ref={nav} className="part-nav no-print" aria-label="Episode pages">
          <ul>
            {PAGES.map((p) => (
              <li key={p.page}>
                {/* The tab of the page shown replaces its entry and keeps the # a turn wrote, so it adds no step to Back. */}
                <Link to={own(p.page) ? { pathname: at(p.page), search: location.search, hash: location.hash } : at(p.page)} replace={own(p.page)} aria-current={p.page === part ? 'page' : undefined}>
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {/* How the lecture is read: one beat to a page, or the whole of it in a scroll. One choice for the device. */}
        {part === 'lecture' /* rule: switch-on-lecture-only */ && (
          <div className="show-switch no-print" role="group" aria-label="Show as">
            {(['pages', 'scroll'] as const).map((m) => (
              <button key={m} type="button" className="read-pick" aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === 'pages' ? 'Pages' : 'Scroll'}
              </button>
            ))}
          </div>
        )}
        <div className="head-slot" ref={compact ? setSlot : undefined} />
        {part === 'lecture' && e.lecture.video && mode === 'pages' /* rule: pages-have-no-video-in-the-lecture */ && (
          <p className="watch-in-roadmap no-print">
            <button
              type="button"
              className="read-pick"
              aria-label="Watch the video in the Roadmap"
              onClick={() => {
                windows.open('course', { course: `${e.school.slug}/${e.course.slug}` })
                requestWatch()
              }}
            >
              Video
            </button>
          </p>
        )}
      </div>
      {/* A lecture with a video starts with it; what to read first and the notes follow. */}
      {part === 'lecture' && e.lecture.video && mode === 'scroll' && <EpisodeVideo title={e.episode.title} {...videoUrls(home)} durationSeconds={e.lecture.video.durationSeconds} />}
      {full && needs}
      {part === 'lecture' ? (
        <LecturePage lecture={e.lecture} figures={home} address={at('lecture')} practice={at('practice')} mode={mode} intro={intro} slot={compact ? slot : null} />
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
