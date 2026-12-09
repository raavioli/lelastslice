import { C, W, P, J, DEFS, GROUP_ATTRS, esc, seed, rr, curve, blob, poly } from './lib.mjs'

export const FONT = `'Patrick Hand', 'Marker Felt', 'Comic Sans MS', cursive`
export const DISPLAY = `'Gochi Hand', 'Patrick Hand', 'Marker Felt', 'Comic Sans MS', cursive`

const grainDef = (w, h) => `<filter id="lls-grain" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}">
<feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="11"/>
<feColorMatrix type="matrix" values="0 0 0 0 0.55 0 0 0 0 0.38 0 0 0 0 0.18 1.3 0 0 0 -0.52"/>
</filter>`
export const withGrain = (w, h) => DEFS.replace('</defs>', `${grainDef(w, h)}\n</defs>`)

export const LABELS = {
  'head-chef': ['Head Chef', 'the LLM'],
  'new-cook': ['The new cook', 'a trainee'],
  'sous-chef': ['Sous Chef', 'fine tuning'],
  'food-critic': ['Food Critic', 'LLM as a judge'],
  'kitchen-guard': ['Kitchen Guard', 'guardrails'],
  'space-saver': ['Space Saver', 'quantization'],
  'order-ticket': ['Order Ticket', 'the prompt'],
  'order-ticket-long': ['Banquet ticket', 'a long prompt'],
  'order-book': ['Order book', 'where tallies go'],
  'prep-table': ['Prep table', 'the workbench'],
  'pantry-ledger': ['Pantry Ledger', 'RAG, the vector store'],
  'recipe-card': ['Recipe card', 'one stored vector'],
  'scale-fine': ['Fine scale', 'full precision'],
  'scale-coarse': ['Coarse scale', 'low precision'],
  'tally-board': ['Tally board', 'a running count'],
  oven: ['Oven', 'where pizzas bake'],
  'pizza-margherita-personal': ['Personal margherita', 'small'],
  'pizza-margherita-family': ['Family margherita', 'same proportions'],
  'pizza-bianca': ['Bianca', 'no tomato'],
  'pizza-marinara': ['Marinara', 'no cheese'],
  tomato: ['Tomato'], cheese: ['Cheese'], basil: ['Basil'], olive: ['Olives'], mushroom: ['Mushroom'], pepper: ['Pepper'], 'salt-pinch': ['Salt pinch'],
}

/** A piece's drawing, moved and sized: what a scene copies. */
export const place = (p, x, y, s = 1, extra = '') => `<g transform="translate(${f2(x)} ${f2(y)})${s === 1 ? '' : ` scale(${s})`}${extra}">${p.inner}</g>`
const f2 = (n) => String(Math.round(n * 10) / 10)

export function row(pieces, names, x0, baseline, s, gap, labelled = true) {
  let art = '', text = '', x = x0
  const cells = []
  for (const n of names) {
    const p = pieces.find((q) => q.name === n)
    if (!p) throw new Error(`no piece ${n}`)
    const w = p.w * s, h = p.h * s
    art += place(p, x, baseline - h, s)
    const cx = x + w / 2
    if (labelled) {
      const [label, meaning] = LABELS[n]
      text += `<text x="${f2(cx)}" y="${baseline + 34}" text-anchor="middle" font-size="28" fill="${C.ink}">${esc(label)}</text>`
      if (meaning) text += `<text x="${f2(cx)}" y="${baseline + 64}" text-anchor="middle" font-size="22" fill="${C.inkSoft}">${esc(meaning)}</text>`
    }
    cells.push({ x, w, h })
    x += w + gap
  }
  return { art, text, end: x - gap, cells }
}

export function heading(x, y, t) {
  return `<text x="${x}" y="${y}" font-family="${DISPLAY}" font-size="38" fill="${C.tomato}">${esc(t)}</text>`
}

