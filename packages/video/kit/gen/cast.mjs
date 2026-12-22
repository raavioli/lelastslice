import { C, W, P, J, seed, blob, rr, poly, curve, crClosed, tube, puffs, eyes, smile, blush, brows, leaf } from './lib.mjs'

// A toque: puffs above a band. x is the band's left edge.
export function toque(x, y, w, h = 46) {
  const cx = x + w / 2
  const r = w * 0.3
  const top = puffs([[x + r * 0.55, y - r * 0.55, r], [cx, y - r * 1.05, r * 1.15], [x + w - r * 0.55, y - r * 0.55, r], [cx - r * 0.75, y - r * 1.25, r * 0.8], [cx + r * 0.75, y - r * 1.25, r * 0.8]], C.white)
  const band = P(rr(x, y, w, h, 8), { f: C.white })
  const pleats = [0.3, 0.5, 0.7].map((k) => P(curve([[x + w * k, y + 8], [x + w * k + J(1.5), y + h - 6]], 0.5), { s: C.steelDark, w: W.fine + 0.5 })).join('')
  const creases = P(curve([[cx - r * 0.9, y - r * 0.6], [cx - r * 0.6, y - r * 0.2], [cx - r * 0.55, y + 2]], 0.5), { s: C.steelDark, w: W.fine + 0.5 }) +
    P(curve([[cx + r * 0.9, y - r * 0.6], [cx + r * 0.6, y - r * 0.2], [cx + r * 0.55, y + 2]], 0.5), { s: C.steelDark, w: W.fine + 0.5 })
  return top + creases + band + pleats
}

// Arm presets from a shoulder; k is -1 for the figure's right (viewer's left), 1 for the other.
export const ARMS = {
  down: (s, k) => [s, [s[0] + k * 14, s[1] + 50], [s[0] + k * 12, s[1] + 98]],
  front: (s, k) => [s, [s[0] + k * 14, s[1] + 52], [s[0] - k * 28, s[1] + 70]],
  hold: (s, k) => [s, [s[0] + k * 12, s[1] + 52], [s[0] - k * 14, s[1] + 60]],
  up: (s, k) => [s, [s[0] + k * 38, s[1] - 6], [s[0] + k * 46, s[1] - 58]],
  wave: (s, k) => [s, [s[0] + k * 42, s[1] + 4], [s[0] + k * 58, s[1] - 44]],
}

/**
 * A person in the cast. Proportions are shared so every person composes at
 * the same scale: head centre y 104, shoulders y 186, hips y 300, soles y 386.
 */
export function person(o) {
  const cx = o.w / 2
  const tw = o.torsoW ?? 104
  const top = o.top
  const sleeve = o.sleeve ?? top
  const out = []
  // legs and shoes; a seated figure shows its top half only
  if (!o.seated) {
  out.push(tube([[cx - 20, 290], [cx - 21, 330], [cx - 22, 366]], 24, o.trousers))
  out.push(tube([[cx + 20, 290], [cx + 21, 330], [cx + 22, 366]], 24, o.trousers))
  out.push(P(blob(cx - 28, 375, 22, 11), { f: o.shoes ?? C.inkSoft }))
  out.push(P(blob(cx + 28, 375, 22, 11), { f: o.shoes ?? C.inkSoft }))
  }
  // neck, then the body over it
  out.push(P(rr(cx - 13, 136, 26, 40, 8), { f: o.skin }))
  out.push(P(rr(cx - tw / 2, 164, tw, o.torsoH ?? 140, o.torsoR ?? 30), { f: top }))
  if (o.body) out.push(o.body(cx, tw))
  // arms and what the hands hold
  const L = [cx - tw / 2 + 10, 186], R = [cx + tw / 2 - 10, 186]
  const armL = (typeof o.armL === 'function' ? o.armL : ARMS[o.armL ?? 'down'])(L, -1)
  const armR = (typeof o.armR === 'function' ? o.armR : ARMS[o.armR ?? 'down'])(R, 1)
  out.push(tube(armL, 22, sleeve))
  out.push(tube(armR, 22, sleeve))
  if (o.held) out.push(o.held(cx, armL.at(-1), armR.at(-1)))
  for (const h of [armL.at(-1), armR.at(-1)]) out.push(P(blob(h[0], h[1] + 2, 13, 13), { f: o.skin }))
  if (o.overHands) out.push(o.overHands(cx, armL.at(-1), armR.at(-1)))
  // head
  const hair = o.hair ? o.hair(cx, 104, 46) : { back: '', front: '' }
  out.push(hair.back)
  out.push(P(blob(cx - 45, 112, 9, 11), { f: o.skin }), P(blob(cx + 45, 112, 9, 11), { f: o.skin }))
  out.push(P(blob(cx, 104, 46, 47), { f: o.skin }))
  out.push(hair.front)
  out.push(o.face ? o.face(cx) : eyes(cx, 110, 16) + smile(cx, 128, 11, 7) + blush(cx, 124, 28))
  if (o.after) out.push(o.after(cx))
  return out.join('')
}

