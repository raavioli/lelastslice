import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFS, GROUP_ATTRS, esc, seed } from './lib.mjs'
import { cast } from './cast.mjs'
import { props } from './props.mjs'
import { toppings } from './toppings.mjs'
import { pizzas } from './pizzas.mjs'
import { sheet } from './sheet.mjs'
import { v3 } from './v3.mjs'
import { v3Sheet } from './sheet-v3.mjs'
import { ep2 } from './ep2.mjs'
import { ep3 } from './ep3.mjs'
import { ep5 } from './ep5.mjs'
import { ep6 } from './ep6.mjs'
import { ep7 } from './ep7.mjs'

// the pieces are build output: packages/video/build/kit/ (ignored by git)
const KIT = join(import.meta.dirname, '..', '..', 'build', 'kit')
const groups = process.argv.slice(2)
export const pieces = [...cast, ...props, ...toppings, ...pizzas, ...v3, ...ep2, ...ep3, ...ep5, ...ep6, ...ep7]
mkdirSync(KIT, { recursive: true })
for (const p of pieces) {
  seed(p.name)
  p.inner = `<g id="lls-${p.name}" ${GROUP_ATTRS}>\n${p.draw()}\n</g>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" role="img" aria-labelledby="t d">
<title id="t">${esc(p.title)}</title>
<desc id="d">${esc(p.desc)}</desc>
${DEFS}
<g filter="url(#lls-ink)">
${p.inner}
</g>
</svg>
`
  writeFileSync(join(KIT, `${p.name}.svg`), svg)
}
for (const s of [...sheet, v3Sheet]) writeFileSync(join(KIT, `${s.name}.svg`), s.build(pieces))
console.log('wrote', pieces.length, 'pieces')
