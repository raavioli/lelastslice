import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button, Highlight, Paper, Tape } from '.'

describe('Button', () => {
  it('renders with the sketch class and is keyboard focusable', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(<Button onClick={onClick}>Go</Button>)
    const b = screen.getByRole('button', { name: 'Go' })
    expect(b).toHaveClass('sketch-button')
    await user.tab()
    expect(b).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('defaults to type button', () => {
    render(<Button>Go</Button>)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button')
  })
})

describe('primitives', () => {
  it('Paper renders children with the sketch class, Tape is decorative', () => {
    const { container } = render(<Paper tape>hello</Paper>)
    expect(screen.getByText('hello').closest('.paper')).not.toBeNull()
    expect(container.querySelector('.tape')).toHaveAttribute('aria-hidden', 'true')
  })

  it('Highlight wraps text in a mark-like span', () => {
    render(<Highlight>slice</Highlight>)
    expect(screen.getByText('slice')).toHaveClass('highlight')
  })

  it('Tape renders standalone', () => {
    const { container } = render(<Tape />)
    expect(container.querySelector('.tape')).not.toBeNull()
  })
})
