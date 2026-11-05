import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'
import { PLACES } from './placeSpecs'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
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

const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent

describe('IsoCampus: the amenities', () => {
  for (const p of PLACES) {
    describe(p.title, () => {
      it('is a named button on the campus', () => {
        render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)
        expect(screen.getAllByRole('button', { name: p.title })).toHaveLength(1)
      })

      it('flies there on a click and opens its window', async () => {
        const onVisit = vi.fn()
        const user = userEvent.setup()
        render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
        await user.click(screen.getByRole('button', { name: p.title }))
        expect(crumbs()).toBe(`Campus / ${p.title}`)
        expect(onVisit).toHaveBeenCalledExactlyOnceWith(`/place/${p.id}`)
      })

      it('opens its window from the keyboard: Enter, and Space', async () => {
        const onVisit = vi.fn()
        const user = userEvent.setup()
        render(<IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={onVisit} />)
        screen.getByRole('button', { name: p.title }).focus()
        await user.keyboard('{Enter}')
        expect(onVisit).toHaveBeenLastCalledWith(`/place/${p.id}`)
        await user.keyboard(' ')
        expect(onVisit).toHaveBeenCalledTimes(2)
      })
    })
  }

  it('is reached by the Tab key: one walk through the page stops on every place, once, among the other buildings', { timeout: 60000 }, async () => {
    const user = userEvent.setup({ delay: null })
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)
    const stops: string[] = []
    for (let i = 0; i < 200; i++) {
      await user.tab()
      const el = document.activeElement as HTMLElement
      if (el === document.body) break
      stops.push(el.getAttribute('aria-label') ?? el.textContent ?? '')
    }
    for (const p of PLACES) expect(stops.filter((s) => s === p.title), p.title).toHaveLength(1)
    expect(stops).toContain("Registrar's Office")
    expect(stops).toContain('School: Mathematics')
    expect(stops.filter((s) => s.startsWith('Course: ')).length).toBeGreaterThan(0)
  })
})
