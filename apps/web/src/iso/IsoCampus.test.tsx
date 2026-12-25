import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { createSeasonStore } from '../seasonStore'
import type { DeskFolder } from './interior'
import { PLACES } from './placeSpecs'
import { frameCam } from './camera'
import { buildCampusLayout } from './layout'
import { patternId, SvgDefs, SvgScene } from './svg/SvgScene'
import type { DrawItem, Shape } from './drawlist'
import { IsoCampus, MAX_FLIGHT_MS, MIN_FLIGHT_MS, PERF_CAP, type WindowRequest } from './IsoCampus'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

let reduceMotion = true
const resizeCallbacks: (() => void)[] = []

beforeEach(() => {
  reduceMotion = true
  resizeCallbacks.length = 0
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resizeCallbacks.push(cb)
      }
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
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const LARGE = 'ai-engineering/large-course'
// The folders bookmarked onto the Large Course desk: S1 E4 and S1 E5, a cheat sheet and a deck each.
const FOLDERS: Record<string, DeskFolder[]> = { [LARGE]: [{ episode: 's1-e4', part: 'handout' }, { episode: 's1-e5', part: 'handout' }, { episode: 's1-e5', part: 'deck' }, { episode: 's1-e4', part: 'deck' }] }
const STOPS = campusCatalogue.schools[0]!.courses[0]!.seasons.reduce((n, x) => n + x.episodes.length, 0)
// campusDone finished S1 E1 to E3.
const ROADMAP = `Roadmap: ${STOPS} stops, 3 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20, Large Course`
type Extra = { seasonStore?: ReturnType<typeof createSeasonStore>; onOpenWindow?: (r: WindowRequest) => void; onVisit?: (path: string) => void; folders?: Record<string, DeskFolder[]> }
const mount = (extra: Extra = {}) => render(<IsoCampus catalogue={campusCatalogue} done={campusDone} folders={FOLDERS} {...extra} />)
// The breadcrumb is drawn only below the whole campus; at the campus its trail is the one word.
const crumbs = () => screen.queryByRole('navigation', { name: 'Breadcrumb' })?.textContent ?? 'Campus'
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

// The camera flight runs on requestAnimationFrame and performance.now, so those are the only clocks faked;
// setTimeout stays real so userEvent and waitFor keep working. afterEach puts the real clocks back.
function flightClock() {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
}
// Step past the longest flight, plus one frame, so any flight has landed.
const land = () => act(() => void vi.advanceTimersByTime(MAX_FLIGHT_MS + 17))
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const campus = () => screen.getByRole('group', { name: 'Campus map' })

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

  it('shows "Back out" and the breadcrumb only below the whole campus, so the toolbar of a phone is one line', async () => {
    const user = await openLarge()
    expect(screen.getByRole('button', { name: 'Back out' })).toBeEnabled()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Whole campus' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Back out' })).toBeNull()) // rule: toolbar-below-the-campus-only
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Whole campus' })).toBeEnabled()
  })

  it('moves the keyboard focus to "Whole campus" when Back out reaches the campus and goes away', async () => {
    const user = await openLarge()
    for (let i = 0; i < 8 && screen.queryByRole('button', { name: 'Back out' }); i++) {
      const before = crumbs()
      screen.getByRole('button', { name: 'Back out' }).focus()
      await user.keyboard('{Enter}') // by keyboard, as a learner without a mouse does
      // Each press goes up one level: wait for the breadcrumb to change (it ends at the campus, where Back out goes away).
      await waitFor(() => expect(crumbs()).not.toBe(before))
    }
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Back out' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Whole campus' })).toHaveFocus() // rule: focus-leaves-back-out-for-whole-campus
  })

  it('moves the keyboard focus to "Whole campus" when a wheel zoom out settles on the campus while Back out has focus', async () => {
    await openLarge()
    screen.getByRole('button', { name: 'Back out' }).focus()
    expect(screen.getByRole('button', { name: 'Back out' })).toHaveFocus()
    for (let i = 0; i < 8; i++) fireEvent.wheel(campus(), { deltaY: 1000, clientX: 640, clientY: 380 })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Back out' })).toBeNull())
    expect(document.body).not.toHaveFocus()
    expect(screen.getByRole('button', { name: 'Whole campus' })).toHaveFocus()
  })

  it('draws no "Back out" and no breadcrumb on first paint', () => {
    mount()
    expect(screen.queryByRole('button', { name: 'Back out' })).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull()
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
    await user.click(btn('Season test: Season 1, Large Course'))
    expect(btn('Season test: Season 1, Large Course')).toHaveClass('sel')
    expect(roof).not.toHaveClass('sel')
  })

  it('highlights only the picked thing itself, not everything that leads to it', async () => {
    const user = await openLarge()
    await user.click(btn(ROADMAP))
    expect(btn(ROADMAP)).toHaveClass('sel')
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

describe('the zoom band', () => {
  const kits = () => document.querySelectorAll('[data-id$="/kit"]').length
  // The life layer's near detail (LLS-171 slice 2): seats, people standing and crates, and the lamps beside the walk and the quay.
  const detail = () => document.querySelectorAll('[data-id^="seat/"], [data-id^="stander/"], [data-id^="crates/"]').length
  const lamps = () => document.querySelectorAll('[data-id^="lamp-"]').length
  // The Registrar's Office and the places show their names in the far band too, from the width their building has on screen
  // (labels.ts, far-band-no-course-name); a course name is near detail only.
  const CIVIC = ["Registrar's Office", ...PLACES.map((p) => p.title)]
  const lbl = () => [...document.querySelectorAll('.labels .lbl-course')].map((t) => t.textContent ?? '')
  const courseNames = () => lbl().filter((t) => !CIVIC.includes(t)).length
  const civicNames = () => lbl().filter((t) => CIVIC.includes(t)).length

  it('starts in the far band at 1280 by 760: no door kit and no course name in the DOM, the school names and the civic names shown and no "new school"', () => {
    mount()
    expect(campus()).toHaveAttribute('data-band', 'far')
    expect(kits()).toBe(0)
    expect([detail(), lamps()]).toEqual([0, 4])
    expect(document.querySelectorAll('[data-id="smoke/chimney"], [data-id="van/kitchen"], [data-id="paths"]')).toHaveLength(3)
    expect(courseNames()).toBe(0)
    expect(civicNames()).toBe(CIVIC.length)
    expect([...document.querySelectorAll('.labels .lbl-school')].map((t) => t.textContent).sort()).toEqual(['AI Engineering', 'Mathematics', 'Sample School'])
    expect([...document.querySelectorAll('.labels .lbl-plot')]).toEqual([])
    // Left out, not hidden: nothing in the map is hidden with CSS to make the far band.
    expect(document.querySelector('.iso svg [style*="display: none"], .iso svg [visibility="hidden"]')).toBeNull()
  })

  it('writes a school name smaller on a small map, 900 by 700 and 1280 by 760, and at the style sheet size at 1600 by 1000', () => {
    const sizes = () => [...document.querySelectorAll<SVGTextElement>('.labels .lbl-school')].map((t) => t.style.fontSize)
    const box = (w: number, h: number) =>
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON() {} } as DOMRect)
    // Founder ruling of 2026-12-24: the first frame is smaller on the peninsula, so at 1280 by 760 (the frame is near 2.7 pixels
    // for each iso unit, below the 3.5 that sets the style sheet size) the names are 13.95 pixels, written as 14.
    const first = mount()
    expect(sizes().map((v) => Math.round(parseFloat(v) * 10) / 10)).toEqual([14, 14, 14])
    first.unmount()
    // At 1600 by 1000 the frame reaches 3.5 or more, so the style sheet size stands and no inline size is written.
    box(1600, 1000)
    const second = mount()
    expect(sizes()).toEqual(['', '', ''])
    second.unmount()
    box(900, 700)
    mount()
    // 18 pixels at 3.5 pixels for each iso unit; the built campus frame is at 2.50 here, so 12.85 (founder ruling of 2026-12-24).
    expect(sizes().map((v) => Math.round(parseFloat(v) * 10) / 10)).toEqual([12.9, 12.9, 12.9]) // rule: school-name-drawn-at-its-size
    expect([...document.querySelectorAll('.labels .lbl-plot')]).toEqual([])
  })

  // The scale the map is drawn at, from the transform of the scene group.
  const scaleNow = () => Number(/scale\(([\d.]+)\)/.exec(campus().querySelector('g[transform]')!.getAttribute('transform')!)![1])

  it('starts on the built campus, and Whole campus returns to it, while the zoom floor keeps the full frame so an empty plot stays reachable', async () => {
    const layout = buildCampusLayout(campusCatalogue)
    mount()
    const built = frameCam(layout.built, 1280, 760, 1).s
    const full = frameCam(layout.frame, 1280, 760, 1).s
    expect(built).toBeGreaterThan(full)
    expect(scaleNow()).toBeCloseTo(built, 2) // rule: first-frame-fits-the-built-campus
    // Far out with the wheel: no further than the floor, 0.8 of the full frame's scale.
    for (let i = 0; i < 6; i++) fireEvent.wheel(campus(), { deltaY: 1000, clientX: 640, clientY: 380 })
    expect(scaleNow()).toBeCloseTo(full * 0.8, 2)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Whole campus' }))
    expect(scaleNow()).toBeCloseTo(built, 2)
  })

  it('crosses to the near band at 5 pixels for each iso unit: the door kit of every hall and the course and place names are drawn, and go again on the way out', () => {
    mount()
    const svg = campus()
    const scale = () => Number(/scale\(([\d.]+)\)/.exec(svg.querySelector('g[transform]')!.getAttribute('transform')!)![1])
    expect(scale()).toBeLessThan(5)
    fireEvent.wheel(svg, { deltaY: -200, clientX: 640, clientY: 380 })
    // Founder ruling of 2026-12-24: the first frame is smaller (about 2.7), so one wheel step no longer reaches 5; two do.
    expect(scale()).toBeLessThan(5)
    fireEvent.wheel(svg, { deltaY: -200, clientX: 640, clientY: 380 })
    expect(scale()).toBeGreaterThanOrEqual(5)
    expect(svg).toHaveAttribute('data-band', 'near')
    expect(kits()).toBe(5)
    expect([detail(), lamps()]).toEqual([13, 14])
    expect(courseNames()).toBeGreaterThan(0)
    fireEvent.wheel(svg, { deltaY: 400, clientX: 640, clientY: 380 })
    expect(scale()).toBeLessThan(5)
    expect(svg).toHaveAttribute('data-band', 'far')
    expect(kits()).toBe(0)
    expect([detail(), lamps()]).toEqual([0, 4])
    expect(courseNames()).toBe(0)
  })
})

