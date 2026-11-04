import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'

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

const mount = () => render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)
const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
const remote = () => screen.getByRole('group', { name: 'Seasons remote' })
const channel = () => within(remote()).getByRole('status').textContent
const btn = (name: string) => screen.getByRole('button', { name })

async function openLarge() {
  const user = userEvent.setup()
  mount()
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

  it('wobbles by jittered paths: no SVG filter anywhere', () => {
    const { container } = mount()
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.querySelector('filter')).toBeNull()
    expect(container.querySelector('[filter]')).toBeNull()
  })

  it('flying to a course updates the breadcrumb, opens the roof and shows the remote', async () => {
    await openLarge()
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course')
    expect(channel()).toBe('CH 1: Season 1')
    const svg = screen.getByRole('group', { name: 'Campus map' })
    expect(svg.style.getPropertyValue('--roofpe-0')).toBe('none')
  })

  it('folds the remote to a small button on a narrow map, and unfolds it on demand', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 390, bottom: 776, width: 390, height: 776, toJSON() {} } as DOMRect)
    const user = await openLarge()
    expect(screen.queryByRole('group', { name: 'Seasons remote' })).toBeNull()
    const open = btn('Seasons remote: CH 1: Season 1')
    expect(open).toHaveAttribute('aria-expanded', 'false')
    // Channel keys still work while it is folded, and the change is announced.
    await user.keyboard('{PageUp}')
    expect(screen.getByRole('status', { name: 'Channel' }).textContent).toBe('CH 2: Season 2')
    await user.click(btn('Seasons remote: CH 2: Season 2'))
    expect(channel()).toBe('CH 2: Season 2')
    await user.click(within(remote()).getByRole('button', { name: 'Fold the remote' }))
    expect(screen.queryByRole('group', { name: 'Seasons remote' })).toBeNull()
  })

  it('keeps the remote unfolded on a wide map', async () => {
    await openLarge()
    expect(channel()).toBe('CH 1: Season 1')
    expect(within(remote()).queryByRole('button', { name: 'Fold the remote' })).toBeNull()
  })

  it('hides the remote on the campus', () => {
    mount()
    expect(screen.queryByRole('group', { name: 'Seasons remote' })).toBeNull()
  })

  it('channel up and down change what the classroom shows', async () => {
    const user = await openLarge()
    expect(btn('Final exam: Large Course')).toBeInTheDocument()
    await user.click(btn('Channel up'))
    expect(channel()).toBe('CH 2: Season 2')
    for (const what of ['Lecture', 'Cheat sheet', 'Flash cards']) {
      expect(btn(`${what}: S2 E1, Large Course`)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: `${what}: S1 E1, Large Course, done` })).toBeNull()
    }
    expect(btn('Lecture: Season 2, Large Course')).toBeInTheDocument()
    expect(btn('Season test: Season 2, Large Course')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Season test: Season 1, Large Course' })).toBeNull()
    expect(btn('Final exam: Large Course')).toBeInTheDocument()
    await user.click(btn('Channel down'))
    expect(channel()).toBe('CH 1: Season 1')
  })

  it('sets a desk per episode of the season on the remote', async () => {
    const user = await openLarge()
    const desks = (s: number) => screen.queryAllByRole('button', { name: new RegExp(`^Cheat sheet: S${s} E\\d+, Large Course`) }).length
    const decks = (s: number) => screen.queryAllByRole('button', { name: new RegExp(`^Flash cards: S${s} E\\d+, Large Course`) }).length
    expect([desks(1), decks(1)]).toEqual([9, 9])
    await user.click(btn('Guide'))
    await user.click(within(screen.getByRole('dialog', { name: 'Program guide' })).getByRole('button', { name: 'CH 7: Season 7, 8 episodes' }))
    expect(channel()).toBe('CH 7: Season 7')
    expect([desks(7), decks(7), desks(1)]).toEqual([8, 8, 0])
  })

  it('tunes two digit channels from the number pad', async () => {
    const user = await openLarge()
    await user.click(within(remote()).getByRole('button', { name: '1' }))
    await user.click(within(remote()).getByRole('button', { name: '2' }))
    expect(channel()).toBe('CH 12: Season 12')
    expect(btn('Lecture: S12 E9, Large Course')).toBeInTheDocument()
  })

  it('opens the program guide, lists every season with its episodes, and tunes on pick', async () => {
    const user = await openLarge()
    await user.click(btn('Guide'))
    const guide = screen.getByRole('dialog', { name: 'Program guide' })
    expect(within(guide).getAllByRole('button', { name: /^CH \d+: Season \d+, \d episodes/ })).toHaveLength(20)
    await user.click(within(guide).getByRole('button', { name: 'CH 7: Season 7, 8 episodes' }))
    expect(screen.queryByRole('dialog', { name: 'Program guide' })).toBeNull()
    expect(channel()).toBe('CH 7: Season 7')
  })

  it('changes channel with PageUp, PageDown, ] and [ while a course is open', async () => {
    const user = await openLarge()
    await user.keyboard('{PageUp}')
    expect(channel()).toBe('CH 2: Season 2')
    await user.keyboard(']')
    expect(channel()).toBe('CH 3: Season 3')
    await user.keyboard('[[') // a literal [ in user-event syntax
    expect(channel()).toBe('CH 2: Season 2')
    await user.keyboard('{PageDown}')
    expect(channel()).toBe('CH 1: Season 1')
  })

  it('says the TA room is coming soon', async () => {
    const user = await openLarge()
    await user.click(btn('TA room, Large Course: coming soon'))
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

  it('opens the whiteboard placeholder panel, and closes it', async () => {
    const user = await openLarge()
    expect(screen.queryByRole('dialog', { name: 'Whiteboard' })).toBeNull()
    await user.click(btn('Whiteboard: your notes, bookmarks and reminders, Large Course'))
    const panel = screen.getByRole('dialog', { name: 'Whiteboard' })
    expect(panel.textContent).toMatch(/bookmarks, reminders and notes/)
    expect(panel.textContent).toMatch(/arrives with the classroom canvas/)
    // A placeholder, not an editor.
    expect(within(panel).queryByRole('textbox')).toBeNull()
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course / Whiteboard')
    await user.click(within(panel).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Whiteboard' })).toBeNull()
    await user.click(btn('Whiteboard: your notes, bookmarks and reminders, Large Course'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Whiteboard' })).toBeNull()
    await user.click(btn('Whiteboard: your notes, bookmarks and reminders, Large Course'))
    await user.click(btn("Teacher's desk: tests, Large Course"))
    expect(screen.queryByRole('dialog', { name: 'Whiteboard' })).toBeNull()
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

  it('animates a channel switch, unless the user prefers reduced motion', async () => {
    const user = await openLarge()
    await user.click(btn('Channel up'))
    expect(screen.getByRole('group', { name: 'Campus map' }).getAttribute('data-switch')).toBeNull()
    reduceMotion = false
    await user.click(btn('Channel up'))
    expect(screen.getByRole('group', { name: 'Campus map' }).getAttribute('data-switch')).toBe('ai-engineering/large-course')
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500))
    })
    expect(screen.getByRole('group', { name: 'Campus map' }).getAttribute('data-switch')).toBeNull()
  })
})
