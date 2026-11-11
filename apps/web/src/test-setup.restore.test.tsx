import { render } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, it, vi } from 'vitest'

// Twelve test files restore all mocks in their own afterEach, which runs before the setup file's afterEach and
// its cleanup(). A message a component logs while that cleanup unmounts it must still fail the test.
//
// Strict mode runs the effect cleanup once during render(), so the probe logs on the second cleanup only: the
// real unmount, by the setup's cleanup(), after this file's afterEach. No unmount and no assertion in the body:
// the test fails only if the setup's afterEach saw the message. This pins three things at once: the wrappers
// survive restoreAllMocks, they are not vi.spyOn, and the log is read after cleanup(), not before.
afterEach(() => {
  vi.restoreAllMocks()
})

it.fails('a console.error raised by the final unmount fails the test, though the file restores all mocks', () => {
  let cleanups = 0
  function Noisy() {
    useEffect(
      () => () => {
        if (++cleanups === 2) console.error('raised on the final unmount')
      },
      [],
    )
    return null
  }
  render(<Noisy />)
})
