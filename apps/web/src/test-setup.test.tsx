import { render } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { allowConsoleErrors, original, settle, takeUnexpected } from './test-setup'

// The dev server's React checks (strict mode's double mount, key and prop warnings) used to run in every e2e
// test; the e2e suite now serves the production build (LLS-19), so the unit tests carry them.
describe('the unit test setup', () => {
  it('renders in strict mode: an effect mounts, cleans up and mounts again', () => {
    const log: string[] = []
    function Probe() {
      useEffect(() => {
        log.push('mount')
        return () => void log.push('cleanup')
      }, [])
      return null
    }
    render(<Probe />)
    expect(log).toEqual(['mount', 'cleanup', 'mount'])
  })

  it('lets a test that expects a console error say so, and the output is swallowed, not printed', () => {
    const real = { ...original }
    const printed = vi.fn()
    original.error = printed
    original.warn = printed
    try {
      allowConsoleErrors()
      console.error('expected, on purpose')
      console.warn('expected, on purpose')
      expect(printed).not.toHaveBeenCalled()
    } finally {
      Object.assign(original, real)
    }
  })

  // Controls for the afterEach hook itself: no assertion in the body, so these fail only through the throw in
  // test-setup's afterEach (vitest counts a hook error toward it.fails).
  it.fails('the hook fails a test that logs a console.error and asserts nothing', () => {
    console.error('x')
  })
  it.fails('the hook fails a test that logs a console.warn and asserts nothing', () => {
    console.warn('x')
  })

  // Controls for the recording: these fail through their own body expect, not through the hook, so they pin
  // that the wrappers record a message and takeUnexpected returns it. `it.fails` passes only if the test fails.
  it.fails('the wrapper records a console.error, and takeUnexpected returns it', () => {
    console.error('x')
    expect(takeUnexpected()).toEqual([])
  })
  it.fails('the wrapper records a console.warn, and takeUnexpected returns it', () => {
    console.warn('x')
    expect(takeUnexpected()).toEqual([])
  })

  // Control for the branch that reports both: a plain test, because it.fails cannot look inside the failure.
  it('reports a cleanup that threw together with the console output the test logged', () => {
    console.error('logged before the cleanup threw')
    const boom = new Error('cleanup boom')
    let thrown: unknown
    try {
      settle(() => {
        throw boom
      })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(AggregateError)
    const [first, second] = (thrown as AggregateError).errors as Error[]
    expect(first).toBe(boom)
    expect(second?.message).toContain('logged before the cleanup threw')
  })

  // Control for the rethrow of a cleanup() error: the second effect cleanup, the real unmount, throws, and the
  // body asserts nothing, so the test fails only because the setup's afterEach rethrows what cleanup() threw.
  it.fails('a cleanup() that throws fails the test', () => {
    let cleanups = 0
    function Bad() {
      useEffect(
        () => () => {
          if (++cleanups === 2) throw new Error('cleanup boom')
        },
        [],
      )
      return null
    }
    render(<Bad />)
  })
})
