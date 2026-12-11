// The pieces MATH 101 episode 1 (Vectors), video v3, needs beyond the kit:
// three characters on the shared body plan, the Head Chef's seven faces, the
// cook's poses, and the props marked NEW in the v3 cast and prop map. Words
// and numbers are never drawn here; the video lays them over.
import { C, W, P, J, blob, rr, poly, curve, crClosed, tube, eyes, smile, blush, brows, leaf } from './lib.mjs'
import { person, cap, headChef, cook } from './cast.mjs'
import { scribble, manyLines } from './props.mjs'
import { CARDS } from './pizzas.mjs'

const turn = (x, y, deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return ([u, v]) => [x + u * c - v * s, y + u * s + v * c]
}
const box = (T, u, v, w, h) => [T([u, v]), T([u + w, v]), T([u + w, v + h]), T([u, v + h])]
const dash = (a, b) => `stroke-dasharray="${a} ${b}"`

// ---------------------------------------------------------------- Head Chef

const Y = C.cheese
const ceye = (x, y, rx, ry, hx = -3, hy = -5) => P(blob(x, y, rx, ry, { n: 9 }), { f: Y, s: null }) + P(blob(x + hx, y + hy, rx * 0.32, rx * 0.32, { n: 6 }), { f: C.white, s: null })
const cline = (pts, w = 5) => P(curve(pts, 0.3), { s: Y, w })
const mirror = (pts) => pts.map(([x, y]) => [320 - x, y])
// Right arm poses, three points from the shoulder; mirror() gives the left.
const ARM = {
  down: [[216, 306], [238, 346], [236, 390]],
  flung: [[216, 306], [254, 288], [278, 250]],
  half: [[216, 306], [252, 322], [270, 286]],
  tucked: [[216, 306], [242, 338], [208, 354]],
  stiff: [[216, 306], [256, 314], [290, 330]],
  point: [[216, 306], [256, 306], [290, 286]],
  chin: [[216, 306], [258, 322], [250, 290]],
  hip: [[216, 306], [248, 334], [228, 362]],
  cheek: [[216, 306], [258, 318], [256, 284]],
  fist: [[216, 306], [256, 312], [262, 272]],
}

const CHEF = {
  proud: {
    say: 'proud: eyes closed in two upturned arcs, a wide open smile, both arms flung up',
    armL: mirror(ARM.flung), armR: ARM.flung,
    face: () => cline([[124, 204], [135, 194], [146, 204]]) + cline([[174, 204], [185, 194], [196, 204]]) +
      P(crClosed([[139, 219], [160, 217], [181, 219], [175, 235], [160, 241], [145, 235]]), { f: Y, s: null }),
  },
  uneasy: {
    say: 'uneasy: round eyes looking sideways, one a little smaller, a short wavy mouth, one arm half raised and one pulled in to the body',
    armL: mirror(ARM.tucked), armR: ARM.half,
    face: () => ceye(142, 202, 8, 10, 2.5, -4) + ceye(192, 200, 10, 12.5, 3.5, -5) + cline([[146, 231], [153, 226], [160, 231], [167, 226], [174, 231]], 4.5),
  },
  'caught-out': {
    say: 'caught out: two small dot eyes set wide apart, a small flat mouth pulled to one side, arms out stiff, a drop of sweat beside the head',
    armL: mirror(ARM.stiff), armR: ARM.stiff, noBlush: true,
    face: () => P(blob(124, 200, 5.5, 5.5, { n: 7 }), { f: Y, s: null }) + P(blob(196, 200, 5.5, 5.5, { n: 7 }), { f: Y, s: null }) + cline([[158, 231], [181, 228]], 4.5),
    extra: () => P(crClosed([[270, 146], [277, 161], [270, 170], [263, 161]]), { f: C.white, w: W.mid }),
  },
  curious: {
    say: 'curious: large round eyes, one bigger than the other, a small round mouth, head tilted, one arm pointing',
    armL: mirror(ARM.down), armR: ARM.point, tilt: 5,
    face: () => ceye(135, 203, 9, 11) + ceye(186, 198, 13, 16, -4, -6) + P(blob(160, 232, 6, 6, { n: 8 }), { s: Y, w: 4 }),
  },
  impressed: {
    say: 'impressed: large round eyes with a small square highlight in each, a small open round mouth, both hands up by its face',
    armL: mirror(ARM.cheek), armR: ARM.cheek,
    face: () => [135, 185].map((x) => P(blob(x, 200, 13, 15, { n: 10 }), { f: Y, s: null }) + P(poly([[x - 7, 190], [x, 190], [x, 197], [x - 7, 197]], true, 0.2), { f: C.white, s: null })).join('') +
      P(blob(160, 234, 6.5, 7, { n: 8 }), { s: Y, w: 4.5 }),
  },
  puzzled: {
    say: 'puzzled: one round eye and one flat line, a zigzag mouth, head tilted far over, one hand at its chin',
    armL: mirror(ARM.down), armR: ARM.chin, tilt: 8,
    face: () => ceye(135, 200, 10, 12.5) + cline([[175, 200], [197, 200]]) + P(poly([[144, 232], [152, 225], [160, 232], [168, 225], [176, 232]], false, 0.3), { s: Y, w: 4.5 }),
  },
  determined: {
    say: 'determined: half circle eyes, flat on top and angled inward, a firm straight mouth raised at one end, one fist up and one hand on its hip',
    armL: mirror(ARM.hip), armR: ARM.fist,
    face: () => P(crClosed([[123, 193], [135, 197], [147, 201], [146, 208], [138, 213], [129, 211], [123, 203]]), { f: Y, s: null }) +
      P(crClosed([[197, 193], [185, 197], [173, 201], [174, 208], [182, 213], [191, 211], [197, 203]]), { f: Y, s: null }) + cline([[144, 231], [177, 226]]),
  },
}

const chefPieces = Object.entries(CHEF).map(([k, v]) => ({
  name: `head-chef-${k}`, w: 320, h: 460,
  title: `Head Chef, ${k.replace('-', ' ')}`,
  desc: `The robot Head Chef on its kit body, ${v.say}. The screen shows eyes and a mouth only, never a number.`,
  draw: () => headChef(v),
}))

// ----------------------------------------------------------------- the cook

