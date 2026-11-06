import { C, W, P, J, blob, rr, poly, curve, crClosed, tube, leaf } from './lib.mjs'

function vein(x, y, len, deg) {
  const a = (deg * Math.PI) / 180
  return P(curve([[x + Math.cos(a) * len * 0.15, y + Math.sin(a) * len * 0.15], [x + Math.cos(a) * len * 0.75, y + Math.sin(a) * len * 0.75]], 0.3), { s: C.basilTint, w: W.fine, op: 0.8 })
}

function grain(x, y, s, deg) {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a) * s, d = Math.sin(a) * s
  return P(poly([[x - c + d, y - d - c], [x + c + d, y + d - c], [x + c - d, y + d + c], [x - c - d, y - d + c]], true, 0.2), { f: C.white, w: W.fine - 0.4 })
}

export const toppings = [
  {
    name: 'tomato', w: 100, h: 100,
    title: 'Topping: a tomato',
    desc: 'A ripe red tomato with a green star of leaves and a short stem on top.',
    draw: () => {
      let t = P(blob(50, 60, 37, 32, { n: 12 }), { f: C.tomato })
      t += P(blob(36, 48, 10, 6, { rot: -30, n: 7 }), { f: C.blush, s: null, op: 0.9 })
      t += P(curve([[22, 62], [26, 74], [36, 82]], 0.3), { s: C.brick, w: W.fine + 0.5 })
      for (const deg of [-170, -120, -60, -10, 40, 140]) t += P(leaf(50, 31, deg === 40 || deg === 140 ? 15 : 19, 9, deg), { f: C.basil, w: W.mid })
      t += tube([[50, 31], [52, 22], [56, 16]], 4, C.basil, { j: 0.2, out: 3 })
      return t
    },
  },
  {
    name: 'cheese', w: 120, h: 100,
    title: 'Topping: a wedge of cheese',
    desc: 'A yellow wedge of cheese with round holes in its side.',
    draw: () => {
      let t = P(poly([[12, 58], [108, 42], [108, 82], [12, 90]]), { f: C.cheeseDeep })
      t += P(poly([[12, 58], [80, 24], [108, 42]]), { f: C.cheese })
      for (const [x, y, rx, ry] of [[36, 74, 6, 5], [64, 64, 8, 6], [90, 72, 5, 6], [56, 82, 4, 3]]) t += P(blob(x, y, rx, ry, { n: 7 }), { f: C.cheeseHole, w: W.fine })
      t += P(blob(76, 38, 6, 3.2, { n: 7 }), { f: C.cheeseHole, w: W.fine })
      t += P(curve([[22, 60], [70, 34]], 0.3), { s: C.white, w: W.fine, op: 0.8 })
      return t
    },
  },
  {
    name: 'basil', w: 110, h: 100,
    title: 'Topping: a sprig of basil',
    desc: 'A short green stem with four glossy basil leaves.',
    draw: () => {
      let t = tube([[28, 92], [40, 72], [56, 50]], 4, C.basil, { out: 3 })
      const leaves = [[42, 72, 28, 15, 160], [52, 56, 36, 20, -160], [58, 52, 40, 22, -15], [56, 48, 42, 24, -75]]
      for (const [x, y, l, w, d] of leaves) t += P(leaf(x, y, l, w, d), { f: C.basil }) + vein(x, y, l, d)
      t += P(curve([[60, 22], [66, 18]], 0.2), { s: C.white, w: W.fine, op: 0.7 })
      return t
    },
  },
  {
    name: 'olive', w: 110, h: 80,
    title: 'Topping: olives',
    desc: 'A whole green olive stuffed with red pepper, and one olive sliced into a ring.',
    draw: () => {
      let t = P(blob(40, 40, 27, 19, { rot: -20, n: 10 }), { f: C.olive })
      t += P(blob(18, 47, 8, 7, { n: 7 }), { f: C.tomato, w: W.mid })
      t += P(blob(46, 30, 9, 3.5, { rot: -20, n: 7 }), { f: C.basilTint, s: null, op: 0.7 })
      t += P(`${blob(86, 46, 18, 17, { n: 10 })}${blob(86, 46, 7, 7, { n: 7 })}`, { f: C.olive, x: 'fill-rule="evenodd"' })
      return t
    },
  },
  {
    name: 'mushroom', w: 100, h: 100,
    title: 'Topping: a mushroom',
    desc: 'A plump button mushroom with a cream cap, pale gills and a short stalk.',
    draw: () => {
      let t = P(rr(37, 54, 26, 34, 11), { f: C.doughTint })
      t += P(crClosed([[18, 56], [82, 56], [70, 64], [30, 64]]), { f: C.steelDark, w: W.mid })
      t += P(crClosed([[12, 56], [18, 34], [34, 20], [50, 16], [66, 20], [82, 34], [88, 56], [50, 58]]), { f: C.cream })
      t += P(blob(36, 34, 5, 4, { n: 6 }), { f: C.white, s: null }) + P(blob(58, 28, 4, 3, { n: 6 }), { f: C.white, s: null }) + P(blob(68, 42, 3.5, 3, { n: 6 }), { f: C.white, s: null })
      t += P(curve([[44, 70], [44, 82]], 0.3), { s: C.steelDark, w: W.fine })
      return t
    },
  },
  {
    name: 'pepper', w: 100, h: 110,
    title: 'Topping: a bell pepper',
    desc: 'A green bell pepper with three lobes at the bottom and a short olive green stem.',
    draw: () => {
      let t = P(crClosed([[22, 38], [50, 32], [78, 38], [90, 62], [84, 92], [68, 100], [58, 94], [50, 102], [42, 94], [32, 100], [16, 92], [10, 62]]), { f: C.leaf })
      t += P(curve([[38, 44], [34, 70], [40, 94]], 0.4), { s: C.basil, w: W.mid })
      t += P(curve([[62, 44], [66, 70], [60, 94]], 0.4), { s: C.basil, w: W.mid })
      t += P(curve([[20, 52], [18, 70], [24, 84]], 0.3), { s: C.white, w: W.mid, op: 0.5 })
      t += P(blob(50, 34, 16, 6, { n: 8 }), { f: C.olive, w: W.mid + 1 })
      t += tube([[50, 32], [53, 20], [60, 12]], 6, C.olive, { j: 0.2, out: 3 })
      return t
    },
  },
  {
    name: 'salt-pinch', w: 100, h: 100,
    title: 'Topping: a pinch of salt',
    desc: 'A small pale green pinch bowl holding a heap of white salt, with three grains falling into it.',
    draw: () => {
      let t = P(poly([[14, 66], [86, 66], [76, 90], [24, 90]]), { f: C.basilTint })
      t += P(crClosed([[26, 66], [38, 54], [50, 49], [62, 54], [74, 66], [50, 70]]), { f: C.white, w: W.mid })
      t += P(curve([[14, 66], [50, 70], [86, 66]], 0.3), { w: W.mid })
      for (const [x, y] of [[44, 60], [55, 58], [50, 54]]) t += P(blob(x, y, 1.4, 1.4, { n: 5 }), { f: C.steelDark, s: null })
      t += grain(52, 38, 3.4, 20) + grain(44, 24, 3, -15) + grain(56, 11, 2.8, 40)
      return t
    },
  },
]
