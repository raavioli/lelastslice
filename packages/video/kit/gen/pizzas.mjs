import { C, W, P, J, blob, curve, crClosed, leaf } from './lib.mjs'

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

// Pizzas dressed from a recipe card: tomato, mozzarella, basil, mushroom.
// A dressed pizza's size is its card's length, so the radius is set by the
// square root of the sum of the squared counts; the margherita (3, 4, 1, 0)
// keeps the kit's radius of 85 and sets the scale for the others. Every
// topping is drawn by count. Tomato goes on in scoops, not as a spread.
const MARGHERITA_R = 85
export const cardLength = (c) => Math.hypot(...c)
export const cardRadius = (c) => (MARGHERITA_R * cardLength(c)) / cardLength([3, 4, 1, 0])
export const cardBox = (c) => Math.round(cardRadius(c) * 2 + 20)

function tomatoScoop(x, y, k) {
  return P(blob(x, y, 13.5 * k + J(1), 13 * k + J(1), { n: 9, j: 1.2 }), { f: C.tomato, w: W.mid }) + P(blob(x - 4 * k, y - 4.5 * k, 4.2 * k, 2.6 * k, { rot: -30, n: 6 }), { f: C.blush, s: null, op: 0.9 })
}

function mozzRound(x, y, k) {
  return P(blob(x, y, 15 * k + J(1.5), 14 * k + J(1.5), { n: 9, j: 1.4 }), { f: C.cheese, w: W.mid }) + P(curve([[x + 8 * k, y + 2 * k], [x + 5 * k, y + 7.5 * k], [x - 1 * k, y + 9 * k]], 0.3), { s: C.steel, w: W.fine + 0.5 })
}

function basilOn(x, y, deg, k) {
  const a = (deg * Math.PI) / 180
  return P(leaf(x - Math.cos(a) * 13 * k, y - Math.sin(a) * 13 * k, 26 * k, 15 * k, deg), { f: C.basil, w: W.mid }) +
    P(curve([[x - Math.cos(a) * 8 * k, y - Math.sin(a) * 8 * k], [x + Math.cos(a) * 7 * k, y + Math.sin(a) * 7 * k]], 0.3), { s: C.basilTint, w: W.fine, op: 0.8 })
}

// A slice of mushroom: the cap and the stalk in one outline, turned by deg.
function mushroomSlice(x, y, deg, k) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a) * k * 1.15, s = Math.sin(a) * k * 1.15
  const T = ([u, v]) => [x + u * c - v * s, y + u * s + v * c]
  return P(crClosed([[-14, 3], [-11, -7], [0, -12], [11, -7], [14, 3], [5, 3.5], [4.5, 12], [-4.5, 12], [-5, 3.5]].map(T)), { f: C.cream, w: W.mid }) +
    P(curve([[-9, -1], [0, -3.5], [9, -1]].map(T), 0.2), { s: C.steelDark, w: W.fine })
}

/** One pizza from its card. rings: [radius, first angle, 't m b f' kinds round the ring]. */
function cardPizza(counts, rings) {
  const R = cardRadius(counts), cx = cardBox(counts) / 2, k = (R / MARGHERITA_R) ** 0.4
  const want = { t: counts[0], m: counts[1], b: counts[2], f: counts[3] }
  const got = { t: 0, m: 0, b: 0, f: 0 }
  let t = pizza(cx, cx, R, C.doughTint)
  for (const [r, a0, kinds] of rings) {
    const list = kinds.split(' ')
    list.forEach((kind, i) => {
      const deg = a0 + (i * 360) / list.length + J(3)
      const [x, y] = polar(cx, cx, r + J(2), deg)
      got[kind]++
      if (kind === 't') t += tomatoScoop(x, y, k)
      else if (kind === 'm') t += mozzRound(x, y, k)
      else if (kind === 'b') t += basilOn(x, y, deg + 70, k)
      else t += mushroomSlice(x, y, deg + 90 + J(14), k)
    })
  }
  // the drawing must match the card, line for line
  for (const key of Object.keys(want)) if (want[key] !== got[key]) throw new Error(`pizza ${counts}: ${key} drawn ${got[key]}, card says ${want[key]}`)
  return t
}

export const CARDS = {
  margherita: [3, 4, 1, 0],
  family: [6, 8, 2, 0],
  funghi: [3, 4, 0, 4],
  loaded: [10, 6, 0, 12],
  prepList: [6, 8, 1, 4],
}

export const pizzas = [
  {
    name: 'pizza-margherita-personal', w: cardBox(CARDS.margherita), h: cardBox(CARDS.margherita),
    title: 'The margherita, dressed from its card',
    desc: 'A small round margherita seen from above, dressed by count from its recipe card: three scoops of tomato, four rounds of white mozzarella and one basil leaf on a golden crust. Its size sets the scale for the other pizzas.',
    draw: () => cardPizza(CARDS.margherita, [[0, 20, 'b'], [45, -64, 'm t m t m t m']]),
  },
  {
    name: 'pizza-margherita-family', w: cardBox(CARDS.family), h: cardBox(CARDS.family),
    title: 'The family margherita, dressed from its card',
    desc: 'A large round margherita seen from above, twice as far across as the margherita because every count on its card is doubled: six scoops of tomato, eight rounds of mozzarella and two basil leaves.',
    draw: () => cardPizza(CARDS.family, [[27, 10, 'b b'], [80, -90, 't t t t t t'], [128, -68, 'm m m m m m m m']]),
  },
  {
    name: 'pizza-funghi', w: cardBox(CARDS.funghi), h: cardBox(CARDS.funghi),
    title: 'The funghi, dressed from its card',
    desc: 'A round funghi seen from above, a little larger than the margherita: three scoops of tomato, four rounds of mozzarella and four slices of mushroom, with no basil.',
    draw: () => cardPizza(CARDS.funghi, [[31, -90, 't t t'], [70, -68, 'm f m f m f m f']]),
  },
  {
    name: 'pizza-loaded', w: cardBox(CARDS.loaded), h: cardBox(CARDS.loaded),
    title: 'The Loaded, dressed from its card',
    desc: 'A very large round pizza seen from above, more than three times as far across as the margherita: ten scoops of tomato, six rounds of mozzarella and twelve slices of mushroom, with no basil.',
    draw: () => cardPizza(CARDS.loaded, [[66, -90, 'm m m m m m'], [142, -72, 't t t t t t t t t t'], [216, -90, 'f f f f f f f f f f f f']]),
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
