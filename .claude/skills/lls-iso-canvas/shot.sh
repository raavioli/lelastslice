#!/usr/bin/env bash
# Screenshot of the demo campus, for an agent to look at after a change to apps/web/src/iso.
# usage: shot.sh APP_URL OUT.png      e.g. shot.sh http://localhost:5173 /tmp/campus.png
# Opens APP_URL/demo (the fixture campus, no server needed) at a fixed 1280x800 viewport,
# scale 1, reduced motion (no sky plane, no flights), and writes the PNG of the map only to
# OUT.png. The map only, because the page footer shows a tagline that changes per load.
# Uses the repo's Playwright in apps/web/node_modules (LLS_WEB_DIR overrides the apps/web folder).
# Exit 0: written. 1: the page could not be shot. 2: bad arguments.
set -u
usage() { echo "usage: shot.sh APP_URL OUT.png" >&2; exit 2; }
[ "$#" -eq 2 ] || usage
url="${1%/}"
out="$2"
case "$url" in http://* | https://*) ;; *) echo "shot: APP_URL must start with http:// or https:// (got $1)" >&2; exit 2 ;; esac
case "$out" in *.png) ;; *) echo "shot: OUT must end in .png (got $out)" >&2; exit 2 ;; esac

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
web="${LLS_WEB_DIR:-$here/../../../apps/web}"
if [ ! -d "$web/node_modules/@playwright/test" ]; then
  echo "shot: no Playwright in $web/node_modules; run pnpm install, or set LLS_WEB_DIR to an apps/web that has it" >&2
  exit 1
fi
mkdir -p "$(dirname "$out")"

SHOT_URL="$url/demo" SHOT_OUT="$out" SHOT_WEB="$web" node --input-type=module -e '
import { createRequire } from "node:module"
import { join } from "node:path"
const require = createRequire(join(process.env.SHOT_WEB, "package.json"))
const { chromium } = require("@playwright/test")
const url = process.env.SHOT_URL
const fail = (msg) => { console.error("shot: " + msg); process.exit(1) }
let browser
try {
  browser = await chromium.launch()
} catch (e) {
  fail("cannot start Chromium: " + String(e.message).split("\n")[0])
}
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: "reduce" })
  const page = await ctx.newPage()
  try {
    await page.goto(url, { timeout: 15000 })
  } catch (e) {
    fail("cannot reach " + url + ": " + String(e.message).split("\n")[0])
  }
  try {
    await page.getByRole("group", { name: "Campus map" }).waitFor({ timeout: 15000 })
    await page.locator("[data-moving=false]").waitFor({ timeout: 5000 })
  } catch {
    fail("reached " + url + " but the Campus map did not appear; is APP_URL an LLS app?")
  }
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))))
  await page.getByRole("group", { name: "Campus map" }).screenshot({ path: process.env.SHOT_OUT, animations: "disabled", caret: "hide" })
} finally {
  await browser.close()
}
console.log("shot: wrote " + process.env.SHOT_OUT)
'