describe('boats and buses', () => {
  const movers = () => [...document.querySelectorAll<SVGElement>('.iso svg .mover')]
  const toggle = () => screen.queryByRole('button', { name: 'Pause motion' })

  it('moves each boat and bus by a CSS animation on its own element, 32 in all in the far band, and none of them takes the pointer or the keyboard', () => {
    reduceMotion = false
    mount()
    expect(movers()).toHaveLength(32)
    for (const m of movers()) {
      expect(m.style.getPropertyValue('--run-x')).toMatch(/^-?[\d.]+px$/)
      expect(m.style.getPropertyValue('--run-s')).toMatch(/^[\d.]+s$/)
      expect(m.style.getPropertyValue('--run-d')).toMatch(/^-?[\d.]+s$/) // 0s, or a head start for a mover with a phase
      expect(m.style.pointerEvents).toBe('none')
      expect([m.getAttribute('role'), m.getAttribute('tabindex'), m.getAttribute('aria-label')]).toEqual([null, null, null])
    }
  })

  it('has a Pause motion toggle beside Whole campus: aria-pressed and data-motion flip on each press, and its text stays the same', async () => {
    reduceMotion = false
    const user = userEvent.setup()
    mount()
    const b = toggle()!
    expect(b.previousElementSibling).toHaveTextContent('Whole campus')
    expect([b.getAttribute('aria-pressed'), campus().getAttribute('data-motion')]).toEqual(['false', 'running'])
    await user.click(b)
    expect([b.getAttribute('aria-pressed'), campus().getAttribute('data-motion'), b.textContent]).toEqual(['true', 'paused', 'Pause motion'])
    // The keyboard works it too.
    b.focus()
    await user.keyboard('{Enter}')
    expect([b.getAttribute('aria-pressed'), campus().getAttribute('data-motion'), b.textContent]).toEqual(['false', 'running', 'Pause motion'])
  })

  it('under reduced motion nothing moves and the toggle is not shown', () => {
    reduceMotion = true
    mount()
    expect(toggle()).toBeNull()
    expect(movers()).toHaveLength(0)
    // The boats and buses are still drawn, each in its still frame.
    expect(document.querySelectorAll('[data-id^="bus-"]').length).toBe(4)
  })
})