// A cap of hair or cloth over the top of the head, cut off at y = cy + cut.
export function cap(cx, cy, r, cut, fill, o = {}) {
  const pts = []
  const a0 = Math.asin(Math.max(-1, Math.min(1, cut / (r + 3))))
  const steps = 12
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - a0 + (i / steps) * (Math.PI + 2 * a0)
    pts.push([cx + Math.cos(a) * (r + 3) + J(0.6), cy + Math.sin(a) * (r + 3) + J(0.6)])
  }
  // the lower edge, back across the forehead
  const n = o.bumps ?? 0
  const left = pts[0][0], right = pts.at(-1)[0]
  const edge = o.edge ?? ((t) => 0)
  for (let i = 1; i < (n ? n * 2 : 6); i++) {
    const t = i / (n ? n * 2 : 6)
    const x = right + (left - right) * t
    const bump = n ? (i % 2 ? 6 : -2) : 0
    pts.push([x, cy + cut + bump + edge(t)])
  }
  return P(crClosed(pts), { f: fill })
}

// Where a robot hand sits: a little past the end of its arm.
const handAt = (pts) => {
  const [a, b] = pts.slice(-2)
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [b[0] + ((b[0] - a[0]) / l) * 8, b[1] + ((b[1] - a[1]) / l) * 8]
}

/**
 * The Head Chef. With no variant it is the kit's own drawing. A variant can
 * set either arm (three points from the shoulder), a hat in place of the toque, the face on the screen
 * (eyes and a mouth only, never a number), a head tilt in degrees, and an
 * extra mark beside the head.
 */
