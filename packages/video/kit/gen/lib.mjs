// Drawing helpers for the Le Last Slice illustration kit. Every shape is a
// path whose points are nudged by a seeded random, so the wobble is baked
// into the geometry and the same seed always gives the same drawing.

export const C = {
  // Design tokens (apps/web/src/design/tokens.css)
  paper: '#F8F0DF', paperLight: '#FAF6EF', ink: '#2B2B2B', inkSoft: '#5A5650',
  tomato: '#C4472F', cheese: '#F2CF5B', basil: '#3E7C4F', olive: '#7A7F3A', dough: '#E8C07D',
  tomatoTint: '#F3D3C9', basilTint: '#D3E4D6', doughTint: '#F4E2BD',
  // Kit shades, all taken from the existing brand illustrations
  white: '#FFFDF8', crust: '#C98B3E', wood: '#D9B577', steel: '#DCD5C6', steelDark: '#BFB5A2',
  blush: '#E07A62', brick: '#D9684C', dome: '#E3AE85', board: '#34393B', soot: '#3A2A24',
  leaf: '#5E9364', cream: '#E9E2D3', cheeseDeep: '#E9C46A', cheeseHole: '#D9A35A',
  // Skin tones for the people in the cast, light to deep
  skin1: '#F2CDB0', skin2: '#E0B088', skin3: '#C68A5C', skin4: '#A86B43', skin5: '#7A4A2E',
}

export const W = { out: 5, mid: 3, fine: 2 }

