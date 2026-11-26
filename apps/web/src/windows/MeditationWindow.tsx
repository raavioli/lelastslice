// The Meditation Room: a guided breath. Time is counted from the clock, not
// from ticks: the session keeps the milliseconds it has run, and one timeout at
// a time is set for the next whole second, so React renders at most once a
// second (a phase word or a countdown number), never per animation frame. The
// circle is moved by one CSS animation per phase, started part way through with
// a negative delay after any pause, so pause, resume, minimise and a reduced
// motion change all stay in step. Nothing is stored or sent anywhere.
import { useEffect, useRef, useState } from 'react'
import { Button } from '../design'

// 4 s in, 4 s hold, 6 s out: a 14 s breath, about four breaths a minute. A
// longer out breath than in breath is what settles the body; the hold is
// short enough to stay comfortable for a beginner.
export const PHASES = [
  { key: 'in', word: 'Breathe in', secs: 4 },
  { key: 'hold', word: 'Hold', secs: 4 },
  { key: 'out', word: 'Breathe out', secs: 6 },
] as const
const MS = 1000
const CYCLE_MS = PHASES.reduce((n, p) => n + p.secs, 0) * MS
export const LENGTHS = [1, 3, 5] as const
export const IDLE_MESSAGE = 'Choose a length, then press Start.'
export const DONE_MESSAGE = 'Done. Take that calm with you.'
export const STOPPED_MESSAGE = 'Stopped. Start again whenever you like.'

type Status = 'idle' | 'running' | 'done' | 'stopped'
// What is on screen: which phase (counting from the start), the whole seconds left in it, which run of the clock
// it is in, and how far into the phase the circle's animation started (a negative delay, in ms).
type Snap = { step: number; left: number; seg: number; delay: number }

// Where a session is, given the milliseconds it has run.
function at(ms: number) {
  const cycles = Math.floor(ms / CYCLE_MS)
  let pos = ms - cycles * CYCLE_MS
  for (const [i, p] of PHASES.entries()) {
    const len = p.secs * MS
    if (pos < len) return { step: cycles * PHASES.length + i, inPhase: pos, left: Math.ceil((len - pos) / MS) }
    pos -= len
  }
  throw new Error('unreachable')
}

const reducedQuery = '(prefers-reduced-motion: reduce)'
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.(reducedQuery).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(reducedQuery)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

// held: the window is out of sight (minimised, or behind another sheet on a phone); the session waits like it does for a hidden tab.
// isBehind: asked when a session starts or ends, it says whether another window is in front of this one at that
// moment. On a desktop the session runs on there, but it moves no focus.
export function MeditationWindow({ held = false, isBehind }: { held?: boolean; isBehind?: () => boolean }) {
  const reduced = useReducedMotion()
  const [minutes, setMinutes] = useState<number>(3)
  const [status, setStatus] = useState<Status>('idle')
  const [snap, setSnap] = useState<Snap | null>(null)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  // done: ms run before the current stretch; since: when the current stretch began (null while waiting).
  const clock = useRef<{ done: number; since: number | null; seg: number }>({ done: 0, since: null, seg: 0 })
  const root = useRef<HTMLDivElement>(null)
  const total = minutes * 60 * MS
  const active = status === 'running'
  const halted = active && (held || tabHidden)

  // The one timer: a single timeout, aimed at the next whole second, only while the session runs in sight.
  useEffect(() => {
    if (status !== 'running' || held || tabHidden) return
    const c = clock.current
    const began = performance.now()
    c.since = began
    const seg = ++c.seg
    let id: ReturnType<typeof setTimeout> | undefined
    const step = () => {
      const e = c.done + performance.now() - began
      if (e >= total) {
        setStatus('done')
        return
      }
      const s = at(e)
      setSnap((p) => (p && p.seg === seg && p.step === s.step ? (p.left === s.left ? p : { ...p, left: s.left }) : { step: s.step, left: s.left, seg, delay: -Math.round(s.inPhase) }))
      id = setTimeout(step, Math.max(1, Math.ceil(MS - (e % MS))))
    }
    step()
    return () => {
      clearTimeout(id)
      c.done += performance.now() - began
      c.since = null
    }
  }, [status, total, held, tabHidden, reduced])

  // A hidden tab holds the session (the timeout is cleared, the animation is paused); a visible one carries on.
  useEffect(() => {
    const sync = () => setTabHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  // The button that was just pressed disables itself, so focus moves to the one that is now live, unless the user is elsewhere.
  // Behind another window the user is elsewhere even with focus on the page: focus here would bring this window
  // to the front and rewrite the address with no action from them (docs/specs/episode-pages.md, "Windows over the campus", Keys).
  // This runs a moment after the change is drawn, and a key can change the front window in between (F6 just as a
  // session ends), with no new drawing of this room before it runs. So it asks which window is in front now; what
  // was true when the room was last drawn can be stale.
  const lastStatus = useRef(status)
  const behindNow = useRef(isBehind)
  behindNow.current = isBehind
  useEffect(() => {
    if (lastStatus.current === status) return
    lastStatus.current = status
    if (behindNow.current?.()) return // rule: no-script-focus-behind
    const el = document.activeElement
    if (el && el !== document.body && !root.current?.contains(el)) return
    root.current?.querySelector<HTMLButtonElement>(`[data-role="${status === 'running' ? 'stop' : 'start'}"]`)?.focus()
  }, [status])

  const start = () => {
    if (status === 'running') return
    clock.current.done = 0
    setSnap(null)
    setStatus('running')
  }
  const stop = () => setStatus('stopped')

  const now = active && snap ? { ...snap, phase: PHASES[snap.step % PHASES.length]! } : null
  const said = now ? now.phase.word : status === 'done' ? DONE_MESSAGE : status === 'stopped' ? STOPPED_MESSAGE : IDLE_MESSAGE

  return (
    <div className="breath" ref={root}>
      <fieldset className="breath-length" disabled={active}>
        <legend>Session length</legend>
        {LENGTHS.map((m) => (
          <label key={m}>
            <input type="radio" name="breath-length" value={m} checked={minutes === m} onChange={() => setMinutes(m)} />
            {m === 1 ? '1 minute' : `${m} minutes`}
          </label>
        ))}
      </fieldset>
      <div className="breath-stage">
        {!reduced && (
          <div
            key={now ? `${now.step}:${now.seg}` : 'rest'}
            className="breath-circle"
            data-testid="breath-circle"
            data-phase={now?.phase.key ?? 'rest'}
            data-paused={String(halted)}
            style={now ? { animationDuration: `${now.phase.secs}s`, animationDelay: `${now.delay}ms` } : undefined}
            aria-hidden="true"
          />
        )}
        {reduced && now && (
          <p className="breath-count" data-testid="breath-count" aria-hidden="true">
            {now.left}
          </p>
        )}
      </div>
      {halted && (
        <p className="breath-paused" data-testid="breath-paused">
          Paused
        </p>
      )}
      <p className="breath-phase" role="status" aria-live="polite">
        {said}
      </p>
      <div className="breath-buttons">
        <Button primary data-role="start" onClick={start} disabled={active}>
          Start
        </Button>
        <Button data-role="stop" onClick={stop} disabled={!active}>
          Stop
        </Button>
      </div>
    </div>
  )
}
