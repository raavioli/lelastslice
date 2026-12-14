// An episode's lecture, cheat sheet or flash cards, at
// /course/:school/:course/:episode/:part (docs/specs/episode-pages.md). The
// Episode window loads this module on demand, so KaTeX stays out of the campus.
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { EpisodeLoading, NotFound } from '../pages'
import { PARTS } from '../progress/parts'
import { fetchEpisode, pageUrl, videoUrls, type EpisodeContent, type Part } from './api'
import { DeckPage } from './DeckPage'
import { EpisodeVideo } from './EpisodeVideo'
import { HandoutPage } from './HandoutPage'
import { LecturePage } from './LecturePage'
import { MarkPart } from './MarkPart'
import './episode.css'

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ready'; e: EpisodeContent }

const isPart = (p: string | undefined): p is Part => PARTS.some((x) => x.part === p)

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

  const name = PARTS.find((p) => p.part === part)?.name
  const title = load.state === 'ready' ? load.e.episode.title : null
  useEffect(() => {
    if (!title || !name) return
    const before = document.title
    document.title = `${name}: ${title}`
    return () => {
      document.title = before
    }
  }, [title, name])

  if (!isPart(part) || load.state === 'missing') return <NotFound />
  if (load.state === 'loading') return <EpisodeLoading />
  if (load.state === 'error') {
    return (
      <p role="alert" className="status error">
        Could not load this episode: {load.message}
      </p>
    )
  }
  const e = load.e
  const at = (p: Part) => pageUrl(e.school.slug, e.course.slug, e.episode.slug, p)
  const home = { course: e.course.slug, episode: e.episode.slug }
  return (
    <div className="episode-page">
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
      <header className="episode-head">
        <p className="kicker">{`Season ${e.season.number}: ${e.season.title}. Episode ${e.episode.number}.`}</p>
        <h1>
          <Highlight>{e.episode.title}</Highlight>
        </h1>
        <p className="lesson" id="episode-lesson">{`Lesson: ${e.episode.lesson}`}</p>
        <p className="summary">{e.lecture.summary}</p>
      </header>
      <nav className="part-nav no-print" aria-label="Episode pages">
        <ul>
          {PARTS.map((p) => (
            <li key={p.part}>
              <Link to={at(p.part)} aria-current={p.part === part ? 'page' : undefined}>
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
      {part === 'lecture' ? <LecturePage lecture={e.lecture} figures={home} /> : part === 'handout' ? <HandoutPage handout={e.handout} figures={home} /> : <DeckPage deck={e.deck} figures={home} />}
      <MarkPart course={e.course.slug} episode={e.episode.slug} part={part} />
    </div>
  )
}
