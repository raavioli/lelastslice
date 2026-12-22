// The pieces MATH 101 episode 7 (Surprise) needs beyond the kit, as the flow plan's "NEW kit pieces
// needed" lists them (episodes/math-101/surprise/flow-plan.md): the Order Taker with three faces; the
// halving gauge for the Order Wheel's stand; episode 5's pile of 20 baskets in one row; the doubt marker and its track; the parked
// car, the seated caller and a phone for the regular; the phone desk, the desk phone and the desk
// monitor; the kitchen screen and the line cook's raised eyebrow; the sound line, clean and jagged; the
// shop front and the gym sign; the counter card. Words and numbers are never drawn here; the video lays
// them over. No piece uses a transform or an arc command, so every point is its own coordinate.
import { C, W, P, J, blob, rr, poly, curve, crClosed, eyes, smile, blush, brows } from './lib.mjs'
import { person, cap, toque } from './cast.mjs'

const facePlain = (v = {}) => (cx) => brows(cx, 92, 17, { tilt: v.tilt ?? 0 }) + eyes(cx, 110, 16) + smile(cx, 127, v.w ?? 11, v.d ?? 8) + blush(cx, 123, 28)
const apron = (cx, tw, fill) => P(poly([[cx - 28, 198], [cx + 28, 198], [cx + 32, 246], [cx + tw / 2 + 2, 336], [cx - tw / 2 - 2, 336], [cx - 32, 246]]), { f: fill }) +
  P(curve([[cx - 28, 200], [cx - 14, 172]]), { w: W.mid }) + P(curve([[cx + 28, 200], [cx + 14, 172]]), { w: W.mid })

function robot(face) {
  const cx = 130
  const mouths = {
    listening: smile(cx, 128, 10, 4) ,
    sure: smile(cx, 126, 14, 10),
    unsure: P(curve([[cx - 12, 132], [cx, 126], [cx + 12, 132]], 0.3), { s: C.ink, w: W.mid + 0.5 }),
  }
  const browsOf = {
    listening: brows(cx, 96, 16, { tilt: -1 }),
    sure: brows(cx, 94, 16, { tilt: 1 }),
    unsure: brows(cx, 98, 16, { tilt: 4 }),
  }
  return P(rr(cx - 28, 300, 56, 70, 10), { f: C.steelDark }) +
    P(rr(cx - 48, 168, 96, 140, 18), { f: C.brick }) +
    P(rr(cx - 36, 188, 72, 52, 10), { f: C.paperLight, w: W.mid }) +
    P(blob(cx, 108, 52, 50, { n: 14, j: 0.6 }), { f: C.brick }) +
    P(rr(cx - 58, 78, 116, 18, 6), { f: C.tomato }) +
    P(poly([[cx - 62, 78], [cx + 62, 78], [cx + 70, 92], [cx - 70, 92]]), { f: C.brick }) +
    P(curve([[cx - 54, 108], [cx - 70, 128], [cx - 62, 150]], 0.4), { s: C.ink, w: W.mid + 1 }) +
    P(blob(cx - 62, 154, 10, 8, { n: 8 }), { f: C.steelDark }) +
    P(rr(cx + 18, 214, 28, 18, 3), { f: C.cheese, w: W.fine + 0.5 }) +
    browsOf[face] + eyes(cx, 112, 16) + mouths[face] + blush(cx, 126, 26) +
    P(rr(cx - 18, 372, 14, 22, 4), { f: C.inkSoft }) + P(rr(cx + 4, 372, 14, 22, 4), { f: C.inkSoft })
}

const takerPieces = ['listening', 'sure', 'unsure'].map((face) => ({
  name: `order-taker-${face}`, w: 260, h: 400,
  title: `The Order Taker, ${face}`,
  desc: `The chain's voice agent: a small robot coloured brick, a phone headset, the store's cap and a badge, its screen face showing a ${face} feeling and never a number, a wheel or a chart.`,
  draw: () => robot(face),
}))

