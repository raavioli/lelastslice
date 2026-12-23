// The course card in the Roadmap window (docs/specs/course-card.md, "The card in the Roadmap window"): the code,
// the summary and the kitchen picture a course has, and its Requires list.
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue, Course } from '../catalogue'
import { campusCatalogue } from '../iso/campusFixture'
import { routes } from '../routes'
import { campusTestBudget } from '../test-campus-budget'
import { stubMapLayout } from '../test-helpers'
import { CourseCard } from './CourseCard'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

const SEASONS = [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }]
const PICTURE = { src: '/api/courses/toppings/kitchen-picture', alt: 'A pizza cut into eight slices, one lifted out.' }
const FULL: Course = { slug: 'toppings', title: 'Toppings', code: 'MATH 101', summary: 'Maths for people who cook.', kitchenPicture: PICTURE, seasons: SEASONS, prerequisites: ['dough', 'sauce'] }
const BARE: Course = { slug: 'dough', title: 'Dough', seasons: SEASONS, prerequisites: [] }
const cat = (...courses: Course[]): Catalogue => ({
  schools: [
    { slug: 'kitchen', title: 'Kitchen School', courses },
    { slug: 'counter', title: 'Counter School', courses: [{ slug: 'sauce', title: 'SAUCE 200: Sauce, the long way', seasons: SEASONS }] },
  ],
})

// The card alone, on a router of its own: its links need one.
function card(course: Course, catalogue: Catalogue) {
  const router = createMemoryRouter([{ path: '*', element: <CourseCard course={course} catalogue={catalogue} /> }], { initialEntries: ['/'] })
  return render(<RouterProvider router={router} />)
}

