import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { createSeasonStore } from '../seasonStore'
import { IsoCampus, type WindowRequest } from './IsoCampus'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

let reduceMotion = true

beforeEach(() => {
  reduceMotion = true
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 1280,
    bottom: 760,
    width: 1280,
    height: 760,
    toJSON() {},
  } as DOMRect)
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce') ? reduceMotion : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const LARGE = 'ai-engineering/large-course'
type Extra = { seasonStore?: ReturnType<typeof createSeasonStore>; onOpenWindow?: (r: WindowRequest) => void; onVisit?: (path: string) => void }
const mount = (extra: Extra = {}) => render(<IsoCampus catalogue={campusCatalogue} done={campusDone} {...extra} />)
const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
// The campus items are <g role="button" aria-label>. getByRole would compute the
// accessible role and name of every node in a map of thousands: seconds under CPU
// load, which is what timed these tests out. Reading the attributes is the same
// lookup without that cost.
const buttons = () => [...document.querySelectorAll<SVGElement>('[role="button"][aria-label]')]
const btn = (name: string) => {
  const hit = buttons().find((b) => b.getAttribute('aria-label') === name)
  if (!hit) throw new Error(`No button named "${name}"`)
  return hit
}

async function openLarge(extra: Extra = {}) {
  const user = userEvent.setup()
  mount(extra)
  await user.click(btn('Course: Large Course'))
  return user
}

describe('IsoCampus', () => {
  it('renders every district and course as named buttons, and every prerequisite road', () => {
    mount()
    for (const s of campusCatalogue.schools) {
      expect(btn(`School: ${s.title}`)).toBeInTheDocument()
      for (const c of s.courses) expect(btn(`Course: ${c.title}`)).toBeInTheDocument()
    }
    expect(btn('Prerequisite road: Algebra to Large Course')).toBeInTheDocument()
    expect(btn('Prerequisite road: Geometry to Large Course')).toBeInTheDocument()
    expect(btn('Prerequisite road: Algebra to Geometry')).toBeInTheDocument()
  })

  it('draws the SVG campus whatever the URL asks: ?renderer=canvas is ignored', () => {
    window.history.replaceState(null, '', '/?renderer=canvas')
    try {
      const { container } = mount()
      expect(container.querySelector('canvas')).toBeNull()
      expect(container.querySelectorAll('svg')).toHaveLength(1)
      expect(container.querySelector('.iso')).not.toHaveAttribute('data-renderer')
      expect(screen.getByRole('group', { name: 'Campus map' }).tagName.toLowerCase()).toBe('svg')
    } finally {
      window.history.replaceState(null, '', '/')
    }
  })

  it('wobbles by jittered paths: no SVG filter anywhere', () => {
    const { container } = mount()
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.querySelector('filter')).toBeNull()
    expect(container.querySelector('[filter]')).toBeNull()
  })

  it('flying to a course updates the breadcrumb and opens the roof', async () => {
    await openLarge()
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course')
    const svg = screen.getByRole('group', { name: 'Campus map' })
    expect(svg.style.getPropertyValue('--roofpe-0')).toBe('none')
  })

  it('says the TA cubicle is coming soon', async () => {
    const user = await openLarge()
    await user.click(btn('TA: opening soon, Large Course'))
    expect(screen.getByRole('status', { name: 'Announcements' }).textContent).toContain('coming soon')
  })

  it('highlights what the mouse picked, like keyboard focus', async () => {
    const user = await openLarge()
    const roof = btn('Course: Large Course')
    expect(roof).toHaveClass('sel')
    await user.click(btn('Lecture: S1 E4, Large Course'))
    expect(btn('Lecture: S1 E4, Large Course')).toHaveClass('sel')
    expect(roof).not.toHaveClass('sel')
  })

  it('highlights only the picked thing itself, not everything that leads to it', async () => {
    const user = await openLarge()
    await user.click(btn('Lecture: Season 1, Large Course'))
    expect(btn('Lecture: Season 1, Large Course')).toHaveClass('sel')
    const platform = document.querySelector('g[data-id^="ai-engineering/large-course/lecture/platform/"]')
    expect(platform).not.toBeNull()
    expect(platform).not.toHaveClass('sel')
  })

  it('opens the season test and the final exam from the teacher\'s desk', async () => {
    const user = await openLarge()
    await user.click(btn('Season test: Season 1, Large Course'))
    expect(crumbs()).toBe("Campus / AI Engineering / Large Course / Teacher's desk / Season test")
    await user.click(btn('Final exam: Large Course'))
    expect(crumbs()).toBe("Campus / AI Engineering / Large Course / Teacher's desk / Final exam")
  })

  it('updates the breadcrumb after a drag', async () => {
    await openLarge()
    const svg = screen.getByRole('group', { name: 'Campus map' })
    fireEvent.pointerDown(svg, { clientX: 600, clientY: 400, buttons: 1 })
    for (let i = 1; i <= 10; i++) fireEvent.pointerMove(svg, { clientX: 600 + i * 300, clientY: 400 - i * 120, buttons: 1 })
    fireEvent.pointerUp(svg, { clientX: 3600, clientY: -800 })
    await waitFor(() => expect(crumbs()).not.toContain('Large Course'))
    expect(crumbs()?.startsWith('Campus')).toBe(true)
  })

  it('has no seasons remote any more', async () => {
    await openLarge()
    expect(screen.queryByRole('group', { name: 'Seasons remote' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Channel up' })).toBeNull()
  })
})

describe('the shared selected season', () => {
  const folders = (s: number) => buttons().filter((b) => new RegExp(`^(Cheat sheet|Flash cards): Ep \\d+, Season ${s}, Large Course`).test(b.getAttribute('aria-label')!)).length

  it('shows Season 1 until a season is picked', async () => {
    await openLarge()
    expect(folders(1)).toBe(18)
    expect(btn('Lecture: Season 1, Large Course')).toBeInTheDocument()
  })

  it('shows the season the store holds, one desk per episode, and follows changes', async () => {
    const store = createSeasonStore()
    await openLarge({ seasonStore: store })
    act(() => store.set(LARGE, 6))
    expect([folders(7), folders(1)]).toEqual([16, 0])
    expect(btn('Season test: Season 7, Large Course')).toBeInTheDocument()
    act(() => store.set(LARGE, 0))
    expect([folders(7), folders(1)]).toEqual([0, 18])
  })

  it('a season picked for another course leaves this classroom alone (negative control)', async () => {
    const store = createSeasonStore()
    await openLarge({ seasonStore: store })
    act(() => store.set('maths/algebra', 1))
    expect(folders(1)).toBe(18)
  })

  it('flickers the switched classroom for 400 ms, unless the user prefers reduced motion', async () => {
    const store = createSeasonStore()
    await openLarge({ seasonStore: store })
    const map = () => screen.getByRole('group', { name: 'Campus map' })
    act(() => store.set(LARGE, 1))
    expect(map().getAttribute('data-switch')).toBeNull()
    reduceMotion = false
    act(() => store.set(LARGE, 2))
    expect(map().getAttribute('data-switch')).toBe(LARGE)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500))
    })
    expect(map().getAttribute('data-switch')).toBeNull()
  })
})

