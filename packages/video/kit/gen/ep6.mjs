// The pieces MATH 101 episode 6 (Softmax) needs beyond the kit, as the flow plan's "NEW kit pieces needed"
// lists them (episodes/math-101/softmax/flow-plan.md): the menu developer; the kiosk's checkout page; the
// offer card; the cookie, the dip and the salad; the blank score card and its clip; the natural tape with
// bare marks, the needle and the flag; the paper strip; the row frame; the Order Wheel drawn from a list of
// shares, its pointer and the temperature dial with a bare scale and a gap at its low end; the zigzag break
// and the hatch past the pass's large end; the analyst's wall screen. The customers, the Shift Manager, the
// seated analyst, the scribbled score cards, the pin, the tile, the crumb tray and the printed pizzas already
// exist and are reused. Words and numbers are never drawn here; the video lays them over. No piece uses a
// transform or an arc command, so every point is its own coordinate.
import { C, W, P, J, blob, rr, poly, curve, crClosed, eyes, smile, blush, brows } from './lib.mjs'
import { person, cap } from './cast.mjs'
import { scribble } from './props.mjs'
import { kioskFrame } from './ep5.mjs'

const at = (cx, cy, r, deg) => [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r]
const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')

// one colour for each item, from the episode's stills: its flag, its strip and its tile carry it
export const ITEM = { cookie: '#F3DDAA', dip: '#E9B8A5', salad: '#BFD8A5', add: '#7FB069', 'no-thanks': '#E9E2D3', plain: '#DCD5C6' }

// ------------------------------------------------------------ the items

const itemPieces = [
  { name: 'item-cookie', w: 130, h: 130, title: 'A cookie',
    desc: 'A round baked cookie seen from above, golden brown with dark chocolate chips scattered over it. It is the item the offer card shows first.',
    draw: () => P(blob(65, 65, 50, 50, { n: 14, j: 1.4 }), { f: '#E0B070' }) +
      [[48, 46], [80, 44], [64, 66], [42, 76], [86, 74], [62, 92]].map(([x, y]) => P(blob(x, y, 6.5, 6, { n: 7, j: 0.5 }), { f: '#5A3A22', s: null })).join('') },
  { name: 'item-dip', w: 130, h: 130, title: 'A pot of dip',
    desc: 'A small pot of dip, tomato red and wider at the top than the bottom, with a paler rim and the dip showing inside it.',
    draw: () => P(poly([[30, 44], [100, 44], [90, 108], [40, 108]]), { f: C.tomato }) + P(blob(65, 44, 36, 9, { n: 10, j: 0.4 }), { f: C.blush }) +
      P(blob(65, 45, 27, 5, { n: 9, j: 0.3 }), { f: C.tomatoTint, s: null }) + P(curve([[42, 62], [46, 98]], 0.4), { s: C.blush, w: W.mid, op: 0.8 }) },
  { name: 'item-salad', w: 130, h: 130, title: 'A salad',
    desc: 'A bowl of salad: a white bowl heaped with green leaves in three shades, a slice of tomato among them. It is the new item nobody has tried yet.',
    draw: () => [[42, 56, 20, '#5B8A45'], [66, 46, 22, '#7FB069'], [90, 58, 19, '#4C7A3A'], [56, 66, 16, '#7FB069']].map(([x, y, r, f]) => P(blob(x, y, r, r * 0.8, { n: 9, j: 1.2 }), { f })).join('') +
      P(blob(78, 62, 7, 7, { n: 7 }), { f: C.tomato, w: W.fine }) +
      P(crClosed([[18, 70], [112, 70], [102, 98], [84, 112], [46, 112], [28, 98]]), { f: C.white }) + P(curve([[30, 86], [65, 92], [100, 86]], 0.4), { s: C.steelDark, w: W.fine }) },
]

// ------------------------------------------------------------ the menu developer

const bowl = (x, y) => [[x - 12, y - 16, 10, '#5B8A45'], [x + 2, y - 20, 11, '#7FB069'], [x + 14, y - 15, 9, '#4C7A3A']].map(([bx, by, r, f]) => P(blob(bx, by, r, r * 0.8, { n: 8, j: 0.8 }), { f, w: W.mid })).join('') +
  P(crClosed([[x - 30, y - 10], [x + 30, y - 10], [x + 22, y + 10], [x + 10, y + 18], [x - 10, y + 18], [x - 22, y + 10]]), { f: C.white })
