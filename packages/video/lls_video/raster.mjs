// Rasterise every kit piece to a transparent PNG for the renderer.
// Usage: node lls_video/raster.mjs   (reads build/kit/*.svg, writes build/sprites/, both under packages/video)
// Chromium draws the SVG exactly as the kit's own render.mjs does, so the ink
// filter and the crayon streak are baked in. Playwright comes from apps/web.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const { chromium } = createRequire(new URL('../../../apps/web/package.json', import.meta.url))('@playwright/test')
const KIT = join(import.meta.dirname, '..', 'build', 'kit')
const OUT = join(import.meta.dirname, '..', 'build', 'sprites')
const SKIP = /^(cast-sheet|cast-sheet-v3|sample-scene)\.svg$/
// pixels per kit unit: 1.6 is the size on a 1920 wide frame; close ups need more
const HI = /^(card-flat|strip-|score-|single-bar|minus-cell|pin\.svg$|recipe-card|cook-hand|menu|ledger-card|chalk-|scoop-|tomato|mozzarella|basil|mushroom|pinned-scrap)/
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const manifest = {}
for (const f of readdirSync(KIT).filter((x) => x.endsWith('.svg') && !SKIP.test(x))) {
  const svg = readFileSync(join(KIT, f), 'utf8')
  const [, , w, h] = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number)
  const ppu = HI.test(f) ? 8 : f === 'prep-table-top.svg' ? 5.6 : 3.2   // the table is seen in close up too
  const page = await browser.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: ppu })
  const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  await page.setContent(`<html><body style="margin:0;background:transparent"><img id="i" src="${src}" style="display:block;width:${w}px;height:${h}px"></body></html>`)
  await page.waitForFunction(() => document.getElementById('i').complete && document.getElementById('i').naturalWidth > 0)
  const name = f.replace(/\.svg$/, '')
  await page.screenshot({ path: join(OUT, `${name}.png`), omitBackground: true })
  await page.close()
  manifest[name] = { w, h, ppu }
}
await browser.close()
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1))
// Postcondition: one non-trivial PNG per piece.
const n = Object.keys(manifest).length
if (n === 0) throw new Error(`no sprites: ${KIT} holds no kit SVG; run build.mjs first`)
for (const name of Object.keys(manifest)) if (statSync(join(OUT, `${name}.png`)).size < 800) throw new Error(`empty sprite ${name}`)
console.log('ok:', n, 'sprites')
