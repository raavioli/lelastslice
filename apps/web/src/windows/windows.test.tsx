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
// The Roadmap window opens before the campus has named its course ("Loading the campus..."), now that its title is the word alone: wait for the course heading.
const dialog = async (name: string | RegExp) => {
  const w = await screen.findByRole('dialog', { name })
  if (name === 'Roadmap') await within(w).findByRole('heading', { level: 3 })
  return w
}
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
    const w = await dialog('Sign in')
    expect(within(w).getByRole('heading', { name: /sign in or create an account/i })).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
  })

  it('/registrar/confirm shows Confirm in the window, clears the token, and posts only on the click', async () => {
    window.history.replaceState(null, '', '/registrar/confirm#token=tok-9')
    boot('/registrar/confirm')
    const w = await dialog('Sign in')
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
    const w = await dialog('Roadmap')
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
    await dialog('Sign in')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('dialog', { name: 'Notes with the TA' })).getByText('Notes with the TA'))
    expect(where()).toBe('/notes')
    await act(() => router.navigate('/'))
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('unknown courses say so instead of crashing', async () => {
    boot('/course/nope/nothing')
    const w = await screen.findByRole('dialog', { name: 'Roadmap' })
    expect(await within(w).findByText(/not on the menu/i)).toBeInTheDocument()
  })
})