// the halving gauge: a ring of marks fixed on the stand just outside the wheel's rim. The marks sit at
// 1/32, 1/16, 1/8, 1/4 and 1/2 of a turn and the whole turn, clockwise from the top; the whole turn is the
// longest. The wheel's rim is the circle of radius 150 inside it. No numerals.
const GAUGE = { size: 420, c: 210, rim: 156, out: 190 }
const gaugeAt = (deg, r) => [GAUGE.c + Math.sin((deg * Math.PI) / 180) * r, GAUGE.c - Math.cos((deg * Math.PI) / 180) * r]
const gaugePiece = {
  name: 'halving-gauge', w: GAUGE.size, h: GAUGE.size, title: 'The halving gauge',
  desc: 'A thin ring that sits on the stand just outside the Order Wheel rim, our teaching instrument: six short tomato red marks round it, at one thirty second, one sixteenth, one eighth, one quarter and one half of a turn and at the whole turn, clockwise from the top, the whole turn mark the longest. The middle is empty so the wheel shows through. Nothing is written on it.',
  draw: () => {
    const ring = (r) => P(blob(GAUGE.c, GAUGE.c, r, r, { n: 56, j: 0.2 }), { w: W.fine })
    const marks = [11.25, 22.5, 45, 90, 180, 360].map((d) => {
      const [x0, y0] = gaugeAt(d % 360, GAUGE.rim)
      const [x1, y1] = gaugeAt(d % 360, GAUGE.out + (d === 360 ? 12 : 0))
      return P(curve([[x0, y0], [x1, y1]], 0.2), { s: C.tomato, w: W.mid })
    }).join('')
    return ring(GAUGE.rim) + ring(GAUGE.rim + 14) + marks
  },
}

// episode 5's pile: 20 small baskets in one row, edge to edge, each as the basket-small-plain piece draws it.
const PILE = { n: 20, step: 76, w: 20 * 76 + 8, h: 72 }
const basketAt = (x) => P(poly([[x + 8, 26], [x + 62, 26], [x + 54, 56], [x + 16, 56]]), { f: C.wood }) +
  P(curve([[x + 11, 36], [x + 35, 38], [x + 59, 36]], 0.3), { s: C.crust, w: W.fine }) + P(curve([[x + 14, 47], [x + 35, 49], [x + 56, 47]], 0.3), { s: C.crust, w: W.fine }) +
  P(curve([[x + 16, 26], [x + 20, 8], [x + 50, 8], [x + 54, 26]], 0.4), { s: C.crust, w: W.mid + 1 })
const pilePiece = {
  name: 'pile-row', w: PILE.w, h: PILE.h, title: 'The pile of baskets in one row',
  desc: 'The pile of baskets from the fifth episode: a long row of small wicker baskets lying edge to edge, all plain and all the same. The video lays the halving ticks, the brackets and the items over it. Nothing is written on it.',
  draw: () => Array.from({ length: PILE.n }, (_, i) => basketAt(4 + i * PILE.step)).join(''),
}

const meterPieces = [
  { name: 'doubt-marker', w: 36, h: 130, title: 'The doubt marker',
    desc: 'An ink marker that stands on the doubt track, its point down, kept apart from the Surprise Meter gauge. Nothing is written on it.',
    draw: () => P(curve([[18, 18], [18, 108]], 0.2), { w: W.mid + 1 }) + P(poly([[10, 104], [26, 104], [18, 124]]), { f: C.ink, w: W.fine }) + P(blob(18, 12, 8, 8, { n: 8, j: 0.3 }), { f: C.white, w: W.mid }) },
  { name: 'doubt-track', w: 520, h: 36, title: 'The doubt track',
    desc: 'A bare ink track for the recognizer doubt: a pale band with a start mark at the right and no numerals. Nothing is written on it.',
    draw: () => P(rr(8, 8, 504, 20, 3), { f: C.paperLight, w: W.mid }) + P(curve([[500, 6], [500, 30]], 0.2), { w: W.mid }) },
]

