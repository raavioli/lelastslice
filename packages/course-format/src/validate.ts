import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { captionCues } from './captions.ts'
import { inlineMarkupIn, markupIn, marksIn, parseNotes, type NotesRule } from './notes.ts'
import { checkSchema, type FileKind } from './schemas.ts'
import { parseExpr } from './expr.ts'
import { checkSvg } from './svg.ts'
import type { Campus, Course, Deck, Figure, FunctionAxis, FunctionPlot, Handout, Lecture, Question, Roadmap, Test, Ticket, Video, VectorPlot } from './types.ts'

export const SUPPORTED_FORMAT_VERSIONS: readonly number[] = [1]

export type Rule =
  | 'json'
  | 'schema'
  | 'format-version'
  | 'missing-file'
  | 'duplicate-slug'
  | 'duplicate-id'
  | 'unknown-fact'
  | 'unknown-source'
  | 'unknown-episode'
  | 'unknown-school'
  | 'unknown-course'
  | 'unlisted-course'
  | 'school-mismatch'
  | 'folder-slug'
  | 'campus-slot'
  | 'slot-duplicate'
  | 'slot-reserved'
  | 'unknown-prerequisite'
  | 'self-prerequisite'
  | 'prerequisite-cycle'
  | 'unknown-needs'
  | 'answer-range'
  | 'orphan-folder'
  | 'missing-test'
  | 'figure-file'
  | 'figure-safety'
  | 'figure-plot'
  | 'figure-expression'
  | 'figure-prose'
  | 'reviewer-note'
  | 'video-file'
  | 'video-captions'
  | 'lesson-prose'
  | 'card-prose'
  | 'unknown-vector'
  | 'unknown-function'
  | 'roadmap-mismatch'
  | 'planned-season-no-stops'
  | 'season-out-of-order'
  | 'plain-prose'
  | 'notes-term-repeated'
  | 'notes-takeaway'
  | 'notes-unformatted'
  | NotesRule

// file is relative to the folder given to validatePackage; pointer is a
// JSON pointer into that file, empty for the whole file.
export type ValidationError = { file: string; pointer: string; message: string; rule: Rule }

type Report = (file: string, pointer: string, rule: Rule, message: string) => void

// What later checks need to know about one course that passed its schema.
type CourseInfo = {
  course: Course
  episodes: Map<string, { season: string; facts?: Set<string> }>
  needs: { file: string; pointer: string; course: string; episode: string }[]
}

/**
 * Validate a folder. A folder holding course.json is one course package; any
 * other folder is a campus: campus.json plus one course package in each
 * subfolder that holds a course.json.
 */
export function validatePackage(dir: string): ValidationError[] {
  const errors: ValidationError[] = []
  const report: Report = (file, pointer, rule, message) => errors.push({ file, pointer, message, rule })

  if (existsSync(join(dir, 'course.json'))) {
    const info = checkCourse(dir, '', report)
    if (info) {
      checkNeeds([info], new Map([[info.course.slug, info]]), report, false)
      checkPrerequisites([{ info, folder: '' }], new Map([[info.course.slug, info]]), report, false)
    }
    return errors
  }

  try {
    readdirSync(dir)
  } catch (e) {
    report('', '', 'missing-file', `cannot read folder ${dir}: ${(e as Error).message}`)
    return errors
  }
  const folders = subfolders(dir).filter((name) => existsSync(join(dir, name, 'course.json')))

  const campus = checkCampus(dir, report)

  // Needs links name a course by slug. A course answers to its folder name
  // and its slug; when they differ, folder-slug reports it once. A course
  // whose course.json is unusable is kept as undefined under both names, so
  // links into it go unchecked rather than reported as missing.
  const courses = new Map<string, CourseInfo | undefined>()
  const slugFolder = new Map<string, string>()
  const valid: { info: CourseInfo; folder: string }[] = []
  for (const folder of folders) {
    const info = checkCourse(join(dir, folder), `${folder}/`, report)
    if (!info) {
      for (const name of [folder, rawSlug(join(dir, folder, 'course.json'))]) {
        if (name !== undefined && !courses.has(name)) courses.set(name, undefined)
      }
      continue
    }
    valid.push({ info, folder })
    const file = `${folder}/course.json`
    const slug = info.course.slug
    const other = slugFolder.get(slug)
    if (other !== undefined) {
      report(file, '/slug', 'duplicate-slug', `course slug ${slug} is also used by folder ${other}`)
    } else {
      slugFolder.set(slug, folder)
      courses.set(slug, info)
    }
    if (slug !== folder) {
      if (!courses.has(folder)) courses.set(folder, info)
      report(file, '/slug', 'folder-slug', `slug ${slug} differs from its folder name ${folder}`)
    }
  }

  // campus.json lists courses by slug; a folder name is accepted too, so a
  // slug that differs from its folder is reported once, by folder-slug.
  if (campus) {
    const listedBy = checkListings(campus, new Set(courses.keys()), report)
    for (const { info, folder } of valid) checkSchoolOf(info.course, folder, campus, listedBy, report)
  }
  checkNeeds(
    valid.map((v) => v.info),
    courses,
    report,
    true,
  )
  checkPrerequisites(valid, courses, report, true)
  return errors
}

// The slug of a course.json that failed its checks, if it has a string one.
function rawSlug(path: string): string | undefined {
  try {
    const doc: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (typeof doc === 'object' && doc !== null && 'slug' in doc && typeof doc.slug === 'string') return doc.slug
  } catch {
    // Unreadable or not JSON: already reported by the course check.
  }
  return undefined
}

// The folders directly inside dir, sorted. An entry that cannot be read,
// such as a dangling link, is skipped; so is a dir that does not exist.
function subfolders(dir: string): string[] {
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  return names
    .filter((name) => {
      try {
        return statSync(join(dir, name)).isDirectory()
      } catch {
        return false
      }
    })
    .sort()
}

// Read and parse a JSON file. Reports a parse error and returns undefined.
function readJson(path: string, file: string, report: Report): { doc: unknown } | undefined {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch (e) {
    report(file, '', 'json', `cannot read the file: ${(e as Error).message}`)
    return undefined
  }
  try {
    return { doc: JSON.parse(text) as unknown }
  } catch (e) {
    report(file, '', 'json', `not valid JSON: ${(e as Error).message}`)
    return undefined
  }
}

