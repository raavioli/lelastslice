// The channel switch flicker, the SVG renderer's CSS animation as a function:
// ch-in 380ms steps(5) both, keyframes 0: 0, 40%: 0.8, 60%: 0.2, 100%: 1.
// steps(5) applies inside each keyframe interval and jumps at the end of a step.
export const CHANNEL_MS = 380
const KEYS: [number, number][] = [
  [0, 0],
  [0.4, 0.8],
  [0.6, 0.2],
  [1, 1],
]

export function channelAlpha(elapsedMs: number): number {
  const p = Math.max(0, Math.min(1, elapsedMs / CHANNEL_MS))
  if (p >= 1) return 1
  for (let i = 1; i < KEYS.length; i++) {
    const [p1, v1] = KEYS[i]!
    if (p <= p1) {
      const [p0, v0] = KEYS[i - 1]!
      const u = (p - p0) / (p1 - p0)
      return v0 + (v1 - v0) * (Math.floor(u * 5) / 5)
    }
  }
  return 1
}
