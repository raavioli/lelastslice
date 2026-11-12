import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { allowConsoleErrors } from '../test-setup'
import { campusCatalogue } from '../iso/campusFixture'
import { PLACES } from '../iso/placeSpecs'
import { routes } from '../routes'
import { stubMapLayout } from '../test-helpers'
import { STORAGE_KEY } from './store'
import { TAB_H } from './Window'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

// The whole app on a memory router: the campus with its floating windows.
let router: ReturnType<typeof createMemoryRouter>
let posts: string[]
let reduce = true

function boot(path: string, width = 1280) {
  posts = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input)
      if (init.method === 'POST') posts.push(url)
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
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name })
const posOf = (el: HTMLElement) => /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform)!.slice(1, 3).map(Number) as [number, number]

beforeEach(() => {
  localStorage.clear()
  reduce = true
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduce : false, media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('addresses', () => {
  it('/registrar opens the campus with the Registration window up', async () => {
    boot('/registrar')
    const w = await dialog('Registration')
    expect(within(w).getByRole('heading', { name: /sign in or create an account/i })).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
  })

  it('/registrar/confirm shows Confirm in the window, clears the token, and posts only on the click', async () => {
    window.history.replaceState(null, '', '/registrar/confirm#token=tok-9')
    boot('/registrar/confirm')
    const w = await dialog('Registration')
    expect(within(w).getByRole('heading', { name: 'Confirm sign in' })).toBeInTheDocument()
    expect(window.location.hash).toBe('')
    await new Promise((r) => setTimeout(r, 50))
    expect(posts).toEqual([])
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Confirm sign in' }))
    await waitFor(() => expect(posts).toContain('/api/auth/magic-link/verify'))
  })

  it('/notes opens the Notes window', async () => {
    boot('/notes')
    expect(await dialog('Notes with the TA')).toBeInTheDocument()
  })

  it('/course/:school/:course opens that course in the Roadmap window', async () => {
    boot('/course/ai-engineering/large-course')
    const w = await dialog('Roadmap: Large Course')
    expect(within(w).getByRole('heading', { name: 'Large Course' })).toBeInTheDocument()
  })

  it('closing a window returns the address to /', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Close Notes with the TA' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(where()).toBe('/')
  })

  it('the address follows the frontmost window, and Back closes it', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('dialog', { name: 'Notes with the TA' })).getByText('Notes with the TA'))
    expect(where()).toBe('/notes')
    await act(() => router.navigate('/'))
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Registration' })).toBeInTheDocument()
  })

  it('unknown courses say so instead of crashing', async () => {
    boot('/course/nope/nothing')
    const w = await dialog('Roadmap')
    expect(await within(w).findByText(/not on the menu/i)).toBeInTheDocument()
  })
})

