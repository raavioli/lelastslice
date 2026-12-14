import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EpisodeVideo } from './EpisodeVideo'

// The component by itself, as another page would use it: addresses in, no episode.
const VTT = 'WEBVTT\n\n00:00:01.118 --> 00:00:02.000\nFirst words\n\n00:00:02.000 --> 00:00:03.000\nSecond words\n'
const A = { title: 'One', src: '/media/a.mp4', captions: '/media/a.vtt', poster: '/media/a.png', durationSeconds: 3 }
const B = { title: 'Two', src: '/media/b.mp4', captions: '/media/b.vtt', poster: '/media/b.png', durationSeconds: 3 }

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(VTT, { status: 200 })))
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const video = () => document.querySelector('video')
const lines = () => within(screen.getByRole('region', { name: 'Transcript' })).findAllByRole('listitem')
const status = () => within(screen.getByRole('figure')).getByRole('status')

describe('EpisodeVideo', () => {
  it('writes each cue time as a valid duration, to the thousandth', async () => {
    render(<EpisodeVideo {...A} />)
    const times = (await lines()).map((li) => li.querySelector('time')!.getAttribute('datetime'))
    expect(times).toEqual(['PT1.118S', 'PT2.000S'])
  })

  it('starts afresh for another video: a failure and the marked cue do not carry over', async () => {
    const { rerender } = render(<EpisodeVideo {...A} />)
    await lines()
    Object.defineProperty(video(), 'currentTime', { value: 2.5, configurable: true })
    fireEvent.timeUpdate(video()!)
    expect((await lines())[1]).toHaveAttribute('aria-current', 'true')
    fireEvent.error(video()!)
    expect(video()).toBeNull()
    expect(status()).toHaveTextContent(/cannot play/)
    rerender(<EpisodeVideo {...B} />)
    expect(video()).toHaveAttribute('src', B.src)
    expect(status()).toBeEmptyDOMElement()
    expect((await lines()).filter((li) => li.hasAttribute('aria-current'))).toEqual([])
  })

  it('starts afresh when only the captions change', async () => {
    const { rerender } = render(<EpisodeVideo {...A} />)
    await lines()
    fireEvent.error(video()!)
    expect(video()).toBeNull()
    rerender(<EpisodeVideo {...A} captions={B.captions} />)
    expect(video()).toHaveAttribute('src', A.src)
  })

  it('moves focus to the line that says so when the video fails while it has focus', async () => {
    render(<EpisodeVideo {...A} />)
    await lines()
    // A browser lets a video with controls take focus; jsdom needs telling.
    video()!.tabIndex = 0
    video()!.focus()
    expect(video()).toHaveFocus()
    fireEvent.error(video()!)
    expect(status()).toHaveFocus()
    expect(status()).toHaveAttribute('tabindex', '-1')
  })

  it('leaves focus where it is when the video fails without it', async () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <EpisodeVideo {...A} />
      </>,
    )
    await lines()
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    fireEvent.error(video()!)
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })
})
