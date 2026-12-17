// The pieces MATH 101 episode 5 (Sequences) needs beyond the kit, as the flow plan's "NEW kit pieces
// needed" lists them (episodes/math-101/sequences/flow-plan.md): the customers, the Shift Manager, the
// line cook and the head office analyst; the kiosk; the basket and its items; the tile at any width;
// the dashboard and its video call window; the small basket in four states; the ruler from 0 to 1; the
// clipboard; the Order Wheel and the temperature dial; the scribbled score cards; the pass's flag with
// its log note; the item card. Cast, pizzas, the printed pass, the order book, the tally board and the
// dashed chalk outline already exist and are reused. Words and numbers are never drawn here; the video
// lays them over. No piece uses a transform or an arc command, so every point is its own coordinate.
import { C, W, P, J, blob, rr, poly, curve, crClosed, eyes, smile, blush, brows } from './lib.mjs'
import { person, cap, toque } from './cast.mjs'
import { scribble } from './props.mjs'

const at = (cx, cy, r, deg) => [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r]
const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')

// ------------------------------------------------------------ the tile, at any width

export const TILE = { w: 240, h: 96, m: 8 }
const TINT = { item: C.doughTint, letter: C.basilTint, word: C.tomatoTint }
/**
 * One tile of a suggestion row or a next choice, w wide and h tall, its top left at (x0, y0). The width is the
 * share: the sides and ends are drawn at exactly w, the face inside keeps to the tile's middle and shrinks to fit.
 * Faces: item (a small plate), letter (a blank square for a letter to be laid on) and word (ruled strokes
 * for a word). Nothing is written.
 */
export function tile(w, face, h = TILE.h, x0 = TILE.m, y0 = TILE.m) {
  const cx = x0 + w / 2, cy = y0 + h / 2
  let svg = P(rr(x0, y0, w, h, Math.min(16, w / 3)), { f: TINT[face], w: W.mid })
  const room = Math.min(h * 0.62, w * 0.62)
  if (face === 'item') svg += P(blob(cx, cy, room / 2, room / 2, { n: 9, j: 0.3 }), { f: C.white, w: W.fine + 0.5 }) + P(blob(cx, cy, room * 0.28, room * 0.28, { n: 7, j: 0.2 }), { f: C.doughTint, s: C.crust, w: W.fine })
  if (face === 'letter') svg += P(rr(cx - room / 2, cy - room / 2, room, room, 6), { f: C.white, w: W.fine + 0.5 })
  if (face === 'word') {
    const half = Math.max(4, Math.min(w * 0.3, 60))
    svg += P(curve([[cx - half, cy - 8], [cx + half, cy - 8]], 0.3), { s: C.inkSoft, w: W.mid }) + P(curve([[cx - half, cy + 10], [cx + half * 0.5, cy + 10]], 0.3), { s: C.inkSoft, w: W.mid })
  }
  return { svg, w, h }
}
const tilePieces = ['item', 'letter', 'word'].map((face) => ({
  name: `tile-${face}`, w: TILE.w + 2 * TILE.m, h: TILE.h + 2 * TILE.m, title: `A tile, ${face} face`,
  desc: `One tile of a row, drawn at its standard width with its ${face} face. The tile's width is its share, so the video draws it again at the width a scene needs and lays the item, letter or word over it. Nothing is written.`,
  draw: () => tile(TILE.w, face).svg,
}))

// ------------------------------------------------------------ the small basket in four states

const miniBody = () => P(poly([[8, 26], [62, 26], [54, 56], [16, 56]]), { f: C.wood }) +
  P(curve([[11, 36], [35, 38], [59, 36]], 0.3), { s: C.crust, w: W.fine }) + P(curve([[14, 47], [35, 49], [56, 47]], 0.3), { s: C.crust, w: W.fine }) +
  P(curve([[16, 26], [20, 8], [50, 8], [54, 26]], 0.4), { s: C.crust, w: W.mid + 1 })
const MINI = { lit: () => P(blob(35, 34, 36, 30, { n: 10, j: 1 }), { f: C.cheese, s: null }) + miniBody(),
  plain: miniBody,
  faint: () => `<g opacity="0.28">${miniBody()}</g>`,
  struck: () => `<g opacity="0.28">${miniBody()}</g>` + P(curve([[4, 58], [35, 34], [66, 8]], 0.4), { s: C.tomato, w: W.mid + 1 }) }