// Parse a file and check it against its schema; undefined if either fails.
function load<T>(path: string, file: string, kind: FileKind, report: Report, versioned = false): T | undefined {
  const read = readJson(path, file, report)
  if (!read) return undefined
  if (versioned && !supportedVersion(read.doc, file, report)) return undefined
  const problems = checkSchema(kind, read.doc)
  for (const p of problems) report(file, p.pointer, 'schema', p.message)
  return problems.length === 0 ? (read.doc as T) : undefined
}

// A missing formatVersion is left for the schema to report.
function supportedVersion(doc: unknown, file: string, report: Report): boolean {
  if (typeof doc !== 'object' || doc === null || !('formatVersion' in doc)) return true
  const v = doc.formatVersion
  if (typeof v === 'number' && SUPPORTED_FORMAT_VERSIONS.includes(v)) return true
  report(
    file,
    '/formatVersion',
    'format-version',
    `unsupported formatVersion ${JSON.stringify(v)}; supported: ${SUPPORTED_FORMAT_VERSIONS.join(', ')}`,
  )
  return false
}

function checkCampus(dir: string, report: Report): Campus | undefined {
  const file = 'campus.json'
  const path = join(dir, file)
  if (!existsSync(path)) {
    report(file, '', 'missing-file', 'a campus folder needs campus.json')
    return undefined
  }
  const campus = load<Campus>(path, file, 'campus', report, true)
  if (!campus) return undefined
  const seen = new Set<string>()
  campus.schools.forEach((s, i) => {
    if (seen.has(s.slug)) report(file, `/schools/${i}/slug`, 'duplicate-slug', `school slug ${s.slug} is used twice`)
    seen.add(s.slug)
  })
  checkSlots(campus, file, report)
  return campus
}

// The slots held by islands that are not schools (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Lattice and slots"): the hub and the sports island.
const RESERVED_SLOTS: readonly { i: number; j: number; holder: string }[] = [
  { i: 0, j: 0, holder: 'hub' },
  { i: 1, j: 0, holder: 'sports island' },
]

// Every school has a slot, no two share one, and none takes a reserved slot.
// A duplicate is reported once, on the later school.
function checkSlots(campus: Campus, file: string, report: Report): void {
  campus.schools.forEach((s, i) => {
    const slot = s.slot
    if (!slot) {
      report(file, `/schools/${i}`, 'campus-slot', `school ${s.slug} has no slot; give a slot to every school`) // rule: campus-slot
      return
    }
    const reserved = RESERVED_SLOTS.find((r) => r.i === slot.i && r.j === slot.j)
    if (reserved) {
      report(file, `/schools/${i}/slot`, 'slot-reserved', `school ${s.slug} is on ${slot.i}, ${slot.j}, the slot of the ${reserved.holder}`) // rule: slot-reserved
    }
    for (const o of campus.schools.slice(0, i)) {
      if (o.slot && o.slot.i === slot.i && o.slot.j === slot.j) {
        report(file, `/schools/${i}/slot`, 'slot-duplicate', `school ${s.slug} shares slot ${slot.i}, ${slot.j} with school ${o.slug}`) // rule: slot-duplicate
      }
    }
  })
}

// Each listed course must exist and be listed once. Returns each listed
// name to the slug of the school that lists it.
function checkListings(campus: Campus, known: Set<string>, report: Report): Map<string, string> {
  const listedBy = new Map<string, string>()
  campus.schools.forEach((s, i) => {
    s.courses.forEach((c, j) => {
      const pointer = `/schools/${i}/courses/${j}`
      const first = listedBy.get(c)
      if (first !== undefined) {
        report('campus.json', pointer, 'duplicate-slug', `course ${c} is already listed by school ${first}`)
      } else if (!known.has(c)) {
        report('campus.json', pointer, 'unknown-course', `no course has slug or folder ${c}`)
      } else {
        listedBy.set(c, s.slug)
      }
    })
  })
  return listedBy
}

function checkSchoolOf(course: Course, folder: string, campus: Campus, listedBy: Map<string, string>, report: Report): void {
  const file = `${folder}/course.json`
  if (!campus.schools.some((s) => s.slug === course.school)) {
    report(file, '/school', 'unknown-school', `campus.json has no school ${course.school}`)
    return
  }
  const lister = listedBy.get(course.slug) ?? listedBy.get(folder)
  if (lister === undefined) {
    report(file, '/school', 'unlisted-course', `school ${course.school} in campus.json does not list course ${folder}`)
  } else if (lister !== course.school) {
    report(
      file,
      '/school',
      'school-mismatch',
      `course.json names school ${course.school} but campus.json lists the course under ${lister}`,
    )
  }
}

