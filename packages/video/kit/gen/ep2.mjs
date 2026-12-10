// The pieces MATH 101 episode 2 (Matrices) needs beyond the v3 kit, as the
// flow plan's cast and prop map marks them NEW: ruled conversion charts with
// set rows and columns, the recipe card laid flat, its torn variant and the
// torn strip, the score card of three bars (never topping coloured), the
// single bar card, the menu with three score boxes, and the minus cell.
// Words and numbers are never drawn here; the video lays them over.
import { C, W, P, J, blob, rr, poly, curve } from './lib.mjs'
import { scribble, coarseScale } from './props.mjs'
import { lineMark, card4, pin } from './v3.mjs'

// One geometry for every chart and every flat card, so a card's lines sit
// exactly under a chart's columns. src/scenes.py holds the same numbers.
export const G = { m: 14, label: 84, cw: 104, ch: 60, head: 46 }
const BAR = ['#C4472F', C.cheese, C.basil, C.cream]   // mozzarella as on the Vectors cards, #F2CF5B

/** A conversion chart: a header band, a label column, rows by cols ruled cells. No pins, no writing. */
function chart(rows, cols, o = {}) {
  const L = o.plain ? 0 : G.label, H = o.plain ? 0 : G.head
  const x0 = G.m, y0 = G.m, x1 = x0 + L + cols * G.cw, y1 = y0 + H + rows * G.ch
  let t = P(poly([[x0, y0], [x1, y0 - 1], [x1 + 1, y1], [x0 - 1, y1 + 1]]), { f: C.paperLight })
  if (H) {
    t += P(poly([[x0 + 2.5, y0 + 2.5], [x1 - 2.5, y0 + 2], [x1 - 2.5, y0 + H], [x0 + 2.5, y0 + H]], true, 0.4), { f: C.doughTint, s: null })
    t += P(curve([[x0, y0 + H], [(x0 + x1) / 2, y0 + H - 1], [x1, y0 + H]], 0.5), { w: W.mid })
  }
  if (L) t += P(curve([[x0 + L, y0 + H], [x0 + L + 0.6, (y0 + H + y1) / 2], [x0 + L, y1 - 2]], 0.5), { w: W.mid })
  for (let c = 1; c < cols; c++) {
    const x = x0 + L + c * G.cw, fresh = o.fresh === c
    t += P(curve([[x, y0 + (fresh ? 3 : H + 2)], [x + J(1), (y0 + H + y1) / 2], [x, y1 - 2]], 0.5), fresh ? { w: W.mid + 1 } : { s: C.inkSoft, w: W.fine + 0.5 })
  }
  for (let r = 1; r < rows; r++) {
    const y = y0 + H + r * G.ch
    t += P(curve([[x0 + 2, y], [(x0 + x1) / 2, y + J(1)], [x1 - 2, y]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 })
  }
  return t
}
const chartPiece = (name, rows, cols, what, o = {}) => ({
  name, w: 2 * G.m + (o.plain ? 0 : G.label) + cols * G.cw, h: 2 * G.m + (o.plain ? 0 : G.head) + rows * G.ch,
  title: `A conversion chart, ${rows} by ${cols}`,
  desc: `A conversion chart ruled by hand into ${rows} ${rows === 1 ? 'row' : 'rows'} and ${cols} columns${o.plain ? ', with no header and no label column' : ' under a header band, with a label column at the left'}. ${what} Nothing is written on it.`,
  draw: () => chart(rows, cols, o),
})

// The tear: one ragged edge, shared by the torn card and the strip so they fit.
const RAG = [[2, 0], [-7, 15], [6, 31], [-6, 49], [7, 66], [-5, 85], [3, 104]]
const CARD_H = 104

/** A vertical bar of n whole units standing on a base line, ticked so the count can be read. */
function unitBarV(cx, base, n, fill) {
  if (!n) return ''
  const u = 13, w = 30
  let t = P(rr(cx - w / 2, base - n * u, w, n * u, 4), { f: fill, w: W.mid })
  for (let i = 1; i < n; i++) t += P(curve([[cx - w / 2 + 1.5, base - i * u], [cx + w / 2 - 1.5, base - i * u]], 0.15), { w: W.mid * 0.55 })
  return t
}
const column = (i, x, n) => unitBarV(x, G.m + 70, n, BAR[i]) + lineMark(i, x, G.m + 87)

/** The recipe card laid flat: its four lines side by side, one per chart column. part: whole, torn or strip. */
function flatCard(counts, part = 'whole') {
  const x0 = G.m, y0 = G.m
  let t = ''
  if (part === 'strip') {
    const edge = RAG.map(([dx, dy]) => [x0 + dx, y0 + dy])
    t += P(poly([...edge, [x0 + G.cw, y0 + CARD_H], [x0 + G.cw, y0]], true, 0.6), { f: C.white })
    t += P(curve([[x0 + 10, y0 + 74], [x0 + G.cw - 6, y0 + 74]], 0.4), { s: C.basilTint, w: W.fine })
    return t + column(3, x0 + G.cw / 2, counts[3])
  }
  const n = part === 'torn' ? 3 : 4, x1 = x0 + n * G.cw
  if (part === 'torn') t += P(poly([[x0, y0], ...RAG.map(([dx, dy]) => [x1 + dx, y0 + dy]), [x0, y0 + CARD_H]], true, 0.6), { f: C.white })
  else t += P(rr(x0, y0, 4 * G.cw, CARD_H, 8), { f: C.white })
  t += P(curve([[x0 + 8, y0 + 74], [x1 - 10, y0 + 74]], 0.4), { s: C.basilTint, w: W.fine })
  for (let i = 0; i < n; i++) t += column(i, x0 + (i + 0.5) * G.cw, counts[i])
  return t
}
const FLAT = { margherita: [3, 4, 1, 0], funghi: [3, 4, 0, 4] }
const say = (c) => `tomato ${c[0]}, mozzarella ${c[1]}, basil ${c[2]}, mushroom ${c[3]}`
const flatPieces = Object.entries(FLAT).flatMap(([k, c]) => [
  { name: `card-flat-${k}`, w: 2 * G.m + 4 * G.cw, h: 2 * G.m + CARD_H, title: `The ${k} card, laid flat`, desc: `The recipe card of the ${k} laid flat, its four lines side by side as standing bars of whole units over their topping marks: ${say(c)}. A line that counts zero has no bar.`, draw: () => flatCard(c) },
  { name: `card-flat-${k}-torn`, w: 2 * G.m + 3 * G.cw + 10, h: 2 * G.m + CARD_H, title: `The ${k} card, laid flat and torn`, desc: `The ${k} card laid flat with its mushroom line torn off: three lines left, and a ragged right edge.`, draw: () => flatCard(c, 'torn') },
  { name: `strip-${k}`, w: 2 * G.m + G.cw, h: 2 * G.m + CARD_H, title: `The strip torn off the ${k} card`, desc: `One card line, the mushroom line of the ${k} (${c[3]}), with a ragged left edge that fits the torn card.`, draw: () => flatCard(c, 'strip') },
])

// The score card of three bars: sweet, salty, fresh. Dough coloured bars, so a
// flavour score never sits on a topping's colour.
const SCORES = { margherita: [10, 4, 6], funghi: [10, 8, 3], loaded: [26, 18, 10] }
const scoreBar = (x, y, len, h = 14) => P(rr(x, y - h / 2, len, h, 4), { f: C.dough, w: W.mid })
function scoreCard(s) {
  let t = P(rr(14, 14, 192, 132, 8), { f: C.white })
  for (const y of [64, 96]) t += P(curve([[22, y + 16], [198, y + 16]], 0.4), { s: C.steel, w: W.fine })
  t += P(curve([[22, 40], [198, 40]], 0.4), { s: C.crust, w: W.mid })
  t += scribble(30, 96, 27, { s: C.ink })
  s.forEach((n, i) => { t += scoreBar(74, 62 + i * 32, n * 4.6) })
  return t
}
function scoreFlat(s) {
  let t = P(rr(G.m, G.m, 3 * G.cw, CARD_H, 8), { f: C.white })
  t += P(curve([[G.m + 8, G.m + 74], [G.m + 3 * G.cw - 10, G.m + 74]], 0.4), { s: C.steel, w: W.fine })
  s.forEach((n, i) => { t += P(rr(G.m + (i + 0.5) * G.cw - 15, G.m + 70 - n * 5, 30, n * 5, 4), { f: C.dough, w: W.mid }) })
  return t
}
const scorePieces = Object.entries(SCORES).map(([k, s]) => ({
  name: `score-card-${k}`, w: 220, h: 160, title: `The score card of the ${k}`,
  desc: `A score card of three bars, sweet, salty and fresh from the top, in plain dough colour so that none reads as a topping: ${s.join(', ')}.`,
  draw: () => scoreCard(s),
})).concat(['margherita', 'funghi'].map((k) => ({
  name: `score-flat-${k}`, w: 2 * G.m + 3 * G.cw, h: 2 * G.m + CARD_H, title: `The score card of the ${k}, laid flat`,
  desc: `The score card of the ${k} laid flat, its three bars standing side by side, one per column of the menu chart: ${SCORES[k].join(', ')}.`,
  draw: () => scoreFlat(SCORES[k]),
})), [{
  name: 'single-bar-card', w: 2 * G.m + G.cw, h: 2 * G.m + CARD_H, title: 'The single bar card',
  desc: 'A card of one line, laid flat: a single dough coloured bar, the one number a chart of one row gives out. No number is written on it.',
  draw: () => P(rr(G.m, G.m, G.cw, CARD_H, 8), { f: C.white }) + P(curve([[G.m + 8, G.m + 74], [G.m + G.cw - 10, G.m + 74]], 0.4), { s: C.steel, w: W.fine }) + P(rr(G.m + G.cw / 2 - 15, G.m + 20, 30, 50, 4), { f: C.dough, w: W.mid }),
}])

const box = (x, y) => P(rr(x, y, 56, 40, 4), { f: C.white, w: W.mid })
export const MENU = { xs: [300, 396, 492], ys: [112, 196] }
const paperPieces = [
  {
    name: 'menu-scores', w: 600, h: 300, title: 'The menu with three score boxes',
    desc: 'A strip of menu under a tomato red band, listing two pizzas with three empty score boxes beside each. Nothing is written in a box.',
    draw: () => {
      let t = P(rr(14, 14, 572, 272, 8), { f: C.paperLight }) + P(rr(22, 22, 556, 34, 5), { f: C.tomato, w: W.mid })
      t += scribble(40, 150, 39, { s: C.white })
      for (const y of MENU.ys) for (const x of MENU.xs) t += box(x, y)
      return t
    },
  },
  { name: 'score-box', w: 80, h: 64, title: 'An empty score box', desc: 'One empty score box from the menu.', draw: () => box(12, 12) },
  { name: 'pin', w: 24, h: 24, title: 'A pin', desc: 'One steel pin, the pin that holds every chart to the wall.', draw: () => pin(12, 12) },
  {
    name: 'minus-cell', w: G.cw, h: G.ch, title: 'A cell below zero',
    desc: 'One chart cell on a flat tomato tint, carrying a minus sign in ink and no number.',
    draw: () => P(poly([[3, 3], [G.cw - 3, 3], [G.cw - 3, G.ch - 3], [3, G.ch - 3]], true, 0.3), { f: C.tomatoTint, s: null }) + P(curve([[G.cw / 2 - 16, G.ch / 2], [G.cw / 2 + 16, G.ch / 2]], 0.4), { w: W.out }),
  },
  {
    name: 'recipe-card-sweet-row', w: 240, h: 204, title: 'The sweet row, as a recipe card',
    desc: 'The sweet row of the flavour chart drawn as a recipe card of four lines in the toppings\' order: 2, 1, 0, 0.',
    draw: () => card4([2, 1, 0, 0], false),
  },
  {
    name: 'scale-coarse-between', w: 240, h: 260, title: 'The coarse scale, needle between two cut lines',
    desc: 'The coarse scale of the kit with its fat needle resting in the gap between two neighbouring cut lines. No number is written on the dial.',
    draw: () => coarseScale(240),
  },
]

export const ep2 = [
  chartPiece('chart-3x3', 3, 3, 'Three flavour rows, three topping columns.'),
  chartPiece('chart-3x4', 3, 4, 'Three flavour rows, four topping columns; the fourth column is ruled on in fresh, heavier ink.', { fresh: 3 }),
  chartPiece('chart-1x3', 1, 3, 'The menu chart: one row, three columns.'),
  chartPiece('chart-1x4', 1, 4, 'The joined chart: one row, four columns.'),
  chartPiece('chart-plain-3x4', 3, 4, 'A bare grid: what a matrix allows.', { plain: true }),
  ...flatPieces, ...scorePieces, ...paperPieces,
]
