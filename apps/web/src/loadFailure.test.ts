import { describe, expect, it } from 'vitest'
import { withNextStep } from './loadFailure'

const STEP = 'Check your connection, then reload the page.'

describe('withNextStep', () => {
  it('ends a message that has no full stop with the next step', () => {
    expect(withNextStep('The server did not answer in time')).toBe(`The server did not answer in time. ${STEP}`) // rule: load-failure-ends-with-a-next-step
  })

  it('keeps one full stop when the browser text already ends in one', () => {
    const out = withNextStep('NetworkError when attempting to fetch resource.')
    expect(out).toBe(`NetworkError when attempting to fetch resource. ${STEP}`) // rule: load-failure-has-one-full-stop
    expect(out).not.toContain('..')
  })

  it('drops a full stop followed by a space too', () => {
    expect(withNextStep('Load failed. ')).toBe(`Load failed. ${STEP}`)
  })

  it('gives the next step alone when the reason is empty after the strip', () => {
    expect(withNextStep('')).toBe(STEP)
    expect(withNextStep(' . ')).toBe(STEP)
  })
})
