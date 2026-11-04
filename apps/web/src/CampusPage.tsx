import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fetchCatalogue, type Catalogue } from './catalogue'
import { IsoCampus } from './iso/IsoCampus'
import { campusCatalogue, campusDone } from './iso/campusFixture'

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; catalogue: Catalogue }

// The API serves no progress yet, so nothing is done; one set keeps the
// campus from rebuilding on every render.
const NOTHING_DONE = new Set<string>()

/** "/": the live catalogue from GET /api/catalogue. */
export function LiveCampus() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const navigate = useNavigate()

  useEffect(() => {
    let live = true
    fetchCatalogue().then(
      (catalogue) => live && setLoad({ state: 'ready', catalogue }),
      (e: unknown) =>
        live && setLoad({ state: 'error', message: e instanceof Error ? e.message : 'Unknown error' }),
    )
    return () => {
      live = false
    }
  }, [])

  if (load.state === 'loading') return <p className="status">Loading the campus...</p>
  if (load.state === 'error') {
    return <p role="alert" className="status error">Could not load the campus: {load.message}</p>
  }
  if (load.catalogue.schools.length === 0) {
    return <p className="status">No schools yet. Check back soon.</p>
  }
  return <IsoCampus catalogue={load.catalogue} done={NOTHING_DONE} onVisit={(path) => void navigate(path)} />
}

/** "/demo": the sample campus with several schools, no server needed. */
export function DemoCampus() {
  const navigate = useNavigate()
  return <IsoCampus catalogue={campusCatalogue} done={campusDone} onVisit={(path) => void navigate(path)} />
}