const MINI_SAY = { lit: 'lit by a warm glow: it holds the item being counted', plain: 'plain: counted, nothing said about it', faint: 'faint: thrown away, a ghost of itself', struck: 'faint and struck through with one tomato red stroke: thrown away' }
const miniPieces = Object.keys(MINI).map((s) => ({
  name: `basket-small-${s}`, w: 70, h: 64, title: `A small basket, ${s}`,
  desc: `One of the many small baskets of a pile, ${MINI_SAY[s]}. The four states share one frame and one shape, so a basket can change state where it lies. Nothing is written.`,
  draw: MINI[s],
}))

// ------------------------------------------------------------ the ruler and the Order Wheel

export const RULER = { w: 700, left: 30, right: 670 }
const rulerPiece = {
  name: 'ruler-0-1', w: RULER.w, h: 90, title: 'The ruler from none to all',
  desc: 'A short ruler: a long line with a tall mark at each end and three small marks between, bare. The left end is where a chance is never, the right end where it is always; the video writes the words at the ends and lays a mark on it. No numeral is drawn.',
  draw: () => P(curve([[RULER.left, 50], [RULER.w / 2, 50], [RULER.right, 50]], 0.4), { w: W.mid + 1 }) +
    [RULER.left, RULER.right].map((x) => P(curve([[x, 22], [x + J(0.5), 78]], 0.3), { w: W.mid + 1 })).join('') +
    [0.25, 0.5, 0.75].map((k) => { const x = RULER.left + (RULER.right - RULER.left) * k; return P(curve([[x, 38], [x, 62]], 0.3), { w: W.mid }) }).join(''),
}

// the wedges are the tiles of one row (next-scores-into-one-row.svg: 200, 150, 130, 100, 80, 60 of 720)
export const WHEEL = { r: 140, size: 320, shares: [200, 150, 130, 100, 80, 60].map((v) => v / 720) }
const wheelPiece = {
  name: 'order-wheel', w: WHEEL.size, h: WHEEL.size, title: 'The Order Wheel',
  desc: 'A round prize wheel cut into six wedges of unequal size, all in cheese yellow, the colour of the Head Chef, told apart by their ink outlines, the widest at the top right and the narrowest last, round a small hub: one wedge for each tile of a row of next choices, as wide as the tile. It never spins. Nothing is written.',
  draw: () => {
    const c = WHEEL.size / 2
    let a = 0, t = ''
    WHEEL.shares.forEach((s, i) => {
      const n = Math.max(2, Math.ceil((s * 360) / 6)), arc = Array.from({ length: n + 1 }, (_, j) => at(c, c, WHEEL.r, a + (s * 360 * j) / n))
      t += P(`M${c} ${c}L${pts(arc)}Z`, { f: C.cheese, w: W.mid, x: `data-wedge="${i}"` })
      a += s * 360
    })
    return t + P(blob(c, c, 16, 16, { n: 8 }), { f: C.paperLight, w: W.mid }) + P(blob(c, c, WHEEL.r + 8, WHEEL.r + 8, { n: 18, j: 0.6 }), { w: W.mid + 1 })
  },
}
const dialPiece = {
  name: 'temperature-dial', w: 240, h: 170, title: 'The temperature dial',
  desc: 'A half round dial in ink on a small ink stand, its face a paper coloured fan with a short mark at each end and a pivot at the bottom centre where a pointer sits. A left end and a right end are marked and nothing else: the video lays the pointer and the words flatter and sharper over it. No numeral is drawn.',
  draw: () => {
    const c = [120, 140], arc = Array.from({ length: 13 }, (_, j) => at(c[0], c[1], 100, -80 + (160 * j) / 12))
    return P(`M${c[0]} ${c[1]}L${pts(arc)}Z`, { f: C.paperLight, w: W.mid }) +
      [-80, 80].map((d) => P(curve([at(c[0], c[1], 78, d), at(c[0], c[1], 100, d)], 0.3), { w: W.mid + 1 })).join('') +
      [-40, 0, 40].map((d) => P(curve([at(c[0], c[1], 88, d), at(c[0], c[1], 100, d)], 0.3), { s: C.inkSoft, w: W.fine })).join('') +
      P(rr(92, 140, 56, 22, 5), { f: C.ink }) + P(blob(c[0], c[1], 9, 9, { n: 7 }), { f: C.ink, w: W.mid })
  },
}

