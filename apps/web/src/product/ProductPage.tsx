// The product page: what the Pizza Center shows (docs/specs/product-page.md). One picture, a pizza shop's counter: what
// is ready sits behind the glass, the menu board says what is coming, a comment card waits by the till. Every count and
// every link comes from the catalogue, never from a typed number.
import { useEffect } from 'react'
import { Link } from 'react-router'
import { Highlight } from '../design'
import { PAGES, type PageId } from '../episode/pageList'
import { placeById } from '../iso/placeSpecs'
import { safeLocalStorage } from '../storage'
import { useWindows } from '../windows/WindowsProvider'
import avatar from './avatar.svg'
import { feedbackAddress, feedbackHref } from './feedback'
import { FEATURED_COURSE, liveCount, type Live } from './live'
import { MILESTONES } from './milestones'
import { SHOTS, SHOT_SIZE } from './shots'
import { WELCOME_KEY } from './welcome'
import './product.css'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type Card = { id: string; name: string; line: string; link: string; to: string; shot: string; alt: string }

function cards(live: Live): Card[] {
  // By page id: a page renamed or added in pageList.ts fails the typecheck here until it has its line.
  const LINES: Record<PageId, string> = {
    lecture: 'The story, on video where the episode has one, then the maths it was hiding, with drawn figures.',
    practice: 'Questions you answer and check on the spot, before the idea slips.',
    handout: 'One page that holds the whole episode. It prints.',
    deck: 'A deck to flip through, so you pull the idea out of your own head.',
    formulas: 'Each formula written beside the code that computes it.',
    takeaways: 'The few lines worth carrying out of the door.',
  }
  const home = `/course/${live.school}/${FEATURED_COURSE}`
  return [
    ...PAGES.map((p) => ({
      id: p.page,
      name: p.name,
      line: LINES[p.page],
      link: `Open the ${p.name}`,
      to: `${home}/${live.firstEpisode.slug}/${p.page}`,
      shot: SHOTS[p.page]!,
      alt: `The ${p.name} page of ${live.firstEpisode.title}, as it looks in the app.`,
    })),
    {
      id: 'test',
      name: 'Season test',
      line: 'When a season ends, one test across all its episodes, to find out what stuck.',
      link: 'Open the test',
      to: `${home}/seasons/${live.firstSeason.slug}/test`,
      shot: SHOTS['test']!,
      alt: `The practice test of ${live.firstSeason.title}, as it looks in the app.`,
    },
  ]
}

export function ProductPage() {
  const { catalogue, catalogueFailed } = useWindows()
  const blurb = placeById('pizza')!.blurb
  const live = catalogue ? liveCount(catalogue) : null
  const address = feedbackAddress()
  const all = live ? cards(live) : []
  const card = (c: Card) => (
    <li key={c.id} className="pp-card">
      <h4>{c.name}</h4>
      <p>{c.line}</p>
      <Link to={c.to}>
        <img className="pp-shot" src={c.shot} alt={c.alt} loading="lazy" width={SHOT_SIZE.width} height={SHOT_SIZE.height} />{' '}
        {c.link}
      </Link>
    </li>
  )
  // Whoever has seen this page needs no note pointing to it.
  useEffect(() => {
    safeLocalStorage().setItem(WELCOME_KEY, 'seen')
  }, [])

  return (
    <div className="product-page">
      <section aria-labelledby="pp-what">
        <img className="pp-avatar" src={avatar} alt="" width={400} height={400} />
        <h3 id="pp-what" className="win-heading">
          <Highlight>Le Last Slice</Highlight>
        </h3>
        <p>{blurb}</p>
        <p>
          A big pizza chain runs on more maths than most lecture halls teach. The app that says &quot;you liked the Margherita, try the Loaded&quot; is comparing two lists of numbers. The basket that offers garlic bread after you add a pizza is multiplying chances. We teach each idea from the spot in the business where it really happens, so you have a picture to hang it on long after the formula has gone cold.
        </p>
        <p>You are early. This is the pilot, and friends are the first through the door.</p>
        <p className="pp-sign-in">
          <strong>One thing before you look around: you cannot sign in yet.</strong> Signing in sends a link by mail, and the shop has no real mail yet. Everything on this page opens without an account.
        </p>
      </section>

      <section aria-labelledby="pp-counter">
        <h3 id="pp-counter" className="win-heading">
          <Highlight>On the counter today</Highlight>
        </h3>
        <p>
          Every episode is one story from the pizza business and the one idea that story runs on. You get it six ways, because nobody remembers a thing from a single bite.
          {live ? ` Each picture below is the real page. Press it and you are in ${live.courseTitle}.` : ''}
        </p>
        {live ? (
          <>
            <ul className="pp-cards">{all.slice(0, PAGES.length).map(card)}</ul>
            <p className="pp-note">These six are from &quot;{live.firstEpisode.title}&quot;.</p>
            <ul className="pp-cards">{all.slice(PAGES.length).map(card)}</ul>
          </>
        ) : null}
      </section>

      <section aria-labelledby="pp-live">
        <h3 id="pp-live" className="win-heading">
          <Highlight>Out of the oven</Highlight>
        </h3>
        {live ? (
          <>
            <p>
              {live.courseTitle} has {plural(live.episodes, 'episode')} out of the oven, in {plural(live.seasons, 'season')}, each with its {PAGES.length} pages and a practice test for the season.
            </p>
            <p>Counted from the menu just now, not typed by hand. More are baking.</p>
            <Link className="pp-go" to={`/course/${live.school}/${FEATURED_COURSE}`}>
              Go to {live.courseTitle}
            </Link>
          </>
        ) : (
          <p>{status(catalogue, catalogueFailed)}</p>
        )}
      </section>

      <section aria-labelledby="pp-going">
        <h3 id="pp-going" className="win-heading">
          <Highlight>Where the shop is going</Highlight>
        </h3>
        <p>A chain opens one shop, gets it right, then opens the next. Same plan here, in this order. No dates: a pizza is done when it is done.</p>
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
        <p>Every shop keeps a comment card by the till, and the good ones read them. This is ours. Tell us what confused you, what broke, what you liked and what you would send back to the kitchen.</p>
        {address ? (
          <>
            <a className="pp-mail" href={feedbackHref(address)}>
              Write to the kitchen
            </a>
            <p className="pp-note">It opens your own mail app. Nothing is sent from this page and you need no account. Or just tell the person who sent you the link.</p>
          </>
        ) : (
          <p className="pp-note">The comment card is not set up in this build.</p>
        )}
      </section>
    </div>
  )
}

/** The line that stands where the count would be: still loading, failed, or the course is not on the menu. */
function status(catalogue: unknown, failed: boolean): string {
  if (failed) return 'The menu would not load, so there is no count to show. Try again in a moment.'
  if (!catalogue) return 'Counting the menu...'
  return 'That course is not on the menu right now.'
}