export function headChef(v = {}) {
  const o = []
  o.push(tube([[138, 392], [137, 414], [136, 436]], 18, C.steelDark), tube([[182, 392], [183, 414], [184, 436]], 18, C.steelDark))
  o.push(P(rr(108, 430, 50, 22, 10), { f: C.inkSoft }), P(rr(162, 430, 50, 22, 10), { f: C.inkSoft }))
  o.push(P(rr(146, 270, 28, 26, 5), { f: C.steelDark }))
  o.push(P(rr(98, 288, 124, 110, 22), { f: C.steel }))
  o.push(P(poly([[126, 294], [194, 294], [198, 330], [214, 402], [106, 402], [122, 330]]), { f: C.tomato }))
  o.push(P(rr(132, 352, 56, 32, 6), { f: C.paperLight, w: W.mid }), P(curve([[160, 354], [160, 382]]), { w: W.mid }))
  o.push(P(blob(160, 320, 13, 13), { f: C.basil, w: W.mid }), P(poly([[154, 314], [167, 316], [158, 328]]), { f: C.cheese, s: C.paperLight, w: W.fine }))
  // arms
  const posed = Boolean(v.armL || v.armR)
  const aL = v.armL ?? [[104, 306], [82, 346], [84, 390]]
  const aR = v.armR ?? [[216, 306], [248, 300], [262, 258]]
  o.push(tube(aL, 18, C.steel))
  o.push(tube(aR, 18, C.steel))
  for (const [x, y] of [[104, 308], aL[1], [216, 308], aR[1]]) o.push(P(blob(x, y, 11, 11), { f: C.basil, w: W.mid + 1 }), P(blob(x, y, 3.5, 3.5, { n: 6 }), { f: C.paperLight, s: null }))
  const hL = v.armL ? handAt(aL) : [84, 398], hR = v.armR ? handAt(aR) : [264, 250]
  o.push(P(blob(hL[0], hL[1], 15, 14), { f: C.steel }), P(blob(hR[0], hR[1], 15, 14), { f: C.steel }))
  if (posed) {
    for (const h of [hL, hR]) if (h[1] < 330) o.push(P(curve([[h[0] - 8, h[1] - 4], [h[0] - 2, h[1] - 10], [h[0] + 6, h[1] - 8]], 0.3), { w: W.fine + 0.5 }))
  } else o.push(P(curve([[256, 246], [262, 240], [270, 242]], 0.3), { w: W.fine + 0.5 }))
  // head
  const h = []
  h.push(P(blob(72, 212, 14, 17), { f: C.basil }), P(blob(248, 212, 14, 17), { f: C.basil }))
  h.push(P(rr(78, 140, 164, 136, 26), { f: C.steel }))
  h.push(P(rr(94, 156, 132, 104, 18), { f: C.board, w: W.mid + 1 }))
  if (v.face) h.push(v.face())
  else {
    for (const k of [-1, 1]) {
      h.push(P(blob(160 + k * 25, 200, 10, 12.5, { n: 9 }), { f: C.cheese, s: null }))
      h.push(P(blob(160 + k * 25 - 3, 195, 3.2, 3.2, { n: 6 }), { f: C.white, s: null }))
    }
    h.push(smile(160, 226, 20, 12, { color: C.cheese, w: 5 }))
  }
  if (!v.noBlush) h.push(blush(160, 230, 44, { op: 0.85, rx: 9, ry: 5.5 }))
  h.push(P(curve([[100, 170], [104, 166], [110, 164]], 0.2), { s: C.inkSoft, w: W.fine }))
  h.push(v.hat ? v.hat() : toque(112, 100, 96, 46))
  o.push(v.tilt ? `<g transform="rotate(${v.tilt} 160 276)">${h.join('')}</g>` : h.join(''))
  if (v.extra) o.push(v.extra())
  return o.join('')
}

/** The new cook, "you". With no variant it is the kit's own drawing; a variant can set the arms, what the hands hold and the face. */
export function cook(v = {}) {
  return person({
      w: 260, skin: C.skin3, top: C.white, trousers: C.inkSoft,
      hair: (cx, cy, r) => ({
        back: P(blob(cx, cy - 6, r + 7, r + 4), { f: C.soot }),
        front: cap(cx, cy, r, -18, C.soot, { bumps: 5 }) +
          P(poly([[cx - 40, cy - 30], [cx - 32, cy - 76], [cx + 32, cy - 76], [cx + 40, cy - 30]]), { f: C.white }) +
          [-16, 0, 16].map((dx) => P(curve([[cx + dx * 1.15, cy - 36], [cx + dx, cy - 70]], 0.4), { s: C.steelDark, w: W.fine + 0.5 })).join('') +
          P(curve([[cx - 39, cy - 40], [cx + 39, cy - 40]], 0.4), { s: C.steelDark, w: W.fine + 0.5 }),
      }),
      body: (cx, tw) => P(poly([[cx - 28, 198], [cx + 28, 198], [cx + 32, 246], [cx + tw / 2 + 4, 338], [cx - tw / 2 - 4, 338], [cx - 32, 246]]), { f: C.dough }) +
        P(curve([[cx - 28, 200], [cx - 14, 170]]), { w: W.mid }) + P(curve([[cx + 28, 200], [cx + 14, 170]]), { w: W.mid }) +
        P(rr(cx - 22, 280, 44, 28, 6), { f: C.doughTint, w: W.mid }) +
        P(poly([[cx - 20, 162], [cx + 20, 162], [cx, 186]]), { f: C.cheese, w: W.mid + 1 }),
      armL: v.armL ?? 'front', armR: v.armR ?? 'front', overHands: v.overHands,
      held: v.held ?? ((cx) => P(rr(cx - 26, 230, 52, 40, 5), { f: C.paperLight, w: W.mid + 1 }) + [242, 252, 262].map((y) => P(curve([[cx - 16, y], [cx + 14, y]], 0.5), { s: C.inkSoft, w: W.fine })).join('') +
        [cx - 14, cx, cx + 14].map((x) => P(blob(x, 230, 3.5, 3.5, { n: 6 }), { f: C.steel, w: W.fine })).join('')),
      face: v.face ?? ((cx) => brows(cx, 92, 17, { tilt: -2 }) + eyes(cx, 110, 16) + smile(cx, 126, 10, 10, { open: true }) + blush(cx, 124, 28)),
  })
}

