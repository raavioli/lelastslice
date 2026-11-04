import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Frame } from './AppLayout'
import { pickTagline, TAGLINES } from './tagline'

describe('the footer tagline', () => {
  afterEach(() => vi.restoreAllMocks())

  it('is one of the four founder lines', () => {
    expect(TAGLINES).toEqual([
      'Hard ideas, down to the last slice.',
      'Save room for the last slice.',
      'The last slice is the one that sticks.',
      'Every hard idea, one slice at a time.',
    ])
  })

  it('picks across the whole set, first to last', () => {
    expect(pickTagline(0)).toBe(TAGLINES[0])
    expect(pickTagline(0.26)).toBe(TAGLINES[1])
    expect(pickTagline(0.9999)).toBe(TAGLINES[TAGLINES.length - 1])
  })

  it('shows the picked line in the footer', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6)
    render(<MemoryRouter><Frame>x</Frame></MemoryRouter>)
    expect(screen.getByRole('contentinfo')).toHaveTextContent(TAGLINES[2]!)
  })

  it('keeps the same line for the whole visit', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.1)
    const view = render(<MemoryRouter><Frame>x</Frame></MemoryRouter>)
    random.mockReturnValue(0.9)
    view.rerender(<MemoryRouter><Frame>y</Frame></MemoryRouter>)
    expect(screen.getByRole('contentinfo')).toHaveTextContent(TAGLINES[0]!)
  })
})
