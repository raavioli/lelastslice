import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { StartHere } from './StartHere'
import { startPath, type Live } from './product/live'
import { WELCOME_KEY } from './product/welcome'
import { WindowsProvider } from './windows/WindowsProvider'
import { initialState, saveState } from './windows/store'

const LIVE: Live = {
  school: 'mathematics',
  courseTitle: 'MATH 101: Maths for AI',
  seasons: 1,
  episodes: 1,
  firstSeason: { slug: 'season-1', title: 'Season 1' },
  firstEpisode: { slug: 'a', title: 'Story a', lesson: 'L' },
}

const at = (path: string, live: Live | null = LIVE) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <svg aria-label="Campus map" />
      <button>Elsewhere</button>
      <WindowsProvider catalogue={null}>
        <StartHere live={live} />
      </WindowsProvider>
    </MemoryRouter>,
  )
const popup = () => screen.queryByRole('dialog', { name: 'Start here' })
const map = () => document.querySelector('svg[aria-label="Campus map"]')!

beforeEach(() => localStorage.clear())

describe('StartHere', () => {
  it('shows at / with no key, with focus on the primary link', () => {
    at('/')
    expect(popup()).toBeInTheDocument()
    expect(popup()).toHaveTextContent('Story a')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Start the first lesson' }))
  })

  it('the dialog is described by its intro paragraph', () => {
    at('/')
    const id = popup()!.getAttribute('aria-describedby')
    expect(id).toBeTruthy()
    expect(document.getElementById(id!)).toHaveTextContent('You need no account')
  })

  it('the primary link is startPath(live) and the second is the product page', () => {
    at('/')
    expect(screen.getByRole('link', { name: 'Start the first lesson' })).toHaveAttribute('href', startPath(LIVE))
    expect(screen.getByRole('link', { name: 'See what is inside' })).toHaveAttribute('href', '/place/pizza')
  })

  it('does not show once the key is kept', () => {
    localStorage.setItem(WELCOME_KEY, 'seen')
    at('/')
    expect(popup()).toBeNull()
  })

  it.each(['/place/pizza', '/course/mathematics/math-101/a/lecture'])('does not show at %s', (path) => {
    at(path)
    expect(popup()).toBeNull()
  })

  it('does not show over a window restored from storage', () => {
    const s = initialState()
    s.wins.notes = { ...s.wins.notes, open: true }
    s.order = ['notes']
    saveState(s, localStorage)
    at('/')
    expect(popup()).toBeNull()
  })

  it('does not show when live is null', () => {
    at('/', null)
    expect(popup()).toBeNull()
  })

  it.each(['Start the first lesson', 'See what is inside'])('%s keeps the key and closes it', async (name) => {
    at('/')
    await userEvent.click(screen.getByRole('link', { name }))
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(popup()).toBeNull()
  })

  it('Close keeps the key, closes it and puts focus on the campus map', async () => {
    at('/')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(popup()).toBeNull()
    expect(document.activeElement).toBe(map())
  })

  it('Escape keeps the key, closes it and puts focus on the campus map', async () => {
    at('/')
    await userEvent.keyboard('{Escape}')
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(popup()).toBeNull()
    expect(document.activeElement).toBe(map())
  })

  it('a cancel event closes it the same way', () => {
    at('/')
    const cancel = new Event('cancel', { cancelable: true })
    fireEvent(popup()!, cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(popup()).toBeNull()
    expect(document.activeElement).toBe(map())
  })

  it('does not come back after the learner has seen the product page by another way', async () => {
    render(
      <MemoryRouter>
        <WindowsProvider catalogue={null}>
          <StartHere live={LIVE} />
        </WindowsProvider>
        <Link to="/place/pizza">Open the page by the building</Link>
        <Link to="/">Back to the campus</Link>
      </MemoryRouter>,
    )
    expect(popup()).toBeInTheDocument()
    // The page, opened from the building and not from the pop up, keeps the key as it renders (ProductPage).
    localStorage.setItem(WELCOME_KEY, 'seen')
    await userEvent.click(screen.getByRole('link', { name: 'Open the page by the building' }))
    expect(popup()).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Back to the campus' }))
    expect(popup()).toBeNull()
  })

  it('keeps the map focusable through a window blur, and gives the right up when focus moves on', async () => {
    at('/')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(map()).toHaveAttribute('tabindex', '-1')
    expect(document.activeElement).toBe(map())
    // The browser window loses focus: blur fires while the map is still the active element.
    fireEvent.blur(map())
    expect(map()).toHaveAttribute('tabindex', '-1')
    // Focus moves on: the next blur takes the right away.
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    expect(map()).not.toHaveAttribute('tabindex')
  })

  it('the key is lls.welcome.v2', () => {
    expect(WELCOME_KEY).toBe('lls.welcome.v2')
  })
})