// ------------------------------------------------------------ people

const facePlain = (v = {}) => (cx) => brows(cx, 92, 17, { tilt: v.tilt ?? 0 }) + eyes(cx, 110, 16) + smile(cx, 127, v.w ?? 11, v.d ?? 8) + blush(cx, 123, 28)
/** The clipboard: a wooden board, a blank sheet and a steel clip. Its top left at (x, y). */
const clipboard = (x, y, w, h) => P(rr(x, y, w, h, 8), { f: C.wood }) + P(rr(x + 10, y + 22, w - 20, h - 34, 4), { f: C.white, w: W.mid }) +
  P(rr(x + w / 2 - 20, y - 6, 40, 22, 6), { f: C.steelDark }) + P(blob(x + w / 2, y + 5, 4, 4, { n: 6 }), { f: C.steel, w: W.fine })
const apron = (cx, tw, fill) => P(poly([[cx - 28, 198], [cx + 28, 198], [cx + 32, 246], [cx + tw / 2 + 2, 336], [cx - tw / 2 - 2, 336], [cx - 32, 246]]), { f: fill }) +
  P(curve([[cx - 28, 200], [cx - 14, 172]]), { w: W.mid }) + P(curve([[cx + 28, 200], [cx + 14, 172]]), { w: W.mid })
