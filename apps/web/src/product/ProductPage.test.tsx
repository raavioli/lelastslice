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
import { PLAN } from './plan'
import { EPISODE_LINES } from './features'
import { PLACES, placeById } from '../iso/placeSpecs'

// The page reads the catalogue, whether it failed, and the roadmaps from the windows; the Start here pop up reads the front
// window, and shows only when none is open, so the mock has none.
// STARTED is empty today; a test fills this list to see the Being written tile.
const started = vi.hoisted(() => [] as string[])
vi.mock('./plan', async (importOriginal) => ({ ...(await importOriginal<typeof import('./plan')>()), STARTED: started }))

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

const essential = {
  slug: 'essential-maths',
  title: 'Essential Maths and Stats',
  seasons: [{ slug: 'season-1', title: 'Season 1', episodes: [ep('e1'), ep('e2')] }],
}
const withEssential = (c: Catalogue): Catalogue => ({ schools: [{ ...c.schools[0]!, courses: [...c.schools[0]!.courses, essential] }] })
const PLANNED_COURSES = PLAN.flatMap((s) => s.courses).length
// The words a section shows, counted from its text nodes with every list of course tiles taken out.
const wordsOf = (el: Element) => {
  const copy = el.cloneNode(true) as Element
  copy.querySelectorAll('ul.pp-tiles').forEach((u) => u.remove())
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? '')
  return parts.join(' ').split(/\s+/).filter(Boolean).length
}
const BUDGETS: Record<string, number> = { 'pp-what': 65, 'pp-plan': 160, 'pp-get': 100, 'pp-start': 70, 'pp-coming': 110, 'pp-card': 50 }

beforeEach(() => {
  started.length = 0
  windows = { catalogue: mathWith(['a', 'b']), roadmaps: {} }
  localStorage.clear()
  vi.stubEnv('VITE_FEEDBACK_ADDRESS', 'card@example.org')
})
afterEach(() => vi.unstubAllEnvs())