// Validate one course package: course.json, every episode's files and the
// tests. Returns undefined when course.json itself is unusable.
function checkCourse(dir: string, prefix: string, report: Report): CourseInfo | undefined {
  const courseFile = `${prefix}course.json`
  const course = load<Course>(join(dir, 'course.json'), courseFile, 'course', report, true)
  if (!course) return undefined

  const info: CourseInfo = { course, episodes: new Map(), needs: [] }
  const seasonEpisodes = new Map<string, Set<string>>()
  const sourcesOf = new Map<string, Set<string>>()

  course.seasons.forEach((season, i) => {
    if (seasonEpisodes.has(season.slug)) {
      report(courseFile, `/seasons/${i}/slug`, 'duplicate-slug', `season slug ${season.slug} is used twice`)
    }
    const inSeason = seasonEpisodes.get(season.slug) ?? new Set<string>()
    seasonEpisodes.set(season.slug, inSeason)
    season.episodes.forEach((ep, j) => {
      const at = `/seasons/${i}/episodes/${j}`
      const lessonProblem = proseProblem(ep.lesson)
      if (lessonProblem) report(courseFile, `${at}/lesson`, 'lesson-prose', `lesson name of episode ${ep.slug} ${lessonProblem}`)
      if (info.episodes.has(ep.slug)) {
        report(courseFile, `${at}/slug`, 'duplicate-slug', `episode slug ${ep.slug} is used twice in the course`)
        return
      }
      info.episodes.set(ep.slug, { season: season.slug })
      inSeason.add(ep.slug)
      const ids = new Set<string>()
      ep.sources.forEach((src, k) => {
        if (ids.has(src.id)) {
          report(courseFile, `${at}/sources/${k}/id`, 'duplicate-id', `source id ${src.id} is used twice in episode ${ep.slug}`)
        }
        ids.add(src.id)
      })
      sourcesOf.set(ep.slug, ids)
    })
  })

  // The card's picture is a figure of the course itself: the same file
  // checks, in the course folder's own figures folder.
  if (course.kitchenPicture !== undefined) {
    figureFiles(dir, dir, prefix, 'the course', report)(course.kitchenPicture.file, courseFile, '/kitchenPicture/file')
  }
  // The summary and the picture's alt text are learner facing prose.
  const cardTexts: [string, string | undefined][] = [
    ['/summary', course.summary],
    ['/kitchenPicture/alt', course.kitchenPicture?.alt],
  ]
  for (const [at, text] of cardTexts) {
    const problem = text === undefined ? undefined : proseProblem(text)
    if (problem) report(courseFile, at, 'card-prose', `the card's ${at.slice(1).replace('/', ' ')} ${problem}`)
  }

  for (const [slug, episode] of info.episodes) {
    const epDir = join(dir, 'episodes', slug)
    const at = `${prefix}episodes/${slug}/`
    const fileOf = (name: string) => {
      const path = join(epDir, `${name}.json`)
      if (existsSync(path)) return path
      report(`${at}${name}.json`, '', 'missing-file', `episode ${slug} has no ${name}.json`)
      return undefined
    }

    const ticketPath = fileOf('ticket')
    const ticket = ticketPath ? load<Ticket>(ticketPath, `${at}ticket.json`, 'ticket', report) : undefined
    if (ticket) episode.facts = checkTicket(ticket, sourcesOf.get(slug) ?? new Set(), `${at}ticket.json`, report)
    const facts = episode.facts

    const lecturePath = fileOf('lecture')
    const lecture = lecturePath ? load<Lecture>(lecturePath, `${at}lecture.json`, 'lecture', report) : undefined
    const figures = figureFiles(dir, epDir, at, `episode ${slug}`, report)
    if (lecture) {
      const file = `${at}lecture.json`
      if (facts) checkFactRefs(lecture, '', facts, file, report)
      checkFigures(lecture, file, figures, report)
      checkNotesText(lectureNotes(lecture), file, report)
      if (!UNFORMATTED_OK.has(course.slug)) checkFormatted(lectureNotes(lecture), true, file, '/notes', report)
      checkPlain(lecturePlain(lecture), file, report)
      checkNotes(lecture, '', file, report)
      if (lecture.video) checkVideo(lecture.video, dir, epDir, slug, file, report)
      uniqueIds(lecture.practiceCheck, '/practiceCheck', file, report)
      checkAnswers(lecture.practiceCheck, '/practiceCheck', file, report)
      lecture.needs.forEach((n, i) => info.needs.push({ file, pointer: `/needs/${i}`, ...n }))
    }

    const handoutPath = fileOf('handout')
    const handout = handoutPath ? load<Handout>(handoutPath, `${at}handout.json`, 'handout', report) : undefined
    if (handout) {
      if (facts) checkFactRefs(handout, '', facts, `${at}handout.json`, report)
      checkFigures(handout, `${at}handout.json`, figures, report)
      checkNotesText(handoutNotes(handout), `${at}handout.json`, report)
      if (!UNFORMATTED_OK.has(course.slug)) checkFormatted(handoutNotes(handout), false, `${at}handout.json`, '', report)
      checkNotes(handout, '', `${at}handout.json`, report)
    }

    const deckPath = fileOf('deck')
    const deck = deckPath ? load<Deck>(deckPath, `${at}deck.json`, 'deck', report) : undefined
    if (deck) {
      if (facts) checkFactRefs(deck, '', facts, `${at}deck.json`, report)
      checkFigures(deck, `${at}deck.json`, figures, report)
      checkNotes(deck, '', `${at}deck.json`, report)
      uniqueIds(deck.cards, '/cards', `${at}deck.json`, report)
    }
  }

  // A folder course.json does not name would never load; it is a typo or a
  // leftover from a renamed slug.
  for (const name of subfolders(join(dir, 'episodes'))) {
    if (!info.episodes.has(name)) {
      report(`${prefix}episodes/${name}`, '', 'orphan-folder', `episode ${name} is not in course.json`)
    }
  }
  for (const name of subfolders(join(dir, 'seasons'))) {
    if (!seasonEpisodes.has(name)) {
      report(`${prefix}seasons/${name}`, '', 'orphan-folder', `season ${name} is not in course.json`)
    }
  }

  // Every season with a published episode has a test and a course with one
  // has a final. A season test may only ask about its own season. A season
  // with no published episode is planned: it needs stops in roadmap.json
  // instead, and no test.
  // A season is planned or published by its own episode list, so a season
  // whose only episode repeats another's slug is still published.
  const published = new Set(course.seasons.filter((s) => s.episodes.length > 0).map((s) => s.slug))
  for (const [season, inSeason] of seasonEpisodes) {
    const path = join(dir, 'seasons', season, 'test.json')
    const file = `${prefix}seasons/${season}/test.json`
    if (existsSync(path)) checkTest(path, file, info, inSeason, `season ${season}`, report)
    else if (published.has(season)) report(file, '', 'missing-test', `season ${season} has no test.json`) // rule: planned-by-episode-list
  }
  // Seasons are published in plan order: a season with published episodes
  // needs every earlier season to have some, so the published seasons are a
  // prefix of the list. Each late season is reported once.
  const firstPlanned = course.seasons.findIndex((s) => s.episodes.length === 0)
  course.seasons.forEach((season, i) => {
    if (firstPlanned !== -1 && i > firstPlanned && season.episodes.length > 0) {
      report(courseFile, `/seasons/${i}`, 'season-out-of-order', `season ${season.slug} has published episodes but an earlier season, ${course.seasons[firstPlanned]?.slug}, has none`) // rule: seasons-published-in-order
    }
  })
  checkRoadmap(dir, prefix, course, report)
  const finalPath = join(dir, 'test.json')
  if (existsSync(finalPath)) {
    checkTest(finalPath, `${prefix}test.json`, info, new Set(info.episodes.keys()), 'the course', report)
  } else if (info.episodes.size > 0) {
    report(`${prefix}test.json`, '', 'missing-test', 'the course has no final test.json')
  }
  return info
}

