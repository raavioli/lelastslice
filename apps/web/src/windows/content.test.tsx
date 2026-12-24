import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue } from '../iso/campusFixture'
import { realCatalogue, realEpisode } from '../episode/realEpisodes'
import { LECTURE_KEY, resetLectureMode } from '../episode/lectureMode'
import { forgetPlaces, publishedVideo, publishVideo, rememberPlace, requestWatch, watchPending, type PublishedVideo } from '../episode/lectureVideo'
import { placeById } from '../iso/placeSpecs'
import { PLACE_ART_BOX } from './place-art'
import { MIXED, PLANNED, PLANNED_STOPS, plannedCatalogue, plannedRoadmaps } from '../iso/plannedFixture'
import { routes } from '../routes'
import { stubMapLayout } from '../test-helpers'
import { NOTES_KEY } from '../notesStore'
import { resetStandIn } from '../storage'
import { campusTestBudget } from '../test-campus-budget'
import * as storeModule from '../progress/store'
import { ProgressDb, StaleSessionError } from '../progress/store'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

// The Episode window loads its page on demand; the first load (KaTeX through the transform) can outlast
// a find under load, so it is loaded once here, before any test opens the window.
beforeAll(() => import('../episode/EpisodePage'), 60_000)

// The whole app on a memory router: the campus with its floating windows.
let router: ReturnType<typeof createMemoryRouter>
let posts: string[]
let reduce = true

function boot(path: string, width = 1280, api?: (url: string, init: RequestInit) => Response | Promise<Response> | undefined) {
  posts = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input)
      if (init.method === 'POST') posts.push(url)
      const custom = api?.(url, init)
      if (custom) return custom
      if (url === '/api/catalogue') return new Response(JSON.stringify(campusCatalogue), { status: 200 })
      if (url === '/api/auth/providers') return new Response(JSON.stringify([{ id: 'email', enabled: true }]), { status: 200 })
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 760, width, height: 760, toJSON() {} } as DOMRect)
  router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}
