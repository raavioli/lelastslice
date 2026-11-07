import { C, W, P, J, blob, curve, leaf } from './lib.mjs'

// A pizza seen from above: crust, then the base, then what lies on it.
function pizza(cx, cy, R, base) {
  let t = P(blob(cx, cy, R, R, { n: 20, j: 2.2 }), { f: C.crust })
  t += P(blob(cx, cy, R - 6, R - 6, { n: 18, j: 1.5 }), { f: C.dough, s: null })
  t += P(blob(cx, cy, R - 15, R - 15, { n: 18, j: 2.4 }), { f: base, w: W.mid })
  for (let i = 0; i < Math.round(R / 7); i++) {
    const a = (i / Math.round(R / 7)) * Math.PI * 2 + J(0.15)
    const r = R - 8 + J(1.5)
    t += P(blob(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, 1.6, { rot: (a * 180) / Math.PI + 90, n: 6 }), { f: C.crust, s: null, op: 0.75 })
  }
  return t
}

const polar = (cx, cy, r, deg) => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r]

function mozz(x, y, fill = C.white) {
  return P(blob(x, y, 15 + J(1.5), 14 + J(1.5), { n: 9, j: 1.4 }), { f: fill, w: W.mid }) + P(blob(x - 3, y - 3, 4, 3, { n: 6 }), { f: C.white, s: null, op: 0.9 })
}

function basilLeaf(x, y, deg) {
  const a = (deg * Math.PI) / 180
  return P(leaf(x - Math.cos(a) * 13, y - Math.sin(a) * 13, 26, 15, deg), { f: C.basil, w: W.mid })
}

function garlic(x, y, deg) {
  return P(blob(x, y, 8.5, 5.5, { rot: deg, n: 7 }), { f: C.white, w: W.fine }) + P(curve([polar(x, y, -3, deg), polar(x, y, 3, deg)], 0.1), { s: C.steelDark, w: 1.2 })
}

function margherita(cx, cy, R, mozzAt, basilAt) {
  let t = pizza(cx, cy, R, C.tomato)
  for (const [r, d] of mozzAt) t += mozz(...polar(cx, cy, r, d))
  for (const [r, d] of basilAt) t += basilLeaf(...polar(cx, cy, r, d), d + 70)
  return t
}

export const pizzas = [
  {
    name: 'pizza-margherita-personal', w: 190, h: 190,
    title: 'A personal margherita',
    desc: 'A small round margherita seen from above: golden crust, tomato sauce, four rounds of white mozzarella and three basil leaves.',
    draw: () => margherita(95, 95, 85, [[40, 20], [40, 110], [40, 200], [40, 290]], [[46, 65], [44, 185], [12, 300]]),
  },
  {
    name: 'pizza-margherita-family', w: 260, h: 260,
    title: 'A family margherita',
    desc: 'A large round margherita seen from above, twice the area of the personal one with twice the toppings in the same proportions: eight rounds of mozzarella and six basil leaves.',
    draw: () => margherita(130, 130, 120, [[34, 30], [34, 150], [34, 270], [78, 0], [78, 72], [78, 144], [78, 216], [78, 288]], [[58, 36], [58, 108], [58, 180], [58, 252], [60, 324], [0, 0]].slice(0, 6)),
  },
  {
    name: 'pizza-bianca', w: 190, h: 190,
    title: 'A bianca',
    desc: 'A small round white pizza seen from above: no tomato, a creamy base with soft rounds of mozzarella, sprigs of rosemary, slices of garlic and flecks of black pepper.',
    draw: () => {
      let t = pizza(95, 95, 85, C.doughTint)
      for (const [r, d] of [[38, 30], [38, 150], [38, 270], [0, 0]]) t += mozz(...polar(95, 95, r, d))
      for (const [r, d] of [[48, 90], [50, 210], [48, 330]]) {
        const [x, y] = polar(95, 95, r, d)
        const a = d + 90
        const p0 = polar(x, y, -16, a), p1 = polar(x, y, 16, a)
        t += P(curve([p0, p1], 0.4), { s: C.olive, w: W.mid })
        for (let k = -12; k <= 12; k += 6) {
          const [bx, by] = polar(x, y, k, a)
          t += P(curve([[bx, by], polar(bx, by, 7, a - 50)], 0.1), { s: C.basil, w: W.fine }) + P(curve([[bx, by], polar(bx, by, 7, a + 230)], 0.1), { s: C.basil, w: W.fine })
        }
      }
      for (const [r, d] of [[20, 90], [22, 210], [24, 330], [60, 0], [60, 120], [60, 240]]) t += garlic(...polar(95, 95, r, d), d)
      for (let i = 0; i < 14; i++) t += P(blob(...polar(95, 95, 10 + ((i * 29) % 56), i * 53), 1.6, 1.6, { n: 5 }), { f: C.ink, s: null, op: 0.8 })
      return t
    },
  },
  {
    name: 'pizza-marinara', w: 190, h: 190,
    title: 'A marinara',
    desc: 'A small round pizza seen from above with no cheese: tomato sauce, thin slices of garlic, flecks of oregano and a drizzle of olive oil.',
    draw: () => {
      let t = pizza(95, 95, 85, C.tomato)
      for (const [r, d] of [[18, 40], [20, 160], [18, 280], [46, 0], [46, 70], [48, 140], [46, 210], [48, 290], [56, 330]]) t += garlic(...polar(95, 95, r, d), d + 30)
      for (let i = 0; i < 26; i++) t += P(blob(...polar(95, 95, 8 + ((i * 31) % 58), i * 47), 2, 1.4, { rot: i * 40, n: 5 }), { f: C.olive, s: null })
      t += P(curve([[50, 70], [70, 60], [92, 74], [116, 62], [138, 76]], 0.6), { s: C.cheese, w: W.fine + 0.5, op: 0.8 })
      t += P(curve([[58, 122], [80, 132], [104, 120], [128, 134]], 0.6), { s: C.cheese, w: W.fine + 0.5, op: 0.8 })
      return t
    },
  },
]