// roadmap.json is optional, except that a season with no published episode
// needs its stops there. Season by season, its published stops must be
// course.json's episodes in course.json's order, under the same title, and
// before any stop still to come, so a stop's number is the same on the map
// and in course.json; the seasons after course.json's last hold only stops
// still to come.
function checkRoadmap(dir: string, prefix: string, course: Course, report: Report): void {
  const path = join(dir, 'roadmap.json')
  const file = `${prefix}roadmap.json`
  const present = existsSync(path)
  const map = present ? load<Roadmap>(path, file, 'roadmap', report, true) : undefined
  if (present && !map) return
  // A season with no published episode is planned: the roadmap is where its
  // stops live, so it needs an entry there. The schema already gives every
  // entry at least one stop.
  course.seasons.forEach((season, i) => {
    if (season.episodes.length === 0 && !map?.seasons[i]) {
      report(file, `/seasons/${i}`, 'planned-season-no-stops', `season ${season.slug} has no published episode and roadmap.json has no entry for it`) // rule: planned-season-no-stops
    }
  })
  if (!map) return
  const n = course.seasons.length
  if (map.seasons.length < n) {
    report(file, '/seasons', 'roadmap-mismatch', `has ${map.seasons.length} season${map.seasons.length === 1 ? '' : 's'} but course.json has ${n}`)
  }
  map.seasons.forEach((season, i) => {
    const want = course.seasons[i]
    if (want && season.title !== want.title) {
      report(file, `/seasons/${i}/title`, 'roadmap-mismatch', `season ${i + 1} is titled ${want.title} in course.json`)
    }
    const listed = season.stops.flatMap((s) => ('episode' in s ? [s.episode] : []))
    const published = want ? want.episodes.map((e) => e.slug) : []
    if (listed.join() !== published.join()) {
      const show = (a: string[]) => (a.length ? a.join(', ') : 'none')
      report(file, `/seasons/${i}/stops`, 'roadmap-mismatch', `season ${i + 1} lists published episodes ${show(listed)} but course.json has ${show(published)}`)
    }
    // A published stop after one still to come would be numbered one way on
    // the map and another in course.json (its place among the episodes).
    const firstComing = season.stops.findIndex((s) => !('episode' in s))
    season.stops.forEach((s, j) => {
      if (firstComing >= 0 && j > firstComing && 'episode' in s) {
        report(file, `/seasons/${i}/stops/${j}`, 'roadmap-mismatch', `season ${i + 1}: ${s.episode} comes after a stop still to come; published stops come first`)
      }
      const problem = 'lesson' in s ? proseProblem(s.lesson) : undefined
      if (problem) report(file, `/seasons/${i}/stops/${j}/lesson`, 'lesson-prose', `lesson name of a stop still to come ${problem}`)
    })
  })
}

// Returns every fact id in the ticket.
function checkTicket(ticket: Ticket, sources: Set<string>, file: string, report: Report): Set<string> {
  const ids = new Set<string>()
  ticket.facts.forEach((fact, i) => {
    if (ids.has(fact.id)) report(file, `/facts/${i}/id`, 'duplicate-id', `fact id ${fact.id} is used twice`)
    ids.add(fact.id)
    fact.sources.forEach((s, j) => {
      if (!sources.has(s)) {
        report(file, `/facts/${i}/sources/${j}`, 'unknown-source', `source ${s} is not among this episode's sources in course.json`)
      }
    })
  })
  return ids
}

// Every "facts" array and "fact" string in these formats names a ticket fact.
function checkFactRefs(node: unknown, pointer: string, facts: Set<string>, file: string, report: Report): void {
  const unknown = (id: string, at: string) => {
    if (!facts.has(id)) report(file, at, 'unknown-fact', `fact ${id} is not in this episode's ticket`)
  }
  if (Array.isArray(node)) {
    node.forEach((child, i) => checkFactRefs(child, `${pointer}/${i}`, facts, file, report))
    return
  }
  if (typeof node !== 'object' || node === null) return
  for (const [key, value] of Object.entries(node)) {
    const at = `${pointer}/${escapePointer(key)}`
    if (key === 'facts' && Array.isArray(value)) {
      value.forEach((id, i) => typeof id === 'string' && unknown(id, `${at}/${i}`))
    } else if (key === 'fact' && typeof value === 'string') {
      unknown(value, at)
    } else {
      checkFactRefs(value, at, facts, file, report)
    }
  }
}

function checkTest(path: string, file: string, info: CourseInfo, scope: Set<string>, scopeName: string, report: Report): void {
  const test = load<Test>(path, file, 'test', report)
  if (!test) return
  checkNotes(test, '', file, report)
  uniqueIds(test.questions, '/questions', file, report)
  checkAnswers(test.questions, '/questions', file, report)
  test.questions.forEach((q, i) => {
    const at = `/questions/${i}`
    const episode = info.episodes.get(q.episode)
    if (!episode) {
      report(file, `${at}/episode`, 'unknown-episode', `the course has no episode ${q.episode}`)
    } else if (!scope.has(q.episode)) {
      report(file, `${at}/episode`, 'unknown-episode', `episode ${q.episode} is not in ${scopeName}`)
    } else if (episode.facts && !episode.facts.has(q.fact)) {
      report(file, `${at}/fact`, 'unknown-fact', `fact ${q.fact} is not in the ticket of episode ${q.episode}`)
    }
  })
}

function uniqueIds(items: { id: string }[], pointer: string, file: string, report: Report): void {
  const seen = new Set<string>()
  items.forEach((item, i) => {
    if (seen.has(item.id)) report(file, `${pointer}/${i}/id`, 'duplicate-id', `id ${item.id} is used twice`)
    seen.add(item.id)
  })
}

// An answer that is an index must point at one of its question's options.
function checkAnswers(questions: Question[], pointer: string, file: string, report: Report): void {
  questions.forEach((q, i) => {
    const out = (n: number, what: string) =>
      report(file, `${pointer}/${i}/answer`, 'answer-range', `answer ${String(q.answer)} is past the last of ${n} ${what}`)
    if (q.kind === 'multiple-choice' && q.answer >= q.choices.length) out(q.choices.length, 'choices')
    if (q.kind === 'spot-the-mistake' && q.answer >= q.lines.length) out(q.lines.length, 'lines')
  })
}

// A needs link must name a course and an episode in it. A single course
// package can only check links into itself; a campus checks every link.
function checkNeeds(
  from: CourseInfo[],
  courses: Map<string, CourseInfo | undefined>,
  report: Report,
  campusWide: boolean,
): void {
  for (const info of from) {
    for (const n of info.needs) {
      if (!courses.has(n.course)) {
        if (campusWide) report(n.file, n.pointer, 'unknown-needs', `no course ${n.course} in this campus`)
        continue
      }
      const target = courses.get(n.course)
      if (target && !target.episodes.has(n.episode)) {
        report(n.file, n.pointer, 'unknown-needs', `course ${n.course} has no episode ${n.episode}`)
      }
    }
  }
}