const carPieces = [
  { name: 'parked-car', w: 360, h: 180, title: 'A parked car',
    desc: 'A parked car seen from the side at dusk: a rounded body, two wheels, a cabin with a dashboard shelf, and no driver drawn in. Nothing is written on it.',
    draw: () => P(poly([[28, 118], [48, 70], [120, 48], [250, 48], [310, 78], [338, 118], [338, 138], [28, 138]]), { f: C.steel }) +
      P(poly([[128, 56], [168, 56], [168, 96], [118, 96]]), { f: C.paperLight, w: W.mid }) +
      P(poly([[180, 56], [246, 56], [268, 96], [180, 96]]), { f: C.paperLight, w: W.mid }) +
      P(rr(188, 100, 70, 10, 3), { f: C.inkSoft, w: W.fine }) +
      P(blob(88, 140, 22, 22, { n: 12 }), { f: C.ink }) + P(blob(88, 140, 10, 10, { n: 8 }), { f: C.steel, s: null }) +
      P(blob(278, 140, 22, 22, { n: 12 }), { f: C.ink }) + P(blob(278, 140, 10, 10, { n: 8 }), { f: C.steel, s: null }) },
  { name: 'caller-seated', w: 260, h: 340, title: 'The caller, seated',
    desc: 'The caller seated at the wheel of a parked car, short dark hair, a basil jumper, seen from the waist up, one hand toward a phone in a dashboard cradle.',
    draw: () => person({
      w: 260, skin: C.skin4, top: C.basil, trousers: C.inkSoft, seated: true, armL: 'down',
      armR: (s) => [s, [s[0] + 18, s[1] + 36], [s[0] + 8, s[1] + 70]],
      hair: (cx, cy, r) => ({ back: '', front: cap(cx, cy, r, -14, C.soot) }),
      face: facePlain(),
    }) },
  { name: 'hand-phone', w: 70, h: 120, title: 'A phone in a hand',
    desc: 'A small phone held upright, a dark bezel round a pale glass, with a short cradle clip at its foot. Nothing is written on it.',
    draw: () => P(rr(14, 8, 42, 88, 8), { f: C.board }) + P(rr(20, 16, 30, 68, 4), { f: C.paperLight, w: W.fine + 0.5 }) + P(rr(24, 100, 22, 12, 3), { f: C.steelDark }) },
]

const deskPieces = [
  { name: 'phone-desk', w: 420, h: 220, title: 'The phone desk',
    desc: 'The shop phone desk beside the till: a wooden counter, a small till with a drawer, and a stand for the desk phone. Nothing is written on it.',
    draw: () => P(rr(12, 90, 396, 110, 8), { f: C.wood }) + P(rr(12, 78, 396, 18, 4), { f: C.crust }) +
      P(rr(40, 40, 90, 50, 6), { f: C.steelDark }) + P(rr(50, 50, 70, 22, 3), { f: C.paperLight, w: W.fine }) +
      P(rr(300, 48, 70, 42, 6), { f: C.board }) },
  { name: 'desk-phone', w: 90, h: 70, title: 'The desk phone',
    desc: 'A desk phone with a handset on its cradle and a short coiled cord. Nothing is written on it.',
    draw: () => P(rr(10, 28, 70, 32, 6), { f: C.board }) + P(rr(16, 12, 58, 18, 8), { f: C.inkSoft }) + P(curve([[22, 48], [40, 58], [68, 48]], 0.4), { s: C.steel, w: W.fine + 0.5 }) },
  { name: 'desk-monitor', w: 280, h: 220, title: 'The desk monitor',
    desc: 'A desk monitor with a dark bezel, a pale glowing glass and a short stand, so it reads as a lit screen. The video lays the Order Wheel or the order list on the glass. Nothing is written on it.',
    draw: () => P(rr(10, 10, 260, 176, 12), { f: C.board }) + P(rr(24, 24, 232, 148, 6), { f: C.cheeseDeep, s: null, op: 0.4 }) +
      P(rr(28, 28, 224, 140, 5), { f: C.paperLight, w: W.mid }) + P(rr(118, 186, 44, 16, 4), { f: C.steelDark }) + P(rr(96, 200, 88, 10, 3), { f: C.inkSoft }) },
  { name: 'kitchen-screen', w: 240, h: 280, title: 'The kitchen screen',
    desc: 'A kitchen screen with a dark bezel and a pale glowing glass, tall enough for a column of tickets. The video lays the tickets on the glass. Nothing is written on it.',
    draw: () => P(rr(10, 10, 220, 240, 12), { f: C.board }) + P(rr(24, 24, 192, 212, 6), { f: C.cheeseDeep, s: null, op: 0.4 }) +
      P(rr(28, 28, 184, 204, 5), { f: C.paperLight, w: W.mid }) + P(rr(96, 250, 48, 16, 4), { f: C.steelDark }) },
  { name: 'line-cook-raised', w: 280, h: 400, title: 'The line cook, one eyebrow raised',
    desc: 'The line cook in a white jacket, a dough coloured apron and a white toque, looking at a ticket with one eyebrow raised. Nothing is written on it.',
    draw: () => person({
      w: 280, skin: C.skin1, top: C.white, trousers: C.inkSoft, armL: 'hold', armR: 'hold',
      hair: (cx, cy) => ({ back: '', front: toque(cx - 46, cy - 40, 92, 28) }),
      body: (cx, tw) => apron(cx, tw, C.dough),
      face: (cx) => brows(cx, 92, 17, { tilt: 8 }) + eyes(cx, 110, 16) + smile(cx, 127, 8, 4) + blush(cx, 123, 28),
    }) },
]