describe('an empty plot', () => {
  it('is a named button for each of the 2 plots; activating plot N writes "New school plot N: coming soon" to the Announcements status region', async () => {
    const user = userEvent.setup()
    mount()
    for (let n = 1; n <= 2; n++) expect(btn(`New school plot ${n}`)).toHaveAttribute('tabindex', '0')
    await user.click(btn('New school plot 2'))
    expect(screen.getByRole('status', { name: 'Announcements' })).toHaveTextContent('New school plot 2: coming soon')
    btn('New school plot 1').focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('status', { name: 'Announcements' })).toHaveTextContent('New school plot 1: coming soon')
    expect(campus()).toHaveAttribute('data-focus', 'plot:1')
  })
})

describe('words painted on the map', () => {
  it('are drawn beside their button, never inside it, and hidden from assistive technology: a button holds no text its name lacks (WCAG 2.5.3)', () => {
    mount()
    const painted = [...document.querySelectorAll('.iso svg text[class^="t-"]')]
    expect(painted.map((t) => t.textContent)).toEqual(expect.arrayContaining(['Roadmap', "Today's lesson", 'Open lesson', 'Tests']))
    expect(painted.filter((t) => t.closest('[role="button"]')).map((t) => t.textContent)).toEqual([])
    for (const t of painted) expect(t.closest('[aria-hidden="true"]'), t.textContent ?? '').not.toBeNull()
  })

  it('keeps the words of a button with it: they sit right after it, fade and flicker with it, and a click on them goes through to it', () => {
    mount()
    const screenBtn = document.querySelector(`[data-id^="${LARGE}/lecture/screen/"][role="button"]`)!
    const words = screenBtn.nextElementSibling!
    expect([words.getAttribute('data-words'), words.getAttribute('aria-hidden'), words.getAttribute('data-ch')]).toEqual([screenBtn.getAttribute('data-id'), 'true', screenBtn.getAttribute('data-ch')])
    expect((words as SVGElement).style.pointerEvents).toBe('none')
    expect(words.querySelector('text')!.textContent).toBe('Roadmap')
  })
})