describe('a window', () => {
  it('is a non modal dialog with an accessible name, and focus moves into it when it opens', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    expect(w).toHaveAttribute('aria-modal', 'false')
    expect(w.contains(document.activeElement)).toBe(true)
  })

  it('does not take focus from the page for a window that is not opening (negative control)', async () => {
    boot('/')
    await screen.findByRole('group', { name: 'Campus map' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement === document.body || !document.activeElement?.closest('[role="dialog"]')).toBe(true)
  })

  it('Escape closes the frontmost window only', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    const user = userEvent.setup()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Registration' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toBeInTheDocument()
    expect(where()).toBe('/notes')
    // The window that is now in front takes focus.
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Escape acts on the window that holds focus when it is not the front one: it leaves a field there, then closes that window, not the other', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Registration')
    // Focus lands in the window behind and does not bring it forward, nor move the address.
    const box = within(notes).getByLabelText('New note')
    act(() => box.focus())
    expect(box).toHaveFocus()
    expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    expect(where()).toBe('/registrar')
    const user = userEvent.setup()
    await user.keyboard('{Escape}')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    expect(notes).toHaveFocus()
    expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Registration' })).toBeInTheDocument()
    expect(where()).toBe('/registrar')
    // Focus is not dropped on the page: it lands on the front window, which a screen reader then names.
    expect(reg).toHaveFocus()
  })

  it('Escape with focus in no window closes the front one', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    act(() => (document.activeElement as HTMLElement).blur())
    expect(document.activeElement).toBe(document.body)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Registration' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toBeInTheDocument()
  })

  it('Escape from a session length choice closes the Meditation Room at once: a radio button holds no text to keep', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    const radio = within(w).getAllByRole('radio')[0]!
    act(() => radio.focus())
    expect(radio).toHaveFocus()
    const user = userEvent.setup()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is dragged by its title bar and cannot leave the viewport (negative control: far drag)', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const bar = within(w).getByTestId('titlebar')
    const [x0, y0] = posOf(w)
    fireEvent.pointerDown(bar, { pointerId: 1, clientX: 300, clientY: 300, button: 0, buttons: 1 })
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 340, clientY: 330, buttons: 1 })
    fireEvent.pointerUp(bar, { pointerId: 1, clientX: 340, clientY: 330 })
    expect(posOf(w)).toEqual([x0 + 40, y0 + 30])
    fireEvent.pointerDown(bar, { pointerId: 1, clientX: 300, clientY: 300, button: 0, buttons: 1 })
    fireEvent.pointerMove(bar, { pointerId: 1, clientX: 90000, clientY: 90000, buttons: 1 })
    fireEvent.pointerUp(bar, { pointerId: 1, clientX: 90000, clientY: 90000 })
    const [x, y] = posOf(w)
    expect(x + w.offsetWidth).toBeLessThanOrEqual(1280)
    expect(y + w.offsetHeight).toBeLessThanOrEqual(760)
    expect(x).toBeGreaterThan(x0)
  })

  it('is resized from its corner and never below the minimum size', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const grip = within(w).getByTestId('resize-se')
    const w0 = parseFloat(w.style.width)
    fireEvent.pointerDown(grip, { pointerId: 1, clientX: 500, clientY: 500, button: 0, buttons: 1 })
    fireEvent.pointerMove(grip, { pointerId: 1, clientX: 540, clientY: 520, buttons: 1 })
    fireEvent.pointerUp(grip, { pointerId: 1, clientX: 540, clientY: 520 })
    expect(parseFloat(w.style.width)).toBe(w0 + 40)
    fireEvent.pointerDown(grip, { pointerId: 1, clientX: 500, clientY: 500, button: 0, buttons: 1 })
    fireEvent.pointerMove(grip, { pointerId: 1, clientX: -9000, clientY: -9000, buttons: 1 })
    fireEvent.pointerUp(grip, { pointerId: 1, clientX: -9000, clientY: -9000 })
    expect(parseFloat(w.style.width)).toBe(280)
    expect(parseFloat(w.style.height)).toBe(160)
  })

  it('moves with Alt+arrows and resizes with Alt+Shift+arrows', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const [x0, y0] = posOf(w)
    const w0 = parseFloat(w.style.width)
    const user = userEvent.setup()
    await user.keyboard('{Alt>}{ArrowRight}{ArrowDown}{/Alt}')
    expect(posOf(w)).toEqual([x0 + 16, y0 + 16])
    await user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}')
    expect(parseFloat(w.style.width)).toBe(w0 + 16)
    await user.keyboard('{ArrowRight}') // without Alt: nothing moves
    expect(posOf(w)).toEqual([x0 + 16, y0 + 16])
  })

  it('Alt+arrow moves the window from a session length choice: a radio button has no text for the arrow to move through', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    const radio = within(w).getAllByRole('radio')[0]!
    act(() => radio.focus())
    expect(radio).toHaveFocus()
    const [x0, y0] = posOf(w)
    const user = userEvent.setup()
    await user.keyboard('{Alt>}{ArrowRight}{ArrowDown}{/Alt}')
    expect(posOf(w)).toEqual([x0 + 16, y0 + 16])
  })

  it('Alt+arrow in the New note box is left to the box: the window stays where it is', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const box = await within(w).findByLabelText('New note')
    act(() => box.focus())
    const [x0, y0] = posOf(w)
    const user = userEvent.setup()
    await user.keyboard('{Alt>}{ArrowRight}{ArrowDown}{/Alt}')
    expect(posOf(w)).toEqual([x0, y0])
    expect(box).toHaveFocus()
  })

  it('cycles windows with F6', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    const user = userEvent.setup()
    await user.keyboard('{F6}')
    expect(where()).toBe('/notes')
    await user.keyboard('{F6}')
    expect(where()).toBe('/registrar')
  })

  it('F6 then Escape while the router is slow to commit: the address F6 started does not reopen the window Escape closed', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    // The router commits late, as on a loaded machine: hold every address change the keys start.
    const real = router.navigate.bind(router)
    const held: string[] = []
    vi.spyOn(router, 'navigate').mockImplementation(async (to) => {
      held.push(String(to))
    })
    const user = userEvent.setup()
    await user.keyboard('{F6}')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(held).toEqual(['/notes', '/registrar'])
    for (const to of held) await act(() => real(to))
    expect(where()).toBe('/registrar')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Registration' })).toBeInTheDocument()
  })

  it('comes to the front when clicked', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Registration')
    expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    fireEvent.pointerDown(notes, { pointerId: 1, clientX: 5, clientY: 5, button: 0 })
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(reg.style.zIndex))
  })

  it('minimises to a tray tab and restores from it', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Minimise Notes with the TA' }))
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    const tab = within(screen.getByRole('toolbar', { name: 'Minimised windows' })).getByRole('button', { name: 'Notes with the TA' })
    await user.click(tab)
    expect(await dialog('Notes with the TA')).toBeVisible()
    expect(screen.queryByRole('toolbar', { name: 'Minimised windows' })).toBeNull()
  })

  it('maximises to fill the viewport and restores', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Maximise Notes with the TA' }))
    expect(w.style.width).toBe('1280px')
    expect(w.style.height).toBe('760px')
    await user.click(within(w).getByRole('button', { name: 'Restore Notes with the TA' }))
    expect(parseFloat(w.style.width)).toBeLessThan(1280)
  })

  it('remembers its place and size after a reload, under a versioned key (negative control: other key is ignored)', async () => {
    const first = boot('/notes')
    const w = await dialog('Notes with the TA')
    const grip = within(w).getByTestId('resize-se')
    fireEvent.pointerDown(grip, { pointerId: 1, clientX: 500, clientY: 500, button: 0, buttons: 1 })
    fireEvent.pointerMove(grip, { pointerId: 1, clientX: 530, clientY: 540, buttons: 1 })
    fireEvent.pointerUp(grip, { pointerId: 1, clientX: 530, clientY: 540 })
    const placed = { pos: posOf(w), width: w.style.width, height: w.style.height }
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
    first.unmount()
    const second = boot('/notes')
    const again = await dialog('Notes with the TA')
    expect({ pos: posOf(again), width: again.style.width, height: again.style.height }).toEqual(placed)
    second.unmount()
    localStorage.setItem('other', localStorage.getItem(STORAGE_KEY)!)
    localStorage.removeItem(STORAGE_KEY)
    boot('/notes')
    const fresh = await dialog('Notes with the TA')
    expect(fresh.style.width).not.toBe(placed.width)
  })

  it('restores windows that were open, minimised or not, at /', async () => {
    const first = boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Registration')
    await userEvent.setup().click(within(reg).getByRole('button', { name: 'Minimise Registration' }))
    first.unmount()
    boot('/')
    expect(await dialog('Notes with the TA')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Registration' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Registration' })).toBeInTheDocument()
  })
})