const where = () => router.state.location.pathname
/** A signed in learner whose device and server agree: the Roadmap offers Mark ticks only to such a learner. */
const learner = { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }
const asLearner = (url: string) => {
  if (url === '/api/me') return new Response(JSON.stringify(learner), { status: 200 })
  if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 }), { status: 200 })
  if (url === '/api/sync/pull') return new Response(JSON.stringify({ userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
  return undefined
}
// The Roadmap window opens before the campus has named its course ("Loading the campus..."), now that its title is the word alone: wait for the course heading.
const dialog = async (name: string | RegExp) => {
  const w = await screen.findByRole('dialog', { name })
  if (name === 'Roadmap') await within(w).findByRole('heading', { level: 3 })
  return w
}
const posOf = (el: HTMLElement) => /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform)!.slice(1, 3).map(Number) as [number, number]

beforeEach(async () => {
  localStorage.clear()
  await Dexie.delete('lls-progress')
  reduce = true
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduce : false, media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const LARGE = 'ai-engineering/large-course'
const btn = (name: string) => screen.findByRole('button', { name })
const folders = () => screen.queryAllByRole('button', { name: /^(Cheat sheet|Flash cards): \d+\.\d+, lesson [^,]+, Season \d+, Large Course, bookmarked/ }).map((b) => b.getAttribute('aria-label'))
const large = campusCatalogue.schools[0]!.courses[0]!
const STOPS = large.seasons.reduce((n, x) => n + x.episodes.length, 0)
// The Large Course roadmap as the server would send it: its published seasons and one more still to come.
const LARGE_MAP = {
  seasons: [
    ...large.seasons.map((x, si) => ({ number: si + 1, title: x.title, room: `room ${si + 1}`, stops: x.episodes.map((e, ei) => ({ number: ei + 1, title: e.title, lesson: e.lesson, episode: e.slug })) })),
    { number: large.seasons.length + 1, title: 'The Cellar', room: 'the cellar', stops: [{ number: 1, title: 'The Dark Shelf', lesson: 'A lesson to come', episode: null }] },
  ],
}
const serveMap = (url: string) => (url === '/api/courses/large-course/roadmap' ? new Response(JSON.stringify(LARGE_MAP), { status: 200 }) : undefined)

describe('the Roadmap window', () => {
  it('draws the mark and the bookmark as tick boxes, both unticked until pressed, and the bookmark ticks when pressed', async () => {
    boot(`/course/${LARGE}`, 1280, asLearner)
    const w = await dialog('Roadmap')
    const ep4 = within(w).getByRole('list', { name: 'Stops of Season 1' }).querySelector<HTMLElement>('[data-episode="s1-e4"]')!
    await within(ep4).findAllByRole('button', { name: /^Mark / }) // a signed in learner has both kinds
    for (const b of within(ep4).getAllByRole('button')) {
      expect(b.querySelector('svg.tick-box')).toHaveAttribute('aria-hidden', 'true')
      expect(b.querySelector('svg.tick-box')).not.toHaveClass('ticked')
    }
    const bookmark = within(ep4).getByRole('button', { name: 'Bookmark Flash cards, 1.4' })
    expect(bookmark).toHaveTextContent('Bookmark')
    await userEvent.setup().click(bookmark)
    expect(bookmark).toHaveAttribute('aria-pressed', 'true')
    expect(bookmark.querySelector('svg.tick-box')).toHaveClass('ticked') // rule: tick-box-ticks-when-pressed
  })

  it('lists every season and every stop, numbered season.episode, with each part, its mark and the lesson', async () => {
    boot(`/course/${LARGE}`, 1280, asLearner)
    const w = await dialog('Roadmap')
    await within(w).findAllByRole('button', { name: /^Mark lecture finished/ })
    const map = within(w).getByRole('list', { name: 'Roadmap' })
    expect(within(map).getAllByRole('listitem').filter((li) => li.hasAttribute('data-season'))).toHaveLength(large.seasons.length)
    expect(map.querySelectorAll('[data-episode]')).toHaveLength(STOPS)
    const s1 = within(w).getByRole('list', { name: 'Stops of Season 1' })
    expect(within(s1).getByText('1.4 S1 E4')).toBeInTheDocument()
    // The lesson sits on a quieter line of its own under the story title.
    expect(within(s1).getByText('Maths of S1 E4')).toBeInTheDocument()
    for (const m of ['Mark lecture finished', 'Mark cheat sheet read', 'Mark flash cards done']) expect(within(s1).getAllByRole('button', { name: new RegExp(`^${m}, 1\\.\\d+$`) })).toHaveLength(9)
    for (const part of ['Lecture', 'Practice', 'Cheat sheet', 'Flash cards', 'Formulas', 'Takeaways']) expect(within(s1).getAllByText(part)).toHaveLength(9)
    expect(within(s1).queryByText(/^Lesson:/)).toBeNull()
    expect(within(s1).queryByText(/^1\.\d+:/)).toBeNull()
  })

  it("links each stop's six pages to their addresses, named by page and row number", async () => {
    boot(`/course/${LARGE}`, 1280, asLearner)
    const w = await dialog('Roadmap')
    await within(w).findAllByRole('button', { name: /^Mark lecture finished/ })
    const ep4 = within(w).getByRole('list', { name: 'Stops of Season 1' }).querySelector<HTMLElement>('[data-episode="s1-e4"]')!
    expect(within(ep4).getByRole('link', { name: 'Lecture, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/lecture`)
    expect(within(ep4).getByRole('link', { name: 'Cheat sheet, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/handout`)
    expect(within(ep4).getByRole('link', { name: 'Flash cards, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/deck`)
    expect(within(ep4).getByRole('link', { name: 'Practice, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/practice`)
    expect(within(ep4).getByRole('link', { name: 'Formulas, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/formulas`)
    expect(within(ep4).getByRole('link', { name: 'Takeaways, 1.4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/takeaways`)
    // One link per page of PAGES, in its order; a page with no part is a link alone, a part keeps its mark.
    expect(within(ep4).getAllByRole('link').map((a) => a.textContent)).toEqual(['Lecture', 'Practice', 'Cheat sheet', 'Flash cards', 'Formulas', 'Takeaways']) // rule: row-links-every-page
    expect(within(ep4).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Mark lecture finished, 1.4',
      'Mark cheat sheet read, 1.4',
      'Bookmark Cheat sheet, 1.4',
      'Mark flash cards done, 1.4',
      'Bookmark Flash cards, 1.4',
    ])
  })

  it('shows the seasons still to come from the served roadmap, each stop marked coming soon and with nothing to open', async () => {
    boot(`/course/${LARGE}`, 1280, serveMap)
    const w = await dialog('Roadmap')
    const later = await within(w).findByRole('list', { name: 'Stops of The Cellar' })
    expect(within(w).getByText(`Season ${large.seasons.length + 1}: The Cellar, the cellar`)).toBeInTheDocument()
    expect(within(later).getByText(`${large.seasons.length + 1}.1 The Dark Shelf`)).toBeInTheDocument()
    expect(within(later).getByText('A lesson to come')).toBeInTheDocument()
    expect(within(later).getByText('Coming soon')).toBeInTheDocument()
    expect(within(later).queryAllByRole('link')).toEqual([])
    expect(within(later).queryAllByRole('button')).toEqual([])
  })

  // A planned course (docs/specs/classroom.md, "A planned course"): the catalogue lists its seasons with no episode.
  const servePlanned = (maps: boolean) => (url: string) => {
    if (url === '/api/catalogue') return new Response(JSON.stringify(plannedCatalogue), { status: 200 })
    const slug = /^\/api\/courses\/([^/]+)\/roadmap$/.exec(url)?.[1]
    if (!slug) return undefined
    const map = maps ? plannedRoadmaps[slug] : undefined
    return map ? new Response(JSON.stringify(map), { status: 200 }) : new Response('{}', { status: 500 })
  }

  it('shows every stop of a planned course as Coming soon, with nothing to open, mark or bookmark', async () => {
    boot(`/course/${PLANNED}`, 1280, servePlanned(true))
    const w = await dialog('Roadmap')
    const first = await within(w).findByRole('list', { name: 'Stops of First Room' })
    const map = within(w).getByRole('list', { name: 'Roadmap' })
    expect(within(w).getByText('Season 1: First Room, the first room')).toBeInTheDocument()
    expect(within(first).getByText('1.1 First Stop 1')).toBeInTheDocument()
    expect(within(first).getByText('Maths of First Stop 1')).toBeInTheDocument()
    expect(within(map).getAllByText('Coming soon')).toHaveLength(PLANNED_STOPS)
    expect(map.querySelectorAll('ol.episodes > li')).toHaveLength(PLANNED_STOPS)
    expect(map.querySelectorAll('[data-episode]')).toHaveLength(0)
    expect(within(map).queryAllByRole('link')).toEqual([])
    expect(within(map).queryAllByRole('button')).toEqual([])
  })

  // Hide what does not exist: a season with no episode has no season test, a course with none has no final exam.
  const TEST_HEADING = 'Which season are you on?'
  it('offers a planned course no season test to pick and draws no test on its teacher desk', async () => {
    boot(`/course/${PLANNED}`, 1280, servePlanned(true))
    const w = await dialog('Roadmap')
    await within(w).findByRole('list', { name: 'Stops of First Room' })
    expect(within(w).queryByRole('heading', { name: TEST_HEADING })).toBeNull()
    expect(within(w).queryByRole('list', { name: 'Seasons' })).toBeNull()
    expect(within(w).queryByText(/\d+ episodes?/)).toBeNull()
    expect(within(w).getByRole('heading', { level: 4, name: 'Roadmap' })).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^(Season test|Final exam): .*Planned Course$/ })).toEqual([])
    // With no test to hold, the desk does not say "tests"; the mixed course beside it, which has one, still does.
    const desks = [...document.querySelectorAll('[role="button"][aria-label^="Teacher\'s desk"]')].map((b) => b.getAttribute('aria-label'))
    expect(desks.filter((n) => /(Planned|Mixed) Course$/.test(n!)).sort()).toEqual(["Teacher's desk, Planned Course", "Teacher's desk: tests, Mixed Course"])
  })

  it('offers a mixed course the season test of its published seasons only, and keeps its final exam', async () => {
    boot(`/course/${MIXED}`, 1280, servePlanned(true))
    const w = await dialog('Roadmap')
    expect(within(w).getByRole('heading', { name: TEST_HEADING })).toBeInTheDocument()
    expect(within(w).getByText("Pick it below. That season's test waits on the teacher's desk in the classroom.")).toBeInTheDocument() // rule: season-picker-says-what-to-pick
    const picks = within(within(w).getByRole('list', { name: 'Seasons' })).getAllByRole('button')
    expect(picks.map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['Open Room, 2 episodes', 'true']])
    expect(within(w).queryByText(/Later Room, \d+ episodes?/)).toBeNull()
    expect(screen.getAllByRole('button', { name: /^(Season test|Final exam): .*Mixed Course$/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Season test: Open Room, Mixed Course', 'Final exam: Mixed Course'])
  })

  it('shows each season of a planned course as Coming soon while its roadmap is held back, then its stops once it arrives', async () => {
    let release!: (r: Response) => void
    const held = new Promise<Response>((resolve) => (release = resolve))
    const asked: string[] = []
    boot(`/course/${PLANNED}`, 1280, (url) => {
      if (url === '/api/catalogue') return new Response(JSON.stringify(plannedCatalogue), { status: 200 })
      if (!/^\/api\/courses\/[^/]+\/roadmap$/.test(url)) return undefined
      asked.push(url)
      return url === '/api/courses/planned-course/roadmap' ? held : servePlanned(true)(url)
    })
    const w = await dialog('Roadmap')
    const map = within(w).getByRole('list', { name: 'Roadmap' })
    await waitFor(() => expect(asked).toContain('/api/courses/planned-course/roadmap'))
    expect(within(map).getByText('Season 1: First Room')).toBeInTheDocument()
    expect(within(map).getByText('Season 2: Second Room')).toBeInTheDocument()
    expect(within(map).getAllByText('Coming soon')).toHaveLength(2)
    expect(map.querySelectorAll('ol.episodes')).toHaveLength(0)
    expect(within(map).queryAllByRole('link')).toEqual([])
    expect(within(map).queryAllByRole('button')).toEqual([])
    // The answer was only held back: once it arrives the stops are listed.
    await act(async () => release(new Response(JSON.stringify(plannedRoadmaps['planned-course']), { status: 200 })))
    await within(w).findByRole('list', { name: 'Stops of First Room' })
    expect(within(map).getAllByText('Coming soon')).toHaveLength(PLANNED_STOPS)
  })

  it('shows each season of a planned course as Coming soon when its roadmap request fails', async () => {
    boot(`/course/${PLANNED}`, 1280, servePlanned(false))
    const w = await dialog('Roadmap')
    const map = within(w).getByRole('list', { name: 'Roadmap' })
    // A request still in flight shows this same screen, so wait for the failure itself: every request for this
    // course's roadmap has been answered with the 500, and the app has had a turn to take the refusal in.
    const answers = () =>
      vi.mocked(fetch).mock.settledResults.flatMap((r, i) => {
        if (String(vi.mocked(fetch).mock.calls[i]![0]) !== '/api/courses/planned-course/roadmap') return []
        return [r.type === 'fulfilled' ? r.value.status : r.type]
      })
    await waitFor(() => expect([...new Set(answers())]).toEqual([500]))
    await act(async () => {
      await new Promise((settle) => setTimeout(settle, 0))
    })
    expect(within(map).getByText('Season 1: First Room')).toBeInTheDocument()
    expect(within(map).getByText('Season 2: Second Room')).toBeInTheDocument()
    expect(within(map).getAllByText('Coming soon')).toHaveLength(2)
    expect(map.querySelectorAll('ol.episodes')).toHaveLength(0)
    expect(within(map).queryAllByRole('link')).toEqual([])
    expect(within(map).queryAllByRole('button')).toEqual([])
  })

  it('in a mixed course opens the published stops and marks the rest Coming soon', async () => {
    boot(`/course/${MIXED}`, 1280, servePlanned(true))
    const w = await dialog('Roadmap')
    const open = await within(w).findByRole('list', { name: 'Stops of Open Room' })
    await within(open).findByText('1.3 Open Stop 3')
    expect(within(open).getByRole('link', { name: 'Lecture, 1.2' })).toHaveAttribute('href', `/course/${MIXED}/m-e2/lecture`)
    expect(within(open).getAllByText('Coming soon')).toHaveLength(1)
    const later = within(w).getByRole('list', { name: 'Stops of Later Room' })
    expect(within(later).getAllByText('Coming soon')).toHaveLength(2)
    expect(within(later).queryAllByRole('link')).toEqual([])
  })

  it('bookmarks a cheat sheet or a deck: it lies on the desk and is listed in Notes, until the bookmark is taken off', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    await screen.findByRole('group', { name: 'Campus map' })
    expect(folders()).toEqual([])
    const user = userEvent.setup()
    const mark = within(w).getByRole('button', { name: 'Bookmark Flash cards, 1.4' })
    expect(mark).toHaveAttribute('aria-pressed', 'false')
    await user.click(mark)
    expect(mark).toHaveAttribute('aria-pressed', 'true')
    expect(folders()).toEqual(['Flash cards: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked'])
    await act(() => router.navigate('/notes'))
    const notes = await dialog('Notes')
    expect(within(notes).getByRole('link', { name: 'Flash cards, 1.4: Maths of S1 E4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/deck`)
    await user.click(within(notes).getByRole('button', { name: 'Remove bookmark: Flash cards, 1.4: Maths of S1 E4' }))
    expect(folders()).toEqual([])
    await act(() => router.navigate(`/course/${LARGE}`))
    expect(within(await dialog('Roadmap')).getByRole('button', { name: 'Bookmark Flash cards, 1.4' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('keeps the toggle text "Bookmark" either way, the pressed state telling which (its name holds its text)', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    const mark = within(w).getByRole('button', { name: 'Bookmark Cheat sheet, 1.2' })
    expect(mark).toHaveTextContent('Bookmark')
    await userEvent.setup().click(mark)
    expect(mark).toHaveAttribute('aria-pressed', 'true')
    expect(mark).toHaveTextContent('Bookmark')
  })

  it('says the desk is full at eight folders, and turns off the Bookmark of every folder not on it', async () => {
    const eight = [1, 2, 3, 4].flatMap((e) => ['handout', 'deck'].map((part) => ({ id: `b${e}${part}`, episode: `s1-e${e}`, part })))
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { [LARGE]: { notes: [], reminders: [], bookmarks: eight } } }))
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    expect(within(w).getByText('Your desk holds eight folders. Take one off to add another.')).toBeInTheDocument()
    expect(within(w).getByRole('button', { name: 'Bookmark Flash cards, 1.5' })).toBeDisabled()
    const on = within(w).getByRole('button', { name: 'Bookmark Flash cards, 1.4' })
    expect(on).toBeEnabled()
    await userEvent.setup().click(on)
    expect(within(w).getByRole('button', { name: 'Bookmark Flash cards, 1.5' })).toBeEnabled()
    expect(within(w).queryByText('Your desk holds eight folders. Take one off to add another.')).toBeNull()
  })

  it('counts only the folders on the desk: a bookmark of an episode no longer listed leaves room', async () => {
    const six = [1, 2, 3].flatMap((e) => ['handout', 'deck'].map((part) => ({ id: `b${e}${part}`, episode: `s1-e${e}`, part })))
    // Eight folders on the desk, and a ninth bookmark for an episode the course no longer has.
    const marks = [...six, { id: 'b4', episode: 's1-e4', part: 'handout' }, { id: 'b4d', episode: 's1-e4', part: 'deck' }, { id: 'old', episode: 'gone', part: 'deck' }]
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { [LARGE]: { notes: [], reminders: [], bookmarks: marks } } }))
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    expect(within(w).getByText('Your desk holds eight folders. Take one off to add another.')).toBeInTheDocument()
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Bookmark Cheat sheet, 1.4' }))
    expect(within(w).queryByText('Your desk holds eight folders. Take one off to add another.')).toBeNull()
    const add = within(w).getByRole('button', { name: 'Bookmark Flash cards, 1.5' })
    expect(add).toBeEnabled()
    await userEvent.setup().click(add)
    expect(add).toHaveAttribute('aria-pressed', 'true')
  })

  it("picking Season 2 sets the season test on the teacher's desk", async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    await screen.findByRole('group', { name: 'Campus map' })
    expect(screen.queryByRole('button', { name: 'Season test: Season 2, Large Course' })).toBeNull()
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Season 2, 9 episodes' }))
    expect(within(w).getByRole('button', { name: 'Season 2, 9 episodes' })).toHaveAttribute('aria-pressed', 'true')
    expect(await btn('Season test: Season 2, Large Course')).toBeInTheDocument()
  })

  it('keeps the picked season when the window is closed and opened again', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Season 3, 9 episodes' }))
    await user.click(within(w).getByRole('button', { name: 'Close Roadmap' }))
    await act(() => router.navigate(`/course/${LARGE}`))
    const again = await dialog('Roadmap')
    expect(within(again).getByRole('button', { name: 'Season 3, 9 episodes' })).toHaveAttribute('aria-pressed', 'true')
  })
})

const PULLED = '2026-11-05T23:30:00.000Z'
const localDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// A mark button is disabled until the device's progress belongs to the signed in account.
async function enabled(w: HTMLElement, name: string) {
  const b = await within(w).findByRole('button', { name })
  await vi.waitFor(() => expect(b).toBeEnabled())
  return b
}

describe('recording progress in the Roadmap window', () => {
  const me = { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }

  it('signed out: the Roadmap offers no Mark tick, since a mark cannot be saved; the Bookmark ticks stay', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Roadmap')
    await within(w).findByRole('list', { name: 'Stops of Season 1' })
    expect(within(w).queryAllByRole('button', { name: /^Mark / })).toHaveLength(0) // rule: no-mark-tick-while-signed-out
    expect(within(w).getAllByRole('button', { name: /^Bookmark /i }).length).toBeGreaterThan(0)
    expect(within(w).getAllByRole('link', { name: /^Lecture, 1\.\d+$/ })).toHaveLength(9)
    expect(within(w).getByRole('status')).toBeEmptyDOMElement()
    expect(await new ProgressDb('lls-progress').progress.count()).toBe(0) // nothing is saved
    expect(posts.filter((u) => u.startsWith('/api/sync'))).toEqual([])
  })

  it('signed in: the mark is pushed to the server with the CSRF header and the account is adopted', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    const sent: { url: string; csrf: string | null; body: any }[] = []
    boot(`/course/${LARGE}`, 1280, (url, init) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        sent.push({ url, csrf: new Headers(init.headers).get('X-CSRF-Token'), body: JSON.parse(String(init.body)) })
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
    })
    const w = await dialog('Roadmap')
    await userEvent.setup().click(await enabled(w, 'Mark flash cards done, 1.2'))
    await vi.waitFor(() => expect(sent.some((c) => c.url === '/api/sync/push' && c.body.changes.length === 1)).toBe(true))
    const push = sent.find((c) => c.url === '/api/sync/push' && c.body.changes.length === 1)!
    expect(push.csrf).toBe('tok')
    expect(push.body.changes[0].key).toEqual({ courseSlug: 'large-course', episodeSlug: 's1-e2' })
    expect(push.body.changes[0].row.deckDoneAt).toMatch(/^\d{4}-/)
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  it('signed in: progress from another device shows up after the pull', async () => {
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/pull')
        return new Response(
          JSON.stringify({ changes: [{ seq: 1, entity: 'episode_progress', key: { courseSlug: 'large-course', episodeSlug: 's1-e5' }, op: 'upsert', row: { lectureDoneAt: PULLED, handoutSeenAt: null, deckDoneAt: null } }], userId: 'u1', lastSeq: 1, more: false }),
          { status: 200 },
        )
      if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 1 }), { status: 200 })
    })
    const w = await dialog('Roadmap')
    const ep5 = within(w).getByText('1.5 S1 E5').closest('li')!
    const done = await within(ep5).findByText(`Finished ${localDate(PULLED)}`, {}, { timeout: 4000 })
    expect(done).toBeInTheDocument()
    expect(done.querySelector('svg.tick-box')).toHaveClass('ticked')
  })

  it('asks who is signed in again when the server says the cookie belongs to someone else', async () => {
    const other = { ...me, id: 'u2', email: 'b@example.com' }
    let meCalls = 0
    const expects: unknown[] = []
    boot(`/course/${LARGE}`, 1280, (url, init) => {
      if (url === '/api/me') return new Response(JSON.stringify(++meCalls === 1 ? me : other), { status: 200 })
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        const b = JSON.parse(String(init.body))
        expects.push(b.expectUser)
        if (b.expectUser !== 'u2') return new Response(JSON.stringify({ error: 'wrong_user' }), { status: 409 })
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u2', applied: 0, skipped: 0, lastSeq: 0 } : { userId: 'u2', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
    })
    await dialog('Roadmap')
    await vi.waitFor(() => expect(meCalls).toBeGreaterThanOrEqual(2), { timeout: 4000 })
    await vi.waitFor(() => expect(expects).toContain('u2'), { timeout: 4000 })
    expect(expects).not.toContain('u1') // the stale account is caught before any sync request
  })

  it('sign out waits for the sync in flight to end before the session is ended', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let gated = false
    const seen: string[] = []
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 }), { status: 200 })
      if (url === '/api/sync/pull') {
        const answer = () => new Response(JSON.stringify({ userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
        if (gated) return answer()
        gated = true
        return gate.then(answer) as never
      }
      if (url === '/api/auth/logout') {
        seen.push(url)
        return new Response(null, { status: 204 })
      }
    })
    await dialog('Roadmap')
    await vi.waitFor(() => expect(gated).toBe(true)) // the first sync is now waiting on the server
    await act(() => router.navigate('/registrar'))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Sign out' }))
    await new Promise((r) => setTimeout(r, 150))
    expect(seen).toEqual([]) // held back by the sync in flight
    release()
    await vi.waitFor(() => expect(seen).toEqual(['/api/auth/logout']))
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  it('on an explicit sign out: one last push first, then the progress is cleared from the device', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    let signedIn = true
    const order: string[] = []
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return signedIn ? new Response(JSON.stringify(me), { status: 200 }) : undefined
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        order.push(url)
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
      if (url === '/api/auth/logout') {
        order.push(url)
        signedIn = false
        return new Response(null, { status: 204 })
      }
    })
    const user = userEvent.setup()
    const w = await dialog('Roadmap')
    await user.click(await enabled(w, 'Mark lecture finished, 1.3'))
    expect(await within(w).findByText(/^Finished /)).toBeInTheDocument()
    await act(() => router.navigate('/registrar'))
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await vi.waitFor(() => expect(order).toContain('/api/auth/logout'))
    expect(order.lastIndexOf('/api/sync/push')).toBeLessThan(order.indexOf('/api/auth/logout'))
    await act(() => router.navigate(`/course/${LARGE}`))
    const again = await dialog('Roadmap')
    // Signed out now: the device's progress is gone, and the Roadmap offers no Mark tick.
    await vi.waitFor(async () => expect(await new ProgressDb('lls-progress').progress.count()).toBe(0))
    await vi.waitFor(() => expect(within(again).queryByText(/^Finished /)).toBeNull())
    await vi.waitFor(() => expect(within(again).queryByRole('button', { name: 'Mark lecture finished, 1.3' })).toBeNull())
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })
})

describe('opening windows from the classroom', () => {
  it('a course building opens the Roadmap window, and the address follows', async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    expect(await dialog('Roadmap')).toBeInTheDocument()
    expect(where()).toBe(`/course/${LARGE}`)
  })

  it('the lecture screen opens the Roadmap window', async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn('Close Roadmap'))
    await user.click(await btn(`Roadmap: ${STOPS} stops, 0 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20, Large Course`))
    expect(await dialog('Roadmap')).toBeInTheDocument()
  })

  it('a served roadmap adds its stops still to come to the screen, and its extra season to the name', async () => {
    boot('/', 1280, serveMap)
    expect(await btn(`Roadmap: ${STOPS + 1} stops, 0 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21, Large Course`)).toBeInTheDocument()
  })

  it.each([
    ['deck', 'Flash cards: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked', `/course/${LARGE}/s1-e4/deck`],
    ['handout', 'Cheat sheet: 1.6, lesson Maths of S1 E6, Season 1, Large Course, bookmarked', `/course/${LARGE}/s1-e6/handout`],
  ])('a bookmarked %s on the desk opens its part in the Episode window', async (part, folder, page) => {
    const episode = part === 'deck' ? 's1-e4' : 's1-e6'
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { [LARGE]: { notes: [], reminders: [], bookmarks: [{ id: 'b1', episode, part }] } } }))
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn(folder))
    await vi.waitFor(() => expect(where()).toBe(page))
    // The test server serves no episode, so the window says it could not load it.
    const w = await dialog(folder.split(':')[0]!)
    expect(await within(w).findByRole('alert')).toHaveTextContent('Could not load this episode')
  })

  it("the whiteboard opens today's lesson: the first one not done", async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn("Whiteboard: today's lesson, 1.1, Maths of S1 E1, Open lesson, Large Course"))
    await vi.waitFor(() => expect(where()).toBe(`/course/${LARGE}/s1-e1/lecture`))
  })

  it("the whiteboard moves on to the next lesson once the learner finishes today's", async () => {
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return new Response(JSON.stringify({ id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }), { status: 200 })
      if (url.startsWith('/api/sync/')) return new Response(null, { status: 503 })
    })
    const w = await dialog('Roadmap')
    const user = userEvent.setup()
    await user.click(await enabled(w, 'Mark lecture finished, 1.1'))
    await user.click(await enabled(w, 'Mark flash cards done, 1.1'))
    expect(await btn("Whiteboard: today's lesson, 1.2, Maths of S1 E2, Open lesson, Large Course")).toBeInTheDocument()
    expect(await btn(`Roadmap: ${STOPS} stops, 1 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20, Large Course`)).toBeInTheDocument()
  })

  it('the desk opens Notes; the TA cubicle opens Notes with the TA panel focused', async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn('Your desk: notes, reminders and bookmarks, Large Course'))
    const notes = await dialog('Notes')
    expect(within(notes).getByRole('combobox', { name: 'Course' })).toHaveValue(LARGE)
    expect(notes.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(within(notes).getByRole('region', { name: 'TA chat' }))
    await user.click(await btn('TA: opening soon, Large Course'))
    expect(within(notes).getByRole('region', { name: 'TA chat' })).toHaveFocus()
  })
})

