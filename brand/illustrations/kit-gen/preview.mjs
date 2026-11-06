// Usage: node preview.mjs out.png height file1.svg file2.svg ...
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
// Playwright (@playwright/test) is a dependency of apps/web only, so resolve it from there.
const { chromium } = createRequire(new URL('../../../apps/web/package.json', import.meta.url))('@playwright/test')
const [out, h, ...files] = process.argv.slice(2)
const imgs = files.map((f) => `<figure style="margin:8px;display:inline-block;text-align:center;font:14px sans-serif"><img style="height:${h}px;background:#faf6ef;outline:1px dashed #ccc" src="data:image/svg+xml;base64,${readFileSync(f).toString('base64')}"><figcaption>${f.split('/').pop()}</figcaption></figure>`).join('')
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 400 } })
await page.setContent(`<body style="margin:0;background:#f8f0df">${imgs}</body>`)
await page.waitForFunction(() => [...document.images].every((i) => i.complete))
await page.screenshot({ path: out, fullPage: true })
await browser.close()
