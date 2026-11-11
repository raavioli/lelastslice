import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../routes'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import type { EpisodeContent } from './api'
import { shuffled } from './check'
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

describe('every episode page', () => {
  it('asks the server for its episode and shows where it sits, with links back and between the pages', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(requests).toContain('/api/courses/essential-maths/episodes/logs-turn-products-into-sums')
    expect(screen.getByText('Season 1: The Pantry Scales. Episode 1.')).toBeInTheDocument()
    expect(screen.getByText('Lesson: Logarithms turn products into sums')).toBeInTheDocument()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Campus' })).toHaveAttribute('href', '/')
    expect(within(crumbs).getByRole('link', { name: 'Essential Maths and Stats' })).toHaveAttribute('href', '/course/mathematics/essential-maths')
    const pages = screen.getByRole('navigation', { name: 'Episode pages' })
    expect(within(pages).getByRole('link', { name: 'Lecture' })).toHaveAttribute('aria-current', 'page')
    expect(within(pages).getByRole('link', { name: 'Cheat sheet' })).toHaveAttribute('href', `${LOGS}/handout`)
    expect(within(pages).getByRole('link', { name: 'Flash cards' })).toHaveAttribute('href', `${LOGS}/deck`)
    // The title follows in an effect after the commit that shows the heading.
    await waitFor(() => expect(document.title).toBe('Lecture: The Order Book That Ran Out of Zeros'))
  })

  it('moves between the three pages with the episode nav', async () => {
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
    expect(await within(w).findByRole('alert')).toHaveTextContent('Could not load this episode: Episode request failed with status 500')
  })

  it('links the episodes a lecture needs first', async () => {
    boot(`${SAMPLE}/episode-2/lecture`)
    const needs = await screen.findByRole('region', { name: 'Before this one' })
    expect(within(needs).getByRole('link', { name: 'Episode 1' })).toHaveAttribute('href', `${SAMPLE}/episode-1/lecture`)
  })
})

describe('the lecture page', () => {
  it('shows the six beats in order, then the practice check', async () => {
    boot(`${LOGS}/lecture`)
    await title()
    expect(h2s()).toEqual(['Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next', 'Practice check'])
    expect(screen.getByText(/A chance built from 400 small chances/)).toBeInTheDocument()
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

const check = () => screen.getByRole('region', { name: 'Practice check' })
const question = (n: number) => within(check()).getAllByRole('listitem').filter((li) => li.parentElement?.classList.contains('questions'))[n - 1]!

describe('the practice check', () => {
  it('a number within the tolerance is right; outside it is not, and the answer can be shown', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/lecture`)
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

  it('predict the output: shows the code and takes the exact output', async () => {
    const user = userEvent.setup()
    boot(`${LOGS}/lecture`)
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
    boot(`${LOGS}/lecture`)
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
    boot(`${SAMPLE}/episode-2/lecture`)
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
    boot(`${LOGS}/lecture`, {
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
    const { unmount } = boot(`${LOGS}/lecture`)
    await title()
    await user.type(within(question(1)).getByRole('textbox'), '0.1')
    const keys = Object.keys(localStorage)
    unmount()
    boot(`${LOGS}/lecture`)
    await title()
    expect(within(question(1)).getByRole('textbox')).toHaveValue('')
    expect(Object.keys(localStorage)).toEqual(keys)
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
    ['handout', 'Mark handout seen', 'Handout seen on', 'handoutSeenAt'],
    ['deck', 'Mark deck done', 'Deck done on', 'deckDoneAt'],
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
  it.each(['episode-1/lecture', 'episode-1/handout', 'episode-1/deck', 'episode-2/lecture', 'episode-2/handout'])('on the %s page are ASCII with no dash glyph and no hyphen joined words', async (page) => {
    const user = userEvent.setup()
    const part = page.split('/')[1]
    boot(`${SAMPLE}/${page}`)
    await screen.findByRole('heading', { level: 1, name: /^Episode \d$/ })
    await screen.findByRole('button', { name: /^Mark / })
    // Show the states that add strings: an answer, a flipped card.
    if (page === 'episode-1/lecture') {
      await user.click(within(question(1)).getByRole('button', { name: 'Check' }))
      await user.click(within(question(2)).getByRole('button', { name: 'Check' }))
    }
    // A plot's strings: a tip moved to the origin, so the readouts say no angle.
    for (const tip of screen.queryAllByRole('slider')) for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown']) fireEvent.keyDown(tip, { key })
    if (page.startsWith('episode-2')) expect(screen.getAllByText('no angle').length).toBeGreaterThan(0)
    if (part === 'deck') await user.click(screen.getByRole('button', { name: 'Flip card' }))
    const strings = uiStrings(document.body)
    expect(strings.length).toBeGreaterThan(10)
    expect(strings.filter((s) => BAD.test(s))).toEqual([])
  })

  it('the check catches a bad string (negative control)', () => {
    const div = document.createElement('div')
    div.innerHTML = '<p>Sign-in</p><button aria-label="Go \u2014 now">x</button><pre>x-y</pre>'
    expect(uiStrings(div).filter((s) => BAD.test(s))).toEqual(['Sign-in', 'Go \u2014 now'])
  })
})

