import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { realCatalogue, realEpisode } from '../episode/realEpisodes'
import { routes } from '../routes'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import { besideRect, readingRect } from './geometry'
import { WELCOME_KEY } from '../product/welcome'
import { STORAGE_KEY } from './store'
import { TAB_H } from './Window'

// The Episode window (docs/specs/episode-pages.md, "Windows over the campus"):
// the whole app on a memory router, with the real catalogue and episodes.
campusTestBudget()

// The Episode window loads its page on demand; the first load (KaTeX through the transform) can outlast
// a find under load, so it is loaded once here, before any test opens the window.
beforeAll(() => import('../episode/EpisodePage'), 60_000)

const COURSE = '/course/mathematics/essential-maths'
const LOGS = `${COURSE}/logs-turn-products-into-sums`
const FLOAT = `${COURSE}/floating-point-and-quantization`
const LOGS_TITLE = 'The Order Book That Ran Out of Zeros'
const FLOAT_TITLE = 'The Scale That Rounded the Salt to Nothing'
const LOGS_LESSON = 'Logarithms turn products into sums'
const N = realEpisode('essential-maths', 'logs-turn-products-into-sums')!.deck.cards.length
const H = 760

let router: ReturnType<typeof createMemoryRouter>
function boot(path: string, width = 1280) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/catalogue') return new Response(JSON.stringify(realCatalogue()), { status: 200 })
      const m = /^\/api\/courses\/([^/]+)\/episodes\/([^/]+)$/.exec(url)
      if (m) {
        const e = realEpisode(decodeURIComponent(m[1]!), decodeURIComponent(m[2]!))
        return e ? new Response(JSON.stringify(e), { status: 200 }) : new Response(JSON.stringify({ error: 'episode' }), { status: 404 })
      }
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: H, width, height: H, toJSON() {} } as DOMRect)
  router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}
const where = () => router.state.location.pathname
// The Roadmap window opens before the campus has named its course ("Loading the campus..."), now that its title is the word alone: wait for the course heading.
const dialog = async (name: string | RegExp) => {
  const w = await screen.findByRole('dialog', { name })
  if (name === 'Roadmap') await within(w).findByRole('heading', { level: 3 })
  return w
}
const posOf = (el: HTMLElement) => /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform)!.slice(1, 3).map(Number) as [number, number]
const rectOf = (el: HTMLElement) => {
  const [x, y] = posOf(el)
  return { x, y, w: parseFloat(el.style.width), h: parseFloat(el.style.height) }
}
const campus = () => screen.findByRole('group', { name: 'Campus map' })