describe('the Notes window', () => {
  it('keeps notes, bookmarks and reminders for the course on this device, and says so', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    expect(within(w).getByText(/your notes are kept on this device/i)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(await within(w).findByLabelText('New note'), 'Base case first')
    await user.click(within(within(w).getByRole('region', { name: 'Notes' })).getByRole('button', { name: 'Add' }))
    await user.type(within(w).getByLabelText('Bookmark title'), 'Proofs')
    await user.type(within(w).getByLabelText('Bookmark address'), 'https://example.com/p')
    await user.click(within(within(w).getByRole('region', { name: 'Bookmarks' })).getByRole('button', { name: 'Add' }))
    await user.type(within(w).getByLabelText('New reminder'), 'Revise Ep 2')
    await user.click(within(within(w).getByRole('region', { name: 'Reminders' })).getByRole('button', { name: 'Add' }))
    expect(within(w).getByText('Base case first')).toBeInTheDocument()
    expect(within(w).getByRole('link', { name: 'Proofs' })).toHaveAttribute('href', 'https://example.com/p')
    expect(within(w).getByText('Revise Ep 2')).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    const course = Object.keys(saved.courses)[0]!
    expect(saved.courses[course].notes[0].text).toBe('Base case first')
    expect(saved.courses[course].bookmarks).toHaveLength(1)
    expect(saved.courses[course].reminders).toHaveLength(1)
    await user.click(within(w).getByRole('button', { name: 'Remove note: Base case first' }))
    expect(within(w).queryByText('Base case first')).toBeNull()
  })

  it('lists a bookmark whose episode the course no longer has, so it can be taken off', async () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify({ v: 1, courses: { [LARGE]: { notes: [], reminders: [], bookmarks: [{ id: 'b1', episode: 'gone', part: 'deck' }] } } }))
    boot('/notes')
    const w = await dialog('Notes')
    const user = userEvent.setup()
    await user.selectOptions(await within(w).findByRole('combobox', { name: 'Course' }), LARGE)
    expect(within(w).getByText('Flash cards of an episode no longer in the course')).toBeInTheDocument()
    await user.click(within(w).getByRole('button', { name: 'Remove bookmark: Flash cards of an episode no longer in the course' }))
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).courses[LARGE].bookmarks).toEqual([])
  })

  it('shows what another tab saved, so a change here cannot write over it', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const course = ((await within(w).findByRole('combobox', { name: 'Course' })) as HTMLSelectElement).value
    const saved = { v: 1, courses: { [course]: { notes: [{ id: 'n1', text: 'Written in the other tab', at: '2026-11-07T10:00:00.000Z' }], bookmarks: [], reminders: [] } } }
    act(() => {
      localStorage.setItem(NOTES_KEY, JSON.stringify(saved))
      window.dispatchEvent(new StorageEvent('storage', { key: NOTES_KEY }))
    })
    expect(within(w).getByText('Written in the other tab')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(within(w).getByLabelText('New note'), 'Written here')
    await user.click(within(within(w).getByRole('region', { name: 'Notes' })).getByRole('button', { name: 'Add' }))
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).courses[course].notes.map((n: { text: string }) => n.text)).toEqual(['Written in the other tab', 'Written here'])
  })

  it('shows what an older tab saved under the v1 key, and keeps a note it saved there', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const course = ((await within(w).findByRole('combobox', { name: 'Course' })) as HTMLSelectElement).value
    act(() => {
      localStorage.setItem('lls.notes.v1', JSON.stringify({ v: 1, courses: { [course]: { notes: [{ id: 'n1', text: 'Written by the old build', at: '2026-11-07T10:00:00.000Z' }], bookmarks: [], reminders: [] } } }))
      window.dispatchEvent(new StorageEvent('storage', { key: 'lls.notes.v1' }))
    })
    expect(within(w).getByText('Written by the old build')).toBeInTheDocument()
    // Merged into v2, which holds it now; the v1 blob is left to its writer.
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).courses[course].notes.map((n: { text: string }) => n.text)).toEqual(['Written by the old build'])
  })

  it('opens with storage blocked (reading localStorage throws): the window renders and a note added lasts the visit', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
    try {
      boot('/notes')
      const w = await dialog('Notes')
      expect(screen.queryByText(/something went wrong/i)).toBeNull()
      const user = userEvent.setup()
      await user.type(await within(w).findByLabelText('New note'), 'Kept for this visit')
      await user.click(within(within(w).getByRole('region', { name: 'Notes' })).getByRole('button', { name: 'Add' }))
      expect(within(w).getByText('Kept for this visit')).toBeInTheDocument()
    } finally {
      vi.restoreAllMocks()
      resetStandIn() // the substitute held in memory is a module singleton; it must not leak into the next test
    }
  })

  it('says under the heading only that the notes are kept on this device', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const side = within(w).getByRole('region', { name: 'Your notes' })
    expect(within(side).getByText('Your notes are kept on this device.')).toBeInTheDocument()
    expect(within(side).queryByText(/server side arrives/)).toBeNull()
  })

  it('shows the TA panel as a plain coming soon line, with no box and no Send', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const ta = within(w).getByRole('region', { name: 'TA chat' })
    expect(within(ta).getByText('TA: coming soon')).toBeInTheDocument()
    expect(within(ta).queryByLabelText('Ask the TA')).toBeNull()
    expect(within(ta).queryByRole('button', { name: 'Send' })).toBeNull()
    expect(within(ta).queryByRole('textbox')).toBeNull()
  })

  it('Escape while typing a note leaves the box and keeps the words; the next Escape closes the window', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const user = userEvent.setup()
    expect(w).toHaveAccessibleDescription(expect.stringContaining('Escape closes the window you are in. In a box or a list, the first Escape leaves it and keeps your text; the next one closes the window. While a desk folder tooltip shows, the first Escape only dismisses it.'))
    const box = await within(w).findByLabelText('New note')
    await user.type(box, 'half a note')
    expect(box).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(w)
    expect(box).toHaveValue('half a note')
    // Focus is on the window itself: out of the box, and never dropped on the page body.
    expect(w).toHaveFocus()
    expect(where()).toBe('/notes')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes' })).toBeNull()
    expect(where()).toBe('/')
  })

  it('Escape leaves every kind of field first: the course list, a one line box, and text edited in place', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const user = userEvent.setup()
    const inPlace = document.createElement('div')
    inPlace.setAttribute('contenteditable', 'true')
    inPlace.tabIndex = 0
    w.querySelector('.win-body')!.append(inPlace)
    for (const field of [await within(w).findByRole('combobox', { name: 'Course' }), within(w).getByLabelText('Bookmark title'), inPlace]) {
      act(() => field.focus())
      expect(field).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(w)
      expect(w).toHaveFocus()
    }
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes' })).toBeNull()
  })

  // An open course list is drawn by the browser, and some browsers (Chromium on Linux, measured for LLS-96) keep the
  // Escape press that shuts it: the page gets the release alone. The release with no press is that Escape.
  it('Escape that shut the open course list, seen only as the key coming up, leaves the list for the window; the next Escape closes it', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const list = await within(w).findByRole('combobox', { name: 'Course' })
    act(() => list.focus())
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(w)
    expect(w).toHaveFocus()
    fireEvent.keyDown(w, { key: 'Escape' })
    fireEvent.keyUp(w, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Notes' })).toBeNull()
  })

  it('the key coming up after a press the page saw does nothing more, and one press covers one release only', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const list = await within(w).findByRole('combobox', { name: 'Course' })
    act(() => list.focus())
    // A press the page saw and left alone (text being composed), so focus is still on the list when keys come up.
    fireEvent.keyDown(list, { key: 'Escape', isComposing: true })
    // Another key comes up first: it moves nothing, and it does not use up the press.
    fireEvent.keyUp(list, { key: 'Enter' })
    expect(list).toHaveFocus()
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(list).toHaveFocus()
    // That release used the press up: the next Escape to come up alone is the one that shut the list.
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(w).toHaveFocus()
  })

  it('the key coming up alone on a box is not ours: a box is not drawn by the browser, so its Escape always arrives as a press', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const list = await within(w).findByRole('combobox', { name: 'Course' })
    const box = within(w).getByLabelText('New note')
    act(() => box.focus())
    fireEvent.keyUp(box, { key: 'Escape' })
    expect(box).toHaveFocus()
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(w)
    // The same release on the list does move focus, so the rule was listening all along.
    act(() => list.focus())
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(w).toHaveFocus()
  })

  it('the key coming up after a press that another part stopped on its way down is still a press the page saw', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const list = await within(w).findByRole('combobox', { name: 'Course' })
    act(() => list.focus())
    const stop = (e: Event) => e.stopPropagation()
    document.addEventListener('keydown', stop, true)
    fireEvent.keyDown(list, { key: 'Escape' })
    document.removeEventListener('keydown', stop, true)
    // Stopped before the window manager's own Escape, so nothing moved yet.
    expect(list).toHaveFocus()
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(list).toHaveFocus()
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(w).toHaveFocus()
  })

  // The press that closes a window hands focus back to what opened it; its release then lands on that opener.
  it('the key coming up on the list, after its press closed a window the list opened, does nothing more: one Escape is one step', async () => {
    boot('/notes')
    const notes = await dialog('Notes')
    const list = await within(notes).findByRole('combobox', { name: 'Course' })
    act(() => list.focus())
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    expect(reg).toHaveFocus()
    fireEvent.keyDown(reg, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull())
    await waitFor(() => expect(list).toHaveFocus())
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(list).toHaveFocus()
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(notes)
  })

  it('the key coming up is left alone while text is composed or when another part claimed it, and a press is forgotten once the page loses the keyboard', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const list = await within(w).findByRole('combobox', { name: 'Course' })
    act(() => list.focus())
    fireEvent.keyUp(list, { key: 'Escape', isComposing: true })
    expect(list).toHaveFocus()
    const claim = (e: Event) => e.preventDefault()
    window.addEventListener('keyup', claim, true)
    fireEvent.keyUp(list, { key: 'Escape' })
    window.removeEventListener('keyup', claim, true)
    expect(list).toHaveFocus()
    // A press whose release went to another app must not swallow the next Escape that shuts the list.
    fireEvent.keyDown(list, { key: 'Escape', isComposing: true })
    fireEvent.blur(window)
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(w).toHaveFocus()
  })

  it('the key coming up on a course list in a window behind is left alone', async () => {
    boot('/notes')
    const notes = await dialog('Notes')
    const list = await within(notes).findByRole('combobox', { name: 'Course' })
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    expect(reg).toHaveFocus()
    fireEvent.keyUp(list, { key: 'Escape' })
    expect(reg).toHaveFocus()
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
  })

  it.each([
    ['a tick box', () => Object.assign(document.createElement('input'), { type: 'checkbox' })],
    ['a radio button', () => Object.assign(document.createElement('input'), { type: 'radio' })],
    ['a slider', () => Object.assign(document.createElement('input'), { type: 'range' })],
    ['an input that is a button', () => Object.assign(document.createElement('input'), { type: 'submit' })],
    [
      'text marked as not editable',
      () => {
        const d = document.createElement('div')
        d.setAttribute('contenteditable', 'false')
        d.tabIndex = 0
        return d
      },
    ],
  ])('Escape from %s closes the window at once: there is no text to keep', async (_name, make) => {
    boot('/notes')
    const w = await dialog('Notes')
    await within(w).findByLabelText('New note')
    const el = make()
    w.querySelector('.win-body')!.append(el)
    act(() => el.focus())
    expect(el).toHaveFocus()
    fireEvent.keyDown(el, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Notes' })).toBeNull()
  })

  it.each([
    ['isComposing', { isComposing: true }],
    ['key code 229', { keyCode: 229 }],
  ])('Escape that cancels text still being composed (%s) is left to the keyboard: focus stays in the box and the window stays', async (_name, init) => {
    boot('/notes')
    const w = await dialog('Notes')
    const box = await within(w).findByLabelText('New note')
    act(() => box.focus())
    const sent = fireEvent.keyDown(box, { key: 'Escape', ...init })
    expect(box).toHaveFocus()
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(w)
    // Not claimed either: the key is left for the keyboard that is composing.
    expect(sent).toBe(true)
    // The same key once composing is over leaves the box as usual.
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(w).toHaveFocus()
  })

  it('Escape from a button in the window closes it at once, as before', async () => {
    boot('/notes')
    const w = await dialog('Notes')
    const user = userEvent.setup()
    await within(w).findByLabelText('New note')
    const add = within(within(w).getByRole('region', { name: 'Notes' })).getByRole('button', { name: 'Add' })
    act(() => add.focus())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes' })).toBeNull()
  })
})

