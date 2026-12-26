// The picture piece (doc-19 section 2, "From an asset to a draw list item"): one exported picture standing on a place's lot.
// Every test runs over the stand in fixture, our own drawing, never an Icograms file.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseManifest, placePicture, type ArtAsset } from '../../art/manifest'
import { campusCatalogue } from '../campusFixture'
import { depthSort } from '../depth'
import type { DrawItem, Shape } from '../drawlist'
import { hitTest } from '../hit'
import { project, ZS } from '../iso'
import { buildCampusLayout } from '../layout'
import { checkPiece } from './harness'

const fixture = parseManifest(JSON.parse(readFileSync(join(process.cwd(), 'src/art/fixture/manifest.json'), 'utf8')))[0]!
const asset: ArtAsset = { ...fixture, url: '/art/stand-in.svg' }
// The place's lot as placePart receives it: drawn on ground at z = 0.
const lot = (() => {
  const c = buildCampusLayout(campusCatalogue).places.find((p) => p.id === 'stadium')!
  return { ...c, box: { ...c.box, z: 0 } }
})()
const build = (a: ArtAsset = asset): DrawItem => placePicture(a, lot)
const smaller: ArtAsset = { ...asset, footprint: { w: 10, d: 7 } }

type Image = Extract<Shape, { kind: 'image' }>
const image = (it: DrawItem) => it.shapes.find((s): s is Image => s.kind === 'image')!
const area = (it: DrawItem) => it.shapes.find((s) => s.kind === 'area')!
const box4 = (it: DrawItem) => image(it).pts as [number, number, number, number]

describe('placePicture', () => {
  it('is one standing item named <place>/picture, with an image and an area, that carries the place name', () => {
    const it = build()
    expect(it).toMatchObject({ id: 'stadium/picture', hit: 'stadium', primary: true })
    expect(it.shapes.map((s) => s.kind)).toEqual(['image', 'area'])
    expect(image(it).href).toBe('/art/stand-in.svg')
  })

  it('draws the image at the aspect of its file, within 1e-9', () => {
    const [l, t, r, b] = box4(build())
    expect((r - l) / (b - t) / (asset.size[0] / asset.size[1])).toBeCloseTo(1, 9)
  })

  it('lands the back corner of the anchor on the back corner of the footprint, within 1e-6', () => {
    for (const a of [asset, smaller]) {
      const it = build(a)
      const [l, t, r] = box4(it)
      const k = (r - l) / a.size[0]
      const back = project(it.box.x, it.box.y, 0)
      expect(l + k * a.anchor.back[0]).toBeCloseTo(back.x, 6)
      expect(t + k * a.anchor.back[1]).toBeCloseTo(back.y, 6)
    }
  })

  it('stands the footprint centred in the lot, on the ground, as high as the image stands above its back corner', () => {
    const it = build(smaller)
    expect(it.box.x).toBeCloseTo(lot.box.x + (lot.box.w - 10) / 2, 9)
    expect(it.box.y).toBeCloseTo(lot.box.y + (lot.box.d - 7) / 2, 9)
    expect([it.box.w, it.box.d, it.box.z]).toEqual([10, 7, 0])
    const [l, , r] = box4(it)
    const k = (r - l) / smaller.size[0]
    expect(it.box.h).toBeCloseTo(Math.max(1, (k * smaller.anchor.back[1]) / ZS), 9)
  })

  it('takes the pointer on the hexagon of its box and nowhere else', () => {
    const it = build()
    const { x, y, w, d, h } = it.box
    const top = (px: number, py: number) => project(px, py, h)
    const ground = (px: number, py: number) => project(px, py, 0)
    const flat = (ps: { x: number; y: number }[]) => ps.flatMap((p) => [p.x, p.y])
    expect(area(it)).toEqual({ kind: 'area', pts: flat([top(x, y), top(x + w, y), ground(x + w, y), ground(x + w, y + d), ground(x, y + d), top(x, y + d)]) })
  })

  it('is picked at the middle of the footprint and not at the top left corner of the image', () => {
    const it = build()
    const mid = project(it.box.x + it.box.w / 2, it.box.y + it.box.d / 2, 0)
    const [l, t] = box4(it)
    expect(hitTest([it], mid.x, mid.y)).toBe('stadium')
    expect(hitTest([it], l + 0.01, t + 0.01)).toBeNull()
  })

  it('sorts a box standing in front of it after it', () => {
    const it = build()
    const front = { x: it.box.x + it.box.w + 0.5, y: it.box.y, z: 0, w: 2, d: it.box.d, h: 2 }
    expect(depthSort([it.box, front])).toEqual([0, 1])
    expect(depthSort([front, it.box])).toEqual([1, 0])
  })

  it('is the same on two builds', () => {
    expect(JSON.stringify(build())).toBe(JSON.stringify(build()))
  })

  it('follows the five piece rules', () => {
    // The file is drawn past its footprint (the walls under the front corner, the canvas beside the right corner), as an export is. The box
    // bounds the footprint and the image's top edge, so the paint may lie this far, in iso units, outside it: 40 image units at its scale.
    const [l, , r] = box4(build())
    const slack = ((r - l) / asset.size[0]) * 40
    checkPiece({ name: 'stadium picture', build: () => [build()], elements: 2, hits: { 'stadium/picture': 'stadium' }, slack })
  })
})
