// The art manifest (backlog/docs/specs/doc-19 - LLS-184-Icograms-stadium-and-the-picture-path.md, sections 1, 2 and 4).
// Pure and browser safe: the types, `parseManifest`, which checks every rule except the bytes (art-check.mjs checks those),
// and `placePicture`, which turns an asset into one draw list item.
import type { DrawItem } from '../iso/drawlist'
import { project, ZS } from '../iso/iso'
import type { CivicLayout } from '../iso/layout'
import { PLACES } from '../iso/placeSpecs'

export type Pt = [number, number]
// Where the four corners of the footprint fall in the image, in image units, y down.
export type Anchor = { back: Pt; right: Pt; front: Pt; left: Pt }
export type ArtAsset = {
  id: string
  place: string
  file: string
  type: 'image/svg+xml' | 'image/png'
  sha256: string
  source: string
  licence: 'icograms-basic' | 'own'
  nonCommercial: boolean
  credit?: { name: string; href: string }
  size: Pt
  anchor: Anchor
  footprint: { w: number; d: number }
  // Set by loadArt: where the page fetches the file.
  url?: string
}

export class ManifestError extends Error {}

const LICENCES = ['icograms-basic', 'own']
const TYPES: Record<string, string> = { 'image/svg+xml': '.svg', 'image/png': '.png' }
const ANCHOR_SLACK = 1.5 // image units
const RATIO_SLACK = 0.02 // 2 in 100
const FIT_SLACK = 1e-9

function bad(id: string, why: string): never {
  throw new ManifestError(`${id}: ${why}`)
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPt = (v: unknown): v is Pt => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n))

// The lots a place may fill: its spec footprint, by place id.
const lotOf = (place: string): { w: number; d: number } | undefined => PLACES.find((p) => p.id === place)

function one(raw: unknown, k: number): ArtAsset {
  if (!isObj(raw)) bad(`asset ${k}`, 'is not an object')
  const id = typeof raw.id === 'string' && raw.id !== '' ? raw.id : `asset ${k}`
  for (const key of ['place', 'file', 'type', 'sha256', 'licence']) if (typeof raw[key] !== 'string') bad(id, `${key} is missing`)
  const [place, file, type, sha256, licence] = [raw.place, raw.file, raw.type, raw.sha256, raw.licence] as string[]
  if (!/^[0-9a-f]{64}$/.test(sha256!)) bad(id, 'sha256 is not 64 lowercase hex') // rule: art-sha-form
  if (!LICENCES.includes(licence!)) bad(id, `licence ${licence} is not one of ${LICENCES.join(', ')}`)
  if (!(type! in TYPES)) bad(id, `type ${type} is not image/svg+xml or image/png`)
  if (!file!.endsWith(TYPES[type!]!)) bad(id, `type ${type} does not match the extension of ${file}`)
  if (typeof raw.source !== 'string' || raw.source.trim() === '') bad(id, 'source is empty') // rule: art-source-named
  if (typeof raw.nonCommercial !== 'boolean') bad(id, 'nonCommercial is missing')
  if (licence === 'icograms-basic' && raw.nonCommercial !== true) bad(id, 'an icograms-basic asset must carry nonCommercial: true') // rule: art-flag-noncommercial
  const credit = raw.credit
  if (licence === 'icograms-basic' && !(isObj(credit) && typeof credit.name === 'string' && typeof credit.href === 'string')) bad(id, 'an icograms-basic asset needs a credit name and href')
  const { size, anchor, footprint } = raw
  if (!isPt(size) || size[0] <= 0 || size[1] <= 0) bad(id, 'size is not [width, height]')
  if (!isObj(anchor) || !(['back', 'right', 'front', 'left'] as const).every((c) => isPt(anchor[c]))) bad(id, 'anchor needs back, right, front and left points')
  if (!isObj(footprint) || typeof footprint.w !== 'number' || typeof footprint.d !== 'number' || footprint.w <= 0 || footprint.d <= 0) bad(id, 'footprint needs w and d above 0')
  const a = anchor as unknown as Anchor
  const [B, R, F, L] = [a.back, a.right, a.front, a.left]
  const W = R[0] - B[0]
  const D = B[0] - L[0]
  if (W <= 0 || D <= 0) bad(id, 'anchor corners are not in order')
  const off = (got: number, want: number) => Math.abs(got - want) > ANCHOR_SLACK
  if (off(R[1] - B[1], W / 2) || off(L[1] - B[1], D / 2) || off(F[0], R[0] + L[0] - B[0]) || off(F[1], R[1] + L[1] - B[1])) bad(id, 'the anchor is not 2:1') // rule: picture-is-two-to-one
  const fw = (footprint as { w: number; d: number }).w
  const fd = (footprint as { w: number; d: number }).d
  if (Math.abs((fw / fd) * (D / W) - 1) > RATIO_SLACK) bad(id, 'the footprint ratio is not the anchor ratio') // rule: picture-scaled-uniformly
  const lot = lotOf(place!)
  if (!lot) bad(id, `no place called ${place}`)
  if (fw > lot.w + FIT_SLACK || fd > lot.d + FIT_SLACK) bad(id, `the footprint ${fw} by ${fd} is larger than the lot ${lot.w} by ${lot.d}`)
  return {
    id,
    place: place!,
    file: file!,
    type: type as ArtAsset['type'],
    sha256: sha256!,
    source: raw.source,
    licence: licence as ArtAsset['licence'],
    nonCommercial: raw.nonCommercial,
    ...(isObj(credit) ? { credit: { name: credit.name as string, href: credit.href as string } } : {}),
    size,
    anchor: a,
    footprint: { w: fw, d: fd },
  }
}

