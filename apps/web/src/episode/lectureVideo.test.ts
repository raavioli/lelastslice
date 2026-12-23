import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetPlaces, getPlace, publishedVideo, publishVideo, rememberPlace, requestWatch, subscribeVideo, takeWatch, watchPending } from './lectureVideo'

const V = { course: 'math-101', episode: 'vectors', title: 'Vectors', durationSeconds: 392.7 }

beforeEach(() => {
  publishVideo(null)
  forgetPlaces()
  takeWatch()
})

describe('the lecture video the Roadmap shows', () => {
  it('is nothing until an episode publishes one, and nothing again when it takes it back', () => {
    expect(publishedVideo()).toBeNull()
    publishVideo(V)
    expect(publishedVideo()).toEqual(V)
    publishVideo(null)
    expect(publishedVideo()).toBeNull()
  })

  it('tells its readers once per change, never for the same value twice', () => {
    const heard = vi.fn()
    const off = subscribeVideo(heard)
    publishVideo(V)
    publishVideo({ ...V }) // rule: same-video-is-not-set-twice
    expect(heard).toHaveBeenCalledTimes(1)
    publishVideo({ ...V, episode: 'matrices' })
    expect(heard).toHaveBeenCalledTimes(2)
    publishVideo(null)
    publishVideo(null)
    expect(heard).toHaveBeenCalledTimes(3)
    off()
    publishVideo(V)
    expect(heard).toHaveBeenCalledTimes(3)
  })

  it('keeps the last second of each video by its address', () => {
    expect(getPlace('/a')).toBe(0)
    rememberPlace('/a', 12.5)
    rememberPlace('/b', 3)
    expect(getPlace('/a')).toBe(12.5)
    expect(getPlace('/b')).toBe(3)
    rememberPlace('/a', Number.NaN)
    expect(getPlace('/a')).toBe(12.5) // a time that is no number is not kept
  })

  it('drops a pending watch request when one episode replaces another directly, with no null between (LLS-167 review)', () => {
    publishVideo(V)
    requestWatch()
    publishVideo({ ...V, episode: 'matrices' }) // rule: watch-request-ends-with-its-episode
    expect(watchPending()).toBe(false)
    publishVideo({ ...V, episode: 'matrices', course: 'other' })
    requestWatch()
    publishVideo({ ...V, episode: 'matrices', course: 'other', title: 'Retitled' }) // the same episode with another title keeps it
    expect(watchPending()).toBe(true)
  })

  it('drops a pending watch request when the same episode slug comes from another course', () => {
    publishVideo(V)
    requestWatch()
    publishVideo({ ...V, course: 'other' }) // two courses can share a slug: the request was for the first course's episode
    expect(watchPending()).toBe(false)
  })

  it('holds one request to watch, taken once', () => {
    expect(takeWatch()).toBe(false)
    requestWatch()
    expect(takeWatch()).toBe(true)
    expect(takeWatch()).toBe(false)
  })

  it('drops a request to watch when the video is taken back', () => {
    publishVideo(V)
    requestWatch()
    publishVideo(null)
    expect(takeWatch()).toBe(false)
  })
})