const customer = (v) => person({
  w: 260, skin: v.skin, top: v.top, trousers: v.trousers, armL: 'down', armR: 'down',
  hair: (cx, cy, r) => ({ back: v.back ? P(blob(cx, cy + 10, r + 8, r + 12), { f: C.soot }) : '', front: cap(cx, cy, r, v.cut, C.soot, { bumps: v.bumps ?? 0 }) }),
  face: facePlain({ tilt: v.tilt }),
})
const peoplePieces = [
  { name: 'customer-a', w: 260, h: 400, title: 'A customer, short dark hair',
    desc: 'A customer at the kiosk in a basil green jumper and grey trousers with short dark hair and a calm smile, arms at the sides, ready to tap a screen.',
    draw: () => customer({ skin: C.skin4, top: C.basil, trousers: C.inkSoft, cut: -14 }) },
  { name: 'customer-b', w: 260, h: 400, title: 'A customer, long dark hair',
    desc: 'A customer at the kiosk in a tomato tinted top and dough coloured trousers with long dark hair falling behind the shoulders and a friendly smile, arms at the sides.',
    draw: () => customer({ skin: C.skin2, top: C.tomatoTint, trousers: C.dough, cut: -20, back: true, bumps: 3 }) },
  { name: 'shift-manager', w: 280, h: 400, title: 'The Shift Manager',
    desc: 'The Shift Manager in a white shirt with a steel name badge, a tomato red store cap with a short brim and dark trousers, a clipboard held across the body in both hands and a thoughtful smile.',
    draw: () => person({
      w: 280, skin: C.skin3, top: C.white, trousers: C.board, armL: 'hold', armR: 'hold',
      hair: (cx, cy, r) => ({ back: '', front: cap(cx, cy, r, -6, C.tomato) + P(poly([[cx - 52, cy - 8], [cx + 52, cy - 8], [cx + 60, cy + 2], [cx - 60, cy + 2]]), { f: C.brick }) }),
      body: (cx) => P(rr(cx + 14, 214, 30, 20, 4), { f: C.steel, w: W.fine + 0.5 }),
      held: (cx) => clipboard(cx - 38, 206, 76, 96),
      face: facePlain({ tilt: 2, w: 9, d: 6 }),
    }) },
  { name: 'line-cook', w: 280, h: 400, title: 'The line cook',
    desc: 'The line cook in a white jacket, a dough coloured apron and a white toque, holding a steel tray of garlic bread out in both hands and waiting, with a patient smile.',
    draw: () => person({
      w: 280, skin: C.skin1, top: C.white, trousers: C.inkSoft, armL: 'hold', armR: 'hold',
      hair: (cx, cy) => ({ back: '', front: toque(cx - 46, cy - 54, 92, 36) }),
      body: (cx, tw) => apron(cx, tw, C.dough),
      held: (cx) => P(rr(cx - 56, 232, 112, 22, 6), { f: C.steel }) +
        [-34, 0, 34].map((dx) => P(rr(cx + dx - 16, 212, 32, 24, 11), { f: C.dough }) + P(curve([[cx + dx - 8, 218], [cx + dx - 2, 232]], 0.3), { s: C.crust, w: W.fine }) + P(blob(cx + dx + 6, 222, 3, 3, { n: 6 }), { f: C.basil, s: null })).join(''),
      face: facePlain({ w: 10, d: 6 }),
    }) },
  { name: 'head-office-analyst', w: 280, h: 400, title: 'The head office analyst, standing',
    desc: 'The head office analyst standing in a basil tinted shirt and dark trousers, with short dark hair and round glasses, one arm bent as if pointing out a screen beside them, a calm smile.',
    draw: () => person({
      w: 280, skin: C.skin5, top: C.basilTint, trousers: C.board, armL: 'down', armR: 'up',
      hair: (cx, cy, r) => ({ back: '', front: cap(cx, cy, r, -16, C.soot, { bumps: 4 }) }),
      face: (cx) => brows(cx, 90, 17) + eyes(cx, 110, 14) + P(blob(cx - 16, 110, 15, 15, { n: 9 }), { s: C.ink, w: W.fine + 0.5 }) + P(blob(cx + 16, 110, 15, 15, { n: 9 }), { s: C.ink, w: W.fine + 0.5 }) +
        P(curve([[cx - 1, 110], [cx + 1, 110]], 0.2), { w: W.fine + 0.5 }) + smile(cx, 129, 10, 7) + blush(cx, 124, 30),
    }) },
  { name: 'head-office-analyst-seated', w: 300, h: 340, title: 'The head office analyst, at a desk',
    desc: 'The head office analyst seen from the waist up behind a wooden desk, in a basil tinted shirt with short dark hair and round glasses, hands on the desk in front of a video call.',
    draw: () => person({
      w: 300, skin: C.skin5, top: C.basilTint, trousers: C.board, seated: true, armL: 'down', armR: 'down',
      hair: (cx, cy, r) => ({ back: '', front: cap(cx, cy, r, -16, C.soot, { bumps: 4 }) }),
      face: (cx) => brows(cx, 90, 17) + eyes(cx, 110, 14) + P(blob(cx - 16, 110, 15, 15, { n: 9 }), { s: C.ink, w: W.fine + 0.5 }) + P(blob(cx + 16, 110, 15, 15, { n: 9 }), { s: C.ink, w: W.fine + 0.5 }) +
        P(curve([[cx - 1, 110], [cx + 1, 110]], 0.2), { w: W.fine + 0.5 }) + smile(cx, 129, 10, 7) + blush(cx, 124, 30),
      after: (cx) => P(rr(cx - 140, 262, 280, 70, 8), { f: C.wood }) + P(curve([[cx - 132, 276], [cx + 132, 276]], 0.5), { s: C.crust, w: W.fine }),
    }) },
]

// ------------------------------------------------------------ the kiosk

export const kioskFrame = () => P(rr(110, 482, 140, 26, 8), { f: C.steelDark }) + P(rr(162, 350, 36, 140, 6), { f: C.steel }) +
  P(rr(36, 16, 288, 350, 28), { f: C.steel }) + P(rr(54, 34, 252, 314, 12), { f: C.board, w: W.mid + 1 }) +
  P(rr(64, 44, 232, 294, 8), { f: C.paperLight, w: W.mid }) + P(blob(180, 358, 6, 6, { n: 6 }), { f: C.tomato, s: null }) + P(rr(130, 8, 100, 14, 6), { f: C.steelDark })
