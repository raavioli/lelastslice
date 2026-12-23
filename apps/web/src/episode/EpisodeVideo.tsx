// An episode's video (docs/specs/episode-pages.md, "Video first lecture"):
// the browser's own player, captions on by default, and its length under it.
// It takes addresses, not an episode, so any page can show a video with it.
import { useEffect, useId, useRef, useState } from 'react'
import { getPlace, rememberPlace } from './lectureVideo'
import { videoLength } from './vtt'
import './episode-video.css'

export type EpisodeVideoProps = {
  /** What the video is of, for its accessible name: "Video: <title>". */
  title: string
  /** The address of the MP4. */
  src: string
  /** The address of the WebVTT captions, which the browser reads and shows on the video. */
  captions: string
  /** The address of the still shown before the video plays. */
  poster: string
  durationSeconds: number
}

/**
 * The video, never playing by itself, with its length under it. A video that cannot play gives way to a line that
 * says so; the length stays. Nothing here records progress: watching to the end marks nothing done.
 */
export function EpisodeVideo(props: EpisodeVideoProps) {
  // Another video, or other captions, is a fresh player: no failure carries over.
  return <Player key={`${props.src}\n${props.captions}`} {...props} />
}

function Player({ title, src, captions, poster, durationSeconds }: EpisodeVideoProps) {
  const id = useId()
  const player = useRef<HTMLVideoElement>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const [failed, setFailed] = useState(false)
  // A video that fails while it has focus goes, and focus would fall out of the window with it: the line that
  // says so takes it.
  const hadFocus = useRef(false)
  const onError = () => {
    hadFocus.current = document.activeElement === player.current
    setFailed(true)
  }
  useEffect(() => {
    if (failed && hadFocus.current) said.current?.focus()
  }, [failed])

  // Leaving the page stops the sound with the picture, and the second it had reached is kept: the same video drawn
  // again (in another window, or when the lecture changes mode) starts there, paused.
  useEffect(() => {
    const v = player.current
    return () => {
      if (!v) return
      if (!v.paused) v.pause()
      // Only a video that has its length knows its second: one that never loaded (or a mount that React tries out and
      // undoes at once) would write 0 over the place it was meant to start from.
      if (v.readyState >= HTMLMediaElement.HAVE_METADATA) rememberPlace(src, v.currentTime) // rule: video-keeps-its-place
    }
  }, [src])
  // Once the video knows its length it can be moved to the second it was left at.
  const onMetadata = () => {
    const v = player.current
    const at = getPlace(src)
    if (v && at > 0 && v.currentTime === 0) v.currentTime = Math.min(at, v.duration > 0 ? v.duration : at) // rule: video-starts-at-its-place
  }

  return (
    <div className="episode-video no-print">
      <figure className="video-frame" aria-labelledby={`${id}-length`}>
        {!failed && (
          <video ref={player} aria-label={`Video: ${title}`} src={src} poster={poster} controls preload="metadata" playsInline onLoadedMetadata={onMetadata} onError={onError}>
            <track kind="captions" srcLang="en" label="English" src={captions} default />
          </video>
        )}
        <p ref={said} tabIndex={-1} role="status" className={failed ? 'video-failed' : undefined}>
          {failed ? 'This video cannot play right now. The notes are below.' : ''}
        </p>
        <figcaption id={`${id}-length`}>{videoLength(durationSeconds)}</figcaption>
      </figure>
    </div>
  )
}
