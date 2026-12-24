import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../routes'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import { takeawaysOf } from '@lelastslice/course-format/notes'
import type { EpisodeContent } from './api'
import { shuffled } from './check'
import { LECTURE_KEY, resetLectureMode } from './lectureMode'
import { publishedVideo, publishVideo, subscribeVideo } from './lectureVideo'
import { realEpisode } from './realEpisodes'

// The pages open in the Episode window over the campus (docs/specs/episode-pages.md), so the campus mounts too;
// its catalogue request is refused here, so it only says it could not load.
campusTestBudget()

// The Episode window loads its page on demand; the first load (KaTeX through the transform) can outlast
// a find under load, so it is loaded once here, before any test opens the window.
beforeAll(() => import('./EpisodePage'), 60_000)

const LOGS = '/course/mathematics/essential-maths/logs-turn-products-into-sums'
// Counts come from the course files, so a new card or step changes no test.
const logs = realEpisode('essential-maths', 'logs-turn-products-into-sums')!
const N = logs.deck.cards.length
const ORDER_AT = logs.deck.cards.findIndex((c) => c.kind === 'order')
const SAMPLE_N = realEpisode('sample', 'episode-1')!.deck.cards.length
const FLOAT_STEPS = realEpisode('essential-maths', 'floating-point-and-quantization')!.handout.mechanism.steps.length
const FLOAT = '/course/mathematics/essential-maths/floating-point-and-quantization'
const SAMPLE = '/course/sample-school/sample'

let router: ReturnType<typeof createMemoryRouter>
let requests: string[]

/** The app at `path`, with the real episodes served as the server serves them; `edit` changes one before it is served. */
function boot(path: string, o: { edit?: (e: EpisodeContent) => void; status?: number; signedIn?: boolean } = {}) {
  requests = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      const m = /^\/api\/courses\/([^/]+)\/episodes\/([^/]+)$/.exec(url)
      if (m) {
        if (o.status) return new Response(null, { status: o.status })
        const e = realEpisode(decodeURIComponent(m[1]!), decodeURIComponent(m[2]!))
        if (!e) return new Response(JSON.stringify({ error: 'episode' }), { status: 404 })
        const copy = structuredClone(e)
        o.edit?.(copy)
        return new Response(JSON.stringify(copy), { status: 200 })
      }
      // Signed in, with every sync answered 503, so a mark stays pending on the device.
      if (o.signedIn && url === '/api/me') return new Response(JSON.stringify({ id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }), { status: 200 })
      if (o.signedIn && url.startsWith('/api/sync/')) return new Response(null, { status: 503 })
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
  router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}

