import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PLAN } from '../product/plan'
import { LEGEND_NOTE, type Tile } from '../product/planView'
import { SchoolCard } from './SchoolCard'

const app = PLAN.find((s) => s.code === 'APP')!
const tiles: Tile[] = app.courses.map((c) => ({ key: c.code, code: c.code, title: c.title, state: 'planned', to: null, live: 0, total: 0 }))
const closed = (extra: Partial<Parameters<typeof SchoolCard>[0]> = {}) => <SchoolCard school={{ code: 'APP', title: 'AI Applications', open: false, n: 15 }} tiles={tiles} onClose={() => {}} {...extra} />

describe('the school card', () => {
  it('is a dialog named by the school title, with the line that says the school is not open', () => {
    render(closed())
    const card = screen.getByRole('dialog', { name: 'AI Applications' })
    expect(card.querySelector('h2')).toHaveTextContent('AI Applications')
    expect(card.querySelector('h2')).toHaveAttribute('tabindex', '-1')
    expect(card).not.toHaveAttribute('aria-modal')
    expect(within(card).getByText('Planned school. Not open yet.')).toBeInTheDocument()
  })

  it('says how many courses are still to come on an open school', () => {
    render(closed({ school: { code: 'MATH', title: 'Mathematics', open: true, n: 9 } }))
    expect(screen.getByText('9 courses still to come.')).toBeInTheDocument()
  })

  it('lists one item for each course, each holding its code, its title and "Planned"', () => {
    render(closed())
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(15)
    for (const [k, c] of app.courses.entries()) {
      expect(items[k]).toHaveTextContent(c.code)
      expect(items[k]).toHaveTextContent(c.title)
      expect(items[k]).toHaveTextContent('Planned')
    }
    expect(items[0]).toHaveTextContent('APP 101')
  })

  it('makes no planned tile pressable: no link, button, role or tab stop inside any of them', () => {
    const { container } = render(closed())
    for (const li of container.querySelectorAll('li')) {
      expect(li.querySelector('a, button, [role], [tabindex]')).toBeNull()
    }
  })

  it('says planned means not written yet, and holds no year and no "soon"', () => {
    const { container } = render(closed())
    expect(screen.getByText(LEGEND_NOTE)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/\b(19|20)\d\d\b/)
    expect(container.textContent?.toLowerCase()).not.toContain('soon')
  })

  it('links to the whole university through onVisit, and leaves the link out when onVisit is absent', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(closed({ onVisit }))
    await user.click(screen.getByRole('link', { name: 'The whole university' }))
    expect(onVisit).toHaveBeenCalledWith('/place/pizza')
    unmount()
    render(closed())
    expect(screen.queryByRole('link', { name: 'The whole university' })).toBeNull()
  })

  it('closes from its Close button', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(closed({ onClose }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape inside it', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(closed({ onClose }))
    screen.getByRole('heading', { name: 'AI Applications' }).focus()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('moves focus to its heading when it opens', () => {
    render(closed())
    expect(screen.getByRole('heading', { name: 'AI Applications' })).toHaveFocus()
  })

  it('leaves an Escape that something else has already used, such as a tooltip dismissed, alone', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(closed({ onClose }))
    screen.getByRole('heading', { name: 'AI Applications' }).focus()
    const used = (e: KeyboardEvent) => e.preventDefault()
    window.addEventListener('keydown', used, true)
    try {
      await user.keyboard('{Escape}')
    } finally {
      window.removeEventListener('keydown', used, true)
    }
    expect(onClose).not.toHaveBeenCalled() // rule: card-escape-yields-to-a-used-key
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('leaves a ctrl, meta, shift or middle click on its link to the browser, and takes a plain one', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    render(closed({ onVisit }))
    const link = screen.getByRole('link', { name: 'The whole university' })
    link.addEventListener('click', (e) => e.preventDefault()) // jsdom would try to navigate
    await user.keyboard('{Control>}')
    await user.click(link)
    await user.keyboard('{/Control}')
    await user.keyboard('{Meta>}')
    await user.click(link)
    await user.keyboard('{/Meta}')
    await user.keyboard('{Shift>}')
    await user.click(link)
    await user.keyboard('{/Shift}')
    fireEvent(link, new MouseEvent('click', { bubbles: true, cancelable: true, button: 1 }))
    expect(onVisit).not.toHaveBeenCalled() // rule: card-link-yields-to-the-browser
    await user.click(link)
    expect(onVisit).toHaveBeenCalledTimes(1)
  })

  it('sends Shift+Tab from its first stop to the site: the Close button when there is no link, and the link when there is one', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(closed({ onBack }))
    screen.getByRole('button', { name: 'Close' }).focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(onBack).toHaveBeenCalledTimes(1) // rule: card-shift-tab-returns-to-its-site
    unmount()
    const again = vi.fn()
    render(closed({ onBack: again, onVisit: () => {} }))
    screen.getByRole('link', { name: 'The whole university' }).focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(again).toHaveBeenCalledTimes(1)
  })

  it('sends Shift+Tab from a live course button, the first stop of a card that has one, and not from the link after it', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    const live: Tile[] = [{ key: 'ALG', code: 'ALG', title: 'Algebra', state: 'live', to: '/courses/algebra', live: 2, total: 5 }, ...tiles]
    render(closed({ tiles: live, onBack, onVisit: () => {} }))
    screen.getByRole('button', { name: /Algebra/ }).focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(onBack).toHaveBeenCalledTimes(1)
    onBack.mockClear()
    screen.getByRole('link', { name: 'The whole university' }).focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(onBack).not.toHaveBeenCalled()
  })

  it('leaves Shift+Tab alone on a stop that is not the first', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(closed({ onBack, onVisit: () => {} }))
    screen.getByRole('button', { name: 'Close' }).focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(onBack).not.toHaveBeenCalled()
  })

  it('takes focus again when its open counter moves, though it is the same school', () => {
    const { rerender } = render(closed({ opens: 1 }))
    const h = screen.getByRole('heading', { name: 'AI Applications' })
    ;(document.activeElement as HTMLElement).blur()
    rerender(closed({ opens: 1 }))
    expect(h).not.toHaveFocus()
    rerender(closed({ opens: 2 }))
    expect(h).toHaveFocus()
  })
})
