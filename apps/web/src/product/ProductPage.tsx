// The product page: what the Pizza Center shows (docs/specs/product-page.md). A landing page in six sections: what it
// is, the university, what is inside every lesson, how to start, what is coming, and the comment card. Every count and
// every link comes from the catalogue or the plan, never from a typed number.
import { useEffect } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { PAGES } from '../episode/pageList'
import { placeById } from '../iso/placeSpecs'
import { safeLocalStorage } from '../storage'
import { useWindows } from '../windows/WindowsProvider'
import avatar from './avatar.svg'
import { curriculum } from './curriculum'
import { AROUND, EPISODE_LINES } from './features'
import { feedbackAddress, feedbackHref } from './feedback'
import { liveCount, startPath, FEATURED_COURSE, type Live } from './live'
import { MILESTONES } from './milestones'
import { PLAN, STARTED } from './plan'
import { planView, type SchoolBlock, type Tile as TileView, type TileState } from './planView'
import { SHOTS, SHOT_SIZE } from './shots'
import { WELCOME_KEY } from './welcome'
import './product.css'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type LessonItem = { id: string; name: string; line: string; to: string; shot: string; alt: string }

function lessonItems(live: Live): LessonItem[] {
  const home = `/course/${live.school}/${FEATURED_COURSE}`
  return PAGES.map((p) => ({
    id: p.page,
    name: p.name,
    line: EPISODE_LINES[p.page],
    to: `${home}/${live.firstEpisode.slug}/${p.page}`,
    shot: SHOTS[p.page] ?? '',
    alt: `The ${p.name} page of ${live.firstEpisode.title}, as it looks in the app.`,
  }))
}

const GET_TITLE = 'Inside every lesson' // rule: heading-order
const COMING_INTRO = 'In this order. No dates: a pizza is done when it is done.' // rule: section-word-budget
const SIGN_IN = 'Sign in is closed during the pilot, so the app does not save your progress yet.' // rule: sign-in-note-words

const opensFirst = (block: SchoolBlock) => block.tiles.some((t) => t.state === 'live') // rule: school-open-only-with-live

const LEGEND_NOTE = 'Planned means not written yet. Names may change before a course opens.' // rule: no-soon-word

const STATE_WORD: Record<TileState, string> = { live: 'Live', started: 'Being written', planned: 'Planned' }
const raise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "Mathematics courses: 1 live, 8 planned": a zero is left out. */
function summaryOf(block: SchoolBlock): string {
  const n = (state: TileState) => block.tiles.filter((t) => t.state === state).length
  const parts = [`${n('live')} live`, `${n('started')} being written`, `${n('planned')} planned`].filter((p) => !p.startsWith('0 ')) // rule: summary-names-being-written
  return `${block.title} courses: ${parts.join(', ')}`
}

function Tile({ tile }: { tile: TileView }) {
  const episodes = tile.live === tile.total ? `${plural(tile.total, 'episode')} live` : `${tile.live} of ${plural(tile.total, 'episode')} live`
  const name = tile.to !== null ? <Link to={tile.to}>{tile.title}</Link> : <span className="pp-course-title">{tile.title}</span> // rule: planned-tile-not-pressable
  const code = tile.code ? <span className="pp-code">{tile.code}</span> : null
  const tag = <span className={`pp-tag pp-tag-${tile.state}`}>{STATE_WORD[tile.state]}</span>
  const count = tile.state === 'live' ? <span className="pp-eps">{episodes}</span> : null
  const item = <li className={`pp-tile pp-tile-${tile.state}`}>{code}{name}{tag}{count}</li> // rule: planned-tile-li-not-pressable
  return item
}

