import 'fake-indexeddb/auto'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { realCatalogue, realEpisode, realTest } from '../episode/realEpisodes'
import { MIXED, PLANNED, plannedCatalogue, plannedRoadmaps } from '../iso/plannedFixture'
import { routes } from '../routes'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import { readingRect } from './geometry'
import { WELCOME_KEY } from '../product/welcome'
import { STORAGE_KEY } from './store'

// The Test window (docs/specs/practice-tests.md, "Addresses and the Test window") and the links to it in the
// Roadmap window (docs/specs/classroom.md, "The Roadmap window"): the whole app on a memory router, with the real
// catalogue and the sample course's real tests, as the server serves them.
campusTestBudget()

// The windows load their pages on demand; each is loaded once here, before any test opens its window.
beforeAll(() => Promise.all([import('../episode/EpisodePage'), import('../testpage/TestPage')]), 60_000)

const COURSE = '/course/sample-school/sample'
const SEASON_1 = `${COURSE}/seasons/season-1/test`
const SEASON_2 = `${COURSE}/seasons/season-2/test`
const FINAL = `${COURSE}/test`
const H = 760

let router: ReturnType<typeof createMemoryRouter>
function boot(path: string, o: { width?: number; planned?: boolean } = {}) {
  const width = o.width ?? 1280
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
      if (url === '/api/catalogue') return json(o.planned ? plannedCatalogue : realCatalogue())
      const map = /^\/api\/courses\/([^/]+)\/roadmap$/.exec(url)
      if (map && o.planned) return plannedRoadmaps[map[1]!] ? json(plannedRoadmaps[map[1]!]) : json({ error: 'roadmap' }, 404)
      const e = /^\/api\/courses\/([^/]+)\/episodes\/([^/]+)$/.exec(url)
      if (e) {
        const found = realEpisode(decodeURIComponent(e[1]!), decodeURIComponent(e[2]!))
        return found ? json(found) : json({ error: 'episode' }, 404)
      }
      const t = /^\/api\/courses\/([^/]+)(?:\/seasons\/([^/]+))?\/test$/.exec(url)
      if (t) {
        const found = realTest(decodeURIComponent(t[1]!), t[2] === undefined ? null : decodeURIComponent(t[2]))
        return found ? json(found) : json({ error: 'test' }, 404)
      }
      return json({ error: 'signed_out' }, 401)
    }),
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: H, width, height: H, toJSON() {} } as DOMRect)
  router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}
const where = () => router.state.location.pathname
// The Roadmap window opens before the campus has named its course ("Loading the campus..."), now that its title is the word alone: wait for the course heading.
// A Roadmap is ready once its course title shows; pass the title when the window moves between courses, since the old title is still there.
const dialog = async (name: string | RegExp, course?: string) => {
  const w = await screen.findByRole('dialog', { name })
  if (name === 'Roadmap') await within(w).findByRole('heading', { level: 3, ...(course ? { name: course } : {}) })
  return w
}
const rectOf = (el: HTMLElement) => {
  const [x, y] = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform)!.slice(1, 3).map(Number) as [number, number]
  return { x, y, w: parseFloat(el.style.width), h: parseFloat(el.style.height) }
}