beforeEach(async () => {
  localStorage.clear()
  await Dexie.delete('lls-progress')
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const title = () => screen.findByRole('heading', { level: 1, name: 'The Order Book That Ran Out of Zeros' })
// The page's own headings: the window's title bar is a heading too.
const h2s = () => within(document.querySelector<HTMLElement>('.episode-page')!).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

describe('the episode header', () => {
  it('is whole on the Lecture page: crumbs, kicker, title, lesson and summary', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument()
    expect(screen.getByText('Season 1: The Pantry Scales. Episode 1.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'The Order Book That Ran Out of Zeros' })).toBeInTheDocument()
    expect(document.querySelector('.episode-head .lesson')).not.toBeNull()
    expect(document.querySelector('.episode-head .summary')).not.toBeNull()
  })

  it.each(['practice', 'handout', 'deck', 'formulas', 'takeaways'])('is only the title and the tabs on the %s page', async (page) => {
    boot(`${LOGS}/${page}`)
    await title()
    expect(screen.getByRole('heading', { level: 1, name: 'The Order Book That Ran Out of Zeros' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Episode pages' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull() // rule: full-header-in-scroll-only
    expect(document.querySelector('.episode-head .kicker:not(.print-kicker)')).toBeNull() // the print-only season line of the handout is not on the screen
    expect(document.querySelector('.episode-head .lesson:not(.print-head .lesson)')).toBeNull()
    expect(document.querySelector('.episode-head .summary:not(.print-head .summary)')).toBeNull()
  })
})

describe('the header lines of the cheat sheet that only print', () => {
  it('puts the season line above the title and the lesson and summary below it, in the header of the handout page and no other page', async () => {
    boot(`${LOGS}/handout`)
    await title()
    const header = document.querySelector('.episode-head')!
    const [kicker, h1, head] = [header.querySelector('.print-kicker'), header.querySelector('h1')!, header.querySelector('.print-head')]
    expect(kicker, 'the season line').not.toBeNull() // rule: handout-keeps-its-header-for-print
    expect(head, 'the lesson and the summary').not.toBeNull()
    expect(kicker!.textContent).toMatch(/^Season 1: .+\. Episode \d+\.$/)
    expect(head!.querySelector('.lesson')?.textContent).toBe(logs.episode.lesson)
    expect(head!.querySelector('.summary')?.textContent).toBe(logs.lecture.summary)
    // On paper the season line comes first, then the title, then the lesson (rule: print-kicker-above-the-title).
    expect(kicker!.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING, 'the season line before the title').toBeTruthy()
    expect(h1.compareDocumentPosition(head!) & Node.DOCUMENT_POSITION_FOLLOWING, 'the lesson after the title').toBeTruthy()
    cleanup()
    for (const page of ['lecture', 'practice', 'deck', 'formulas', 'takeaways']) {
      boot(`${LOGS}/${page}`)
      await title()
      expect(document.querySelector('.print-head'), page).toBeNull()
      expect(document.querySelector('.print-kicker'), page).toBeNull()
      cleanup()
    }
    // The lecture read as pages has the third header layout; it prints no cheat sheet header either.
    storeMode('pages')
    resetLectureMode()
    boot(`${LOGS}/lecture`)
    await title()
    expect(document.querySelector('header.episode-head-compact'), 'the compact header').not.toBeNull()
    expect(document.querySelector('.print-head'), 'lecture as pages').toBeNull()
    expect(document.querySelector('.print-kicker'), 'lecture as pages').toBeNull()
    cleanup()
    resetLectureMode()
  })
})

describe('every episode page', () => {
  it('asks the server for its episode and shows where it sits, with links back and between the pages', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(requests).toContain('/api/courses/essential-maths/episodes/logs-turn-products-into-sums')
    expect(screen.getByText('Season 1: The Pantry Scales. Episode 1.')).toBeInTheDocument()
    expect(screen.getByText('Logarithms turn products into sums')).toBeInTheDocument()
    expect(screen.queryByText(/^Lesson:/)).toBeNull()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Campus' })).toHaveAttribute('href', '/')
    expect(within(crumbs).getByRole('link', { name: 'Essential Maths and Stats' })).toHaveAttribute('href', '/course/mathematics/essential-maths')
    const pages = screen.getByRole('navigation', { name: 'Episode pages' })
    expect(within(pages).getAllByRole('link').map((a) => a.textContent)).toEqual(['Lecture', 'Practice', 'Cheat sheet', 'Flash cards', 'Formulas', 'Takeaways'])
    expect(within(pages).getByRole('link', { name: 'Lecture' })).toHaveAttribute('aria-current', 'page')
    expect(within(pages).getByRole('link', { name: 'Practice' })).toHaveAttribute('href', `${LOGS}/practice`)
    expect(within(pages).getByRole('link', { name: 'Cheat sheet' })).toHaveAttribute('href', `${LOGS}/handout`)
    expect(within(pages).getByRole('link', { name: 'Flash cards' })).toHaveAttribute('href', `${LOGS}/deck`)
    expect(within(pages).getByRole('link', { name: 'Formulas' })).toHaveAttribute('href', `${LOGS}/formulas`)
    expect(within(pages).getByRole('link', { name: 'Takeaways' })).toHaveAttribute('href', `${LOGS}/takeaways`)
    // The title follows in an effect after the commit that shows the heading.
    await waitFor(() => expect(document.title).toBe('Lecture: The Order Book That Ran Out of Zeros'))
  })

  it('moves between the pages with the episode nav', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Flash cards' }))
    expect(await screen.findByRole('group', { name: new RegExp(`^Card 1 of ${N}`) })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`${LOGS}/deck`)
  })

  it('is the not on the menu page for an unknown episode, a school that is not the course\'s, or an unknown page', async () => {
    for (const path of [`/course/mathematics/essential-maths/nope/lecture`, `/course/sample-school/essential-maths/logs-turn-products-into-sums/lecture`, `${LOGS}/quiz`]) {
      const { unmount } = boot(path)
      expect(await screen.findByRole('heading', { name: /not on the menu/i }), path).toBeInTheDocument()
      unmount()
    }
  })

  it('says so when the server fails', async () => {
    boot(`${LOGS}/handout`, { status: 500 })
    // Inside the Episode window; the campus behind it has its own alert, for its refused catalogue.
    const w = await screen.findByRole('dialog', { name: 'Cheat sheet' })
    expect(await within(w).findByRole('alert')).toHaveTextContent('Could not load this episode: Episode request failed with status 500. Check your connection, then reload the page.')
  })

  it('links the episodes a lecture needs first', async () => {
    boot(`${SAMPLE}/episode-2/lecture`)
    const needs = await screen.findByRole('region', { name: 'Before this one' })
    expect(within(needs).getByRole('link', { name: 'Episode 1' })).toHaveAttribute('href', `${SAMPLE}/episode-1/lecture`)
  })
})

describe('the lecture page', () => {
  it('shows the six beats in order, and no practice check of its own', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(h2s()).toEqual(['Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next'])
    expect(screen.getByText(/A chance built from 400 small chances/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Practice check' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Check' })).toBeNull()
  })

  it('links its practice check where the check sat: after the beats, before the mark, with the number of questions', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const link = screen.getByRole('link', { name: `Practice check: ${logs.lecture.practiceCheck.length} questions` })
    expect(link).toHaveAttribute('href', `${LOGS}/practice`)
    expect(before(screen.getByRole('region', { name: 'Next' }), link)).toBe(true)
    expect(before(link, await screen.findByRole('button', { name: 'Mark lecture finished' }))).toBe(true)
  })

  it('says 1 question when the check holds one', async () => {
    expect(realEpisode('sample', 'episode-2')!.lecture.practiceCheck).toHaveLength(1)
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    expect(screen.getByRole('link', { name: 'Practice check: 1 question' })).toHaveAttribute('href', `${SAMPLE}/episode-2/practice`)
  })

  it('reads side by side on a laptop: every beat has its story and its notes', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(screen.getByRole('button', { name: 'Side by side' })).toHaveAttribute('aria-pressed', 'true')
    const next = screen.getByRole('region', { name: 'Next' })
    expect(within(next).getByRole('heading', { name: 'Story' })).toBeInTheDocument()
    expect(within(next).getByText(/the pantry scale reads a pinch of salt/)).toBeInTheDocument()
    expect(within(next).getByText(/on how a computer stores a number at all/)).toBeInTheDocument()
  })

  it('switches to one track at a time', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Notes' }))
    expect(screen.getByRole('button', { name: 'Notes' })).toHaveAttribute('aria-pressed', 'true')
    const next = screen.getByRole('region', { name: 'Next' })
    expect(within(next).queryByText(/the pantry scale reads a pinch of salt/)).toBeNull()
    expect(within(next).getByText(/on how a computer stores a number at all/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Story' }))
    expect(within(next).getByText(/the pantry scale reads a pinch of salt/)).toBeInTheDocument()
    expect(within(next).queryByText(/on how a computer stores a number at all/)).toBeNull()
  })

  it('in a window narrower than side by side needs, whatever the screen, shows the story first and offers no side by side', async () => {
    // Whatever the screen, the lecture itself, in its window, is 760 px.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 760, bottom: 760, width: 760, height: 760, toJSON() {} } as DOMRect)
    boot(`${LOGS}/lecture`)
    await title()
    expect(screen.queryByRole('button', { name: 'Side by side' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Story' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the worked example with its problem, steps and answer', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const ex = screen.getByRole('region', { name: 'Worked example' })
    expect(within(ex).getByText(/A short order of three toppings/)).toBeInTheDocument()
    expect(within(ex).getAllByRole('listitem')).toHaveLength(logs.lecture.notes.whatThisReallyIs.workedExample.steps.length)
    expect(within(ex).getByText(/About -4.605 both ways/)).toBeInTheDocument()
  })

  it('renders the formula from TeX with KaTeX, keeping MathML for screen readers', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const beat = screen.getByRole('region', { name: 'Formula beside code' })
    expect(beat.querySelector('.katex-display')).not.toBeNull()
    expect(beat.querySelector('math annotation')?.textContent).toBe('\\ln \\prod_{i=1}^{n} p_i = \\sum_{i=1}^{n} \\ln p_i')
  })

  it('copies a code listing with its button', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    boot(`${LOGS}/lecture`)
    await title()
    const beat = screen.getByRole('region', { name: 'Formula beside code' })
    await user.click(within(beat).getByRole('button', { name: 'Copy code' }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('chances = [0.1] * 400'))
    expect(within(beat).getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })
})

const VIDEO = { file: 'sample/episode-2.mp4', captions: 'video/captions.vtt', poster: 'video/poster.png', durationSeconds: 433 }
const VIDEO_API = '/api/courses/sample/episodes/episode-2/video'
/** The sample course's episode 2, which has a needs link, given a video. */
const withVideo = (e: EpisodeContent) => {
  if (e.episode.slug === 'episode-2') e.lecture.video = { ...VIDEO }
}
const bootVideo = async (o: { signedIn?: boolean } = {}) => {
  const view = boot(`${SAMPLE}/episode-2/lecture`, { edit: withVideo, ...o })
  await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
  return view
}
const video = () => document.querySelector<HTMLVideoElement>('.episode-page video')!
/** True when `a` comes before `b` in the page. */
const before = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

describe('the lecture page of an episode with a video', () => {
  it('starts with the video: native controls, the poster, nothing playing by itself, and its length in words', async () => {
    await bootVideo()
    const v = screen.getByLabelText('Video: Episode 2')
    expect(v).toBe(video())
    expect(v).toHaveAttribute('src', VIDEO_API)
    expect(v).toHaveAttribute('poster', `${VIDEO_API}/poster`)
    expect(v).toHaveAttribute('controls')
    expect(v).toHaveAttribute('preload', 'metadata')
    expect(v).toHaveAttribute('playsinline')
    for (const off of ['autoplay', 'loop', 'muted']) expect(v, off).not.toHaveAttribute(off)
    expect(screen.getByRole('figure', { name: 'Video, 7 min 13 s' })).toContainElement(v)
  })

  it('leaves the browser its own picture in picture and its own controls', async () => {
    await bootVideo()
    for (const off of ['disablepictureinpicture', 'controlslist', 'disableremoteplayback']) expect(video(), off).not.toHaveAttribute(off)
  })

  it('has one captions track, in English', async () => {
    await bootVideo()
    const tracks = video().querySelectorAll('track')
    expect(tracks).toHaveLength(1)
    expect(tracks[0]).toHaveAttribute('kind', 'captions')
    expect(tracks[0]).toHaveAttribute('srclang', 'en')
    expect(tracks[0]).toHaveAttribute('label', 'English')
    expect(tracks[0]).toHaveAttribute('src', `${VIDEO_API}/captions`)
  })

  it('shows the captions by default', async () => {
    await bootVideo()
    expect(video().querySelector('track[kind="captions"]')).toHaveAttribute('default')
  })

  it('has no transcript: no region or heading of that name, no list of cues, and the page reads no captions file itself', async () => {
    await bootVideo()
    // Long enough for a captions request to have been made, had the page made one.
    await new Promise((done) => setTimeout(done, 50))
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull()
    expect(screen.queryByRole('heading', { name: /transcript/i })).toBeNull()
    expect(screen.queryByText(/transcript/i)).toBeNull()
    expect(document.querySelector('.episode-video')!.querySelectorAll('ol, li, time')).toHaveLength(0)
    expect(requests.filter((u) => u.endsWith('/captions'))).toEqual([])
  })

  it('puts the video, Before this one and the notes in that order, with no story and no Read switch', async () => {
    await bootVideo()
    const needs = screen.getByRole('region', { name: 'Before this one' })
    const trick = screen.getByRole('region', { name: 'The trick' })
    expect(before(video(), needs)).toBe(true)
    expect(before(needs, trick)).toBe(true)
    expect(screen.queryByRole('group', { name: 'Read' })).toBeNull()
    expect(document.querySelectorAll('.track-story')).toHaveLength(0)
    expect(document.querySelectorAll('.track-notes')).toHaveLength(6)
    expect(screen.queryByRole('heading', { name: 'Story' })).toBeNull()
    expect(within(screen.getByRole('region', { name: 'What this really is' })).getByText('Sample note: the one step.')).toBeInTheDocument()
    expect(h2s()).toEqual(['Before this one', 'Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next'])
    expect(before(trick, screen.getByRole('link', { name: /^Practice check: \d+ questions?$/ }))).toBe(true)
  })

  it('keeps each beat\'s story figures with that beat\'s notes, with their alt text and captions, and none of the story prose', async () => {
    await bootVideo()
    const trick = screen.getByRole('region', { name: 'The trick' })
    const img = within(trick).getByRole('img', { name: 'Sample figure: a long red arrow and a short green arrow leave one corner at the same angle.' })
    expect(img).toHaveAttribute('src', '/api/courses/sample/episodes/episode-2/figures/two-arrows.svg')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img.closest('.track-notes')).not.toBeNull()
    expect(within(trick).getByRole('figure', { name: 'Sample caption: two arrows, one direction.' })).toContainElement(img)
    // The scene the figure came from is not read out: the video tells it.
    expect(screen.queryByText('Sample scene: the kitchen move.')).toBeNull()
    expect(document.querySelectorAll('.scene')).toHaveLength(0)
    // The beat's own notes stay, before the figures, and a beat with no story figure gains nothing.
    expect(before(within(trick).getByText(realEpisode('sample', 'episode-2')!.lecture.notes.theTrick.text), img)).toBe(true)
    expect(document.querySelectorAll('.story-figures')).toHaveLength(1)
  })

  it('shows every story figure of the real vectors lecture, each in its own beat', async () => {
    const vectors = realEpisode('math-101', 'vectors')!
    boot('/course/mathematics/math-101/vectors/lecture')
    await screen.findByRole('heading', { level: 1, name: vectors.episode.title })
    for (const [beat, name] of [['coldOpen', 'Cold open'], ['theTrick', 'The trick'], ['whatThisReallyIs', 'What this really is'], ['formulaBesideCode', 'Formula beside code'], ['theCatch', 'The catch'], ['next', 'Next']] as const) {
      const figures = vectors.lecture.story[beat].flatMap((s) => (s.figure ? [s.figure] : []))
      const shown = screen.getByRole('region', { name }).querySelectorAll('.story-figures > .figure')
      expect(shown, name).toHaveLength(figures.length)
      // A beat may show one picture twice, so count each alt text.
      const alts = figures.flatMap((f) => (f.kind === 'still' ? [f.alt] : []))
      for (const alt of new Set(alts)) expect(within(screen.getByRole('region', { name })).getAllByRole('img', { name: alt }), alt).toHaveLength(alts.filter((a) => a === alt).length)
    }
    expect(Object.values(vectors.lecture.story).flat().filter((s) => s.figure).length).toBeGreaterThan(0)
  })

  it('does not mark the lecture finished when the video ends: the button stays', async () => {
    await bootVideo({ signedIn: true })
    const mark = await screen.findByRole('button', { name: 'Mark lecture finished' })
    await vi.waitFor(() => expect(mark).toBeEnabled())
    fireEvent.ended(video())
    // Long enough for a mark to reach the store and be pushed, had one been made.
    await new Promise((done) => setTimeout(done, 50))
    expect(screen.getByRole('button', { name: 'Mark lecture finished' })).toBeEnabled()
    expect(screen.queryByText(/^Lecture finished on/)).toBeNull()
    expect(requests).not.toContain('/api/sync/push')
  })

  it('says so when the video cannot play, and keeps its length and the notes', async () => {
    await bootVideo()
    expect(within(screen.getByRole('figure', { name: 'Video, 7 min 13 s' })).getByRole('status')).toBeEmptyDOMElement()
    fireEvent.error(video())
    expect(within(screen.getByRole('figure', { name: 'Video, 7 min 13 s' })).getByRole('status')).toHaveTextContent(/^This video cannot play right now\. The notes are below\.$/)
    expect(document.querySelector('.episode-page video')).toBeNull()
    expect(document.querySelectorAll('.track-notes')).toHaveLength(6)
    expect(screen.queryByRole('group', { name: 'Read' })).toBeNull()
  })

  it('pauses a playing video when the learner leaves the page', async () => {
    await bootVideo()
    const v = video()
    const pause = vi.spyOn(v, 'pause').mockImplementation(() => {})
    Object.defineProperty(v, 'paused', { value: false, configurable: true })
    await userEvent.setup().click(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Cheat sheet' }))
    await screen.findByRole('region', { name: 'The kitchen picture' })
    expect(pause).toHaveBeenCalled()
  })

  it('names the video, its captions and its poster by the episode, as the server serves them', async () => {
    boot('/course/mathematics/math-101/vectors/lecture')
    await screen.findByRole('heading', { level: 1, name: realEpisode('math-101', 'vectors')!.episode.title })
    expect(video()).toHaveAttribute('src', '/api/courses/math-101/episodes/vectors/video')
    expect(video()).toHaveAttribute('poster', '/api/courses/math-101/episodes/vectors/video/poster')
    expect(video().querySelector('track')).toHaveAttribute('src', '/api/courses/math-101/episodes/vectors/video/captions')
  })
})

describe('the lecture page of an episode without a video', () => {
  it('is as it was: no video, no transcript, and the Read switch with the story', async () => {
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    expect(document.querySelector('video')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull()
    expect(requests.filter((u) => u.includes('/video'))).toEqual([])
    expect(screen.getByRole('group', { name: 'Read' })).toBeInTheDocument()
    expect(document.querySelectorAll('.track-story')).toHaveLength(6)
    expect(h2s()).toEqual(['Before this one', 'Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next'])
  })
})

const check = () => screen.getByRole('region', { name: 'Practice check' })
const question = (n: number) => within(check()).getAllByRole('listitem').filter((li) => li.parentElement?.classList.contains('questions'))[n - 1]!

const BEAT_NAMES = ['Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next']
const storeMode = (mode: string) => localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode }))
const showAs = () => screen.getByRole('group', { name: 'Show as' })
/** The sticky switch has a height of its own in the window body; every rect in these tests is a stub, so it is set where a test reads places. */
const switchHeight = (h: number) => {
  Object.defineProperty(document.querySelector('.show-switch')!, 'getBoundingClientRect', { value: () => ({ top: 0, bottom: h, height: h }) })
  fireEvent.scroll(document.querySelector('.win-body')!) // the place being read is measured again
}
const current = () => [...document.querySelectorAll('.beat-current')].map((b) => b.querySelector('h2')?.textContent)

describe('the lecture page as pages', () => {
  beforeEach(() => resetLectureMode())

  it('opens in Scroll when nothing is stored: a switch, no pager, nothing paged', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(within(showAs()).getByRole('button', { name: 'Scroll' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(showAs()).getByRole('button', { name: 'Pages' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('navigation', { name: 'Lecture pages' })).toBeNull()
    expect(document.querySelector('.lecture-paged')).toBeNull()
    expect(document.querySelector('.beat-current')).toBeNull()
  })

  it('keeps the switch under the tabs, on the Lecture page only', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(before(screen.getByRole('navigation', { name: 'Episode pages' }), showAs())).toBe(true)
    expect(before(showAs(), screen.getByRole('region', { name: 'Cold open' }))).toBe(true)
    router.navigate(`${LOGS}/practice`)
    await screen.findByRole('region', { name: 'Practice check' })
    expect(screen.queryByRole('group', { name: 'Show as' })).toBeNull() // rule: switch-on-lecture-only
  })

  it('stores the choice when Pages is pressed, and a fresh boot opens in page mode', async () => {
    const first = boot(`${LOGS}/lecture`)
    await title()
    await userEvent.setup().click(within(showAs()).getByRole('button', { name: 'Pages' }))
    expect(JSON.parse(localStorage.getItem(LECTURE_KEY)!)).toEqual({ v: 1, mode: 'pages' })
    expect(within(showAs()).getByRole('button', { name: 'Pages' })).toHaveAttribute('aria-pressed', 'true')
    first.unmount()
    boot(`${LOGS}/lecture`)
    await title()
    expect(within(showAs()).getByRole('button', { name: 'Pages' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('.lecture-paged')).not.toBeNull()
  })

  it('marks one beat current and keeps all six headings in the page, once each, in the order of the app', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    expect(current()).toEqual(['Cold open'])
    expect(document.querySelectorAll('.lecture-paged .beat')).toHaveLength(6)
    expect(h2s()).toEqual(BEAT_NAMES)
  })

  it('has no pager and no current beat once the choice is Scroll again', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    await userEvent.setup().click(within(showAs()).getByRole('button', { name: 'Scroll' }))
    expect(document.querySelector('.lecture-paged')).toBeNull()
    expect(document.querySelector('.beat-current')).toBeNull() // rule: scroll-has-no-current-beat
  })
})

describe('the pager', () => {
  beforeEach(() => resetLectureMode())
  const pager = () => screen.getByRole('navigation', { name: 'Lecture pages' })
  const next = () => within(pager()).getByRole('button', { name: /^Next/ })
  const back = () => within(pager()).getByRole('button', { name: /^Back/ })

  it('is a bar in page mode: Back, the page line, Next, and nothing in Scroll', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    expect(within(pager()).getByText('Page 1 of 6')).toBeInTheDocument()
    expect(pager()).toHaveClass('no-print')
    expect(pager().closest('.lecture')).not.toBeNull()
    await userEvent.setup().click(within(showAs()).getByRole('button', { name: 'Scroll' }))
    expect(screen.queryByRole('navigation', { name: 'Lecture pages' })).toBeNull()
  })

  it('names its buttons for the page they lead to, and greys the ends', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    expect(back()).toBeDisabled() // rule: pager-ends-are-disabled
    expect(back()).toHaveAccessibleName('Back')
    expect(next()).toHaveAccessibleName('Next: The trick')
    await user.click(next())
    expect(back()).toHaveAccessibleName('Back: Cold open')
    expect(next()).toHaveAccessibleName('Next: What this really is')
    for (let i = 0; i < 4; i++) await user.click(next())
    expect(within(pager()).getByText('Page 6 of 6')).toBeInTheDocument()
    expect(next()).toBeDisabled()
    expect(next()).toHaveAccessibleName('Next')
    expect(back()).toBeEnabled()
    expect(back()).toHaveAccessibleName('Back: The catch')
  })

  it('turns a page: the current beat moves, the line reads Page 2 of 6, and focus is on the new heading, described by the line', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    await userEvent.setup().click(next())
    expect(current()).toEqual(['The trick'])
    expect(within(pager()).getByText('Page 2 of 6')).toBeInTheDocument()
    const h = screen.getByRole('heading', { level: 2, name: 'The trick' })
    expect(h).toHaveFocus() // rule: turned-page-starts-at-its-heading
    expect(h).toHaveAccessibleDescription('Page 2 of 6')
    await userEvent.setup().click(back())
    expect(current()).toEqual(['Cold open'])
    expect(screen.getByRole('heading', { level: 2, name: 'Cold open' })).toHaveFocus()
  })

  it('moves no focus when the page opens', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    expect(document.activeElement?.tagName).not.toBe('H2')
  })

  it('scrolls the window body so the new heading is at its top', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const h = screen.getByRole('heading', { level: 2, name: 'The trick' })
    const body = h.closest<HTMLElement>('.win-body')!
    expect(body).not.toBeNull()
    body.scrollTop = 500
    // Own properties: the method belongs to Element's prototype, which a spy would change for every element.
    Object.defineProperty(body, 'getBoundingClientRect', { value: () => ({ top: 100 }) })
    Object.defineProperty(h, 'getBoundingClientRect', { value: () => ({ top: 340 }) })
    switchHeight(40)
    await userEvent.setup().click(next())
    expect(body.scrollTop).toBe(700) // 500 + (340 - (100 + 40)): the heading lands just under the switch, which stays at the top
  })

  it('keeps "Mark lecture finished" on every page, though the way to the practice check is on the last only', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    for (let i = 0; i < 6; i++) {
      expect(screen.getByRole('button', { name: 'Mark lecture finished' })).toBeInTheDocument() // rule: mark-on-every-page
      if (i < 5) await user.click(next())
    }
  })

  it('shows the way to the practice check on the last page only', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    expect(document.querySelector('.lecture-last')).toBeNull()
    for (let i = 0; i < 5; i++) await user.click(next())
    expect(document.querySelector('.lecture-paged.lecture-last')).not.toBeNull()
    expect(screen.getByRole('link', { name: /^Practice check: / })).toBeInTheDocument()
    await user.click(back())
    expect(document.querySelector('.lecture-last')).toBeNull()
  })
})

