// An episode's video with its transcript (docs/specs/episode-pages.md,
// "Video first lecture"): the browser's own player, captions on by default,
// and under it the same captions written out. It takes addresses, not an
// episode, so any page can show a video with it.
import { useEffect, useId, useRef, useState } from 'react'
import { clock, parseVtt, videoLength, type Cue } from './vtt'

/** The cues of the captions file at `url`; 'failed' when it is missing or is not WebVTT. */
function useCues(url: string): Cue[] | 'loading' | 'failed' {
  const [cues, setCues] = useState<Cue[] | 'loading' | 'failed'>('loading')
  useEffect(() => {
    const ac = new AbortController()
    setCues('loading')
    fetch(url, { signal: ac.signal })
      .then(async (res) => (res.ok ? parseVtt(await res.text()) : null))
      .then(
        (read) => !ac.signal.aborted && setCues(read ?? 'failed'),
        () => !ac.signal.aborted && setCues('failed'),
      )
    return () => ac.abort()
  }, [url])
  return cues
}

export type EpisodeVideoProps = {
  /** What the video is of, for its accessible name: "Video: <title>". */
  title: string
  /** The address of the MP4. */
  src: string
  /** The address of the WebVTT captions, which the transcript is read from too. */
  captions: string
  /** The address of the still shown before the video plays. */
  poster: string
  durationSeconds: number
}

/**
 * The video, never playing by itself, then its transcript. A video that cannot play gives way to a line that
 * says so; the transcript stays. Nothing here records progress: watching to the end marks nothing done.
 */
export function EpisodeVideo(props: EpisodeVideoProps) {
  // Another video, or other captions, is a fresh player: no failure and no marked cue carries over.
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
  const [active, setActive] = useState(-1)
  const cues = useCues(captions)

  // Leaving the page stops the sound with the picture.
  useEffect(() => {
    const v = player.current
    return () => {
      if (v && !v.paused) v.pause()
    }
  }, [])

  // The cue being spoken, if any: the transcript marks it. Setting the same cue again redraws nothing.
  const onTime = () => {
    const t = player.current?.currentTime
    if (t !== undefined && Array.isArray(cues)) setActive(cues.findIndex((c) => c.start <= t && t < c.end))
  }

  return (
    <div className="episode-video">
      <figure className="video-frame no-print" aria-labelledby={`${id}-length`}>
        {!failed && (
          <video ref={player} aria-label={`Video: ${title}`} src={src} poster={poster} controls preload="metadata" playsInline onTimeUpdate={onTime} onError={onError}>
            <track kind="captions" srcLang="en" label="English" src={captions} default />
          </video>
        )}
        <p ref={said} tabIndex={-1} role="status" className={failed ? 'video-failed' : undefined}>
          {failed ? 'This video cannot play right now. The transcript and the notes are below.' : ''}
        </p>
        <figcaption id={`${id}-length`}>{videoLength(durationSeconds)}</figcaption>
      </figure>
      <section className="transcript" aria-labelledby={`${id}-transcript`}>
        <h2 id={`${id}-transcript`}>Transcript</h2>
        {cues === 'loading' ? (
          <p className="transcript-note">Loading the transcript.</p>
        ) : cues === 'failed' ? (
          <p className="transcript-note">The transcript could not load.</p>
        ) : cues.length === 0 ? (
          <p className="transcript-note">This video has no words to write out.</p>
        ) : (
          // The transcript scrolls in its own box, which takes focus so a keyboard can scroll it.
          <div className="transcript-cues" tabIndex={0} role="group" aria-label="Transcript text">
            <ol>
              {cues.map((c, i) => (
                <li key={i} aria-current={i === active ? 'true' : undefined}>
                  <time dateTime={`PT${c.start.toFixed(3)}S`}>{clock(c.start)}</time>
                  <span>{c.text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  )
}
