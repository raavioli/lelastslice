import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import type { Roadmap } from '../roadmap'
import { PAGES } from '../episode/pageList'
import { WELCOME_KEY } from './welcome'
import { MILESTONES } from './milestones'
import { StartHere } from '../StartHere'
import { ProductPage } from './ProductPage'

// The page reads the catalogue, whether it failed, and the roadmaps from the windows; the Start here pop up reads the front
// window, and shows only when none is open, so the mock has none.
let windows: { catalogue: Catalogue | null; catalogueFailed?: boolean; roadmaps: Record<string, Roadmap> }
vi.mock('../windows/WindowsProvider', () => ({ useWindows: () => ({ front: null, ...windows }) }))

const ep = (slug: string) => ({ slug, title: `Story ${slug}`, lesson: `Lesson ${slug}` })
const mathWith = (episodes: string[], seasons = 1): Catalogue => ({
  schools: [
    {
      slug: 'mathematics',
      title: 'Mathematics',
      courses: [
        {
          slug: 'math-101',
          title: 'MATH 101: Maths for AI',
          seasons: Array.from({ length: seasons }, (_, i) => ({ slug: `season-${i + 1}`, title: `Season ${i + 1}`, episodes: i === 0 ? episodes.map(ep) : [ep(`late${i}`)] })),
        },
      ],
    },
  ],
})
const withSample = (c: Catalogue): Catalogue => ({
  schools: [{ slug: 'sample-school', title: 'Sample School', courses: [{ slug: 'sample', title: 'Sample', seasons: [{ slug: 's', title: 'S', episodes: [ep('z')] }] }] }, ...c.schools],
})
const comingRoadmaps: Record<string, Roadmap> = {
  'mathematics/math-101': {
    seasons: [
      {
        number: 1,
        title: 'Season 1',
        room: null,
        stops: [
          { number: 1, title: 'Story a', lesson: 'Lesson a', episode: 'a' },
          { number: 2, title: 'Later', lesson: 'Lesson later', episode: null },
        ],
      },
    ],
  },
}
const page = () =>
  render(
    <MemoryRouter>
      <ProductPage />
    </MemoryRouter>,
  )

beforeEach(() => {
  windows = { catalogue: mathWith(['a', 'b']), roadmaps: {} }
  localStorage.clear()
  vi.stubEnv('VITE_FEEDBACK_ADDRESS', 'card@example.org')
})
afterEach(() => vi.unstubAllEnvs())