describe('the Roadmap window marks, signed in', () => {
  const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
  let meId = 'u1'
  const signedIn = (url: string) => {
    if (url === '/api/me') return new Response(JSON.stringify({ ...me, id: meId }), { status: 200 })
    if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 }), { status: 200 })
    if (url === '/api/sync/pull') return new Response(JSON.stringify({ userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
    return serveMap(url)
  }
  // Every mark the stores made, as the promises they returned.
  let marks: Promise<void>[]
  beforeEach(() => {
    marks = []
    const real = storeModule.createProgressStore
    vi.spyOn(storeModule, 'createProgressStore').mockImplementation((...args) => {
      const store = real(...args)
      const mark = store.mark
      store.mark = (...a) => {
        const p = mark(...a)
        marks.push(p)
        return p
      }
      return store
    })
  })
  const rows = () => new ProgressDb('lls-progress').progress.toArray()
  const owner = () => new ProgressDb('lls-progress').meta.get('owner')

  it('writes the mark when the device belongs to the signed in account', async () => {
    meId = 'u1'
    boot(`/course/${LARGE}`, 1280, signedIn)
    const w = await dialog('Roadmap')
    const mark = await within(w).findByRole('button', { name: 'Mark lecture finished, 1.1' })
    await waitFor(async () => expect((await owner())?.value).toBe('u1'))
    await waitFor(() => expect(mark).toBeEnabled())
    await userEvent.click(mark)
    await waitFor(async () => expect(await rows()).toHaveLength(1))
  })

  it('is refused and writes no row when the device now belongs to another account', async () => {
    meId = 'u1'
    boot(`/course/${LARGE}`, 1280, signedIn)
    const w = await dialog('Roadmap')
    const mark = await within(w).findByRole('button', { name: 'Mark lecture finished, 1.1' })
    await waitFor(async () => expect((await owner())?.value).toBe('u1'))
    await waitFor(() => expect(mark).toBeEnabled())
    // Another tab signed in as someone else: the device and the cookie both changed, and this tab has not heard yet.
    meId = 'other'
    await new ProgressDb('lls-progress').meta.put({ key: 'owner', value: 'other' })
    // fireEvent, not userEvent: the click lands at once, before the boot sync still in flight can ask /api/me
    // again and re-render the tab as the new account. What makes the control deterministic is the next assertion,
    // that the store's mark rejected: it does not depend on how the page looks afterwards.
    fireEvent.click(mark)
    await waitFor(() => expect(marks).toHaveLength(1))
    await expect(marks[0]).rejects.toBeInstanceOf(StaleSessionError) // the positive sign: the store refused it
    expect(await rows()).toEqual([])
  })
})

