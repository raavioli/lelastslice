import { act, render, screen } from '@testing-library/react'
import { Profiler } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TAGLINES } from '../tagline'
import { CYCLE_MS, FIRST_PASS_MS, PASS_MS, SkyPlane } from './SkyPlane'

let reduceMotion = false
let hidden = false
let listeners: (() => void)[] = []

beforeEach(() => {
  reduceMotion = false
  hidden = false
  listeners = []
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return q.includes('reduce') ? reduceMotion : false
    },
    media: q,
    addEventListener: (_t: string, fn: () => void) => void listeners.push(fn),
    removeEventListener: (_t: string, fn: () => void) => void (listeners = listeners.filter((l) => l !== fn)),
  }))
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete (document as unknown as Record<string, unknown>).hidden
})

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const banner = () => screen.queryByTestId('sky-banner')?.textContent ?? null
const layer = () => screen.queryByTestId('sky-layer')

describe('the sky plane timing and lines', () => {
  it('flies nothing until the first pass starts', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS - 250)
    expect(banner()).toBeNull()
    advance(250)
    expect(banner()).toBe(TAGLINES[0])
  })

  it('leaves the sky empty after a pass and returns once a cycle has gone', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS)
    advance(PASS_MS)
    expect(banner()).toBeNull()
    advance(CYCLE_MS - PASS_MS - 250)
    expect(banner()).toBeNull()
    advance(250)
    expect(banner()).toBe(TAGLINES[1])
  })

  it('cycles through the taglines in order, then starts over', () => {
    render(<SkyPlane />)
    const seen: (string | null)[] = []
    advance(FIRST_PASS_MS)
    for (let i = 0; i < TAGLINES.length + 1; i++) {
      seen.push(banner())
      advance(CYCLE_MS)
    }
    expect(seen).toEqual([...TAGLINES, TAGLINES[0]])
  })

  it('stands still while the tab is hidden and carries on when it is back', () => {
    render(<SkyPlane />)
    hidden = true
    advance(CYCLE_MS * 3)
    expect(banner()).toBeNull()
    hidden = false
    advance(FIRST_PASS_MS)
    expect(banner()).toBe(TAGLINES[0])
  })

  it('does not re-render while a pass is under way', () => {
    const commits: string[] = []
    render(
      <Profiler id="sky" onRender={(_id, phase) => commits.push(phase)}>
        <SkyPlane />
      </Profiler>,
    )
    advance(FIRST_PASS_MS)
    const atStart = commits.length
    advance(PASS_MS - 500)
    expect(commits.length).toBe(atStart)
  })
})

describe('the sky plane stays out of the way', () => {
  it('ignores the pointer and hides from assistive tech', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS)
    const l = layer()!
    expect(l).toHaveAttribute('aria-hidden', 'true')
    expect(l.style.pointerEvents).toBe('none')
  })

  it('draws the banner text in the brand display font', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS)
    expect(screen.getByTestId('sky-banner').getAttribute('class')).toContain('sky-text')
  })
})

describe('reduced motion', () => {
  it('draws no plane at all, however long we wait', () => {
    reduceMotion = true
    const { container } = render(<SkyPlane />)
    advance(CYCLE_MS * 5)
    expect(layer()).toBeNull()
    expect(banner()).toBeNull()
    expect(container).toBeEmptyDOMElement()
  })
})

describe('the sky plane cleans up and follows live changes', () => {
  it('leaves no timer and no listener behind when it unmounts', () => {
    const { unmount } = render(<SkyPlane />)
    expect(vi.getTimerCount()).toBe(1)
    expect(listeners.length).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    expect(listeners.length).toBe(0)
  })

  it('holds the animation while the tab is hidden and releases it when it is back', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS)
    hidden = true
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(layer()).toHaveAttribute('data-paused', 'true')
    hidden = false
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(layer()).toHaveAttribute('data-paused', 'false')
  })

  it('stops listening for the tab to hide once it unmounts', () => {
    const spy = vi.spyOn(document, 'removeEventListener')
    render(<SkyPlane />).unmount()
    expect(spy).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })

  it('drops the plane and its timer when reduced motion is switched on mid visit', () => {
    render(<SkyPlane />)
    advance(FIRST_PASS_MS)
    expect(banner()).not.toBeNull()
    reduceMotion = true
    act(() => listeners.forEach((l) => l()))
    expect(layer()).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})
