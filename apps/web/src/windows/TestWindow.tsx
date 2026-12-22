// The Test window: a season's practice test or the course's final exam over
// the campus (docs/specs/practice-tests.md, "Addresses and the Test window").
// The page is loaded on demand, like the episode pages.
import { lazy, Suspense } from 'react'
import { useWindows } from './WindowsProvider'

const TestPage = lazy(async () => ({ default: (await import('../testpage/TestPage')).TestPage }))

export function TestWindow() {
  const w = useWindows()
  const t = w.state.test
  if (!t) return null
  return (
    <Suspense
      fallback={
        <p role="status" className="status">
          Loading the test...
        </p>
      }
    >
      <TestPage school={t.school} course={t.course} season={t.season} catalogue={w.catalogue} />
    </Suspense>
  )
}