export const cast = [
  {
    name: 'head-chef', w: 320, h: 460,
    title: 'Head Chef: the robot chef',
    desc: 'A friendly robot chef with a screen for a face, two yellow eyes and a yellow smile, a white toque, green joints and a tomato red apron. One arm is down, the other is raised, ready to hold a ticket.',
    draw: () => headChef(),
  },
  {
    name: 'new-cook', w: 260, h: 400,
    title: 'The new cook',
    desc: 'A trainee cook with short dark curls under a pleated paper chef hat, a white jacket, a yellow neckerchief and an apron a size too big, holding a little notepad in both hands with an eager smile.',
    draw: () => cook(),
  },
  {
    name: 'sous-chef', w: 280, h: 400,
    title: 'The Sous Chef',
    desc: 'A calm, capable cook in a basil green jacket and a tomato red bandana, holding up a yellow sticky note in one hand: small changes to how the Head Chef works.',
    draw: () => person({
      w: 280, skin: C.skin5, top: C.basil, trousers: C.inkSoft,
      hair: (cx, cy, r) => ({
        back: '',
        front: cap(cx, cy, r, -14, C.tomato) + P(blob(cx + 46, cy - 10, 9, 13, { rot: 30 }), { f: C.tomato }) + P(blob(cx + 54, cy + 4, 7, 12, { rot: -20 }), { f: C.tomato }) +
          [[-20, -30], [8, -36], [26, -22]].map(([x, y]) => P(blob(cx + x, cy + y, 3, 3, { n: 6 }), { f: C.paperLight, s: null })).join(''),
      }),
      body: (cx) => [190, 222, 254].flatMap((y) => [P(blob(cx - 18, y, 4, 4, { n: 6 }), { f: C.paperLight, w: W.fine }), P(blob(cx + 18, y, 4, 4, { n: 6 }), { f: C.paperLight, w: W.fine })]).join('') +
        P(curve([[cx - 30, 166], [cx, 182], [cx + 30, 166]]), { w: W.mid }),
      armL: 'down', armR: 'wave',
      overHands: (cx, l, r) => P(poly([[r[0] - 8, r[1] - 46], [r[0] + 30, r[1] - 50], [r[0] + 32, r[1] - 12], [r[0] - 6, r[1] - 8]]), { f: C.cheese, w: W.mid + 1 }) +
        P(curve([[r[0] + 2, r[1] - 36], [r[0] + 22, r[1] - 38]], 0.4), { s: C.inkSoft, w: W.fine }) + P(curve([[r[0] + 2, r[1] - 26], [r[0] + 16, r[1] - 27]], 0.4), { s: C.inkSoft, w: W.fine }) +
        P(blob(r[0], r[1] - 6, 12, 11), { f: C.skin5 }),
      face: (cx) => brows(cx, 92, 17) + eyes(cx, 110, 16) + smile(cx, 126, 13, 8) + blush(cx, 124, 28, { op: 0.4 }),
    }),
  },
  {
    name: 'food-critic', w: 280, h: 400,
    title: 'The Food Critic',
    desc: 'A thoughtful taster with short silver hair, round glasses, an olive jacket and a tomato red scarf, holding a scoring clipboard and a tasting spoon, one eyebrow raised.',
    draw: () => person({
      w: 280, skin: C.skin1, top: C.olive, trousers: C.board, torsoW: 96,
      hair: (cx, cy, r) => ({
        back: P(blob(cx, cy - 4, r + 4, r + 2), { f: C.steel }),
        front: cap(cx, cy, r, -14, C.steel, { edge: (t) => 9 * Math.sin(t * Math.PI * 3) - (t > 0.7 ? 6 : 0) }) +
          P(curve([[cx - 26, cy - 34], [cx - 8, cy - 40], [cx + 14, cy - 36]], 0.5), { s: C.steelDark, w: W.fine + 0.5 }) + P(curve([[cx - 6, cy - 26], [cx + 14, cy - 30], [cx + 30, cy - 24]], 0.5), { s: C.steelDark, w: W.fine + 0.5 }),
      }),
      body: (cx) => P(crClosed([[cx - 34, 160], [cx, 174], [cx + 34, 160], [cx + 36, 178], [cx, 192], [cx - 36, 178]]), { f: C.tomato }) +
        P(poly([[cx + 10, 184], [cx + 28, 184], [cx + 30, 246], [cx + 12, 240]]), { f: C.tomato }) +
        P(curve([[cx + 14, 228], [cx + 28, 232]], 0.3), { s: C.paperLight, w: W.fine }),
      armL: 'hold', armR: 'up',
      held: (cx, l, r) => P(rr(l[0] - 4, l[1] - 58, 60, 78, 6), { f: C.crust }) + P(rr(l[0] + 3, l[1] - 48, 46, 62, 3), { f: C.paperLight, w: W.mid }) +
        P(rr(l[0] + 14, l[1] - 64, 24, 12, 3), { f: C.steelDark, w: W.mid }) +
        P(curve([[l[0] + 10, l[1] - 34], [l[0] + 14, l[1] - 29], [l[0] + 22, l[1] - 40]], 0.3), { s: C.basil, w: W.mid }) +
        P(curve([[l[0] + 10, l[1] - 14], [l[0] + 14, l[1] - 9], [l[0] + 22, l[1] - 20]], 0.3), { s: C.basil, w: W.mid }) +
        P(curve([[l[0] + 28, l[1] - 35], [l[0] + 42, l[1] - 35]], 0.3), { s: C.inkSoft, w: W.fine }) + P(curve([[l[0] + 28, l[1] - 15], [l[0] + 40, l[1] - 15]], 0.3), { s: C.inkSoft, w: W.fine }) +
        P(curve([[r[0], r[1] + 6], [r[0] + 2, r[1] - 30]], 0.3), { s: C.steelDark, w: 6 }) + P(blob(r[0] + 2, r[1] - 40, 9, 12), { f: C.steel, w: W.mid + 1 }),
      face: (cx) => P(curve([[cx - 25, 94], [cx - 16, 90], [cx - 8, 94]], 0.3), { w: W.mid }) + P(curve([[cx + 8, 88], [cx + 16, 82], [cx + 25, 86]], 0.3), { w: W.mid }) +
        eyes(cx, 110, 16, { r: 5 }) +
        P(blob(cx - 16, 110, 13, 12), { s: C.ink, w: W.mid, f: C.white, op: 0.35 }) + P(blob(cx + 16, 110, 13, 12), { s: C.ink, w: W.mid, f: C.white, op: 0.35 }) +
        P(blob(cx - 16, 110, 13, 12), { w: W.mid }) + P(blob(cx + 16, 110, 13, 12), { w: W.mid }) + P(curve([[cx - 3, 108], [cx + 3, 108]], 0.2), { w: W.mid }) +
        P(curve([[cx - 7, 130], [cx + 1, 132], [cx + 9, 129]], 0.3), { w: W.mid + 0.5 }) + blush(cx, 126, 29, { op: 0.4 }),
    }),
  },
  {
    name: 'kitchen-guard', w: 300, h: 400,
    title: 'The Kitchen Guard',
    desc: 'A sturdy, friendly door keeper in a tomato red jacket with a green shield badge and a green cap, one palm raised to stop a ticket and a magnifying glass in the other hand to inspect it.',
    draw: () => person({
      w: 300, skin: C.skin4, top: C.tomato, trousers: C.board, torsoW: 124,
      hair: (cx, cy, r) => ({
        back: '',
        front: cap(cx, cy, r, -12, C.basil) + P(crClosed([[cx - 46, cy - 14], [cx + 10, cy - 20], [cx + 70, cy - 12], [cx + 66, cy - 2], [cx + 8, cy - 6], [cx - 44, cy - 4]]), { f: C.basil }) +
          P(blob(cx, cy - 46, 6, 5, { n: 6 }), { f: C.basil, w: W.mid }),
      }),
      body: (cx) => P(crClosed([[cx + 18, 196], [cx + 40, 196], [cx + 40, 220], [cx + 29, 232], [cx + 18, 220]]), { f: C.basil, w: W.mid + 1 }) +
        P(curve([[cx + 23, 212], [cx + 28, 218], [cx + 36, 206]], 0.3), { s: C.paperLight, w: W.mid }) +
        P(curve([[cx, 168], [cx, 300]], 0.8), { w: W.mid }),
      armL: 'down', armR: 'up',
      held: (cx, l) => P(curve([[l[0] + 2, l[1] + 2], [l[0] - 16, l[1] - 26]], 0.3), { s: C.ink, w: 14 }) + P(curve([[l[0] + 2, l[1] + 2], [l[0] - 16, l[1] - 26]], 0.3), { s: C.crust, w: 7 }) +
        P(blob(l[0] - 28, l[1] - 46, 22, 22), { f: C.basilTint, w: W.out + 1 }) + P(curve([[l[0] - 38, l[1] - 54], [l[0] - 32, l[1] - 60]], 0.2), { s: C.white, w: W.mid }),
      overHands: (cx, l, r) => {
        let t = ''
        for (const dx of [-10, -3.5, 3, 9.5]) {
          const d = curve([[r[0] + dx, r[1] - 12], [r[0] + dx * 1.1, r[1] - (Math.abs(dx) > 8 ? 30 : 35)]], 0.2)
          t += P(d, { s: C.ink, w: 11 }) + P(d, { s: C.skin4, w: 5 })
        }
        const th = curve([[r[0] - 10, r[1] - 2], [r[0] - 22, r[1] - 14]], 0.2)
        t += P(th, { s: C.ink, w: 12 }) + P(th, { s: C.skin4, w: 6 })
        return t + P(blob(r[0], r[1] - 6, 15, 16), { f: C.skin4 })
      },
      face: (cx) => brows(cx, 92, 17, { tilt: 3 }) + eyes(cx, 110, 16) + smile(cx, 128, 10, 6) + blush(cx, 124, 28, { op: 0.4 }),
    }),
  },
  {
    name: 'space-saver', w: 300, h: 400,
    title: 'The Space Saver',
    desc: 'A brisk, practical packer in a yellow beanie, a pale green shirt and dough coloured overalls, pulling a tape measure across from its tomato red case to fit more into less room.',
    draw: () => person({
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
      armR: (s) => [s, [s[0] + 18, s[1] + 44], [s[0] + 10, s[1] + 82]],
      held: (cx, l, r) => {
        const y = l[1] + 4
        let t = P(rr(l[0] - 4, y - 7, r[0] - l[0] + 6, 14, 2), { f: C.cheese, w: W.mid })
        for (let x = l[0] + 26; x < r[0] - 6; x += 9) t += P(curve([[x, y - 7], [x, y - (x % 2 ? 1 : 3)]], 0.1), { w: W.fine - 0.5 })
        t += P(rr(l[0] - 30, y - 24, 46, 44, 12), { f: C.tomato }) + P(blob(l[0] - 7, y - 2, 9, 9), { f: C.steel, w: W.mid })
        return t
      },
      face: (cx) => brows(cx, 94, 17) + eyes(cx, 110, 16, { happy: true }) + smile(cx, 126, 12, 9, { open: true }) + blush(cx, 122, 28),
    }),
  },
]