const peoplePieces = [
  { name: 'menu-developer', w: 300, h: 400, title: 'The menu developer',
    desc: 'The menu developer from head office in a leaf green top with a tomato red lanyard and a white badge round the neck, dark hair tied up in a bun, holding a bowl of salad out in one hand with a hopeful smile.',
    draw: () => person({
      w: 300, skin: C.skin3, top: C.leaf, trousers: C.board, armL: 'down',
      armR: (s) => [s, [s[0] + 30, s[1] + 44], [s[0] + 58, s[1] + 30]],
      hair: (cx, cy, r) => ({ back: P(blob(cx, cy - 50, 20, 18, { n: 9 }), { f: C.soot }), front: cap(cx, cy, r, -12, C.soot, { bumps: 2 }) }),
      body: (cx) => P(curve([[cx - 16, 168], [cx - 6, 206], [cx, 226]], 0.4), { s: C.tomato, w: W.mid + 1 }) + P(curve([[cx + 16, 168], [cx + 6, 206], [cx, 226]], 0.4), { s: C.tomato, w: W.mid + 1 }) +
        P(rr(cx - 13, 224, 26, 32, 4), { f: C.white, w: W.fine + 0.5 }) + P(curve([[cx - 6, 240], [cx + 6, 240]], 0.3), { s: C.inkSoft, w: W.fine }),
      overHands: (cx, l, r) => bowl(r[0] + 6, r[1] - 16),
      face: (cx) => brows(cx, 92, 17, { tilt: -2 }) + eyes(cx, 110, 16) + smile(cx, 126, 12, 9) + blush(cx, 123, 28),
    }) },
]

// ------------------------------------------------------------ the kiosk's checkout page and the offer card

const screenPieces = [
  { name: 'kiosk-checkout', w: 360, h: 520, title: 'The kiosk, checkout page',
    desc: 'The standing kiosk showing its basket page at checkout: a header strip, one line of the basket with a round space where the picture of a pizza is laid and a ruled scribble beside it, a ruled total, and a wide basil green pay button at the foot of the screen. The offer card slides up over this page. Nothing is written on it.',
    draw: () => kioskFrame() + P(rr(76, 54, 208, 28, 6), { f: C.tomatoTint, w: W.fine + 0.5 }) +
      P(blob(104, 116, 17, 17, { n: 9, j: 0.4 }), { f: C.doughTint, s: C.crust, w: W.fine }) + scribble(134, 262, 112, { w: W.mid }) + scribble(134, 214, 126, { w: W.fine + 0.5 }) +
      P(curve([[80, 150], [280, 150]], 0.4), { s: C.steelDark, w: W.fine }) + scribble(204, 270, 168, { w: W.mid }) +
      P(rr(92, 286, 176, 40, 12), { f: C.basil, w: W.mid }) },
  { name: 'offer-card', w: 300, h: 220, title: 'The offer card',
    desc: 'The card a kiosk slides up before you pay: a white card with a clear band at the top for its words, one slot at the left drawn as a dashed square where the picture of one item is laid, and two buttons at the right, a green one above a pale one. The video writes the words and the button names over it. Nothing is written on it.',
    draw: () => P(rr(8, 8, 284, 204, 16), { f: C.white, w: W.mid + 1 }) +
      P(rr(24, 86, 104, 104, 12), { f: C.paperLight, s: C.crust, w: W.mid, x: 'stroke-dasharray="9 7"' }) +
      P(rr(150, 92, 124, 40, 12), { f: ITEM.add, w: W.mid }) + P(rr(150, 146, 124, 40, 12), { f: ITEM['no-thanks'], w: W.mid }) },
  { name: 'wall-screen', w: 320, h: 240, title: 'The wall screen at head office',
    desc: 'A wide screen on the wall behind the analyst: a dark bezel round a pale lit glass that shows a chart of upright bars in cheese yellow of mixed heights on a ruled base line, on a short bracket. It is a screen and not a slate. Nothing is written on it.',
    draw: () => P(rr(8, 8, 304, 204, 12), { f: C.board }) + P(rr(22, 22, 276, 176, 6), { f: C.paperLight, w: W.mid }) +
      [[52, 60], [96, 96], [140, 130], [184, 84], [228, 44]].map(([x, h]) => P(rr(x, 176 - h, 30, h, 3), { f: C.cheese, w: W.fine + 0.5 })).join('') +
      P(curve([[40, 178], [280, 178]], 0.4), { s: C.inkSoft, w: W.mid }) + P(rr(140, 212, 40, 18, 4), { f: C.steelDark }) },
]

// ------------------------------------------------------------ the score card, its clip