describe('on a phone', () => {
  it('shows one full height sheet at a time and switches with tabs', async () => {
    boot('/notes', 390)
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Registration')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    const tabs = screen.getByRole('navigation', { name: 'Open windows' })
    expect(within(tabs).getAllByRole('button')).toHaveLength(2)
    expect(within(screen.getByRole('dialog', { name: 'Registration' })).queryByRole('button', { name: /^Minimise/ })).toBeNull()
    await userEvent.setup().click(within(tabs).getByRole('button', { name: 'Notes with the TA' }))
    const back = await dialog('Notes with the TA')
    expect(back.style.width).toBe('390px')
    expect(back.style.height).toBe(`${760 - TAB_H}px`)
    expect(screen.queryByRole('dialog', { name: 'Registration' })).toBeNull()
  })

  it('has no tab bar when nothing is open', async () => {
    boot('/', 390)
    await screen.findByRole('group', { name: 'Campus map' })
    expect(screen.queryByRole('navigation', { name: 'Open windows' })).toBeNull()
  })
})

describe('the campus amenities', () => {
  for (const p of PLACES.filter((x) => x.id !== 'meditation')) {
    it(`/place/${p.id} opens the ${p.title} window with what it will become`, async () => {
      boot(`/place/${p.id}`)
      const w = await dialog(p.title)
      expect(within(w).getByRole('heading', { name: 'Coming soon' })).toBeInTheDocument()
      expect(within(w).getByText(p.blurb)).toBeInTheDocument()
      expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
    })
  }

  it('/place/meditation opens the Meditation Room window with a guided breath, not Coming soon, signed out and storing nothing', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    expect(within(w).queryByText('Coming soon')).toBeNull()
    expect(within(w).getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(within(w).getByText(PLACES.find((p) => p.id === 'meditation')!.blurb)).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
    fireEvent.click(within(w).getByRole('button', { name: 'Start' }))
    expect(posts).toEqual([])
    expect(localStorage.getItem('meditation')).toBeNull()
  })

  it('Escape closes the Meditation Room mid session and leaves no timer of its own running', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    vi.useFakeTimers()
    try {
      fireEvent.click(within(w).getByRole('button', { name: 'Start' }))
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('minimising the Meditation Room pauses the session unseen: no time passes and no timer runs; restoring resumes', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    vi.useFakeTimers()
    try {
      fireEvent.click(within(w).getByRole('button', { name: 'Start' }))
      const phase = () => within(w).getByRole('status', { hidden: true }).textContent
      act(() => void vi.advanceTimersByTime(3000))
      fireEvent.click(within(w).getByRole('button', { name: 'Minimise Meditation Room' }))
      expect(screen.queryByRole('dialog')).toBeNull() // the window is hidden
      expect(vi.getTimerCount()).toBe(0)
      act(() => void vi.advanceTimersByTime(60000))
      expect(phase()).toBe('Breathe in')
      const tab = within(screen.getByRole('toolbar', { name: 'Minimised windows' })).getByRole('button', { name: 'Meditation Room' })
      fireEvent.click(tab)
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      act(() => void vi.advanceTimersByTime(1000))
      expect(phase()).toBe('Hold')
    } finally {
      vi.useRealTimers()
    }
  })

  it('the window close button also leaves no timer running', async () => {
    boot('/place/meditation')
    const w = await dialog('Meditation Room')
    vi.useFakeTimers()
    try {
      fireEvent.click(within(w).getByRole('button', { name: 'Start' }))
      fireEvent.click(within(w).getByRole('button', { name: /^Close/ }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a trailing slash opens the same window: /place/library/ and /course/.../', async () => {
    const first = boot('/place/library/')
    await dialog('Library')
    first.unmount()
    boot('/course/ai-engineering/large-course/')
    await dialog('Roadmap: Large Course')
  })

  it('an unknown place is the not found page, with no window', async () => {
    boot('/place/nowhere')
    expect(await screen.findByRole('heading', { name: /not on the menu/i })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a bad percent escape in the address leaves the page standing (the header stays), never a blank screen', async () => {
    // React Router warns about the malformed address on purpose, with console.warn.
    allowConsoleErrors()
    for (const path of ['/place/%E0', '/course/%E0/algebra']) {
      const view = boot(path)
      expect(await screen.findByRole('banner'), path).toBeInTheDocument()
      expect(screen.queryByRole('dialog'), path).toBeNull()
      view.unmount()
    }
  })

  it('clicking a place on the campus flies there and opens its window; Escape closes it and the address returns to /', async () => {
    const user = userEvent.setup()
    boot('/')
    await user.click(await screen.findByRole('button', { name: 'Library' }))
    await dialog('Library')
    expect(where()).toBe('/place/library')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(where()).toBe('/')
    expect(screen.getByRole('button', { name: 'Library' })).toHaveFocus() // focus goes back to the building that opened it
  })

  it('Enter on a focused place opens its window', async () => {
    const user = userEvent.setup()
    boot('/')
    const b = await screen.findByRole('button', { name: 'Pizza Center' })
    b.focus()
    await user.keyboard('{Enter}')
    await dialog('Pizza Center')
    expect(where()).toBe('/place/pizza')
  })

  it('opens a different place in the same window when another is clicked', async () => {
    const user = userEvent.setup()
    boot('/place/library')
    await dialog('Library')
    await user.click(await screen.findByRole('button', { name: 'Stadium' }))
    await dialog('Stadium')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(where()).toBe('/place/stadium')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Stadium' })).toHaveFocus() // the building that opened this place, not the first one
  })

  it('becomes a full width sheet on a phone', async () => {
    boot('/place/coffee', 390)
    const w = await dialog('Coffee Shop')
    expect(w.style.width).toBe('390px')
    expect(w.style.height).toBe(`${760 - TAB_H}px`)
  })
})