beforeEach(() => {
  localStorage.clear()
  // The Start here pop up (StartHere) shows over a first visit to /; these tests start with it seen.
  localStorage.setItem(WELCOME_KEY, 'seen')
  sessionStorage.clear()
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width: 1024px') || q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('a test address', () => {
  it('opens the Test window over the campus, named for the season, in the reading place', async () => {
    boot(SEASON_1)
    const w = await dialog('Season test: Season 1')
    expect(await within(w).findByRole('heading', { level: 1, name: 'Season test: Season 1' })).toBeInTheDocument()
    expect(within(w).getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
    expect(w).toHaveAttribute('aria-modal', 'false')
    expect(rectOf(w)).toEqual(readingRect({ w: 1280, h: H }))
    expect(await within(w).findByRole('group', { name: 'Question 1 of 3' })).toBeInTheDocument()
  })

  it('opens the final exam at the course address, named for the course', async () => {
    boot(FINAL)
    const w = await dialog('Final exam: Sample Course')
    expect(await within(w).findByRole('heading', { level: 1, name: 'Final exam: Sample Course' })).toBeInTheDocument()
    expect(await within(w).findByRole('group', { name: 'Question 3 of 3' })).toBeInTheDocument()
  })

  it('is one window: another test shows in it, as a test of its own', async () => {
    boot(SEASON_1)
    const w = await dialog('Season test: Season 1')
    await within(w).findByRole('group', { name: 'Question 1 of 3' })
    await act(() => router.navigate(SEASON_2))
    const next = await dialog('Season test: Season 2')
    expect(await within(next).findByRole('group', { name: 'Question 1 of 1' })).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('says a test that does not exist is not on the menu, inside the window', async () => {
    boot(`${COURSE}/seasons/season-9/test`)
    const w = await dialog('Season test')
    expect(await within(w).findByRole('heading', { level: 1, name: 'This is not on the menu' })).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
  })

  it('is a full height sheet with its own tab on a phone', async () => {
    boot(SEASON_1, { width: 390 })
    const w = await dialog('Season test: Season 1')
    expect(rectOf(w).w).toBe(390)
    expect(rectOf(w).x).toBe(0)
    const tabs = screen.getByRole('navigation', { name: 'Open windows' })
    expect(within(tabs).getByRole('button', { name: 'Season test: Season 1' })).toHaveAttribute('aria-current', 'true')
  })

  it('comes back after a reload, with its test', async () => {
    const first = boot(SEASON_1)
    await dialog('Season test: Season 1')
    await waitFor(() => expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).test).toEqual({ school: 'sample-school', course: 'sample', season: 'season-1' }))
    first.unmount()
    boot('/')
    expect(await dialog('Season test: Season 1')).toBeInTheDocument()
  })

  it('closes with its Close button, and the address goes back to the campus', async () => {
    boot(FINAL)
    const w = await dialog('Final exam: Sample Course')
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Close Final exam: Sample Course' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(where()).toBe('/')
  })
})

describe('the Roadmap window', () => {
  it('links the season test under each published season, and the final exam under the roadmap', async () => {
    boot(COURSE)
    const w = await dialog('Roadmap')
    const map = await within(w).findByRole('list', { name: 'Roadmap' })
    const tests = within(map).getAllByRole('link', { name: /^Take the season test/ })
    expect(tests.map((a) => [a.textContent, a.getAttribute('aria-label'), a.getAttribute('href')])).toEqual([
      ['Take the season test', 'Take the season test, season 1', SEASON_1],
      ['Take the season test', 'Take the season test, season 2', SEASON_2],
    ])
    // Each under the stops of its own season.
    expect(tests[0]!.closest('[data-season]')).toHaveAttribute('data-season', '1')
    expect(tests[1]!.closest('[data-season]')).toHaveAttribute('data-season', '2')
    expect(within(w).getByRole('link', { name: 'Take the final exam' })).toHaveAttribute('href', FINAL)
  })

  it('opens the season test in the Test window, and the address follows', async () => {
    const user = userEvent.setup()
    boot(COURSE)
    const w = await dialog('Roadmap')
    await user.click(await within(w).findByRole('link', { name: 'Take the season test, season 2' }))
    const t = await dialog('Season test: Season 2')
    expect(await within(t).findByRole('group', { name: 'Question 1 of 1' })).toBeInTheDocument()
    expect(where()).toBe(SEASON_2)
    // The Roadmap window stays open behind it.
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
  })

  it('links no test for a planned season, and neither test for a planned course', async () => {
    boot(`/course/${MIXED}`, { planned: true })
    const mixed = await dialog('Roadmap')
    const map = await within(mixed).findByRole('list', { name: 'Roadmap' })
    // The control: the published season of the same course has its link.
    const tests = within(map).getAllByRole('link', { name: /^Take the season test/ })
    expect(tests.map((a) => a.getAttribute('href'))).toEqual([`/course/${MIXED}/seasons/s1/test`])
    expect(map.querySelector('[data-season="2"]')!.querySelector('a')).toBeNull()
    expect(within(mixed).getByRole('link', { name: 'Take the final exam' })).toBeInTheDocument()
    await act(() => router.navigate(`/course/${PLANNED}`))
    const planned = await dialog('Roadmap', 'Planned Course')
    await within(planned).findByRole('list', { name: 'Roadmap' })
    expect(within(planned).queryByRole('link', { name: /^Take the/ })).toBeNull()
  })
})

describe('a miss in the review', () => {
  it('opens its lecture in the Episode window, and the Test window keeps its score behind it', async () => {
    const user = userEvent.setup()
    boot(SEASON_1)
    const w = await dialog('Season test: Season 1')
    // The first question's answer is choice A; choice B is a miss. The others are left blank.
    await user.click(await within(w).findByRole('radio', { name: 'Sample choice B' }))
    await user.click(within(w).getByRole('button', { name: 'Submit' }))
    await user.click(within(w).getByRole('button', { name: 'Submit anyway' }))
    expect(within(w).getByRole('heading', { level: 2, name: 'Your score: 0 of 3' })).toHaveFocus()
    const first = within(within(w).getByRole('list', { name: 'Review' })).getAllByRole('listitem')[0]!
    await user.click(within(first).getByRole('link', { name: 'Lecture: Episode 1' }))
    const lecture = await dialog('Lecture')
    expect(await within(lecture).findByRole('heading', { level: 1, name: 'Episode 1' })).toBeInTheDocument()
    expect(where()).toBe(`${COURSE}/episode-1/lecture`)
    // Back: the Test window is in front again, with the score it had.
    await act(() => router.navigate(-1))
    const back = await dialog('Season test: Season 1')
    expect(back).toBe(w)
    expect(within(back).getByRole('heading', { level: 2, name: 'Your score: 0 of 3' })).toBeInTheDocument()
    expect(within(back).getByRole('radio', { name: 'Sample choice B' })).toBeChecked()
  })
})