describe('arrow keys turn the pages', () => {
  beforeEach(() => resetLectureMode())
  const line = () => document.querySelector('.pager-at')?.textContent

  it('turns forward on the right arrow and back on the left, from the window', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('heading', { level: 2, name: 'Cold open' }))
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}')
    expect(line()).toBe('Page 2 of 6')
    expect(current()).toEqual(['The trick'])
  })

  it('leaves an arrow to the code block, a text field and a held modifier', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next: The trick' }))
    await user.click(screen.getByRole('button', { name: 'Next: What this really is' }))
    await user.click(screen.getByRole('button', { name: 'Next: Formula beside code' }))
    expect(line()).toBe('Page 4 of 6')
    const code = screen.getByRole('group', { name: /^Code in / })
    code.focus()
    await user.keyboard('{ArrowRight}')
    expect(line()).toBe('Page 4 of 6') // rule: arrows-stay-with-their-owner
    // A text field in the window keeps its arrows.
    const field = document.createElement('input')
    document.querySelector('.win-episode .win-body')!.append(field)
    field.focus()
    await user.keyboard('{ArrowRight}')
    expect(line()).toBe('Page 4 of 6')
    field.remove()
    // A modifier: focus stays on the page's heading, which owns no arrow, so only the modifier can be why nothing turns.
    const heading = screen.getByRole('heading', { level: 2, name: 'Formula beside code' })
    heading.focus()
    expect(heading).toHaveFocus()
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(line()).toBe('Page 4 of 6')
    await user.keyboard('{ArrowRight}') // and the bare key from there does turn
    expect(line()).toBe('Page 5 of 6')
  })

  it('does nothing in Scroll', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    switchHeight(0)
    await userEvent.setup().click(screen.getByRole('heading', { level: 2, name: 'Cold open' }))
    await userEvent.setup().keyboard('{ArrowRight}')
    expect(document.querySelector('.pager')).toBeNull()
    // The arrow turned nothing behind the scenes: the pages open on the first.
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 1 of 6') // rule: keys-only-in-page-mode
  })
})

describe('a swipe', () => {
  beforeEach(() => resetLectureMode())
  const line = () => document.querySelector('.pager-at')?.textContent
  const touch = (x: number) => ({ touches: [{ clientX: x, clientY: 300 }], changedTouches: [{ clientX: x, clientY: 300 }] })

  it('turns the page on a left swipe, and a cancelled touch forgets where it began', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const h = () => document.querySelector<HTMLElement>('.beat-current > h2')!
    fireEvent.touchStart(h(), touch(250))
    fireEvent.touchCancel(h(), { touches: [], changedTouches: [{ clientX: 250, clientY: 300 }] })
    fireEvent.touchEnd(h(), { touches: [], changedTouches: [{ clientX: 100, clientY: 300 }] }) // an end with no start of its own
    expect(line()).toBe('Page 1 of 6') // rule: cancelled-touch-forgets-its-start
    fireEvent.touchStart(h(), touch(250))
    fireEvent.touchEnd(h(), { touches: [], changedTouches: [{ clientX: 100, clientY: 300 }] })
    expect(line()).toBe('Page 2 of 6')
  })
})

