import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { UNSAFE_DataRouterContext, useNavigate } from 'react-router'
import { drawnSchools, fetchCatalogue, type Catalogue } from './catalogue'
import { withNextStep } from './loadFailure'
import { liveCount } from './product/live'
import { StartHere } from './StartHere'
import { IsoCampus } from './iso/IsoCampus'
import { planOnMap, type PlanOnMap } from './iso/planSites'
import { curriculum } from './product/curriculum'
import { PLAN, STARTED } from './product/plan'
import { planView } from './product/planView'
import { campusCatalogue, campusDone } from './iso/campusFixture'
import { deskFolders, useNotes } from './notesStore'
import { useProgress, useProgressStore } from './progress/ProgressProvider'
import { progressSets, type Roadmap } from './roadmap'
import { useStable } from './useStable'
import { createSeasonStore, SeasonContext } from './seasonStore'
import { WindowHost } from './windows/WindowHost'
import { useWindows, WindowsProvider } from './windows/WindowsProvider'

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; catalogue: Catalogue }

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
      <WindowsProvider catalogue={load.state === 'ready' ? load.catalogue : null} catalogueFailed={load.state === 'error'}>
        <LiveBody load={load} />
        <WindowHost />
      </WindowsProvider>
    </SeasonContext.Provider>
  )
}

/**
 * The plan the map shows beside the drawn schools: the product page's own join. Roadmaps change identity on every fetch, so the plan is
 * keyed by what it says (its schools, codes, counts and tile states) and keeps its identity while that is the same: IsoCampus rebuilds
 * its layout and land when its plan prop changes identity.
 */
export function usePlan(drawn: Catalogue | null, roadmaps: Record<string, Roadmap>): PlanOnMap | undefined {
  const fresh = useMemo(() => (drawn ? planOnMap(planView(PLAN, STARTED, curriculum(drawn, roadmaps)), drawn) : undefined), [drawn, roadmaps])
  return useStable(fresh, JSON.stringify(fresh ?? null)) // rule: plan-is-keyed-by-what-it-says
}

function LiveBody({ load }: { load: Load }) {
  const navigate = useNavigate()
  const windows = useWindows()
  // The number of Back or Forward moves (POP) so far, counted as the router commits them, ahead of any render. A flight to a page
  // stops on one; a link, or a window closing, does not. react-router 8.5.1 has no public synchronous read of router state, so
  // this reads the data router from its UNSAFE context; without a data router `stopToken` is undefined and the guard is off.
  // A navigation still pending (loaders running) has no known action in router.state, so it counts only once it commits.
  const router = useContext(UNSAFE_DataRouterContext)?.router
  const pops = useRef(0)
  useEffect(() => {
    if (!router) return
    let key = router.state.location.key
    return router.subscribe((state) => {
      if (state.location.key === key) return
      key = state.location.key
      if (state.historyAction === 'POP') pops.current++
    })
  }, [router])
  const stopToken = useMemo(() => (router ? () => String(pops.current) : undefined), [router])
  // The classroom shows the learner's progress (the roadmap's stops, today's lesson) and their bookmarked folders.
  const progressStore = useProgressStore()
  const progress = useProgress(progressStore)
  useEffect(() => {
    progressStore.load().catch(() => {})
  }, [progressStore])
  const catalogue = load.state === 'ready' ? load.catalogue : null
  // Hidden schools are not drawn. Memoised: IsoCampus rebuilds its whole world when its catalogue prop changes identity.
  const drawn = useMemo(() => (catalogue ? drawnSchools(catalogue) : null), [catalogue]) // rule: drawn-catalogue-is-memoised
  const plan = usePlan(drawn, windows.roadmaps)
  // A sync or a note that changes no progress and no bookmark leaves these as they were, so no classroom is redrawn.
  const fresh = useMemo(() => (catalogue ? progressSets(catalogue, progress) : null), [catalogue, progress])
  const sets = useStable(fresh, fresh ? `${[...fresh.done].sort().join(' ')}|${[...fresh.started].sort().join(' ')}` : '')
  const notes = useNotes(windows.notes)
  const freshFolders = useMemo(() => deskFolders(notes), [notes])
  const folders = useStable(freshFolders, JSON.stringify(freshFolders))
  if (load.state === 'loading') return <p className="status">Loading the campus...</p>
  if (load.state === 'error') {
    return <p role="alert" className="status error">Could not load the campus: {withNextStep(load.message)}</p>
  }
  if (drawn!.schools.length === 0) {
    return <p className="status">No schools yet. Check back soon.</p>
  }
  return (
    <>
    <StartHere live={liveCount(load.catalogue)} />
    <IsoCampus
      catalogue={drawn!}
      done={sets!.done}
      started={sets!.started}
      roadmaps={windows.roadmaps}
      folders={folders}
      seasonStore={windows.seasons}
      onOpenWindow={windows.openFromCampus}
      onVisit={(path) => void navigate(path)}
      stopToken={stopToken}
      {...(plan ? { plan } : {})}
    />
    </>
  )
}

// An episode page's address: /course/:school/:course/:episode/:part.
const EPISODE_PAGE = /^\/course\/[^/]+\/[^/]+\/[^/]+\/[^/]+$/

// Two folders on the demo's Large Course desk, so it shows how bookmarks lie there.
const DEMO_FOLDERS = { 'ai-engineering/large-course': [{ episode: 's1-e4', part: 'handout' as const }, { episode: 's1-e4', part: 'deck' as const }] }

/**
 * "/demo": the sample campus with several schools, no server needed. Its
 * courses have no episode files, so the whiteboard or a desk folder only
 * flies there.
 */
// The demo's plan: the real plan joined to the sample campus, once.
const DEMO_PLAN = planOnMap(planView(PLAN, STARTED, curriculum(campusCatalogue, {})), campusCatalogue)

export function DemoCampus() {
  const navigate = useNavigate()
  return (
    <IsoCampus
      catalogue={campusCatalogue}
      plan={DEMO_PLAN}
      done={campusDone}
      folders={DEMO_FOLDERS}
      onVisit={(path) => {
        if (!EPISODE_PAGE.test(path)) void navigate(path)
      }}
    />
  )
}
