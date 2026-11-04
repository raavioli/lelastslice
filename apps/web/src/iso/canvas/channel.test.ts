import { describe, expect, it } from 'vitest'
import { CHANNEL_MS, channelAlpha } from './channel'

// The SVG animation: ch-in 380ms steps(5) both, keyframes 0:0, 40%:0.8, 60%:0.2, 100%:1.
describe('channelAlpha', () => {
  it('starts dark and ends fully shown', () => {
    expect(CHANNEL_MS).toBe(380)
    expect(channelAlpha(0)).toBe(0)
    expect(channelAlpha(CHANNEL_MS)).toBe(1)
    expect(channelAlpha(CHANNEL_MS + 500)).toBe(1)
  })

  it('steps in fifths inside each keyframe interval, like steps(5)', () => {
    // First interval 0..40% (0..152 ms) climbs 0 -> 0.8 in steps of 0.16.
    expect(channelAlpha(10)).toBeCloseTo(0)
    expect(channelAlpha(31)).toBeCloseTo(0.16)
    expect(channelAlpha(100)).toBeCloseTo(0.48)
    // Second interval 40..60% falls 0.8 -> 0.2 in steps of 0.12.
    expect(channelAlpha(160)).toBeCloseTo(0.8)
    expect(channelAlpha(200)).toBeCloseTo(0.44)
    // Last interval 60..100% rises 0.2 -> 1.
    expect(channelAlpha(300)).toBeCloseTo(0.52)
  })
})