const kioskPieces = [
  { name: 'kiosk', w: 360, h: 520, title: 'The kiosk',
    desc: 'A standing ordering kiosk with a steel body on a post and a foot: a wide screen in a dark bezel, the top part of the screen a plain panel where the basket is shown and the lower part a band where the suggestion row goes. A tomato red light at its chin. Nothing is written on it.',
    draw: () => kioskFrame() + P(rr(76, 56, 208, 164, 8), { f: C.white, w: W.fine + 0.5 }) + P(rr(76, 236, 208, 90, 8), { f: C.doughTint, s: C.crust, w: W.fine, x: 'stroke-dasharray="8 7"' }) },
  { name: 'kiosk-menu', w: 360, h: 520, title: 'The kiosk, menu view',
    desc: 'The same kiosk showing its menu opening view: a header strip, then a list of best sellers as four rows each with a small round picture and a ruled line, above the band where the suggestion row goes. Nothing is written on it.',
    draw: () => kioskFrame() + P(rr(76, 54, 208, 34, 6), { f: C.tomatoTint, w: W.fine + 0.5 }) +
      [0, 1, 2, 3].map((i) => P(blob(98, 112 + i * 38, 11, 11, { n: 8, j: 0.4 }), { f: C.doughTint, s: C.crust, w: W.fine }) + scribble(120, 262, 112 + i * 38, { w: W.mid })).join('') +
      P(rr(76, 270, 208, 56, 8), { f: C.doughTint, s: C.crust, w: W.fine, x: 'stroke-dasharray="8 7"' }) },
]

// ------------------------------------------------------------ the basket, its items, the label

const basketPieces = [
  { name: 'basket', w: 220, h: 170, title: 'The basket',
    desc: 'A wide wicker shopping basket with a woven body in straw colours and a curved handle over the top, empty and open, large enough to hold a pizza, a loaf and a can. Nothing is written on it.',
    draw: () => P(curve([[36, 62], [50, 8], [170, 8], [184, 62]], 0.6), { s: C.crust, w: 9 }) +
      P(poly([[10, 62], [210, 62], [188, 160], [32, 160]]), { f: C.wood }) + [84, 108, 132].map((y) => P(curve([[16 + (y - 62) * 0.2, y], [110, y + 4], [204 - (y - 62) * 0.2, y]], 0.5), { s: C.crust, w: W.fine + 0.5 })).join('') +
      [60, 100, 140].map((x) => P(curve([[x, 66], [x + (x - 110) * 0.15, 156]], 0.5), { s: C.crust, w: W.fine })).join('') + P(rr(8, 54, 204, 14, 6), { f: C.dough }) },
  { name: 'item-pepperoni-large', w: 130, h: 130, title: 'A large pepperoni pizza',
    desc: 'A whole large pizza seen from above: a golden crust, melted cheese and seven round slices of pepperoni, tomato red with darker flecks. It is the item that starts the basket.',
    draw: () => P(blob(65, 65, 58, 58, { n: 16, j: 1 }), { f: C.dough }) + P(blob(65, 65, 48, 48, { n: 14, j: 1.2 }), { f: C.cheese }) +
      [[65, 65], [42, 48], [90, 46], [46, 86], [88, 84], [65, 36], [66, 96]].map(([x, y]) => P(blob(x, y, 10, 10, { n: 8, j: 0.5 }), { f: C.tomato }) + P(blob(x - 3, y - 2, 2, 2, { n: 5 }), { f: C.brick, s: null }) + P(blob(x + 3, y + 3, 1.8, 1.8, { n: 5 }), { f: C.brick, s: null })).join('') },
  { name: 'item-garlic-bread', w: 130, h: 130, title: 'Garlic bread',
    desc: 'A long loaf of garlic bread lying at a slant, golden brown with slanted cuts across it and flecks of green herb and pale butter in the cuts.',
    draw: () => P(poly([[14, 84], [28, 42], [118, 52], [112, 96]]), { f: C.dough }) + P(curve([[18, 78], [66, 90], [108, 90]], 0.5), { s: C.crust, w: W.mid }) +
      [0, 1, 2, 3].map((i) => P(curve([[40 + i * 20, 48 + i * 2], [34 + i * 20, 86 + i * 2]], 0.5), { s: C.crust, w: W.fine + 0.5 }) + P(blob(46 + i * 20, 68 + i * 2, 3, 3, { n: 6 }), { f: C.basil, s: null })).join('') },
  { name: 'item-cola', w: 130, h: 130, title: 'A can of cola',
    desc: 'An upright can of cola, tomato red with a white band round its middle and a steel top with a ring pull, standing alone.',
    draw: () => P(rr(40, 18, 50, 100, 10), { f: C.tomato }) + P(rr(40, 56, 50, 24, 2), { f: C.white, w: W.mid }) + P(blob(65, 20, 25, 7, { n: 9, j: 0.3 }), { f: C.steel }) + P(blob(65, 20, 8, 3, { n: 6, j: 0.2 }), { f: C.steelDark, s: null }) + P(curve([[48, 30], [47, 100]], 0.4), { s: C.blush, w: W.mid, op: 0.7 }) },
  { name: 'item-wings', w: 130, h: 130, title: 'Chicken wings',
    desc: 'Three glazed chicken wings piled together, brown and glossy with a pale bone showing at the end of each.',
    draw: () => [[44, 80, -20], [84, 78, 15], [64, 50, 0]].map(([x, y, r]) => P(blob(x, y, 24, 17, { n: 10, j: 1, rot: r }), { f: C.brick }) + P(blob(x + (x < 60 ? -20 : x > 70 ? 20 : 0), y + (y < 60 ? -12 : 8), 6, 6, { n: 6 }), { f: C.cream }) + P(curve([[x - 8, y - 3], [x + 6, y + 4]], 0.4), { s: C.crust, w: W.fine, op: 0.8 })).join('') },
  { name: 'item-ice-cream', w: 130, h: 130, title: 'A tub of ice cream',
    desc: 'A round tub of ice cream, white with a tomato tinted band round it and a dough coloured lid, with a small wooden spoon leaning on the rim.',
    draw: () => P(poly([[22, 54], [108, 54], [98, 116], [32, 116]]), { f: C.white }) + P(poly([[25, 74], [105, 74], [101, 96], [29, 96]]), { f: C.tomatoTint, s: null }) +
      P(blob(65, 52, 46, 12, { n: 12, j: 0.5 }), { f: C.dough }) + P(blob(65, 50, 38, 8, { n: 10, j: 0.4 }), { f: C.doughTint, s: C.crust, w: W.fine }) + P(poly([[92, 20], [98, 20], [90, 54], [84, 54]]), { f: C.wood }) },
  { name: 'item-side', w: 130, h: 130, title: 'A side',
    desc: 'A small paper carton of fries, tomato red with a cream stripe, packed full of golden sticks standing up out of the top. It stands for any side a kiosk could offer.',
    draw: () => [0, 1, 2, 3, 4].map((i) => P(rr(34 + i * 14, 14 + (i % 2) * 8, 10, 62, 3), { f: C.cheese })).join('') +
      P(poly([[26, 66], [104, 66], [96, 118], [34, 118]]), { f: C.tomato }) + P(poly([[30, 86], [100, 86], [97, 100], [33, 100]]), { f: C.cream, s: null }) },
  { name: 'price-label-blank', w: 130, h: 90, title: 'A blank price label',
    desc: 'A small paper price tag with a punched hole and a loop of string, its face left blank: the price, when there is one, is laid over it.',
    draw: () => P(poly([[26, 18], [112, 18], [112, 76], [26, 76], [10, 47]]), { f: C.white, w: W.mid }) + P(blob(28, 47, 5, 5, { n: 7 }), { f: C.paperLight, w: W.fine + 0.5 }) + P(curve([[28, 47], [18, 28], [10, 10]], 0.4), { s: C.inkSoft, w: W.fine + 0.5 }) },
]