const cardPieces = [
  { name: 'score-card-blank', w: 200, h: 90, title: 'A score card, blank',
    desc: 'A loose white card with nothing on it yet: the Head Chef writes one score on it, and where the score is not said aloud the video shows it as a count of stride arcs instead. Nothing is written on it.',
    draw: () => P(rr(8, 8, 184, 74, 6), { f: C.white, w: W.mid }) },
  { name: 'card-clip', w: 70, h: 64, title: 'A clip for a score card',
    desc: 'A steel bulldog clip holding a small blank paper tab, clipped onto the corner of a score card: what is added to the score is laid on the tab. Nothing is written on it.',
    draw: () => P(rr(8, 22, 54, 36, 5), { f: C.cheese, w: W.mid }) + P(rr(20, 6, 30, 22, 5), { f: C.steelDark, w: W.mid }) + P(blob(35, 14, 4, 4, { n: 6 }), { f: C.steel, w: W.fine }) },
]

// ------------------------------------------------------------ the natural tape, the needle, the flag, the strip

// the tape: 2n + 1 bare marks, mark apart, the pin's mark in the middle; m is the paper left past the last mark
export const TAPE = { mark: 100, n: 8, m: 30, h: 70, top: 14, bottom: 52 }
// the flag: its pole's foot, which stands on a tick, and the top of its pole, where a plumb line stops
export const FLAG = { w: 110, h: 150, footX: 20, footY: 144, topY: 10 }
const tapePiece = {
  name: 'natural-tape', w: 2 * TAPE.m + 2 * TAPE.n * TAPE.mark, h: TAPE.h, title: 'The natural tape',
  desc: 'A long paper tape laid along the pass: a pale band with short ink marks at equal steps along its top edge, every mark bare. One mark to the right multiplies and one to the left divides; the video pins it at its middle mark and writes what is said. No numeral is drawn.',
  draw: () => {
    const w = 2 * TAPE.m + 2 * TAPE.n * TAPE.mark
    let t = P(rr(6, TAPE.top, w - 12, TAPE.bottom - TAPE.top, 3), { f: '#E9D3A6', w: W.mid })
    for (let i = -TAPE.n; i <= TAPE.n; i++) { const x = TAPE.m + (i + TAPE.n) * TAPE.mark; t += P(`M${x} ${TAPE.top}L${x} ${TAPE.top + (i === 0 ? 30 : 20)}`, { w: W.mid, x: `data-mark="${i}"` }) }
    return t
  },
}
const flag = (fill) => P(curve([[FLAG.footX, FLAG.footY], [FLAG.footX, 80], [FLAG.footX, FLAG.topY]], 0.2), { w: W.mid + 1 }) + P(poly([[FLAG.footX + 2, 14], [98, 20], [86, 40], [98, 60], [FLAG.footX + 2, 56]]), { f: fill })
const flagPieces = Object.keys(ITEM).map((n) => ({
  name: `needle-flag-${n}`, w: FLAG.w, h: FLAG.h, title: `A flag, ${n.replace('-', ' ')}`,
  desc: `A small swallow tailed flag on a thin pole with no base, so the foot of the pole stands exactly on a mark of the tape, its cloth in the one colour of ${n === 'plain' ? 'no item at all' : `the ${n.replace('-', ' ')} piece`}. It is planted where a needle stops. Nothing is written on it.`,
  draw: () => flag(ITEM[n]),
}))
const tapePieces = [tapePiece,
  { name: 'tape-needle', w: 40, h: 120, title: 'The needle of the natural tape',
    desc: 'A thin ink needle that stands above the tape with its point down on a mark and a small open ring at its top, where the picture of its item hangs. It starts at the pin and strides along the marks. Nothing is written on it.',
    draw: () => P(curve([[20, 20], [20, 100]], 0.2), { w: W.mid + 1 }) + P(poly([[13, 96], [27, 96], [20, 116]]), { f: C.ink, w: W.fine }) + P(blob(20, 13, 8, 8, { n: 8, j: 0.3 }), { f: C.white, w: W.mid }) },
  ...flagPieces,
  { name: 'paper-strip', w: 260, h: 60, title: 'A paper strip',
    desc: 'A strip of plain paper cut as long as a size, drawn at its standard length: the video draws it again at the length a scene needs, in its item colour, and lays the item picture on it. Nothing is written on it.',
    draw: () => P(rr(8, 10, 244, 40, 3), { f: C.white, w: W.mid }) + P(curve([[18, 42], [242, 42]], 0.4), { s: C.steelDark, w: W.fine, op: 0.6 }) },
  { name: 'row-frame', w: 520, h: 116, title: 'The frame of the row',
    desc: 'The empty frame of the offer card row: a long box with squared ends that one next choice fills exactly, its tiles set edge to edge inside it. The video draws it at the width a scene needs. Nothing is written on it.',
    draw: () => P(rr(8, 8, 504, 100, 12), { f: C.paperLight, w: W.mid + 1 }) },
]

// ------------------------------------------------------------ the Order Wheel from a list of shares, its pointer, the dial

