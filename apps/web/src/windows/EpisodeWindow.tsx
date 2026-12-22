// The Episode window: an episode's lecture, practice, cheat sheet, flash cards, formulas or takeaways
// over the campus (docs/specs/episode-pages.md, "Windows over the campus"). The
// page is loaded on demand, so KaTeX and its fonts stay out of the campus.
import { lazy, Suspense } from 'react'
import { EpisodeLoading } from '../pages'
import { useWindows } from './WindowsProvider'

const EpisodePage = lazy(async () => ({ default: (await import('../episode/EpisodePage')).EpisodePage }))

export function EpisodeWindow() {
  const e = useWindows().state.episode
  if (!e) return null
  return (
    <Suspense fallback={<EpisodeLoading />}>
      <EpisodePage school={e.school} course={e.course} episode={e.episode} part={e.part} />
    </Suspense>
  )
}