describe('the buttons of a window', () => {
  it('each hold a drawn icon, hidden from readers, and no letters: the name stays on the button', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const buttons = within(w).getAllByRole('button', { name: /^(Minimise|Maximise|Close) Notes with the TA$/ })
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Minimise Notes with the TA', 'Maximise Notes with the TA', 'Close Notes with the TA'])
    for (const b of buttons) {
      const icon = b.querySelector('svg')
      expect(icon, b.getAttribute('aria-label')!).not.toBeNull()
      expect(icon).toHaveAttribute('aria-hidden', 'true')
      expect(b.textContent, 'no text on the button').toBe('')
    }
    for (const old of ['_', '[ ]', '[-]', 'x']) expect(buttons.some((b) => b.textContent === old)).toBe(false)
  })

  it('the Restore button holds an icon too, once the window fills the space', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Maximise Notes with the TA' }))
    const restore = within(w).getByRole('button', { name: 'Restore Notes with the TA' })
    expect(restore.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(restore.textContent).toBe('')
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
    await dialog('Sign in')
    const user = userEvent.setup()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toBeInTheDocument()
    expect(where()).toBe('/notes')
    // The window that is now in front takes focus.
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Escape acts on the window focus moved into: focus brings it to the front, Escape leaves a field there, then closes that window, not the other', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    // Focus lands in the window behind, as Tab would bring it: the window comes to the front and the address follows.
    const box = within(notes).getByLabelText('New note')
    act(() => box.focus())
    expect(box).toHaveFocus()
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(reg.style.zIndex))
    await waitFor(() => expect(where()).toBe('/notes'))
    const user = userEvent.setup()
    await user.keyboard('{Escape}')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    expect(notes).toHaveFocus()
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(reg.style.zIndex))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
    expect(where()).toBe('/registrar')
    // Focus is not dropped on the page: it lands on the front window, which a screen reader then names.
    expect(reg).toHaveFocus()
  })

  // The memory router never touches window.history, so the measure here is the router's own: the kind of the
  // navigation the focus caused, and a count of every push. The browser suite measures history.length.
  it('focus on a window behind raises it and replaces the address: no step is added to history', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    const kinds: string[] = []
    const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
    await act(async () => within(notes).getByRole('button', { name: 'Close Notes with the TA' }).focus())
    await waitFor(() => expect(where()).toBe('/notes'))
    stop()
    expect(notes).toHaveClass('win-front')
    expect(reg).not.toHaveClass('win-front')
    expect(router.state.historyAction).toBe('REPLACE')
    expect(kinds.filter((k) => k.startsWith('PUSH'))).toEqual([])
    expect(kinds.filter((k) => k.startsWith('REPLACE'))).toEqual(['REPLACE /notes'])
  })

  // What the replace costs, pinned so it is known and not an accident: the entry that showed Registration in
  // front now shows Notes, so history reads /notes, /notes and the next Back changes nothing.
  it('after a focus raise, Back lands on the same address and changes nothing', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    await act(async () => notes.focus())
    await waitFor(() => expect(where()).toBe('/notes'))
    await act(() => router.navigate(-1))
    expect(router.state.historyAction).toBe('POP')
    expect(where()).toBe('/notes')
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    expect(notes).toHaveClass('win-front')
    expect(Number(notes.style.zIndex)).toBeGreaterThan(Number(reg.style.zIndex))
  })

  // A regression test only: the press has already moved the address when the focus arrives, so the focus has nothing left to do.
  it('a pointer press and the focus that follows it push one entry between them', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Sign in')
    const kinds: string[] = []
    const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
    const box = within(notes).getByLabelText('New note')
    await act(async () => {
      fireEvent.pointerDown(box, { pointerId: 1, clientX: 5, clientY: 5, button: 0 })
      box.focus()
    })
    await waitFor(() => expect(where()).toBe('/notes'))
    stop()
    expect(kinds).toEqual(['PUSH /notes'])
  })

  it('closing a window a building opened, with another window still open, gives focus to the window now in front, not to the building', async () => {
    const user = userEvent.setup()
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    const library = await screen.findByRole('button', { name: 'Library' })
    await user.click(library)
    await dialog('Library')
    const kinds: string[] = []
    const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
    // Focus must not pass through the building on its way: count every time it lands there.
    let onBuilding = 0
    library.addEventListener('focus', () => onBuilding++)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Library' })).toBeNull()
    await waitFor(() => expect(where()).toBe('/notes'))
    stop()
    expect(notes).toHaveFocus()
    expect(onBuilding).toBe(0)
    expect(kinds).toEqual(['PUSH /notes']) // closing is one step in history
  })

  // The header is never covered by a window, so "the learner can see it" is not the test. The opener takes focus
  // only inside the window now in front, or with no window left in front; a header link is neither while Notes stays.
  it('closing a window a header link opened, with another window still open, gives focus to the window now in front, not to the link', async () => {
    const user = userEvent.setup()
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    const link = within(screen.getByRole('banner')).getByRole('link', { name: 'Sign in' })
    expect(link.closest('.win-layer')).toBeNull() // outside the windows: nothing can cover it
    await user.click(link)
    await dialog('Sign in')
    const kinds: string[] = []
    const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
    let onLink = 0
    link.addEventListener('focus', () => onLink++)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
    await waitFor(() => expect(where()).toBe('/notes'))
    stop()
    expect(notes, 'focus goes to the window now in front').toHaveFocus()
    expect(onLink, 'focus never passes through the header link').toBe(0)
    expect(kinds).toEqual(['PUSH /notes']) // closing is one step in history
  })

  it('closing the only window a header link opened gives focus back to the link', async () => {
    const user = userEvent.setup()
    boot('/')
    const link = await within(await screen.findByRole('banner')).findByRole('link', { name: 'Sign in' })
    await user.click(link)
    await dialog('Sign in')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
    await waitFor(() => expect(where()).toBe('/'))
    expect(link, 'with no window left in front, the opener on the page takes focus').toHaveFocus()
  })

  it('Escape with focus in no window closes the front one', async () => {
    boot('/notes')
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Sign in')
    act(() => (document.activeElement as HTMLElement).blur())
    expect(document.activeElement).toBe(document.body)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toBeInTheDocument()
  })

  // A window can be drawn in front a moment before focus moves into it, so a key can still arrive from the window
  // behind (LLS-43). The key is sent to an element there without focusing it, which is what that moment looks like.
  for (const [from, pick] of [
    ['a button', (notes: HTMLElement) => within(notes).getByRole('button', { name: 'Close Notes with the TA' })],
    ['a box', (notes: HTMLElement) => within(notes).getByLabelText('New note')],
  ] as const) {
    it(`Escape that arrives from ${from} in a window behind closes the window in front, and leaves the one behind where it is`, async () => {
      boot('/notes')
      const notes = await dialog('Notes with the TA')
      await act(() => router.navigate('/registrar'))
      const reg = await dialog('Sign in')
      expect(reg).toHaveFocus()
      expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
      fireEvent.keyDown(pick(notes), { key: 'Escape' })
      expect(screen.queryByRole('dialog', { name: 'Sign in' }), 'the window in front is the one that closes').toBeNull()
      expect(screen.getByRole('dialog', { name: 'Notes with the TA' })).toBeInTheDocument()
      await waitFor(() => expect(where()).toBe('/notes'))
    })
  }

  // Closing the window in front is one step in history. The close button of a window behind is two: the press
  // brings the window to the front first, which is a step of its own (docs/specs/episode-pages.md, Keys).
  it('the close button of a window behind adds two steps to history: the press brings it forward, then it closes', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
    expect(Number(reg.style.zIndex)).toBeGreaterThan(Number(notes.style.zIndex))
    const steps: string[] = []
    const stop = router.subscribe((s) => steps.push(`${s.historyAction} ${s.location.pathname}`))
    const user = userEvent.setup()
    await user.click(within(notes).getByRole('button', { name: 'Close Notes with the TA' }))
    await waitFor(() => expect(where()).toBe('/registrar'))
    stop()
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
    expect(steps).toEqual(['PUSH /notes', 'PUSH /registrar'])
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
    await dialog('Sign in')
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
    await dialog('Sign in')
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
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('comes to the front when clicked', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    const reg = await dialog('Sign in')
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
    const reg = await dialog('Sign in')
    await userEvent.setup().click(within(reg).getByRole('button', { name: 'Minimise Sign in' }))
    first.unmount()
    boot('/')
    expect(await dialog('Notes with the TA')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })
})