/** Every asset of a manifest, or a ManifestError naming the asset and the rule it breaks. */
export function parseManifest(json: unknown): ArtAsset[] {
  if (!isObj(json) || json.version !== 1 || !Array.isArray(json.assets)) bad('manifest', 'needs version 1 and an assets list')
  const assets = json.assets.map(one)
  const seen = new Set<string>()
  for (const a of assets) {
    if (seen.has(a.id)) bad(a.id, 'is listed twice')
    seen.add(a.id)
  }
  return assets
}

/**
 * An asset as one draw list item on a place's lot (`lot` is drawn at its own z, as `placePart` receives it), doc-19 section 2:
 * the footprint stands centred in the lot, the image is scaled by one factor and set so the anchor's back corner lands on the
 * footprint's back corner, the box bounds the footprint and the image's top edge, and the click area is the hexagon of that box.
 * The caller has checked the asset with `parseManifest`.
 */
export function placePicture(a: ArtAsset, lot: CivicLayout): DrawItem {
  const { w, d } = a.footprint
  const [B, R] = [a.anchor.back, a.anchor.right]
  const k = w / (R[0] - B[0]) // iso units per image unit: one world unit along x is one iso unit across the screen
  const x0 = lot.box.x + (lot.box.w - w) / 2
  const y0 = lot.box.y + (lot.box.d - d) / 2
  const z = lot.box.z
  const back = project(x0, y0, z)
  const left = back.x - k * B[0] // rule: picture-anchored
  const top = back.y - k * B[1]
  const h = Math.max(1, (k * B[1]) / ZS)
  const [t0, t1, t2, t3] = [project(x0, y0, z + h), project(x0 + w, y0, z + h), project(x0 + w, y0, z), project(x0 + w, y0 + d, z)]
  const [g0, g1] = [project(x0, y0 + d, z), project(x0, y0 + d, z + h)]
  const ring = [t0, t1, t2, t3, g0, g1].flatMap((p) => [p.x, p.y])
  return {
    id: `${a.place}/picture`,
    box: { x: x0, y: y0, z, w, d, h },
    shapes: [
      { kind: 'image', href: a.url ?? `/art/${a.file}`, pts: [left, top, left + k * a.size[0], top + k * a.size[1]], size: a.size }, // rule: picture-never-stretched
      { kind: 'area', pts: ring }, // rule: picture-area-is-the-footprint
    ],
    hit: a.place,
    primary: true,
  }
}
