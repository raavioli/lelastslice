import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The player's own rules live in one stylesheet, imported by EpisodeVideo.tsx, so the Episode window and the Roadmap panel
// cannot drift (LLS-167 review). The two places that hold it differently say only what differs.
const read = (...p: string[]) => readFileSync(join(import.meta.dirname, ...p), 'utf8')
const shared = read('episode-video.css')
const STATUS_ATTR = /\[role=['"]status['"]\]/
const SHARED_PARTS = ['aspect-ratio: 16 / 9', 'box-shadow: var(--shadow-paper)', 'outline: var(--focus-ring)', '.video-failed', 'var(--tomato-tint)'] // rule: player-rules-in-one-sheet

describe('the player stylesheet', () => {
  it('holds the frame, the focus ring and the failure line', () => {
    for (const part of SHARED_PARTS) expect(shared, part).toContain(part)
  })

  it.each([
    ['episode.css', read('episode.css')],
    ['roadmap-video.css', read('..', 'windows', 'roadmap-video.css')],
  ])('is not copied into %s', (_name, css) => {
    for (const part of ['.video-frame video', 'aspect-ratio: 16 / 9', '.video-failed']) expect(css, part).not.toContain(part)
    expect(css).not.toMatch(STATUS_ATTR)
  })

  it('sees the status selector with either quote (negative control)', () => {
    expect(STATUS_ATTR.test("a[role='status'] {}")).toBe(true)
    expect(STATUS_ATTR.test('a[role="status"] {}')).toBe(true)
    expect(STATUS_ATTR.test('a[role=other] {}')).toBe(false)
  })

  it('is imported by the player itself', () => {
    expect(read('EpisodeVideo.tsx')).toContain("import './episode-video.css'")
  })
})