describe('ProductPage', () => {
  const section = (id: string) => document.getElementById(id)!.closest('section')!
  const tilesOf = (el: HTMLElement) => Array.from(el.querySelectorAll('li.pp-tile')) as HTMLElement[]

  it('has six headings, in order', () => {
    page()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Le Last Slice',
      'The university',
      'Inside every lesson',
      'How to start',
      'What is coming',
      'Tell us what you think',
    ])
  })

  it('shows the Pizza Center place blurb as its lead, one source for the place window and the page', () => {
    const { container } = page()
    const blurb = placeById('pizza')?.blurb
    expect(blurb).toBe('Learn how AI works, one pizza shop story at a time.')
    expect(container.querySelector('p.pp-lead')?.textContent).toBe(blurb) // rule: pizza-lead-is-place-blurb
  })

  it('reads the lead from the place spec, not from a second copy', () => {
    const pizza = PLACES.find((p) => p.id === 'pizza')!
    const was = pizza.blurb
    pizza.blurb = 'A changed blurb.'
    try {
      const { container } = page()
      expect(container.querySelector('p.pp-lead')?.textContent).toBe('A changed blurb.')
    } finally {
      pizza.blurb = was
    }
  })

  it('opens with the lead and the how line, and drops the blurb, the "for anyone" paragraph and the ways to study count', () => {
    const { container } = page()
    expect(container.querySelector('p.pp-lead')?.textContent).toBe('Learn how AI works, one pizza shop story at a time.')
    expect(container.querySelector('p.pp-how')?.textContent).toBe('Each lesson shows one idea at work in a pizza chain, then writes it out, then lets you practise.')
    expect(container.textContent).not.toMatch(/Le Last Slice is a university/)
    expect(container.textContent).not.toMatch(/It is for anyone/)
    expect(container.textContent).not.toMatch(/ways to study/)
    expect(container.querySelector('.pp-note')?.textContent).toBe('An early pilot, open to friends first. No account needed.')
  })

  it('puts the avatar on the heading row', () => {
    const { container } = page()
    const row = container.querySelector('.pp-title')!
    expect(row.querySelector('img.pp-avatar')).not.toBeNull()
    expect(row.querySelector('h3#pp-what')).not.toBeNull()
  })

  it('both Start links go to startPath', () => {
    page()
    const links = screen.getAllByRole('link', { name: 'Start the first lesson' })
    expect(links).toHaveLength(2)
    for (const l of links) expect(l).toHaveAttribute('href', '/course/mathematics/math-101/a/lecture')
  })

  it('shows two count lines, the open ones from the catalogue and the plan ones from PLAN', () => {
    windows = { catalogue: mathWith(['a', 'b'], 2), roadmaps: {} }
    const { container } = page()
    const items = Array.from(container.querySelectorAll('ul.pp-counts li')).map((li) => li.textContent)
    expect(items).toEqual(['Open now: 1 course, 3 episodes.', `The plan: ${PLANNED_COURSES} courses in ${PLAN.length} schools.`]) // rule: hero-plan-count-derived
    expect(PLANNED_COURSES).toBe(67)
    expect(PLAN).toHaveLength(8)
  })

  it('counts as open only a course with an episode to open, as the tiles do', () => {
    const idle: Roadmap = { seasons: [{ number: 1, title: 'S', room: null, stops: [{ number: 1, title: 'x', lesson: 'y', episode: null }] }] }
    const base = mathWith(['a', 'b'])
    const other = { slug: 'linear-algebra', title: 'MATH 201: Linear algebra', seasons: [{ slug: 's1', title: 'One', episodes: [] }] }
    windows = { catalogue: { schools: [{ ...base.schools[0]!, courses: [...base.schools[0]!.courses, other] }] }, roadmaps: { 'mathematics/linear-algebra': idle } }
    const { container } = page()
    expect(container.querySelector('ul.pp-counts li')).toHaveTextContent('Open now: 1 course, 2 episodes.') // rule: hero-counts-only-openable-courses
    const tile = tilesOf(section('pp-plan')).find((t) => t.textContent!.includes('MATH 201'))!
    expect(tile.classList.contains('pp-tile-planned')).toBe(true)
    expect(tile.querySelector('a')).toBeNull()
  })

  it('one more episode changes the open count and the course tile', () => {
    windows = { catalogue: mathWith(['a', 'b']), roadmaps: {} }
    const { container, unmount } = page()
    expect(container.querySelector('ul.pp-counts li')).toHaveTextContent('Open now: 1 course, 2 episodes.')
    expect(screen.getByText('2 episodes live')).toBeInTheDocument()
    unmount()
    windows = { catalogue: mathWith(['a', 'b', 'c']), roadmaps: {} }
    const again = page()
    expect(again.container.querySelector('ul.pp-counts li')).toHaveTextContent('Open now: 1 course, 3 episodes.') // rule: hero-open-count-derived
    expect(screen.getByText('3 episodes live')).toBeInTheDocument()
  })

  it('says 1 episode and 1 course for one', () => {
    windows = { catalogue: mathWith(['a']), roadmaps: {} }
    const { container } = page()
    expect(container.querySelector('ul.pp-counts li')).toHaveTextContent('Open now: 1 course, 1 episode.')
    expect(screen.getByText('1 episode live')).toBeInTheDocument()
  })

  it('has the university second, with a legend, a note and eight school titles in outline order', () => {
    page()
    const uni = section('pp-plan')
    expect(within(uni).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(PLAN.map((s) => s.title))
    const legend = uni.querySelector('.pp-legend')!
    expect(legend.textContent).toMatch(/Live/)
    expect(legend.textContent).toMatch(/Being written/)
    expect(legend.textContent).toMatch(/Planned/)
    expect(within(uni).getByText('Planned means not written yet. Names may change before a course opens.')).toBeInTheDocument()
    // The purpose line, first letter raised.
    expect(within(uni).getByText('The maths every other school leans on')).toBeInTheDocument()
  })

  it('draws a tile for each of the 67 planned courses, a code and a title each', () => {
    page()
    const tiles = tilesOf(section('pp-plan'))
    expect(tiles).toHaveLength(PLANNED_COURSES)
    expect(tiles[0]!.textContent).toContain('MATH 101')
    expect(tiles[0]!.textContent).toContain('Maths for AI, the essentials')
    expect(tiles.at(-1)!.textContent).toContain('CAP 410')
  })

  it('adds a live course outside the plan as one more tile with no code', () => {
    windows = { catalogue: withEssential(mathWith(['a'])), roadmaps: {} }
    page()
    const tiles = tilesOf(section('pp-plan'))
    expect(tiles).toHaveLength(PLANNED_COURSES + 1)
    const extra = tiles.find((t) => t.textContent!.includes('Essential Maths and Stats'))!
    expect(within(extra).getByRole('link', { name: 'Essential Maths and Stats' })).toHaveAttribute('href', '/course/mathematics/essential-maths')
    expect(extra.querySelector('.pp-code')).toBeNull()
    expect(screen.getByText('Mathematics courses: 2 live, 8 planned')).toBeInTheDocument()
  })

  it('holds no link, tabindex or role in a planned tile', () => {
    page()
    const planned = tilesOf(section('pp-plan')).filter((t) => t.classList.contains('pp-tile-planned'))
    expect(planned).toHaveLength(PLANNED_COURSES - 1)
    for (const t of planned) {
      expect(t.querySelector('a, [href], [tabindex], [role], button'), t.textContent!).toBeNull() // rule: planned-tile-not-pressable
      expect(t.matches('[tabindex], [role]'), t.textContent!).toBe(false) // rule: planned-tile-li-not-pressable
      expect(t.querySelector('.pp-tag')).toHaveTextContent(/^Planned$/)
    }
  })

  it('links the MATH 101 tile to its Roadmap, tags it Live and counts its episodes', () => {
    windows = { catalogue: mathWith(['a', 'b'], 2), roadmaps: comingRoadmaps }
    page()
    const tile = tilesOf(section('pp-plan'))[0]!
    expect(within(tile).getByRole('link', { name: 'Maths for AI, the essentials' })).toHaveAttribute('href', '/course/mathematics/math-101')
    expect(tile.querySelector('.pp-tag')).toHaveTextContent(/^Live$/)
    expect(tile).toHaveTextContent('1 of 2 episodes live')
  })

  it('shows a course in the works with nothing to open as Being written, plain text and no link', () => {
    started.push('MATH 201')
    page()
    const tile = tilesOf(section('pp-plan')).find((t) => t.textContent!.includes('MATH 201'))!
    expect(tile.querySelector('.pp-tag')).toHaveTextContent(/^Being written$/)
    expect(tile.querySelector('a, [href], [tabindex], [role], button')).toBeNull()
    expect(screen.getByText('Mathematics courses: 1 live, 1 being written, 7 planned')).toBeInTheDocument() // rule: summary-names-being-written
  })

  it('starts open only a school with a live course', () => {
    const { container } = page()
    const folds = Array.from(section('pp-plan').querySelectorAll('details'))
    expect(folds).toHaveLength(PLAN.length)
    expect(folds.map((d) => d.hasAttribute('open'))).toEqual(PLAN.map((s) => s.title === 'Mathematics')) // rule: school-open-only-with-live
    expect(container.querySelectorAll('details[open]')).toHaveLength(1)
  })

  it('names each school strip with its live and planned counts, a zero left out', () => {
    page()
    const summaries = Array.from(section('pp-plan').querySelectorAll('summary'))
    expect(summaries.map((s) => s.textContent!.trim())).toEqual([
      'Mathematics courses: 1 live, 8 planned',
      'Machine Learning courses: 5 planned',
      'Language Models courses: 8 planned',
      'Vision, Audio and Generative Media courses: 8 planned',
      'AI Applications courses: 15 planned',
      'Production courses: 7 planned',
      'Safety and Ethics courses: 5 planned',
      'Capstone Studio courses: 10 planned',
    ])
    for (const s of summaries) expect(s.querySelector('.pp-strip')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows only the status line in the university while the catalogue loads or failed', () => {
    windows = { catalogue: null, roadmaps: {} }
    const { container, unmount } = page()
    expect(within(section('pp-plan')).getByText('Loading the courses...')).toBeInTheDocument()
    expect(container.querySelector('li.pp-tile')).toBeNull()
    expect(container.querySelector('details')).toBeNull()
    unmount()
    windows = { catalogue: null, catalogueFailed: true, roadmaps: {} }
    const again = page()
    expect(within(section('pp-plan')).getByText('The courses would not load. Try again in a moment.')).toBeInTheDocument()
    expect(again.container.querySelector('li.pp-tile')).toBeNull()
  })

  it('never shows the sample course', () => {
    windows = { catalogue: withSample(mathWith(['a', 'b'])), roadmaps: {} }
    const { container } = page()
    expect(container.textContent).not.toMatch(/sample/i)
  })

  it('keeps each section inside its word budget', () => {
    windows = { catalogue: withEssential(mathWith(['a', 'b'])), roadmaps: {} }
    page()
    for (const [id, budget] of Object.entries(BUDGETS)) {
      const n = wordsOf(section(id))
      expect(n, `${id}: ${n} words`).toBeLessThanOrEqual(budget) // rule: section-word-budget
      expect(n, `${id} has words`).toBeGreaterThan(5)
    }
  })

  it('shows the lesson grid: six pages from PAGES with a picture link, a name and a short line each', () => {
    const { container } = page()
    const get = section('pp-get')
    expect(within(get).getByText('A lesson is one episode. Each comes as 6 pages.')).toBeInTheDocument()
    const items = Array.from(get.querySelectorAll('ul.pp-lessons > li'))
    expect(items).toHaveLength(PAGES.length)
    items.forEach((li, i) => {
      const p = PAGES[i]!
      expect(li.querySelector('.pp-lesson-name')).toHaveTextContent(p.name)
      const line = li.querySelector('.pp-lesson-line')!.textContent!
      expect(line).toBe(EPISODE_LINES[p.page])
      expect(line.trim().split(/\s+/).length, line).toBeLessThanOrEqual(8) // rule: lesson-line-eight-words
      const img = li.querySelector('a > img.pp-shot')!
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('width')
      expect(img).toHaveAttribute('height')
      expect(img.getAttribute('src') ?? '').not.toBe('')
      expect(img).toHaveAttribute('alt', `The ${p.name} page of Story a, as it looks in the app.`)
      expect(li.querySelector('a')).toHaveAttribute('href', `/course/mathematics/math-101/a/${p.page}`)
    })
    expect(container.querySelectorAll('img.pp-shot')).toHaveLength(PAGES.length)
    expect(get.querySelector('.pp-tag')).toBeNull()
    expect(get.querySelectorAll('h4, h5')).toHaveLength(0)
  })

  it('has one Also line of four links with no picture', () => {
    page()
    const also = section('pp-get').querySelector('p.pp-also')!
    expect(also.textContent).toBe('Also: Season tests, The Roadmap, Notes and bookmarks, The campus.')
    const links = Array.from(also.querySelectorAll('a'))
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/course/mathematics/math-101/seasons/season-1/test', '/course/mathematics/math-101', '/notes', '/'])
    expect(also.querySelector('img')).toBeNull()
  })

  it('shows the loading line and no Start link while the catalogue loads', () => {
    windows = { catalogue: null, roadmaps: {} }
    const { container } = page()
    // The hero and the university each show the line: it stands where the Start link would be, and where the tiles would be.
    expect(within(section('pp-what')).getAllByText('Loading the courses...')).toHaveLength(1)
    expect(within(section('pp-plan')).getAllByText('Loading the courses...')).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Start the first lesson' })).toBeNull()
    expect(container.querySelector('ul.pp-counts')).toBeNull()
    expect(container.querySelector('li.pp-tile')).toBeNull()
  })

  it('shows the failed line when the catalogue failed', () => {
    windows = { catalogue: null, catalogueFailed: true, roadmaps: {} }
    page()
    expect(within(section('pp-what')).getAllByText('The courses would not load. Try again in a moment.')).toHaveLength(1)
  })

  it('shows the missing line when the featured course is absent', () => {
    windows = { catalogue: { schools: [] }, roadmaps: {} }
    page()
    expect(screen.getAllByText('The first lesson is not available right now.')).toHaveLength(1)
  })

  it('says no account is needed, in How to start, in at most 25 words', () => {
    page()
    const note = section('pp-start').querySelector('p.pp-sign-in')!
    expect(note.textContent).toBe('You do not need an account. Sign in is closed during the pilot, so the app does not save your progress yet.') // rule: sign-in-note-words
    expect(note.textContent!.startsWith('You do not need an account.')).toBe(true)
    expect(note.textContent!.trim().split(/\s+/).length).toBeLessThanOrEqual(25)
    expect(within(note as HTMLElement).getByText('You do not need an account.').tagName).toBe('STRONG')
    const steps = section('pp-start').querySelectorAll('ol.pp-steps > li')
    expect(steps).toHaveLength(3)
    expect(steps[0]).toHaveTextContent('Story a')
  })

  it('says the comment card in the words of the spec, with the note', () => {
    page()
    const card = section('pp-card')
    expect(card.querySelector('p')!.textContent).toBe('This is a pilot, so your comments decide what gets fixed first. Every pizza shop keeps a comment card by the till; this is ours.')
    expect(card.querySelector('.pp-note')!.textContent).toBe('It opens your own mail app. Nothing is sent from this page.')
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
        <StartHere live={{ school: 'mathematics', seasons: 1, episodes: 1, firstSeason: { slug: 'season-1', title: 'Season 1' }, firstEpisode: { slug: 'a', title: 'Story a', lesson: 'x' } }} />
      </MemoryRouter>,
    )
    expect(within(n.container).getByRole('dialog', { name: 'Start here', hidden: true })).toBeInTheDocument()
    take(n.container)
    // The planned university: every school title and purpose, every course title, and the three state words.
    shown.push(...PLAN.flatMap((s) => [s.title, s.purpose, ...s.courses.map((c) => c.title)]), 'Live', 'Being written', 'Planned')
    expect(shown.filter((t) => t.trim()).length).toBeGreaterThan(8)
    for (const text of shown) {
      expect(text).not.toMatch(/\b(19|20)\d\d\b/)
      // The month May is only the capitalised word: the planned note says "Names may change", the modal verb.
      expect(text).not.toMatch(/\b(january|february|march|april|june|july|august|september|october|november|december)\b/i)
      expect(text).not.toMatch(/\bMay\b/)
      expect(text).not.toMatch(/\bQ[1-4]\b/)
      expect(text).not.toMatch(/\bsoon\b/i) // rule: no-soon-word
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