function platter(cx, y) {
  let t = P(blob(cx, y, 66, 15, { n: 14 }), { f: C.white })
  t += P(blob(cx, y - 5, 48, 10, { n: 12 }), { f: C.crust, w: W.mid + 1 })
  t += P(blob(cx, y - 6, 39, 7, { n: 10 }), { f: C.doughTint, s: null })
  for (const [dx, col] of [[-22, C.tomato], [-4, C.white], [14, C.tomato], [28, C.white]]) t += P(blob(cx + dx, y - 6 + J(1), 6, 3, { n: 6 }), { f: col, w: W.fine })
  return t
}

const cookPieces = [
  {
    name: 'new-cook-carrying', w: 260, h: 400,
    title: 'The new cook, carrying a plate',
    desc: 'The new cook, in the kit drawing, with the notepad put down, carrying a pizza on a white plate in both hands.',
    draw: () => cook({
      armL: (s) => [s, [s[0] - 14, s[1] + 50], [s[0] - 2, s[1] + 76]],
      armR: (s) => [s, [s[0] + 14, s[1] + 50], [s[0] + 2, s[1] + 76]],
      held: (cx) => platter(cx, 262),
    }),
  },
  {
    name: 'new-cook-speaking', w: 260, h: 400,
    title: 'The new cook, speaking',
    desc: 'The new cook, in the kit drawing, speaking: mouth open, eyebrows up, one open hand raised and the other at the side.',
    draw: () => cook({
      armL: 'down',
      armR: (s) => [s, [s[0] + 34, s[1] + 26], [s[0] + 54, s[1] - 16]],
      held: () => '',
      face: (cx) => brows(cx, 89, 17) + eyes(cx, 110, 16) + smile(cx, 123, 10, 14, { open: true }) + blush(cx, 124, 28),
    }),
  },
]

