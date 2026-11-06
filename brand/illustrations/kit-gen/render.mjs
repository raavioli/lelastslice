// Render an SVG to PNG in Chromium, shown as an <img> exactly as the app shows a still figure.
// Usage: node render.mjs in.svg out.png [cssWidth] [scale]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
// Playwright (@playwright/test) is a dependency of apps/web only, so resolve it from there.
const { chromium } = createRequire(new URL('../../../apps/web/package.json', import.meta.url))('@playwright/test')
const [inp, out, w = '1200', s = '1'] = process.argv.slice(2)
const svg = readFileSync(inp, 'utf8')
const vb = /viewBox="([^"]+)"/.exec(svg)[1].split(/[\s,]+/).map(Number)
const width = Number(w), height = Math.round(width * vb[3] / vb[2])
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(s) })
const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
await page.setContent(`<html><body style="margin:0;background:#f8f0df"><img id="i" src="${src}" style="display:block;width:${width}px;height:${height}px"></body></html>`)
await page.waitForFunction(() => document.getElementById('i').complete)
await page.screenshot({ path: out })
await browser.close()
console.log('wrote', out, width, height)