describe('opening windows from the classroom', () => {
  it('opens the Course window when a course building is clicked, and flies there too', async () => {
    const calls: WindowRequest[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r) })
    expect(calls).toEqual([{ window: 'course', course: LARGE }])
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course')
    void user
  })

  it('visits the episode\'s cheat sheet or flash cards page when a desk folder is clicked, and opens no window', async () => {
    const calls: WindowRequest[] = []
    const visits: string[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r), onVisit: (p) => visits.push(p) })
    calls.length = 0
    await user.click(btn('Cheat sheet: Ep 4, Season 1, Large Course'))
    await user.click(btn('Flash cards: Ep 5, Season 1, Large Course'))
    expect(visits).toEqual([`/course/${LARGE}/s1-e4/handout`, `/course/${LARGE}/s1-e5/deck`])
    expect(calls).toEqual([])
  })

  it('opens Notes from the whiteboard, and Notes with the TA focused from the cubicle', async () => {
    const calls: WindowRequest[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r) })
    calls.length = 0
    await user.click(btn('Whiteboard: your notes, bookmarks and reminders, Large Course'))
    await user.click(btn('TA: opening soon, Large Course'))
    expect(calls).toEqual([
      { window: 'notes', course: LARGE },
      { window: 'notes', course: LARGE, ta: true },
    ])
    expect(screen.getByRole('status', { name: 'Announcements' }).textContent).toContain('coming soon')
  })

  it('opens no window for the teacher\'s desk, a slide, or the Back out button (negative control)', async () => {
    const calls: WindowRequest[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r) })
    calls.length = 0
    await user.click(btn("Teacher's desk: tests, Large Course"))
    await user.click(btn('Lecture: S1 E4, Large Course'))
    await user.click(screen.getByRole('button', { name: 'Back out' }))
    expect(calls).toEqual([])
  })

  it('visits the lecture page when a slide on the lecture screen is clicked', async () => {
    const visits: string[] = []
    const user = await openLarge({ onVisit: (p) => visits.push(p) })
    await user.click(btn('Lecture: S1 E4, Large Course'))
    await user.click(btn("Teacher's desk: tests, Large Course"))
    expect(visits).toEqual([`/course/${LARGE}/s1-e4/lecture`])
  })

  it('keeps the sky plane layer inside the map area, not in the toolbar or the map itself', () => {
    reduceMotion = false
    mount()
    const layer = screen.getByTestId('sky-layer')
    expect(layer.parentElement).toHaveClass('stage')
    expect(layer.closest('svg')).toBeNull()
    expect(layer.closest('.toolbar')).toBeNull()
  })

  it('draws no sky plane when the visitor prefers reduced motion', () => {
    mount()
    expect(screen.queryByTestId('sky-layer')).toBeNull()
  })
})
