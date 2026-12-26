// The planned schools on the map and the school card they open (the campus catalogue spec, C2).
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'
import { planFor } from './planFixture'
import iso from './iso.css?raw'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {} } as DOMRect)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const plan = planFor(campusCatalogue)
const mount = (withPlan = true, onVisit?: (p: string) => void) => render(<IsoCampus catalogue={campusCatalogue} done={campusDone} {...(withPlan ? { plan } : {})} {...(onVisit ? { onVisit } : {})} />)
const buttons = () => [...document.querySelectorAll<SVGElement>('[role="button"][aria-label]')]
const btn = (name: string) => {
  const hit = buttons().find((b) => b.getAttribute('aria-label') === name)
  if (!hit) throw new Error(`No button named "${name}"`)
  return hit
}
const card = () => document.querySelector<HTMLElement>('[role="dialog"]')
const ML = 'Planned school: Machine Learning (ML), 5 courses planned'

describe('a planned school on the map', () => {
  it('is a named button for each of the 7 planned schools and the open school\'s slabs', () => {
    mount()
    expect(buttons().filter((b) => b.getAttribute('aria-label')!.startsWith('Planned school:'))).toHaveLength(7)
    expect(btn('Mathematics: 9 more courses planned')).toHaveAttribute('tabindex', '0')
  })

  it('opens its card on Enter, moves focus to the heading and writes the announcement', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    expect(card()).not.toBeNull()
    expect(screen.getByRole('dialog', { name: 'Machine Learning' })).toBeInTheDocument()
    expect(document.activeElement).toBe(card()!.querySelector('h2'))
    expect(screen.getByRole('status', { name: 'Announcements' })).toHaveTextContent(`${ML}: not open yet`)
    expect(card()!.querySelectorAll('li')).toHaveLength(5)
  })

  it('opens the same card on a click and on Space', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    expect(card()).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(card()).toBeNull()
    btn(ML).focus()
    await user.keyboard(' ')
    expect(card()).not.toBeNull()
  })

  it('closes on Escape and returns focus to the site', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(btn(ML))
  })

  it('closes on its Close button and returns focus to the site', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(btn(ML))
  })

  it('closes when a hall is picked, and when "Whole campus" is pressed', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    await user.click(btn('Course: Algebra'))
    expect(card()).toBeNull()
    await user.click(btn(ML))
    expect(card()).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Whole campus' }))
    expect(card()).toBeNull()
  })

  it('opens a card for the open school too, with its courses still to come', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn('Mathematics: 9 more courses planned'))
    expect(screen.getByRole('dialog', { name: 'Mathematics' })).toBeInTheDocument()
    expect(screen.getByText('9 courses still to come.')).toBeInTheDocument()
  })

  it('links to the whole university through onVisit', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    mount(true, onVisit)
    await user.click(btn(ML))
    await user.click(screen.getByRole('link', { name: 'The whole university' }))
    expect(onVisit).toHaveBeenCalledWith('/place/pizza')
  })

  it('shows no card and no planned name when the page gives no plan', async () => {
    const user = userEvent.setup()
    mount(false)
    expect(buttons().filter((b) => b.getAttribute('aria-label')!.startsWith('Planned school:'))).toHaveLength(0)
    await user.click(btn('New school plot 1'))
    expect(card()).toBeNull()
  })
})

describe('the card when the camera settles elsewhere', () => {
  it('is closed, not hidden, and focus is on the site, not the body', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    expect(card()).not.toBeNull()
    const svg = document.querySelector('svg')!
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      for (let i = 0; i < 6; i++) fireEvent.wheel(svg, { deltaY: 400, clientX: 640, clientY: 380 })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(400)
      })
      for (let i = 0; i < 6; i++) fireEvent.wheel(svg, { deltaY: -400, clientX: 640, clientY: 380 })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(400)
      })
    } finally {
      vi.useRealTimers()
    }
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(btn(ML))
  })
})