// Prerequisites name other courses of the campus by slug. A self reference
// is its own error and is left out of the cycle search, as is a slug that
// names no course. A course whose course.json is unusable is kept as
// undefined in the map, so a prerequisite into it goes unchecked. A single
// course package can only check for a self reference.
function checkPrerequisites(
  from: { info: CourseInfo; folder: string }[],
  courses: Map<string, CourseInfo | undefined>,
  report: Report,
  campusWide: boolean,
): void {
  const edges = new Map<string, string[]>()
  const fileOf = new Map<string, string>()
  for (const { info, folder } of from) {
    const slug = info.course.slug
    fileOf.set(slug, folder === '' ? 'course.json' : `${folder}/course.json`)
    const out: string[] = []
    info.course.prerequisites.forEach((p, i) => {
      const at = `/prerequisites/${i}`
      if (p === slug) report(fileOf.get(slug)!, at, 'self-prerequisite', `course ${slug} lists itself as a prerequisite`)
      else if (!courses.has(p)) {
        if (campusWide) report(fileOf.get(slug)!, at, 'unknown-prerequisite', `no course ${p} in this campus`)
      } else out.push(p)
    })
    edges.set(slug, out)
  }

  // Depth first search in slug order; reaching a course already on the
  // current path closes a loop, reported on the edge that closed it.
  const done = new Set<string>()
  const path: string[] = []
  const visit = (slug: string): void => {
    path.push(slug)
    for (const next of edges.get(slug) ?? []) {
      const at = path.indexOf(next)
      if (at >= 0) {
        const ring = [...path.slice(at), next].join(' -> ')
        const index = from.find((f) => f.info.course.slug === slug)!.info.course.prerequisites.indexOf(next)
        report(fileOf.get(slug)!, `/prerequisites/${index}`, 'prerequisite-cycle', `prerequisites loop: ${ring}`)
      } else if (!done.has(next) && edges.has(next)) {
        visit(next)
      }
    }
    path.pop()
    done.add(slug)
  }
  for (const slug of [...edges.keys()].sort()) if (!done.has(slug)) visit(slug)
}

// A still figure may be at most this big (docs/specs/figures.md).
const MAX_FIGURE_BYTES = 512 * 1024

// The still figure files of one episode. Each file is read and checked
// once, however many passages name it; a missing file, a link, a folder or a
// file reached through a link out of the course is reported on every passage
// that names it.
type FigureFiles = (name: string, file: string, pointer: string) => void

function figureFiles(courseDir: string, epDir: string, prefix: string, owner: string, report: Report): FigureFiles {
  const checked = new Set<string>()
  let course: string | undefined
  return (name, file, pointer) => {
    const path = join(epDir, 'figures', name)
    let stat
    try {
      stat = lstatSync(path)
    } catch {
      report(file, pointer, 'figure-file', `${owner} has no figures/${name}`)
      return
    }
    if (!stat.isFile()) {
      report(file, pointer, 'figure-file', `figures/${name} is a link or a folder, not a file`)
      return
    }
    // A linked figures or episode folder could lead anywhere; the file's real
    // place must be inside the course's real folder.
    course ??= realpathSync(courseDir)
    if (!realpathSync(path).startsWith(course + sep)) {
      report(file, pointer, 'figure-file', `figures/${name} lies outside the course folder, through a link`)
      return
    }
    if (checked.has(name)) return
    checked.add(name)
    const svgFile = `${prefix}figures/${name}`
    if (stat.size > MAX_FIGURE_BYTES) {
      const kib = Math.ceil(stat.size / 1024)
      report(svgFile, '', 'figure-file', `is ${kib} KiB; a figure may be at most ${MAX_FIGURE_BYTES / 1024} KiB`)
      return
    }
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
    } catch {
      report(svgFile, '', 'figure-file', 'is not UTF 8 text')
      return
    }
    for (const p of checkSvg(text)) report(svgFile, '', p.rule, p.message)
    for (const m of text.matchAll(/<(title|desc)\b[^>]*>([^]*?)<\/\1>/g)) {
      if (REVIEWER_NOTE.test(m[2]!)) report(svgFile, '', 'reviewer-note', `the ${m[1]} holds a note to the reviewer: ${REVIEWER_NOTE_TEXT}`)
    }
  }
}

// The captions and poster of an episode's video (docs/specs/episode-video.md).
// Both must be regular files in the episode folder, found by their exact
// name. Two checks keep a link from leading out: the walk below refuses a
// link at any name from the episode folder down to the file, and the file's
// real path must lie inside the course's real folder, which catches a linked
// episode or episodes folder that the walk starts beyond. The captions must
// be WebVTT. The MP4 is not checked: it lives outside git.
function checkVideo(video: Video, courseDir: string, epDir: string, slug: string, file: string, report: Report): void {
  const code = (e: unknown) => (e as NodeJS.ErrnoException).code ?? 'an unknown error'
  // A missing name is "does not exist"; anything else (such as a folder that
  // can be listed but not searched) is reported with its code.
  const unread = (e: unknown) => (code(e) === 'ENOENT' ? 'does not exist' : `cannot be read (${code(e)})`)
  const find = (field: 'captions' | 'poster'): string | undefined => {
    const name = video[field]
    const bad = (why: string) => {
      report(file, `/video/${field}`, 'video-file', `episode ${slug} video ${field} ${name} ${why}`)
      return undefined
    }
    // Walk the path one name at a time. readdirSync lists exact names, so a
    // wrong case fails on every disk, not only on a case sensitive one.
    let path = epDir
    const parts = name.split('/')
    for (const [i, part] of parts.entries()) {
      try {
        if (!readdirSync(path).includes(part)) return bad('does not exist')
        path = join(path, part)
        const stat = lstatSync(path)
        if (stat.isSymbolicLink()) return bad('goes through a link, which is not allowed')
        const last = i === parts.length - 1
        if (last && !stat.isFile()) return bad(stat.isDirectory() ? 'is a folder, not a file' : 'is not a file')
        if (!last && !stat.isDirectory()) return bad(`${parts[i]} is a file, not a folder`)
      } catch (e) {
        return bad(unread(e))
      }
    }
    try {
      if (!realpathSync(path).startsWith(realpathSync(courseDir) + sep)) {
        return bad('lies outside the course folder, through a link')
      }
    } catch (e) {
      // Reached only if the file vanished or changed between the walk and
      // here (a race); it fails closed, with the walk's own wording.
      return bad(unread(e))
    }
    return path
  }
  const captions = find('captions')
  find('poster')
  if (captions === undefined) return
  const bad = (message: string) => report(file, '/video/captions', 'video-captions', `episode ${slug} video captions ${video.captions} ${message}`)
  let bytes: Buffer
  try {
    bytes = readFileSync(captions)
  } catch (e) {
    bad(`cannot be read (${code(e)})`)
    return
  }
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    bad('are not UTF 8 text, so not WebVTT')
    return
  }
  // The decoder drops one leading byte order mark; WebVTT allows exactly one.
  if (!/^WEBVTT(?:[ \t\r\n]|$)/.test(text)) {
    bad('are not WebVTT: the file must start with WEBVTT followed by the end of the file, a space, a tab or a line break')
    return
  }
  // The player shows each cue as written, so a cue holds no notes markup.
  // A cue may start with a dash or a greater than sign, as a change of
  // speaker does, so only bold, inline code and marks are looked for. The
  // cues are read the way the app's reader does (./captions.ts).
  for (const cue of captionCues(text)) {
    const markup = inlineMarkupIn(cue.text)
    if (markup !== undefined) report(file, '/video/captions', 'plain-prose', `episode ${slug} video captions ${video.captions} line ${cue.line} holds ${markup}, and a cue is shown as written`) // rule: plain-prose-captions
  }
}

