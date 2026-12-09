import { C, W, P, J, blob, rr, poly, curve, crClosed, tube, leaf } from './lib.mjs'

// A line of handwriting: a wavy stroke, never letters, so no font is needed.
export function scribble(x0, x1, y, o = {}) {
  const pts = []
  const step = 7
  for (let x = x0, i = 0; x <= x1; x += step, i++) pts.push([x, y + (i % 2 ? -2.2 : 1.8) + J(0.8)])
  return P(curve(pts, 0.4), { s: o.s ?? C.inkSoft, w: o.w ?? W.mid })
}

/** Many unlabelled lines, too many to count: cols columns of rows thin bars of mixed lengths. */
export function manyLines(x, y, cols, rows, pitch, len, colGap) {
  let t = ''
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const x0 = x + c * colGap, yy = y + r * pitch
    t += P(curve([[x0, yy], [x0 + len * (0.2 + 0.8 * Math.abs(J(1))), yy]], 0.2), { s: C.inkSoft, w: W.mid })
  }
  return t
}

function checkbox(x, y, ticked) {
  let t = P(rr(x, y - 6, 12, 12, 2), { w: W.fine + 0.5 })
  if (ticked) t += P(curve([[x + 2, y], [x + 5, y + 4], [x + 13, y - 8]], 0.2), { s: C.basil, w: W.mid })
  return t
}

function flames(cx, base, w, h) {
  const out = crClosed([[cx - w, base], [cx - w * 0.8, base - h * 0.5], [cx - w * 0.55, base - h * 0.35], [cx - w * 0.3, base - h], [cx - w * 0.05, base - h * 0.45], [cx + w * 0.2, base - h * 0.95], [cx + w * 0.45, base - h * 0.4], [cx + w * 0.7, base - h * 0.6], [cx + w, base]])
  const inner = crClosed([[cx - w * 0.6, base], [cx - w * 0.35, base - h * 0.55], [cx - w * 0.1, base - h * 0.3], [cx + w * 0.15, base - h * 0.6], [cx + w * 0.4, base - h * 0.3], [cx + w * 0.6, base]])
  return P(out, { f: C.tomato, w: W.mid }) + P(inner, { f: C.cheese, s: null })
}

function arch(cx, base, rx, ry) {
  const q = []
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI
    q.push([cx + Math.cos(a) * rx + J(0.7), base + Math.sin(a) * ry + J(0.7)])
  }
  q.push([cx + rx * 0.4, base + 1], [cx - rx * 0.4, base + 1])
  return crClosed(q)
}

function ticketLines(x, y0, y1, gap, ticks = 2) {
  let t = ''
  let i = 0
  for (let y = y0; y <= y1; y += gap, i++) {
    t += checkbox(x, y, i < ticks)
    t += scribble(x + 20, x + 20 + 40 + ((i * 37) % 48), y)
  }
  return t
}

