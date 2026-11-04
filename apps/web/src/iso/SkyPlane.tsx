import { useEffect, useRef, useState } from 'react'
import { TAGLINES } from '../tagline'
import { hash3 } from './jitter'

// Sky advertising: now and then a small plane tows a banner across the map.
// One pass every 45 s keeps it a pleasant surprise rather than a screensaver;
// 12 s is slow enough to read a line of eight words, fast enough not to nag.
// The first pass comes after 6 s so a visitor who looks around sees it once.
export const FIRST_PASS_MS = 6000
export const PASS_MS = 12000
export const CYCLE_MS = 45000
const TICK_MS = 250

// Decorative only (the lines are in the footer): React renders on a pass
// start and a pass end, never per frame; CSS moves the plane.

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

// A hand drawn polygon: each edge is split and nudged once, here, so painting
// costs nothing. Deterministic, so the picture is the same every pass.
function wobble(points: [number, number][], seed: number, closed = true, amp = 1.6): string {
  const out: string[] = []
  const pts = closed ? [...points, points[0]!] : points
  pts.forEach(([x, y], i) => {
    if (i === 0) {
      out.push(`M${x.toFixed(1)} ${y.toFixed(1)}`)
      return
    }
    const [px, py] = pts[i - 1]!
    const n = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 22))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const j = k === n ? 0.3 : 1
      const dx = (hash3(seed, i, k) * 2 - 1) * amp * j
      const dy = (hash3(seed, i, k + 50) * 2 - 1) * amp * j
      out.push(`L${(px + (x - px) * t + dx).toFixed(1)} ${(py + (y - py) * t + dy).toFixed(1)}`)
    }
  })
  return out.join('')
}

const BANNER = wobble([[10, 36], [270, 36], [270, 100], [10, 100], [28, 68]], 1)
// Side view of a small high wing tow plane, facing right.
const BODY = wobble([[314, 66], [332, 56], [370, 50], [418, 48], [440, 52], [452, 60], [456, 70], [450, 80], [436, 86], [390, 88], [346, 80]], 2, true, 1.2)
const FIN = wobble([[316, 66], [308, 36], [326, 34], [342, 56]], 3)
const STAB = wobble([[312, 70], [296, 76], [326, 77], [342, 71]], 4, true, 1)
const WING = wobble([[364, 40], [352, 26], [404, 26], [420, 40]], 5)
const STRUTS = wobble([[376, 50], [372, 40]], 6, false, 0.6) + wobble([[404, 50], [408, 40]], 10, false, 0.6)
const WINDOW = wobble([[398, 54], [416, 54], [418, 66], [398, 66]], 7, true, 0.8)
const GEAR = wobble([[386, 88], [398, 104]], 8, false, 0.8) + wobble([[412, 87], [398, 104]], 11, false, 0.8)
const ROPE = wobble([[270, 68], [292, 72], [312, 69]], 9, false, 1)

// Split a line over two rows at the space nearest its middle.
export function twoRows(s: string): [string, string] {
  const mid = s.length / 2
  let best = -1
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i
  return best < 0 ? [s, ''] : [s.slice(0, best), s.slice(best + 1)]
}

function Plane({ line }: { line: string }) {
  const [a, b] = twoRows(line)
  return (
    <svg viewBox="0 0 480 130" width="100%" className="sky-art" focusable="false">
      <g strokeLinejoin="round" strokeLinecap="round" fill="none" stroke="var(--ink)" strokeWidth="3">
        <path d={ROPE} />
        <path d={BANNER} fill="var(--paper-light)" />
        <path d={STAB} fill="var(--cheese)" />
        <path d={FIN} fill="var(--tomato)" />
        <path d={BODY} fill="var(--tomato)" />
        <path d={WINDOW} fill="var(--basil-tint)" strokeWidth="2" />
        <path d={GEAR} strokeWidth="2.5" />
        <circle cx="398" cy="106" r="6" fill="var(--ink)" />
        <circle cx="328" cy="82" r="3" fill="var(--ink)" />
        <path d={STRUTS} strokeWidth="2.5" />
        <path d={WING} fill="var(--cheese)" />
        <ellipse cx="462" cy="69" rx="4" ry="19" fill="var(--ink)" fillOpacity="0.14" strokeWidth="1.5" />
        <path d="M458 69 L466 52 M458 69 L466 86" strokeWidth="2.5" className="sky-prop" />
        <circle cx="457" cy="69" r="4" fill="var(--cheese)" strokeWidth="2.5" />
      </g>
      <g data-testid="sky-banner" className="sky-text" textAnchor="middle" fill="var(--ink)">
        <text x="146" y={b ? 62 : 74} fontSize="25">{b ? `${a} ` : a}</text>
        {b && <text x="146" y="90" fontSize="25">{b}</text>}
      </g>
    </svg>
  )
}

export function SkyPlane() {
  const [reduced, setReduced] = useState(reducedMotion)
  const [pass, setPass] = useState<number | null>(null)
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  useEffect(() => {
    if (reduced) {
      setPass(null)
      return
    }
    // Time counts only while the tab is visible, so a hidden tab does not burn
    // passes nobody sees. A coarse tick; the motion itself is CSS.
    let t = 0
    let next = FIRST_PASS_MS
    let end = 0
    let flying = false
    let count = 0
    const id = setInterval(() => {
      if (document.hidden) return
      t += TICK_MS
      if (!flying && t >= next) {
        flying = true
        end = t + PASS_MS
        next = t + CYCLE_MS
        setPass(count++)
      } else if (flying && t >= end) {
        flying = false
        setPass(null)
      }
    }, TICK_MS)
    // CSS animations run on the wall clock; hold them with the tab.
    const sync = () => layer.current?.setAttribute('data-paused', String(document.hidden))
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [reduced])

  // No plane at all under reduced motion: the lines are already in the footer,
  // and a still banner parked over the map would only cover it.
  if (reduced) return null
  const line = pass === null ? null : TAGLINES[pass % TAGLINES.length]!
  return (
    <div ref={layer} className="sky-layer" data-testid="sky-layer" aria-hidden="true" style={{ pointerEvents: 'none' }}>
      {line !== null && (
        <div key={pass} className="sky-plane">
          <Plane line={line} />
        </div>
      )}
    </div>
  )
}
