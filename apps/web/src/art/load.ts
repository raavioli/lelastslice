// Loading the art at run time (backlog/docs/specs/doc-19 - LLS-184-Icograms-stadium-and-the-picture-path.md, section 2). No Vite plugin and no virtual
// module: the bundle is the same with and without the art. The page asks for /art/manifest.json; a missing or bad answer gives no art.
import { parseManifest, type ArtAsset } from './manifest'

const NONE = 'lls-art: no art at /art/; the campus keeps its drawn stadium'

/** The art the server holds at /art/, or [] (with one console line) when it holds none, answers with the wrong thing, or is too slow. */
export async function loadArt(fetchIt: (url: string) => Promise<Response> = (u) => fetch(u), ms = 800): Promise<ArtAsset[]> {
  const none = (): ArtAsset[] => {
    console.info(NONE)
    return []
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const answer = await Promise.race([fetchIt('/art/manifest.json'), new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('slow')), ms)))])
    // A preview or dev server answers an unknown path with index.html, status 200: only JSON counts.
    if (answer.status !== 200) return none() // rule: art-needs-status-200
    if (!(answer.headers.get('content-type') ?? '').includes('json')) return none() // rule: art-needs-json-answer
    const assets = parseManifest(await answer.json()).map((a): ArtAsset => ({ ...a, url: `/art/${a.file}` }))
    console.info(`lls-art: art at /art/: ${assets.map((a) => a.id).join(', ') || 'none'}`)
    return assets
  } catch {
    return none()
  } finally {
    clearTimeout(timer)
  }
}