const soundPieces = [
  { name: 'sound-line-clean', w: 280, h: 60, title: 'A clean sound line',
    desc: 'A clean line of sound: a smooth wave running left to right, even in height. Nothing is written on it.',
    draw: () => P(curve(Array.from({ length: 18 }, (_, i) => [12 + i * 15, 30 + Math.sin(i * 0.7) * 12]), 0.3), { s: C.basil, w: W.mid + 1 }) },
  { name: 'sound-line-jagged', w: 280, h: 60, title: 'A jagged sound line',
    desc: 'A crackly line of sound: a broken jagged wave running left to right, uneven in height. Nothing is written on it.',
    draw: () => P(curve(Array.from({ length: 22 }, (_, i) => [10 + i * 12, 30 + ((i % 3) - 1) * 16 + J(3)]), 0.8), { s: C.tomato, w: W.mid + 1 }) },
]

const shopPieces = [
  { name: 'shop-front', w: 220, h: 180, title: 'A shop front',
    desc: 'The front of a Le Last Slice shop: a brick wall, a door, a window and a small monitor in the window. Nothing is written on it.',
    draw: () => P(rr(12, 28, 196, 140, 6), { f: C.brick }) + P(rr(28, 48, 70, 80, 4), { f: C.paperLight, w: W.mid }) +
      P(rr(118, 70, 70, 98, 4), { f: C.wood, w: W.mid }) + P(rr(40, 58, 46, 32, 3), { f: C.board, w: W.fine }) + P(rr(44, 62, 38, 24, 2), { f: C.paperLight, s: null }) +
      P(poly([[8, 28], [110, 8], [212, 28]]), { f: C.tomato }) },
  { name: 'gym-sign', w: 120, h: 80, title: 'The gym sign',
    desc: 'A small sign with a dumbbell drawn on it and no words: the gym next door to the second shop.',
    draw: () => P(rr(8, 8, 104, 64, 8), { f: C.paperLight, w: W.mid }) + P(rr(28, 34, 64, 10, 3), { f: C.inkSoft }) +
      P(rr(22, 24, 14, 30, 3), { f: C.steelDark }) + P(rr(84, 24, 14, 30, 3), { f: C.steelDark }) },
  { name: 'counter-card', w: 180, h: 110, title: 'A counter card',
    desc: 'A blank card for a count of equal wedges: a white card with a clear face. The video writes the count over it. Nothing is written on it.',
    draw: () => P(rr(8, 8, 164, 94, 8), { f: C.white, w: W.mid + 1 }) },
]

export const ep7 = [...takerPieces, gaugePiece, pilePiece, ...meterPieces, ...carPieces, ...deskPieces, ...soundPieces, ...shopPieces]