// One piece of text in a file, with its pointer.
type TextAt = { pointer: string; text: string }

// The notes text of a lecture (README, "Notes text"), grouped by beat: a
// beat keeps at most one takeaway.
function lectureNotes(lecture: Lecture): TextAt[][] {
  const n = lecture.notes
  const cited = (pointer: string, steps: { text: string }[]) => steps.map((s, i) => ({ pointer: `${pointer}/${i}/text`, text: s.text }))
  const ex = n.whatThisReallyIs.workedExample
  return [
    [{ pointer: '/notes/coldOpen/text', text: n.coldOpen.text }],
    [{ pointer: '/notes/theTrick/text', text: n.theTrick.text }],
    [
      ...cited('/notes/whatThisReallyIs/steps', n.whatThisReallyIs.steps),
      { pointer: '/notes/whatThisReallyIs/workedExample/problem', text: ex.problem },
      ...cited('/notes/whatThisReallyIs/workedExample/steps', ex.steps),
      { pointer: '/notes/whatThisReallyIs/workedExample/answer', text: ex.answer },
    ],
    [{ pointer: '/notes/theCatch/text', text: n.theCatch.text }],
    [{ pointer: '/notes/next/text', text: n.next.text }],
  ]
}

// The notes text of a cheat sheet, grouped by block.
function handoutNotes(handout: Handout): TextAt[][] {
  return [
    [{ pointer: '/kitchenPicture/text', text: handout.kitchenPicture.text }],
    handout.mechanism.steps.map((s, i) => ({ pointer: `/mechanism/steps/${i}/text`, text: s.text })),
    [{ pointer: '/theCatch/text', text: handout.theCatch.text }],
  ]
}

// The text of a lecture that takes no markup: the summary, the story, and
// the words of the practice check. A question's code, and the output a
// predict-output question asks for, are not prose and are left alone.
function lecturePlain(lecture: Lecture): TextAt[] {
  const out: TextAt[] = [{ pointer: '/summary', text: lecture.summary }]
  for (const [beat, scenes] of Object.entries(lecture.story)) scenes.forEach((s, i) => out.push({ pointer: `/story/${beat}/${i}/text`, text: s.text })) // rule: plain-prose-story
  lecture.practiceCheck.forEach((q, i) => {
    const at = `/practiceCheck/${i}`
    out.push({ pointer: `${at}/prompt`, text: q.prompt }) // rule: plain-prose-question-prompt
    const words = q.kind === 'multiple-choice' ? (['choices', q.choices] as const) : q.kind === 'spot-the-mistake' ? (['lines', q.lines] as const) : q.kind === 'order' ? (['answer', q.answer] as const) : undefined
    words?.[1].forEach((text, j) => out.push({ pointer: `${at}/${words[0]}/${j}`, text })) // rule: plain-prose-question-words
  })
  return out
}

// Notes text is inside the subset (each parser rule under its own name); a
// term is marked once in a file, where it is first defined; a group (a beat
// of a lecture, a block of a cheat sheet) keeps at most one takeaway.
function checkNotesText(groups: TextAt[][], file: string, report: Report): void {
  const terms = new Map<string, string>()
  for (const group of groups) {
    let takeaway: string | undefined
    for (const { pointer, text } of group) {
      const { blocks, problems } = parseNotes(text)
      for (const p of problems) report(file, pointer, p.rule, p.message)
      for (const mark of marksIn(blocks)) {
        if (mark.name === 'term') {
          const key = mark.text.trim().replace(/\s+/g, ' ').toLowerCase()
          const first = terms.get(key)
          if (first !== undefined) report(file, pointer, 'notes-term-repeated', `the term ${JSON.stringify(mark.text)} is already marked at ${first}: mark a term once, where it is first defined`) // rule: notes-term-repeated
          else terms.set(key, pointer)
        }
        if (mark.name === 'takeaway') {
          if (takeaway !== undefined) report(file, pointer, 'notes-takeaway', `a second takeaway in one beat or block, after the one at ${takeaway}: keep one line`) // rule: notes-takeaway
          else takeaway = pointer
        }
      }
    }
  }
}

// The courses whose notes may stay plain however long they are: the
// fixtures only, by slug. Every other course, future ones included, is
// checked by notes-unformatted.
const UNFORMATTED_OK: ReadonlySet<string> = new Set(['sample', 'example-course'])

// Long notes are formatted (README, "Notes text"). Once the notes text of a
// file, every text of every group, totals at least FORMATTED_FLOOR
// characters, it holds at least one mark, and a lecture also at least one
// bullet list, numbered list or block quote. Bold and inline code do not
// count. Read from the parsed blocks, never from the raw text; reported
// once for the file, at pointer.
const FORMATTED_FLOOR = 1500
function checkFormatted(groups: TextAt[][], needsShape: boolean, file: string, pointer: string, report: Report): void {
  const texts = groups.flat().map((t) => t.text)
  const length = texts.reduce((sum, text) => sum + [...text].length, 0)
  if (length < FORMATTED_FLOOR) return
  let marked = false
  let shaped = false
  for (const text of texts) {
    const { blocks } = parseNotes(text)
    if (marksIn(blocks).length > 0) marked = true
    if (blocks.some((b) => b.kind === 'bullets' || b.kind === 'numbers' || b.kind === 'quote')) shaped = true
  }
  const missing = [marked ? undefined : 'no mark', !needsShape || shaped ? undefined : 'no list or quote'].filter((m) => m !== undefined)
  if (missing.length === 0) return
  const needs = needsShape ? 'at least one mark and one bullet list, numbered list or block quote' : 'at least one mark'
  report(file, pointer, 'notes-unformatted', `the notes text runs to ${length} characters with ${missing.join(' and ')}: from ${FORMATTED_FLOOR} characters it needs ${needs}`) // rule: notes-unformatted
}