describe('addresses of the pages', () => {
  beforeEach(() => resetLectureMode())
  const line = () => document.querySelector('.pager-at')?.textContent

  it('opens the page a # names, in page mode', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#the-catch`)
    await title()
    expect(line()).toBe('Page 5 of 6')
    expect(current()).toEqual(['The catch'])
  })

  it('ignores a # that names no beat', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#nope`)
    await title()
    expect(line()).toBe('Page 1 of 6')
    await act(async () => new Promise((r) => setTimeout(r, 50))) // a write on the first mount would land here
    expect(router.state.location.hash).toBe('#nope') // rule: unknown-hash-changes-nothing, on the first mount too
    expect(router.state.historyAction).toBe('POP') // no navigation was made: a replace would read REPLACE
  })

  it('writes the page to the address on a turn, replacing the entry, and keeps the path and the search', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture?x=1`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next: The trick' }))
    expect(router.state.location.hash).toBe('#the-trick')
    expect(router.state.location.pathname).toBe(`${LOGS}/lecture`)
    expect(router.state.location.search).toBe('?x=1')
    expect(router.state.historyAction).toBe('REPLACE') // rule: turn-replaces-the-address
    await user.click(screen.getByRole('button', { name: 'Back: Cold open' }))
    expect(router.state.location.hash).toBe('#cold-open')
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('never writes the address in Scroll, even past the first page and with the address come back without a #', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: /^Next:/ }))
    expect(router.state.location.hash).toBe('#formula-beside-code')
    await user.click(screen.getByRole('button', { name: 'Scroll' }))
    await act(async () => router.navigate(`${LOGS}/lecture`)) // the address comes back with no #: in Pages this would write the page again
    await act(async () => new Promise((r) => setTimeout(r, 50)))
    expect(router.state.location.hash).toBe('') // rule: scroll-never-writes-the-address
    expect(router.state.historyAction).toBe('PUSH')
  })

  it('opens the page of the address when Pages is pressed', async () => {
    boot(`${LOGS}/lecture#the-catch`)
    await title()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 5 of 6')
  })

  it('in Scroll, lands on the heading a # names when the lecture is reached from another page of the episode (Back)', async () => {
    boot(`${LOGS}/practice`) // Scroll: nothing stored
    await screen.findByRole('region', { name: 'Practice check' })
    const body = document.querySelector<HTMLElement>('.win-body')!
    body.scrollTop = 500 // not zero: a landing that set the offset and one that added to it differ
    // The heading is not drawn yet: answer by what the element is, for the whole of this test.
    const rest = HTMLElement.prototype.getBoundingClientRect.call(document.body) // the campus layout stub of this suite sits on HTMLElement, over Element's: what everything else answers
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this === body) return { top: 100 } as DOMRect
      if (this.matches('.beat > h2')) return { top: this.textContent?.trim() === 'The catch' ? 400 : 120 } as DOMRect
      if (this.matches('.show-switch')) return { top: 0, height: 40 } as DOMRect // the stuck switch is cleared
      return rest
    })
    await act(async () => router.navigate(`${LOGS}/lecture#the-catch`))
    await screen.findByRole('heading', { level: 2, name: 'The catch' })
    expect(body.scrollTop).toBe(760) // 500 + (400 - (100 + 40)), rule: scroll-mode-lands-on-the-shown-heading; the new page does not start at the top over it (rule: changed-page-starts-at-top)
  })

  it('in Scroll, lands on the heading a # names when the lecture is reached from another episode\'s lecture', async () => {
    boot(`${LOGS}/lecture`) // Scroll: nothing stored
    await title()
    const rest = HTMLElement.prototype.getBoundingClientRect.call(document.body)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.matches('.win-body')) return { top: 100 } as DOMRect
      if (this.matches('.beat > h2')) return { top: this.textContent?.trim() === 'The catch' ? 400 : 120 } as DOMRect
      if (this.matches('.show-switch')) return { top: 0, height: 0 } as DOMRect
      return rest
    })
    await act(async () => router.navigate(`${FLOAT}/lecture#the-catch`))
    await screen.findByRole('heading', { level: 1, name: 'The Scale That Rounded the Salt to Nothing' })
    await screen.findByRole('heading', { level: 2, name: 'The catch' })
    expect(document.querySelector('.win-body')!.scrollTop).toBe(300) // rule: scroll-mode-lands-on-the-shown-heading, not sent back to the top by changed-page-starts-at-top
  })

  it('opens the first page when Pages is pressed with no # in the address', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    switchHeight(0)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 1 of 6')
  })

  it('writes the page again when the lecture\'s address comes back without a # (hop to the Roadmap and back)', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next: The trick' }))
    await user.click(screen.getByRole('button', { name: 'Next: What this really is' }))
    expect(router.state.location.hash).toBe('#what-this-really-is')
    await act(async () => router.navigate('/course/mathematics/essential-maths'))
    await screen.findByRole('dialog', { name: 'Roadmap' })
    await act(async () => router.navigate(`${LOGS}/lecture`)) // the window comes back by its address, which has no #
    await waitFor(() => expect(router.state.location.hash).toBe('#what-this-really-is')) // rule: address-comes-back-with-its-page
    expect(router.state.historyAction).toBe('REPLACE')
    expect(line()).toBe('Page 3 of 6')
  })

  it('shows the page a # names when the address changes under a lecture already in page mode (Back, Forward)', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#the-trick`)
    await title()
    expect(line()).toBe('Page 2 of 6')
    await act(async () => router.navigate(`${LOGS}/lecture#the-catch`))
    await waitFor(() => expect(line()).toBe('Page 5 of 6')) // rule: address-hash-turns-the-page
    await act(async () => router.navigate(`${LOGS}/lecture#nope`))
    expect(line()).toBe('Page 5 of 6')
  })

  it('leaves an address with a # that names no beat as it is, and keeps the page shown', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#the-catch`)
    await title()
    expect(line()).toBe('Page 5 of 6')
    const real = router.navigate.bind(router)
    const sent = vi.spyOn(router, 'navigate').mockImplementation(((to: never, opts?: never) => real(to, opts)) as never)
    await act(async () => router.navigate(`${LOGS}/lecture#nope`))
    await act(async () => new Promise((r) => setTimeout(r, 50))) // a late write would land here
    expect(line()).toBe('Page 5 of 6')
    expect(router.state.location.hash).toBe('#nope') // same rule as line 669, an unknown hash changes nothing
    expect(sent).toHaveBeenCalledTimes(1) // only the test's own navigation: the lecture wrote nothing over it
  })

  it('opens the beat being read, and names it in the address, when Pages is pressed after the address lost its #', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: /^Next:/ }))
    expect(router.state.location.hash).toBe('#formula-beside-code')
    await user.click(screen.getByRole('button', { name: 'Scroll' }))
    await act(async () => router.navigate(`${LOGS}/lecture`)) // the address comes back with no #
    const body = document.querySelector<HTMLElement>('.win-body')!
    Object.defineProperty(body, 'getBoundingClientRect', { value: () => ({ top: 100 }) }) // the body first, so the scroll the switch fires below is measured against it
    const beats = [...document.querySelectorAll('.beat')]
    // The top edge is body top 100 plus the switch 40: beat 1 ends at 90, above it; beat 2 ends at 190, below it, so it is the one being read.
    beats.forEach((b, i) => Object.defineProperty(b, 'getBoundingClientRect', { value: () => ({ top: i * 100 - 10, bottom: i * 100 + 90 }) }))
    const h2 = beats[1]!.querySelector('h2')!
    Object.defineProperty(h2, 'getBoundingClientRect', { value: () => ({ top: 360 }) })
    switchHeight(40)
    body.scrollTop = 500
    const focusedBefore = document.activeElement
    await user.click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 2 of 6')
    await waitFor(() => expect(router.state.location.hash).toBe('#the-trick')) // never the stale page
    expect(body.scrollTop).toBe(720) // 500 + (360 - (100 + 40)): the heading of the page opened lands at the top of the body, under the switch (rule: pages-open-at-their-heading), on the commit that shows it, not the one before
    expect(document.activeElement).not.toBe(h2)
    expect(focusedBefore).not.toBe(h2)
  })

  it('opens at the top of the window body when Pages is pressed while the first beat is the one being read, so the title and the intro show', async () => {
    boot(`${LOGS}/lecture`) // Scroll, at the top
    await title()
    const body = document.querySelector<HTMLElement>('.win-body')!
    Object.defineProperty(body, 'getBoundingClientRect', { value: () => ({ top: 100 }) })
    const beats = [...document.querySelectorAll('.beat')]
    beats.forEach((b, i) => Object.defineProperty(b, 'getBoundingClientRect', { value: () => ({ top: 300 + i * 100, bottom: 400 + i * 100 }) })) // beat 1 ends below the top edge: it is the one read
    Object.defineProperty(beats[0]!.querySelector('h2')!, 'getBoundingClientRect', { value: () => ({ top: 360 }) }) // the heading sits under the intro
    switchHeight(40)
    body.scrollTop = 0
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 1 of 6')
    expect(body.scrollTop).toBe(0) // rule: pages-open-on-page-1-at-the-top; the heading is not brought to the top over the title and the intro
  })

  it('ends on the first page, address agreeing, after two opposite turns before the router has committed the first', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#cold-open`)
    await title()
    // The router commits in a transition, so the address lags a turn: hold its navigations back until both turns are made.
    const real = router.navigate.bind(router)
    const held: Array<() => Promise<void>> = []
    vi.spyOn(router, 'navigate').mockImplementation(((to: never, opts?: never) => {
      held.push(() => real(to, opts))
      return Promise.resolve()
    }) as never)
    fireEvent.click(screen.getByRole('button', { name: 'Next: The trick' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back: Cold open' })) // rule: every-turn-writes-the-address
    expect(held).toHaveLength(2)
    for (const h of held) await act(async () => h())
    await waitFor(() => expect(router.state.location.hash).toBe('#cold-open'))
    expect(line()).toBe('Page 1 of 6')
  })

  it('adds no history entry when the Lecture tab is clicked on the Lecture page: one Back leaves the lecture', async () => {
    storeMode('pages')
    boot(`${LOGS}/practice`)
    await screen.findByRole('heading', { level: 1, name: 'The Order Book That Ran Out of Zeros' })
    const user = userEvent.setup()
    const tab = () => within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Lecture' })
    await user.click(tab()) // one entry for the lecture
    await user.click(await screen.findByRole('button', { name: 'Next: The trick' }))
    await user.click(screen.getByRole('button', { name: 'Next: What this really is' }))
    await user.click(tab()) // rule: current-tab-replaces
    expect(router.state.location.hash).toBe('#what-this-really-is')
    await act(async () => router.navigate(-1))
    await waitFor(() => expect(router.state.location.pathname).toBe(`${LOGS}/practice`))
  })

  it('leaves the address of another front window alone when the active tab is clicked', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture#the-trick`)
    await title()
    await act(async () => router.navigate('/course/mathematics/essential-maths?x=1#y')) // the Roadmap is now the address in front
    await screen.findByRole('dialog', { name: 'Roadmap' })
    const tab = within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Lecture' })
    expect(tab).toHaveAttribute('href', `${LOGS}/lecture`) // rule: active-tab-keeps-only-its-own-address
    await userEvent.setup().click(tab)
    expect(router.state.location.pathname).toBe(`${LOGS}/lecture`)
    expect(router.state.location.search).toBe('')
    expect(router.state.location.hash).not.toBe('#y')
    // The pointer down raised the lecture window first (Window.tsx, rule raise-on-focus), which added its entry; the
    // Roadmap's stays behind it, so one Back returns to the Roadmap, as it was.
    await act(async () => router.navigate(-1))
    await waitFor(() => expect(router.state.location.pathname).toBe('/course/mathematics/essential-maths'))
    expect(router.state.location.search).toBe('?x=1')
    expect(router.state.location.hash).toBe('#y')
  })

  it('keeps the Roadmap entry when the active tab is clicked with no pointer down or focus before it', async () => {
    // A click that does not raise the window first (fireEvent sends the click alone) meets the tab while the Roadmap's
    // address is in front, so the tab must push, not replace: a replace would drop the Roadmap from Back.
    storeMode('pages')
    boot(`${LOGS}/lecture#the-trick`)
    await title()
    await act(async () => router.navigate('/course/mathematics/essential-maths?x=1#y'))
    await screen.findByRole('dialog', { name: 'Roadmap' })
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Lecture' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`${LOGS}/lecture`))
    await act(async () => router.navigate(-1))
    await waitFor(() => expect(router.state.location.pathname).toBe('/course/mathematics/essential-maths'))
    expect(router.state.location.search).toBe('?x=1')
    expect(router.state.location.hash).toBe('#y')
  })

  it('writes the page of a lecture opened at an address with a trailing slash', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture/`)
    await title()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next: The trick' }))
    expect(router.state.location.hash).toBe('#the-trick') // rule: trailing-slash-is-the-same-address
  })

  it('scrolls to the heading of the page shown when Scroll is pressed', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next: The trick' }))
    await user.click(screen.getByRole('button', { name: 'Next: What this really is' }))
    const h = screen.getByRole('heading', { level: 2, name: 'What this really is' })
    const body = h.closest<HTMLElement>('.win-body')!
    body.scrollTop = 500
    Object.defineProperty(body, 'getBoundingClientRect', { value: () => ({ top: 100 }) })
    Object.defineProperty(h, 'getBoundingClientRect', { value: () => ({ top: 400 }) })
    switchHeight(40)
    await user.click(screen.getByRole('button', { name: 'Scroll' }))
    expect(body.scrollTop).toBe(760) // same rule as line 740, scroll mode lands on the shown heading
    expect(document.activeElement).not.toBe(h)
  })

  it('brings the heading of the page it opens to the top of the window body when Pages is pressed, without moving focus', async () => {
    boot(`${LOGS}/lecture#the-trick`)
    await title()
    const h = screen.getByRole('heading', { level: 2, name: 'The trick' })
    const body = h.closest<HTMLElement>('.win-body')!
    body.scrollTop = 500 // the scroll to the heading on opening is not what is read here; not zero, so adding differs from setting
    Object.defineProperty(body, 'getBoundingClientRect', { value: () => ({ top: 100 }) })
    Object.defineProperty(h, 'getBoundingClientRect', { value: () => ({ top: 400 }) })
    switchHeight(40)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pages' }))
    expect(line()).toBe('Page 2 of 6')
    expect(body.scrollTop).toBe(760) // rule: pages-open-at-their-heading
    expect(document.activeElement).not.toBe(h)
  })

  it('starts each episode on its first page', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next: The trick' }))
    router.navigate(`${FLOAT}/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'The Scale That Rounded the Salt to Nothing' })
    expect(line()).toBe('Page 1 of 6')
  })
})

describe('the lecture page as pages: the video', () => {
  beforeEach(() => {
    resetLectureMode()
    publishVideo(null)
  })
  const WATCH = 'Watch the video in the Roadmap'

  it('keeps the Read switch beside the new one for an episode with no video, and offers no video button', async () => {
    storeMode('pages')
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    expect(screen.getByRole('group', { name: 'Read' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Show as' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: WATCH })).toBeNull()
    expect(publishedVideo()).toBeNull()
  })

  it('has the button and no video in the lecture, and publishes the video for the Roadmap, in page mode', async () => {
    storeMode('pages')
    await bootVideo()
    expect(screen.getByRole('button', { name: WATCH })).toBeInTheDocument()
    expect(document.querySelector('.episode-page video')).toBeNull() // rule: pages-have-no-video-in-the-lecture
    expect(publishedVideo()).toEqual({ course: 'sample', episode: 'episode-2', title: 'Episode 2', durationSeconds: 433 })
  })

  it('has the video and no button in scroll mode, and publishes nothing', async () => {
    await bootVideo()
    expect(before(showAs(), video())).toBe(true) // rule: switch-before-the-video
    expect(screen.queryByRole('button', { name: WATCH })).toBeNull()
    expect(document.querySelectorAll('.episode-page video')).toHaveLength(1)
    expect(publishedVideo()).toBeNull()
  })

  it('moves the video between the lecture and the Roadmap with the switch, and takes it back when the window goes', async () => {
    storeMode('pages')
    const view = await bootVideo()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Scroll' }))
    expect(publishedVideo()).toBeNull()
    expect(document.querySelectorAll('.episode-page video')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Pages' }))
    expect(publishedVideo()).not.toBeNull()
    expect(document.querySelector('.episode-page video')).toBeNull()
    view.unmount()
    expect(publishedVideo()).toBeNull() // rule: video-published-only-while-shown
  })

  it('never publishes the address of the new episode with the title of the old one when one lecture hops to another', async () => {
    storeMode('pages')
    const every = (e: EpisodeContent) => {
      e.lecture.video = { ...VIDEO }
    }
    boot(`${SAMPLE}/episode-2/lecture`, { edit: every })
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    const seen: string[] = []
    const off = subscribeVideo(() => {
      const v = publishedVideo()
      seen.push(v ? `${v.episode}|${v.title}` : 'null')
    })
    await act(async () => router.navigate(`${SAMPLE}/episode-1/lecture`))
    await screen.findByRole('heading', { level: 1, name: 'Episode 1' })
    off()
    expect(seen).toContain('episode-1|Episode 1')
    expect(seen).not.toContain('episode-1|Episode 2') // rule: video-address-and-title-come-together
  })

  it('publishes nothing on the other pages of the episode', async () => {
    storeMode('pages')
    await bootVideo()
    router.navigate(`${SAMPLE}/episode-2/practice`)
    await screen.findByRole('region', { name: 'Practice check' })
    expect(publishedVideo()).toBeNull()
  })
})

describe('the compact header of a lecture read as pages', () => {
  beforeEach(() => {
    resetLectureMode()
    publishVideo(null)
  })
  const row = () => document.querySelector<HTMLElement>('.head-row')!

  it('wraps the tabs and the switch in one row in both modes', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(within(row()).getByRole('navigation', { name: 'Episode pages' })).toBeInTheDocument()
    expect(within(row()).getByRole('group', { name: 'Show as' })).toBeInTheDocument()
    expect(row()).not.toHaveClass('head-row-compact') // Scroll keeps the full header
    await userEvent.setup().click(within(showAs()).getByRole('button', { name: 'Pages' }))
    expect(within(row()).getByRole('navigation', { name: 'Episode pages' })).toBeInTheDocument()
    expect(within(row()).getByRole('group', { name: 'Show as' })).toBeInTheDocument()
    expect(row()).toHaveClass('head-row-compact') // rule: compact-row-in-pages-only
    router.navigate(`${LOGS}/practice`)
    await screen.findByRole('region', { name: 'Practice check' })
    expect(within(row()).getByRole('navigation', { name: 'Episode pages' })).toBeInTheDocument()
    expect(row()).not.toHaveClass('head-row-compact')
  })

  it('changing the mode keeps focus on the pressed button, the same node', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    const pages = within(showAs()).getByRole('button', { name: 'Pages' })
    await user.click(pages)
    expect(within(showAs()).getByRole('button', { name: 'Pages' })).toBe(pages) // rule: mode-change-remounts-no-button
    expect(pages).toHaveFocus()
    const scroll = within(showAs()).getByRole('button', { name: 'Scroll' })
    await user.click(scroll)
    expect(within(showAs()).getByRole('button', { name: 'Scroll' })).toBe(scroll)
    expect(scroll).toHaveFocus()
  })

  const WATCH = 'Watch the video in the Roadmap'
  const lecture = () => document.querySelector<HTMLElement>('.lecture')!
  const pagesButton = () => within(showAs()).getByRole('button', { name: 'Pages' })

  it('holds only the title in the header', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const head = document.querySelector<HTMLElement>('header.episode-head')!
    expect(head).toHaveClass('episode-head-compact')
    expect(head.children).toHaveLength(1)
    expect(head.children[0]!.tagName).toBe('H1')
    expect(head.children[0]).toHaveAttribute('title', 'The Order Book That Ran Out of Zeros')
    expect(document.querySelector('.episode-page')).toHaveClass('episode-page-compact')
  })

  it('orders the row: tabs, Show as, then the video button', async () => {
    storeMode('pages')
    await bootVideo()
    const kids = [...document.querySelector('.head-row-compact')!.children]
    expect(kids).toHaveLength(4)
    expect(kids[0]).toBe(screen.getByRole('navigation', { name: 'Episode pages' }))
    expect(kids[1]).toBe(showAs())
    expect(kids[2]).toHaveClass('head-slot') // empty: a lecture with a video has no Read group
    expect(kids[2]!.children).toHaveLength(0)
    expect(kids[3]).toBe(screen.getByRole('button', { name: WATCH }).parentElement)
  })

  it('reads Video on the video button and keeps its long name', async () => {
    storeMode('pages')
    await bootVideo()
    const button = screen.getByRole('button', { name: WATCH })
    expect(button.textContent).toBe('Video')
    expect(button).toHaveAttribute('aria-label', WATCH)
  })

  it('moves the breadcrumb, season line, lesson line, summary and Before this one onto page 1', async () => {
    storeMode('pages')
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    const intro = document.querySelector<HTMLElement>('.lecture > .lecture-intro')!
    expect(intro).not.toBeNull()
    expect(lecture().firstElementChild).toBe(intro)
    const parts = ['nav[aria-label="Breadcrumb"]', 'p.kicker', 'p.lesson#episode-lesson', 'p.summary', 'section.needs']
    const found = parts.map((q) => {
      expect(document.querySelectorAll(q), q).toHaveLength(1)
      const el = intro.querySelector(q)
      expect(el, q).not.toBeNull()
      return el!
    })
    for (let i = 1; i < found.length; i++) expect(before(found[i - 1]!, found[i]!), parts[i]).toBe(true)
    expect(document.querySelector('header.episode-head')!.querySelector('.kicker, .lesson, .summary')).toBeNull()
    expect(document.querySelector('header.episode-head')!.contains(found[0]!)).toBe(false)
  })

  it('keeps the intro in the document on every page, and shows it on page 1 only', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    expect(lecture()).toHaveClass('lecture-first')
    await user.click(screen.getByRole('button', { name: /^Next/ }))
    expect(lecture()).not.toHaveClass('lecture-first')
    expect(document.querySelector('#episode-lesson')).not.toBeNull() // the Episode window is described by it
    await user.click(screen.getByRole('button', { name: /^Back/ }))
    expect(lecture()).toHaveClass('lecture-first')
  })

  it('puts the Read switch in the row for a lecture without a video', async () => {
    storeMode('pages')
    boot(`${LOGS}/lecture`)
    await title()
    const read = await screen.findByRole('group', { name: 'Read' })
    expect(read.closest('.head-row')).not.toBeNull()
    expect(read.closest('.lecture')).toBeNull()
    const kids = [...document.querySelector('.head-row-compact')!.children] // rule: read-ends-the-row
    expect(kids).toHaveLength(3)
    expect(kids[0]).toBe(screen.getByRole('navigation', { name: 'Episode pages' }))
    expect(kids[1]).toBe(showAs())
    expect(kids[2]).toHaveClass('head-slot')
    expect(kids[2]).toContainElement(read)
    await userEvent.setup().click(within(read).getByRole('button', { name: 'Notes' }))
    expect(lecture()).toHaveClass('lecture-notes')
  })

  it('moves the Read switch into the row when Pages is pressed, and back into the lecture on Scroll', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const user = userEvent.setup()
    expect(screen.getByRole('group', { name: 'Read' }).closest('.lecture')).not.toBeNull()
    await user.click(within(showAs()).getByRole('button', { name: 'Pages' }))
    await waitFor(() => expect(screen.getByRole('group', { name: 'Read' }).closest('.head-slot')).not.toBeNull()) // rule: slot-follows-the-mode
    await user.click(within(showAs()).getByRole('button', { name: 'Scroll' }))
    await waitFor(() => expect(screen.getByRole('group', { name: 'Read' }).closest('.lecture')).not.toBeNull())
    expect(screen.getByRole('group', { name: 'Read' }).closest('.head-slot')).toBeNull()
  })

  it('keeps the full header in Scroll mode', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    const head = document.querySelector<HTMLElement>('header.episode-head')!
    expect(head).not.toHaveClass('episode-head-compact')
    expect(head.querySelector('.kicker')).not.toBeNull()
    expect(head.querySelector('.lesson')).not.toBeNull()
    expect(head.querySelector('.summary')).not.toBeNull()
    expect(before(screen.getByRole('navigation', { name: 'Breadcrumb' }), head)).toBe(true)
    expect(document.querySelector('.lecture-intro')).toBeNull()
    expect(screen.getByRole('group', { name: 'Read' }).closest('.lecture')).not.toBeNull()
    // no WATCH assertion here: this episode has no video, so it could not fail; 'the lecture page as pages: the video' covers the button's absence in Scroll
    expect(pagesButton().textContent).toBe('Pages')
    expect(head.querySelector('h1')).not.toHaveAttribute('title')
  })
})

describe('the practice check', () => {
  it('a number within the tolerance is right; outside it is not, and the answer can be shown', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`)
    await title()
    const q = question(1)
    const box = within(q).getByRole('textbox', { name: 'ln(0.5) + ln(0.2) is the natural log of which number?' })
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Type a number first.')
    await user.type(box, '0.2')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Not quite.')
    await user.click(within(q).getByRole('button', { name: 'Show the answer' }))
    // The button goes; focus moves to the answer it showed.
    expect(within(q).getByText('The answer: 0.1, give or take 0.001')).toHaveFocus()
    await user.clear(box)
    await user.type(box, '0.1005')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
  })

  // Founder ruling 2026-12-19: a point for decimals; a reply with a comma is refused, not graded.
  it('a number box asks for the standard keyboard, and refuses a reply with a comma instead of marking it', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`)
    await title()
    const q = question(1)
    const box = within(q).getByRole('textbox', { name: 'ln(0.5) + ln(0.2) is the natural log of which number?' })
    // A phone's decimal keypad need not carry a minus key (MDN, inputmode).
    expect(box).toHaveAttribute('inputmode', 'text')
    const comma = 'Use a point for decimals, like 0.5, and no commas in big numbers, like 2048.'
    for (const reply of ['0,1', '-0,1', '1,000']) {
      await user.clear(box)
      await user.type(box, reply)
      expect(box).toHaveValue(reply)
      await user.click(within(q).getByRole('button', { name: 'Check' }))
      expect(within(q).getByRole('status'), reply).toHaveTextContent(comma)
      // Refused, not marked wrong: there is no answer to show for it.
      expect(within(q).queryByRole('button', { name: 'Show the answer' })).toBeNull()
    }
    await user.clear(box)
    await user.type(box, '-0.1')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Not quite.')
    await user.clear(box)
    await user.type(box, '0.1')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
    await user.clear(box)
    await user.type(box, 'a tenth')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Type a number first.')
  })

  it('predict the output: shows the code and takes the exact output', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`)
    await title()
    const q = question(2)
    expect(within(q).getByText('print(0.1 ** 400)')).toBeInTheDocument()
    await user.type(within(q).getByRole('textbox', { name: 'What it prints' }), '0')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Not quite.')
    await user.type(within(q).getByRole('textbox', { name: 'What it prints' }), '.0')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
  })

  it('multiple choice: one pick, marked at once', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`)
    await title()
    const q = question(3)
    const group = within(q).getByRole('group', { name: /Which way gives the right log/ })
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Pick an answer first.')
    await user.click(within(group).getByRole('radio', { name: 'Multiply the 400 chances, then take the log of the product' }))
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Not quite.')
    await user.click(within(group).getByRole('radio', { name: 'Take the log of each chance, then add the 400 logs' }))
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
  })

  it('order: the steps start shuffled and are put right with the keyboard', async () => {
    const user = userEvent.setup()
    boot(`${SAMPLE}/episode-2/practice`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    const q = question(1)
    const answer = ['Sample step A', 'Sample step B', 'Sample step C']
    const list = within(q).getByRole('list', { name: 'Steps, in your order' })
    expect(within(list).getAllByRole('listitem').map((li) => li.dataset.step)).toEqual(shuffled('check-1', answer))
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Not quite.')
    await putInOrder(user, list, answer)
    expect(within(q).getByText(/^Sample step [ABC] moved to place [123] of 3$/)).toBeInTheDocument()
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
  })

  it('spot the mistake: pick the wrong line', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`, {
      edit: (e) => {
        e.lecture.practiceCheck = [{ id: 'spot', kind: 'spot-the-mistake', prompt: 'Which line is wrong?', lines: ['a = 1', 'b = a +', 'print(b)'], answer: 1, fact: 'f' }]
      },
    })
    await title()
    const q = question(1)
    await user.click(within(q).getByRole('radio', { name: 'Line 2: b = a +' }))
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
  })

  it('stores nothing: the answers are gone when the page opens again', async () => {
    const user = userEvent.setup()
    const { unmount } = boot(`${LOGS}/practice`)
    await title()
    await user.type(within(question(1)).getByRole('textbox'), '0.1')
    const keys = Object.keys(localStorage)
    unmount()
    boot(`${LOGS}/practice`)
    await title()
    expect(within(question(1)).getByRole('textbox')).toHaveValue('')
    expect(Object.keys(localStorage)).toEqual(keys)
  })
})

