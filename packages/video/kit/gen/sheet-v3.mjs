// The v3 cast sheet: the whole cast of MATH 101 episode 1 and its new props,
// beside the kit pieces they appear with. Labels are for the sheet only.
import { C, GROUP_ATTRS, esc, seed } from './lib.mjs'
import { row, heading, withGrain, LABELS, FONT, DISPLAY } from './sheet.mjs'
import { UNIT, TABLE } from './v3.mjs'

Object.assign(LABELS, {
  'head-chef': ['Head Chef', 'kit'], 'new-cook': ['You, the cook', 'kit'],
  'maitre-d': ["Maitre D'", 'NEW, eager'], 'regular-at-table': ['The regular', 'NEW, at rest, at the table'], overseer: ['Overseer', 'NEW'],
  'kitchen-door': ['Kitchen door', 'NEW'], oven: ['Oven', 'kit'],
  'head-chef-proud': ['proud'], 'head-chef-uneasy': ['uneasy'], 'head-chef-caught-out': ['caught out'], 'head-chef-curious': ['curious'],
  'head-chef-impressed': ['impressed'], 'head-chef-puzzled': ['puzzled'], 'head-chef-determined': ['determined'],
  'maitre-d-triumphant': ['triumphant'], 'maitre-d-alarmed': ['alarmed'], regular: ['at rest'], 'regular-let-down': ['let down'], 'regular-pleased': ['pleased'],
  'new-cook-carrying': ['carrying'], 'new-cook-speaking': ['speaking'], 'cook-hand-pencil': ['hand, pencil'], 'cook-hand-chalk': ['hand, chalk'],
  'recipe-card': ['Kit card', 'three bars'], 'recipe-card-margherita': ['Margherita', '3, 4, 1, 0'], 'recipe-card-family': ['Family, x 2', '6, 8, 2, 0'],
  'recipe-card-funghi': ['Funghi', '3, 4, 0, 4'], 'recipe-card-loaded': ['Loaded', '10, 6, 0, 12'], 'recipe-card-prep-list': ['Prep list', '6, 8, 1, 4'],
  'card-ringed': ['Chalk ring', 'on two lines'], 'ledger-card': ["Ledger's card", 'many lines'],
  tomato: ['Tomato', 'kit'], mozzarella: ['Mozzarella', 'NEW'], basil: ['Basil', 'kit'], mushroom: ['Mushroom', 'kit'],
  'pizza-margherita-personal': ['Margherita', 'length 5.10, sets the scale'], 'pizza-funghi': ['Funghi', '1.26 times across'],
  'pizza-margherita-family': ['Family margherita', '2 times across'], 'pizza-loaded': ['The Loaded', '3.28 times across'],
  plate: ['Plate', 'NEW'], 'pantry-ledger': ['Pantry Ledger', 'card regenerated'],
  'prep-table': ['Prep table, front', 'kit'], 'table-scoops': ['Prep table from above', 'NEW: scoops 3 and 4, cross, arrow'], 'table-arc': ['Two arrows, arc, marks', 'tomato moves, basil is fixed'],
  'scoop-tomato': ['Scoop', 'tomato'], 'scoop-mozzarella': ['Scoop', 'mozzarella'],
  menu: ['Menu', 'gap in the tagline'], 'menu-stack': ['Stack of menus'], 'menu-strip': ['Strip'], rankings: ['The two rankings', 'cards, pins, threads'],
  'pinned-scrap': ['Pinned scrap', 'blank'], 'blank-chart': ['Blank chart'], 'chalk-outline-dashed': ['Dashed outline'], 'dining-table': ['Dining table'],
})

const f2 = (n) => String(Math.round(n * 10) / 10)
// A copy of a piece's drawing with no id, so one piece can sit in the sheet twice.
const bare = (p) => p.inner.replace(/ id="lls-[^"]+"/, '')
const at = (p, x, y, s = 1, extra = '') => `<g transform="translate(${f2(x)} ${f2(y)})${s === 1 ? '' : ` scale(${s})`}${extra}">${bare(p)}</g>`

