// The pieces MATH 101 episode 3 (Rounding) needs beyond the kit, as the flow
// plan's "NEW kit pieces needed" lists them: the coarse scale with a bar
// front, the chalk bar of the practice scale, the ink bars of a real scale,
// the needle, the slate, the cupboard, the paper cells and the bin, the chart
// corner and its fresh row, the box and its tag, the bag of flour, and two
// Space Saver variants. Words and numbers are never drawn here; the video
// lays them over. Three ink pieces stay for Sequences and Softmax, which
// still draw them.
import { C, W, P, J, blob, rr, poly, curve, crClosed, puffs, brows, eyes, smile, blush } from './lib.mjs'
import { person, cap, headChef } from './cast.mjs'
import { scribble } from './props.mjs'
import { chalk, pin } from './v3.mjs'
import { G } from './ep2.mjs'

const seg = (a, b) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`

// ------------------------------------------------------------ the chalk bar
// View W of the figures: x(v) = BAR_X0 + BAR_U * v, bar from 0 to 64.

export const BAR_X0 = 88
export const BAR_U = 16
export const BAR = { x0: 80, x1: 1080, y0: 400, y1: 456, plate0: 1080, plate1: 1160 }
const bx = (v) => BAR_X0 + BAR_U * v
const CLICKS = [
  ...Array.from({ length: 16 }, (_, i) => i),
  ...Array.from({ length: 8 }, (_, i) => 16 + 2 * i),
  ...Array.from({ length: 8 }, (_, i) => 32 + 4 * i),
]
const HEAVY = new Set([0, 8, 16, 32])

function chalkBar() {
  let t = P(rr(BAR.x0, BAR.y0, BAR.x1 - BAR.x0, BAR.y1 - BAR.y0, 0), { s: C.paperLight, w: 3 })
  for (const v of CLICKS) {
    const x = bx(v)
    const heavy = HEAVY.has(v)
    t += P(seg([x, BAR.y0], [x, heavy ? BAR.y1 : BAR.y0 + 28]), { s: C.paperLight, w: heavy ? 4.5 : 2.4 })
  }
  t += P(rr(BAR.plate0, 388, BAR.plate1 - BAR.plate0, 80, 0), { s: C.paperLight, w: 4 })
  return t
}

function needle(col) {
  return P(curve([[20, 14], [20.5, 52], [20, 90]], 0.4), { s: col, w: 4.5 }) + P(blob(20, 96, 6.5, 6.5, { n: 8 }), { f: C.tomato, s: col === C.ink ? C.ink : null, w: W.fine })
}

const barPieces = [
  {
    name: 'slate', w: 600, h: 338, title: 'The slate',
    desc: 'A dark slate in a thin wooden frame, wiped clean: the board the practice scale is chalked on.',
    draw: () => P(rr(5, 5, 590, 328, 12), { f: C.wood, w: W.mid }) + P(rr(12, 12, 576, 314, 8), { f: C.board, s: null }),
  },
  {
    name: 'chalk-bar', w: 1180, h: 500, title: 'The chalk bar of the practice scale',
    desc: 'The practice scale chalked as a straight bar ruled like a ruler: crumb clicks at the left, three stretches each twice as long as the one to its left, a blank half gap, and a plate at the right end. No number is written.',
    draw: () => chalkBar(),
  },
  {
    name: 'chalk-needle', w: 40, h: 110, title: 'The needle',
    desc: 'The bar needle, drawn in chalk: a short stick with a tomato red tip, the tip resting where it points.',
    draw: () => needle(C.paperLight),
  },
  {
    name: 'ink-needle', w: 40, h: 110, title: 'The needle of a printed bar',
    desc: 'A needle in ink with a tomato red tip, the tip resting where it points.',
    draw: () => needle(C.ink),
  },
]

// ------------------------------------------------------------ the printed bars

function inkBarLeft() {
  let t = P(seg([120, 40], [1110, 40]), { s: C.ink, w: 2.8 }) + P(seg([120, 100], [1110, 100]), { s: C.ink, w: 2.8 })
  for (const x of [120, 180, 240, 360, 600, 1080]) t += P(seg([x, 40], [x, 100]), { s: C.ink, w: 4.5 })
  for (let x = 127.5; x < 240; x += 7.5) t += P(seg([x, 48], [x, 92]), { s: C.ink, w: 1.4 })
  for (let x = 255; x < 360; x += 15) t += P(seg([x, 48], [x, 92]), { s: C.ink, w: 1.4 })
  for (let x = 390; x < 600; x += 30) t += P(seg([x, 48], [x, 92]), { s: C.ink, w: 1.4 })
  for (let x = 660; x < 1080; x += 60) t += P(seg([x, 48], [x, 92]), { s: C.ink, w: 1.4 })
  return t
}

function inkBarEnd() {
  let t = P(seg([40, 50], [800, 50]), { s: C.ink, w: 3 }) + P(seg([40, 120], [800, 120]), { s: C.ink, w: 3 })
  t += P(seg([500, 50], [500, 120]), { s: C.ink, w: 4.5 })
  t += P(seg([700, 50], [700, 120]), { s: C.ink, w: 4.5 })
  t += P(rr(800, 38, 160, 94, 0), { s: C.ink, w: 4 })
  return t
}

function inkBarRun(kind) {
  const x0 = 40, x1 = 640, y0 = 30, y1 = 100
  let t = P(seg([x0, y0], [x1, y0]), { s: C.ink, w: 3 }) + P(seg([x0, y1], [x1, y1]), { s: C.ink, w: 3 })
  t += P(seg([x0, y0], [x0, y1]), { s: C.ink, w: 4.5 }) + P(seg([x1, y0], [x1, y1]), { s: C.ink, w: 4.5 })
  if (kind === 'lines') {
    for (let i = 1; i < 128; i++) t += P(seg([x0 + (i * (x1 - x0)) / 128, y0 + 8], [x0 + (i * (x1 - x0)) / 128, y1 - 8]), { s: C.ink, w: 0.9 })
  }
  if (kind === 'grey') t += P(rr(x0 + 4, y0 + 10, x1 - x0 - 8, y1 - y0 - 20, 0), { f: '#9A958C', s: null })
  if (kind === 'solid') t += P(rr(x0 + 4, y0 + 10, x1 - x0 - 8, y1 - y0 - 20, 0), { f: C.ink, s: null })
  if (kind === 'eight') {
    for (let i = 1; i < 8; i++) t += P(seg([x0 + (i * (x1 - x0)) / 8, y0 + 8], [x0 + (i * (x1 - x0)) / 8, y1 - 8]), { s: C.ink, w: 2.2 })
  }
  return t
}

const RUN = {
  eight: 'eight clicks drawn so each can be seen',
  lines: '128 clicks, drawn as fine lines',
  grey: 'clicks too fine to tell apart, drawn as a grey band',
  solid: 'clicks far too fine to draw, shown as a solid band',
}

const inkPieces = [
  {
    name: 'ink-bar-left', w: 1180, h: 140, title: 'The left end of a printed bar',
    desc: 'The left hand end of a scale bar in ink, closed at click 0: crumb clicks as far apart as the clicks of the smallest stretch, then stretches each twice as long as the one to its left, each with the same count of clicks. The bar runs off the right. No number is written.',
    draw: () => inkBarLeft(),
  },
  {
    name: 'ink-bar-end', w: 1080, h: 160, title: 'The right end of a printed bar',
    desc: 'The right hand end of a scale bar in ink: two last clicks, a blank half gap, and a plate. No number is written.',
    draw: () => inkBarEnd(),
  },
  ...Object.entries(RUN).map(([k, what]) => ({
    name: `ink-bar-run-${k}`, w: 680, h: 130, title: `One stretch of a printed bar, ${k}`,
    desc: `One stretch of a printed bar, heavy marks at both ends: ${what}. No number is written.`,
    draw: () => inkBarRun(k),
  })),
  {
    name: 'ink-panel', w: 600, h: 300, title: 'A printed bar seen close, blank',
    desc: 'A close view of a printed bar: its paper in the dough coloured frame, with nothing printed in view. The video lays the bar on.',
    draw: () => P(rr(6, 6, 588, 288, 10), { f: C.dough }) + P(rr(22, 22, 556, 256, 5), { f: C.paperLight, w: W.mid }),
  },
]

// Pieces Sequences and Softmax still draw. Kept under their old names so those
// episodes keep building; this ticket does not rewrite them.
const rad = (deg) => (deg * Math.PI) / 180
const at = (cx, cy, r, deg) => [cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r]
function keptInkPizza() {
  const cx = 120, cy = 120, r = 100
  let t = P(blob(cx, cy, r, r, { n: 24, j: 0.5 }), { f: C.doughTint, s: null }) + P(curve(
    Array.from({ length: 40 }, (_, i) => at(cx, cy, r, (i * 348) / 39)), 0.4), { s: C.crust, w: 5 })
  for (let i = 0; i < 8; i++) t += P(curve([[cx, cy], at(cx, cy, r - 2, i * 45)], 0.4), { s: C.ink, w: 2.6 })
  return t
}
export const PASS = { bay: 160, top: 64, marks: 8, pad: 10, step: 20 }
const keptPieces = [
  {
    name: 'strip-pizza-cut', w: 240, h: 240, title: 'A printed round mark, kept',
    desc: 'One undressed round mark of a printed dial, in ink on paper, seen from above, its eight marks drawn so each can be seen. No number is written.',
    draw: () => keptInkPizza(),
  },
  {
    name: 'strip-needle', w: 40, h: 110, title: 'The needle of a printed dial',
    desc: 'A needle in ink with a tomato red tip, the tip resting where it points.',
    draw: () => needle(C.ink),
  },
  {
    name: 'strip-tray', w: PASS.bay, h: 100, title: 'The crumb marks below the smallest stretch',
    desc: 'The crumb marks of a printed dial, one bay wide, left of its smallest stretch: equal marks, the first of them at the far left, down to nothing. No number is written.',
    draw: () => {
      const y = 62
      let t = P(curve([[2, y], [PASS.bay / 2, y], [PASS.bay - 2, y]], 0.3), { s: C.crust, w: 4 })
      for (let i = 0; i < PASS.marks; i++) t += P(seg([PASS.pad + PASS.step * i, y - 24], [PASS.pad + PASS.step * i, y + 6]), { s: C.ink, w: 2.6 })
      return t
    },
  },
]

// ------------------------------------------------------------ the kitchen

export const DIAL = { x: 38, y: 140, w: 224, h: 60 }     // the bar on the coarse scale, in its own units
const kitchenPieces = [
  {
    name: 'scale-bar', w: 300, h: 260, title: 'The coarse scale with a bar front',
    desc: 'A chunky weighing scale the colour of dough with a wide steel pan. In place of a round dial a long straight bar runs along its front, ruled like a ruler: heavy marks divide it into stretches, each twice as long as the one to its left, and between the heavy marks the fine marks are too close to tell apart. A single needle rests on the bar. No number is written.',
    draw: () => {
      let t = P(rr(136, 96, 28, 24, 4), { f: C.steelDark })
      t += P(crClosed([[52, 62], [150, 56], [248, 62], [232, 88], [200, 100], [100, 100], [68, 88]]), { f: C.steel })
      t += P(curve([[60, 66], [150, 70], [240, 66]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
      t += P(rr(40, 232, 40, 16, 6), { f: C.inkSoft }) + P(rr(220, 232, 40, 16, 6), { f: C.inkSoft })
      t += P(rr(20, 112, 260, 126, 20), { f: C.dough })
      for (const [x, y] of [[34, 126], [266, 126], [34, 224], [266, 224]]) t += P(blob(x, y, 4, 4, { n: 6 }), { f: C.steel, w: W.fine })
      t += P(rr(DIAL.x, DIAL.y, DIAL.w, DIAL.h, 5), { f: C.paperLight, w: W.mid })
      const x0 = DIAL.x + 8, y0 = DIAL.y + 10, y1 = DIAL.y + DIAL.h - 10
      const marks = [0, 1 / 15, 3 / 15, 7 / 15, 1]
      marks.forEach((u, i) => {
        const x = x0 + u * (DIAL.w - 16)
        t += P(seg([x, y0], [x, y1]), { s: C.ink, w: 2.2 })
        if (i < marks.length - 1) {
          const x2 = x0 + marks[i + 1] * (DIAL.w - 16)
          t += P(rr(x + 1.5, y0 + 6, x2 - x - 3, y1 - y0 - 12, 0), { f: '#8A847A', s: null, op: 0.35 })
        }
      })
      const nx = x0 + (3 / 15 + 2 / 15) * (DIAL.w - 16)
      t += P(curve([[nx, DIAL.y - 14], [nx + 0.4, DIAL.y - 4], [nx, DIAL.y + 5]], 0.2), { w: 4 }) + P(blob(nx, DIAL.y + 8, 4.5, 4.5, { n: 7 }), { f: C.tomato, w: W.fine })
      return t
    },
  },
  {
    name: 'scale-fine-bar', w: 240, h: 260, title: 'The fine scale with a bar front',
    desc: 'A neat kitchen weighing scale in basil green with a small steel pan. In place of a round dial a long straight bar runs along its front, ruled like a ruler with very fine clicks, too close to tell apart. No needle and no number is drawn.',
    draw: () => {
      let t = P(rr(108, 100, 24, 26, 4), { f: C.steelDark })
      t += P(crClosed([[56, 88], [120, 84], [184, 88], [172, 104], [120, 108], [68, 104]]), { f: C.steel })
      t += P(rr(42, 232, 34, 16, 6), { f: C.inkSoft }) + P(rr(164, 232, 34, 16, 6), { f: C.inkSoft })
      t += P(poly([[54, 120], [186, 120], [204, 238], [36, 238]]), { f: C.basil })
      t += P(rr(60, 150, 120, 56, 4), { f: C.paperLight, w: W.mid })
      for (let i = 0; i <= 40; i++) t += P(seg([64 + i * 2.9, 158], [64 + i * 2.9, i % 8 === 0 ? 198 : 190]), { s: C.ink, w: i % 8 === 0 ? 2 : 1 })
      t += P(rr(96, 214, 48, 10, 3), { f: C.basilTint, w: W.fine })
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
    desc: 'One more row for the flavour chart, ruled in fresh, heavier ink on a new sheet of paper: its label cell and one cell under the chart\'s topping column, and no other cell. Nothing is written on it.',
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
    name: 'order-taker', w: 320, h: 460, title: 'The Order Taker: the phone ordering robot',
    desc: 'A small robot the colour of brick with a screen for a face, two yellow eyes and a yellow smile, no chef\'s hat but a store cap and a phone headset with a boom microphone, one arm down and one raised.',
    draw: () => headChef({
      hat: () => P(crClosed([[96, 150], [104, 118], [160, 104], [216, 118], [224, 150], [160, 140]]), { f: C.tomato }) + P(rr(92, 142, 112, 14, 6), { f: C.brick }),
      extra: () => P(curve([[74, 206], [78, 150], [160, 112], [242, 150], [246, 206]], 0.3), { s: C.steelDark, w: 6 }) +
        P(blob(72, 214, 15, 18, { n: 9 }), { f: C.inkSoft }) + P(blob(248, 214, 15, 18, { n: 9 }), { f: C.inkSoft }) +
        P(curve([[72, 230], [86, 266], [128, 270]], 0.3), { s: C.steelDark, w: 4 }) + P(blob(132, 270, 7, 7, { n: 7 }), { f: C.steelDark }),
    }),
  },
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

export const ep3 = [...barPieces, ...inkPieces, ...keptPieces, ...kitchenPieces, ...saverPieces]