describe('the card among the other layers of the stage', () => {
  it('is above the sky and the focus mark, and the tooltip is above it, by z-index and by order in the page', async () => {
    const z = (sel: string) => Number(new RegExp(`\\.iso ${sel} \\{[^}]*z-index: (\\d+)`).exec(iso)?.[1])
    expect(z('\\.school-card')).toBeGreaterThan(z('\\.sky-layer'))
    expect(z('\\.school-card')).toBeGreaterThan(z('\\.focus-mark'))
    expect(z('\\.school-card')).toBeLessThanOrEqual(z('\\.tip'))
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    fireEvent.pointerEnter(btn(ML), { pointerType: 'mouse' })
    const tip = screen.getByRole('tooltip', { hidden: true })
    // Equal z-index: the later in the page is on top, so the tooltip must follow the card.
    expect(card()!.compareDocumentPosition(tip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // rule: tooltip-above-the-card
  })

  it('has no outline rule that takes the heading ring away from the keyboard', () => {
    expect(iso).not.toMatch(/\.school-card h2:focus \{[^}]*outline: none/)
    expect(iso).toMatch(/\.school-card h2:focus-visible \{[^}]*outline: var\(--focus-ring\)/)
  })
})

describe('the card when focus moves on', () => {
  it('closes when focus lands on another map button, and stays for its own site', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    expect(card()).not.toBeNull()
    act(() => btn(ML).focus())
    expect(card()).not.toBeNull()
    act(() => btn('Course: Algebra').focus())
    expect(card()).toBeNull() // rule: card-closes-when-focus-moves-on
  })

  it('keeps the card, and puts focus on the site, when Shift+Tab leaves it backwards', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(card()!.querySelector('h2'))
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(card()).not.toBeNull()
    expect(document.activeElement).toBe(btn(ML))
  })

  it('puts focus back in the card when Enter is pressed on the site after Shift+Tab left it', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(btn(ML))
    await user.keyboard('{Enter}')
    expect(card()).not.toBeNull()
    expect(document.activeElement).toBe(card()!.querySelector('h2')) // rule: card-focus-follows-every-open
  })

  it('moves focus from the site to the card heading on Tab, and keeps the card open', async () => {
    const user = userEvent.setup()
    mount()
    btn(ML).focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(btn(ML))
    await user.keyboard('{Tab}')
    expect(card()).not.toBeNull()
    expect(document.activeElement).toBe(card()!.querySelector('h2')) // rule: tab-from-the-site-enters-its-card
  })

  it('leaves Tab alone on another button of the map while a card is open', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    expect(card()).not.toBeNull()
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    btn('Course: Algebra').dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
  })

  it('does not close for the focus a pointer down puts on a button, so a drag that starts on one leaves the card open', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(btn(ML))
    expect(card()).not.toBeNull()
    fireEvent.pointerDown(btn('Course: Algebra'), { clientX: 10, clientY: 10, buttons: 1 })
    act(() => btn('Course: Algebra').focus())
    expect(card()).not.toBeNull() // rule: card-stays-for-a-pointer-focus
    fireEvent.pointerUp(btn('Course: Algebra'))
    act(() => btn('Course: Geometry').focus())
    expect(card()).toBeNull()
  })

  for (const [what, fire] of [
    ['a key press', () => fireEvent.keyDown(document.body, { key: 'Shift' })],
    ['a pointer cancel', () => fireEvent.pointerCancel(btn('Course: Algebra'))],
    ['a context menu', () => fireEvent.contextMenu(btn('Course: Algebra'))],
  ] as const) {
    it(`takes the pointer down flag back at ${what}, so the next focus on another button closes the card`, async () => {
      const user = userEvent.setup()
      mount()
      await user.click(btn(ML))
      fireEvent.pointerDown(btn('Course: Algebra'), { clientX: 10, clientY: 10, buttons: 1 })
      act(() => fire())
      act(() => btn('Course: Algebra').focus())
      expect(card()).toBeNull()
    })
  }
})