describe('on a phone', () => {
  it('shows one full height sheet at a time and switches with tabs', async () => {
    boot('/notes', 390)
    await dialog('Notes with the TA')
    await act(() => router.navigate('/registrar'))
    await dialog('Sign in')
    expect(screen.queryByRole('dialog', { name: 'Notes with the TA' })).toBeNull()
    const tabs = screen.getByRole('navigation', { name: 'Open windows' })
    expect(within(tabs).getAllByRole('button')).toHaveLength(2)
    expect(within(screen.getByRole('dialog', { name: 'Sign in' })).queryByRole('button', { name: /^Minimise/ })).toBeNull()
    await userEvent.setup().click(within(tabs).getByRole('button', { name: 'Notes with the TA' }))
    const back = await dialog('Notes with the TA')
    expect(back.style.width).toBe('390px')
    expect(back.style.height).toBe(`${760 - TAB_H}px`)
    expect(screen.queryByRole('dialog', { name: 'Sign in' })).toBeNull()
  })

  it('has no tab bar when nothing is open', async () => {
    boot('/', 390)
    await screen.findByRole('group', { name: 'Campus map' })
    expect(screen.queryByRole('navigation', { name: 'Open windows' })).toBeNull()
  })
})

describe('the campus amenities', () => {
  // The Pizza Center shows the product page, not Coming soon (ProductPage.test.tsx, e2e/product-page.spec.ts, docs/specs/product-page.md).
  for (const p of PLACES.filter((x) => x.id !== 'meditation' && x.id !== 'pizza')) {
    it(`/place/${p.id} opens the ${p.title} window with what it will become`, async () => {
      boot(`/place/${p.id}`)
      const w = await dialog(p.title)
      expect(within(w).getByRole('heading', { name: 'Opening soon' })).toBeInTheDocument()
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

  // The session runs on while the Meditation Room is behind another window on a desktop. Its end moves no focus
  // from there: focus on Start would bring the room to the front and rewrite the address, with no action from the learner.
  it('a session that ends while Notes covers the Meditation Room leaves Notes in front, the address alone and focus where it was', async () => {
    boot('/notes')
    const notes = await dialog('Notes with the TA')
    await act(() => router.navigate('/place/meditation'))
    const room = await dialog('Meditation Room')
    fireEvent.click(within(room).getByRole('radio', { name: '1 minute' }))
    vi.useFakeTimers()
    try {
      fireEvent.click(within(room).getByRole('button', { name: 'Start' }))
      // Notes to the front with the pointer, then a press on a bare part of the page: focus is on the body.
      await act(async () => void fireEvent.pointerDown(within(notes).getByTestId('titlebar'), { pointerId: 1, clientX: 5, clientY: 5, button: 0 }))
      await act(async () => {})
      expect(where()).toBe('/notes')
      expect(notes).toHaveClass('win-front')
      act(() => (document.activeElement as HTMLElement).blur())
      expect(document.activeElement).toBe(document.body)
      const kinds: string[] = []
      const stop = router.subscribe((st) => kinds.push(`${st.historyAction} ${st.location.pathname}`))
      act(() => void vi.advanceTimersByTime(60000))
      await act(async () => {})
      stop()
      expect(within(room).getByRole('status').textContent).toBe('Done. Take that calm with you.')
      expect(notes).toHaveClass('win-front')
      expect(room).not.toHaveClass('win-front')
      expect(where()).toBe('/notes')
      expect(kinds).toEqual([])
      expect(document.activeElement).toBe(document.body)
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
    await dialog('Roadmap')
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