/** The turn of each wedge in degrees: a wedge is its tile's share of the row, so the wedges fill the wheel exactly. */
export function wheelAngles(shares) {
  const tot = shares.reduce((a, b) => a + b, 0)
  return shares.map((s) => (s / tot) * 360)
}
/** The Order Wheel for a row of shares: one cheese wedge for each tile, from twelve going clockwise, no crust and no topping. */
export function wheel(shares, cx, cy, r) {
  let a = 0, t = ''
  wheelAngles(shares).forEach((turn, i) => {
    const n = Math.max(2, Math.ceil(turn / 6)), arc = Array.from({ length: n + 1 }, (_, j) => at(cx, cy, r, a + (turn * j) / n))
    t += P(`M${cx} ${cy}L${pts(arc)}Z`, { f: C.cheese, w: W.mid, x: `data-wedge="${i}"` })
    a += turn
  })
  return t
}
// the dial's scale: an arc on the wheel from lo to hi degrees (0 is twelve, clockwise), open below; zero is where 0 would be, in the gap
export const DIAL = { size: 200, r: 74, lo: -120, hi: 150, zero: -150, face: 40 }
const wheelPieces = [
  { name: 'order-wheel-softmax', w: 320, h: 330, title: 'The Order Wheel of the offer card',
    desc: 'The Order Wheel drawn from the row of the offer card: three wedges in cheese yellow, one for each tile and as wide as its share, told apart by their ink outlines, round a small hub, with a tomato red pointer at the top. It has no crust and no topping. The video draws it again from whatever row a scene shows. Nothing is written.',
    draw: () => wheel([0.665, 0.245, 0.09], 160, 176, 140) +
      P(blob(160, 176, 12, 12, { n: 8 }), { f: C.paperLight, w: W.mid }) + P(poly([[146, 8], [174, 8], [160, 40]]), { f: C.tomato, w: W.mid }) },
  { name: 'wheel-pointer', w: 44, h: 48, title: 'The pointer of the Order Wheel',
    desc: 'The pointer that sits at the top of the Order Wheel: a small tomato red triangle with its point down. The wedge under it when a spin stops is the one drawn for that customer. Nothing is written on it.',
    draw: () => P(poly([[6, 6], [38, 6], [22, 42]]), { f: C.tomato, w: W.mid }) },
  { name: 'wheel-dial', w: DIAL.size, h: DIAL.size, title: 'The temperature dial on the wheel',
    desc: 'The temperature dial that sits on the Order Wheel, in ink: a round ink face with a pale pivot, and round it a thin arc of scale with a few short bare marks, closed by a stop at its high end and left open at its low end, where a gap is left with nothing in it. No flame, no degree sign and no tube of liquid. The video lays the pointer over it. No numeral is drawn.',
    draw: () => {
      const c = DIAL.size / 2, n = 45, arc = Array.from({ length: n + 1 }, (_, j) => at(c, c, DIAL.r, DIAL.lo + ((DIAL.hi - DIAL.lo) * j) / n))
      return P(`M${pts(arc)}`, { w: W.mid + 1 }) +
        [-120, -60, 0, 45, 150].map((d) => P(`M${pts([at(c, c, DIAL.r - 9, d), at(c, c, DIAL.r + (d === DIAL.hi ? 9 : 0), d)])}`, { w: W.mid })).join('') +
        P(blob(c, c, DIAL.face, DIAL.face, { n: 12, j: 0.5 }), { f: C.ink }) + P(blob(c, c, 7, 7, { n: 7 }), { f: C.paperLight, s: null })
    },
  },
]

// ------------------------------------------------------------ the pass: the break and the hatch past its large end

const passPieces = [
  { name: 'pass-break', w: 44, h: 150, title: 'A break in the pass',
    desc: 'Two zigzag lines side by side, standing upright: the mark that many bays of the pass have been left out between what is drawn on its two sides. Nothing is written on it.',
    draw: () => [12, 28].map((x) => P(`M${pts(Array.from({ length: 9 }, (_, i) => [x + (i % 2 ? 8 : 0), 8 + i * 16.5]))}`, { w: W.mid })).join('') },
  { name: 'overflow-hatch', w: 260, h: 190, title: 'Past the large end of the pass',
    desc: 'The region past the large end of the pass, where no bay is left to land in: a pale block covered in slanted hatching, which marks what is lost. A needle that runs this far has overflowed. Nothing is written on it.',
    draw: () => P(rr(8, 8, 244, 174, 6), { f: C.doughTint, s: null, op: 0.9 }) + P(rr(8, 8, 244, 174, 6), { f: 'url(#lls-hatch)', s: C.inkSoft, w: W.fine }) },
]

export const ep6 = [...itemPieces, ...peoplePieces, ...screenPieces, ...cardPieces, ...tapePieces, ...wheelPieces, ...passPieces]