let state = 1
export function seed(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  state = h >>> 0
}
function rnd() {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const J = (a) => (rnd() * 2 - 1) * a
export const f = (n) => String(Math.round(n * 10) / 10)
const pt = (p) => `${f(p[0])} ${f(p[1])}`

/** A closed smooth path through points (Catmull-Rom as cubic Beziers). */
export function crClosed(pts) {
  const n = pts.length
  let d = `M${pt(pts[0])}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    d += `C${pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${pt(p2)}`
  }
  return d + 'Z'
}

/** An open smooth path through points, each nudged by up to j. */
export function curve(pts, j = 0.8) {
  const q = pts.map((p) => [p[0] + J(j), p[1] + J(j)])
  const n = q.length
  let d = `M${pt(q[0])}`
  for (let i = 0; i < n - 1; i++) {
    const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(n - 1, i + 2)]
    d += `C${pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${pt(p2)}`
  }
  return d
}

/** An ellipse drawn by hand: points round it, each pushed in or out a little. */
export function blob(cx, cy, rx, ry, o = {}) {
  const n = o.n ?? Math.max(8, Math.min(18, Math.round((rx + ry) / 9)))
  const j = o.j ?? Math.min(1.8, 0.035 * Math.min(rx, ry) + 0.4)
  const rot = ((o.rot ?? 0) * Math.PI) / 180
  const start = rnd() * Math.PI * 2
  const pts = []
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2
    const k = 1 + J(j) / Math.min(rx, ry)
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)])
  }
  return crClosed(pts)
}

/** Straight sides drawn by hand: each side bows a little, corners stay put. */
export function poly(pts, closed = true, bow) {
  const q = pts.map((p) => [p[0] + J(0.6), p[1] + J(0.6)])
  let d = `M${pt(q[0])}`
  const n = closed ? q.length : q.length - 1
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % q.length]
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    const k = bow ?? Math.min(1.8, len * 0.02)
    const b1 = J(k), b2 = J(k)
    d += `C${pt([a[0] + dx / 3 + nx * b1, a[1] + dy / 3 + ny * b1])} ${pt([a[0] + (2 * dx) / 3 + nx * b2, a[1] + (2 * dy) / 3 + ny * b2])} ${pt(b)}`
  }
  return closed ? d + 'Z' : d
}

/** A rounded rectangle drawn by hand. */
export function rr(x, y, w, h, r, bow) {
  r = Math.min(r, w / 2, h / 2)
  const j = () => J(0.6)
  const seg = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1
    const nx = -dy / len, ny = dx / len
    const k = bow ?? Math.min(1.6, len * 0.015)
    const b1 = J(k), b2 = J(k)
    return `C${pt([a[0] + dx / 3 + nx * b1, a[1] + dy / 3 + ny * b1])} ${pt([a[0] + (2 * dx) / 3 + nx * b2, a[1] + (2 * dy) / 3 + ny * b2])} ${pt(b)}`
  }
  const P = [
    [x + r + j(), y + j()], [x + w - r + j(), y + j()], [x + w + j(), y + r + j()], [x + w + j(), y + h - r + j()],
    [x + w - r + j(), y + h + j()], [x + r + j(), y + h + j()], [x + j(), y + h - r + j()], [x + j(), y + r + j()],
  ]
  const K = [[x + w, y], [x + w, y + h], [x, y + h], [x, y]]
  let d = `M${pt(P[0])}`
  for (let i = 0; i < 4; i++) {
    d += seg(P[2 * i], P[2 * i + 1])
    d += `Q${pt(K[i])} ${pt(P[(2 * i + 2) % 8])}`
  }
  return d + 'Z'
}

/** A leaf from its base, pointing at angle deg (0 is right, 90 is down). */
export function leaf(x, y, len, wid, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  const T = (u, v) => [x + u * c - v * s, y + u * s + v * c]
  return crClosed([T(0, 0), T(len * 0.3, -wid * 0.48 + J(1)), T(len * 0.7, -wid * 0.36 + J(1)), T(len, 0), T(len * 0.7, wid * 0.36 + J(1)), T(len * 0.3, wid * 0.48 + J(1))])
}

/** Attributes: f fill, s stroke (null for none), w width, op opacity. */
function attrs(o = {}) {
  let a = ''
  if (o.f !== undefined) a += ` fill="${o.f}"`
  if (o.s === null) a += ' stroke="none"'
  else if (o.s !== undefined) a += ` stroke="${o.s}"`
  if (o.w !== undefined) a += ` stroke-width="${o.w}"`
  if (o.op !== undefined) a += ` opacity="${o.op}"`
  if (o.x) a += ` ${o.x}`
  return a
}
export const P = (d, o) => `<path d="${d}"${attrs(o)}/>`

/** A limb or pipe: an ink line with a coloured line on top, so it reads outlined. */
export function tube(pts, inner, color, o = {}) {
  const d = curve(pts, o.j ?? 0.6)
  return P(d, { s: C.ink, w: inner + 2 * (o.out ?? W.out) }) + P(d, { s: color, w: inner })
}

/** Overlapping puffs with one outline round the whole: a toque, a cloud, curls. */
export function puffs(list, fill, o = {}) {
  const ds = list.map(([cx, cy, r]) => blob(cx, cy, r, r))
  const base = o.base ? [o.base] : []
  return [...base, ...ds].map((d) => P(d, { f: C.ink, s: C.ink, w: 2 * W.out })).join('') +
    [...base, ...ds].map((d) => P(d, { f: fill, s: null })).join('')
}

// Faces

export function eyes(cx, cy, dx, o = {}) {
  const r = o.r ?? 6
  if (o.happy) {
    return [-1, 1].map((k) => P(curve([[cx + k * dx - 7, cy + 2], [cx + k * dx, cy - 5], [cx + k * dx + 7, cy + 2]], 0.3), { w: W.mid + 0.5 })).join('')
  }
  const col = o.color ?? C.ink
  return [-1, 1].map((k) => P(blob(cx + k * dx, cy, r, r * 1.2, { n: 8, j: 0.3 }), { f: col, s: o.ring ?? null, w: W.mid }) +
    P(blob(cx + k * dx - r * 0.3, cy - r * 0.4, r * 0.32, r * 0.32, { n: 6, j: 0.1 }), { f: C.white, s: null })).join('')
}

export function smile(cx, cy, w, depth, o = {}) {
  if (o.open) {
    const d = crClosed([[cx - w, cy], [cx, cy - 1], [cx + w, cy], [cx + w * 0.55, cy + depth * 0.8], [cx, cy + depth], [cx - w * 0.55, cy + depth * 0.8]])
    return P(d, { f: o.fill ?? C.soot, w: W.mid }) + P(blob(cx, cy + depth * 0.62, w * 0.45, depth * 0.25, { n: 6 }), { f: C.blush, s: null })
  }
  return P(curve([[cx - w, cy], [cx - w * 0.5, cy + depth * 0.8], [cx, cy + depth], [cx + w * 0.5, cy + depth * 0.8], [cx + w, cy]], 0.3), { s: o.color ?? C.ink, w: o.w ?? W.mid + 0.5 })
}

export function blush(cx, cy, dx, o = {}) {
  return [-1, 1].map((k) => P(blob(cx + k * dx, cy, o.rx ?? 9, o.ry ?? 5.5, { n: 7 }), { f: C.blush, s: null, op: o.op ?? 0.55 })).join('')
}

export function brows(cx, cy, dx, o = {}) {
  const t = o.tilt ?? 0
  return [-1, 1].map((k) => P(curve([[cx + k * dx - 8, cy + (k < 0 ? t : -t) + 1], [cx + k * dx, cy - 2], [cx + k * dx + 8, cy + (k < 0 ? -t : t) + 1]], 0.3), { w: W.mid })).join('')
}

// Shared defs: identical in every kit file, so a scene copies them once.
export const DEFS = `<defs>
<filter id="lls-ink" x="-20%" y="-20%" width="140%" height="140%">
<feTurbulence type="fractalNoise" baseFrequency="0.006 0.07" numOctaves="2" seed="11" result="streak"/>
<feColorMatrix in="streak" type="matrix" values="0 0 0 0 0.17 0 0 0 0 0.12 0 0 0 0 0.08 0.9 0 0 0 -0.5" result="shade"/>
<feComposite in="shade" in2="SourceAlpha" operator="in" result="inked"/>
<feMerge result="merged"><feMergeNode in="SourceGraphic"/><feMergeNode in="inked"/></feMerge>
<feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="5" result="tremble"/>
<feDisplacementMap in="merged" in2="tremble" scale="3" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<pattern id="lls-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
<line x1="0" y1="0" x2="0" y2="9" stroke="#2B2B2B" stroke-width="1.6" opacity="0.5"/>
</pattern>
</defs>`

export const GROUP_ATTRS = `fill="none" stroke="${C.ink}" stroke-width="${W.out}" stroke-linejoin="round" stroke-linecap="round"`

export function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
