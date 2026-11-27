// Reads the fonts the names on the map are written in, for the tests that hold the numbers of names.ts to them
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"). Test code only: nothing
// the app runs imports this file.
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

/** The font files main.tsx loads: Gochi Hand for a school, course, place or room name, Patrick Hand for the rest. */
export const FONT_FILES = {
  display: 'node_modules/@fontsource/gochi-hand/files/gochi-hand-latin-400-normal.woff',
  body: 'node_modules/@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff',
}

/**
 * A WOFF font file, read: the units of its em, how far each printable ASCII glyph that paints reaches under and over
 * its baseline, in ems (`bounds`), and the advance width of each printable ASCII character, the space included, in
 * font units (`advance`).
 */
export function readFont(file: string): { em: number; bounds: Map<string, { down: number; up: number }>; advance: Map<string, number> } {
  const buf = readFileSync(file)
  const tables = new Map<string, Buffer>()
  for (let i = 0; i < buf.readUInt16BE(12); i++) {
    const o = 44 + i * 20
    const [at, packed, size] = [buf.readUInt32BE(o + 4), buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 12)]
    const raw = buf.subarray(at, at + packed)
    tables.set(buf.toString('latin1', o, o + 4), packed < size ? inflateSync(raw) : raw)
  }
  const [head, loca, glyf, cmap, hhea, hmtx] = ['head', 'loca', 'glyf', 'cmap', 'hhea', 'hmtx'].map((t) => tables.get(t)!) as [Buffer, Buffer, Buffer, Buffer, Buffer, Buffer]
  const em = head.readUInt16BE(18)
  const long = head.readInt16BE(50) === 1
  const start = (g: number) => (long ? loca.readUInt32BE(g * 4) : loca.readUInt16BE(g * 2) * 2)
  // The character map in format 4: segments of character codes.
  let sub = -1
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const o = cmap.readUInt32BE(8 + i * 8)
    if (cmap.readUInt16BE(o) === 4) sub = o
  }
  const segs = cmap.readUInt16BE(sub + 6)
  const glyphOf = (c: number): number => {
    for (let k = 0; k < segs; k += 2) {
      if (c > cmap.readUInt16BE(sub + 14 + k)) continue
      const first = cmap.readUInt16BE(sub + 16 + segs + k)
      if (c < first) return 0
      const delta = cmap.readInt16BE(sub + 16 + 2 * segs + k)
      const at = sub + 16 + 3 * segs + k
      const range = cmap.readUInt16BE(at)
      if (range === 0) return (c + delta) & 0xffff
      const g = cmap.readUInt16BE(at + range + (c - first) * 2)
      return g === 0 ? 0 : (g + delta) & 0xffff
    }
    return 0
  }
  // The horizontal metrics: one advance for each of the first `wide` glyphs, and the last of them for every glyph after.
  const wide = hhea.readUInt16BE(34)
  const bounds = new Map<string, { down: number; up: number }>()
  const advance = new Map<string, number>()
  for (let c = 32; c < 127; c++) {
    const g = glyphOf(c)
    if (g === 0) continue
    advance.set(String.fromCharCode(c), hmtx.readUInt16BE(Math.min(g, wide - 1) * 4))
    if (start(g) === start(g + 1)) continue
    bounds.set(String.fromCharCode(c), { down: -glyf.readInt16BE(start(g) + 4) / em, up: glyf.readInt16BE(start(g) + 8) / em })
  }
  return { em, bounds, advance }
}
