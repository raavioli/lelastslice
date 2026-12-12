// The course card at the top of the Roadmap window (docs/specs/course-card.md, "The card in the Roadmap window"):
// the course's code, its summary and its kitchen picture, each only when the catalogue has it, and the courses it
// requires. A course with none of these has no card at all.
import { Link } from 'react-router'
import type { Catalogue, Course } from '../catalogue'
import { findCourseBySlug } from './courses'

export function CourseCard({ course, catalogue }: { course: Course; catalogue: Catalogue | null }) {
  const { code, summary, kitchenPicture: picture } = course
  // In the order the catalogue sends them: the card does not sort.
  const requires = course.prerequisites ?? []
  if (!code && !summary && !picture && requires.length === 0) return null // rule: no-card-without-content
  return (
    <div className="course-card">
      {(code || summary || picture) && (
        <div className="card-about">
          {(code || summary) && (
            <div className="card-words">
              {code && <p className="card-code">{code}</p>}
              {summary && <p className="card-summary">{summary}</p>}
            </div>
          )}
          {/* The picture is the course's memory hook, not decoration, so it carries the catalogue's alt text. */}
          {picture && (
            <img
              className="card-picture"
              src={picture.src}
              alt={picture.alt} // rule: kitchen-picture-has-alt
            />
          )}
        </div>
      )}
      {requires.length > 0 && (
        <>
          <h4 id="card-requires">Requires</h4>
          <ul className="card-requires" aria-labelledby="card-requires">
            {requires.map((slug) => {
              // A prerequisite the campus serves links to its course window, named by its title alone. One it does not
              // serve has no window to open and no title to show, so it is its slug as plain text.
              const found = findCourseBySlug(catalogue, slug)
              let item = found ? <Link to={`/course/${found.id}`}>{found.course.title}</Link> : null
              item ??= <>{slug}</> // rule: unknown-prerequisite-is-plain-text
              return <li key={slug}>{item}</li>
            })}
          </ul>
        </>
      )}
    </div>
  )
}
