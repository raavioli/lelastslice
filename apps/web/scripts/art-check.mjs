#!/usr/bin/env node
// art-check: the guards of the picture path (backlog/docs/specs/doc-19 - LLS-184-Icograms-stadium-and-the-picture-path.md,
// sections 1 and 4). Plain node, no dependency.
//
//   node apps/web/scripts/art-check.mjs <dir>
//
// <dir> holds manifest.json and the files it names (the private art repository's layout, or the test fixture's). The
// script validates the manifest, checks the sha256 of each file, reads each PNG's IHDR or each SVG's viewBox against `size`,
// and, when LLS_COMMERCIAL=1, refuses while an asset licensed icograms-basic remains.
// Exit 0 with one line naming the assets, or 1 with one line "art-check: refused <reason>".
// The lots a footprint must fit are read from apps/web/src/iso/placeSpecs.ts as text, so this file imports no TypeScript.
// Tests: apps/web/src/art/check.test.ts. Rules: art-checksum, art-flag-noncommercial, art-commercial-refused, art-source-named,
// art-png-at-most-800.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dir = process.argv[2]

function refuse(reason) {
  console.error(`art-check: refused ${reason}`)
  process.exit(1)
}
if (!dir) refuse('no folder given (usage: art-check.mjs <dir>)')

const LICENCES = ['icograms-basic', 'own']
const TYPES = { 'image/svg+xml': '.svg', 'image/png': '.png' }
const MAX_PNG = 800

// The lots, from the places spec: "id: 'stadium', ... w: 20, d: 14".
const lots = {}
for (const m of readFileSync(join(here, '../src/iso/placeSpecs.ts'), 'utf8').matchAll(/id: '(\w+)'[^\n]*? w: ([\d.]+), d: ([\d.]+)/g)) lots[m[1]] = { w: Number(m[2]), d: Number(m[3]) }

let manifest
try {
  manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
} catch (e) {
  refuse(`manifest.json is missing or not JSON (${e.message})`)
}
if (manifest?.version !== 1 || !Array.isArray(manifest.assets)) refuse('manifest.json needs version 1 and an assets list')

const isPt = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n))
const names = []
for (const [k, a] of manifest.assets.entries()) {
  const id = typeof a?.id === 'string' && a.id ? a.id : `asset ${k}`
  const no = (why) => refuse(`${id}: ${why}`)
  for (const key of ['place', 'file', 'type', 'sha256', 'licence']) if (typeof a?.[key] !== 'string') no(`${key} is missing`)
  if (!/^[0-9a-f]{64}$/.test(a.sha256)) no('sha256 is not 64 lowercase hex')
  if (!LICENCES.includes(a.licence)) no(`licence ${a.licence} is not one of ${LICENCES.join(', ')}`)
  if (!(a.type in TYPES)) no(`type ${a.type} is not image/svg+xml or image/png`)
  if (!a.file.endsWith(TYPES[a.type])) no(`type ${a.type} does not match the extension of ${a.file}`)
  if (typeof a.source !== 'string' || a.source.trim() === '') no('source is empty') // rule: art-source-named
  if (typeof a.nonCommercial !== 'boolean') no('nonCommercial is missing')
  if (a.licence === 'icograms-basic' && a.nonCommercial !== true) no('an icograms-basic asset must carry nonCommercial: true') // rule: art-flag-noncommercial
  if (!isPt(a.size)) no('size is not [width, height]')
  const an = a.anchor
  if (!['back', 'right', 'front', 'left'].every((c) => isPt(an?.[c]))) no('anchor needs back, right, front and left points')
  const [B, R, F, L] = [an.back, an.right, an.front, an.left]
  const W = R[0] - B[0]
  const D = B[0] - L[0]
  const off = (got, want) => Math.abs(got - want) > 1.5
  if (W <= 0 || D <= 0 || off(R[1] - B[1], W / 2) || off(L[1] - B[1], D / 2) || off(F[0], R[0] + L[0] - B[0]) || off(F[1], R[1] + L[1] - B[1])) no('the anchor is not 2:1')
  const fp = a.footprint
  if (typeof fp?.w !== 'number' || typeof fp?.d !== 'number' || fp.w <= 0 || fp.d <= 0) no('footprint needs w and d above 0')
  if (Math.abs((fp.w / fp.d) * (D / W) - 1) > 0.02) no('the footprint ratio is not the anchor ratio')
  const lot = lots[a.place]
  if (!lot) no(`no place called ${a.place}`)
  if (fp.w > lot.w + 1e-9 || fp.d > lot.d + 1e-9) no(`the footprint ${fp.w} by ${fp.d} is larger than the lot ${lot.w} by ${lot.d}`)
  if (a.licence === 'icograms-basic' && !(typeof a.credit?.name === 'string' && typeof a.credit?.href === 'string')) no('an icograms-basic asset needs a credit name and href')

  const path = resolve(dir, a.file)
  if (!path.startsWith(resolve(dir) + '/')) no(`${a.file} leaves the folder`)
  let bytes
  try {
    bytes = readFileSync(path)
  } catch {
    no(`${a.file} is missing`)
  }
  const sum = createHash('sha256').update(bytes).digest('hex')
  if (sum !== a.sha256) no(`${a.file} sha256 is ${sum}, the manifest says ${a.sha256}`) // rule: art-checksum

  let dims
  if (a.type === 'image/png') {
    if (bytes.length < 24 || bytes.toString('latin1', 1, 4) !== 'PNG' || bytes.toString('latin1', 12, 16) !== 'IHDR') no(`${a.file} is not a PNG`)
    dims = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
    if (dims[0] > MAX_PNG || dims[1] > MAX_PNG) no(`${a.file} is ${dims[0]} by ${dims[1]} pixels, over ${MAX_PNG}`) // rule: art-png-at-most-800
  } else {
    const vb = bytes.toString('utf8').match(/<svg\b[^>]*\bviewBox\s*=\s*"([^"]+)"/)
    if (!vb) no(`${a.file} has no viewBox`)
    const n = vb[1].trim().split(/[\s,]+/).map(Number)
    dims = [n[2], n[3]]
  }
  if (dims[0] !== a.size[0] || dims[1] !== a.size[1]) no(`${a.file} is ${dims[0]} by ${dims[1]}, the manifest says ${a.size[0]} by ${a.size[1]}`)
  if (process.env.LLS_COMMERCIAL === '1' && a.licence === 'icograms-basic') refuse(`commercial build refused: ${id} is licensed ${a.licence}`) // rule: art-commercial-refused
  names.push(id)
}
console.log(`art-check: ${names.length} asset${names.length === 1 ? '' : 's'} ok: ${names.join(', ') || 'none'}`)
