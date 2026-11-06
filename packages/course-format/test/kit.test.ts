// The illustration kit (brand/illustrations/kit) is copied into episode
// figures, so every piece of it must already pass the still figure checker
// and fit under the server's figure size cap (docs/specs/figures.md).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { checkSvg } from '../src/svg.ts'

const KIT = join(import.meta.dirname, '..', '..', '..', 'brand', 'illustrations', 'kit')
const MAX_BYTES = 512 * 1024

const files = readdirSync(KIT)
  .filter((name) => name.endsWith('.svg'))
  .sort()

describe('the illustration kit', () => {
  test('holds the pieces, so an empty or moved folder cannot pass', () => {
    expect(files.length).toBeGreaterThanOrEqual(29)
  })

  test('has exactly one Head Chef, head-chef.svg, and no dropped options', () => {
    expect(files.filter((name) => name.startsWith('head-chef'))).toEqual(['head-chef.svg'])
    expect(files).not.toContain('head-chef-oven.svg')
    expect(files).not.toContain('head-chef-toque.svg')
  })

  test('the kit README lists every SVG file and only those', () => {
    const readme = readFileSync(join(KIT, 'README.md'), 'utf8')
    const listed = new Set([...readme.matchAll(/`([a-z0-9-]+\.svg)`/g)].map((m) => m[1]))
    // The README also names files outside the kit, like ../school-ai.svg.
    const outside = new Set([...readme.matchAll(/`\.\.\/([a-z0-9-]+\.svg)`/g)].map((m) => m[1]))
    const inKit = [...listed].filter((name) => !outside.has(name)).sort()
    expect(inKit).toEqual(files)
  })

  test.each(files)('%s passes the still figure checker', (name) => {
    expect(checkSvg(readFileSync(join(KIT, name), 'utf8'))).toEqual([])
  })

  test.each(files)('%s fits under the figure size cap', (name) => {
    expect(statSync(join(KIT, name)).size).toBeLessThanOrEqual(MAX_BYTES)
  })
})