describe('ProductPage', () => {
  const section = (id: string) => document.getElementById(id)!.closest('section')!
  const cardsOf = (el: HTMLElement) => Array.from(el.querySelectorAll('li.pp-card')) as HTMLElement[]

  it('has six headings, in order', () => {
    page()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Le Last Slice',
      'What you get',
      'The curriculum',
      'How to start',
      'What is coming',
      'Tell us what you think',
    ])
  })

  it('starts with the blurb as its first paragraph, then the lead and who it is for', () => {
    const { container } = page()
    expect(container.querySelector('p')?.textContent).toBe('Le Last Slice is a university in one app that teaches the maths behind AI through stories from a pizza business.')
    expect(container.querySelector('p.pp-lead')?.textContent).toBe('Learn the maths behind AI, one pizza shop story at a time.')
    expect(screen.getByText(/^It is for anyone who wants to understand how AI works and has not studied the maths\./)).toBeInTheDocument()
  })

  it('both Start links go to startPath', () => {
    page()
    const links = screen.getAllByRole('link', { name: 'Start the first lesson' })
    expect(links).toHaveLength(2)
    for (const l of links) expect(l).toHaveAttribute('href', '/course/mathematics/math-101/a/lecture')
  })

  it('shows three counts from the catalogue and PAGES', () => {
    windows = { catalogue: mathWith(['a', 'b'], 2), roadmaps: {} }
    const { container } = page()
    const items = Array.from(container.querySelectorAll('ul.pp-counts li')).map((li) => li.textContent)
    expect(items).toEqual(['1 course.', '3 episodes live.', `${PAGES.length} ways to study each one.`])
  })

  it('one more episode changes the count and the course line', () => {
    windows = { catalogue: mathWith(['a', 'b']), roadmaps: {} }
    const { container, unmount } = page()
    expect(container.querySelector('ul.pp-counts')).toHaveTextContent('2 episodes live.')
    expect(screen.getByText('2 episodes, all live.')).toBeInTheDocument()
    unmount()
    windows = { catalogue: mathWith(['a', 'b', 'c']), roadmaps: {} }
    const again = page()
    expect(again.container.querySelector('ul.pp-counts')).toHaveTextContent('3 episodes live.')
    expect(screen.getByText('3 episodes, all live.')).toBeInTheDocument()
  })

  it('says 1 episode and 1 course for one', () => {
    windows = { catalogue: mathWith(['a']), roadmaps: {} }
    const { container } = page()
    const counts = container.querySelector('ul.pp-counts')!
    expect(counts).toHaveTextContent('1 course.')
    expect(counts).toHaveTextContent('1 episode live.')
    expect(screen.getByText('1 episode, all live.')).toBeInTheDocument()
  })

  it('has six cards named from PAGES then four more, each tagged Live with a line', () => {
    page()
    const cards = cardsOf(section('pp-get'))
    expect(cards).toHaveLength(10)
    expect(cards.map((c) => within(c).getByRole('heading', { level: 5 }).textContent)).toEqual([...PAGES.map((p) => p.name), 'Tests', 'The Roadmap', 'Notes and bookmarks', 'The campus'])
    for (const c of cards) {
      const tags = c.querySelectorAll('.pp-tag')
      expect(tags).toHaveLength(1)
      expect(tags[0]).toHaveTextContent(/^Live$/)
      expect(Array.from(c.querySelectorAll('p')).some((p) => p.textContent!.trim().length > 10)).toBe(true)
    }
    expect(cards.map((c) => within(c).getByRole('link').getAttribute('href'))).toEqual([
      ...PAGES.map((p) => `/course/mathematics/math-101/a/${p.page}`),
      '/course/mathematics/math-101/seasons/season-1/test',
      '/course/mathematics/math-101',
      '/notes',
      '/',
    ])
  })

  it('all nine shots are lazy and sized, with the alt text and link names of the spec', () => {
    const { container } = page()
    const images = Array.from(container.querySelectorAll('img.pp-shot'))
    expect(images).toHaveLength(9)
    for (const img of images) {
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('width')
      expect(img).toHaveAttribute('height')
      expect(img.getAttribute('src') ?? '').not.toBe('')
    }
    const alts = [
      ...PAGES.map((p) => `The ${p.name} page of Story a, as it looks in the app.`),
      'The practice test of Season 1, as it looks in the app.',
      'The Roadmap of MATH 101: Maths for AI, as it looks in the app.',
      'The campus map, as it looks in the app.',
    ]
    const links = [...PAGES.map((p) => `Open the ${p.name}`), 'Open the test', 'Open the Roadmap', 'Go to the campus']
    alts.forEach((alt, i) => {
      expect(images[i]).toHaveAttribute('alt', alt)
      // A space between the picture's words and the link's words: "...in the app. Open the Lecture".
      const link = screen.getByRole('link', { name: `${alt} ${links[i]}` })
      expect(link.textContent).toBe(` ${links[i]}`)
    })
    const notes = screen.getByRole('link', { name: 'Open your notes' })
    expect(notes.querySelector('img')).toBeNull()
  })

  it('the curriculum lists each school, course and season, live episodes as links', () => {
    windows = { catalogue: withSample(mathWith(['a', 'b'])), roadmaps: {} }
    page()
    const cur = section('pp-curriculum')
    expect(within(cur).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['Mathematics'])
    expect(within(cur).getAllByRole('heading', { level: 5 }).map((h) => h.textContent)).toEqual(['MATH 101: Maths for AI'])
    const details = cur.querySelectorAll('details')
    expect(details).toHaveLength(1)
    expect(details[0]!.querySelector('summary')).toHaveTextContent('Season 1: Season 1 (2 of 2)')
    expect(details[0]).toHaveAttribute('open')
    expect(within(cur).getByRole('link', { name: 'Story a' })).toHaveAttribute('href', '/course/mathematics/math-101/a/lecture')
    expect(within(cur).getByRole('link', { name: 'Story b' })).toHaveAttribute('href', '/course/mathematics/math-101/b/lecture')
    expect(within(cur).getByText('Lesson a')).toBeInTheDocument()
    expect(within(cur).getByRole('link', { name: 'Open its Roadmap' })).toHaveAttribute('href', '/course/mathematics/math-101')
  })

  it('a stop to come is text with Coming and no link', () => {
    windows = { catalogue: mathWith(['a']), roadmaps: comingRoadmaps }
    const { container } = page()
    const cur = section('pp-curriculum')
    expect(cur.querySelector('summary')).toHaveTextContent('Season 1: Season 1 (1 of 2)')
    expect(within(cur).getByText('1 of 2 episodes live.')).toBeInTheDocument()
    expect(container.querySelector('ul.pp-counts')).toHaveTextContent('1 episode live.')
    const li = within(cur).getByText('Later').closest('li')!
    expect(li.querySelector('a')).toBeNull()
    expect(li.querySelector('.pp-tag')).toHaveTextContent(/^Coming$/)
  })

  it('never shows the sample course', () => {
    windows = { catalogue: withSample(mathWith(['a', 'b'])), roadmaps: {} }
    const { container } = page()
    expect(container.textContent).not.toMatch(/sample/i)
  })

  it('only the first season of the featured course starts open', () => {
    windows = { catalogue: mathWith(['a'], 3), roadmaps: {} }
    const { container } = page()
    const details = Array.from(container.querySelectorAll('details'))
    expect(details).toHaveLength(3)
    expect(details.map((d) => d.hasAttribute('open'))).toEqual([true, false, false])
  })

  it('a course that is not featured starts every season folded', () => {
    const other = { slug: 'other-course', title: 'Other course', seasons: [{ slug: 's1', title: 'One', episodes: [ep('o1')] }, { slug: 's2', title: 'Two', episodes: [ep('o2')] }] }
    const base = mathWith(['a'])
    windows = { catalogue: { schools: [{ ...base.schools[0]!, courses: [...base.schools[0]!.courses, other] }] }, roadmaps: {} }
    page()
    const courses = Array.from(section('pp-curriculum').querySelectorAll('article.pp-course'))
    expect(courses).toHaveLength(2)
    const folded = courses.find((c) => c.textContent!.includes('Other course'))!
    const details = Array.from(folded.querySelectorAll('details'))
    expect(details).toHaveLength(2)
    expect(details.some((d) => d.hasAttribute('open'))).toBe(false)
  })

  it('no line says the catalogue is below when no course is listed', () => {
    windows = { catalogue: { schools: [] }, roadmaps: {} }
    page()
    expect(section('pp-curriculum').textContent).not.toMatch(/Everything below is read from the live catalogue/)
    windows = { catalogue: mathWith(['a']), roadmaps: {} }
    page()
    expect(screen.getAllByText(/Everything below is read from the live catalogue/)).toHaveLength(1)
  })

  it('shows the loading line and no Start link while the catalogue loads', () => {
    windows = { catalogue: null, roadmaps: {} }
    const { container } = page()
    expect(screen.getAllByText('Loading the courses...')).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Start the first lesson' })).toBeNull()
    expect(container.querySelector('ul.pp-counts')).toBeNull()
    expect(container.querySelector('li.pp-card')).toBeNull()
  })

  it('shows the failed line when the catalogue failed', () => {
    windows = { catalogue: null, catalogueFailed: true, roadmaps: {} }
    page()
    expect(screen.getAllByText('The courses would not load. Try again in a moment.')).toHaveLength(1)
  })

  it('shows the missing line when the featured course is absent', () => {
    windows = { catalogue: { schools: [] }, roadmaps: {} }
    page()
    expect(screen.getAllByText('That course is not available right now.')).toHaveLength(1)
  })

  it('says no account is needed, in How to start', () => {
    page()
    const strong = within(section('pp-start')).getByText('You do not need an account.')
    expect(strong.closest('p.pp-sign-in')).not.toBeNull()
    const steps = section('pp-start').querySelectorAll('ol.pp-steps > li')
    expect(steps).toHaveLength(3)
    expect(steps[0]).toHaveTextContent('Story a')
  })

  it('shows every card a non empty line', () => {
    page()
    const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('pp-card'))
    for (const c of cards) expect(within(c).getAllByText(/\S/).some((n) => n.tagName === 'P' && n.textContent!.trim().length > 10), c.textContent!).toBe(true)
  })

  it('has no year, month name, quarter, dash glyph or hyphen between words, in any text it can show', () => {
    // Every text the page can show: the live page with its alt texts, the three states of the count, and the comment card
    // with and without an address.
    const shown: string[] = []
    const take = (c: HTMLElement) => shown.push(c.textContent!, ...Array.from(c.querySelectorAll('img')).map((i) => i.alt))
    const { container, unmount } = page()
    take(container)
    unmount()
    for (const w of [{ catalogue: null, roadmaps: {} }, { catalogue: null, catalogueFailed: true, roadmaps: {} }, { catalogue: { schools: [] }, roadmaps: {} }, { catalogue: mathWith(['a']), roadmaps: comingRoadmaps }] as (typeof windows)[]) {
      windows = w
      const r = page()
      take(r.container)
      r.unmount()
    }
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '')
    windows = { catalogue: mathWith(['a']), roadmaps: {} }
    const r = page()
    take(r.container)
    r.unmount()
    localStorage.clear()
    const n = render(
      <MemoryRouter>
        <StartHere live={{ school: 'mathematics', courseTitle: 'MATH 101: Maths for AI', seasons: 1, episodes: 1, firstSeason: { slug: 'season-1', title: 'Season 1' }, firstEpisode: { slug: 'a', title: 'Story a', lesson: 'x' } }} />
      </MemoryRouter>,
    )
    expect(within(n.container).getByRole('dialog', { name: 'Start here', hidden: true })).toBeInTheDocument()
    take(n.container)
    expect(shown.filter((t) => t.trim()).length).toBeGreaterThan(8)
    for (const text of shown) {
      expect(text).not.toMatch(/\b(19|20)\d\d\b/)
      expect(text).not.toMatch(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i)
      expect(text).not.toMatch(/\bQ[1-4]\b/)
      expect(text).not.toMatch(/[\u2010-\u2015\u2212]/)
      expect(text).not.toMatch(/[A-Za-z]-[A-Za-z]/)
    }
  })

  it('lists the six milestones in order', () => {
    page()
    const items = within(screen.getByRole('list', { name: 'Milestones' })).getAllByRole('listitem')
    expect(items).toHaveLength(6)
    expect(items.map((li) => li.querySelector('strong')!.textContent)).toEqual([
      'MATH 101 complete and a pilot launch.',
      'A 12 course path.',
      'The whole catalogue on the campus.',
      'The app on every device.',
      'Public launch.',
      'Shared classes and payments.',
    ])
    expect(MILESTONES).toHaveLength(6)
  })

  it('links the comment card to a mail when an address is set', () => {
    page()
    expect(screen.getByRole('link', { name: 'Write to the kitchen' })).toHaveAttribute('href', 'mailto:card@example.org?subject=Le%20Last%20Slice%20pilot%20feedback')
  })

  it('shows the "not set up" line and no link when the address is blank', () => {
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '   ')
    page()
    expect(screen.getByText('The comment card is not set up in this build.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Write to the kitchen' })).toBeNull()
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull()
  })

  it('marks the welcome key as seen', () => {
    page()
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
  })
})
