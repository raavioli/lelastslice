// @vitest-environment node
// The episode pages load on demand: a real production build (in memory)
// keeps KaTeX out of the chunks the campus loads, and puts it in a chunk
// that is loaded only by a dynamic import.
import { build, type Rollup } from 'vite'
import { describe, expect, it } from 'vitest'

const root = decodeURIComponent(new URL('../..', import.meta.url).pathname)

async function chunks(): Promise<Rollup.OutputChunk[]> {
  const out = (await build({ root, configFile: `${root}vite.config.ts`, logLevel: 'silent', build: { write: false } })) as Rollup.RollupOutput | Rollup.RollupOutput[]
  return (Array.isArray(out) ? out : [out]).flatMap((o) => o.output.filter((c): c is Rollup.OutputChunk => c.type === 'chunk'))
}

/** The entry chunk and every chunk it imports statically: what the campus loads. */
function eager(all: Rollup.OutputChunk[]): Rollup.OutputChunk[] {
  const byName = new Map(all.map((c) => [c.fileName, c]))
  const seen = new Set<string>()
  const walk = (c: Rollup.OutputChunk) => {
    if (seen.has(c.fileName)) return
    seen.add(c.fileName)
    for (const i of c.imports) {
      const next = byName.get(i)
      if (next) walk(next)
    }
  }
  for (const c of all.filter((c) => c.isEntry)) walk(c)
  return all.filter((c) => seen.has(c.fileName))
}

describe('the production build', () => {
  it('keeps KaTeX out of what the campus loads, in a chunk loaded on demand', async () => {
    const all = await chunks()
    const now = eager(all)
    expect(now.length).toBeGreaterThan(0)
    const hasKatex = (c: Rollup.OutputChunk) => c.code.includes('katex')
    expect(now.filter(hasKatex).map((c) => c.fileName)).toEqual([])
    const later = all.filter((c) => !now.includes(c))
    expect(later.some(hasKatex)).toBe(true)
  }, 60_000)
})
