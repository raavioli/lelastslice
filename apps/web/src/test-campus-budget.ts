import { configure } from '@testing-library/react'
import { vi } from 'vitest'

/**
 * Call at the top of a test file that mounts the full campus (or lays it out).
 * Mounting the campus in jsdom takes about 200 ms idle and several times that
 * when the machine is busy, so the 5 s test limit and the 1 s findBy/waitFor
 * limit leave too little headroom there. Only these files get the extra room;
 * the defaults stay in force everywhere else.
 */
export function campusTestBudget() {
  vi.setConfig({ testTimeout: 15_000 })
  configure({ asyncUtilTimeout: 4000 })
}
