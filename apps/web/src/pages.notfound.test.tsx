import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { NotFound } from './pages'
import { PLACE_ART_BOX } from './windows/place-art'

describe('the not found page', () => {
  it('draws the order ticket at the ratio of its own picture', () => {
    const { container } = render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    )
    const img = container.querySelector('img.not-found-art')!
    expect(img.getAttribute('alt')).toBe('')
    const [w, h] = PLACE_ART_BOX['order-ticket']!
    expect(Number(img.getAttribute('height')) / Number(img.getAttribute('width'))).toBeCloseTo(h / w, 1) // rule: place-art-size-follows-viewbox
  })
})
