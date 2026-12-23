import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EpisodeVideo } from './EpisodeVideo'
import { forgetPlaces, getPlace, rememberPlace } from './lectureVideo'

// The component by itself, as another page would use it: addresses in, no episode.
const A = { title: 'One', src: '/media/a.mp4', captions: '/media/a.vtt', poster: '/media/a.png', durationSeconds: 3 }
const B = { title: 'Two', src: '/media/b.mp4', captions: '/media/b.vtt', poster: '/media/b.png', durationSeconds: 3 }

// The component asks for nothing itself: the browser loads the video, the poster and the captions.
const asked = vi.fn(async () => new Response(null, { status: 404 }))
beforeEach(() => {
  forgetPlaces()
  asked.mockClear()
  vi.stubGlobal('fetch', asked)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const video = () => document.querySelector('video')
const status = () => within(screen.getByRole('figure')).getByRole('status')

describe('EpisodeVideo', () => {
  it('is the video with its captions track and its length, and no transcript', () => {
    const { container } = render(<EpisodeVideo {...A} />)
    expect(screen.getByRole('figure', { name: 'Video, 3 s' })).toContainElement(video())
    const track = video()!.querySelector('track')
    expect(track).toHaveAttribute('kind', 'captions')
    expect(track).toHaveAttribute('src', A.captions)
    expect(track).toHaveAttribute('default')
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull()
    expect(screen.queryByText(/transcript/i)).toBeNull()
    expect(container.querySelectorAll('h2, ol, li, time')).toHaveLength(0)
    expect(asked).not.toHaveBeenCalled()
  })

  it('starts afresh for another video: a failure does not carry over', () => {
    const { rerender } = render(<EpisodeVideo {...A} />)
    fireEvent.error(video()!)
    expect(video()).toBeNull()
    expect(status()).toHaveTextContent(/^This video cannot play right now\. The notes are below\.$/)
    rerender(<EpisodeVideo {...B} />)
    expect(video()).toHaveAttribute('src', B.src)
    expect(status()).toBeEmptyDOMElement()
  })

  it('starts afresh when only the captions change', () => {
    const { rerender } = render(<EpisodeVideo {...A} />)
    fireEvent.error(video()!)
    expect(video()).toBeNull()
    rerender(<EpisodeVideo {...A} captions={B.captions} />)
    expect(video()).toHaveAttribute('src', A.src)
  })

  it('moves focus to the line that says so when the video fails while it has focus', () => {
    render(<EpisodeVideo {...A} />)
    // A browser lets a video with controls take focus; jsdom needs telling.
    video()!.tabIndex = 0
    video()!.focus()
    expect(video()).toHaveFocus()
    fireEvent.error(video()!)
    expect(status()).toHaveFocus()
    expect(status()).toHaveAttribute('tabindex', '-1')
  })

  it('leaves focus where it is when the video fails without it', () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <EpisodeVideo {...A} />
      </>,
    )
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    fireEvent.error(video()!)
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('starts at the second last remembered for its video, once it knows its length, and at 0 for one not watched', () => {
    rememberPlace(A.src, 2) // within its 3 s
    const { unmount } = render(<EpisodeVideo {...A} />)
    expect(video()!.currentTime).toBe(0) // a browser ignores a time set before it has the length, so none is set on mount
    fireEvent.loadedMetadata(video()!)
    expect(video()!.currentTime).toBe(2) // rule: video-starts-at-its-place
    unmount()
    render(<EpisodeVideo {...B} />)
    fireEvent.loadedMetadata(video()!)
    expect(video()!.currentTime).toBe(0)
  })

  it('never starts past the end of the video it has the length of', () => {
    rememberPlace(A.src, 7) // left at 7 s on a video that is now 3 s long
    render(<EpisodeVideo {...A} />)
    Object.defineProperty(video()!, 'duration', { value: 3 })
    fireEvent.loadedMetadata(video()!)
    expect(video()!.currentTime).toBe(3)
  })

  it('remembers the second it had reached when it goes, and is paused there', () => {
    const { unmount } = render(<EpisodeVideo {...A} />)
    Object.defineProperty(video()!, 'readyState', { value: 1 }) // it has its length
    Object.defineProperty(video()!, 'paused', { value: false }) // it is playing
    const pause = vi.spyOn(video()!, 'pause').mockImplementation(() => {})
    video()!.currentTime = 2.5
    unmount()
    expect(pause).toHaveBeenCalledTimes(1) // rule: leaving-the-page-pauses-the-video
    expect(getPlace(A.src)).toBe(2.5) // rule: video-keeps-its-place
  })

  it('keeps no place for a video that never loaded', () => {
    rememberPlace(A.src, 7)
    const { unmount } = render(<EpisodeVideo {...A} />)
    unmount()
    expect(getPlace(A.src)).toBe(7) // rule: unloaded-video-keeps-the-old-place
  })
})