// ------------------------------------------------------------ the screens, the clipboard, the cards

const screenPieces = [
  { name: 'dashboard', w: 760, h: 470, title: 'The head office dashboard',
    desc: 'A wide wall screen of the head office: a dark bezel on a wall bracket, a pale glowing screen inside it with a thin header strip along the top and a small green light at the corner. A soft yellow glow rings the screen so it reads as a lit screen and never as a chalkboard. Nothing is written on it.',
    draw: () => P(rr(300, 440, 160, 22, 6), { f: C.steelDark }) + P(rr(10, 10, 740, 430, 24), { f: C.board }) +
      P(rr(30, 28, 700, 394, 10), { f: C.cheeseDeep, s: null, op: 0.45 }) + P(rr(36, 34, 688, 382, 8), { f: C.paperLight, w: W.mid }) +
      P(rr(36, 34, 688, 50, 8), { f: C.doughTint, w: W.mid }) + P(blob(704, 59, 6, 6, { n: 7 }), { f: C.leaf, s: null }) + scribble(60, 220, 60, { w: W.mid }) },
  { name: 'video-call-window', w: 360, h: 260, title: 'A video call window',
    desc: 'A video call window on a screen: a pale frame with a title bar and three small round buttons, and inside it the head and shoulders of one caller as a plain grey silhouette. No handset anywhere. Nothing is written on it.',
    draw: () => P(rr(8, 8, 344, 244, 12), { f: C.white, w: W.mid }) + P(rr(8, 8, 344, 34, 12), { f: C.steel, w: W.mid }) +
      [0, 1, 2].map((i) => P(blob(30 + i * 22, 25, 6, 6, { n: 7 }), { f: [C.tomato, C.cheese, C.basil][i], w: W.fine })).join('') +
      P(crClosed([[100, 252], [110, 190], [180, 166], [250, 190], [260, 252]]), { f: C.steelDark }) + P(blob(180, 120, 36, 40, { n: 11, j: 1 }), { f: C.steelDark }) },
  { name: 'clipboard', w: 150, h: 200, title: 'A clipboard',
    desc: 'A wooden clipboard with a steel clip and a blank sheet of paper, held up flat to the viewer so that tiles can be laid on the sheet. Nothing is written on it.',
    draw: () => clipboard(14, 18, 122, 170) },
  { name: 'score-card-long', w: 200, h: 90, title: 'A score card, a long scribble',
    desc: 'A loose card with a long scribbled line across it, as if a big score had been scrawled: lines that are not letters and not figures.',
    draw: () => P(rr(8, 8, 184, 74, 6), { f: C.white, w: W.mid }) + scribble(22, 178, 38, { w: W.mid + 1 }) + scribble(22, 150, 58, { w: W.mid + 1 }) },
  { name: 'score-card-short', w: 200, h: 90, title: 'A score card, a short scribble',
    desc: 'A loose card with a short scribbled mark near one end, as if a small score had been scrawled: lines that are not letters and not figures.',
    draw: () => P(rr(8, 8, 184, 74, 6), { f: C.white, w: W.mid }) + scribble(24, 76, 46, { w: W.mid + 1 }) },
  { name: 'score-card-minus', w: 200, h: 90, title: 'A score card, a minus scribble',
    desc: 'A loose card with a short bar at its left, the sign of a score below zero, and a scribbled line after it: lines that are not letters and not figures.',
    draw: () => P(rr(8, 8, 184, 74, 6), { f: C.white, w: W.mid }) + P(curve([[24, 46], [46, 46]], 0.3), { s: C.tomato, w: W.mid + 2 }) + scribble(62, 150, 46, { w: W.mid + 1 }) },
  { name: 'pass-flag', w: 120, h: 180, title: 'A flag for the pass',
    desc: 'A small flag on a thin pole standing in a base, its cloth tomato red and swallow tailed, for planting where a run along the pass ends. Nothing is written on it.',
    draw: () => P(curve([[30, 170], [30, 80], [30, 14]], 0.4), { w: W.mid + 1 }) + P(poly([[32, 16], [104, 22], [90, 44], [104, 66], [32, 62]]), { f: C.tomato }) + P(blob(30, 170, 18, 6, { n: 8 }), { f: C.steelDark }) },
  { name: 'log-note', w: 160, h: 120, title: 'A log note',
    desc: 'A small note of paper hanging from a loop of string, its lower corner turned over, left blank: what is written about a logarithm is laid over it.',
    draw: () => P(curve([[80, 6], [80, 20]], 0.3), { s: C.inkSoft, w: W.fine + 0.5 }) + P(poly([[24, 20], [136, 20], [136, 82], [112, 108], [24, 108]]), { f: C.white, w: W.mid }) + P(poly([[112, 108], [112, 82], [136, 82]]), { f: C.doughTint, w: W.fine + 0.5 }) },
  { name: 'item-card', w: 120, h: 140, title: 'An item card',
    desc: 'A plain upright card of one fixed size, the same for every item, with a blank panel in its upper part where the picture of an item is laid. It is a card and not a tile, so it carries no share.',
    draw: () => P(rr(8, 8, 104, 124, 8), { f: C.paperLight, w: W.mid }) + P(rr(20, 20, 80, 80, 6), { f: C.white, w: W.fine + 0.5 }) + P(curve([[26, 114], [94, 114]], 0.4), { s: C.inkSoft, w: W.mid }) },
]

export const ep5 = [...tilePieces, ...miniPieces, rulerPiece, wheelPiece, dialPiece, ...peoplePieces, ...kioskPieces, ...basketPieces, ...screenPieces]