describe('the course card', () => {
  it('shows the code, the summary and the kitchen picture, the picture with the alt text of the catalogue', () => {
    card(FULL, cat(FULL, BARE))
    expect(screen.getByText('MATH 101')).toBeInTheDocument()
    expect(screen.getByText('Maths for people who cook.')).toBeInTheDocument()
    const picture = screen.getByRole('img', { name: PICTURE.alt })
    expect(picture).toHaveAttribute('src', PICTURE.src)
    expect(picture).toHaveAttribute('alt', PICTURE.alt)
  })

  it('shows each field only when the course has it', () => {
    const { container, unmount } = card({ ...BARE, code: 'MATH 102' }, cat(BARE))
    expect(screen.getByText('MATH 102')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('.card-summary')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Requires' })).toBeNull()
    unmount()
    const only = card({ ...BARE, summary: 'Only a summary.' }, cat(BARE))
    expect(screen.getByText('Only a summary.')).toBeInTheDocument()
    expect(only.container.querySelector('.card-code')).toBeNull()
    expect(only.container.querySelector('img')).toBeNull()
  })

  it('shows nothing at all for a course with no card field and no prerequisite: no card and no empty heading', () => {
    for (const course of [BARE, { slug: 'plain', title: 'Plain', seasons: SEASONS }]) {
      const { container, unmount } = card(course, cat(BARE))
      expect(container.innerHTML, course.slug).toBe('')
      unmount()
    }
  })

  it('lists each prerequisite under Requires as a link to its course window, named by the course title alone, in the order served', () => {
    // Served out of every sorted order, by slug or by title: the card keeps the order it is given.
    card({ ...FULL, prerequisites: ['sauce', 'dough'] }, cat(FULL, BARE))
    expect(screen.getByRole('heading', { level: 4, name: 'Requires' })).toBeInTheDocument()
    const links = within(screen.getByRole('list', { name: 'Requires' })).getAllByRole('link')
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['SAUCE 200: Sauce, the long way', '/course/counter/sauce'],
      ['Dough', '/course/kitchen/dough'],
    ])
  })

  it('shows a Requires list for a course that has prerequisites and no card field', () => {
    card({ ...BARE, slug: 'crust', title: 'Crust', prerequisites: ['dough'] }, cat(BARE))
    expect(within(screen.getByRole('list', { name: 'Requires' })).getByRole('link', { name: 'Dough' })).toHaveAttribute('href', '/course/kitchen/dough')
  })

  it('shows a prerequisite the catalogue does not serve as plain text, its slug, with no link', () => {
    card({ ...FULL, prerequisites: ['dough', 'gone-course'] }, cat(FULL, BARE))
    const list = screen.getByRole('list', { name: 'Requires' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Dough', 'gone-course'])
    expect(within(list).getAllByRole('link').map((a) => a.textContent)).toEqual(['Dough'])
    expect(within(list).getByText('gone-course').closest('a')).toBeNull()
  })
})

// The whole app on a memory router: the campus with the Roadmap window over it. The sample campus, where Large Course
// requires Algebra and Geometry, with card fields given to Large Course.
const CARD = { code: 'AIE 201', summary: 'Build the model the kitchen runs on.', kitchenPicture: { src: '/api/courses/large-course/kitchen-picture', alt: 'An oven with twenty shelves, one tray on each.' } }
const carded: Catalogue = { schools: campusCatalogue.schools.map((s) => ({ ...s, courses: s.courses.map((c) => (c.slug === 'large-course' ? { ...c, ...CARD } : c)) })) }
const LARGE = '/course/ai-engineering/large-course'

let router: ReturnType<typeof createMemoryRouter>
function boot(path: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/catalogue') return new Response(JSON.stringify(carded), { status: 200 })
      if (url === '/api/auth/providers') return new Response(JSON.stringify([{ id: 'email', enabled: true }]), { status: 200 })
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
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

describe('the course card in the Roadmap window', () => {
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

  it('sits under the title and the school, before the season test picker', async () => {
    boot(LARGE)
    const w = await dialog('Roadmap')
    const school = within(w).getByText('AI Engineering')
    const code = within(w).getByText(CARD.code)
    const picture = within(w).getByRole('img', { name: CARD.kitchenPicture.alt })
    const requires = within(w).getByRole('list', { name: 'Requires' })
    const picker = within(w).getByRole('heading', { level: 4, name: 'Which season are you on?' })
    const follows = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    for (const part of [code, within(w).getByText(CARD.summary), picture, requires]) {
      expect(follows(school, part), 'after the school').toBe(true)
      expect(follows(part, picker), 'before the season test picker').toBe(true)
    }
  })

  it('shows no card and no Requires heading for a course with no card field and no prerequisite', async () => {
    boot('/course/maths/algebra')
    const w = await dialog('Roadmap')
    expect(w.querySelector('.course-card')).toBeNull()
    expect(within(w).queryByRole('heading', { name: 'Requires' })).toBeNull()
    expect(within(w).queryByRole('img')).toBeNull()
  })

  it('following a Requires link by keyboard shows that course in the same window, the address follows, focus goes to the course title in the window, and Back returns', async () => {
    const user = userEvent.setup()
    boot(LARGE)
    const w = await dialog('Roadmap')
    const link = within(within(w).getByRole('list', { name: 'Requires' })).getByRole('link', { name: 'Algebra' })
    expect(link).toHaveAttribute('href', '/course/maths/algebra')
    link.focus()
    await user.keyboard('{Enter}')
    // The same window, now showing Algebra, which has no card.
    expect(await dialog('Roadmap', 'Algebra')).toBe(w)
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(where()).toBe('/course/maths/algebra')
    expect(within(w).queryByRole('list', { name: 'Requires' })).toBeNull()
    // Focus is on the title of the course now shown, inside the window: not on the page, and not on a link that is gone.
    expect(document.activeElement).toBe(within(w).getByRole('heading', { level: 3, name: 'Algebra' }))
    expect(w.contains(document.activeElement)).toBe(true)

    // Back with focus still on that title. A title that only changed its words would keep focus without any focus
    // event, and a screen reader would say nothing: the course that comes back has a title of its own, a new element,
    // and focus moves to it.
    const left = document.activeElement
    const arrivals: EventTarget[] = []
    const onFocus = (e: FocusEvent) => arrivals.push(e.target!)
    w.addEventListener('focusin', onFocus)
    await act(() => router.navigate(-1))
    expect(await dialog('Roadmap', 'Large Course')).toBe(w)
    w.removeEventListener('focusin', onFocus)
    expect(where()).toBe(LARGE)
    expect(within(w).getByText(CARD.code)).toBeInTheDocument()
    const title = within(w).getByRole('heading', { level: 3, name: 'Large Course' })
    expect(document.activeElement).toBe(title)
    expect(title, 'a new element, not the title that was focused with new words').not.toBe(left)
    expect(arrivals, 'focus arrived on the title, which is what a screen reader announces').toContain(title)
  })

  it('leaves focus where it is when the window opens: the window takes it, not the course title', async () => {
    boot(LARGE)
    const w = await dialog('Roadmap')
    expect(document.activeElement).toBe(w)
  })
})
