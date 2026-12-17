import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EpisodeVideo } from './EpisodeVideo'

// The component by itself, as another page would use it: addresses in, no episode.
const A = { title: 'One', src: '/media/a.mp4', captions: '/media/a.vtt', poster: '/media/a.png', durationSeconds: 3 }
const B = { title: 'Two', src: '/media/b.mp4', captions: '/media/b.vtt', poster: '/media/b.png', durationSeconds: 3 }

// The component asks for nothing itself: the browser loads the video, the poster and the captions.
const asked = vi.fn(async () => new Response(null, { status: 404 }))
beforeEach(() => {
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
})
