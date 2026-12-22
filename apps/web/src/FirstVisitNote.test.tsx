import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { FirstVisitNote } from './FirstVisitNote'
import { WELCOME_KEY } from './product/welcome'

beforeEach(() => localStorage.clear())

describe('FirstVisitNote', () => {
  it('does not come back after the learner has seen the product page by another way', async () => {
    render(
      <MemoryRouter>
        <FirstVisitNote />
        <Link to="/place/pizza">Open the page by the building</Link>
        <Link to="/">Back to the campus</Link>
      </MemoryRouter>,
    )
    expect(screen.getByRole('complementary', { name: 'Welcome' })).toBeInTheDocument()
    // The page, opened from the building and not from the note, keeps the key as it renders (ProductPage).
    localStorage.setItem(WELCOME_KEY, 'seen')
    await userEvent.click(screen.getByRole('link', { name: 'Open the page by the building' }))
    expect(screen.queryByRole('complementary', { name: 'Welcome' })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Back to the campus' }))
    expect(screen.queryByRole('complementary', { name: 'Welcome' })).toBeNull()
  })

  it('keeps the map focusable through a window blur, and gives the right up when focus moves on', async () => {
    render(
      <MemoryRouter>
        <svg aria-label="Campus map" />
        <button>Elsewhere</button>
        <FirstVisitNote />
      </MemoryRouter>,
    )
    const map = document.querySelector('svg[aria-label="Campus map"]')!
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(map).toHaveAttribute('tabindex', '-1')
    expect(document.activeElement).toBe(map)
    // The browser window loses focus: blur fires while the map is still the active element.
    fireEvent.blur(map)
    expect(map).toHaveAttribute('tabindex', '-1')
    // Focus moves on: the next blur takes the right away.
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    expect(map).not.toHaveAttribute('tabindex')
  })
})