// The lecture read as pages has no video of its own: the Roadmap of its course plays it (docs/specs/episode-pages.md,
// "Video first lecture"). The real catalogue and episodes are served here; the episode with no video of its own is given one.
describe('the lecture video in the Roadmap', () => {
  const ESS = '/course/mathematics/essential-maths'
  const EP = 'logs-turn-products-into-sums'
  const V: PublishedVideo = { course: 'essential-maths', episode: EP, title: 'Logs, on video', durationSeconds: 433 }
  const SRC = `/api/courses/essential-maths/episodes/${EP}/video`
  const serve = (url: string) => {
    if (url === '/api/catalogue') return new Response(JSON.stringify(realCatalogue()), { status: 200 })
    const m = /^\/api\/courses\/([^/]+)\/episodes\/([^/]+)$/.exec(url)
    if (!m) return undefined
    const e = structuredClone(realEpisode(decodeURIComponent(m[1]!), decodeURIComponent(m[2]!))!)
    e.lecture.video = { file: 'x.mp4', captions: 'video/captions.vtt', poster: 'video/poster.png', durationSeconds: 433 }
    return new Response(JSON.stringify(e), { status: 200 })
  }
  beforeEach(() => {
    publishVideo(null)
    forgetPlaces()
    resetLectureMode()
  })
  const panel = () => screen.queryByRole('region', { name: 'Lecture video' })
  const roadmap = async () => dialog('Roadmap')

  it('shows the player for the video published for the course of the Roadmap, above the seasons', async () => {
    publishVideo(V)
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const p = within(w).getByRole('region', { name: 'Lecture video' })
    expect(within(p).getByRole('heading', { level: 4, name: 'Lecture video' })).toBeInTheDocument()
    expect(within(p).getByText('Logs, on video')).toBeInTheDocument()
    expect(p.querySelectorAll('video')).toHaveLength(1)
    expect(p.querySelector('video')).toHaveAttribute('src', SRC)
    expect(within(p).getByRole('figure', { name: 'Video, 7 min 13 s' })).toBeInTheDocument()
    expect(p).toHaveClass('no-print')
    const seasons = within(w).getByRole('heading', { level: 4, name: 'Which season are you on?' })
    expect(p.compareDocumentPosition(seasons) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows nothing for no video, for another course, and once the video is taken back', async () => {
    boot(ESS, 1280, serve)
    await roadmap()
    expect(panel()).toBeNull()
    act(() => publishVideo({ ...V, course: 'math-101' }))
    expect(panel()).toBeNull() // rule: panel-only-for-the-roadmaps-course
    act(() => publishVideo(V))
    expect(panel()).not.toBeNull()
    act(() => publishVideo(null))
    expect(panel()).toBeNull()
  })

  it('comes from the lecture button: the Roadmap opens with the player in focus, and goes when the Episode window closes', async () => {
    localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode: 'pages' }))
    const focused: Element[] = []
    const real = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      focused.push(this)
      if (this.tagName === 'VIDEO') this.tabIndex = 0 // a browser lets a video with controls take focus; jsdom needs telling
      real.call(this, o)
    })
    boot(`${ESS}/${EP}/lecture`, 1280, serve)
    const lecture = await screen.findByRole('dialog', { name: 'Lecture' })
    await userEvent.setup().click(await within(lecture).findByRole('button', { name: 'Watch the video in the Roadmap' }))
    const w = await roadmap()
    const video = await waitFor(() => {
      const v = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')
      expect(v).not.toBeNull()
      return v!
    })
    expect(where()).toBe(ESS)
    expect(focused.at(-1), 'the last thing to take focus').toBe(video)
    expect(video).toHaveFocus() // rule: watch-button-focuses-the-player
    expect(lecture.querySelector('video')).toBeNull()
    await userEvent.setup().click(within(lecture).getByRole('button', { name: /^Close / }))
    await waitFor(() => expect(panel()).toBeNull())
    expect(publishedVideo()).toBeNull()
  })

  it('pauses a playing video when the Roadmap is hidden', async () => {
    publishVideo(V)
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const video = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')!
    Object.defineProperty(video, 'paused', { value: false, configurable: true })
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => {})
    await userEvent.setup().click(within(w).getByRole('button', { name: /^Minimise / }))
    expect(pause).toHaveBeenCalledTimes(1) // rule: hidden-video-pauses
  })

  it('pauses a playing video on a phone when the lecture comes back to the front', async () => {
    publishVideo(V)
    boot(ESS, 390, serve)
    const w = await roadmap()
    const video = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')!
    Object.defineProperty(video, 'paused', { value: false, configurable: true })
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => {})
    await act(async () => router.navigate(`${ESS}/${EP}/lecture`))
    await screen.findByRole('dialog', { name: 'Lecture' })
    await waitFor(() => expect(pause).toHaveBeenCalled())
  })

  it('starts the player at the second it was left at', async () => {
    rememberPlace(SRC, 5)
    publishVideo(V)
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const video = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')!
    expect(video.currentTime).toBe(0) // not set on mount: a browser ignores it before the length is known
    fireEvent.loadedMetadata(video)
    expect(video.currentTime).toBe(5)
  })

  it('moves focus to the Roadmap heading when the panel goes while focus is in it', async () => {
    publishVideo(V)
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const video = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')!
    video.tabIndex = 0 // a browser lets a video with controls take focus; jsdom needs telling
    video.focus()
    expect(video).toHaveFocus()
    act(() => publishVideo(null))
    expect(within(w).getByRole('heading', { level: 3 })).toHaveFocus() // rule: panel-gone-focus-goes-to-the-heading
  })

  it('keeps the player in focus when the Roadmap was open on another course (LLS-167 review)', async () => {
    localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode: 'pages' }))
    boot('/course/mathematics/math-101', 1280, serve).unmount() // the Roadmap stays stored, on another course
    const focused: Element[] = []
    const real = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      focused.push(this)
      if (this.tagName === 'VIDEO') {
        this.tabIndex = 0 // a browser lets a video with controls take focus; jsdom needs telling
        const body = this.closest('.win-body')
        if (body) body.scrollTop = 250 // and focus scrolls the player into view
      }
      real.call(this, o)
    })
    boot(`${ESS}/${EP}/lecture`, 1280, serve)
    const lecture = await screen.findByRole('dialog', { name: 'Lecture' })
    await userEvent.setup().click(await within(lecture).findByRole('button', { name: 'Watch the video in the Roadmap' }))
    const w = await roadmap()
    const video = await waitFor(() => {
      const v = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')
      expect(v).not.toBeNull()
      return v!
    })
    expect(focused).toContain(video)
    expect(focused.at(-1), 'the last thing to take focus').toBe(video)
    expect(video).toHaveFocus() // rule: followed-course-leaves-the-player-focus
    expect(video.closest('.win-body')!.scrollTop).toBe(250) // the new course starts at the top, but not by scrolling the focused player out of sight (rule: followed-course-leaves-the-player-in-view)
  })

  it('clears a pending watch request once focus was tried on the player, even when focus did not take', async () => {
    publishVideo({ ...V, durationSeconds: 433 })
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const v = within(w).getByRole('region', { name: 'Lecture video' }).querySelector('video')!
    const tried = vi.spyOn(v, 'focus').mockImplementation(() => {}) // focus is refused: nothing takes it
    act(() => requestWatch())
    await waitFor(() => expect(tried).toHaveBeenCalled())
    expect(v).not.toHaveFocus()
    await waitFor(() => expect(watchPending()).toBe(false)) // rule: tried-focus-clears-the-watch-request
  })

  it('clears a pending watch request when the panel has no video to focus, so a later show does not steal focus', async () => {
    publishVideo({ ...V, durationSeconds: 433 })
    boot(ESS, 1280, serve)
    const w = await roadmap()
    const section = within(w).getByRole('region', { name: 'Lecture video' })
    section.querySelector('video')?.remove() // the player failed: nothing to focus
    act(() => requestWatch())
    await waitFor(() => expect(watchPending()).toBe(false)) // rule: no-video-clears-the-watch-request
    expect(section.querySelector('[role="status"]')).toHaveFocus() // rule: no-video-focuses-the-failure-line
  })
})