describe('the Practice page', () => {
  it('is the short header, the practice check as it was, and the way to the season test, with no mark', async () => {
    boot(`${LOGS}/practice`)
    await title()
    expect(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Practice' })).toHaveAttribute('aria-current', 'page')
    expect(h2s()).toEqual(['Practice check'])
    expect(within(check()).getByText('Each answer is checked at once. Nothing is saved.')).toBeInTheDocument()
    expect(within(check()).getAllByRole('button', { name: 'Check' })).toHaveLength(logs.lecture.practiceCheck.length)
    const test = screen.getByRole('link', { name: 'Take the season test: The Pantry Scales' })
    expect(test).toHaveAttribute('href', '/course/mathematics/essential-maths/seasons/season-1/test')
    expect(before(check(), test)).toBe(true)
    // The final exam is not offered here (founder 2026-12-19, Q3), nor the lecture's own parts.
    expect(screen.queryByRole('link', { name: /final exam/i })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Before this one' })).toBeNull()
    expect(document.querySelector('video')).toBeNull()
    await waitFor(() => expect(document.title).toBe('Practice: The Order Book That Ran Out of Zeros'))
  })

  it('names the season test of the season the episode is in', async () => {
    boot(`${SAMPLE}/episode-1/practice`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 1' })
    const e = realEpisode('sample', 'episode-1')!
    expect(screen.getByRole('link', { name: `Take the season test: ${e.season.title}` })).toHaveAttribute('href', `${SAMPLE}/seasons/${e.season.slug}/test`)
  })

  it('has no mark button and leaves progress as it was after a right answer, signed in', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/practice`, { signedIn: true })
    await title()
    await waitFor(() => expect(localStorage.getItem('lls.notes.v2')).not.toBeNull()) // the signed in notes sync claims the device after its own /api/me; wait for that write so the snapshot is settled
    const keys = Object.keys(localStorage).sort()
    const q = question(1)
    await user.type(within(q).getByRole('textbox'), '0.1')
    await user.click(within(q).getByRole('button', { name: 'Check' }))
    expect(within(q).getByRole('status')).toHaveTextContent('Right.')
    expect(screen.queryByRole('button', { name: /^Mark / })).toBeNull()
    expect(screen.queryByText(/ (finished|seen|done) on /)).toBeNull()
    expect(Object.keys(localStorage).sort()).toEqual(keys)
    const db = new Dexie('lls-progress')
    db.version(1).stores({ progress: '[courseSlug+episodeSlug], pending', meta: 'key' })
    const rows = await db.table('progress').toArray()
    db.close()
    expect(rows).toEqual([])
    // Signed in, the app pulls the account's progress as it always does; nothing is pushed.
    expect(requests.filter((u) => u === '/api/sync/push')).toEqual([])
  })

  it('shows the same page signed out', async () => {
    boot(`${LOGS}/practice`)
    await title()
    expect(check()).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Take the season test: The Pantry Scales' })).toBeInTheDocument()
    // The header has its own Sign in link; the page asks for none, since nothing on it saves.
    expect(within(document.querySelector<HTMLElement>('.episode-page')!).queryByText(/sign in/i)).toBeNull()
  })
})


describe('the Formulas page', () => {
  it('is the short header and the formula and its code, with no mark, no video and no before list', async () => {
    boot(`${LOGS}/formulas`)
    await title()
    expect(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Formulas' })).toHaveAttribute('aria-current', 'page')
    expect(h2s()).toEqual(['The formula and its code'])
    expect(screen.queryByRole('button', { name: /^Mark / })).toBeNull()
    expect(document.querySelector('video')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Before this one' })).toBeNull()
    await waitFor(() => expect(document.title).toBe('Formulas: The Order Book That Ran Out of Zeros'))
  })
})

describe('the Takeaways page', () => {
  it('is the short header and its takeaways in beat order, with no mark, no video and no before list', async () => {
    boot(`${LOGS}/takeaways`)
    await title()
    const listed = takeawaysOf(logs.lecture.notes)
    expect(within(screen.getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Takeaways' })).toHaveAttribute('aria-current', 'page')
    expect(h2s()).toEqual(['What to keep from this episode'])
    expect(within(document.querySelector<HTMLElement>('.takeaways-page')!).getAllByRole('listitem')).toHaveLength(listed.length)
    expect(screen.queryByRole('button', { name: /^Mark / })).toBeNull()
    expect(document.querySelector('video')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Before this one' })).toBeNull()
    await waitFor(() => expect(document.title).toBe('Takeaways: The Order Book That Ran Out of Zeros'))
  })
})

/** Press Move up until every step of `answer` is in its place. */
async function putInOrder(user: UserEvent, list: HTMLElement, answer: string[]) {
  for (const [i, step] of answer.entries()) {
    for (;;) {
      const at = within(list).getAllByRole('listitem').findIndex((li) => li.dataset.step === step)
      if (at <= i) break
      await user.click(within(list).getByRole('button', { name: `Move up: ${step}` }))
    }
  }
}

const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

describe('marking a part done', () => {
  it.each([
    ['lecture', 'Mark lecture finished', 'Lecture finished on', 'lectureDoneAt'],
    ['handout', 'Mark cheat sheet read', 'Cheat sheet read on', 'handoutSeenAt'],
    ['deck', 'Mark flash cards done', 'Flash cards done on', 'deckDoneAt'],
  ] as const)('the %s page records it in the synced progress store and says when', async (part, button, done, field) => {
    const user = userEvent.setup()
    boot(`${LOGS}/${part}`, { signedIn: true })
    await title()
    const b = await screen.findByRole('button', { name: button })
    await vi.waitFor(() => expect(b).toBeEnabled())
    await user.click(b)
    const said = await screen.findByText(`${done} ${localDate(new Date())}`)
    expect(said).toHaveFocus()
    expect(screen.queryByRole('button', { name: button })).toBeNull()
    const db = new Dexie('lls-progress')
    db.version(1).stores({ progress: '[courseSlug+episodeSlug], pending', meta: 'key' })
    const row = (await db.table('progress').get(['essential-maths', 'logs-turn-products-into-sums'])) as Record<string, unknown>
    db.close()
    expect(row[field]).toEqual(expect.any(String))
    expect(row.pending).toBe(1)
  })
})

describe('the handout page', () => {
  it('holds the four blocks of the cheat sheet on one sheet', async () => {
    boot(`${FLOAT}/handout`)
    await screen.findByRole('heading', { level: 1, name: 'The Scale That Rounded the Salt to Nothing' })
    expect(h2s()).toEqual(['The kitchen picture', 'The mechanism', 'Formula and code', 'The catch'])
    const steps = within(screen.getByRole('region', { name: 'The mechanism' })).getAllByRole('listitem')
    expect(steps).toHaveLength(FLOAT_STEPS)
    const fc = screen.getByRole('region', { name: 'Formula and code' })
    expect(fc.querySelector('.katex-display')).not.toBeNull()
    expect(within(fc).getByText(/def quantize\(tray\)/)).toBeInTheDocument()
  })

  it('prints with its button', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    boot(`${FLOAT}/handout`)
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Print this sheet' }))
    expect(print).toHaveBeenCalledOnce()
  })
})

const card = () => screen.getByRole('group', { name: /^Card \d+ of \d+/ })

// The sample course's episode 3 holds every construct of notes text, in its lecture and on its cheat sheet
// (docs/specs/episode-pages.md, "Notes text"; packages/course-format/test/notes.test.ts keeps it so).
describe('notes text on the pages', () => {
  const EP3 = `${SAMPLE}/episode-3`
  const VIDEO_3 = { file: 'sample/episode-3.mp4', captions: 'video/captions.vtt', poster: 'video/poster.png', durationSeconds: 60 }
  const beat = (name: string) => screen.getByRole('region', { name })
  const notesOf = (name: string) => beat(name).querySelector<HTMLElement>('.track-notes')!
  /** What the notes of the lecture must show, in the story layout and under a video alike. */
  function expectFormattedNotes() {
    const cold = notesOf('Cold open')
    expect(within(cold).getByRole('term')).toHaveTextContent(/^sample term$/)
    expect(within(cold).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Sample bullet one, with bold words.', 'Sample bullet two, with sample_code.'])
    expect(within(cold).getByRole('list').tagName).toBe('UL')
    expect(cold.querySelector('li strong')).toHaveTextContent(/^bold words$/)
    expect(cold.querySelector('li code')).toHaveTextContent(/^sample_code$/)
    const quote = within(cold).getByRole('blockquote')
    expect([...quote.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Sample quote: the cook said the pizza cutter does the work.', 'Sample quote, second paragraph.'])
    expect(quote.querySelector('mark.note-mark-kitchen em')).toHaveTextContent(/^pizza cutter$/)

    const trick = notesOf('The trick')
    expect(within(trick).getByRole('list').tagName).toBe('OL')
    expect(within(trick).getAllByRole('listitem')).toHaveLength(3)
    expect(trick.querySelector('mark.note-mark-careful')!.textContent).toBe('Watch out: Sample mistake, with a bold word.')
    expect(trick.querySelector('mark.note-mark-takeaway')!.textContent).toBe('Takeaway: Sample line to keep.')

    // A step keeps its number, and holds its own paragraph and bullets; the signs that are not markup stay as written.
    const really = notesOf('What this really is')
    const step = really.querySelector<HTMLElement>('.note-steps > li')!
    expect(within(step).getByText('Sample note: the one step, with signs that stay as written: v_1, 3 * 4, [|V| x d] and x < 5.')).toBeInTheDocument()
    expect(within(step).getByRole('listitem')).toHaveTextContent(/^Sample bullet inside a step\.$/)

    const worked = within(really).getByRole('region', { name: 'Worked example' })
    expect(worked.querySelector('mark.note-mark-kitchen')).toHaveTextContent(/^slice$/)
    expect(worked.querySelector('ol code')).toHaveTextContent(/^3 \+ 4$/)
    const answer = worked.querySelector('.worked-answer')!
    expect(answer.textContent).toBe('Answer: Sample answer 7. Takeaway: Sample worked line to keep.')
    expect(answer.querySelectorAll('p')).toHaveLength(1)

    expect(notesOf('The catch').querySelector('mark.note-mark-careful')!.textContent).toBe('Watch out: Sample second mistake.')
    expect(notesOf('Next').querySelector('strong')).toHaveTextContent(/^bold$/)
    // No markup sign is left on the page.
    for (const name of ['Cold open', 'The trick', 'What this really is', 'The catch', 'Next']) expect(notesOf(name).textContent, name).not.toMatch(/\*\*|==|`|^\s*[->] /m)
  }

  it('are drawn in the story layout: lists, a quote, bold, code and the four marks, beside a story that stays plain', async () => {
    boot(`${EP3}/lecture`, { edit: (e) => { if (e.episode.slug === 'episode-3') e.lecture.story.theTrick[0]!.text = 'Sample scene: **not bold**, ==term:not a term== and `not code`.' } })
    await screen.findByRole('heading', { level: 1, name: 'Episode 3' })
    expect(screen.getByRole('button', { name: 'Side by side' })).toHaveAttribute('aria-pressed', 'true')
    expectFormattedNotes()
    // The story is shown as written: the same signs in a scene are not markup.
    const story = beat('The trick').querySelector<HTMLElement>('.track-story')!
    expect(within(story).getByText('Sample scene: **not bold**, ==term:not a term== and `not code`.')).toBeInTheDocument()
    expect(story.querySelector('strong, mark, code, dfn')).toBeNull()
    expect(document.querySelectorAll('.track-story mark, .track-story ul, .track-story blockquote')).toHaveLength(0)
  })

  it('are drawn the same under a video', async () => {
    boot(`${EP3}/lecture`, { edit: (e) => { if (e.episode.slug === 'episode-3') e.lecture.video = { ...VIDEO_3 } } })
    await screen.findByRole('heading', { level: 1, name: 'Episode 3' })
    expect(document.querySelectorAll('.track-story')).toHaveLength(0)
    expectFormattedNotes()
  })

  it('are drawn on the cheat sheet', async () => {
    boot(`${EP3}/handout`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 3' })
    const picture = beat('The kitchen picture')
    expect(picture.querySelector('mark.note-mark-kitchen em')).toHaveTextContent(/^dough ball$/)
    expect(within(picture).getByRole('term')).toHaveTextContent(/^sample term$/)
    const step = beat('The mechanism').querySelector<HTMLElement>('.note-steps > li')!
    expect(step.querySelector('code')).toHaveTextContent(/^sample_code$/)
    expect(within(step).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Sample bullet one.', 'Sample bullet two, with bold.'])
    const catchBlock = beat('The catch')
    expect(within(catchBlock).getByRole('list').tagName).toBe('OL')
    expect(within(catchBlock).getByRole('blockquote')).toHaveTextContent(/^Sample quote on the sheet\.$/)
    expect(catchBlock.querySelector('mark.note-mark-careful')!.textContent).toBe('Watch out: Sample mistake on the sheet.')
    expect(catchBlock.querySelector('mark.note-mark-takeaway')!.textContent).toBe('Takeaway: Sample line to keep on the sheet.')
    expect(document.querySelector('.sheet')!.textContent).not.toMatch(/\*\*|==|`/)
  })

  it('leave a card as written', async () => {
    boot(`${EP3}/deck`, { edit: (e) => { if (e.episode.slug === 'episode-3') e.deck.cards[0]!.front = 'In Python, ** means to the power: 2 ** 3. ==term:Not a term==.' } })
    expect(await screen.findByText('In Python, ** means to the power: 2 ** 3. ==term:Not a term==.')).toBeInTheDocument()
    expect(card().querySelector('strong, mark, dfn')).toBeNull()
  })
})


describe('figures on the pages', () => {
  const STILL_ALT = 'Sample figure: a long red arrow and a short green arrow leave one corner at the same angle.'
  const STILL_SRC = '/api/courses/sample/episodes/episode-2/figures/two-arrows.svg'

  it('shows a still figure under its story scene and a vector plot under its note', async () => {
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    const trick = within(screen.getByRole('region', { name: 'The trick' }))
    const img = trick.getByRole('img', { name: STILL_ALT })
    expect(img).toHaveAttribute('src', STILL_SRC)
    // The lecture is long, so its images wait until they are near the screen.
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img.closest('.track-story')).not.toBeNull()
    expect(trick.getByText('Sample caption: two arrows, one direction.')).toBeInTheDocument()
    const what = within(screen.getByRole('region', { name: 'What this really is' }))
    const tip = what.getByRole('slider', { name: 'Tip of b' })
    expect(tip.closest('.track-notes')).not.toBeNull()
    expect(tip.closest('li')).toHaveTextContent('Sample note: the one step.')
  })

  it('shows the story figure in a narrow window, one track at a time', async () => {
    // The lecture itself, in its window, is 760 px: too narrow for side by side.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 760, bottom: 760, width: 760, height: 760, toJSON() {} } as DOMRect)
    boot(`${SAMPLE}/episode-2/lecture`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    expect(screen.getByRole('img', { name: STILL_ALT })).toBeInTheDocument()
    expect(screen.queryByRole('slider')).toBeNull()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Notes' }))
    expect(screen.getByRole('slider', { name: 'Tip of b' })).toBeInTheDocument()
  })

  it('shows both kinds on the cheat sheet, in their blocks', async () => {
    boot(`${SAMPLE}/episode-2/handout`)
    await screen.findByRole('heading', { level: 1, name: 'Episode 2' })
    const picture = within(screen.getByRole('region', { name: 'The kitchen picture' }))
    expect(picture.getByRole('img', { name: STILL_ALT })).toHaveAttribute('src', STILL_SRC)
    // The sheet prints, so its images load at once.
    expect(picture.getByRole('img', { name: STILL_ALT })).toHaveAttribute('loading', 'eager')
    const mechanism = within(screen.getByRole('region', { name: 'The mechanism' }))
    expect(mechanism.getByRole('slider', { name: 'Tip of b' })).toBeInTheDocument()
    expect(mechanism.getByRole('list', { name: 'Readouts' })).toHaveTextContent('Cosine of the angle between a and b')
  })

  it('an episode without figures shows none', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(document.querySelectorAll('.figure')).toHaveLength(0)
  })
})

describe('the deck page', () => {
  it('shows one card, front first, and flips it with the button', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/deck`)
    await screen.findByRole('group', { name: `Card 1 of ${N}, front` })
    expect(within(card()).getByText('What is a function?')).toBeInTheDocument()
    expect(within(card()).getByText('What')).toBeInTheDocument()
    const flip = screen.getByRole('button', { name: 'Flip card' })
    expect(flip).toHaveAttribute('aria-pressed', 'false')
    await user.click(flip)
    expect(flip).toHaveAttribute('aria-pressed', 'true')
    expect(card()).toHaveAccessibleName(`Card 1 of ${N}, back`)
    expect(within(card()).getByText(/A rule that gives exactly one output/)).toBeInTheDocument()
    expect(screen.getByTestId('deck-said')).toHaveTextContent(/^Back: A rule that gives/)
  })

  it('takes Space and Enter to flip and the arrows to move, while the card has focus', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/deck`)
    await screen.findByRole('group', { name: `Card 1 of ${N}, front` })
    card().focus()
    await user.keyboard(' ')
    expect(card()).toHaveAccessibleName(`Card 1 of ${N}, back`)
    await user.keyboard('{Enter}')
    expect(card()).toHaveAccessibleName(`Card 1 of ${N}, front`)
    await user.keyboard('{ArrowRight}')
    expect(card()).toHaveAccessibleName(`Card 2 of ${N}, front`)
    expect(card()).toHaveFocus()
    expect(screen.getByTestId('deck-said')).toHaveTextContent(`Card 2 of ${N}: ${logs.deck.cards[1]!.front}`)
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(card()).toHaveAccessibleName(`Card ${N} of ${N}, front`)
    // A key with a modifier, or one held down so it repeats, is left to the browser.
    for (const key of ['{Control>}{ArrowRight}{/Control}', '{Alt>}{ArrowRight}{/Alt}', '{Meta>}{ArrowRight}{/Meta}', '{Control>} {/Control}']) {
      await user.keyboard(key)
      expect(card()).toHaveAccessibleName(`Card ${N} of ${N}, front`)
    }
    fireEvent.keyDown(card(), { key: ' ', repeat: true })
    fireEvent.keyDown(card(), { key: 'ArrowRight', repeat: true })
    expect(card()).toHaveAccessibleName(`Card ${N} of ${N}, front`)
  })

  it('a known card leaves the round; review again keeps it; all known offers a fresh start', async () => {
    const user = userEvent.setup()
    boot(`${SAMPLE}/episode-1/deck`)
    await screen.findByRole('group', { name: `Card 1 of ${SAMPLE_N}, front` })
    expect(screen.getByText(`${SAMPLE_N} left, 0 known, 0 to review again`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'I knew it' }))
    expect(card()).toHaveAccessibleName(`Card 1 of ${SAMPLE_N - 1}, front`)
    await user.click(screen.getByRole('button', { name: 'Review again' }))
    expect(screen.getByText(`${SAMPLE_N - 1} left, 1 known, 1 to review again`)).toBeInTheDocument()
    expect(card()).toHaveAccessibleName(`Card 2 of ${SAMPLE_N - 1}, front`)
    for (let i = 0; i < SAMPLE_N - 1; i++) await user.click(screen.getByRole('button', { name: 'I knew it' }))
    // The card and its buttons go; focus moves to the line that says so, then to the new first card.
    expect(screen.getByText('Every card is known.')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Start again' }))
    expect(card()).toHaveAccessibleName(`Card 1 of ${SAMPLE_N}, front`)
    expect(card()).toHaveFocus()
  })

  it('an order card is put in order on its front, and its back says whether the order was right', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/deck`)
    await screen.findByRole('group', { name: `Card 1 of ${N}, front` })
    for (let i = 0; i < ORDER_AT; i++) await user.click(screen.getByRole('button', { name: 'Next card' }))
    expect(within(card()).getByText('Put in order')).toBeInTheDocument()
    const steps = ['List the chance of each call', 'Take the log of each chance', 'Add the logs', 'Compare orders by their log totals']
    const list = within(card()).getByRole('list', { name: 'Steps, in your order' })
    expect(within(list).getAllByRole('listitem').map((li) => li.dataset.step)).toEqual(shuffled('card-safe-order', steps))
    await user.click(screen.getByRole('button', { name: 'Flip card' }))
    expect(within(card()).getByText('Your order is different.')).toBeInTheDocument()
    expect(within(within(card()).getByRole('list', { name: 'The right order' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(steps)
    await user.click(screen.getByRole('button', { name: 'Flip card' }))
    await putInOrder(user, within(card()).getByRole('list', { name: 'Steps, in your order' }), steps)
    await user.click(screen.getByRole('button', { name: 'Flip card' }))
    expect(within(card()).getByText('Your order matches.')).toBeInTheDocument()
  })
})

// Every string on the page outside code and formulas. The sample course's
// own text is plain words, so on its pages every other string is checked.
function uiStrings(root: HTMLElement): string[] {
  const out: string[] = []
  const skip = (el: Element | null) => !!el?.closest('pre, code, .katex')
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!skip(n.parentElement) && n.textContent!.trim()) out.push(n.textContent!)
  for (const el of root.querySelectorAll('*')) {
    if (skip(el)) continue
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
      const v = el.getAttribute(a)
      if (v) out.push(v)
    }
  }
  return out
}
const BAD = /[^\x20-\x7e\n]|[A-Za-z]-[A-Za-z]/

describe('interface strings', () => {
  it.each(['episode-1/lecture', 'episode-1/practice', 'episode-1/handout', 'episode-1/deck', 'episode-1/formulas', 'episode-1/takeaways', 'episode-2/lecture', 'episode-2/practice', 'episode-2/handout', 'episode-2/formulas', 'episode-2/takeaways', 'episode-3/lecture', 'episode-3/practice', 'episode-3/handout', 'episode-3/formulas', 'episode-3/takeaways'])('on the %s page are ASCII with no dash glyph and no hyphen joined words', async (page) => {
    const user = userEvent.setup()
    const part = page.split('/')[1]!
    boot(`${SAMPLE}/${page}`)
    await screen.findByRole('heading', { level: 1, name: /^Episode \d$/ })
    // Practice ends with the season test; Formulas and Takeaways have no mark; the rest end with Mark.
    if (part === 'practice') await screen.findByRole('link', { name: /^Take the season test: / })
    else if (part === 'formulas') await within(document.querySelector<HTMLElement>('.formulas-page')!).findByRole('heading', { level: 2, name: 'The formula and its code' })
    else if (part === 'takeaways') await within(document.querySelector<HTMLElement>('.takeaways-page')!).findByRole('heading', { level: 2, name: 'What to keep from this episode' })
    else await screen.findByRole('button', { name: /^Mark / })
    // Show the states that add strings: an answer, a flipped card.
    if (page === 'episode-1/practice') {
      await user.click(within(question(1)).getByRole('button', { name: 'Check' }))
      await user.click(within(question(2)).getByRole('button', { name: 'Check' }))
    }
    // A plot's strings: a tip moved to the origin, so the readouts say no angle.
    for (const tip of screen.queryAllByRole('slider')) for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown']) fireEvent.keyDown(tip, { key })
    if (page === 'episode-2/lecture' || page === 'episode-2/handout') expect(screen.getAllByText('no angle').length).toBeGreaterThan(0)
    if (part === 'deck') await user.click(screen.getByRole('button', { name: 'Flip card' }))
    const strings = uiStrings(document.body)
    expect(strings.length).toBeGreaterThan(10)
    expect(strings.filter((s) => BAD.test(s))).toEqual([])
  })

  it('on a lecture with a video, playing or not, are ASCII with no dash glyph and no hyphen joined words', async () => {
    await bootVideo()
    expect(uiStrings(document.body)).toContain('Video, 7 min 13 s')
    expect(uiStrings(document.body).filter((s) => BAD.test(s))).toEqual([])
    fireEvent.error(video())
    expect(uiStrings(document.body).some((s) => s.includes('cannot play'))).toBe(true)
    expect(uiStrings(document.body).filter((s) => BAD.test(s))).toEqual([])
  })

  it('the check catches a bad string (negative control)', () => {
    const div = document.createElement('div')
    div.innerHTML = '<p>Sign-in</p><button aria-label="Go \u2014 now">x</button><pre>x-y</pre>'
    expect(uiStrings(div).filter((s) => BAD.test(s))).toEqual(['Sign-in', 'Go \u2014 now'])
  })
})

