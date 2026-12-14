// The pieces MATH 101 episode 3 (Rounding) needs beyond the kit, as the flow
// plan's "NEW kit pieces needed" lists them: the coarse scale with a strip
// dial, the printed pass and its close end, the slate, the chalk pizza of 8
// slices with its seam (one drawing, made at half, once, twice, four times
// and, for the cut off rim, eight times the size), the needle, a slice lifted
// out and the tint for a slice in place, the hatched crust, three fine cut
// pizzas, the cupboard, the paper cells and the bin, the chart corner and its
// fresh row, the pizza box and its tag, the bag of flour, and two Space Saver
// variants. Words and numbers are never drawn here; the video lays them over.
import { C, W, P, J, blob, rr, poly, curve, crClosed, puffs, brows, eyes, smile, blush } from './lib.mjs'
import { person, cap } from './cast.mjs'
import { scribble } from './props.mjs'
import { chalk, pin } from './v3.mjs'
import { G } from './ep2.mjs'

const rad = (deg) => (deg * Math.PI) / 180
/** A point at `deg` clockwise from twelve on a circle: where a cut meets the crust. */
const at = (cx, cy, r, deg) => [cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r]
/** An arc clockwise from twelve, as points for curve(). */
function arcPts(cx, cy, r, a0, a1, step = 12) {
  const n = Math.max(2, Math.ceil((a1 - a0) / step))
  return Array.from({ length: n + 1 }, (_, i) => at(cx, cy, r, a0 + ((a1 - a0) * i) / n))
}
const seg = (a, b) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`
const ring = (cx, cy, r0, r1) => `M${cx - r1} ${cy}A${r1} ${r1} 0 1 0 ${cx + r1} ${cy}A${r1} ${r1} 0 1 0 ${cx - r1} ${cy}ZM${cx - r0} ${cy}A${r0} ${r0} 0 1 0 ${cx + r0} ${cy}A${r0} ${r0} 0 1 0 ${cx - r0} ${cy}Z`
const EVENODD = { x: 'fill-rule="evenodd"' }

// ------------------------------------------------------------ the chalk strip

export const SLICES = 8
export const SEAM = 12     // degrees of open crust just before twelve
/** The chalk pizza: undressed, seen from above, 8 slices cut through the centre, a seam just before twelve. */
function chalkPizza(cx, cy, r) {
  let t = ''
  for (let i = 0; i < SLICES; i++) t += P(curve([[cx, cy], at(cx, cy, r / 2, i * 45), at(cx, cy, r - 1, i * 45)], 0.5), { s: C.paperLight, w: 2.6 })
  t += chalk(curve(arcPts(cx, cy, r, 0, 360 - SEAM, 360 / Math.max(24, Math.round(r / 3))), 0.5), C.crust, 5)
  return t
}
// Equal width bays, one per doubling: a bay is STRIP_BAY wide, holds one pizza twice the size of the one in the
// bay to its left, and the bay of the biggest pizza here is the half bay at the strip's right end, cut off by it.
export const STRIP_BAY = 800
const SIZES = { h: 25, 1: 50, 2: 100, 4: 200 }
const pizzaPieces = Object.entries(SIZES).map(([k, r]) => ({
  name: `chalk-pizza-${k}`, w: 2 * r + 20, h: 2 * r + 20, title: `The chalk pizza, radius ${r}`,
  desc: `An undressed pizza chalked on the slate, seen from above: a crust with a small open seam just before twelve and 8 equal slices cut through the centre. One drawing, here at radius ${r}; every pizza of the practice strip is this one at half or twice the size. No number is written.`,
  draw: () => chalkPizza(r + 10, r + 10, r),
}))
const RIM = { r: 400, cx: 410, cy: 410, w: 420, h: 820 }
const rimPiece = {
  name: 'chalk-pizza-8-rim', w: RIM.w, h: RIM.h, title: 'The rim of the next pizza',
  desc: 'The left half of the chalk pizza at radius 400, the pizza twice the size of the strip\'s third, in the half bay at the strip\'s right end, cut off by the end of the strip at its centre: its crust and its cuts, by the same rule as every other pizza. No number is written.',
  draw: () => chalkPizza(RIM.cx, RIM.cy, RIM.r),
}

function needle(col) {
  return P(curve([[20, 14], [20.5, 52], [20, 90]], 0.4), { s: col, w: 4.5 }) + P(blob(20, 96, 6.5, 6.5, { n: 8 }), { f: C.tomato, s: col === C.ink ? C.ink : null, w: W.fine })
}
function slice(r) {
  const cx = r * 0.4 + 12, tip = [cx, r + 12]
  const pts = arcPts(tip[0], tip[1], r, -22.5, 22.5, 6)
  return P(seg(pts[0], tip) + seg(tip, pts.at(-1)), { s: C.paperLight, w: 2.6 }) + chalk(curve(pts, 0.4), C.crust, 5)
}
const slicePieces = [1, 2, 4].map((k) => ({
  name: `chalk-slice-${k}`, w: SIZES[k] * 0.8 + 24, h: SIZES[k] + 24, title: `One slice of the chalk pizza of radius ${SIZES[k]}`,
  desc: 'One slice lifted out of a chalk pizza and stood point down, its crust on top: an eighth of the pizza it came from. No number is written.',
  draw: () => slice(SIZES[k]),
}))

const stripPieces = [
  {
    name: 'slate', w: 600, h: 338, title: 'The slate',
    desc: 'A dark slate in a thin wooden frame, wiped clean: the board the practice strip is chalked on.',
    draw: () => P(rr(5, 5, 590, 328, 12), { f: C.wood, w: W.mid }) + P(rr(12, 12, 576, 314, 8), { f: C.board, s: null }),
  },
  ...pizzaPieces, rimPiece,
  {
    name: 'chalk-needle', w: 40, h: 110, title: 'The needle',
    desc: 'The strip\'s needle, drawn in chalk: a short stick with a tomato red tip, the tip resting where it points.',
    draw: () => needle(C.paperLight),
  },
  ...slicePieces,
  {
    name: 'chalk-tint', w: 220, h: 220, title: 'The tint for a slice in place',
    desc: 'A flat tomato tint in the shape of one slice of the chalk pizza of radius 100, the slice just after twelve.',
    draw: () => P(`M110 110L${at(110, 110, 98, 0).map((v) => v.toFixed(1)).join(' ')}A98 98 0 0 1 ${at(110, 110, 98, 45).map((v) => v.toFixed(1)).join(' ')}Z`, { f: C.tomato, s: null, op: 0.5 }),
  },
  {
    name: 'chalk-hatch-ring', w: 250, h: 250, title: 'The hatched crust',
    desc: 'A hatched band lying along the whole crust of the chalk pizza of radius 100; the video shows only the stretch that is lost.',
    draw: () => P(ring(125, 125, 89, 111), { f: C.doughTint, s: null, op: 0.9, ...EVENODD }) + P(ring(125, 125, 89, 111), { f: 'url(#lls-hatch)', s: null, ...EVENODD }),
  },
]

// ------------------------------------------------------------ the printed pass

/** A printed pizza in ink on paper, radius 100: its cuts drawn 8 to see, as a fan of 128, a grey band or a solid band. */
function inkPizza(kind) {
  const cx = 120, cy = 120, r = 100
  // the pizza whose cuts can be seen keeps the open seam just before twelve, as the chalk pizza does
  let t = kind === 'cut'
    ? P(blob(cx, cy, r, r, { n: 24, j: 0.5 }), { f: C.doughTint, s: null }) + P(curve(arcPts(cx, cy, r, 0, 360 - SEAM, 8), 0.4), { s: C.crust, w: 5 })
    : P(blob(cx, cy, r, r, { n: 24, j: 0.5 }), { f: C.doughTint, s: C.crust, w: 5 })
  if (kind === 'cut') for (let i = 0; i < SLICES; i++) t += P(curve([[cx, cy], at(cx, cy, r - 2, i * 45)], 0.4), { s: C.ink, w: 2.6 })
  if (kind === 'fan') {
    for (let i = 0; i < 128; i++) t += P(seg(at(cx, cy, 34, (i * 360) / 128), at(cx, cy, 96, (i * 360) / 128)), { s: C.crust, w: 0.9 })
    t += P(blob(cx, cy, 30, 30, { n: 12 }), { f: C.dough, s: null, op: 0.6 })
  }
  if (kind === 'band') t += P(ring(cx, cy, 76, 96), { f: '#9A958C', s: null, ...EVENODD })
  if (kind === 'solid') t += P(ring(cx, cy, 72, 96), { f: C.ink, s: null, ...EVENODD })
  return t
}
// The printed pass: bays PASS.bay wide, the biggest pizza of a run PASS.top in radius, each one to its left half that;
// the crumb tray left of the smallest is one bay wide with PASS.marks equal marks, PASS.step apart from PASS.pad.
export const PASS = { bay: 160, top: 64, marks: 8, pad: 10, step: 20 }
const INK = {
  cut: 'its 8 cuts drawn so each can be seen, and a small open seam in the crust just before twelve',
  fan: '128 cuts, drawn as a fine fan',
  band: 'cuts too fine to tell apart, drawn as a grey band round the crust',
  solid: 'cuts far too fine to draw, shown as a solid band round the crust',
}
// the close end of the pass, in its own units: the last bay's pizza whole on the right, the bottom and the top, cropped by
// the frame on the left; the bay ends at the paper's right edge. Cuts at 270 and 315 degrees, the extra slice ends at twelve.
export const EDGE = { cx: 130, cy: 150, r: 115, left: 22, right: 282, top: 22, bottom: 278 }
export const CLOSE = { cx: 300, cy: 1100, r: 950, cuts: [150, 450] }   // one slice close up, in its own units
const closeY = (x) => CLOSE.cy - Math.sqrt(CLOSE.r ** 2 - (x - CLOSE.cx) ** 2)
const panel = () => P(rr(6, 6, 588, 288, 10), { f: C.dough }) + P(rr(22, 22, 556, 256, 5), { f: C.paperLight, w: W.mid })
const passPieces = [
  {
    name: 'pass-paper', w: 1000, h: 180, title: 'The printed pass, blank',
    desc: 'The long paper strip of a scale\'s dial in its dough coloured frame, with both ends. The pizzas printed along it are laid on by the video. Nothing is written on it.',
    draw: () => P(rr(6, 6, 988, 168, 10), { f: C.dough }) + P(rr(22, 22, 956, 136, 5), { f: C.paperLight, w: W.mid }),
  },
  ...Object.entries(INK).map(([k, what]) => ({
    name: `strip-pizza-${k}`, w: 240, h: 240, title: `A printed pizza, ${k}`,
    desc: `One undressed pizza of a printed pass, in ink on paper, seen from above: ${what}. No number is written.`,
    draw: () => inkPizza(k),
  })),
  {
    name: 'strip-needle', w: 40, h: 110, title: 'The needle of a printed pass',
    desc: 'A needle in ink with a tomato red tip, the tip resting where it points.',
    draw: () => needle(C.ink),
  },
  {
    name: 'strip-tray', w: PASS.bay, h: 100, title: 'The crumb tray below the smallest pizza',
    desc: 'The crumb tray of a printed pass, one bay wide, left of its smallest pizza: a tray ruled with equal marks, the first of them at the far left, down to nothing. No number is written.',
    draw: () => {
      const y = 62
      let t = P(curve([[2, y], [PASS.bay / 2, y], [PASS.bay - 2, y]], 0.3), { s: C.crust, w: 4 })
      for (let i = 0; i < PASS.marks; i++) t += P(seg([PASS.pad + PASS.step * i, y - 24], [PASS.pad + PASS.step * i, y + 6]), { s: C.ink, w: 2.6 })
      return t
    },
  },
  {
    name: 'pass-panel', w: 600, h: 300, title: 'A printed pass seen close, blank',
    desc: 'A close view of a printed pass: its paper in the dough coloured frame, with nothing printed in view. The video lays the pizzas on.',
    draw: () => panel(),
  },
  {
    name: 'pass-close', w: 600, h: 300, title: 'One slice of a printed pizza, close up',
    desc: 'A printed pizza seen so close that its crust is a shallow arc and one slice fills the view: a cut near the left, the next cut near the right, and the crust between them. No number is written.',
    draw: () => {
      const xs = Array.from({ length: 12 }, (_, i) => 30 + (i * 540) / 11)
      let t = panel() + P(curve(xs.map((x) => [x, closeY(x)]), 0.3), { s: C.crust, w: 6 })
      for (const x of CLOSE.cuts) {
        const k = (x - CLOSE.cx) / CLOSE.r
        t += P(seg([x - k * 14, closeY(x) - 14], [x + k * 44, closeY(x) + 44]), { s: C.ink, w: 3 })
      }
      return t
    },
  },
  {
    name: 'pass-close-hatch', w: 600, h: 300, title: 'Half a slice, hatched',
    desc: 'A hatched band along the crust of the close up slice, from its first cut to the middle of the slice: the half slice that is lost. It lies over the close up exactly.',
    draw: () => {
      const xs = Array.from({ length: 7 }, (_, i) => CLOSE.cuts[0] + (i * (CLOSE.cx - CLOSE.cuts[0])) / 6)
      const d = 'M' + [...xs.map((x) => [x, closeY(x) - 13]), ...xs.reverse().map((x) => [x, closeY(x) + 13])].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z'
      return P(d, { f: C.doughTint, s: null, op: 0.9 }) + P(d, { f: 'url(#lls-hatch)', s: null })
    },
  },
  {
    name: 'pass-edge', w: EDGE.right + 16, h: 300, title: 'The end of a printed pass, close up',
    desc: 'The right hand end of a printed pass seen close: the pizza of its last bay, whole on the right and at the bottom and cropped by the frame on the left, with its last two cuts, then one more slice of crust with no cut at its end, which is twelve, and the paper ending at the bay\'s right edge. No number and no mark is written.',
    draw: () => {
      const { cx, cy, r, left, right, top, bottom } = EDGE
      let t = P(rr(6, 6, right + 10, 288, 10), { f: C.dough }) + P(rr(left, top, right - left, bottom - top, 5), { f: C.paperLight, w: W.mid })
      let p = P(blob(cx, cy, r, r, { n: 24, j: 0.5 }), { f: C.doughTint, s: null }) + P(curve(arcPts(cx, cy, r, 0, 360 - SEAM, 8), 0.4), { s: C.crust, w: 6 })
      for (const d of [270, 315]) p += P(seg([cx, cy], at(cx, cy, r - 2, d)), { s: C.ink, w: 3 })
      t += `<clipPath id="edge-clip"><rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/></clipPath><g clip-path="url(#edge-clip)">${p}</g>`
      return t
    },
  },
]

// ------------------------------------------------------------ the kitchen

export const DIAL = { x: 38, y: 140, w: 224, h: 60 }     // the strip dial on the coarse scale, in its own units
const kitchenPieces = [
  {
    name: 'scale-strip', w: 300, h: 260, title: 'The coarse scale with a strip dial',
    desc: 'A chunky weighing scale the colour of dough with a wide steel pan. In place of a round dial a long paper strip runs along its front, printed with a row of pizzas, one to an equal width bay, each twice the size of the one in the bay to its left, their cuts too fine to tell apart, under a single needle. No number is written.',
    draw: () => {
      let t = P(rr(136, 96, 28, 24, 4), { f: C.steelDark })
      t += P(crClosed([[52, 62], [150, 56], [248, 62], [232, 88], [200, 100], [100, 100], [68, 88]]), { f: C.steel })
      t += P(curve([[60, 66], [150, 70], [240, 66]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
      t += P(rr(40, 232, 40, 16, 6), { f: C.inkSoft }) + P(rr(220, 232, 40, 16, 6), { f: C.inkSoft })
      t += P(rr(20, 112, 260, 126, 20), { f: C.dough })
      for (const [x, y] of [[34, 126], [266, 126], [34, 224], [266, 224]]) t += P(blob(x, y, 4, 4, { n: 6 }), { f: C.steel, w: W.fine })
      t += P(rr(DIAL.x, DIAL.y, DIAL.w, DIAL.h, 5), { f: C.paperLight, w: W.mid })
      // equal width bays, one per doubling: each pizza twice the one in the bay to its left, the needle on the biggest
      const bay = DIAL.w / 4
      for (let i = 1; i < 4; i++) t += P(seg([DIAL.x + bay * i, DIAL.y + 8], [DIAL.x + bay * i, DIAL.y + DIAL.h - 8]), { s: C.crust, w: 1.4, op: 0.5 })
      ;[3, 6, 12, 24].forEach((r, i) => {
        const x = DIAL.x + bay * (i + 0.5)
        t += P(blob(x, DIAL.y + 32, r, r, { n: 10, j: 0.2 }), { f: C.doughTint, s: C.crust, w: W.fine })
        if (r > 3) t += P(blob(x, DIAL.y + 32, r * 0.72, r * 0.72, { n: 10, j: 0.2 }), { s: C.crust, w: r * 0.36, op: 0.45 })
      })
      // the needle rests on the crust of the biggest pizza, at its top: on a cut, never in a gap
      const nx = DIAL.x + bay * 3.5
      t += P(curve([[nx, DIAL.y - 14], [nx + 0.4, DIAL.y - 4], [nx, DIAL.y + 5]], 0.2), { w: 4 }) + P(blob(nx, DIAL.y + 8, 4.5, 4.5, { n: 7 }), { f: C.tomato, w: W.fine })
      return t
    },
  },
  ...['open', 'shut'].map((k) => ({
    name: `cupboard-${k}`, w: 340, h: 300, title: `The cupboard, ${k}`,
    desc: k === 'open' ? 'A wooden wall cupboard with its door swung wide to the right and a dark, empty inside: room for one scale.' : 'The wooden wall cupboard with its door shut and a small steel knob.',
    draw: () => {
      let t = P(rr(14, 14, 252, 272, 8), { f: C.wood })
      if (k === 'open') {
        t += P(rr(30, 30, 220, 240, 4), { f: C.soot, w: W.mid })
        t += P(poly([[266, 22], [322, 46], [322, 250], [266, 278]]), { f: C.wood }) + P(blob(308, 150, 5, 5, { n: 6 }), { f: C.steel, w: W.fine })
      } else {
        t += P(rr(30, 30, 220, 240, 4), { f: C.dough, w: W.mid }) + P(rr(52, 52, 176, 196, 4), { s: C.crust, w: W.fine })
        t += P(blob(232, 150, 6, 6, { n: 7 }), { f: C.steel, w: W.fine + 0.5 })
      }
      return t
    },
  })),
  {
    name: 'paper-cell', w: G.cw + 16, h: G.ch + 16, title: 'A paper cell',
    desc: 'One cell of a chart on its own slip of paper, blank: the number it carries is laid over it.',
    draw: () => P(rr(8, 8, G.cw, G.ch, 4), { f: C.white, w: W.mid }),
  },
  {
    name: 'paper-cell-down', w: G.cw + 16, h: G.ch + 16, title: 'A paper cell, face down',
    desc: 'One paper cell lying face down: its plain back, with nothing to read.',
    draw: () => P(rr(8, 8, G.cw, G.ch, 4), { f: C.cream, w: W.mid }) + P(curve([[20, 22], [G.cw - 6, G.ch - 6]], 0.5), { s: C.steelDark, w: W.fine }) + P(curve([[20, G.ch - 6], [G.cw - 6, 22]], 0.5), { s: C.steelDark, w: W.fine }),
  },
  {
    name: 'paper-cell-crumpled', w: 90, h: 80, title: 'A crumpled paper cell',
    desc: 'A paper cell screwed up into a ball, thrown away once the needle was set.',
    draw: () => P(crClosed([[14, 44], [22, 22], [44, 12], [66, 20], [78, 40], [70, 62], [48, 70], [26, 64]].map(([x, y]) => [x + J(2), y + J(2)])), { f: C.white, w: W.mid }) +
      P(curve([[26, 30], [40, 40], [34, 56]], 0.6), { s: C.steelDark, w: W.fine }) + P(curve([[46, 20], [54, 38], [66, 46]], 0.6), { s: C.steelDark, w: W.fine }),
  },
  {
    name: 'bin', w: 170, h: 190, title: 'The bin',
    desc: 'A steel waste bin with a rolled rim, standing on the floor, empty.',
    draw: () => P(poly([[26, 36], [144, 36], [130, 176], [40, 176]]), { f: C.steel }) + P(rr(18, 24, 134, 18, 8), { f: C.steelDark }) +
      [62, 85, 108].map((x) => P(curve([[x, 52], [x + (85 - x) * 0.1, 164]], 0.4), { s: C.steelDark, w: W.fine })).join(''),
  },
  {
    name: 'chart-corner', w: 2 * G.m + G.label + G.cw + 14, h: 2 * G.m + G.head + 3 * G.ch, title: 'A corner of the flavour chart',
    desc: 'The left corner of the flavour chart: its header band, its label column and one topping column of three rows, the rest torn away along a ragged right edge. Nothing is written on it.',
    draw: () => {
      const x0 = G.m, y0 = G.m, x1 = x0 + G.label + G.cw, y1 = y0 + G.head + 3 * G.ch
      const rag = [[6, 0], [-4, 40], [8, 86], [-3, 130], [7, 176], [-2, 226]].map(([dx, dy]) => [x1 + 6 + dx, y0 + dy])
      let t = P(poly([[x0, y0], ...rag, [x0 - 1, y1 + 1]], true, 0.6), { f: C.paperLight })
      t += P(poly([[x0 + 2.5, y0 + 2.5], [x1, y0 + 2], [x1, y0 + G.head], [x0 + 2.5, y0 + G.head]], true, 0.4), { f: C.doughTint, s: null })
      t += P(curve([[x0, y0 + G.head], [x1 + 4, y0 + G.head]], 0.5), { w: W.mid })
      t += P(curve([[x0 + G.label, y0 + G.head], [x0 + G.label, y1 - 2]], 0.5), { w: W.mid })
      t += P(curve([[x1, y0 + G.head], [x1, y1 - 2]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 })
      for (let r = 1; r < 3; r++) t += P(curve([[x0 + 2, y0 + G.head + r * G.ch], [x1 + 2, y0 + G.head + r * G.ch]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 })
      return t + pin(x0 + 9, y0 + 8)
    },
  },
  {
    name: 'chart-row-rich', w: 2 * G.m + G.label + G.cw + 14, h: G.ch + 2 * G.m, title: 'The row ruled in fresh ink',
    desc: 'One more row for the flavour chart, ruled in fresh, heavier ink on a new strip of paper: its label cell and one cell under the chart\'s topping column, and no other cell. Nothing is written on it.',
    draw: () => {
      const x0 = G.m, y0 = G.m, x1 = x0 + G.label + G.cw
      return P(poly([[x0, y0], [x1 + 8, y0 - 1], [x1 + 9, y0 + G.ch], [x0 - 1, y0 + G.ch + 1]], true, 0.6), { f: C.white, w: W.mid + 1 }) +
        P(curve([[x0 + G.label, y0 + 2], [x0 + G.label, y0 + G.ch - 2]], 0.5), { w: W.mid + 1 }) + P(curve([[x1, y0 + 2], [x1, y0 + G.ch - 2]], 0.5), { w: W.mid + 1 })
    },
  },
  {
    name: 'pizza-box', w: 380, h: 300, title: 'The pizza box',
    desc: 'An open pizza box in dough coloured card, its lid standing up behind, with a long empty tray inside and one blank label on its front. Nothing is written on it.',
    draw: () => P(rr(40, 12, 300, 110, 6), { f: C.wood }) + P(rr(16, 96, 348, 190, 8), { f: C.dough }) +
      P(rr(36, 114, 308, 84, 5), { f: C.doughTint, w: W.mid }) + P(rr(100, 222, 180, 44, 5), { f: C.white, w: W.mid }),
  },
  {
    name: 'box-tag', w: 96, h: 72, title: 'A blank tag',
    desc: 'A small blank tag for one cell packed in the box: the count it carries is laid over it.',
    draw: () => P(rr(8, 8, 80, 56, 4), { f: C.white, w: W.mid }),
  },
  {
    name: 'flour-bag', w: 130, h: 130, title: 'A bag of flour',
    desc: 'A small cloth bag of flour, tied at the neck: a thing with a true weight.',
    draw: () => P(crClosed([[26, 118], [18, 78], [34, 46], [50, 36], [80, 36], [96, 46], [112, 78], [104, 118], [65, 122]]), { f: C.cream }) +
      P(crClosed([[48, 38], [42, 16], [65, 22], [88, 16], [82, 38], [65, 34]]), { f: C.cream }) + P(curve([[46, 38], [65, 42], [84, 38]], 0.4), { s: C.crust, w: 4 }) +
      scribble(46, 84, 84, { s: C.steelDark }),
  },
]

// ------------------------------------------------------------ the Space Saver

const TAPE = (l) => P(rr(l[0] - 30, l[1] - 20, 46, 44, 12), { f: C.tomato }) + P(blob(l[0] - 7, l[1] + 2, 9, 9), { f: C.steel, w: W.mid })
/** The Space Saver of the cast, with the arms, the thing held and the face of a variant. */
const spaceSaver = (v) => person({
  w: 300, skin: C.skin2, top: C.basilTint, trousers: C.dough, torsoW: 118, torsoH: 132,
  hair: (cx, cy, r) => ({
    back: '',
    front: cap(cx, cy, r, -10, C.cheese) + P(crClosed([[cx - 50, cy - 18], [cx, cy - 26], [cx + 50, cy - 18], [cx + 50, cy - 4], [cx, cy - 10], [cx - 50, cy - 4]]), { f: C.cheese }) +
      [-30, -15, 0, 15, 30].map((dx) => P(curve([[cx + dx, cy - 22], [cx + dx, cy - 8]], 0.3), { s: C.crust, w: W.fine })).join('') +
      puffs([[cx + 4, cy - 56, 12]], C.tomato),
  }),
  body: (cx, tw) => P(poly([[cx - 30, 206], [cx + 30, 206], [cx + 34, 240], [cx + tw / 2, 300], [cx - tw / 2, 300], [cx - 34, 240]]), { f: C.dough }) +
    P(curve([[cx - 28, 208], [cx - 40, 168]]), { s: C.crust, w: 8 }) + P(curve([[cx + 28, 208], [cx + 40, 168]]), { s: C.crust, w: 8 }) +
    P(blob(cx - 24, 214, 5, 5, { n: 6 }), { f: C.steel, w: W.fine }) + P(blob(cx + 24, 214, 5, 5, { n: 6 }), { f: C.steel, w: W.fine }) +
    P(rr(cx - 18, 236, 36, 24, 5), { f: C.doughTint, w: W.mid }) + P(curve([[cx + 6, 232], [cx + 8, 252]], 0.3), { s: C.tomato, w: 4 }),
  armL: (s) => [s, [s[0] - 18, s[1] + 44], [s[0] - 6, s[1] + 82]],
  ...v,
})
const saverPieces = [
  {
    name: 'space-saver-chalk', w: 300, h: 400, title: 'The Space Saver, chalk in hand',
    desc: 'The Space Saver in the yellow beanie and dough coloured overalls, the tape measure\'s case in one hand and a stick of chalk raised in the other, ready to draw on the slate.',
    draw: () => spaceSaver({
      armR: (s) => [s, [s[0] + 36, s[1] - 4], [s[0] + 50, s[1] - 54]],
      held: (cx, l, r) => TAPE(l) + P(curve([[r[0] + 2, r[1] - 8], [r[0] + 12, r[1] - 30]], 0.2), { s: C.ink, w: 11 }) + P(curve([[r[0] + 2, r[1] - 8], [r[0] + 12, r[1] - 30]], 0.2), { s: C.white, w: 6 }),
      face: (cx) => brows(cx, 94, 17, { tilt: 2 }) + eyes(cx, 110, 16) + smile(cx, 127, 10, 6) + blush(cx, 122, 28),
    }),
  },
  {
    name: 'space-saver-pleased', w: 300, h: 400, title: 'The Space Saver, pleased',
    desc: 'The Space Saver beaming, eyes shut in a wide smile, the tape measure\'s case in one hand and the other arm thrown up: this one fits in less room.',
    draw: () => spaceSaver({
      armR: (s) => [s, [s[0] + 42, s[1] + 2], [s[0] + 60, s[1] - 46]],
      held: (cx, l) => TAPE(l),
      face: (cx) => brows(cx, 92, 17) + eyes(cx, 110, 16, { happy: true }) + smile(cx, 124, 15, 12, { open: true }) + blush(cx, 122, 28, { op: 0.7 }),
    }),
  },
]

export const ep3 = [...stripPieces, ...passPieces, ...kitchenPieces, ...saverPieces]