beforeEach(() => {
  localStorage.clear()
  // The Start here pop up (StartHere) shows over a first visit to /; these tests start with it seen.
  localStorage.setItem(WELCOME_KEY, 'seen')
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width: 1024px') || q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('an episode address', () => {
  it('opens the Episode window over the campus, named for the part alone, large enough to read', async () => {
    boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    expect(await within(w).findByRole('heading', { level: 1, name: LOGS_TITLE })).toBeInTheDocument()
    expect(await campus()).toBeInTheDocument()
    expect(w).toHaveAttribute('aria-modal', 'false')
    expect(rectOf(w)).toEqual(readingRect({ w: 1280, h: H }))
    expect(within(w).getByRole('button', { name: 'Maximise Lecture' })).toBeInTheDocument()
  })

  it('shows the lesson name under the story title, and the window carries it as its description', async () => {
    boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    await within(w).findByRole('heading', { level: 1, name: LOGS_TITLE })
    const lesson = within(w).getByText(LOGS_LESSON)
    // After the title in the header, so it reads second.
    expect(within(w).getByRole('heading', { level: 1 }).compareDocumentPosition(lesson) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(w).toHaveAccessibleDescription(new RegExp(`${LOGS_LESSON}$`))
    // The title bar names the part alone, "Lecture": it is one line and cut short.
    expect(within(w).getByRole('heading', { level: 2, name: 'Lecture' })).toBeInTheDocument()
  })

  it('describes only the lecture window by the lesson, since the other pages have no lesson line', async () => {
    boot(`${LOGS}/handout`)
    const w = await dialog('Cheat sheet')
    await within(w).findByRole('heading', { level: 1, name: LOGS_TITLE })
    expect(w.getAttribute('aria-describedby')).toBe('hint-episode') // rule: lesson-describes-the-lecture-window-only
    expect(w.getAttribute('aria-describedby')!.split(' ').every((id) => document.getElementById(id))).toBe(true)
  })

  it('shows each part in the same window from its tabs, the address follows, and Back and Forward move between them', async () => {
    boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    await within(w).findByRole('heading', { level: 1, name: LOGS_TITLE })
    const user = userEvent.setup()
    const tabs = within(w).getByRole('navigation', { name: 'Episode pages' })
    await user.click(within(tabs).getByRole('link', { name: 'Cheat sheet' }))
    expect(await dialog('Cheat sheet')).toBe(w)
    expect(await within(w).findByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeInTheDocument()
    expect(where()).toBe(`${LOGS}/handout`)
    expect(within(tabs).getByRole('link', { name: 'Cheat sheet' })).toHaveAttribute('aria-current', 'page')
    await act(() => router.navigate(-1))
    expect(await dialog('Lecture')).toBe(w)
    await act(() => router.navigate(1))
    expect(await dialog('Cheat sheet')).toBe(w)
    // Another episode shows in the same window.
    await act(() => router.navigate(`${FLOAT}/deck`))
    expect(await dialog('Flash cards')).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('shows the Practice page in the same window from its tab, named "Practice" alone (docs/specs/episode-pages.md, "Practice page")', async () => {
    boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    await within(w).findByRole('heading', { level: 1, name: LOGS_TITLE })
    const user = userEvent.setup()
    await user.click(within(within(w).getByRole('navigation', { name: 'Episode pages' })).getByRole('link', { name: 'Practice' }))
    expect(await dialog('Practice')).toBe(w)
    expect(where()).toBe(`${LOGS}/practice`)
    expect(await within(w).findByRole('region', { name: 'Practice check' })).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('back to the campus closes it; the breadcrumb leads there too', async () => {
    boot('/')
    await campus()
    await act(() => router.navigate(`${LOGS}/lecture`))
    await dialog('Lecture')
    await act(() => router.navigate(-1))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await act(() => router.navigate(1))
    const w = await dialog('Lecture')
    const crumbs = within(w).getByRole('navigation', { name: 'Breadcrumb' })
    await userEvent.setup().click(within(crumbs).getByRole('link', { name: 'Campus' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(where()).toBe('/')
  })

  it('an episode the server does not know opens the window with not on the menu in it; an unknown part is the not found page with no window', async () => {
    const first = boot(`${COURSE}/nope/lecture`)
    const w = await dialog('Lecture')
    expect(await within(w).findByRole('heading', { name: /not on the menu/i })).toBeInTheDocument()
    await campus()
    // The catalogue loading does not close the window the address opened.
    expect(screen.getByRole('dialog', { name: 'Lecture' })).toBe(w)
    first.unmount()
    boot(`${LOGS}/quiz`)
    expect(await screen.findByRole('heading', { name: /not on the menu/i })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('the way in', () => {
  it('the Roadmap window opens each part in the Episode window, in front, and stays open behind it', async () => {
    boot(COURSE)
    const course = await dialog('Roadmap')
    const user = userEvent.setup()
    await user.click(within(course).getByRole('link', { name: 'Flash cards, 1.2' }))
    const w = await dialog('Flash cards')
    expect(where()).toBe(`${FLOAT}/deck`)
    expect(Number(w.style.zIndex)).toBeGreaterThan(Number(course.style.zIndex))
    expect(screen.getByRole('dialog', { name: 'Roadmap' })).toBe(course)
    // Another part from the Roadmap window brings the same window forward with that part.
    await user.click(within(course).getByRole('link', { name: 'Lecture, 1.2' }))
    expect(await dialog('Lecture')).toBe(w)
    expect(where()).toBe(`${FLOAT}/lecture`)
    expect(Number(w.style.zIndex)).toBeGreaterThan(Number(course.style.zIndex))
  })

  it('another episode gets a fresh window, so Escape gives focus back to the link that opened that one', async () => {
    boot(COURSE)
    const course = await dialog('Roadmap')
    const user = userEvent.setup()
    await user.click(within(course).getByRole('link', { name: 'Lecture, 1.1' }))
    const first = await dialog('Lecture')
    await user.click(within(course).getByRole('link', { name: 'Lecture, 1.2' }))
    const second = await dialog('Lecture')
    expect(second).not.toBe(first)
    await waitFor(() => expect(second.contains(document.activeElement)).toBe(true))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Lecture' })).toBeNull()
    expect(within(course).getByRole('link', { name: 'Lecture, 1.2' })).toHaveFocus()
  })

  it('after a focus raise, it still gives focus back to the link that opened it, not to the front window as a whole', async () => {
    boot(COURSE)
    const course = await dialog('Roadmap')
    const user = userEvent.setup()
    await user.click(within(course).getByRole('link', { name: 'Lecture, 1.1' }))
    const ep = await dialog('Lecture')
    await user.pointer({ keys: '[MouseLeft]', target: within(course).getByTestId('titlebar') })
    expect(Number(course.style.zIndex)).toBeGreaterThan(Number(ep.style.zIndex))
    // Focus lands in the episode behind, as Tab would bring it, and that raises the episode: the link sits in the window behind it.
    act(() => ep.focus())
    expect(ep).toHaveFocus()
    expect(Number(ep.style.zIndex)).toBeGreaterThan(Number(course.style.zIndex))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Lecture' })).toBeNull()
    // The Roadmap is in front again and the link sits inside it, so the link takes focus.
    expect(within(course).getByRole('link', { name: 'Lecture, 1.1' })).toHaveFocus()
  })

  it('closed while the window its link sits in is covered, it gives focus to the window now in front, and the covered one stays behind', async () => {
    boot(COURSE)
    const course = await dialog('Roadmap')
    const user = userEvent.setup()
    const link = within(course).getByRole('link', { name: 'Lecture, 1.1' })
    await user.click(link)
    const ep = await dialog('Lecture')
    await act(() => router.navigate('/notes'))
    const notes = await dialog('Notes')
    // From the back: Roadmap, Notes, Episode.
    await user.pointer({ keys: '[MouseLeft]', target: within(ep).getByTestId('titlebar') })
    expect(Number(ep.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(course.style.zIndex))
    const kinds: string[] = []
    const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
    // Focus must not pass through the covered link on its way: count every time it lands there.
    let onLink = 0
    link.addEventListener('focus', () => onLink++)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Lecture' })).toBeNull()
    await waitFor(() => expect(where()).toBe('/notes'))
    stop()
    expect(notes).toHaveFocus()
    expect(onLink).toBe(0)
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(course.style.zIndex))
    expect(kinds).toEqual(['PUSH /notes']) // closing is one step in history
  })
})

describe('beside the other windows', () => {
  it('Notes opens beside it; F6 switches between them; Escape closes the front one only', async () => {
    boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    await act(() => router.navigate('/notes'))
    const notes = await dialog('Notes')
    expect(rectOf(notes)).toEqual(besideRect(rectOf(w), 0, { w: 1280, h: H }))
    expect(rectOf(notes).x).toBeGreaterThanOrEqual(rectOf(w).x + rectOf(w).w)
    const user = userEvent.setup()
    await user.keyboard('{F6}')
    expect(where()).toBe(`${LOGS}/lecture`)
    await user.keyboard('{F6}')
    expect(where()).toBe('/notes')
    await user.keyboard('{F6}')
    expect(where()).toBe(`${LOGS}/lecture`)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Lecture' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Notes' })).toBe(notes)
    expect(where()).toBe('/notes')
  })

  it('maximises to fill the space and restores', async () => {
    boot(`${LOGS}/handout`)
    const w = await dialog('Cheat sheet')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Maximise Cheat sheet' }))
    expect(rectOf(w)).toEqual({ x: 0, y: 0, w: 1280, h: H })
    await user.click(within(w).getByRole('button', { name: 'Restore Cheat sheet' }))
    expect(rectOf(w)).toEqual(readingRect({ w: 1280, h: H }))
  })
})

describe('the flash cards in the window', () => {
  it('take Space, Enter and the arrows while the card has focus, and the window does not move; Alt with an arrow moves the window, not the card', async () => {
    boot(`${LOGS}/deck`)
    const w = await dialog('Flash cards')
    const card = await within(w).findByRole('group', { name: `Card 1 of ${N}, front` })
    const at = posOf(w)
    card.focus()
    const user = userEvent.setup()
    await user.keyboard(' ')
    expect(card).toHaveAccessibleName(`Card 1 of ${N}, back`)
    await user.keyboard('{Enter}')
    expect(card).toHaveAccessibleName(`Card 1 of ${N}, front`)
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(card).toHaveAccessibleName(`Card 2 of ${N}, front`)
    await user.keyboard('{ArrowLeft}')
    expect(card).toHaveAccessibleName(`Card 1 of ${N}, front`)
    expect(posOf(w)).toEqual(at)
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(posOf(w)).toEqual([at[0] + 16, at[1]])
    expect(card).toHaveAccessibleName(`Card 1 of ${N}, front`)
    expect(card).toHaveFocus()
    // Escape closes the window from the card.
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('after a reload', () => {
  it('the Episode window comes back as it was, at its part', async () => {
    const first = boot(`${LOGS}/handout`)
    const w = await dialog('Cheat sheet')
    await userEvent.setup().keyboard('{Alt>}{ArrowDown}{/Alt}')
    const placed = rectOf(w)
    first.unmount()
    boot('/')
    const again = await dialog('Cheat sheet')
    expect(rectOf(again)).toEqual(placed)
    expect(await within(again).findByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeInTheDocument()
  })

  it('still where it opened, it refills the space at another width after a reload, even when the first guess of the space is already right; once moved it keeps its place', async () => {
    const first = boot(`${LOGS}/lecture`)
    const w = await dialog('Lecture')
    expect(rectOf(w)).toEqual(readingRect({ w: 1280, h: H }))
    first.unmount()
    // The provider's first guess is the window size less 140 px; make it the measured space, so no later fit comes.
    vi.stubGlobal('innerWidth', 1600)
    vi.stubGlobal('innerHeight', H + 140)
    const second = boot('/', 1600)
    const again = await dialog('Lecture')
    expect(rectOf(again)).toEqual(readingRect({ w: 1600, h: H }))
    await userEvent.setup().keyboard('{Alt>}{ArrowDown}{/Alt}')
    const moved = rectOf(again)
    second.unmount()
    boot('/', 1280)
    expect(rectOf(await dialog('Lecture'))).toEqual(moved)
  })

  it('an episode the catalogue no longer lists restores nothing (negative control: one it lists stays)', async () => {
    const first = boot(`${LOGS}/lecture`)
    await dialog('Lecture')
    first.unmount()
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    const kept = boot('/')
    await campus()
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Lecture' })).toBeInTheDocument())
    kept.unmount()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, episode: { ...saved.episode, episode: 'removed-episode' } }))
    boot('/')
    await campus()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(where()).toBe('/')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).wins.episode.open).toBe(false)
  })
})

describe('on a phone', () => {
  it('is a full height sheet with its tab, like the other windows', async () => {
    boot(`${LOGS}/lecture`, 390)
    const w = await dialog('Lecture')
    expect(rectOf(w)).toEqual({ x: 0, y: 0, w: 390, h: H - TAB_H })
    expect(within(w).queryByRole('button', { name: /^Maximise/ })).toBeNull()
    await act(() => router.navigate('/notes'))
    await dialog('Notes')
    expect(screen.queryByRole('dialog', { name: 'Lecture' })).toBeNull()
    const tabs = screen.getByRole('navigation', { name: 'Open windows' })
    fireEvent.click(within(tabs).getByRole('button', { name: 'Lecture' }))
    expect(await dialog('Lecture')).toBeInTheDocument()
    expect(where()).toBe(`${LOGS}/lecture`)
  })
})

describe('the lecture read as pages, with other windows about it (LLS-167)', () => {
  // A restart at the campus with the lecture and the Roadmap both stored, the Roadmap in front: the lecture's arrow keys
  // must write the address of the lecture as it is now, and not the address the page had when the lecture first drew.
  async function bootBoth() {
    localStorage.setItem('lls.lecture.v1', JSON.stringify({ v: 1, mode: 'pages' }))
    boot(`${LOGS}/lecture`).unmount()
    boot(COURSE).unmount()
    boot('/')
    await campus()
    const lecture = await dialog('Lecture')
    await within(lecture).findByRole('heading', { level: 1, name: LOGS_TITLE })
    await dialog('Roadmap')
    return lecture
  }

  it('an arrow key turns the page of the lecture the learner clicked in, and closes no window (negative control: the stale address closes it)', async () => {
    const lecture = await bootBoth()
    expect(where()).toBe('/')
    const user = userEvent.setup()
    await user.click(within(lecture).getByRole('heading', { level: 1 }))
    await waitFor(() => expect(where()).toBe(`${LOGS}/lecture`)) // the click raised the lecture, and the address followed
    await user.keyboard('{ArrowRight}')
    expect(within(screen.getByRole('dialog', { name: 'Lecture' })).getByText('Page 2 of 6')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Roadmap' })).toBeInTheDocument()
    expect(where()).toBe(`${LOGS}/lecture`)
    expect(router.state.location.hash).toBe('#the-trick')
  })

  it('a swipe on the lecture behind the Roadmap turns its page and writes no page to the campus address (negative control: it is written)', async () => {
    const lecture = await bootBoth()
    expect(where()).toBe('/')
    const navigated = vi.spyOn(router, 'navigate')
    const h = lecture.querySelector<HTMLElement>('.beat-current > h2')!
    fireEvent.touchStart(h, { touches: [{ clientX: 250, clientY: 300 }], changedTouches: [{ clientX: 250, clientY: 300 }] })
    fireEvent.touchEnd(h, { touches: [], changedTouches: [{ clientX: 100, clientY: 300 }] })
    expect(within(lecture).getByText('Page 2 of 6')).toBeInTheDocument()
    // The first thing the turn did to the address: nothing at "/" (the focus on the new heading then raised the lecture, and its own address followed).
    const pathOf = (to: unknown) => (typeof to === 'string' ? to.replace(/[?#].*$/, '') : to !== null && typeof to === 'object' ? ((to as { pathname?: string }).pathname ?? '') : '') // a string or an object `to`
    const toCampus = navigated.mock.calls.filter(([to]) => pathOf(to) === '/' || (pathOf(to) === '' && JSON.stringify(to).includes('#'))) // a bare # writes to the address showing, which is the campus // rule: only-the-lectures-own-address-is-written
    expect(toCampus).toEqual([])
    await waitFor(() => expect(router.state.location.hash).toBe('#the-trick'))
    // The filter is live: the spy saw the lecture's own write.
    expect(navigated.mock.calls.filter(([to]) => pathOf(to) === `${LOGS}/lecture`)).not.toHaveLength(0)
    expect(where()).toBe(`${LOGS}/lecture`)
    expect(screen.getByRole('dialog', { name: 'Roadmap' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Lecture' })).toBeInTheDocument()
  })
})