describe('the closed places', () => {
  const CLOSED = [
    { id: 'library', title: 'Library', line: 'Every lecture, cheat sheet and flash card will sit on these shelves.', link: 'Read a lecture now', href: '/course/ai-engineering/large-course' },
    { id: 'stadium', title: 'Stadium', line: 'The whole campus will meet here for big matches. The turf is still being rolled.', link: 'Take a season test', href: '/course/ai-engineering/large-course/seasons/s1/test' },
    { id: 'pool', title: 'Swimming Pool', line: 'Laps between lectures. The tiles are down and the water is still filling.', link: 'Take a breath in the Meditation Room', href: '/place/meditation' },
    { id: 'hangout', title: 'Hang Out', line: 'Sit about, swap notes and share the last slice. The benches are on order.', link: 'Open your notes', href: '/notes' },
    { id: 'coffee', title: 'Coffee Shop', line: 'Fuel for a late study session. The kettle is still on.', link: 'See what Le Last Slice is', href: '/place/pizza' },
  ]
  for (const p of CLOSED) {
    it(`${p.title} shows its heading, one decorative picture, its line and one link`, async () => {
      boot(`/place/${p.id}`)
      const w = await dialog(p.title)
      expect(within(w).getByRole('heading', { name: 'Opening soon' })).toBeInTheDocument()
      expect(within(w).getByText(p.line)).toBeInTheDocument()
      const pictures = w.querySelectorAll('img')
      expect(pictures).toHaveLength(1)
      expect(pictures[0]!.getAttribute('alt')).toBe('')
      const box = PLACE_ART_BOX[placeById(p.id)!.picture!]!
      const [pw, ph] = [Number(pictures[0]!.getAttribute('width')), Number(pictures[0]!.getAttribute('height'))]
      expect(ph / pw, `${p.title} picture keeps the ratio of its viewBox`).toBeCloseTo(box[1] / box[0], 1) // rule: place-art-size-follows-viewbox
      await waitFor(() => expect(within(w).getAllByRole('link')).toHaveLength(1))
      const link = within(w).getByRole('link')
      expect(link).toHaveTextContent(p.link)
      expect(link).toHaveAttribute('href', p.href)
    })
  }

  it('with an empty catalogue the Library links back to the campus', async () => {
    boot('/place/library', 1280, (url) => (url === '/api/catalogue' ? new Response(JSON.stringify({ schools: [] }), { status: 200 }) : undefined))
    const w = await dialog('Library')
    await within(w).findByRole('link')
    expect(within(w).getByRole('link')).toHaveTextContent('Back to the campus')
    expect(within(w).getByRole('link')).toHaveAttribute('href', '/')
  })

  // A hidden school is not drawn, so a closed place never sends a learner to it (placeNext.ts).
  const withHidden = (hidden: (slug: string, k: number) => boolean) => (url: string) => {
    if (url !== '/api/catalogue') return undefined
    const schools = campusCatalogue.schools.map((q, k) => (hidden(q.slug, k) ? { ...q, hidden: true } : q))
    return new Response(JSON.stringify({ schools }), { status: 200 })
  }

  it.each([
    ['library', 'Library', 'Read a lecture now'],
    ['stadium', 'Stadium', 'Take a season test'],
  ] as const)('the %s skips a hidden school listed before a visible one', async (id, title, text) => {
    boot(`/place/${id}`, 1280, withHidden((_, k) => k === 0)) // rule: closed-place-next-skips-hidden
    const w = await dialog(title)
    const [first, second] = campusCatalogue.schools
    const link = await within(w).findByRole('link', { name: text })
    expect(link.getAttribute('href')!.startsWith(`/course/${second!.slug}/${second!.courses[0]!.slug}`)).toBe(true)
    expect(link.getAttribute('href')).not.toContain(`/${first!.slug}/`)
  })

  it.each([
    ['library', 'Library'],
    ['stadium', 'Stadium'],
  ] as const)('the %s links back to the campus when the only schools are hidden', async (id, title) => {
    boot(`/place/${id}`, 1280, withHidden(() => true))
    const w = await dialog(title)
    const link = await within(w).findByRole('link', { name: 'Back to the campus' })
    expect(link).toHaveAttribute('href', '/')
  })
})
