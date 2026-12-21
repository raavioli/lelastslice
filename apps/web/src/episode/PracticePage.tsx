// The Practice page: the episode's practice check, then the way on to the
// test of its season (docs/specs/episode-pages.md, "Practice page"). It has
// no mark and writes nothing: practice is not a part of progress.
import type { Question } from '@lelastslice/course-format/types'
import { Link } from 'react-router'
import { testUrl } from '../testpage/api'
import { PracticeCheck } from './PracticeCheck'

/** `season` is the season the episode is in, by slug and title; its test always exists, since the episode is published. */
export function PracticePage({ questions, school, course, season }: { questions: Question[]; school: string; course: string; season: { slug: string; title: string } }) {
  return (
    <div className="practice-page">
      <PracticeCheck questions={questions} />
      <p className="next-step no-print">
        <Link className="go" to={testUrl(school, course, season.slug)}>{`Take the season test: ${season.title}`}</Link>
      </p>
    </div>
  )
}