function v3CastSheet(pieces) {
  seed('cast-sheet-v3')
  const by = (n) => { const p = pieces.find((q) => q.name === n); if (!p) throw new Error(`no piece ${n}`); return p }
  // Small scenes made of pieces, so a new piece is seen with what it goes with.
  const { x0, y0 } = TABLE
  const TS = 0.56
  const onTable = (inner) => `<g transform="scale(${TS})">${at(by('prep-table-top'), 0, 0) + inner}</g>`
  const arrowAt = (p) => at(p, x0 - 24, y0 - (p.h - 24))
  const cross = (i, j) => at(by('chalk-cross'), x0 + i * UNIT - 24, y0 - j * UNIT - 24)
  let scoops = ''
  for (let i = 0; i < 3; i++) scoops += at(by('scoop-tomato'), x0 + (i + 0.5) * UNIT - 36, y0 - 30 - 36)
  for (let j = 0; j < 4; j++) scoops += at(by('scoop-mozzarella'), x0 + 3 * UNIT + 30 - 36, y0 - (j + 0.5) * UNIT - 36)
  const scenes = [
    { name: 'regular-at-table', w: 380, h: 436, inner: at(by('regular'), 40, 0) + at(by('dining-table'), 10, 250) + at(by('plate'), 120, 276, 0.56, ' scale(1 0.32)') + at(by('pizza-margherita-personal'), 142, 280, 0.5, ' scale(1 0.32)') },
    { name: 'table-scoops', w: TABLE.w * TS, h: TABLE.h * TS, inner: onTable(scoops + arrowAt(by('chalk-arrow-tomato')) + cross(3, 4)) },
    { name: 'table-arc', w: TABLE.w * TS, h: TABLE.h * TS, inner: onTable(at(by('chalk-arc'), x0 - 10, y0 - UNIT - 24) + arrowAt(by('chalk-arrow-basil')) + arrowAt(by('chalk-arrow-tomato')) + cross(3, 4) + cross(10, 6) +
      at(by('chalk-mark'), x0 + 0.6 * UNIT - 20, y0 - 0.8 * UNIT - 20) + at(by('chalk-mark'), x0 + (10 / Math.hypot(10, 6)) * UNIT - 20, y0 - (6 / Math.hypot(10, 6)) * UNIT - 20)) },
    { name: 'card-ringed', w: 240, h: 204, inner: at(by('recipe-card-funghi'), 0, 0) + at(by('chalk-ring'), 4, 44) },
  ]
  const all = [...pieces, ...scenes]
  const Wd = 2400
  let art = '', text = '', y = 0
  const band = (title, names, o = {}) => {
    const s = o.s ?? 0.8
    const tall = Math.max(...names.map((n) => all.find((q) => q.name === n).h)) * s
    const base = y + 70 + tall
    const r = row(all, names, o.x ?? 90, base, s, o.gap ?? 44)
    if (r.end > Wd - 40) throw new Error(`row "${title}" runs to ${r.end}`)
    if (title) text += heading(90, y + 40, title)
    art += r.art.replace(/ id="lls-[^"]+"/g, '')
    text += r.text
    if (!o.keep) y = base + 110
    return r
  }
  text += `<text x="60" y="84" font-family="${DISPLAY}" font-size="60" fill="${C.ink}">MATH 101, Vectors, video v3: cast and props</text>`
  text += `<text x="60" y="128" font-size="28" fill="${C.inkSoft}">New pieces drawn through the kit generator, beside the kit pieces they appear with. Words and numbers are laid over by the video.</text>`
  y = 170
  band('The cast', ['head-chef', 'new-cook', 'maitre-d', 'regular-at-table', 'overseer', 'kitchen-door', 'oven'], { gap: 56 })
  band("The Head Chef's seven faces, on the kit body", ['head-chef-proud', 'head-chef-uneasy', 'head-chef-caught-out', 'head-chef-curious', 'head-chef-impressed', 'head-chef-puzzled', 'head-chef-determined'], { s: 0.7, gap: 44 })
  band("Faces and poses: the Maitre D', the regular, the cook", ['maitre-d-triumphant', 'maitre-d-alarmed', 'regular', 'regular-let-down', 'regular-pleased', 'new-cook-carrying', 'new-cook-speaking', 'cook-hand-pencil', 'cook-hand-chalk'], { s: 0.7, gap: 40 })
  band('Recipe cards: four lines in order, tomato, mozzarella, basil, mushroom', ['recipe-card', 'recipe-card-margherita', 'recipe-card-family', 'recipe-card-funghi', 'recipe-card-loaded', 'recipe-card-prep-list', 'card-ringed', 'ledger-card', 'pantry-ledger'], { gap: 30 })
  band('Pizzas dressed from their cards, sized by length', ['pizza-margherita-personal', 'pizza-funghi', 'pizza-margherita-family', 'pizza-loaded', 'plate', 'tomato', 'mozzarella', 'basil', 'mushroom'], { gap: 44 })
  band('The prep table', ['prep-table', 'table-scoops', 'table-arc', 'scoop-tomato', 'scoop-mozzarella'], { s: 1, gap: 60 })
  band('Paper and rooms', ['menu', 'menu-stack', 'menu-strip', 'rankings', 'pinned-scrap', 'blank-chart', 'chalk-outline-dashed', 'dining-table'], { s: 0.7, gap: 44 })
  const Ht = y
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" role="img" aria-labelledby="t d">
<title id="t">MATH 101 episode 1, Vectors, video v3: cast sheet</title>
<desc id="d">The cast of the episode and its props at kit scale with a small label each: the Head Chef and the new cook from the kit, the new Maitre D', regular and Overseer, the Head Chef's seven faces, the four line recipe cards, four pizzas sized by the length of their cards, the prep table from above with scoops and chalk, and the paper and room pieces.</desc>
${withGrain(Wd, Ht)}
<rect width="${Wd}" height="${Ht}" fill="${C.paper}"/>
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

export const v3Sheet = { name: 'cast-sheet-v3', build: v3CastSheet }