// The coarse scale; deg turns its needle (210 rests on a cut line, 240 between two).
export function coarseScale(deg = 210) {
      let t = P(rr(106, 108, 28, 22, 4), { f: C.steelDark })
      t += P(crClosed([[34, 66], [120, 62], [206, 66], [192, 96], [164, 112], [76, 112], [48, 96]]), { f: C.steel })
      t += P(curve([[150, 78], [158, 88], [154, 98]], 0.3), { s: C.steelDark, w: W.mid })
      t += P(curve([[40, 70], [120, 74], [200, 70]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
      t += P(rr(36, 232, 38, 16, 6), { f: C.inkSoft }) + P(rr(166, 232, 38, 16, 6), { f: C.inkSoft })
      t += P(rr(26, 124, 188, 114, 22), { f: C.dough })
      for (const [x, y] of [[42, 140], [198, 140], [42, 222], [198, 222]]) t += P(blob(x, y, 4, 4, { n: 6 }), { f: C.steel, w: W.fine })
      t += P(poly([[176, 206], [212, 196], [216, 214], [180, 224]]), { f: C.cheese, w: W.mid, op: 0.95 })
      t += P(blob(120, 180, 46, 46, { n: 14 }), { f: C.paperLight })
      for (let i = 0; i < 5; i++) {
        const a = ((150 + i * 60) * Math.PI) / 180
        t += P(`M${(120 + Math.cos(a) * 28).toFixed(1)} ${(180 + Math.sin(a) * 28).toFixed(1)}L${(120 + Math.cos(a) * 40).toFixed(1)} ${(180 + Math.sin(a) * 40).toFixed(1)}`, { w: W.out })
      }
      const n = (deg * Math.PI) / 180
      t += P(curve([[120, 180], [120 + Math.cos(n) * 32, 180 + Math.sin(n) * 32]], 0.2), { w: 6 })
      t += P(blob(120, 180, 8, 8, { n: 7 }), { f: C.tomato, w: W.mid })
      return t
}

export const props = [
  {
    name: 'order-ticket', w: 170, h: 240,
    title: 'The Order Ticket',
    desc: 'A paper order slip with a tomato red header and a pin hole, six handwritten lines each with a tick box, two of them ticked, and a torn zigzag bottom edge.',
    draw: () => {
      const teeth = []
      for (let i = 0; i <= 8; i++) teeth.push([148 - i * 15.75, i % 2 ? 216 : 208])
      let t = P(poly([[22, 18], [148, 18], ...teeth, [22, 18]].slice(0, -1)), { f: C.paperLight })
      t += P(poly([[22, 18], [148, 18], [148, 50], [22, 50]]), { f: C.tomato })
      t += P(blob(85, 34, 6, 6, { n: 7 }), { f: C.paperLight, w: W.mid })
      t += ticketLines(34, 72, 182, 22)
      return t
    },
  },
  {
    name: 'order-ticket-long', w: 220, h: 520,
    title: 'The banquet ticket: a very long Order Ticket',
    desc: 'A very long paper order slip with a tomato red header, line after line of handwritten toppings with tick boxes, its end rolled up into a curl at the bottom.',
    draw: () => {
      let t = P(crClosed([[46, 18], [110, 17], [174, 18], [176, 140], [172, 260], [175, 380], [174, 440], [46, 440], [44, 380], [48, 260], [45, 140]]), { f: C.paperLight })
      t += P(poly([[46, 18], [174, 18], [174, 50], [46, 50]]), { f: C.tomato })
      t += P(blob(110, 34, 6, 6, { n: 7 }), { f: C.paperLight, w: W.mid })
      t += ticketLines(58, 72, 412, 20, 4)
      t += P(rr(40, 420, 142, 54, 27), { f: C.paperLight })
      t += P(blob(178, 447, 13, 26), { f: C.white, w: W.mid + 1 })
      t += P(curve([[178, 447], [182, 440], [178, 434], [172, 444], [176, 456], [186, 452]], 0.3), { w: W.fine + 0.5 })
      t += P(curve([[50, 430], [170, 430]], 0.5), { s: C.steelDark, w: W.fine })
      return t
    },
  },
  {
    name: 'order-book', w: 300, h: 220,
    title: 'The order book',
    desc: 'An open order book with a tomato red cover and a basil green ribbon. Both pages hold rows of handwritten figures, and the last line on the right page reads 0.0 in red.',
    draw: () => {
      let t = P(poly([[12, 40], [150, 52], [288, 40], [292, 198], [150, 208], [8, 198]]), { f: C.tomato })
      t += P(crClosed([[20, 30], [86, 34], [150, 46], [150, 120], [150, 194], [84, 184], [18, 186], [19, 110]]), { f: C.paperLight })
      t += P(crClosed([[280, 30], [214, 34], [150, 46], [150, 120], [150, 194], [216, 184], [282, 186], [281, 110]]), { f: C.paperLight })
      t += P(curve([[150, 46], [150, 194]], 0.3), { w: W.mid })
      for (let i = 0; i < 6; i++) t += scribble(34, 128 - (i % 3) * 14, 64 + i * 20, { w: W.fine + 0.5 })
      for (let i = 0; i < 3; i++) t += scribble(170, 262 - (i % 2) * 18, 64 + i * 20, { w: W.fine + 0.5 })
      t += P(curve([[170, 128], [268, 126]], 0.4), { s: C.inkSoft, w: W.fine + 0.5 })
      t += P(blob(196, 156, 11, 16, { n: 9 }), { s: C.tomato, w: W.mid + 1.5 })
      t += P(blob(219, 170, 2.8, 2.8, { n: 6 }), { f: C.tomato, s: null })
      t += P(blob(242, 156, 11, 16, { n: 9 }), { s: C.tomato, w: W.mid + 1.5 })
      t += P(curve([[180, 182], [262, 180]], 0.4), { s: C.tomato, w: W.mid })
      t += P(poly([[152, 44], [162, 44], [164, 214], [157, 206], [150, 214]]), { f: C.basil, w: W.mid })
      return t
    },
  },
  {
    name: 'prep-table', w: 560, h: 300,
    title: 'The prep table',
    desc: 'A long wooden prep table seen from the front, its butcher block top ready for toppings. Steel legs stand on a low shelf holding a flour sack and two stacked bowls.',
    draw: () => {
      let t = ''
      t += P(rr(36, 90, 26, 196, 6), { f: C.steel }) + P(rr(498, 90, 26, 196, 6), { f: C.steel })
      t += P(rr(28, 226, 504, 16, 5), { f: C.steelDark })
      t += P(crClosed([[86, 226], [82, 196], [90, 174], [104, 164], [116, 168], [130, 164], [142, 176], [148, 198], [144, 226]]), { f: C.white })
      t += P(curve([[100, 176], [134, 176]], 0.4), { s: C.crust, w: W.mid })
      t += P(curve([[98, 200], [132, 200]], 0.6), { s: C.basil, w: W.mid })
      t += P(crClosed([[346, 204], [424, 204], [416, 218], [402, 226], [368, 226], [354, 218]]), { f: C.basilTint })
      t += P(crClosed([[354, 186], [416, 186], [410, 198], [398, 204], [372, 204], [360, 198]]), { f: C.tomatoTint })
      t += P(rr(30, 280, 38, 12, 5), { f: C.inkSoft }) + P(rr(492, 280, 38, 12, 5), { f: C.inkSoft })
      t += P(poly([[46, 26], [514, 26], [546, 62], [14, 62]]), { f: C.wood })
      for (const [y, a, b] of [[36, 90, 300], [44, 220, 470], [52, 60, 210], [40, 360, 500], [54, 300, 520]]) {
        const pts = []
        for (let x = a; x <= b; x += 30) pts.push([x, y + Math.sin(x / 40) * 1.6])
        t += P(curve(pts, 0.5), { s: C.crust, w: W.fine, op: 0.8 })
      }
      t += P(poly([[14, 62], [546, 62], [546, 92], [14, 92]]), { f: C.crust })
      for (let x = 50; x < 540; x += 62) t += P(curve([[x, 70], [x + 18, 70]], 0.4), { s: C.wood, w: W.fine + 0.5 })
      t += P(rr(14, 92, 532, 10, 3), { f: 'url(#lls-hatch)', s: null })
      return t
    },
  },
  {
    name: 'scale-fine', w: 240, h: 260,
    title: 'The fine scale',
    desc: 'A neat kitchen weighing scale in basil green with a small steel pan and a cream dial packed with fine tick marks, its thin red needle reading a precise weight.',
    draw: () => {
      let t = P(rr(108, 100, 24, 26, 4), { f: C.steelDark })
      t += P(crClosed([[56, 88], [120, 84], [184, 88], [172, 104], [120, 108], [68, 104]]), { f: C.steel })
      t += P(rr(42, 232, 34, 16, 6), { f: C.inkSoft }) + P(rr(164, 232, 34, 16, 6), { f: C.inkSoft })
      t += P(poly([[54, 120], [186, 120], [204, 238], [36, 238]]), { f: C.basil })
      t += P(blob(120, 178, 50, 50, { n: 16 }), { f: C.paperLight })
      for (let i = 0; i <= 40; i++) {
        const a = ((150 + i * 6) * Math.PI) / 180, big = i % 5 === 0
        const r0 = big ? 34 : 39, r1 = 44
        t += P(`M${(120 + Math.cos(a) * r0).toFixed(1)} ${(178 + Math.sin(a) * r0).toFixed(1)}L${(120 + Math.cos(a) * r1).toFixed(1)} ${(178 + Math.sin(a) * r1).toFixed(1)}`, { w: big ? 2.5 : 1.4 })
      }
      const n = (253 * Math.PI) / 180
      t += P(curve([[120, 178], [120 + Math.cos(n) * 40, 178 + Math.sin(n) * 40]], 0.2), { s: C.tomato, w: W.mid })
      t += P(blob(120, 178, 5, 5, { n: 6 }), { f: C.ink, s: null })
      t += P(rr(96, 208, 48, 10, 3), { f: C.basilTint, w: W.fine })
      return t
    },
  },
  {
    name: 'scale-coarse', w: 240, h: 260,
    title: 'The coarse scale',
    desc: 'A cheap, chunky dough coloured weighing scale with a big dented steel bowl, a taped up corner and a dial with only five thick tick marks, its fat needle stuck on the nearest mark.',
    draw: () => coarseScale(),
  },
  {
    name: 'pantry-ledger', w: 380, h: 300,
    title: 'The Pantry Ledger',
    desc: 'A wooden card file box packed with cards behind coloured tabs. One card is pulled up out of the box, showing far more lines than a recipe card, too many to count, each a plain bar with no topping beside it.',
    draw: () => {
      let t = ''
      const tabs = [C.tomato, C.cheese, C.basil, C.olive, C.dough, C.tomatoTint, C.basilTint]
      const xs = [38, 80, 122, 186, 226, 264]
      xs.forEach((x, i) => {
        const y = 92 + (i % 2) * 10
        t += P(rr(x + 4 + (i % 3) * 18, y - 16, 30, 20, 4), { f: tabs[i], w: W.mid })
        t += P(rr(x, y, 78, 80, 5), { f: C.paperLight, w: W.mid + 1 })
      })
      // the card pulled up
      t += `<g transform="rotate(-6 190 80)">`
      t += P(rr(136, 20, 112, 132, 7), { f: C.white })
      t += P(curve([[146, 42], [238, 42]], 0.4), { s: C.tomato, w: W.mid })
      t += manyLines(148, 52, 2, 11, 8, 40, 48)
      t += `</g>`
      t += P(poly([[24, 146], [356, 146], [346, 286], [34, 286]]), { f: C.wood })
      t += P(curve([[24, 150], [356, 150]], 0.6), { s: C.crust, w: 8 })
      t += P(rr(136, 178, 108, 54, 7), { f: C.paperLight })
      t += P(blob(160, 205, 14, 14), { f: C.crust, w: W.mid }) + P(blob(160, 205, 9, 9), { f: C.tomato, s: null })
      t += scribble(182, 226, 196, { w: W.fine + 0.5 }) + scribble(182, 216, 214, { w: W.fine + 0.5 })
      t += P(crClosed([[166, 252], [214, 252], [208, 266], [172, 266]]), { f: C.cheese, w: W.mid + 1 })
      for (const [x, y, l] of [[60, 180, 40], [270, 200, 46], [80, 250, 30], [272, 262, 36]]) t += P(curve([[x, y], [x + l / 2, y - 2], [x + l, y]], 0.4), { s: C.crust, w: W.fine + 0.5 })
      return t
    },
  },
  {
    name: 'recipe-card', w: 220, h: 160,
    title: 'A recipe card from the Pantry Ledger',
    desc: 'One index card with a red rule under a handwritten title and a tiny pizza in the corner. Three bars in tomato, cheese and basil show how much of each flavour the recipe holds.',
    draw: () => {
      let t = P(rr(14, 14, 192, 132, 8), { f: C.white })
      for (const y of [64, 88, 112]) t += P(curve([[22, y + 16], [198, y + 16]], 0.4), { s: C.basilTint, w: W.fine })
      t += P(curve([[22, 46], [198, 46]], 0.4), { s: C.tomato, w: W.mid })
      t += scribble(30, 118, 30, { s: C.ink })
      t += P(blob(178, 30, 11, 11), { f: C.crust, w: W.mid }) + P(blob(178, 30, 7, 7), { f: C.tomato, s: null }) + P(blob(180, 28, 2.5, 2.5, { n: 6 }), { f: C.white, s: null })
      t += P(blob(34, 70, 7, 7), { f: C.tomato, w: W.fine + 0.5 }) + P(rr(50, 63, 120, 14, 4), { f: C.tomato, w: W.mid })
      t += P(poly([[27, 101], [41, 94], [41, 101]]), { f: C.cheese, w: W.fine + 0.5 }) + P(rr(50, 89, 78, 14, 4), { f: C.cheese, w: W.mid })
      t += P(leaf(28, 124, 15, 9, -20), { f: C.basil, w: W.fine + 0.5 }) + P(rr(50, 115, 44, 14, 4), { f: C.basil, w: W.mid })
      return t
    },
  },
  {
    name: 'tally-board', w: 320, h: 240,
    title: 'The tally board',
    desc: 'A small chalkboard in a wooden frame hung on a string from a nail, with chalk tally marks in bundles of five and a stick of chalk on its ledge.',
    draw: () => {
      let t = P(curve([[160, 12], [100, 38]], 0.3), { s: C.inkSoft, w: W.mid }) + P(curve([[160, 12], [220, 38]], 0.3), { s: C.inkSoft, w: W.mid })
      t += P(rr(30, 36, 260, 176, 12), { f: C.crust })
      t += P(rr(46, 52, 228, 144, 6), { f: C.board, w: W.mid + 1 })
      t += P(blob(160, 12, 6, 6, { n: 6 }), { f: C.steelDark, w: W.mid })
      const group = (x0, y0, n) => {
        let g = ''
        for (let i = 0; i < Math.min(n, 4); i++) g += P(curve([[x0 + i * 12 + J(1.5), y0], [x0 + i * 12 + J(1.5), y0 + 44]], 0.5), { s: C.paperLight, w: 4.5 })
        if (n === 5) g += P(curve([[x0 - 8, y0 + 38], [x0 + 46, y0 + 6]], 0.5), { s: C.paperLight, w: 4.5 })
        return g
      }
      t += group(70, 74, 5) + group(140, 74, 5) + group(210, 74, 5) + group(70, 134, 5) + group(140, 134, 2)
      t += P(blob(234, 160, 22, 12), { f: C.paperLight, s: null, op: 0.12 })
      t += P(rr(40, 208, 240, 12, 4), { f: C.crust, w: W.mid + 1 })
      t += P(rr(206, 198, 30, 11, 4), { f: C.white, w: W.mid })
      return t
    },
  },
  {
    name: 'oven', w: 380, h: 360,
    title: 'The oven',
    desc: 'A wood fired pizza oven: a terracotta dome with a steel chimney, a brick arch round a glowing fire of red and yellow flames on two logs, standing on a stone hearth.',
    draw: () => {
      let t = P(rr(250, 10, 40, 120, 6), { f: C.steel }) + P(rr(244, 58, 52, 14, 4), { f: C.steelDark })
      t += P(rr(20, 298, 340, 52, 12), { f: C.steel })
      for (const [x, y, l] of [[44, 322, 50], [150, 330, 60], [262, 320, 52]]) t += P(curve([[x, y], [x + l, y + 1]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
      const pts = []
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI + (i / 14) * Math.PI
        pts.push([190 + Math.cos(a) * 166 + J(1.2), 302 + Math.sin(a) * 226 + J(1.2)])
      }
      pts.push([250, 303], [130, 303])
      t += P(crClosed(pts), { f: C.dome })
      for (const [x, y, l] of [[84, 150, 26], [262, 132, 30], [64, 236, 20], [300, 214, 22], [140, 104, 18], [318, 270, 16], [52, 284, 18], [210, 96, 20]]) {
        t += P(curve([[x, y], [x + l / 2, y - 1.5], [x + l, y]], 0.4), { s: C.brick, w: W.mid })
      }
      t += P(arch(190, 300, 90, 102), { f: C.brick })
      t += P(arch(190, 300, 66, 76), { f: C.soot, w: W.mid + 1 })
      for (let i = 1; i < 9; i++) {
        const a = Math.PI + (i / 9) * Math.PI
        t += P(curve([[190 + Math.cos(a) * 68, 300 + Math.sin(a) * 78], [190 + Math.cos(a) * 88, 300 + Math.sin(a) * 100]], 0.3), { w: W.mid })
      }
      t += flames(190, 292, 46, 62)
      t += P(curve([[146, 294], [232, 292]], 0.4), { s: C.crust, w: 9 }) + P(curve([[150, 296], [230, 294]], 0.4), { s: C.ink, w: W.fine, op: 0.6 })
      return t
    },
  },
]