function castSheet(pieces) {
  seed('cast-sheet')
  const Wd = 2400, Ht = 2200, s = 0.8
  let art = '', text = '', deco = ''
  // Row 1: the Head Chef, then the cast
  text += `<text x="60" y="84" font-family="${DISPLAY}" font-size="60" fill="${C.ink}">Le Last Slice: the illustration kit</text>`
  text += `<text x="60" y="128" font-size="28" fill="${C.inkSoft}">Every piece at the same scale, as scenes will use them (toppings shown twice as large).</text>`
  const r1 = row(pieces, ['head-chef', 'new-cook', 'sous-chef', 'food-critic', 'kitchen-guard', 'space-saver'], 90, 600, s, 40)
  text += heading(90, 236, 'The cast')
  art += r1.art
  text += r1.text
  // Row 2 and 3: props
  const r2 = row(pieces, ['order-ticket', 'order-ticket-long', 'order-book', 'prep-table', 'pantry-ledger', 'recipe-card'], 90, 1240, s, 66)
  text += heading(90, 790, 'Props')
  const r3 = row(pieces, ['scale-fine', 'scale-coarse', 'tally-board', 'oven'], 90, 1700, s, 66)
  const r3b = row(pieces, ['pizza-margherita-personal', 'pizza-margherita-family', 'pizza-bianca', 'pizza-marinara'], r3.end + 150, 1700, s, 60)
  text += heading(r3.end + 150, 1440, 'Pizzas')
  // Row 4: toppings, shown twice as large
  const r4 = row(pieces, ['tomato', 'cheese', 'basil', 'olive', 'mushroom', 'pepper', 'salt-pinch'], 90, 2070, 1.6, 70)
  text += heading(90, 1850, 'Toppings')
  art += r2.art + r3.art + r3b.art + r4.art
  text += r2.text + r3.text + r3b.text + r4.text
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" role="img" aria-labelledby="t d">
<title id="t">Le Last Slice illustration kit: cast sheet</title>
<desc id="d">Every piece of the illustration kit laid out at one scale with a small label each: the Head Chef (a robot chef), the new cook, the Sous Chef, the Food Critic, the Kitchen Guard and the Space Saver; the props; four pizzas; and seven toppings.</desc>
${withGrain(Wd, Ht)}
<rect width="${Wd}" height="${Ht}" fill="${C.paper}"/>
<g ${GROUP_ATTRS}>${deco}</g>
<g filter="url(#lls-ink)">
${art}
</g>
<g font-family="${FONT}">
${text}
</g>
<rect width="${Wd}" height="${Ht}" filter="url(#lls-grain)" opacity="0.45"/>
</svg>
`
}

function sampleScene(pieces) {
  seed('sample-scene')
  const by = (n) => pieces.find((q) => q.name === n)
  const Wd = 1200, Ht = 800
  let back = ''
  // wall tiles and floor boards
  back += `<rect width="${Wd}" height="640" fill="${C.paperLight}"/>`
  back += `<rect y="300" width="${Wd}" height="340" fill="${C.doughTint}" opacity="0.6"/>`
  let tiles = ''
  for (let y = 330; y < 640; y += 34) {
    tiles += P(curve([[0, y], [Wd / 2, y + J(1)], [Wd, y]], 0.6), { s: C.dough, w: W.fine })
    const off = ((y - 330) / 34) % 2 ? 0 : 40
    for (let x = off; x < Wd; x += 80) tiles += P(curve([[x, y], [x, y + 34]], 0.4), { s: C.dough, w: W.fine })
  }
  back += P(curve([[0, 300], [Wd / 2, 302], [Wd, 300]], 0.8), { s: C.ink, w: W.mid })
  back += `<rect y="640" width="${Wd}" height="160" fill="${C.wood}"/>`
  back += P(curve([[0, 640], [Wd / 2, 641], [Wd, 640]], 0.6), { w: W.out })
  for (const y of [690, 748]) back += P(curve([[0, y], [Wd / 2, y + J(2)], [Wd, y]], 0.8), { s: C.crust, w: W.fine + 0.5 })
  const robot = by('head-chef'), ticket = by('order-ticket-long')
  let art = ''
  art += place(by('tally-board'), 40, 50, 0.75)
  art += place(by('oven'), 880, 330, 0.85)
  const rx = 190, ry = 120
  art += place(robot, rx, ry, 1)
  art += place(by('prep-table'), 200, 478, 1.05)
  // on the table top, whose front edge is at y 543
  art += place(by('pizza-margherita-personal'), 552, 492, 0.9, ' scale(1 0.32)')
  art += place(by('tomato'), 222, 453, 0.9)
  art += place(by('cheese'), 316, 459, 0.85)
  art += place(by('basil'), 596, 460, 0.85)
  art += place(by('olive'), 690, 488, 0.7)
  // the banquet ticket, held up in the raised hand at robot point (264, 250)
  const hx = rx + 264, hy = ry + 252, s = 0.72
  art += place(ticket, hx - 10 - 46 * s, hy - 22 - 18 * s, s)
  // the hand again, over the ticket, so it holds it
  art += `<g ${GROUP_ATTRS}>${P(blob(hx, hy, 15, 14), { f: C.steel })}${P(curve([[hx - 8, hy - 4], [hx - 2, hy - 10], [hx + 6, hy - 8]], 0.3), { w: W.fine + 0.5 })}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" role="img" aria-labelledby="t d">
<title id="t">Sample scene: the Head Chef reads the banquet ticket</title>
<desc id="d">A pizzeria kitchen. Behind the prep table the robot Head Chef holds up a banquet order ticket so long that it hangs down over the front of the table and curls at its end. On the table are a tomato, a wedge of cheese, a personal margherita with a sprig of basil, and olives. A tally board hangs on the tiled wall and the oven glows on the right.</desc>
${withGrain(Wd, Ht)}
<g ${GROUP_ATTRS}>${back}${tiles}</g>
<g filter="url(#lls-ink)">
${art}
</g>
<rect width="${Wd}" height="${Ht}" filter="url(#lls-grain)" opacity="0.45"/>
</svg>
`
}

export const sheet = [
  { name: 'cast-sheet', build: castSheet },
  { name: 'sample-scene', build: sampleScene },
]
