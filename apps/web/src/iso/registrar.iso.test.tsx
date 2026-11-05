import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

let reduceMotion = true

beforeEach(() => {
  reduceMotion = true
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {} } as DOMRect)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduceMotion : false, media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
const office = () => screen.getByRole('button', { name: "Registrar's Office" })

describe('IsoCampus: the Registrar', () => {
  it('has the Registrar as a named button on the campus', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)
    expect(office()).toBeInTheDocument()
  })

  it('flies to the office on a click and opens the registration desk', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
    await user.click(office())
    expect(crumbs()).toBe("Campus / Registrar's Office")
    expect(onVisit).toHaveBeenCalledExactlyOnceWith('/registrar')
  })

  it('opens the desk from the keyboard too', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
    office().focus()
    await user.keyboard('{Enter}')
    expect(onVisit).toHaveBeenCalledExactlyOnceWith('/registrar')
  })

  it('opens the desk only when the flight lands, not while the camera is still moving', async () => {
    reduceMotion = false
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    let now = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const onVisit = vi.fn()
    const user = userEvent.setup()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
    await user.click(office())
    expect(onVisit).not.toHaveBeenCalled()
    now += 100
    await act(async () => frames.shift()!(now))
    expect(onVisit).not.toHaveBeenCalled()
    now += 5000
    await act(async () => frames.shift()!(now))
    expect(onVisit).toHaveBeenCalledExactlyOnceWith('/registrar')
  })

  it('does not open anything for a school or a course', async () => {
    const onVisit = vi.fn()
    const user = userEvent.setup()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
    await user.click(screen.getByRole('button', { name: 'Course: Large Course' }))
    await user.click(screen.getByRole('button', { name: 'School: Mathematics' }))
    expect(onVisit).not.toHaveBeenCalled()
  })
})
