import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { fetchCatalogue, type Catalogue } from './catalogue'
import { IsoCampus } from './iso/IsoCampus'
import { campusCatalogue, campusDone } from './iso/campusFixture'
import { createSeasonStore, SeasonContext } from './seasonStore'
import { WindowHost } from './windows/WindowHost'
import { useWindows, WindowsProvider } from './windows/WindowsProvider'

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; catalogue: Catalogue }

// The API serves no progress yet, so nothing is done; one set keeps the
// campus from rebuilding on every render.
const NOTHING_DONE = new Set<string>()

/**
 * The live campus and its floating windows. It serves "/" and every window
 * address (/registrar, /notes, /course/...), so moving between them keeps
 * the same campus, camera and windows. The windows work even while the
 * catalogue loads or fails.
 */
export function LiveCampus() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const seasons = useMemo(createSeasonStore, [])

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

  return (
    <SeasonContext.Provider value={seasons}>
      <WindowsProvider catalogue={load.state === 'ready' ? load.catalogue : null}>
        <LiveBody load={load} />
        <WindowHost />
      </WindowsProvider>
    </SeasonContext.Provider>
  )
}

function LiveBody({ load }: { load: Load }) {
  const navigate = useNavigate()
  const windows = useWindows()
  if (load.state === 'loading') return <p className="status">Loading the campus...</p>
  if (load.state === 'error') {
    return <p role="alert" className="status error">Could not load the campus: {load.message}</p>
  }
  if (load.catalogue.schools.length === 0) {
    return <p className="status">No schools yet. Check back soon.</p>
  }
  return <IsoCampus catalogue={load.catalogue} done={NOTHING_DONE} seasonStore={windows.seasons} onOpenWindow={windows.openFromCampus} onVisit={(path) => void navigate(path)} />
}

// An episode page's address: /course/:school/:course/:episode/:part.
const EPISODE_PAGE = /^\/course\/[^/]+\/[^/]+\/[^/]+\/[^/]+$/

/**
 * "/demo": the sample campus with several schools, no server needed. Its
 * courses have no episode files, so a slide or a desk folder only flies there.
 */
export function DemoCampus() {
  const navigate = useNavigate()
  return (
    <IsoCampus
      catalogue={campusCatalogue}
      done={campusDone}
      onVisit={(path) => {
        if (!EPISODE_PAGE.test(path)) void navigate(path)
      }}
    />
  )
}
