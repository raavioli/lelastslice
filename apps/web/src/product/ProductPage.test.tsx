import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import { PAGES } from '../episode/pageList'
import { WELCOME_KEY } from './welcome'
import { MILESTONES } from './milestones'
import { FirstVisitNote } from '../FirstVisitNote'
import { ProductPage } from './ProductPage'

// The page reads only the catalogue (and whether it failed) from the windows.
let windows: { catalogue: Catalogue | null; catalogueFailed?: boolean }
vi.mock('../windows/WindowsProvider', () => ({ useWindows: () => windows }))

const ep = (slug: string) => ({ slug, title: `Story ${slug}`, lesson: 'x' })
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
const page = () =>
  render(
    <MemoryRouter>
      <ProductPage />
    </MemoryRouter>,
  )

beforeEach(() => {
  windows = { catalogue: mathWith(['a', 'b']) }
  localStorage.clear()
  vi.stubEnv('VITE_FEEDBACK_ADDRESS', 'card@example.org')
})
afterEach(() => vi.unstubAllEnvs())

describe('ProductPage', () => {
  it('has five headings, in order', () => {
    page()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Le Last Slice',
      'On the counter today',
      'Out of the oven',
      'Where the shop is going',
      'Tell us what you think',
    ])
  })

  it("starts with the Pizza Center's blurb as its first paragraph, and the sign in sentence", () => {
    const { container } = page()
    expect(container.querySelector('p')?.textContent).toMatch(/^A university in one app, where every hard idea is served the way a pizza shop serves anything: by the slice\.$/)
    expect(screen.getByText('One thing before you look around: you cannot sign in yet.')).toBeInTheDocument()
  })

  it('says six because there are six pages', () => {
    // The page says "You get it six ways" and "These six are from ...": a seventh page must change those words too.
    expect(PAGES).toHaveLength(6)
  })

  it('has six cards named from PAGES, then the test card, each linked into math-101', () => {
    page()
    const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('pp-card'))
    expect(cards).toHaveLength(7)
    const names = cards.map((c) => within(c).getByRole('heading', { level: 4 }).textContent)
    expect(names).toEqual([...PAGES.map((p) => p.name), 'Season test'])
    for (const c of cards) {
      const href = within(c).getByRole('link').getAttribute('href')!
      expect(href.startsWith('/course/mathematics/math-101/')).toBe(true)
    }
    const hrefs = cards.map((c) => within(c).getByRole('link').getAttribute('href'))
    expect(hrefs.slice(0, 6)).toEqual(PAGES.map((p) => `/course/mathematics/math-101/a/${p.page}`))
    expect(hrefs[6]).toBe('/course/mathematics/math-101/seasons/season-1/test')
    expect(within(cards[0]!).getByRole('link')).toHaveTextContent('Open the Lecture')
    expect(within(cards[6]!).getByRole('link')).toHaveTextContent('Open the test')
  })

  it('all seven shots are lazy and sized, each has the alt text of the spec, and each link is found by its exact name', () => {
    const { container } = page()
    const images = Array.from(container.querySelectorAll('img.pp-shot'))
    expect(images).toHaveLength(7)
    for (const img of images) {
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('width')
      expect(img).toHaveAttribute('height')
    }
    const alts = [...PAGES.map((p) => `The ${p.name} page of Story a, as it looks in the app.`), 'The practice test of Season 1, as it looks in the app.']
    const links = [...PAGES.map((p) => `Open the ${p.name}`), 'Open the test']
    alts.forEach((alt, i) => {
      expect(images[i]).toHaveAttribute('alt', alt)
      // A space between the picture's words and the link's words: "...in the app. Open the Lecture".
      const link = screen.getByRole('link', { name: `${alt} ${links[i]}` })
      expect(link.textContent).toBe(` ${links[i]}`)
    })
  })

  it('the caption sits under the six episode cards, before the Season test card', () => {
    page()
    const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('pp-card'))
    const caption = screen.getByText('These six are from "Story a".')
    expect(cards[5]!.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(caption.compareDocumentPosition(cards[6]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('the last two sentences of the intro show only when the count exists', () => {
    const { unmount } = page()
    expect(screen.getByText(/Each picture below is the real page\. Press it and you are in MATH 101: Maths for AI\./)).toBeInTheDocument()
    unmount()
    windows = { catalogue: null }
    page()
    expect(screen.getByText(/Every episode is one story from the pizza business/)).toBeInTheDocument()
    expect(screen.queryByText(/Each picture below/)).toBeNull()
    expect(screen.queryByText(/Press it and you are in/)).toBeNull()
  })

  it('the count comes from the catalogue: one more episode changes the number', () => {
    const { unmount } = page()
    expect(screen.getByText(/MATH 101: Maths for AI has 2 episodes out of the oven, in 1 season, each with its 6 pages and a practice test for the season\./)).toBeInTheDocument()
    unmount()
    windows = { catalogue: mathWith(['a', 'b', 'c'], 2) }
    page()
    expect(screen.getByText(/MATH 101: Maths for AI has 4 episodes out of the oven, in 2 seasons, each with its 6 pages/)).toBeInTheDocument()
  })

  it('says "1 episode" for one', () => {
    windows = { catalogue: mathWith(['a']) }
    page()
    expect(screen.getByText(/MATH 101: Maths for AI has 1 episode out of the oven, in 1 season,/)).toBeInTheDocument()
  })

  it('shows the Go link to the course', () => {
    page()
    expect(screen.getByRole('link', { name: 'Go to MATH 101: Maths for AI' })).toHaveAttribute('href', '/course/mathematics/math-101')
  })

  it('shows the loading line while the catalogue loads', () => {
    windows = { catalogue: null }
    page()
    expect(screen.getByText('Counting the menu...')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Open the/ })).toBeNull()
  })

  it('shows the failed line when the catalogue failed', () => {
    windows = { catalogue: null, catalogueFailed: true }
    page()
    expect(screen.getByText('The menu would not load, so there is no count to show. Try again in a moment.')).toBeInTheDocument()
  })

  it('shows the missing line when the course is not on the menu', () => {
    windows = { catalogue: { schools: [] } }
    page()
    expect(screen.getByText('That course is not on the menu right now.')).toBeInTheDocument()
  })

  it('shows every card a non empty line', () => {
    page()
    const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('pp-card'))
    for (const c of cards) expect(within(c).getAllByText(/\S/).some((n) => n.tagName === 'P' && n.textContent!.trim().length > 10), c.textContent!).toBe(true)
  })

  it('has no year, month name, quarter, dash glyph or hyphen between words, in any text it can show', () => {
    // Every text the page can show: the live page with its alt texts, the three states of the count, and the comment card
    // with and without an address; the note too (A0).
    const shown: string[] = []
    const take = (c: HTMLElement) => shown.push(c.textContent!, ...Array.from(c.querySelectorAll('img')).map((i) => i.alt))
    const { container, unmount } = page()
    take(container)
    unmount()
    for (const w of [{ catalogue: null }, { catalogue: null, catalogueFailed: true }, { catalogue: { schools: [] } }] as (typeof windows)[]) {
      windows = w
      const r = page()
      take(r.container)
      r.unmount()
    }
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '')
    windows = { catalogue: mathWith(['a']) }
    const r = page()
    take(r.container)
    r.unmount()
    const n = render(
      <MemoryRouter>
        <FirstVisitNote />
      </MemoryRouter>,
    )
    localStorage.clear()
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

  it('marks the welcome note as seen', () => {
    page()
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
  })
})