describe('the shared selected season', () => {
  const folders = () => buttons().filter((b) => /^(Cheat sheet|Flash cards): \d+\.\d+, lesson .+, bookmarked$/.test(b.getAttribute('aria-label')!)).length

  it('shows the Season 1 test until a season is picked, and the whole roadmap', async () => {
    await openLarge()
    expect(btn('Season test: Season 1, Large Course')).toBeInTheDocument()
    expect(btn(ROADMAP)).toBeInTheDocument()
    expect(folders()).toBe(4)
  })

  it('shows the season test the store holds and follows changes, leaving the roadmap and the desk as they are', async () => {
    const store = createSeasonStore()
    await openLarge({ seasonStore: store })
    act(() => store.set(LARGE, 6))
    expect(btn('Season test: Season 7, Large Course')).toBeInTheDocument()
    expect(buttons().some((b) => b.getAttribute('aria-label') === 'Season test: Season 1, Large Course')).toBe(false)
    expect([folders(), btn(ROADMAP) !== undefined]).toEqual([4, true])
    act(() => store.set(LARGE, 0))
    expect(btn('Season test: Season 1, Large Course')).toBeInTheDocument()
  })

  it('a season picked for another course leaves this classroom alone (negative control)', async () => {
    const store = createSeasonStore()
    await openLarge({ seasonStore: store })
    act(() => store.set('maths/algebra', 1))
    expect(btn('Season test: Season 1, Large Course')).toBeInTheDocument()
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

describe('the lesson tooltip on a desk folder', () => {
  const FOLDER = 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked'
  const OTHER = 'Cheat sheet: 1.5, lesson Maths of S1 E5, Season 1, Large Course, bookmarked'
  const TIP = '1.4: Maths of S1 E4'
  const OTHER_TIP = '1.5: Maths of S1 E5'
  // The tooltip is aria-hidden (the folder's name already holds the lesson), so look it up as hidden.
  const tip = () => screen.queryByRole('tooltip', { hidden: true })
  const hover = (name: string, pointerType = 'mouse') => fireEvent.pointerEnter(btn(name), { pointerType })
  const leave = (name: string, pointerType = 'mouse') => fireEvent.pointerLeave(btn(name), { pointerType })
  // jsdom matches :focus-visible for any focused element; a test says when the browser would not.
  const realMatches = Element.prototype.matches
  let visible = true
  const focusVisible = (v: boolean) => {
    visible = v
  }
  beforeEach(() => {
    visible = true
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
      return sel === ':focus-visible' ? visible : realMatches.call(this, sel)
    })
  })

  it('shows on pointer hover, names the lesson, and goes on leave', async () => {
    const user = await openLarge()
    expect(tip()).toBeNull()
    await user.hover(btn(FOLDER))
    expect(tip()).toHaveTextContent(TIP)
    await user.unhover(btn(FOLDER))
    expect(tip()).toBeNull()
  })

  it('shows on keyboard focus and goes on blur', async () => {
    await openLarge()
    act(() => btn(FOLDER).focus())
    expect(tip()).toHaveTextContent(TIP)
    act(() => btn(FOLDER).blur())
    expect(tip()).toBeNull()
  })

  it('is hidden from assistive technology, since the folder name already holds the lesson', async () => {
    await openLarge()
    hover(FOLDER)
    expect(tip()).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('hovers for a mouse or a pen, never for touch (negative control: a mouse does)', async () => {
    await openLarge()
    hover(FOLDER, 'touch')
    expect(tip()).toBeNull()
    hover(FOLDER, 'mouse')
    expect(tip()).toHaveTextContent(TIP)
    leave(FOLDER)
    hover(FOLDER, 'pen')
    expect(tip()).toHaveTextContent(TIP)
  })

  it('shows on focus only when the browser calls it focus visible: a tap or a click focus shows nothing', async () => {
    await openLarge()
    focusVisible(false)
    act(() => btn(FOLDER).focus())
    expect(tip()).toBeNull()
    act(() => btn(FOLDER).blur())
    focusVisible(true)
    act(() => btn(FOLDER).focus())
    expect(tip()).toHaveTextContent(TIP)
  })

  it('does not stick: after a touch, keyboard focus still shows it; after a mouse press and a mouse close of a window, the focus handed back shows nothing', async () => {
    await openLarge()
    fireEvent.pointerDown(btn(FOLDER), { pointerType: 'touch' })
    focusVisible(true)
    act(() => btn(FOLDER).focus())
    expect(tip()).toHaveTextContent(TIP)
    act(() => btn(FOLDER).blur())
    // A mouse close of a window hands focus back to the folder, and the browser does not call that focus visible.
    // (An Escape close does: that shows the tooltip, which is right for a keyboard user.)
    fireEvent.pointerDown(btn(FOLDER), { pointerType: 'mouse' })
    focusVisible(false)
    act(() => btn(FOLDER).focus())
    expect(tip()).toBeNull()
  })

  it('clears only what its own folder and trigger showed: a pointer passing over folder B leaves the focus tooltip of folder A', async () => {
    await openLarge()
    act(() => btn(FOLDER).focus())
    hover(OTHER)
    expect(tip()).toHaveTextContent(OTHER_TIP)
    leave(OTHER)
    expect(tip()).toHaveTextContent(TIP)
    // A pointer leaving a folder it never entered clears nothing.
    leave(OTHER)
    expect(tip()).toHaveTextContent(TIP)
    act(() => btn(FOLDER).blur())
    expect(tip()).toBeNull()
    // Likewise a late leave from folder A does not clear the tooltip folder B has since taken over.
    hover(FOLDER)
    hover(OTHER)
    leave(FOLDER)
    expect(tip()).toHaveTextContent(OTHER_TIP)
  })

  it('Escape dismisses it without moving focus, and is not passed on to close a window', async () => {
    const user = await openLarge()
    act(() => btn(FOLDER).focus())
    expect(tip()).not.toBeNull()
    const seen: boolean[] = []
    const spy = (e: KeyboardEvent) => seen.push(e.defaultPrevented)
    document.addEventListener('keydown', spy)
    await user.keyboard('{Escape}')
    document.removeEventListener('keydown', spy)
    expect(tip()).toBeNull()
    expect(btn(FOLDER)).toHaveFocus()
    expect(seen).toEqual([true])
    // With no tooltip showing, Escape is left alone for the windows.
    document.addEventListener('keydown', spy)
    await user.keyboard('{Escape}')
    document.removeEventListener('keydown', spy)
    expect(seen).toEqual([true, false])
  })

  it('goes when the camera moves: a wheel zoom', async () => {
    await openLarge()
    hover(FOLDER)
    expect(tip()).not.toBeNull()
    fireEvent.wheel(screen.getByRole('group', { name: 'Campus map' }), { deltaY: -120 })
    expect(tip()).toBeNull()
  })

  it('goes when the camera moves: a drag pan', async () => {
    await openLarge()
    const map = screen.getByRole('group', { name: 'Campus map' })
    hover(FOLDER)
    expect(tip()).not.toBeNull()
    fireEvent.pointerDown(map, { clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerMove(map, { clientX: 160, clientY: 130, buttons: 1 })
    expect(tip()).toBeNull()
  })

  it('goes when the stage is resized', async () => {
    await openLarge()
    hover(FOLDER)
    expect(tip()).not.toBeNull()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 900, bottom: 700, width: 900, height: 700, toJSON() {} } as DOMRect)
    act(() => resizeCallbacks.forEach((cb) => cb()))
    expect(tip()).toBeNull()
  })

  it('goes when its folder is gone: a bookmark taken off elsewhere clears the desk under a resting pointer or focus', async () => {
    const user = userEvent.setup()
    const view = (folders: Record<string, DeskFolder[]>) => <IsoCampus catalogue={campusCatalogue} done={campusDone} folders={folders} />
    const without = { [LARGE]: FOLDERS[LARGE]!.slice(1) }
    const r = render(view(FOLDERS))
    await user.click(btn('Course: Large Course'))
    hover(FOLDER)
    expect(tip()).toHaveTextContent(TIP)
    r.rerender(view(without))
    expect(tip()).toBeNull()
    r.rerender(view(FOLDERS))
    act(() => btn(FOLDER).focus())
    expect(tip()).toHaveTextContent(TIP)
    r.rerender(view(without))
    expect(tip()).toBeNull()
  })

  it('goes during a flight and stays away until it lands', async () => {
    reduceMotion = false
    flightClock()
    const user = await openLarge()
    land()
    expect(campus()).toHaveAttribute('data-moving', 'false')
    hover(FOLDER)
    expect(tip()).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Whole campus' }))
    // The flight must be on the fake clock, or the steps below would race the real one.
    expect(vi.getTimerCount()).toBe(1)
    expect(campus()).toHaveAttribute('data-moving', 'true')
    expect(tip()).toBeNull()
    hover(FOLDER)
    expect(tip()).toBeNull()
    // Mid flight, short of the minimum duration: still moving, still no tooltip.
    advance(MIN_FLIGHT_MS / 2)
    expect(campus()).toHaveAttribute('data-moving', 'true')
    hover(FOLDER)
    expect(tip()).toBeNull()
    // Once it lands the stale tooltip must not appear: the camera change dropped it, not only the moving guard.
    land()
    expect(campus()).toHaveAttribute('data-moving', 'false')
    expect(tip()).toBeNull()
  })

  it('keeps the printed stop number and the accessible name, and other props get no tip', async () => {
    await openLarge()
    hover('Season test: Season 1, Large Course')
    expect(tip()).toBeNull()
    expect(btn(FOLDER).getAttribute('aria-label')).toBe(FOLDER)
    // The folder's painted words are drawn in the group right after its button (SvgScene).
    const printed = () => [...btn(FOLDER).nextElementSibling!.querySelectorAll('text')].map((t) => t.textContent)
    expect(printed()).toContain('1.4')
    hover(FOLDER)
    expect(tip()).toHaveTextContent(TIP)
    expect(printed()).toContain('1.4')
    expect(printed()).not.toContain(TIP)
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
    await user.click(btn('Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked'))
    await user.click(btn('Flash cards: 1.5, lesson Maths of S1 E5, Season 1, Large Course, bookmarked'))
    expect(visits).toEqual([`/course/${LARGE}/s1-e4/handout`, `/course/${LARGE}/s1-e5/deck`])
    expect(calls).toEqual([])
  })

  it('opens Notes from the desk, Notes with the TA focused from the cubicle, and the roadmap from the screen', async () => {
    const calls: WindowRequest[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r) })
    calls.length = 0
    await user.click(btn('Your desk: notes, reminders and bookmarks, Large Course'))
    await user.click(btn('TA: opening soon, Large Course'))
    await user.click(btn(ROADMAP))
    expect(calls).toEqual([
      { window: 'notes', course: LARGE },
      { window: 'notes', course: LARGE, ta: true },
      { window: 'course', course: LARGE },
    ])
    expect(screen.getByRole('status', { name: 'Announcements' }).textContent).toContain('coming soon')
  })

  it('opens no window for the teacher\'s desk, a test, today\'s lesson, or the Back out button (negative control)', async () => {
    const calls: WindowRequest[] = []
    const user = await openLarge({ onOpenWindow: (r) => calls.push(r) })
    calls.length = 0
    await user.click(btn("Teacher's desk: tests, Large Course"))
    await user.click(btn('Season test: Season 1, Large Course'))
    await user.click(btn("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course"))
    await user.click(screen.getByRole('button', { name: 'Back out' }))
    expect(calls).toEqual([])
  })

  it("visits today's lecture when the whiteboard is clicked", async () => {
    const visits: string[] = []
    const user = await openLarge({ onVisit: (p) => visits.push(p) })
    await user.click(btn("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course"))
    await user.click(btn("Teacher's desk: tests, Large Course"))
    expect(visits).toEqual([`/course/${LARGE}/s1-e4/lecture`])
  })

  it('cancels a flight on unmount: no visit follows, and no frame is left pending', async () => {
    reduceMotion = false
    flightClock()
    const visits: string[] = []
    const user = userEvent.setup()
    const view = render(<IsoCampus catalogue={campusCatalogue} done={campusDone} folders={FOLDERS} onVisit={(p) => visits.push(p)} />)
    await user.click(btn('Course: Large Course'))
    land()
    visits.length = 0
    // Click the whiteboard: it flies to a target that has a visit. Unmount before it lands, with the fake clock still installed.
    await user.click(btn("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course"))
    expect(vi.getTimerCount()).toBe(1)
    advance(MIN_FLIGHT_MS / 2)
    expect(visits).toEqual([])
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
    land()
    expect(visits).toEqual([])
  })

  it('keeps the timing arrays to a fixed cap however many flights and rebuilds', async () => {
    reduceMotion = false
    flightClock()
    const view = render(<IsoCampus catalogue={campusCatalogue} done={campusDone} folders={FOLDERS} />)
    // window.__iso is the component's own arrays: fill them to the cap with marker samples, so that one more
    // sample of each kind must push the oldest out. A sample that skips the cap grows the array past it.
    const perf = window.__iso!
    const SEED = -1
    perf.buildMs.length = 0
    perf.frames.length = 0
    perf.commits.length = 0
    for (let i = 0; i < PERF_CAP; i++) perf.buildMs.push(SEED), perf.frames.push(SEED), perf.commits.push({ phase: 'seed', ms: SEED })
    view.rerender(<IsoCampus catalogue={campusCatalogue} done={new Set(campusDone)} folders={FOLDERS} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Whole campus' }))
    land()
    expect(window.__iso).toBe(perf)
    expect(perf.buildMs).toHaveLength(PERF_CAP)
    expect(perf.frames).toHaveLength(PERF_CAP)
    expect(perf.commits).toHaveLength(PERF_CAP)
    // The newest samples were kept, the oldest dropped.
    expect(perf.buildMs.at(-1)).toBeGreaterThanOrEqual(0)
    expect(perf.frames.at(-1)).toBeGreaterThanOrEqual(0)
    expect(perf.commits.at(-1)!.phase).not.toBe('seed')
    expect(perf.commits.filter((c) => c.phase === 'seed').length).toBeLessThan(PERF_CAP)
    expect(perf.frames.filter((x) => x === SEED).length).toBeLessThan(PERF_CAP)
    expect(perf.buildMs.filter((x) => x === SEED).length).toBeLessThan(PERF_CAP)
  })

  it('refuses to land a flight after unmount even when the frame was already due', async () => {
    reduceMotion = false
    flightClock()
    const visits: string[] = []
    const user = userEvent.setup()
    const view = render(<IsoCampus catalogue={campusCatalogue} done={campusDone} folders={FOLDERS} onVisit={(p) => visits.push(p)} />)
    await user.click(btn('Course: Large Course'))
    land()
    visits.length = 0
    await user.click(btn("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course"))
    // A frame that fires between the commit and the cleanup cannot be cancelled: stand in for it by making cancel do nothing.
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    view.unmount()
    land()
    expect(visits).toEqual([])
    // Hygiene: restore the spy here, while the fake clock is still installed.
    cancel.mockRestore()
  })

  describe('a flight whose stop token changed under it', () => {
    const REG = "Registrar's Office"
    // The token is whatever the caller says counts as a move that must stop a flight (Back or Forward); here a plain counter.
    const flyAway = async (stopToken: (() => string) | undefined, visits: string[]) => {
      reduceMotion = false
      flightClock()
      const user = userEvent.setup()
      render(<IsoCampus catalogue={campusCatalogue} done={campusDone} folders={FOLDERS} stopToken={stopToken} onVisit={(p) => visits.push(p)} />)
      await user.click(btn('Course: Large Course'))
      land()
      await user.click(btn(REG))
      expect(vi.getTimerCount()).toBe(1)
    }

    it('stops without navigating, and the breadcrumb goes back to where the camera is', async () => {
      let backs = 0
      const visits: string[] = []
      await flyAway(() => String(backs), visits)
      advance(32)
      backs++
      advance(32)
      expect(vi.getTimerCount()).toBe(0)
      expect(campus()).toHaveAttribute('data-moving', 'false')
      land()
      expect(visits).toEqual([])
      await waitFor(() => expect(crumbs()).toBe('Campus / AI Engineering / Large Course'))
    })

    it('stops a flight that is nearly there: no visit', async () => {
      let backs = 0
      const visits: string[] = []
      await flyAway(() => String(backs), visits)
      advance(MIN_FLIGHT_MS - 20)
      backs++
      land()
      expect(visits).toEqual([])
    })

    it('visits as before while the token stays put', async () => {
      const visits: string[] = []
      await flyAway(() => '0', visits)
      land()
      expect(visits).toEqual(['/registrar'])
    })

    it('visits as before without a stop token', async () => {
      const visits: string[] = []
      await flyAway(undefined, visits)
      land()
      expect(visits).toEqual(['/registrar'])
    })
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

describe('the keyboard focus ring', () => {
  const mark = () => document.querySelector<HTMLElement>('.focus-mark')!
  const NAME = 'Course: Large Course'
  // jsdom matches :focus-visible for any focused element; a test says when the browser would not.
  const realMatches = Element.prototype.matches
  let visible = true
  beforeEach(() => {
    visible = true
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
      return sel === ':focus-visible' ? visible : realMatches.call(this, sel)
    })
  })
  const box = (left: number, top: number, width: number, height: number) =>
    ({ x: left, y: top, left, top, right: left + width, bottom: top + height, width, height, toJSON() {} }) as DOMRect

  it('is one box laid over the stage, hidden at first and hidden from assistive technology', () => {
    mount()
    expect(mark()).toBeInTheDocument()
    expect(mark().parentElement).toHaveClass('stage')
    expect(mark().closest('svg')).toBeNull()
    expect(mark()).toHaveAttribute('aria-hidden', 'true')
    expect(mark()).toHaveAttribute('hidden')
  })

  it('shows round a map button on keyboard focus, at least 28 by 28, and hides on blur', () => {
    mount()
    const b = btn(NAME)
    vi.spyOn(b, 'getBoundingClientRect').mockReturnValue(box(600, 400, 2, 1))
    act(() => b.focus())
    expect(mark()).not.toHaveAttribute('hidden')
    expect(parseFloat(mark().style.width)).toBeGreaterThanOrEqual(28)
    expect(parseFloat(mark().style.height)).toBeGreaterThanOrEqual(28)
    expect(parseFloat(mark().style.left) + parseFloat(mark().style.width) / 2).toBeCloseTo(601)
    expect(parseFloat(mark().style.top) + parseFloat(mark().style.height) / 2).toBeCloseTo(400.5)
    act(() => b.blur())
    expect(mark()).toHaveAttribute('hidden')
  })

  it('stays hidden when the browser would not draw a focus ring (a mouse click)', () => {
    mount()
    visible = false
    act(() => btn(NAME).focus())
    expect(mark()).toHaveAttribute('hidden')
  })

  it('shows once :focus-visible starts to match on a button that already holds focus (a click, then a key press)', () => {
    mount()
    const b = btn(NAME)
    visible = false
    act(() => b.focus())
    expect(mark()).toHaveAttribute('hidden')
    visible = true
    act(() => void fireEvent.keyUp(b, { key: 'Shift' })) // rule: focus-ring-shown-on-key-press
    expect(mark()).not.toHaveAttribute('hidden')
  })

  it('follows the button when the camera changes (a wheel zoom)', async () => {
    mount()
    const b = btn(NAME)
    const where = vi.spyOn(b, 'getBoundingClientRect').mockReturnValue(box(300, 200, 40, 20))
    act(() => b.focus())
    const first = mark().style.left
    where.mockReturnValue(box(700, 200, 40, 20))
    act(() => void fireEvent.wheel(campus(), { deltaY: -200, clientX: 640, clientY: 380 }))
    await waitFor(() => expect(mark().style.left).not.toBe(first))
  })
})

describe('the draw list additions of the ground slice', () => {
  const box = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 0 }
  const sheet = (shapes: Shape[]): DrawItem => ({ id: 'probe', box, shapes, inert: true })
  const square = [0, 0, 1, 0, 1, 1, 0, 1]
  const drawn = (shapes: Shape[]) => {
    const { container } = render(
      <svg>
        <SvgScene items={[sheet(shapes)]} names={new Map()} selected="" onPick={() => {}} />
      </svg>,
    )
    return [...container.querySelectorAll('polygon')]
  }

  it('paints a polygon that has an alpha with that fill opacity, and one that has none with no fill opacity', () => {
    const [shadow, plain] = drawn([
      { kind: 'poly', pts: square, fill: '#2b2b2b', stroke: null, alpha: 0.2 },
      { kind: 'poly', pts: square, fill: '#2b2b2b', stroke: null },
    ])
    expect(shadow!.getAttribute('fill-opacity')).toBe('0.2')
    expect(plain!.hasAttribute('fill-opacity')).toBe(false)
  })

  it("draws a grid paint's lines as wide as its joint, under an id of its own", () => {
    const flat = { pattern: 'grid' as const, a: '#f4e2bd', b: '#c8a96e', cell: 1 }
    const jointed = { ...flat, joint: 0.08 }
    expect(patternId(jointed)).not.toBe(patternId(flat))
    expect(patternId(flat)).toBe('pat-grid-f4e2bd-c8a96e-1')
    const item = (fill: typeof flat): DrawItem => sheet([{ kind: 'poly', pts: square, fill, stroke: null }])
    const { container } = render(
      <svg>
        <SvgDefs items={[item(flat), item(jointed)]} s={1} />
      </svg>,
    )
    const width = (id: string) => container.querySelector(`pattern[id="${id}"] path`)!.getAttribute('stroke-width')
    expect(width(patternId(jointed))).toBe('0.08')
    expect(width(patternId(flat))).toBe('0.02')
  })
})
