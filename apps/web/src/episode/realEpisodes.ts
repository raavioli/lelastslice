// For unit tests only: the repository's real courses folder, read through
// Vite, as the server would serve it.
import type { Campus, Course } from '@lelastslice/course-format/types'
import type { Roadmap as RoadmapFile, Test } from '@lelastslice/course-format/types'
import { composeCatalogue, composeEpisode, composeRoadmap, composeTest, type CourseFiles, type EpisodeFiles } from './fixture'

const raw = import.meta.glob<string>(['../../../../courses/campus.json', '../../../../courses/*/{course,roadmap}.json', '../../../../courses/*/episodes/*/{lecture,handout,deck}.json'], { query: '?raw', import: 'default', eager: true })
const json = (path: string) => {
  const text = raw[`../../../../courses/${path}`]
  if (text === undefined) throw new Error(`no such course file: ${path}`)
  return JSON.parse(text) as unknown
}

const files: CourseFiles = {
  campus: json('campus.json') as Campus,
  courses: Object.keys(raw)
    .filter((p) => /\/courses\/[^/]+\/course\.json$/.test(p))
    .sort()
    .map((p) => JSON.parse(raw[p]!) as Course),
  episode: (course, episode) => ({
    lecture: json(`${course}/episodes/${episode}/lecture.json`),
    handout: json(`${course}/episodes/${episode}/handout.json`),
    deck: json(`${course}/episodes/${episode}/deck.json`),
  }) as EpisodeFiles,
  roadmap: (course) => {
    const text = raw[`../../../../courses/${course}/roadmap.json`]
    return text === undefined ? undefined : (JSON.parse(text) as RoadmapFile)
  },
}

export const realEpisode = (course: string, episode: string) => composeEpisode(files, course, episode)
export const realCatalogue = () => composeCatalogue(files)
export const realRoadmap = (course: string) => composeRoadmap(files, course)

// The practice test banks: each course's final and each season's test (docs/specs/practice-tests.md).
const tests = import.meta.glob<string>(['../../../../courses/*/test.json', '../../../../courses/*/seasons/*/test.json'], { query: '?raw', import: 'default', eager: true })
/** What the server answers for a season test, or with a null season for the course's final; null where it answers 404. */
export const realTest = (course: string, season: string | null) =>
  composeTest(
    files.courses,
    (c, s) => {
      const text = tests[`../../../../courses/${c}/${s === null ? '' : `seasons/${s}/`}test.json`]
      return text === undefined ? undefined : (JSON.parse(text) as Test)
    },
    course,
    season,
  )