export function ProductPage() {
  const { catalogue, catalogueFailed, roadmaps } = useWindows()
  const live = catalogue ? liveCount(catalogue) : null
  const cur = catalogue ? curriculum(catalogue, roadmaps) : null
  const blocks = cur ? planView(PLAN, STARTED, cur) : null
  const address = feedbackAddress()
  const lead = placeById('pizza')?.blurb // rule: pizza-lead-is-place-blurb
  // Whoever has seen this page needs no pop up pointing to it.
  useEffect(() => {
    safeLocalStorage().setItem(WELCOME_KEY, 'seen')
  }, [])
  const planCourses = PLAN.flatMap((s) => s.courses).length
  // Open means a course with an episode to open, the same rule as the tiles (planView): not every course the curriculum lists.
  const openTiles = blocks ? blocks.flatMap((b) => b.tiles).filter((t) => t.state === 'live') : []
  const countOpen = `Open now: ${plural(openTiles.length, 'course')}, ${plural(openTiles.reduce((n, t) => n + t.live, 0), 'episode')}.` // rule: hero-open-count-derived
  const countOfPlan = `The plan: ${plural(planCourses, 'course')} in ${plural(PLAN.length, 'school')}.` // rule: hero-plan-count-derived

  return (
    <div className="product-page">
      <section className="pp-hero" aria-labelledby="pp-what">
        <div className="pp-title">
          <img className="pp-avatar" src={avatar} alt="" width={400} height={400} />
          <h3 id="pp-what" className="win-heading">
            <Highlight>Le Last Slice</Highlight>
          </h3>
        </div>
        <p className="pp-lead">{lead}</p>
        <p className="pp-how">Each lesson shows one idea at work in a pizza chain, then writes it out, then lets you practise.</p>
        {live && cur ? (
          <>
            <ul className="pp-counts">
              <li>{countOpen}</li>
              <li>{countOfPlan}</li>
            </ul>
            <Link className="pp-go" to={startPath(live)}>
              Start the first lesson
            </Link>
          </>
        ) : (
          <p>{status(catalogue, catalogueFailed)}</p>
        )}
        <p className="pp-note">An early pilot, open to friends first. No account needed.</p>
      </section>

      <section aria-labelledby="pp-plan">
        <h3 id="pp-plan" className="win-heading">
          <Highlight>The university</Highlight>
        </h3>
        {blocks ? (
          <>
            <p className="pp-legend">
              {(['live', 'started', 'planned'] as TileState[]).map((state) => (
                <span key={state}>
                  <span className={`pp-mark pp-mark-${state}`} aria-hidden="true" /> {STATE_WORD[state]}
                </span>
              ))}
            </p>
            <p className="pp-note">{LEGEND_NOTE}</p>
            {blocks.map((block) => (
              <section key={block.key} className="pp-school">
                <h4>{block.title}</h4>
                {block.purpose ? <p className="pp-purpose">{raise(block.purpose)}</p> : null}
                <details open={opensFirst(block)}>
                  <summary>
                    <span className="pp-summary">
                      <span className="pp-strip" aria-hidden="true">
                        {block.tiles.map((t) => (
                          <span key={t.key} className={`pp-mark pp-mark-${t.state}`} />
                        ))}
                      </span>
                      <span>{summaryOf(block)}</span>
                    </span>
                  </summary>
                  <ul className="pp-tiles">
                    {block.tiles.map((t) => (
                      <Tile key={t.key} tile={t} />
                    ))}
                  </ul>
                </details>
              </section>
            ))}
          </>
        ) : (
          <p>{status(catalogue, catalogueFailed)}</p>
        )}
      </section>

      <section aria-labelledby="pp-get">
        <h3 id="pp-get" className="win-heading">
          <Highlight>{GET_TITLE}</Highlight>
        </h3>
        <p>{`A lesson is one episode. Each comes as ${PAGES.length} pages.`}</p>
        {live ? (
          <>
            <ul className="pp-lessons">
              {lessonItems(live).map((item) => (
                <li key={item.id}>
                  <Link to={item.to}>
                    <img className="pp-shot" src={item.shot} alt={item.alt} loading="lazy" width={SHOT_SIZE.width} height={SHOT_SIZE.height} />
                  </Link>
                  <span className="pp-lesson-name">{item.name}</span>
                  <span className="pp-lesson-line">{item.line}</span>
                </li>
              ))}
            </ul>
            <p className="pp-also">
              Also:{' '}
              {AROUND.map((a, i) => (
                <span key={a.id}>
                  <Link to={a.to(live)}>{a.name}</Link>
                  {i < AROUND.length - 1 ? ', ' : '.'}
                </span>
              ))}
            </p>
          </>
        ) : null}
      </section>

      <section aria-labelledby="pp-start">
        <h3 id="pp-start" className="win-heading">
          <Highlight>How to start</Highlight>
        </h3>
        {live ? (
          <>
            <ol className="pp-steps">
              <li>Press Start. It opens the first lesson, &quot;{live.firstEpisode.title}&quot;.</li>
              <li>Watch or read the Lecture, then try the Practice tab beside it.</li>
              <li>When you have done a season, take its test.</li>
            </ol>
            <Link className="pp-go" to={startPath(live)}>
              Start the first lesson
            </Link>
          </>
        ) : null}
        <p className="pp-sign-in">
          <strong>You do not need an account.</strong> {SIGN_IN}
        </p>
      </section>

      <section aria-labelledby="pp-coming">
        <h3 id="pp-coming" className="win-heading">
          <Highlight>What is coming</Highlight>
        </h3>
        <p>{COMING_INTRO}</p>
        <ol className="pp-milestones" aria-label="Milestones">
          {MILESTONES.map((m) => (
            <li key={m.id}>
              <strong>{m.name}.</strong> {m.line}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pp-card">
        <h3 id="pp-card" className="win-heading">
          <Highlight>Tell us what you think</Highlight>
        </h3>
        <p>This is a pilot, so your comments decide what gets fixed first. Every pizza shop keeps a comment card by the till; this is ours.</p>
        {address ? (
          <>
            <a className="pp-mail" href={feedbackHref(address)}>
              Write to the kitchen
            </a>
            <p className="pp-note">It opens your own mail app. Nothing is sent from this page.</p>
          </>
        ) : (
          <p className="pp-note">The comment card is not set up in this build.</p>
        )}
      </section>
    </div>
  )
}

/** The line that stands where the Start link would be: still loading, failed, or the course is not available. */
function status(catalogue: unknown, failed: boolean): string {
  if (failed) return 'The courses would not load. Try again in a moment.'
  if (!catalogue) return 'Loading the courses...'
  return 'The first lesson is not available right now.'
}
