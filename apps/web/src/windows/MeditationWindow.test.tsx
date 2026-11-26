import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MeditationWindow } from './MeditationWindow'

let reduce = false
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
  fireEvent(document, new Event('visibilitychange'))
}
// React schedules a fake immediate after a focus move; running it keeps the pending timer count honest.
const settle = () => act(() => void vi.advanceTimersByTime(0))
const tick = (ms: number) => (act(() => void vi.advanceTimersByTime(ms)), settle())
const phase = () => screen.getByRole('status').textContent
const start = () => (fireEvent.click(screen.getByRole('button', { name: 'Start' })), settle())
const stop = () => (fireEvent.click(screen.getByRole('button', { name: 'Stop' })), settle())

let listeners: (() => void)[] = []
const setReduced = (v: boolean) => {
  reduce = v
  act(() => listeners.forEach((l) => l()))
}

beforeEach(() => {
  reduce = false
  listeners = []
  vi.stubGlobal('matchMedia', (q: string) => {
    const mq = {
      get matches() {
        return q.includes('reduce') ? reduce : false
      },
      media: q,
      addEventListener: (_: string, l: () => void) => void listeners.push(l),
      removeEventListener: (_: string, l: () => void) => void (listeners = listeners.filter((x) => x !== l)),
    }
    return mq
  })
  vi.useFakeTimers()
})
afterEach(() => {
  setHidden(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the guided breath', () => {
  it('starts quiet: real buttons, a session length of 1, 3 or 5 minutes, nothing ticking', () => {
    render(<MeditationWindow />)
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled()
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['1', '3', '5'])
    expect(screen.getByRole('radio', { name: '3 minutes' })).toBeChecked()
    expect(vi.getTimerCount()).toBe(0)
    expect(phase()).toBe('Choose a length, then press Start.')
  })

  it('a pause off a whole second keeps its sub second progress: the phase changes exactly when the remaining time runs out', () => {
    render(<MeditationWindow />)
    start()
    tick(3500)
    setHidden(true)
    tick(60000)
    setHidden(false)
    expect(screen.getByTestId('breath-circle').style.animationDelay).toBe('-3500ms')
    tick(499)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
  })

  it('the same holds for a held window, and for several pauses in one phase: they add nothing to the session', () => {
    const view = render(<MeditationWindow held={false} />)
    start()
    tick(1300)
    for (const _ of [1, 2, 3]) {
      view.rerender(<MeditationWindow held />)
      tick(10000)
      view.rerender(<MeditationWindow held={false} />)
      tick(700)
    }
    // 1300 + 3 * 700 = 3400 ms of the first phase have run.
    tick(599)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
  })

  it('a pause does not lengthen the session: 1 minute of breathing ends after 60 s of running time', () => {
    render(<MeditationWindow />)
    fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
    start()
    tick(30500)
    setHidden(true)
    tick(500000)
    setHidden(false)
    tick(29499)
    expect(phase()).toMatch(/^Breathe|^Hold/)
    tick(1)
    expect(phase()).toBe('Done. Take that calm with you.')
  })

  it('a reduced motion toggle mid session keeps the circle and the countdown in step', () => {
    render(<MeditationWindow />)
    start()
    tick(2500)
    setReduced(true)
    expect(screen.queryByTestId('breath-circle')).toBeNull()
    expect(screen.getByTestId('breath-count')).toHaveTextContent('2')
    tick(300)
    setReduced(false)
    expect(screen.getByTestId('breath-circle').style.animationDelay).toBe('-2800ms')
    tick(1199)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
  })

  it('moves focus with the button that disables itself: Start to Stop, then back to Start on Stop, on the end, and on a stop', () => {
    render(<MeditationWindow />)
    screen.getByRole('button', { name: 'Start' }).focus()
    start()
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus()
    stop()
    expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
    fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
    start()
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus()
    tick(60000)
    expect(phase()).toBe('Done. Take that calm with you.')
    expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
  })

  it('does not steal focus when the session ends while the user is somewhere else', () => {
    render(<MeditationWindow />)
    fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
    start()
    const other = document.createElement('button')
    document.body.append(other)
    other.focus()
    tick(60000)
    expect(other).toHaveFocus()
    other.remove()
  })

  // In a window behind another, focus put on Start would bring that window forward with no action from the learner.
  it('leaves focus on the page when the session ends in a window behind another (negative control: in front, Start takes it)', () => {
    for (const behind of [true, false]) {
      const view = render(<MeditationWindow />)
      fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
      start()
      view.rerender(<MeditationWindow isBehind={() => behind} />)
      // A press on a bare part of the page: focus is on the body.
      act(() => (document.activeElement as HTMLElement).blur())
      expect(document.activeElement).toBe(document.body)
      tick(60000)
      expect(phase()).toBe('Done. Take that calm with you.')
      if (behind) expect(document.activeElement).toBe(document.body)
      else expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
      view.unmount()
    }
  })

  it('a double click on Start starts one session, not two and not a restart', () => {
    render(<MeditationWindow />)
    const btn = screen.getByRole('button', { name: 'Start' })
    fireEvent.click(btn)
    tick(2000)
    fireEvent.click(btn)
    expect(phase()).toBe('Breathe in')
    tick(2000)
    expect(phase()).toBe('Hold')
    expect(vi.getTimerCount()).toBe(1)
  })

  it('a length chosen between sessions takes effect on the next one', () => {
    render(<MeditationWindow />)
    fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
    start()
    tick(60000)
    expect(phase()).toBe('Done. Take that calm with you.')
    fireEvent.click(screen.getByRole('radio', { name: '5 minutes' }))
    start()
    tick(60000)
    expect(phase()).toMatch(/^Breathe|^Hold/)
    tick(239999)
    expect(phase()).toMatch(/^Breathe|^Hold/)
    tick(1)
    expect(phase()).toBe('Done. Take that calm with you.')
  })

  it('cycles in 4 s, hold 4 s, out 6 s, then in again, on exact boundaries', () => {
    render(<MeditationWindow />)
    start()
    expect(phase()).toBe('Breathe in')
    tick(3999)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
    tick(3999)
    expect(phase()).toBe('Hold')
    tick(1)
    expect(phase()).toBe('Breathe out')
    tick(5999)
    expect(phase()).toBe('Breathe out')
    tick(1)
    expect(phase()).toBe('Breathe in')
  })

  it('moves the circle with one CSS animation per phase, lasting that phase', () => {
    render(<MeditationWindow />)
    start()
    const circle = () => screen.getByTestId('breath-circle')
    expect([circle().dataset.phase, circle().style.animationDuration]).toEqual(['in', '4s'])
    tick(4000)
    expect([circle().dataset.phase, circle().style.animationDuration]).toEqual(['hold', '4s'])
    tick(4000)
    expect([circle().dataset.phase, circle().style.animationDuration]).toEqual(['out', '6s'])
  })

  for (const mins of [1, 3, 5]) {
    it(`a ${mins} minute session ends on the minute with a gentle message and no timers left`, () => {
      render(<MeditationWindow />)
      fireEvent.click(screen.getByRole('radio', { name: `${mins} ${mins === 1 ? 'minute' : 'minutes'}` }))
      start()
      tick(mins * 60000 - 1)
      expect(phase()).toMatch(/^Breathe|^Hold/)
      tick(1)
      expect(phase()).toBe('Done. Take that calm with you.')
      expect(vi.getTimerCount()).toBe(0)
      expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled()
    })
  }

  it('Stop ends the session at once and leaves no timers', () => {
    render(<MeditationWindow />)
    start()
    tick(5000)
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
    stop()
    expect(vi.getTimerCount()).toBe(0)
    expect(phase()).toBe('Stopped. Start again whenever you like.')
    tick(120000)
    expect(phase()).toBe('Stopped. Start again whenever you like.')
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
  })

  it('a second session starts from Breathe in', () => {
    render(<MeditationWindow />)
    start()
    tick(9000)
    stop()
    start()
    expect(phase()).toBe('Breathe in')
  })

  it('unmounting (the window closing) clears every timer', () => {
    const view = render(<MeditationWindow />)
    start()
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('under reduced motion there is no circle, the phase word shows, and a countdown still counts', () => {
    reduce = true
    render(<MeditationWindow />)
    start()
    expect(screen.queryByTestId('breath-circle')).toBeNull()
    expect(phase()).toBe('Breathe in')
    const count = () => screen.getByTestId('breath-count').textContent
    expect(count()).toBe('4')
    tick(1000)
    expect(count()).toBe('3')
    tick(3000)
    expect([phase(), count()]).toEqual(['Hold', '4'])
    tick(4000)
    expect([phase(), count()]).toEqual(['Breathe out', '6'])
  })

  it('with motion allowed there is a circle and no countdown', () => {
    render(<MeditationWindow />)
    start()
    expect(screen.getByTestId('breath-circle')).toBeInTheDocument()
    expect(screen.queryByTestId('breath-count')).toBeNull()
  })

  it('a hidden tab pauses the session, a visible one resumes where it left off', () => {
    render(<MeditationWindow />)
    start()
    tick(3000)
    setHidden(true)
    expect(vi.getTimerCount()).toBe(0)
    expect(screen.getByTestId('breath-circle').dataset.paused).toBe('true')
    tick(60000)
    expect(phase()).toBe('Breathe in')
    setHidden(false)
    expect(screen.getByTestId('breath-circle').dataset.paused).toBe('false')
    tick(999)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
  })

  // Which window is in front can change while a session runs, so the room asks again when the session ends and
  // does not keep the answer it got when the session started (LLS-43). The end of a session draws the room again
  // before the step that moves focus runs, so this test cannot tell asking in that step apart from asking while
  // drawing. The gap between the two is guarded in the browser: e2e/windows.spec.ts, "F6 pressed just as a
  // Meditation Room session ends".
  it('asks whether it is behind again when the session ends, and does not keep the answer from when it started (negative control: still in front, Start takes focus)', () => {
    for (const leaves of [true, false]) {
      let behind = false
      const asked = vi.fn(() => behind)
      const view = render(<MeditationWindow isBehind={asked} />)
      fireEvent.click(screen.getByRole('radio', { name: '1 minute' }))
      start()
      act(() => (document.activeElement as HTMLElement).blur())
      expect(document.activeElement).toBe(document.body)
      // Another window comes to the front while the session runs.
      behind = leaves
      const askedAtStart = asked.mock.calls.length
      tick(60000)
      expect(phase()).toBe('Done. Take that calm with you.')
      if (leaves) expect(document.activeElement).toBe(document.body)
      else expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
      expect(asked.mock.calls.length, 'asked again after the front window changed').toBeGreaterThan(askedAtStart)
      view.unmount()
    }
  })

  it('a held window (minimised, or behind another sheet) pauses with a visible Paused, and resumes when released', () => {
    const view = render(<MeditationWindow held={false} />)
    start()
    tick(3000)
    expect(screen.queryByTestId('breath-paused')).toBeNull()
    view.rerender(<MeditationWindow held />)
    expect(vi.getTimerCount()).toBe(0)
    expect(screen.getByTestId('breath-paused')).toHaveTextContent('Paused')
    expect(screen.getByTestId('breath-circle').dataset.paused).toBe('true')
    tick(60000)
    expect(phase()).toBe('Breathe in')
    view.rerender(<MeditationWindow held={false} />)
    expect(screen.queryByTestId('breath-paused')).toBeNull()
    tick(999)
    expect(phase()).toBe('Breathe in')
    tick(1)
    expect(phase()).toBe('Hold')
  })

  it('stays paused while either a held window or a hidden tab remains', () => {
    const view = render(<MeditationWindow held />)
    start()
    expect(vi.getTimerCount()).toBe(0)
    setHidden(true)
    view.rerender(<MeditationWindow held={false} />)
    expect(vi.getTimerCount()).toBe(0)
    setHidden(false)
    expect(vi.getTimerCount()).toBe(1)
  })

  it('the phase is a polite live region that changes once per phase, not once per second', () => {
    render(<MeditationWindow />)
    const live = screen.getByRole('status')
    expect(live).toHaveAttribute('aria-live', 'polite')
    start()
    const seen: string[] = []
    const mo = new MutationObserver(() => {})
    mo.observe(live, { subtree: true, childList: true, characterData: true })
    mo.takeRecords()
    for (let s = 0; s < 14; s++) {
      tick(1000)
      if (mo.takeRecords().length > 0) seen.push(phase()!)
    }
    mo.disconnect()
    expect(seen).toEqual(['Hold', 'Breathe out', 'Breathe in'])
  })
})
