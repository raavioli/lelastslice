// The seasons remote: a hand drawn TV remote over the map (plain HTML, so it
// is fully accessible). Channel n is season n of the open course.
import { useEffect, useRef, useState } from 'react'
import type { Season } from '../catalogue'
import { channelLabel, type RemoteAction } from './remoteState'

type Props = {
  course: string
  seasons: Season[]
  channel: number
  buffer: string
  guide: boolean
  switching: boolean
  // On a narrow map the remote folds to a small button (overlay.ts NARROW).
  folded?: boolean
  onAction: (a: RemoteAction) => void
}

const PAD = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]

export function Remote({ course, seasons, channel, buffer, guide, switching, folded = false, onAction }: Props) {
  const guideButton = useRef<HTMLButtonElement>(null)
  const firstPick = useRef<HTMLButtonElement>(null)
  const unfoldButton = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const [unfolded, setUnfolded] = useState(false)
  const shut = folded && !unfolded
  const wasShut = useRef(shut)
  useEffect(() => {
    if (guide) firstPick.current?.focus()
    else if (wasOpen.current) guideButton.current?.focus()
    wasOpen.current = guide
  }, [guide])
  useEffect(() => {
    if (shut && !wasShut.current) unfoldButton.current?.focus()
    wasShut.current = shut
  }, [shut])

  const title = seasons[channel - 1]?.title ?? ''
  if (shut) {
    return (
      <>
        <button ref={unfoldButton} type="button" className="remote-unfold" aria-expanded={false} aria-label={`Seasons remote: ${channelLabel(channel, title)}`} onClick={() => setUnfolded(true)}>
          CH {channel}
        </button>
        <span role="status" aria-label="Channel" aria-live="polite" className="sr-only">
          {channelLabel(channel, title)}
        </span>
      </>
    )
  }
  return (
    <>
      <div role="group" aria-label="Seasons remote" className="remote">
        {folded && (
          <button type="button" className="remote-fold" aria-label="Fold the remote" onClick={() => setUnfolded(false)}>
            x
          </button>
        )}
        <div className="remote-course">{course}</div>
        <div className={`remote-screen${switching ? ' switching' : ''}`}>
          <span role="status" aria-live="polite">
            {channelLabel(channel, title)}
          </span>
          {buffer && (
            <span className="remote-typed" aria-hidden="true">
              {buffer}-
            </span>
          )}
        </div>
        <div className="remote-rocker">
          <button type="button" aria-label="Channel up" onClick={() => onAction({ type: 'up' })}>
            CH +
          </button>
          <button type="button" aria-label="Channel down" onClick={() => onAction({ type: 'down' })}>
            CH -
          </button>
        </div>
        <div className="remote-pad">
          {PAD.map((d) => (
            <button key={d} type="button" onClick={() => onAction({ type: 'digit', d })}>
              {d}
            </button>
          ))}
          <button type="button" className="ok" onClick={() => onAction({ type: 'ok' })}>
            OK
          </button>
        </div>
        <button ref={guideButton} type="button" className="remote-guide" aria-expanded={guide} onClick={() => onAction({ type: 'guide', open: !guide })}>
          Guide
        </button>
      </div>
      {guide && (
        <div role="dialog" aria-label="Program guide" className="guide">
          <h2>Program guide: {course}</h2>
          <ul>
            {seasons.map((s, i) => (
              <li key={s.slug}>
                <button
                  ref={i === 0 ? firstPick : undefined}
                  type="button"
                  aria-current={i + 1 === channel ? 'true' : undefined}
                  onClick={() => onAction({ type: 'set', channel: i + 1 })}
                >
                  {`CH ${i + 1}: ${s.title}, ${s.episodes.length} episodes`}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="guide-close" onClick={() => onAction({ type: 'guide', open: false })}>
            Close
          </button>
        </div>
      )}
    </>
  )
}