// A hand close up, in the cook's own sleeve, coming in from the bottom edge.
// Redrawn for v3 (the first drawing read as a test tube): a wide sleeve with a
// cuff, the back of the hand, three curled fingers, and a forefinger and thumb
// that pinch the tool. The tool's working tip is at the lower left.
function cookHand(tool) {
  const skin = C.skin3
  // the sleeve, wide at the bottom edge, and its cuff at the wrist
  let t = P(poly([[150, 332], [250, 332], [250, 262], [206, 196], [150, 236], [172, 290]], true, 1.2), { f: C.white })
  t += P(curve([[196, 300], [204, 272], [198, 250]], 0.5), { s: C.steelDark, w: W.fine + 0.5 })
  const T = turn(176, 214, -34)
  t += P(poly(box(T, -44, -15, 88, 30), true, 0.8), { f: C.white }) + P(curve([T([-34, 4]), T([34, 4])], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
  // the tool, behind the fingers
  const Q = turn(112, 168, 38)
  if (tool === 'pencil') {
    t += tube([Q([0, 84]), Q([0, -128])], 13, C.cheese, { out: 4, j: 0.2 })
    t += P(poly([Q([-10.5, 80]), Q([10.5, 80]), Q([0, 112])], true, 0.3), { f: C.doughTint, w: W.mid + 1 }) + P(poly([Q([-3.6, 101]), Q([3.6, 101]), Q([0, 113])], true, 0.2), { f: C.ink, w: W.fine })
    t += P(poly(box(Q, -10.5, -146, 21, 20)), { f: C.blush, w: W.mid + 1 }) + P(curve([Q([-10.5, -124]), Q([10.5, -124])], 0.2), { s: C.steelDark, w: 6 })
  } else {
    t += P(poly(box(Q, -11, -44, 22, 142), true, 0.6), { f: C.white, w: W.out })
    t += P(curve([Q([-4, -30]), Q([-4, 70])], 0.4), { s: C.steel, w: W.fine })
    t += P(curve([Q([-9, 97]), Q([-2, 95]), Q([9, 98])], 0.5), { s: C.steelDark, w: W.fine })
  }
  // three curled fingers under the hand, little finger last
  for (const [x, y, r] of [[150, 196, 17], [128, 204, 17], [107, 203, 16]]) t += P(blob(x, y, r, r - 2, { n: 9 }), { f: skin })
  // the back of the hand
  t += P(crClosed([[196, 196], [166, 222], [128, 200], [100, 176], [104, 142], [134, 128], [168, 146], [190, 170]]), { f: skin })
  // knuckles
  for (const [x, y] of [[122, 150], [140, 142]]) t += P(curve([[x - 6, y + 3], [x, y - 2], [x + 7, y + 1]], 0.3), { w: W.mid })
  // the forefinger, bent over the tool, and the thumb that pinches it from the near side
  t += tube([[122, 146], [92, 150], [70, 178], [66, 200]], 21, skin)
  t += P(curve([[61, 196], [66, 203], [73, 199]], 0.2), { s: C.white, w: W.fine + 0.5, op: 0.75 })
  t += tube([[150, 202], [122, 218], [96, 214], [84, 204]], 22, skin)
  t += P(curve([[82, 198], [88, 208]], 0.2), { s: C.white, w: W.fine + 0.5, op: 0.75 })
  return t
}
for (const tool of ['pencil', 'chalk']) cookPieces.push({
  name: `cook-hand-${tool}`, w: 250, h: 332,
  title: `The cook's hand with ${tool === 'pencil' ? 'a pencil' : 'chalk'}`,
  desc: `A close up of the new cook's hand in the same white sleeve, coming in from the bottom edge and holding ${tool === 'pencil' ? 'a yellow pencil' : 'a stick of white chalk'}.`,
  draw: () => cookHand(tool),
})

// ------------------------------------------------------------- the menu art

function menuFace(x, y, filled) {
  let t = P(rr(x, y, 134, 212, 6), { f: C.paperLight })
  t += P(rr(x + 10, y + 10, 114, 192, 4), { s: C.crust, w: W.fine })
  t += P(blob(x + 67, y + 36, 13, 13), { f: C.crust, w: W.mid }) + P(blob(x + 67, y + 36, 8.5, 8.5), { f: C.doughTint, s: null }) + P(blob(x + 64, y + 34, 3, 3, { n: 6 }), { f: C.tomato, s: null }) + P(blob(x + 71, y + 39, 2.6, 2.6, { n: 6 }), { f: C.white, s: null })
  t += scribble(x + 36, x + 98, y + 64, { s: C.ink })
  for (let i = 0; i < 4; i++) {
    const yy = y + 88 + i * 20
    t += scribble(x + 22, x + 58 + ((i * 17) % 22), yy, { w: W.fine + 0.5 }) + scribble(x + 98, x + 112, yy, { w: W.fine + 0.5 })
  }
  t += P(curve([[x + 22, y + 164], [x + 112, y + 164]], 0.4), { s: C.steelDark, w: W.fine })
  t += scribble(x + 22, x + 62, y + 184, { s: C.ink })
  t += filled ? scribble(x + 72, x + 110, y + 184, { s: C.ink }) : P(rr(x + 70, y + 174, 42, 20, 3), { s: C.inkSoft, w: W.fine, x: dash(5, 4) })
  return t
}

function miniMenu(T) {
  let t = P(poly(box(T, -29, -40, 58, 80)), { f: C.paperLight, w: W.mid + 1 })
  for (const [v, a, b] of [[-24, -14, 14], [-10, -19, 8], [2, -19, 12]]) t += P(curve([T([a, v]), T([(a + b) / 2, v - 2]), T([b, v])], 0.5), { s: C.inkSoft, w: W.fine })
  t += P(curve([T([-19, 22]), T([-4, 21])], 0.4), { s: C.ink, w: W.fine + 0.5 }) + P(poly(box(T, 1, 15, 18, 12), true, 0.3), { s: C.inkSoft, w: W.fine - 0.4, x: dash(4, 3) })
  return t
}

function sheetOfPaper(T, lines = true) {
  let t = P(poly(box(T, -37, -25, 74, 50)), { f: C.paperLight, w: W.mid + 1 })
  if (lines) for (const v of [-10, 2, 14]) t += P(curve([T([-26, v]), T([-4, v - 1.5]), T([20 - (v + 10), v])], 0.5), { s: C.inkSoft, w: W.fine })
  return t
}

// ------------------------------------------------------------ the new people

const maitreHair = (cx, cy, r) => ({
  back: '',
  front: cap(cx, cy, r, -19, C.soot, { edge: (t) => 7 * Math.sin(t * Math.PI * 1.3) - 3 }) +
    P(curve([[cx - 22, cy - 38], [cx - 4, cy - 43], [cx + 16, cy - 37]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 }),
})
const waistcoat = (cx) =>
  P(poly([[cx - 40, 172], [cx - 15, 166], [cx, 206], [cx + 15, 166], [cx + 40, 172], [cx + 43, 292], [cx + 5, 305], [cx, 297], [cx - 5, 305], [cx - 43, 292]]), { f: C.board }) +
  P(poly([[cx - 17, 163], [cx - 2, 182], [cx - 21, 188]]), { f: C.white, w: W.mid }) + P(poly([[cx + 17, 163], [cx + 2, 182], [cx + 21, 188]]), { f: C.white, w: W.mid }) +
  [226, 250, 274].map((y) => P(blob(cx, y, 3.6, 3.6, { n: 6 }), { f: C.paperLight, w: W.fine })).join('') +
  P(poly([[cx + 17, 216], [cx + 34, 213], [cx + 33, 226], [cx + 18, 227]]), { f: C.steelDark, w: W.mid }) + P(curve([[cx + 14, 228], [cx + 37, 226]], 0.3), { s: C.steelDark, w: W.fine + 0.5 })
const pen = (a, b) => tube([a, b], 4.5, C.cheese, { out: 2.5, j: 0.2 }) + P(blob(b[0], b[1], 2.2, 2.2, { n: 5 }), { f: C.ink, s: null })
const penAtEar = (cx) => pen([cx + 38, 120], [cx + 57, 82])

function maitreD(o) {
  return person({ w: o.w ?? 280, skin: C.skin5, top: C.white, trousers: C.board, torsoW: 92, hair: maitreHair, body: waistcoat, ...o })
}

const maitrePieces = [
  {
    name: 'maitre-d', w: 280, h: 400,
    title: "The Maitre D', eager",
    desc: "The Maitre D', neat and upright in a charcoal waistcoat over a white shirt, holding out a menu whose tagline still has a gap, a pen hovering in the other hand, eyebrows up and mouth open mid word.",
    draw: () => maitreD({
      armL: (s) => [s, [s[0] - 24, s[1] + 40], [s[0] - 36, s[1] + 4]],
      armR: (s) => [s, [s[0] + 26, s[1] + 34], [s[0] + 36, s[1] - 6]],
      held: (cx, l, r) => miniMenu(turn(l[0] - 4, l[1] - 30, -8)) + pen([r[0] + 4, r[1] + 8], [r[0] - 10, r[1] - 30]),
      face: (cx) => brows(cx, 86, 17) + eyes(cx, 110, 16, { r: 6.5 }) + smile(cx, 124, 9, 11, { open: true }) + blush(cx, 124, 28, { op: 0.4 }),
    }),
  },
  {
    name: 'maitre-d-triumphant', w: 300, h: 400,
    title: "The Maitre D', triumphant",
    desc: "The Maitre D' with one arm high, holding up the strip of menu that carries the tagline, the other hand on a hip, eyes closed in upturned arcs and a huge open grin. A pen sits behind one ear.",
    draw: () => maitreD({
      w: 300,
      armL: (s) => [s, [s[0] - 26, s[1] + 42], [s[0] - 6, s[1] + 82]],
      armR: (s) => [s, [s[0] + 40, s[1] - 2], [s[0] + 60, s[1] - 54]],
      overHands: (cx, l, r) => {
        const T = turn(r[0] - 2, r[1] - 18, -7)
        return P(poly(box(T, -44, -14, 88, 28)), { f: C.paperLight, w: W.mid + 1 }) + P(curve([T([-34, 0]), T([-22, -3]), T([-8, 1])], 0.4), { s: C.ink, w: W.fine + 0.5 }) + P(curve([T([2, 0]), T([16, -3]), T([32, 1])], 0.4), { s: C.ink, w: W.fine + 0.5 }) +
          P(blob(r[0], r[1] - 2, 12, 11), { f: C.skin5 })
      },
      face: (cx) => brows(cx, 90, 17) + eyes(cx, 110, 16, { happy: true }) + smile(cx, 121, 15, 14, { open: true }) + blush(cx, 124, 29, { op: 0.4 }),
      after: penAtEar,
    }),
  },
  {
    name: 'maitre-d-alarmed', w: 280, h: 400,
    title: "The Maitre D', alarmed",
    desc: "The Maitre D' clutching a stack of printed menus in both arms while two sheets slip out and fall, eyes huge with tiny dots and mouth open in a wobbly square. A pen sits behind one ear.",
    draw: () => maitreD({
      armL: (s) => [s, [s[0] - 16, s[1] + 50], [s[0] + 8, s[1] + 74]],
      armR: (s) => [s, [s[0] + 16, s[1] + 50], [s[0] - 8, s[1] + 74]],
      held: (cx) => sheetOfPaper(turn(cx + 56, 306, 28)) + sheetOfPaper(turn(cx - 58, 334, -36)) +
        [[-5, 9], [4, -5], [-2, 3], [0, 0]].map(([dx, deg], i) => sheetOfPaper(turn(cx + dx, 240 - i * 3, deg), i === 3)).join(''),
      face: (cx) => brows(cx, 87, 17, { tilt: 4 }) +
        [-1, 1].map((k) => P(blob(cx + k * 17, 108, 10, 11, { n: 9 }), { f: C.white, w: W.mid }) + P(blob(cx + k * 17, 109, 2.6, 2.6, { n: 6 }), { f: C.ink, s: null })).join('') +
        P(rr(cx - 9, 123, 18, 12, 4), { f: C.soot, w: W.mid }),
      after: penAtEar,
    }),
  },
]

// A fork held in a hand at (x, y); deg 0 points it straight up.
function fork(x, y, deg) {
  const T = turn(x, y, deg)
  let t = tube([T([0, 10]), T([0, -34])], 4, C.steel, { out: 2.5, j: 0.2 })
  for (const u of [-7, 0, 7]) t += tube([T([u, -46]), T([u, -62])], 2, C.steel, { out: 2, j: 0.1 })
  t += P(poly(box(T, -9.5, -48, 19, 15), true, 0.4), { f: C.steel, w: W.mid })
  return t
}

const regularFaces = {
  rest: (cx) => eyes(cx, 110, 16, { r: 5 }) + P(curve([[cx - 8, 128], [cx + 8, 128]], 0.3), { w: W.mid + 0.5 }) + blush(cx, 124, 28, { op: 0.4 }),
  letDown: (cx) => brows(cx, 94, 17, { tilt: 3 }) +
    [-1, 1].map((k) => P(crClosed([[cx + k * 16 - 6, 109], [cx + k * 16 + 6, 109], [cx + k * 16 + 4, 115], [cx + k * 16, 117], [cx + k * 16 - 4, 115]]), { f: C.ink, s: null }) +
      P(curve([[cx + k * 16 - 9, 108], [cx + k * 16 + 9, 108]], 0.3), { w: W.mid + 0.5 })).join('') +
    P(curve([[cx - 8, 132], [cx, 128], [cx + 8, 132]], 0.3), { w: W.mid + 0.5 }) + blush(cx, 125, 28, { op: 0.3 }),
  pleased: (cx) => brows(cx, 91, 17) + eyes(cx, 110, 16, { happy: true }) + smile(cx, 124, 15, 9) + blush(cx, 124, 29),
}

function regular(face, forkUp) {
  return person({
    w: 300, seated: true, skin: C.skin1, top: C.steelDark, trousers: C.inkSoft, torsoW: 118, torsoH: 120,
    hair: (cx, cy, r) => ({
      back: '',
      front: cap(cx, cy, r, -19, C.crust, { bumps: 5 }),
    }),
    body: (cx) => P(poly([[cx - 21, 184], [cx + 21, 184], [cx + 25, 240], [cx, 254], [cx - 25, 240]]), { f: C.white, w: W.mid + 1 }) +
      P(curve([[cx, 196], [cx + 1, 244]], 0.4), { s: C.steel, w: W.fine + 0.5 }) +
      P(crClosed([[cx - 35, 160], [cx, 174], [cx + 35, 160], [cx + 37, 178], [cx, 193], [cx - 37, 178]]), { f: C.basil }) +
      P(poly([[cx - 31, 182], [cx - 12, 186], [cx - 12, 238], [cx - 31, 244]]), { f: C.basil }) +
      P(curve([[cx - 28, 232], [cx - 15, 229]], 0.3), { s: C.basilTint, w: W.fine }),
    armL: (s) => [s, [s[0] - 14, s[1] + 46], [s[0] + 20, s[1] + 62]],
    armR: forkUp ? (s) => [s, [s[0] + 24, s[1] + 40], [s[0] + 30, s[1] - 2]] : (s) => [s, [s[0] + 14, s[1] + 46], [s[0] - 16, s[1] + 62]],
    held: (cx, l, r) => fork(r[0], r[1], forkUp ? 4 : 78),
    face,
  })
}

const regularPieces = [
  ['regular', 'at rest', 'round dot eyes and a flat mouth, a fork held upright', regularFaces.rest, true],
  ['regular-let-down', 'let down', 'eyes half closed and looking down, a small downturned mouth, the fork lowered to the table', regularFaces.letDown, false],
  ['regular-pleased', 'pleased', 'eyes closed in upturned arcs and a wide smile, the fork raised', regularFaces.pleased, true],
].map(([name, mood, say, face, up]) => ({
  name, w: 300, h: 290,
  title: `The regular, ${mood}`,
  desc: `The regular, seated, top half only: a round figure with curly hair in a grey coat and a basil green scarf, a white napkin tucked at the collar, ${say}. A dining table goes in front.`,
  draw: () => regular(face, up),
}))

const overseerPiece = {
  name: 'overseer', w: 300, h: 400,
  title: 'The Overseer',
  desc: 'The Kitchen Overseer: a square shouldered figure in a long dark grey coat with a row of drawing pins by one lapel, a straight fringe and square spectacles, a rolled chart under one arm and a drawing pin held up in the other hand, one eye narrowed and a smile lifted at one corner.',
  draw: () => person({
    w: 300, skin: C.skin2, top: C.inkSoft, trousers: C.board, torsoW: 124, torsoR: 15,
    hair: (cx, cy, r) => ({
      back: '',
      front: cap(cx, cy, r, -21, C.board) + P(curve([[cx - 24, cy - 39], [cx - 6, cy - 44], [cx + 12, cy - 41]], 0.5), { s: C.steelDark, w: W.fine + 0.5 }),
    }),
    body: (cx) => P(poly([[cx - 62, 284], [cx + 62, 284], [cx + 69, 352], [cx - 69, 352]]), { f: C.inkSoft }) +
      P(rr(cx - 57, 276, 114, 22, 2), { f: C.inkSoft, s: null }) +
      P(curve([[cx, 226], [cx + 1, 350]], 0.6), { w: W.mid }) +
      P(poly([[cx - 16, 164], [cx + 16, 164], [cx, 194]]), { f: C.white, w: W.mid }) +
      P(curve([[cx - 17, 166], [cx - 30, 202], [cx, 228]], 0.4), { w: W.mid }) + P(curve([[cx + 17, 166], [cx + 30, 202], [cx, 228]], 0.4), { w: W.mid }) +
      [0, 1, 2, 3].map((i) => P(blob(cx + 20 + i * 10, 236 - i * 1.5, 4, 4, { n: 6 }), { f: C.steel, w: W.fine })).join('') +
      // the rolled chart, tucked under the arm that is drawn next
      tube([[cx - 98, 266], [cx - 22, 238]], 24, C.paperLight) +
      P(blob(cx - 103, 268, 9, 14, { rot: -20, n: 9 }), { f: C.white, w: W.mid + 1 }) + P(curve([[cx - 103, 268], [cx - 100, 262], [cx - 105, 259], [cx - 108, 268], [cx - 104, 276]], 0.2), { w: W.fine }),
    armL: (s) => [s, [s[0] - 18, s[1] + 44], [s[0] + 2, s[1] + 78]],
    armR: (s) => [s, [s[0] + 34, s[1] + 8], [s[0] + 46, s[1] - 40]],
    overHands: (cx, l, r) => P(curve([[r[0] + 3, r[1] - 12], [r[0] + 4, r[1] - 26]], 0.2), { w: W.fine + 0.5 }) + P(blob(r[0] + 3, r[1] - 12, 7, 5.5, { n: 7 }), { f: C.steel, w: W.mid }),
    face: (cx) => P(curve([[cx - 27, 93], [cx - 9, 93]], 0.3), { w: W.mid }) + P(curve([[cx + 8, 90], [cx + 17, 85], [cx + 27, 88]], 0.3), { w: W.mid }) +
      P(blob(cx - 17, 110, 5, 6, { n: 8, j: 0.3 }), { f: C.ink, s: null }) + P(blob(cx - 18.5, 107.5, 1.7, 1.7, { n: 6, j: 0.1 }), { f: C.white, s: null }) +
      P(curve([[cx + 10, 111], [cx + 17, 108], [cx + 24, 111]], 0.3), { w: W.mid + 0.5 }) +
      [-1, 1].map((k) => P(rr(cx + k * 17 - 13, 99, 26, 21, 5), { s: C.ink, w: W.mid, f: C.white, op: 0.35 }) + P(rr(cx + k * 17 - 13, 99, 26, 21, 5), { w: W.mid })).join('') +
      P(curve([[cx - 4, 107], [cx + 4, 107]], 0.2), { w: W.mid }) +
      P(curve([[cx - 9, 128], [cx, 131], [cx + 10, 125]], 0.3), { w: W.mid + 0.5 }) + blush(cx, 126, 30, { op: 0.4 }),
  }),
}

// -------------------------------------------------------- cards and toppings

// The four lines of this episode's card, in order.
export const LINES = [
  { name: 'tomato', bar: C.tomato },
  { name: 'mozzarella', bar: C.cheese },
  { name: 'basil', bar: C.basil },
  { name: 'mushroom', bar: C.cream },
]

export function lineMark(i, x, y) {
  if (i === 0) return P(blob(x, y, 7.5, 7, { n: 8 }), { f: C.tomato, w: W.fine + 0.5 }) + P(curve([[x - 4, y - 7], [x, y - 5], [x + 4, y - 8]], 0.2), { s: C.basil, w: W.fine })
  if (i === 1) return P(blob(x, y, 7.5, 7, { n: 8 }), { f: C.cheese, w: W.fine + 0.5 }) + P(curve([[x + 3.5, y], [x + 1, y + 3.5]], 0.2), { s: C.steelDark, w: 1.4 })
  if (i === 2) return P(leaf(x - 7, y + 3, 16, 9.5, -20), { f: C.basil, w: W.fine + 0.5 })
  return P(rr(x - 3, y, 6, 8, 2.5), { f: C.doughTint, w: W.fine + 0.5 }) + P(crClosed([[x - 8.5, y + 1], [x - 6, y - 5.5], [x, y - 8], [x + 6, y - 5.5], [x + 8.5, y + 1], [x, y + 2]]), { f: C.cream, w: W.fine + 0.5 })
}

/** A bar of n whole units, ticked so the count can be read. */
export function unitBar(x, y, n, u, h, fill, w = W.mid) {
  if (!n) return ''
  let t = P(rr(x, y - h / 2, n * u, h, Math.min(4, h / 3)), { f: fill, w })
  for (let i = 1; i < n; i++) t += P(curve([[x + i * u, y - h / 2 + 1.5], [x + i * u, y + h / 2 - 1.5]], 0.15), { w: w * 0.55 })
  return t
}

/** The four line recipe card: counts are tomato, mozzarella, basil, mushroom. */
export function card4(counts, glyph = true) {
  let t = P(rr(14, 14, 212, 176, 8), { f: C.white })
  for (let i = 0; i < 4; i++) t += P(curve([[22, 87 + i * 28], [218, 87 + i * 28]], 0.4), { s: C.basilTint, w: W.fine })
  t += P(curve([[22, 46], [218, 46]], 0.4), { s: C.tomato, w: W.mid })
  t += scribble(30, 118, 30, { s: C.ink })
  if (glyph) t += P(blob(198, 30, 11, 11), { f: C.crust, w: W.mid }) + P(blob(198, 30, 7, 7), { f: C.doughTint, s: null }) + P(blob(196, 28, 2.6, 2.6, { n: 6 }), { f: C.tomato, s: null }) + P(blob(201, 32, 2.2, 2.2, { n: 6 }), { f: C.white, s: null })
  counts.forEach((n, i) => {
    const y = 72 + i * 28
    t += lineMark(i, 34, y) + unitBar(52, y, n, 13, 14, LINES[i].bar)
  })
  return t
}

const say4 = (c) => LINES.map((l, i) => `${l.name} ${c[i]}`).join(', ')
const cardPieces = [
  ['recipe-card-margherita', 'the margherita', CARDS.margherita],
  ['recipe-card-family', 'the family margherita, the margherita with every line doubled', CARDS.family],
  ['recipe-card-funghi', 'the funghi', CARDS.funghi],
  ['recipe-card-loaded', 'the Loaded', CARDS.loaded],
  ['recipe-card-prep-list', 'the prep list, the margherita and the funghi added line by line', CARDS.prepList],
].map(([name, what, c]) => ({
  name, w: 240, h: 204,
  title: `The recipe card of ${what}`,
  desc: `One index card with four lines in order, each a bar of whole units behind a small topping mark: ${say4(c)}. A line that counts zero has no bar.`,
  draw: () => card4(c, name !== 'recipe-card-prep-list'),
}))

// Added for the v3 render: segment 25 of the flow review needs "a second card
// (first two lines 4 and 3)" and the kit had none. Its third and fourth lines
// are shown dimmed and are never read, so they are left empty here.
cardPieces.push({
  name: 'recipe-card-second', w: 240, h: 204,
  title: 'A second recipe card, first two lines 4 and 3',
  desc: 'One index card with four lines in order. Only its first two lines are filled: tomato 4, mozzarella 3. The video shows its third and fourth lines dimmed.',
  draw: () => card4([4, 3, 0, 0], false),
})

const mozzarellaPiece = {
  name: 'mozzarella', w: 110, h: 100,
  title: 'Topping: mozzarella',
  desc: 'A round yellow ball of fresh mozzarella with one round slice cut from it.',
  draw: () => {
    let t = P(blob(46, 50, 33, 31, { n: 12 }), { f: C.cheese })
    t += P(curve([[66, 62], [56, 72], [42, 75]], 0.3), { s: C.steel, w: W.mid }) + P(curve([[30, 34], [36, 28]], 0.2), { s: C.steel, w: W.fine })
    t += P(blob(80, 74, 20, 14, { n: 10 }), { f: C.cheese })
    t += P(blob(80, 73, 12, 7.5, { n: 8 }), { s: C.steel, w: W.fine })
    return t
  },
}

const ledgerCardPiece = {
  name: 'ledger-card', w: 220, h: 250,
  title: 'A card of the Pantry Ledger',
  desc: 'One card as the Pantry Ledger keeps it, also the card held up to the Ledger to ask it a question: far more lines than a recipe card, too many to count, each a plain bar with no topping beside it.',
  draw: () => {
    let t = P(rr(14, 14, 192, 222, 8), { f: C.white })
    t += P(curve([[22, 46], [198, 46]], 0.4), { s: C.tomato, w: W.mid }) + scribble(30, 104, 30, { s: C.ink })
    t += manyLines(28, 60, 2, 17, 9.5, 74, 88)
    for (const x of [100, 110, 120]) t += P(blob(x, 226, 2, 2, { n: 5 }), { f: C.inkSoft, s: null })
    return t
  },
}

// ------------------------------------------------------- the table and chalk

export const UNIT = 64 // one scoop along the table top
export const TABLE = { w: 740, h: 650, x0: 30, y0: 600 } // the near left corner

const tableTopPiece = {
  name: 'prep-table-top', w: TABLE.w, h: TABLE.h,
  title: 'The prep table, from above',
  desc: 'The wooden top of the prep table seen from straight above, as a flat plane with its front edge nearest. Arrows are chalked on it from its near left corner.',
  draw: () => {
    const { x0, y0 } = TABLE, x1 = TABLE.w - 30
    let t = P(poly([[x0, y0], [x1, y0], [x1, y0 + 28], [x0, y0 + 28]]), { f: C.crust })
    for (let x = x0 + 40; x < x1 - 20; x += 66) t += P(curve([[x, y0 + 14], [x + 20, y0 + 14]], 0.4), { s: C.wood, w: W.fine + 0.5 })
    t += P(rr(x0, y0 + 28, x1 - x0, 10, 3), { f: 'url(#lls-hatch)', s: null })
    t += P(poly([[x0, 20], [x1, 20], [x1, y0], [x0, y0]]), { f: C.wood })
    for (let i = 0; i < 15; i++) {
      const y = 52 + i * 37, a = x0 + 30 + ((i * 173) % 330), b = Math.min(x1 - 24, a + 170 + ((i * 97) % 190))
      const pts = []
      for (let x = a; x <= b; x += 34) pts.push([x, y + Math.sin(x / 44 + i) * 1.8])
      t += P(curve(pts, 0.5), { s: C.crust, w: W.fine, op: 0.8 })
    }
    return t
  },
}

function scoop(fill) {
  let t = P(rr(54, 28, 20, 16, 5), { f: C.steelDark, w: W.mid + 1 }) + P(blob(67, 36, 2.2, 2.2, { n: 5 }), { f: C.ink, s: null })
  t += P(blob(36, 36, 26, 26, { n: 12 }), { f: C.steel, w: W.mid + 1 })
  t += P(blob(36, 36, 20, 19.5, { n: 10, j: 1.3 }), { f: fill, w: W.mid })
  t += fill === C.tomato ? P(blob(31, 30, 5, 3, { rot: -30, n: 6 }), { f: C.blush, s: null, op: 0.9 }) : P(curve([[47, 39], [43, 47], [35, 50]], 0.3), { s: C.steel, w: W.fine + 0.5 })
  return t
}

// Chalk: a soft line with no ink outline, a little dry in places.
export const chalk = (d, col, w = 7) => P(d, { s: col, w }) + P(d, { s: C.white, w: w * 0.3, op: 0.4, x: dash(3, 13) })

function chalkArrow(dx, dy, col) {
  const x0 = 24, y0 = dy * UNIT + 24, x1 = dx * UNIT + 24, y1 = 24
  const at = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]
  const a = Math.atan2(y1 - y0, x1 - x0)
  const wing = (d) => [x1 - Math.cos(a + d) * 30, y1 - Math.sin(a + d) * 30]
  return chalk(curve([at(0), at(0.33), at(0.66), at(1)], 1.3), col) + chalk(curve([wing(0.46), [x1, y1], wing(-0.46)], 0.6), col)
}

const chalkPieces = [
  {
    name: 'chalk-arrow-tomato', w: 3 * UNIT + 48, h: 4 * UNIT + 48,
    title: 'A chalk arrow, tomato red',
    desc: 'A tomato red chalk arrow, the one you move this beat, drawn from the corner of the prep table to the point 3 scoops along and 4 up: the first two lines of the margherita card.',
    draw: () => chalkArrow(3, 4, C.tomato),
  },
  {
    name: 'chalk-arrow-basil', w: 10 * UNIT + 48, h: 6 * UNIT + 48,
    title: 'A chalk arrow, basil green',
    desc: 'A basil green chalk arrow, the reference, drawn from the corner of the prep table to the point 10 scoops along and 6 up: the first two lines of the Loaded card.',
    draw: () => chalkArrow(10, 6, C.basil),
  },
  {
    name: 'chalk-cross', w: 48, h: 48,
    title: 'A chalk cross',
    desc: 'A small white chalk cross that marks one point on the prep table.',
    draw: () => chalk(curve([[11, 11], [24, 24], [37, 37]], 0.8), C.white, 6.5) + chalk(curve([[37, 11], [24, 24], [11, 37]], 0.8), C.white, 6.5),
  },
  {
    name: 'chalk-arc', w: UNIT + 34, h: UNIT + 34,
    title: 'The chalk arc',
    desc: 'A white chalk arc swept round the corner of the prep table, one scoop from it, from the near edge to the left edge.',
    draw: () => {
      const pts = []
      for (let i = 0; i <= 8; i++) pts.push([10 + Math.cos((i / 8) * Math.PI / 2) * UNIT, UNIT + 24 - Math.sin((i / 8) * Math.PI / 2) * UNIT])
      return chalk(curve(pts, 0.7), C.white, 6.5)
    },
  },
  {
    name: 'chalk-mark', w: 40, h: 40,
    title: 'The chalk mark on the arc',
    desc: 'A round white chalk mark, ringed, for the point where an arrow crosses the arc.',
    draw: () => P(blob(20, 20, 6.5, 6.5, { n: 8 }), { f: C.white, s: null }) + chalk(blob(20, 20, 13, 13, { n: 10 }), C.white, 3.5),
  },
  {
    name: 'chalk-ring', w: 240, h: 84,
    title: 'A chalk ring',
    desc: 'A tomato red chalk ring, drawn by hand with its ends overlapping, wide enough to go round the first two lines of a recipe card.',
    draw: () => {
      const pts = []
      for (let i = 0; i <= 22; i++) {
        const a = -2.5 + (i / 22) * (Math.PI * 2 + 0.5), k = 1 - i * 0.004
        pts.push([120 + Math.cos(a) * 104 * k, 42 + Math.sin(a) * 31 * k])
      }
      return chalk(curve(pts, 1), C.tomato, 5.5)
    },
  },
  {
    name: 'chalk-outline-dashed', w: 600, h: 420,
    title: 'The dashed chalk outline',
    desc: 'A dashed outline with rounded corners, drawn by hand in soft grey chalk: the region where the kitchen picture holds and outside which it stops being true.',
    draw: () => P(rr(22, 22, 556, 376, 46, 3), { s: C.inkSoft, w: 6.5, x: dash(20, 15) }),
  },
]

// ----------------------------------------------------------- paper and rooms

export const pin = (x, y) => P(blob(x, y, 5.5, 5.5, { n: 7 }), { f: C.steel, w: W.fine + 0.5 }) + P(blob(x - 1.5, y - 1.5, 1.6, 1.6, { n: 5 }), { f: C.white, s: null })

function miniCard(x, y, counts) {
  let t = P(rr(x, y, 118, 72, 5), { f: C.white, w: W.mid + 1 })
  counts.forEach((n, i) => { t += unitBar(x + 12, y + 14 + i * 15, n, 7.5, 9, LINES[i].bar, W.fine) })
  return t
}

const paperPieces = [
  {
    name: 'menu', w: 170, h: 240,
    title: 'The menu',
    desc: 'A tall menu card with a fine border, a small pizza emblem, a handwritten title and four dishes with prices. The tagline at the foot is half written: a dashed box marks the gap still to fill.',
    draw: () => menuFace(18, 14, false),
  },
  {
    name: 'menu-stack', w: 196, h: 262,
    title: 'The stack of menus',
    desc: 'A stack of printed menus, the top one with its tagline written in full.',
    draw: () => {
      let t = ''
      for (let i = 4; i >= 1; i--) t += P(rr(18 + i * 6.5 + J(1.5), 14 + i * 6.5, 134, 212, 6), { f: C.paperLight, w: W.mid + 1 })
      return t + menuFace(18, 14, true)
    },
  },
  {
    name: 'menu-strip', w: 240, h: 80,
    title: 'The strip of menu',
    desc: 'A strip cut from the menu that carries the tagline alone, written in full.',
    draw: () => P(poly([[16, 20], [222, 16], [224, 60], [18, 64]]), { f: C.paperLight }) + scribble(34, 112, 41, { s: C.ink }) + scribble(130, 206, 39, { s: C.ink }),
  },
  {
    name: 'rankings', w: 450, h: 320,
    title: 'The two rankings',
    desc: 'Two columns of three small recipe cards pinned straight to the wall, the same three cards in each, in a different order. A thread runs from each card on the left to the same card on the right; the tomato red thread of the Loaded falls from the top of the left column to the bottom of the right.',
    draw: () => {
      const left = ['loaded', 'family', 'funghi'], right = ['family', 'funghi', 'loaded']
      const ys = [26, 122, 218], xl = 20, xr = 312
      let t = '', threads = '', pins = ''
      left.forEach((k, i) => { t += miniCard(xl, ys[i], CARDS[k]) })
      right.forEach((k, i) => { t += miniCard(xr, ys[i], CARDS[k]) })
      left.forEach((k, i) => {
        const j = right.indexOf(k), a = [xl + 108, ys[i] + 11], b = [xr + 10, ys[j] + 11]
        const d = curve([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 7], b], 0.5)
        threads += k === 'loaded' ? P(d, { s: C.tomato, w: W.mid + 1 }) : P(d, { s: C.inkSoft, w: W.fine + 0.5 })
        pins += pin(a[0], a[1]) + pin(b[0], b[1])
      })
      return t + threads + pins
    },
  },
  {
    name: 'pinned-scrap', w: 130, h: 116,
    title: 'The pinned scrap',
    desc: 'A plain scrap of paper, torn along its lower edge and pinned up by one pin. It is blank: the number it carries is laid over it.',
    draw: () => P(poly([[20, 28], [62, 22], [110, 26], [113, 62], [106, 92], [88, 84], [70, 96], [52, 86], [36, 98], [18, 86]], true, 0.8), { f: C.paperLight }) + pin(65, 36),
  },
  {
    name: 'blank-chart', w: 300, h: 380,
    title: 'The blank chart',
    desc: 'A conversion chart pinned up by its top corners: a pale sheet ruled into a header and two columns of empty rows, its lower corner still curling from the roll. Nothing is written on it.',
    draw: () => {
      let t = P(poly([[22, 26], [278, 24], [280, 356], [20, 358]]), { f: C.paperLight })
      t += P(poly([[24, 28], [276, 27], [276, 76], [24, 77]], true, 0.4), { f: C.doughTint, s: null })
      t += P(curve([[22, 77], [150, 76], [278, 77]], 0.5), { w: W.mid })
      for (let i = 1; i <= 5; i++) t += P(curve([[24, 77 + i * 47], [150, 77 + i * 47 + J(1)], [276, 77 + i * 47]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 })
      t += P(curve([[150, 30], [151, 190], [150, 354]], 0.5), { s: C.inkSoft, w: W.fine + 0.5 })
      t += P(crClosed([[280, 356], [262, 357], [254, 346], [262, 334], [280, 332]]), { f: C.white, w: W.mid + 1 })
      return t + pin(40, 42) + pin(260, 41)
    },
  },
  {
    name: 'dining-table', w: 360, h: 184,
    title: 'The dining table',
    desc: 'A small dining room table seen from the front, on one steel leg, under a plain white cloth that hangs in soft folds.',
    draw: () => {
      let t = P(rr(118, 156, 124, 16, 7), { f: C.inkSoft }) + P(rr(166, 92, 28, 70, 5), { f: C.steelDark })
      t += P(crClosed([[14, 56], [180, 58], [346, 56], [342, 80], [338, 100], [300, 94], [262, 102], [222, 95], [180, 103], [138, 95], [98, 102], [60, 94], [22, 100], [18, 80]]), { f: C.white })
      for (const [x, d] of [[60, 28], [138, 30], [222, 30], [300, 28]]) t += P(curve([[x, 94], [x + 2, 94 - d]], 0.5), { s: C.steel, w: W.fine + 0.5 })
      t += P(poly([[50, 12], [310, 12], [346, 56], [14, 56]]), { f: C.white })
      t += P(curve([[40, 46], [180, 47], [320, 46]], 0.5), { s: C.steel, w: W.fine })
      return t
    },
  },
  {
    name: 'plate', w: 250, h: 250,
    title: 'A plate',
    desc: 'A plain white dinner plate seen from above, with a wide rim.',
    draw: () => P(blob(125, 125, 115, 115, { n: 20, j: 1.8 }), { f: C.white }) + P(blob(125, 125, 84, 84, { n: 18, j: 1.5 }), { s: C.steel, w: W.mid }) +
      P(curve([[42, 96], [54, 68], [76, 48]], 0.4), { s: C.steel, w: W.fine + 0.5 }),
  },
  {
    name: 'kitchen-door', w: 260, h: 440,
    title: 'The kitchen door',
    desc: 'The swing door between the kitchen and the dining room: a dough coloured door in a wooden frame, with a round window, a steel push plate and a steel kick plate.',
    draw: () => {
      let t = P(poly([[14, 16], [246, 14], [248, 426], [12, 426]]), { f: C.crust })
      t += P(poly([[36, 38], [224, 37], [225, 426], [35, 426]]), { f: C.dough })
      t += P(blob(130, 132, 42, 42, { n: 14 }), { f: C.steel }) + P(blob(130, 132, 31, 31, { n: 12 }), { f: C.basilTint, w: W.mid + 1 })
      t += P(curve([[112, 126], [118, 116], [128, 110]], 0.3), { s: C.white, w: W.mid })
      t += P(rr(170, 216, 36, 76, 7), { f: C.steel, w: W.mid + 1 }) + P(curve([[188, 228], [188, 280]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })
      t += P(poly([[36, 356], [224, 356], [225, 426], [35, 426]]), { f: C.steel })
      for (const [x, y] of [[50, 370], [210, 370], [50, 412], [210, 412]]) t += P(blob(x, y, 3.5, 3.5, { n: 6 }), { f: C.steelDark, w: W.fine })
      for (const y of [72, 240]) t += P(rr(26, y, 12, 26, 3), { f: C.steelDark, w: W.mid })
      return t
    },
  },
]

const scoopPieces = [
  { name: 'scoop-tomato', w: 80, h: 80, title: 'A scoop of tomato', desc: 'One steel scoop of tomato seen from above: one whole unit on the prep table.', draw: () => scoop(C.tomato) },
  { name: 'scoop-mozzarella', w: 80, h: 80, title: 'A scoop of mozzarella', desc: 'One steel scoop of yellow mozzarella seen from above: one whole unit on the prep table.', draw: () => scoop(C.cheese) },
]

export const v3 = [
  ...chefPieces, ...cookPieces, ...maitrePieces, ...regularPieces, overseerPiece,
  ...cardPieces, mozzarellaPiece, ledgerCardPiece,
  tableTopPiece, ...scoopPieces, ...chalkPieces, ...paperPieces,
]