// The summary, the story, the practice check, and a figure's alt text and
// caption are shown as written, so notes markup in them would reach the
// learner as stray signs. Cards are shown as written too, but are not
// checked: a card may hold such signs on purpose, as code.
function checkPlain(texts: TextAt[], file: string, report: Report): void {
  for (const { pointer, text } of texts) {
    const markup = markupIn(text)
    if (markup !== undefined) report(file, pointer, 'plain-prose', `holds ${markup}, and this text is shown as written: only the notes and the cheat sheet take markup`) // rule: plain-prose
  }
}

// Every "figure" in a lecture, handout or deck, with its pointer.
function figuresIn(node: unknown, pointer: string, out: { pointer: string; figure: Figure }[] = []) {
  if (Array.isArray(node)) node.forEach((child, i) => figuresIn(child, `${pointer}/${i}`, out))
  else if (typeof node === 'object' && node !== null) {
    for (const [key, value] of Object.entries(node)) {
      const at = `${pointer}/${escapePointer(key)}`
      if (key === 'figure') out.push({ pointer: at, figure: value as Figure })
      else figuresIn(value, at, out)
    }
  }
  return out
}

// A dash glyph, by the prose rule: hyphen, non breaking hyphen, figure,
// en and em dash, horizontal bar, minus sign, small and full width hyphens.
const DASHES = /[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/
const hex = (c: string) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`

/** Why a piece of figure text breaks the prose rule, if it does. */
function proseProblem(text: string): string | undefined {
  const odd = /[^\x20-\x7e]/u.exec(text)
  if (odd) return DASHES.test(odd[0]) ? `has a dash glyph ${hex(odd[0])}` : `is not printable ASCII: ${hex(odd[0])}`
  if (text.includes('--')) return 'has a double hyphen'
  const joined = /[A-Za-z]+(?:-[A-Za-z]+)+/.exec(text)
  if (joined) return `has a hyphen joining two words: ${joined[0]}`
  return undefined
}

// A note to the reviewer must never reach a learner (docs/specs/figures.md,
// rule reviewer-note). The pattern is kept this narrow on purpose: the phrase
// "for the check" in any case, which also catches "[for the check]" and
// "are marked for the check". Brackets and the word "check" alone stay legal.
const REVIEWER_NOTE = /for the check/i
const REVIEWER_NOTE_TEXT = '"for the check"'

/** Report every string, under any key, that holds a reviewer note. */
function checkNotes(node: unknown, pointer: string, file: string, report: Report): void {
  if (typeof node === 'string') {
    if (REVIEWER_NOTE.test(node)) report(file, pointer, 'reviewer-note', `holds a note to the reviewer: ${REVIEWER_NOTE_TEXT}`)
  } else if (Array.isArray(node)) {
    node.forEach((v, i) => checkNotes(v, `${pointer}/${i}`, file, report))
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) checkNotes(v, `${pointer}/${escapePointer(k)}`, file, report)
  }
}

function checkFigures(doc: Lecture | Handout | Deck, file: string, files: FigureFiles, report: Report): void {
  for (const { pointer, figure } of figuresIn(doc, '')) {
    const texts: [string, string | undefined][] = [
      ['/alt', figure.alt],
      ['/caption', figure.caption],
    ]
    switch (figure.kind) {
      case 'vectorPlot':
        texts.push(['/axes/x/label', figure.axes.x.label], ['/axes/y/label', figure.axes.y.label])
        figure.vectors.forEach((v, i) => texts.push([`/vectors/${i}/label`, v.label]))
        break
      case 'functionPlot':
        texts.push(['/axes/x/label', figure.axes.x.label], ['/axes/y/label', figure.axes.y.label])
        figure.functions.forEach((f, i) => texts.push([`/functions/${i}/label`, f.label]))
        figure.points?.forEach((p, i) => texts.push([`/points/${i}/label`, p.label]))
        break
      case 'still':
        break
      default: {
        const _exhaustive: never = figure
        void _exhaustive
      }
    }
    for (const [at, text] of texts) {
      const problem = text === undefined ? undefined : proseProblem(text)
      if (problem) report(file, `${pointer}${at}`, 'figure-prose', problem)
    }
    const shown: TextAt[] = [{ pointer: `${pointer}/alt`, text: figure.alt }]
    if (figure.caption !== undefined) shown.push({ pointer: `${pointer}/caption`, text: figure.caption })
    checkPlain(shown, file, report) // rule: plain-prose-figures
    switch (figure.kind) {
      case 'still':
        files(figure.file, file, `${pointer}/file`)
        break
      case 'vectorPlot':
        checkPlot(figure, pointer, file, report)
        break
      case 'functionPlot':
        checkFunctionPlot(figure, pointer, file, report)
        break
      default: {
        const _exhaustive: never = figure
        void _exhaustive
      }
    }
  }
}

function formatAxisNumber(n: number): string {
  const r = Math.round(n * 1e12) / 1e12
  return String(r === 0 ? 0 : r)
}

function checkAxis(axis: FunctionAxis, at: string, bad: (at: string, message: string) => void): boolean {
  let ok = true
  if (!(axis.min < axis.max)) {
    // The grid checks need a range: with none, they would only repeat this error.
    bad(at, `min ${formatAxisNumber(axis.min)} is not below max ${formatAxisNumber(axis.max)}`)
    return false
  }
  const span = axis.max - axis.min
  const spaces = Math.round((span / axis.grid) * 1000) / 1000
  if (spaces > 40) bad(`${at}/grid`, `gives ${spaces} grid spaces; at most 40`) // rule: figure-plot-axis-grid
  const firstGrid = Math.ceil(axis.min / axis.grid - 1e-9) * axis.grid
  if (firstGrid > axis.max + 1e-9) {
    bad(`${at}/grid`, `grid ${formatAxisNumber(axis.grid)} has no value inside the range`) // rule: figure-plot-axis-grid-in-range
    ok = false
  }
  return ok
}

// The numbers of a function plot make sense (docs/specs/figures.md).
function checkFunctionPlot(plot: FunctionPlot, pointer: string, file: string, report: Report): void {
  const bad = (at: string, message: string) => report(file, `${pointer}${at}`, 'figure-plot', message)
  const { x, y } = plot.axes
  let ranges = true
  if (!checkAxis(x, '/axes/x', bad)) ranges = false
  if (!checkAxis(y, '/axes/y', bad)) ranges = false

  const ids = new Set<string>()
  const evaluators = new Map<string, (xv: number) => number>()
  plot.functions.forEach((fn, i) => {
    if (ids.has(fn.id)) {
      report(file, `${pointer}/functions/${i}/id`, 'duplicate-id', `function id ${fn.id} is used twice`)
    }
    ids.add(fn.id)
    const parsed = parseExpr(fn.expr)
    if (!parsed.ok) {
      report(
        file,
        `${pointer}/functions/${i}/expr`,
        'figure-expression',
        `expression is invalid at position ${parsed.position}: ${parsed.message}`,
      ) // rule: figure-expression
      return
    }
    evaluators.set(fn.id, parsed.evaluate)
    if (!ranges) return
    const yMin = y.min
    const yMax = y.max
    let visible = false
    for (let s = 0; s <= 200; s++) {
      const xv = x.min + ((x.max - x.min) * s) / 200
      const yv = parsed.evaluate(xv)
      if (Number.isFinite(yv) && yv >= yMin && yv <= yMax) {
        visible = true
        break
      }
    }
    if (!visible) bad(`/functions/${i}`, 'has no values inside the y range') // rule: figure-plot-visibility
  })

  const labels = new Map<string, number>()
  plot.points?.forEach((pt, i) => {
    if (!ids.has(pt.on)) {
      report(file, `${pointer}/points/${i}/on`, 'unknown-function', `the plot has no function ${pt.on}`) // rule: unknown-function
    }
    const first = labels.get(pt.label)
    if (first !== undefined) bad(`/points/${i}`, `label ${pt.label} is used twice`)
    else labels.set(pt.label, i)
    if (!ranges) return
    if (pt.x < x.min || pt.x > x.max) {
      bad(`/points/${i}`, `x ${pt.x} is outside the x range`)
      return
    }
    const evaluate = evaluators.get(pt.on)
    if (evaluate === undefined) return
    const yv = evaluate(pt.x)
    if (!Number.isFinite(yv)) bad(`/points/${i}`, `the function is not defined at x ${pt.x}`)
    else if (yv < y.min || yv > y.max) bad(`/points/${i}`, `y ${formatAxisNumber(yv)} is outside the y range`)
  })
}

// The numbers of a vector plot make sense (docs/specs/figures.md).
function checkPlot(plot: VectorPlot, pointer: string, file: string, report: Report): void {
  const bad = (at: string, message: string) => report(file, `${pointer}${at}`, 'figure-plot', message)
  const { x, y, grid } = plot.axes
  let ranges = true
  for (const [name, axis] of [['x', x], ['y', y]] as const) {
    if (!(axis.min < axis.max)) {
      bad(`/axes/${name}`, `min ${axis.min} is not below max ${axis.max}`)
      ranges = false
    } else if (axis.min > 0 || axis.max < 0) {
      bad(`/axes/${name}`, `the range ${axis.min} to ${axis.max} must hold 0, where every arrow starts`)
    }
    if (plot.snap) {
      for (const end of ['min', 'max'] as const) {
        if (!Number.isInteger(axis[end])) bad(`/axes/${name}/${end}`, `with snap, ${end} must be a whole number`)
      }
    }
  }
  if (ranges) {
    const spanX = x.max - x.min
    const spanY = y.max - y.min
    const [longer, span] = spanX >= spanY ? ['x', spanX] : ['y', spanY]
    const spaces = Math.round((span / grid) * 1000) / 1000
    if (spaces > 40) bad('/axes/grid', `gives ${spaces} grid spaces across the ${longer} axis; at most 40`)
    if (Math.max(spanX, spanY) > 3 * Math.min(spanX, spanY)) bad('/axes', 'one axis is more than three times as long as the other')
  }

  const ids = new Set<string>()
  plot.vectors.forEach((v, i) => {
    if (ids.has(v.id)) report(file, `${pointer}/vectors/${i}/id`, 'duplicate-id', `vector id ${v.id} is used twice`)
    ids.add(v.id)
    if (ranges && (v.x < x.min || v.x > x.max || v.y < y.min || v.y > y.max)) bad(`/vectors/${i}`, `tip (${v.x}, ${v.y}) is outside the plot`)
    if (plot.snap) {
      for (const c of ['x', 'y'] as const) {
        if (!Number.isInteger(v[c])) bad(`/vectors/${i}/${c}`, `with snap, ${c} must be a whole number`)
      }
    }
  })

  const known = (id: string, at: string) => {
    if (!ids.has(id)) report(file, `${pointer}${at}`, 'unknown-vector', `the plot has no vector ${id}`)
  }
  const pair = (between: [string, string], at: string) => {
    between.forEach((id, j) => known(id, `${at}/${j}`))
    if (between[0] === between[1]) bad(at, `names ${between[0]} twice; it needs two different vectors`)
  }
  // The same readout or arc twice says nothing new; a pair is the same either way round.
  const once = (seen: Map<string, number>, key: string, at: string, what: string, i: number) => {
    const first = seen.get(key)
    if (first !== undefined) bad(at, `is the same ${what} as ${what}s/${first}`)
    else seen.set(key, i)
  }
  const both = (between: [string, string]) => [...between].sort().join(' ')
  const readouts = new Map<string, number>()
  plot.readouts?.forEach((r, i) => {
    if (r.kind === 'length') known(r.of, `/readouts/${i}/of`)
    else pair(r.between, `/readouts/${i}/between`)
    once(readouts, r.kind === 'length' ? `length ${r.of}` : `${r.kind} ${both(r.between)}`, `/readouts/${i}`, 'readout', i)
  })
  const arcs = new Map<string, number>()
  plot.arcs?.forEach((a, i) => {
    pair(a.between, `/arcs/${i}/between`)
    once(arcs, both(a.between), `/arcs/${i}`, 'arc', i)
  })
}

function escapePointer(key: string): string {
  return key.replaceAll('~', '~0').replaceAll('/', '~1')
}
