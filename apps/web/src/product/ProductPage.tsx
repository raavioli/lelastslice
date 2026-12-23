// The product page: what the Pizza Center shows (docs/specs/product-page.md). A landing page in six sections: what it
// is, what you get, the curriculum, how to start, what is coming, and the comment card. Every count and every link
// comes from the catalogue, never from a typed number.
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
import { SHOTS, SHOT_SIZE } from './shots'
import { WELCOME_KEY } from './welcome'
import './product.css'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type Card = { id: string; name: string; line: string; link: string; to: string; shot: string | null | undefined; alt: string }

function episodeCards(live: Live): Card[] {
  const home = `/course/${live.school}/${FEATURED_COURSE}`
  return PAGES.map((p) => ({
    id: p.page,
    name: p.name,
    line: EPISODE_LINES[p.page],
    link: `Open the ${p.name}`,
    to: `${home}/${live.firstEpisode.slug}/${p.page}`,
    shot: SHOTS[p.page],
    alt: `The ${p.name} page of ${live.firstEpisode.title}, as it looks in the app.`,
  }))
}

function aroundCards(live: Live): Card[] {
  return AROUND.map((a) => ({ id: a.id, name: a.name, line: a.line, link: a.link, to: a.to(live), shot: a.shot === null ? null : SHOTS[a.shot], alt: a.alt(live) }))
}

export function ProductPage() {
  const { catalogue, catalogueFailed, roadmaps } = useWindows()
  const blurb = placeById('pizza')!.blurb
  const live = catalogue ? liveCount(catalogue) : null
  const cur = catalogue ? curriculum(catalogue, roadmaps) : null
  const address = feedbackAddress()
  const card = (c: Card) => (
    <li key={c.id} className="pp-card">
      <h5>{c.name}</h5>
      <span className="pp-tag">Live</span>
      <p>{c.line}</p>
      <Link to={c.to}>
        {c.shot ? <img className="pp-shot" src={c.shot} alt={c.alt} loading="lazy" width={SHOT_SIZE.width} height={SHOT_SIZE.height} /> : null}{' '}
        {c.link}
      </Link>
    </li>
  )
  // Whoever has seen this page needs no pop up pointing to it.
  useEffect(() => {
    safeLocalStorage().setItem(WELCOME_KEY, 'seen')
  }, [])

  return (
    <div className="product-page">
      <section className="pp-hero" aria-labelledby="pp-what">
        <img className="pp-avatar" src={avatar} alt="" width={400} height={400} />
        <h3 id="pp-what" className="win-heading">
          <Highlight>Le Last Slice</Highlight>
        </h3>
        <p>{blurb}</p>
        <p className="pp-lead">Learn the maths behind AI, one pizza shop story at a time.</p>
        <p>
          Each lesson takes one idea, such as how an app decides which pizza to suggest next, and shows it happening in a real pizza chain before it shows the formula. The story gives you a picture to remember the maths by.
        </p>
        <p>It is for anyone who wants to understand how AI works and has not studied the maths. The first course asks for no earlier course.</p>
        {live && cur ? (
          <>
            <Link className="pp-go" to={startPath(live)}>
              Start the first lesson
            </Link>
            <ul className="pp-counts">
              <li>{plural(cur.courses, 'course')}.</li>
              <li>{plural(cur.episodes, 'episode')} live.</li>
              <li>{PAGES.length} ways to study each one.</li>
            </ul>
          </>
        ) : (
          <p>{status(catalogue, catalogueFailed)}</p>
        )}
        <p className="pp-note">This is an early pilot, open to friends first.</p>
      </section>

      <section aria-labelledby="pp-get">
        <h3 id="pp-get" className="win-heading">
          <Highlight>What you get</Highlight>
        </h3>
        {live ? (
          <>
            <h4 className="pp-sub">In every episode</h4>
            <p>
              An episode is one lesson. Each one comes as {PAGES.length} pages, side by side as tabs. Every picture below is the real page from &quot;{live.firstEpisode.title}&quot;. Press one to open it.
            </p>
            <ul className="pp-cards">{episodeCards(live).map(card)}</ul>
            <h4 className="pp-sub">Around the episodes</h4>
            <ul className="pp-cards">{aroundCards(live).map(card)}</ul>
          </>
        ) : (
          <p>An episode is one lesson.</p>
        )}
      </section>

      <section aria-labelledby="pp-curriculum">
        <h3 id="pp-curriculum" className="win-heading">
          <Highlight>The curriculum</Highlight>
        </h3>
        <p>
          A school holds courses. A course is split into seasons, and a season into episodes.
          {cur && cur.schools.length > 0 ? ' Everything below is read from the live catalogue, so it is always what you can open right now.' : ''}
        </p>
        {cur?.schools.map((school) => (
          <section key={school.slug} className="pp-school">
            <h4>{school.title}</h4>
            {school.courses.map((course) => (
              <article key={course.slug} className="pp-course">
                <h5>{course.title}</h5>
                <p>
                  {course.live === course.total ? `${plural(course.total, 'episode')}, all live.` : `${course.live} of ${course.total} episodes live.`} <Link to={course.to}>Open its Roadmap</Link>
                </p>
                {course.seasons.map((season, index) => (
                  <details key={season.number} open={course.featured && index === 0}>
                    <summary>
                      Season {season.number}: {season.title} ({season.live} of {season.total})
                    </summary>
                    <ol className="pp-stops">
                      {season.stops.map((stop) => (
                        <li key={stop.number}>
                          {stop.to !== null ? <Link to={stop.to}>{stop.title}</Link> : stop.title} <span className="pp-lesson">{stop.lesson}</span>{' '}
                          {stop.to !== null ? <span className="pp-tag">Live</span> : <span className="pp-tag pp-tag-coming">Coming</span>}
                        </li>
                      ))}
                    </ol>
                  </details>
                ))}
              </article>
            ))}
          </section>
        ))}
        <p className="pp-note">More seasons and more courses are being written. They appear here the moment they are published.</p>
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
          <strong>You do not need an account.</strong> Everything on this page opens without one. Sign in is closed during the pilot, because it works by sending a link by mail and the pilot has no mail service yet. Until it opens, the app does not save which episodes you have finished.
        </p>
      </section>

      <section aria-labelledby="pp-coming">
        <h3 id="pp-coming" className="win-heading">
          <Highlight>What is coming</Highlight>
        </h3>
        <p>In this order. No dates: a pizza is done when it is done.</p>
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
        <p>
          This is a pilot, so your comments decide what gets fixed first. Tell us what confused you, what broke and what you liked. Every pizza shop keeps a comment card by the till; this is ours.
        </p>
        {address ? (
          <>
            <a className="pp-mail" href={feedbackHref(address)}>
              Write to the kitchen
            </a>
            <p className="pp-note">It opens your own mail app. Nothing is sent from this page and you need no account. Or tell the person who sent you the link.</p>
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
  return 'That course is not available right now.'
}
