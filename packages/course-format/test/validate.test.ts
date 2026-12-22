import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage, type Rule } from '../src/index.ts'
import { checkSchema } from '../src/schemas.ts'
import {
  COURSE,
  EP1,
  EP2,
  EXAMPLE,
  FINAL_TEST,
  SEASON_TEST,
  copyExample,
  editJson,
  moveEpisode2ToSeason2,
  removeCopies,
} from './helpers.ts'

afterEach(removeCopies)

type Expected = { rule: Rule; file: string; pointer: string; message: string }

// The broken copy must report exactly this one error, so each case proves
// the rule fires and that breaking it trips no other rule.
function expectOnly(root: string, e: Expected): void {
  expect(validatePackage(root)).toEqual([
    {
      rule: e.rule,
      file: e.file,
      pointer: e.pointer,
      message: expect.stringContaining(e.message),
    },
  ])
}

// A valid test for a season-2 that holds episode-2, for mutations that add it.
function writeSeason2Test(root: string): void {
  mkdirSync(join(root, `${COURSE}/seasons/season-2`))
  writeFileSync(
    join(root, `${COURSE}/seasons/season-2/test.json`),
    JSON.stringify({
      questions: [{ id: 'question-1', kind: 'number', prompt: 'Example number question?', answer: 1, tolerance: 0, episode: 'episode-2', fact: 'fact-1' }],
    }),
  )
}

// A second course in the same school as the example's course, a copy of it
// under another folder and slug, with no prerequisites of its own.
function addSecondCourse(root: string, slug = 'second-course'): void {
  cpSync(join(root, COURSE), join(root, slug), { recursive: true })
  editJson(root, `${slug}/course.json`, (d) => (d.slug = slug))
  editJson(root, 'campus.json', (d) => d.schools[0].courses.push(slug))
}

describe('the minimal example', () => {
  test('validates with zero errors as a campus folder', () => {
    expect(validatePackage(EXAMPLE)).toEqual([])
  })

  test('validates with zero errors as a single course package', () => {
    expect(validatePackage(join(EXAMPLE, COURSE))).toEqual([])
  })
})

describe('slots and prerequisites that are fine', () => {
  test('schools on neighbouring and negative slots validate', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => {
      d.schools[0].slot = { i: -1, j: 0 }
      d.schools.push({ slug: 'east-school', title: 'East School', slot: { i: 0, j: -1 }, courses: [] })
      d.schools.push({ slug: 'south-school', title: 'South School', slot: { i: 0, j: 1 }, courses: [] })
      d.schools.push({ slug: 'far-school', title: 'Far School', slot: { i: -7, j: 12 }, courses: [] })
    })
    expect(validatePackage(root)).toEqual([])
  })

  // AC7: a school added to campus.json validates with no other change.
  test('a school added to campus.json validates', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => d.schools.push({ slug: 'new-school', title: 'New School', slot: { i: -1, j: -1 }, courses: [] }))
    expect(validatePackage(root)).toEqual([])
  })

  // LLS-163 B0: `hidden` is optional on a school; it changes nothing about validation.
  test('a hidden school validates', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => (d.schools[0].hidden = true))
    expect(validatePackage(root)).toEqual([])
  })

  test('hidden false validates', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => (d.schools[0].hidden = false))
    expect(validatePackage(root)).toEqual([])
  })

  test.each([['yes'], [1], [null]])('hidden %j is refused by the schema', (value) => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => (d.schools[0].hidden = value))
    const errors = validatePackage(root)
    expect(errors).toEqual([
      { rule: 'schema', file: 'campus.json', pointer: '/schools/0/hidden', message: expect.stringContaining('boolean') },
    ])
  })

  test('a hidden school with a broken course is still reported as before', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => (d.schools[0].hidden = true))
    editJson(root, `${COURSE}/course.json`, (d) => (d.slug = 'renamed-course'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'folder-slug', file: `${COURSE}/course.json`, pointer: '/slug' }),
    ])
  })

  test('a hidden school with no slot is still reported as before', () => {
    const root = copyExample()
    editJson(root, 'campus.json', (d) => {
      d.schools[0].hidden = true
      delete d.schools[0].slot
    })
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'campus-slot', file: 'campus.json', pointer: '/schools/0' }),
    ])
  })

  test('a course may have a prerequisite that has none, and two courses may share one', () => {
    const root = copyExample()
    addSecondCourse(root)
    addSecondCourse(root, 'third-course')
    editJson(root, 'second-course/course.json', (d) => (d.prerequisites = ['example-course']))
    editJson(root, 'third-course/course.json', (d) => (d.prerequisites = ['example-course', 'second-course']))
    expect(validatePackage(root)).toEqual([])
  })

  test('a single course package checks no prerequisite against a campus it cannot see', () => {
    const root = copyExample()
    editJson(root, `${COURSE}/course.json`, (d) => (d.prerequisites = ['elsewhere']))
    expect(validatePackage(join(root, COURSE))).toEqual([])
  })

  test('a single course package still rejects a self prerequisite', () => {
    const root = copyExample()
    editJson(root, `${COURSE}/course.json`, (d) => (d.prerequisites = ['example-course']))
    expect(validatePackage(join(root, COURSE))).toMatchObject([{ rule: 'self-prerequisite' }])
  })
})

type Case = { name: string; edit: (root: string) => void } & Expected

const crossFileCases: Case[] = [
  // formatVersion is supported (1)
  {
    name: 'course.json formatVersion must be supported',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.formatVersion = 2)),
    rule: 'format-version',
    file: `${COURSE}/course.json`,
    pointer: '/formatVersion',
    message: 'unsupported formatVersion 2',
  },
  {
    name: 'campus.json formatVersion must be supported',
    edit: (r) => editJson(r, 'campus.json', (d) => (d.formatVersion = 0)),
    rule: 'format-version',
    file: 'campus.json',
    pointer: '/formatVersion',
    message: 'unsupported formatVersion 0',
  },
  {
    name: 'formatVersion must be a number, not a string',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.formatVersion = '1')),
    rule: 'format-version',
    file: `${COURSE}/course.json`,
    pointer: '/formatVersion',
    message: 'unsupported formatVersion "1"',
  },

  // every fact id cited exists in that episode's ticket
  {
    name: 'a lecture note cites a fact missing from the ticket',
    edit: (r) => editJson(r, `${EP1}/lecture.json`, (d) => (d.notes.theCatch.facts = ['fact-9'])),
    rule: 'unknown-fact',
    file: `${EP1}/lecture.json`,
    pointer: '/notes/theCatch/facts/0',
    message: 'fact-9',
  },
  {
    name: 'a story scene cites a fact from another episode only',
    edit: (r) => editJson(r, `${EP2}/lecture.json`, (d) => (d.story.coldOpen[0].facts = ['fact-3'])),
    rule: 'unknown-fact',
    file: `${EP2}/lecture.json`,
    pointer: '/story/coldOpen/0/facts/0',
    message: 'fact-3',
  },
  {
    name: 'a practice check question rests on a missing fact',
    edit: (r) => editJson(r, `${EP1}/lecture.json`, (d) => (d.practiceCheck[1].fact = 'fact-9')),
    rule: 'unknown-fact',
    file: `${EP1}/lecture.json`,
    pointer: '/practiceCheck/1/fact',
    message: 'fact-9',
  },
  {
    name: 'a handout block cites a missing fact',
    edit: (r) => editJson(r, `${EP2}/handout.json`, (d) => (d.mechanism.steps[0].facts = ['fact-1', 'fact-7'])),
    rule: 'unknown-fact',
    file: `${EP2}/handout.json`,
    pointer: '/mechanism/steps/0/facts/1',
    message: 'fact-7',
  },
  {
    name: 'a flash card cites a missing fact',
    edit: (r) => editJson(r, `${EP1}/deck.json`, (d) => (d.cards[2].facts = ['fact-8'])),
    rule: 'unknown-fact',
    file: `${EP1}/deck.json`,
    pointer: '/cards/2/facts/0',
    message: 'fact-8',
  },

  // every question's episode exists and its fact id is in that episode's ticket
  {
    name: 'a test question names an episode the course does not have',
    edit: (r) => editJson(r, SEASON_TEST, (d) => (d.questions[0].episode = 'episode-9')),
    rule: 'unknown-episode',
    file: SEASON_TEST,
    pointer: '/questions/0/episode',
    message: 'episode-9',
  },
  {
    name: 'a season test question names an episode from another season',
    edit: (r) => {
      moveEpisode2ToSeason2(r)
      writeSeason2Test(r)
    },
    rule: 'unknown-episode',
    file: SEASON_TEST,
    pointer: '/questions/2/episode',
    message: 'not in season season-1',
  },
  {
    name: "a final test question rests on a fact outside its episode's ticket",
    edit: (r) => editJson(r, FINAL_TEST, (d) => (d.questions[0].fact = 'fact-3')),
    rule: 'unknown-fact',
    file: FINAL_TEST,
    pointer: '/questions/0/fact',
    message: 'fact-3',
  },

  // every source id a fact cites exists in the episode's sources
  {
    name: "a ticket fact cites a source from another episode's list only",
    edit: (r) => editJson(r, `${EP2}/ticket.json`, (d) => (d.facts[1].sources = ['source-2'])),
    rule: 'unknown-source',
    file: `${EP2}/ticket.json`,
    pointer: '/facts/1/sources/0',
    message: 'source-2',
  },

  // slugs and ids unique within their scope
  {
    name: 'two schools share a slug',
    edit: (r) =>
      editJson(r, 'campus.json', (d) =>
        d.schools.push({ slug: 'example-school', title: 'Example School 2', slot: { i: 5, j: 5 }, courses: [] }),
      ),
    rule: 'duplicate-slug',
    file: 'campus.json',
    pointer: '/schools/1/slug',
    message: 'example-school',
  },
  {
    name: 'a course is listed by two schools',
    edit: (r) =>
      editJson(r, 'campus.json', (d) =>
        d.schools.push({ slug: 'other-school', title: 'Other School', slot: { i: 5, j: 5 }, courses: ['example-course'] }),
      ),
    rule: 'duplicate-slug',
    file: 'campus.json',
    pointer: '/schools/1/courses/0',
    message: 'example-course',
  },
  {
    name: 'two seasons share a slug',
    edit: (r) => moveEpisode2ToSeason2(r, 'season-1'),
    rule: 'duplicate-slug',
    file: `${COURSE}/course.json`,
    pointer: '/seasons/1/slug',
    message: 'season-1',
  },
  {
    name: 'an episode slug appears twice in the course',
    edit: (r) => {
      editJson(r, `${COURSE}/course.json`, (d) => {
        d.seasons[0].episodes.push(structuredClone(d.seasons[0].episodes[0]))
      })
      editJson(r, `${COURSE}/roadmap.json`, (d) => d.seasons[0].stops.push({ episode: 'episode-1' }))
    },
    rule: 'duplicate-slug',
    file: `${COURSE}/course.json`,
    pointer: '/seasons/0/episodes/2/slug',
    message: 'episode-1',
  },
  {
    name: 'two sources in one episode share an id',
    edit: (r) =>
      editJson(r, `${COURSE}/course.json`, (d) =>
        d.seasons[0].episodes[1].sources.push({ id: 'source-1', title: 'Example duplicate', kind: 'primary-source', citation: 'Placeholder citation' }),
      ),
    rule: 'duplicate-id',
    file: `${COURSE}/course.json`,
    pointer: '/seasons/0/episodes/1/sources/1/id',
    message: 'source-1',
  },
  {
    name: 'two facts in one ticket share an id',
    edit: (r) =>
      editJson(r, `${EP2}/ticket.json`, (d) => d.facts.push({ id: 'fact-1', statement: 'Placeholder fact 3', sources: ['source-1'] })),
    rule: 'duplicate-id',
    file: `${EP2}/ticket.json`,
    pointer: '/facts/2/id',
    message: 'fact-1',
  },
  {
    name: 'two cards in one deck share an id',
    edit: (r) => editJson(r, `${EP1}/deck.json`, (d) => (d.cards[1].id = 'card-1')),
    rule: 'duplicate-id',
    file: `${EP1}/deck.json`,
    pointer: '/cards/1/id',
    message: 'card-1',
  },
  {
    name: 'two practice check questions share an id',
    edit: (r) => editJson(r, `${EP1}/lecture.json`, (d) => (d.practiceCheck[1].id = 'check-1')),
    rule: 'duplicate-id',
    file: `${EP1}/lecture.json`,
    pointer: '/practiceCheck/1/id',
    message: 'check-1',
  },
  {
    name: 'two test questions share an id',
    edit: (r) => editJson(r, SEASON_TEST, (d) => (d.questions[1].id = 'question-1')),
    rule: 'duplicate-id',
    file: SEASON_TEST,
    pointer: '/questions/1/id',
    message: 'question-1',
  },

  // campus.json and the course folders agree
  {
    name: 'campus lists a course with no folder',
    edit: (r) => editJson(r, 'campus.json', (d) => d.schools[0].courses.push('missing-course')),
    rule: 'unknown-course',
    file: 'campus.json',
    pointer: '/schools/0/courses/1',
    message: 'missing-course',
  },
  {
    name: 'course.json names a school campus.json does not have',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.school = 'nowhere-school')),
    rule: 'unknown-school',
    file: `${COURSE}/course.json`,
    pointer: '/school',
    message: 'nowhere-school',
  },
  {
    name: 'no school lists the course',
    edit: (r) => editJson(r, 'campus.json', (d) => (d.schools[0].courses = [])),
    rule: 'unlisted-course',
    file: `${COURSE}/course.json`,
    pointer: '/school',
    message: 'does not list',
  },
  {
    name: 'campus lists the course under a different school than course.json names',
    edit: (r) =>
      editJson(r, 'campus.json', (d) => {
        d.schools[0].courses = []
        d.schools.push({ slug: 'other-school', title: 'Other School', slot: { i: 5, j: 5 }, courses: ['example-course'] })
      }),
    rule: 'school-mismatch',
    file: `${COURSE}/course.json`,
    pointer: '/school',
    message: 'other-school',
  },
  {
    name: 'a course folder name differs from its slug',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.slug = 'renamed-course')),
    rule: 'folder-slug',
    file: `${COURSE}/course.json`,
    pointer: '/slug',
    message: 'renamed-course',
  },
  {
    name: 'one school has a slot and another does not',
    edit: (r) =>
      editJson(r, 'campus.json', (d) => d.schools.push({ slug: 'other-school', title: 'Other School', courses: [] })),
    rule: 'campus-slot',
    file: 'campus.json',
    pointer: '/schools/1',
    message: 'other-school has no slot',
  },
  {
    name: 'the only school has no slot',
    edit: (r) => editJson(r, 'campus.json', (d) => delete d.schools[0].slot),
    rule: 'campus-slot',
    file: 'campus.json',
    pointer: '/schools/0',
    message: 'example-school has no slot',
  },

  // slots are unique and never reserved
  {
    name: 'two schools on one slot',
    edit: (r) =>
      editJson(r, 'campus.json', (d) => {
        d.schools.push({ slug: 'other-school', title: 'Other School', slot: { ...d.schools[0].slot }, courses: [] })
      }),
    rule: 'slot-duplicate',
    file: 'campus.json',
    pointer: '/schools/1/slot',
    message: 'example-school',
  },
  {
    name: 'a school on the hub slot 0,0',
    edit: (r) => editJson(r, 'campus.json', (d) => (d.schools[0].slot = { i: 0, j: 0 })),
    rule: 'slot-reserved',
    file: 'campus.json',
    pointer: '/schools/0/slot',
    message: 'hub',
  },
  {
    name: 'a school on the sports island slot 1,0',
    edit: (r) => editJson(r, 'campus.json', (d) => (d.schools[0].slot = { i: 1, j: 0 })),
    rule: 'slot-reserved',
    file: 'campus.json',
    pointer: '/schools/0/slot',
    message: 'sports',
  },

  // prerequisites resolve and do not loop
  {
    name: 'a prerequisite names a course the campus does not have',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.prerequisites = ['no-such-course'])),
    rule: 'unknown-prerequisite',
    file: `${COURSE}/course.json`,
    pointer: '/prerequisites/0',
    message: 'no-such-course',
  },
  {
    name: 'a course is its own prerequisite',
    edit: (r) => editJson(r, `${COURSE}/course.json`, (d) => (d.prerequisites = ['example-course'])),
    rule: 'self-prerequisite',
    file: `${COURSE}/course.json`,
    pointer: '/prerequisites/0',
    message: 'example-course',
  },
  {
    name: 'two courses are each other prerequisites',
    edit: (r) => {
      addSecondCourse(r)
      editJson(r, `${COURSE}/course.json`, (d) => (d.prerequisites = ['second-course']))
      editJson(r, 'second-course/course.json', (d) => (d.prerequisites = ['example-course']))
    },
    rule: 'prerequisite-cycle',
    file: 'second-course/course.json',
    pointer: '/prerequisites/0',
    message: 'example-course -> second-course -> example-course',
  },
  {
    name: 'three courses prerequisite each other in a ring',
    edit: (r) => {
      addSecondCourse(r)
      addSecondCourse(r, 'third-course')
      editJson(r, `${COURSE}/course.json`, (d) => (d.prerequisites = ['second-course']))
      editJson(r, 'second-course/course.json', (d) => (d.prerequisites = ['third-course']))
      editJson(r, 'third-course/course.json', (d) => (d.prerequisites = ['example-course']))
    },
    rule: 'prerequisite-cycle',
    file: 'third-course/course.json',
    pointer: '/prerequisites/0',
    message: 'example-course -> second-course -> third-course -> example-course',
  },

  // needs links resolve
  {
    name: 'a needs link names an episode the course does not have',
    edit: (r) => editJson(r, `${EP2}/lecture.json`, (d) => (d.needs[0].episode = 'episode-9')),
    rule: 'unknown-needs',
    file: `${EP2}/lecture.json`,
    pointer: '/needs/0',
    message: 'episode-9',
  },
  {
    name: 'a needs link names a course the campus folder does not have',
    edit: (r) => editJson(r, `${EP2}/lecture.json`, (d) => (d.needs[0] = { course: 'math-kitchen', episode: 'episode-1' })),
    rule: 'unknown-needs',
    file: `${EP2}/lecture.json`,
    pointer: '/needs/0',
    message: 'math-kitchen',
  },

  // answers point inside their question
  {
    name: 'a multiple choice answer is past the last choice',
    edit: (r) => editJson(r, `${EP1}/lecture.json`, (d) => (d.practiceCheck[0].answer = 3)),
    rule: 'answer-range',
    file: `${EP1}/lecture.json`,
    pointer: '/practiceCheck/0/answer',
    message: '3 choices',
  },
  {
    name: 'a spot the mistake answer is past the last line',
    edit: (r) => editJson(r, SEASON_TEST, (d) => (d.questions[1].answer = 3)),
    rule: 'answer-range',
    file: SEASON_TEST,
    pointer: '/questions/1/answer',
    message: '3 lines',
  },

  // every season and episode folder belongs to course.json
  {
    name: 'a season folder that course.json does not name',
    edit: (r) => {
      mkdirSync(join(r, `${COURSE}/seasons/season-9`))
      writeFileSync(join(r, `${COURSE}/seasons/season-9/test.json`), '{ "questions": [] }')
    },
    rule: 'orphan-folder',
    file: `${COURSE}/seasons/season-9`,
    pointer: '',
    message: 'season-9',
  },
  {
    name: 'an episode folder that course.json does not name',
    edit: (r) => mkdirSync(join(r, `${COURSE}/episodes/episode-9`)),
    rule: 'orphan-folder',
    file: `${COURSE}/episodes/episode-9`,
    pointer: '',
    message: 'episode-9',
  },

  // a file that is not JSON
  {
    name: 'a file that does not parse',
    edit: (r) => writeFileSync(join(r, `${EP2}/deck.json`), '{ "cards": [ '),
    rule: 'json',
    file: `${EP2}/deck.json`,
    pointer: '',
    message: 'not valid JSON',
  },
]

describe('each cross file rule, broken alone, reports its own error', () => {
  test.each(crossFileCases)('$name', (c) => {
    const root = copyExample()
    c.edit(root)
    expectOnly(root, c)
  })
})

describe('every episode has its four files', () => {
  test.each(['ticket', 'lecture', 'handout', 'deck'])('a missing %s.json is reported', (name) => {
    const root = copyExample()
    rmSync(join(root, `${EP2}/${name}.json`))
    expectOnly(root, {
      rule: 'missing-file',
      file: `${EP2}/${name}.json`,
      pointer: '',
      message: 'episode-2',
    })
  })

  test('a campus folder without campus.json is reported', () => {
    const root = copyExample()
    rmSync(join(root, 'campus.json'))
    expectOnly(root, { rule: 'missing-file', file: 'campus.json', pointer: '', message: 'campus.json' })
  })

  test('a folder that does not exist is reported', () => {
    const root = join(copyExample(), 'no-such-folder')
    expectOnly(root, { rule: 'missing-file', file: '', pointer: '', message: 'cannot read folder' })
  })

  test('folders and files outside the package are ignored', () => {
    const root = copyExample()
    mkdirSync(join(root, 'notes'))
    writeFileSync(join(root, 'notes', 'plan.md'), 'Example plan')
    mkdirSync(join(root, COURSE, 'docs'))
    writeFileSync(join(root, COURSE, 'docs', 'show-guide.md'), 'Example guide')
    expect(validatePackage(root)).toEqual([])
  })

  test('a dangling link in a campus folder is skipped', () => {
    const root = copyExample()
    symlinkSync(join(root, 'no-such-target'), join(root, 'dangling'))
    expect(validatePackage(root)).toEqual([])
  })

  test('a needs link is looked up by course slug, not folder name', () => {
    const root = copyExample()
    renameSync(join(root, COURSE), join(root, 'other-folder'))
    editJson(root, 'campus.json', (d) => (d.schools[0].courses = ['other-folder']))
    expectOnly(root, {
      rule: 'folder-slug',
      file: 'other-folder/course.json',
      pointer: '/slug',
      message: 'differs from its folder name other-folder',
    })
  })

  test('a needs link into a course whose course.json fails its schema goes unchecked', () => {
    const root = copyExample()
    cpSync(join(root, COURSE), join(root, 'other-folder'), { recursive: true })
    editJson(root, 'campus.json', (d) => d.schools[0].courses.push('other-folder'))
    editJson(root, 'other-folder/course.json', (d) => { d.slug = 'other-course'; d.title = '' })
    editJson(root, `${EP1}/lecture.json`, (d) => (d.needs = [{ course: 'other-course', episode: 'episode-1' }]))
    expectOnly(root, { rule: 'schema', file: 'other-folder/course.json', pointer: '/title', message: 'must NOT have fewer than 1 characters' })
  })

  test('two course folders with one slug are reported', () => {
    const root = copyExample()
    cpSync(join(root, COURSE), join(root, 'other-folder'), { recursive: true })
    editJson(root, 'campus.json', (d) => d.schools[0].courses.push('other-folder'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'duplicate-slug', file: 'other-folder/course.json', pointer: '/slug', message: expect.stringContaining('example-course') }),
      expect.objectContaining({ rule: 'folder-slug', file: 'other-folder/course.json', pointer: '/slug' }),
    ])
  })

  test('campus.json may list a course by slug when its folder differs', () => {
    const root = copyExample()
    renameSync(join(root, COURSE), join(root, 'other-folder'))
    expectOnly(root, {
      rule: 'folder-slug',
      file: 'other-folder/course.json',
      pointer: '/slug',
      message: 'differs from its folder name other-folder',
    })
  })

  test('a file that cannot be read is told apart from one that does not parse', () => {
    const root = copyExample()
    rmSync(join(root, `${EP2}/deck.json`))
    mkdirSync(join(root, `${EP2}/deck.json`))
    expectOnly(root, { rule: 'json', file: `${EP2}/deck.json`, pointer: '', message: 'cannot read' })
  })

  test('a missing season test is reported', () => {
    const root = copyExample()
    rmSync(join(root, SEASON_TEST))
    expectOnly(root, { rule: 'missing-test', file: SEASON_TEST, pointer: '', message: 'season season-1 has no test.json' })
  })

  test('a missing final test is reported', () => {
    const root = copyExample()
    rmSync(join(root, FINAL_TEST))
    expectOnly(root, { rule: 'missing-test', file: FINAL_TEST, pointer: '', message: 'the course has no final test.json' })
  })

  test('every season needs its own test, not only the first', () => {
    const root = copyExample()
    moveEpisode2ToSeason2(root)
    editJson(root, SEASON_TEST, (d) => d.questions.pop())
    expectOnly(root, {
      rule: 'missing-test',
      file: `${COURSE}/seasons/season-2/test.json`,
      pointer: '',
      message: 'season season-2 has no test.json',
    })
  })
})

describe('a single course package', () => {
  test('does not check needs links into other courses', () => {
    const root = copyExample()
    editJson(root, `${EP2}/lecture.json`, (d) => (d.needs[0] = { course: 'math-kitchen', episode: 'episode-1' }))
    expect(validatePackage(join(root, COURSE))).toEqual([])
  })

  test('reports files relative to the course folder', () => {
    const root = copyExample()
    editJson(root, `${EP1}/deck.json`, (d) => (d.cards[0].facts = ['fact-9']))
    expect(validatePackage(join(root, COURSE))).toEqual([
      expect.objectContaining({ rule: 'unknown-fact', file: 'episodes/episode-1/deck.json', pointer: '/cards/0/facts/0' }),
    ])
  })
})

type SchemaCase = { file: string; edit: (d: any) => void; pointer: string; property: string }

// One required field removed per schema; the schema must reject it.
const schemaCases: SchemaCase[] = [
  { file: 'campus.json', edit: (d) => delete d.schools[0].title, pointer: '/schools/0', property: 'title' },
  { file: `${COURSE}/course.json`, edit: (d) => delete d.seasons[0].episodes[0].sources, pointer: '/seasons/0/episodes/0', property: 'sources' },
  { file: `${COURSE}/course.json`, edit: (d) => delete d.seasons[0].episodes[0].lesson, pointer: '/seasons/0/episodes/0', property: 'lesson' },
  { file: `${EP1}/ticket.json`, edit: (d) => delete d.facts[0].statement, pointer: '/facts/0', property: 'statement' },
  { file: `${EP1}/lecture.json`, edit: (d) => delete d.story.theCatch, pointer: '/story', property: 'theCatch' },
  { file: `${EP1}/handout.json`, edit: (d) => delete d.kitchenPicture, pointer: '', property: 'kitchenPicture' },
  { file: `${EP1}/deck.json`, edit: (d) => delete d.cards[0].back, pointer: '/cards/0', property: 'back' },
  { file: SEASON_TEST, edit: (d) => delete d.questions[0].episode, pointer: '/questions/0', property: 'episode' },
]

describe('each schema rejects a missing required field', () => {
  test.each(schemaCases)('$file without $property', (c) => {
    const root = copyExample()
    editJson(root, c.file, c.edit)
    expectOnly(root, {
      rule: 'schema',
      file: c.file,
      pointer: c.pointer,
      message: `must have required property '${c.property}'`,
    })
  })
})

type ConstraintCase = { name: string; file: string; edit: (d: any) => void; pointer: string; message: string }

// One constraint broken per row; each must be the only error reported.
const constraintCases: ConstraintCase[] = [
  { name: 'a slot with a fractional i', file: 'campus.json', edit: (d) => (d.schools[0].slot.i = 1.5), pointer: '/schools/0/slot/i', message: 'must be integer' },
  { name: 'a slot with a fractional j', file: 'campus.json', edit: (d) => (d.schools[0].slot.j = 0.5), pointer: '/schools/0/slot/j', message: 'must be integer' },
  { name: 'a slot with an extra key', file: 'campus.json', edit: (d) => (d.schools[0].slot.k = 1), pointer: '/schools/0/slot', message: 'must NOT have additional properties: k' },
  { name: 'a course listing a prerequisite twice', file: `${COURSE}/course.json`, edit: (d) => (d.prerequisites = ['other-course', 'other-course']), pointer: '/prerequisites', message: 'must NOT have duplicate items' },
  { name: 'a prerequisite that is not a slug', file: `${COURSE}/course.json`, edit: (d) => (d.prerequisites = ['Not A Slug']), pointer: '/prerequisites/0', message: 'must match pattern' },
  { name: 'a campus with no schools', file: 'campus.json', edit: (d) => (d.schools = []), pointer: '/schools', message: 'must NOT have fewer than 1 items' },
  { name: 'a course with no seasons', file: `${COURSE}/course.json`, edit: (d) => (d.seasons = []), pointer: '/seasons', message: 'must NOT have fewer than 1 items' },
  { name: 'an episode with no sources', file: `${COURSE}/course.json`, edit: (d) => (d.seasons[0].episodes[0].sources = []), pointer: '/seasons/0/episodes/0/sources', message: 'must NOT have fewer than 1 items' },
  { name: 'an empty lesson name', file: `${COURSE}/course.json`, edit: (d) => (d.seasons[0].episodes[0].lesson = ''), pointer: '/seasons/0/episodes/0/lesson', message: 'must NOT have fewer than 1 characters' },
  { name: 'a lesson name over 60 characters', file: `${COURSE}/course.json`, edit: (d) => (d.seasons[0].episodes[0].lesson = 'x'.repeat(61)), pointer: '/seasons/0/episodes/0/lesson', message: 'must NOT have more than 60 characters' },
  { name: 'a source of an unknown kind', file: `${COURSE}/course.json`, edit: (d) => (d.seasons[0].episodes[0].sources[0].kind = 'blog'), pointer: '/seasons/0/episodes/0/sources/0/kind', message: 'must be equal to one of the allowed values' },
  { name: 'a ticket with no facts', file: `${EP1}/ticket.json`, edit: (d) => (d.facts = []), pointer: '/facts', message: 'must NOT have fewer than 1 items' },
  { name: 'a fact with no sources', file: `${EP1}/ticket.json`, edit: (d) => (d.facts[0].sources = []), pointer: '/facts/0/sources', message: 'must NOT have fewer than 1 items' },
  { name: 'a fact citing one source twice', file: `${EP1}/ticket.json`, edit: (d) => (d.facts[0].sources = ['source-1', 'source-1']), pointer: '/facts/0/sources', message: 'must NOT have duplicate items' },
  { name: 'a beat with no scenes', file: `${EP1}/lecture.json`, edit: (d) => (d.story.coldOpen = []), pointer: '/story/coldOpen', message: 'must NOT have fewer than 1 items' },
  { name: 'a scene citing one fact twice', file: `${EP1}/lecture.json`, edit: (d) => (d.story.theTrick[0].facts = ['fact-1', 'fact-1']), pointer: '/story/theTrick/0/facts', message: 'must NOT have duplicate items' },
  { name: 'a note citing no fact', file: `${EP1}/lecture.json`, edit: (d) => (d.notes.theTrick.facts = []), pointer: '/notes/theTrick/facts', message: 'must NOT have fewer than 1 items' },
  { name: 'a note citing one fact twice', file: `${EP1}/lecture.json`, edit: (d) => (d.notes.theTrick.facts = ['fact-1', 'fact-1']), pointer: '/notes/theTrick/facts', message: 'must NOT have duplicate items' },
  { name: 'a mechanism with no steps', file: `${EP1}/lecture.json`, edit: (d) => (d.notes.whatThisReallyIs.steps = []), pointer: '/notes/whatThisReallyIs/steps', message: 'must NOT have fewer than 1 items' },
  { name: 'a worked example with no steps', file: `${EP1}/lecture.json`, edit: (d) => (d.notes.whatThisReallyIs.workedExample.steps = []), pointer: '/notes/whatThisReallyIs/workedExample/steps', message: 'must NOT have fewer than 1 items' },
  { name: 'an empty practice check', file: `${EP1}/lecture.json`, edit: (d) => (d.practiceCheck = []), pointer: '/practiceCheck', message: 'must NOT have fewer than 1 items' },
  { name: 'a negative tolerance', file: `${EP1}/lecture.json`, edit: (d) => (d.practiceCheck[1].tolerance = -1), pointer: '/practiceCheck/1/tolerance', message: 'must be >= 0' },
  { name: 'an order answer of one step', file: `${EP2}/lecture.json`, edit: (d) => (d.practiceCheck[0].answer = ['Example step A']), pointer: '/practiceCheck/0/answer', message: 'must NOT have fewer than 2 items' },
  { name: 'a handout mechanism with no steps', file: `${EP1}/handout.json`, edit: (d) => (d.mechanism.steps = []), pointer: '/mechanism/steps', message: 'must NOT have fewer than 1 items' },
  { name: 'a deck with no cards', file: `${EP1}/deck.json`, edit: (d) => (d.cards = []), pointer: '/cards', message: 'must NOT have fewer than 1 items' },
  { name: 'an order card of one step', file: `${EP1}/deck.json`, edit: (d) => (d.cards[2].steps = ['Example step A']), pointer: '/cards/2/steps', message: 'must NOT have fewer than 2 items' },
  { name: 'a multiple choice with one choice', file: `${EP1}/lecture.json`, edit: (d) => { d.practiceCheck[0].choices = ['Example choice A']; d.practiceCheck[0].answer = 0 }, pointer: '/practiceCheck/0/choices', message: 'must NOT have fewer than 2 items' },
  { name: 'a negative choice index', file: `${EP1}/lecture.json`, edit: (d) => (d.practiceCheck[0].answer = -1), pointer: '/practiceCheck/0/answer', message: 'must be >= 0' },
  { name: 'a negative line index', file: SEASON_TEST, edit: (d) => (d.questions[1].answer = -1), pointer: '/questions/1/answer', message: 'must be >= 0' },
  { name: 'an order answer with a repeated step', file: `${EP2}/lecture.json`, edit: (d) => (d.practiceCheck[0].answer = ['Example step A', 'Example step A']), pointer: '/practiceCheck/0/answer', message: 'must NOT have duplicate items' },
  { name: 'a card of an unknown kind', file: `${EP1}/deck.json`, edit: (d) => (d.cards[0].kind = 'quiz'), pointer: '/cards/0/kind', message: 'must be equal to one of the allowed values' },
  { name: 'an order card with a repeated step', file: `${EP1}/deck.json`, edit: (d) => (d.cards[2].steps = ['Example step A', 'Example step A']), pointer: '/cards/2/steps', message: 'must NOT have duplicate items' },
  { name: 'a test with no questions', file: SEASON_TEST, edit: (d) => (d.questions = []), pointer: '/questions', message: 'must NOT have fewer than 1 items' },
  { name: 'a spot the mistake of one line', file: SEASON_TEST, edit: (d) => (d.questions[1].lines = ['Example line 1']), pointer: '/questions/1/lines', message: 'must NOT have fewer than 2 items' },
]

describe('each schema constraint, broken alone, is reported', () => {
  test.each(constraintCases)('$name', (c) => {
    const root = copyExample()
    editJson(root, c.file, c.edit)
    expectOnly(root, { rule: 'schema', file: c.file, pointer: c.pointer, message: c.message })
  })

  // The validator rejects an unsupported version before any schema runs, so
  // the schema's own minimum is checked directly.
  test('the course schema rejects formatVersion 0', () => {
    const doc = JSON.parse(readFileSync(join(EXAMPLE, COURSE, 'course.json'), 'utf8'))
    doc.formatVersion = 0
    expect(checkSchema('course', doc)).toEqual([{ pointer: '/formatVersion', message: 'must be >= 1' }])
  })
})

describe('a test time limit', () => {
  test('the example final carries one', () => {
    expect(JSON.parse(readFileSync(join(EXAMPLE, FINAL_TEST), 'utf8')).timeLimitMinutes).toBe(20)
  })

  test('a positive whole number of minutes is valid', () => {
    const root = copyExample()
    editJson(root, SEASON_TEST, (d) => (d.timeLimitMinutes = 1))
    expect(validatePackage(root)).toEqual([])
  })

  test.each([
    { value: 0, message: 'must be >= 1' },
    { value: -5, message: 'must be >= 1' },
    { value: 2.5, message: 'must be integer' },
    { value: '20', message: 'must be integer' },
  ])('$value is rejected', ({ value, message }) => {
    const root = copyExample()
    editJson(root, FINAL_TEST, (d) => (d.timeLimitMinutes = value))
    expectOnly(root, { rule: 'schema', file: FINAL_TEST, pointer: '/timeLimitMinutes', message })
  })
})

describe('the question schema', () => {
  test('rejects a field that belongs to another question kind', () => {
    const root = copyExample()
    editJson(root, `${EP1}/lecture.json`, (d) => (d.practiceCheck[0].tolerance = 1))
    expectOnly(root, {
      rule: 'schema',
      file: `${EP1}/lecture.json`,
      pointer: '/practiceCheck/0/tolerance',
      message: 'is not allowed here',
    })
  })

  test('rejects an episode on a practice check question', () => {
    const root = copyExample()
    editJson(root, `${EP1}/lecture.json`, (d) => (d.practiceCheck[0].episode = 'episode-1'))
    expectOnly(root, {
      rule: 'schema',
      file: `${EP1}/lecture.json`,
      pointer: '/practiceCheck/0/episode',
      message: 'is not allowed here',
    })
  })

  test('rejects a source with neither url nor citation', () => {
    const root = copyExample()
    editJson(root, `${COURSE}/course.json`, (d) => delete d.seasons[0].episodes[1].sources[0].url)
    expectOnly(root, {
      rule: 'schema',
      file: `${COURSE}/course.json`,
      pointer: '/seasons/0/episodes/1/sources/0',
      message: 'must have at least one of: url, citation',
    })
  })

  test('rejects a stray field on a test question', () => {
    const root = copyExample()
    editJson(root, SEASON_TEST, (d) => (d.questions[2].choices = ['Example choice A', 'Example choice B']))
    expectOnly(root, {
      rule: 'schema',
      file: SEASON_TEST,
      pointer: '/questions/2/choices',
      message: 'is not allowed here',
    })
  })

  // A stray field is reported even when the same object has another fault.
  test.each([
    { name: 'a practice check question', file: `${EP1}/lecture.json`, at: '/practiceCheck/0', edit: (d: any) => { d.practiceCheck[0].id = 'X Y'; d.practiceCheck[0].extra = 1 }, other: '/practiceCheck/0/id' },
    { name: 'a test question', file: SEASON_TEST, at: '/questions/0', edit: (d: any) => { d.questions[0].episode = 'A B'; d.questions[0].extra = 1 }, other: '/questions/0/episode' },
    { name: 'a flash card', file: `${EP1}/deck.json`, at: '/cards/0', edit: (d: any) => { delete d.cards[0].front; d.cards[0].extra = 1 }, other: '/cards/0' },
  ])('a stray field on $name is reported beside another fault', (c) => {
    const root = copyExample()
    editJson(root, c.file, c.edit)
    const errors = validatePackage(root)
    expect(errors).toContainEqual({ rule: 'schema', file: c.file, pointer: c.at, message: 'must NOT have additional properties: extra' })
    expect(errors.some((e) => e.pointer === c.other && e.message !== 'must NOT have additional properties: extra')).toBe(true)
    expect(errors).toHaveLength(2)
  })

  test('rejects a back on an order card', () => {
    const root = copyExample()
    editJson(root, `${EP1}/deck.json`, (d) => (d.cards[2].back = 'Example back'))
    expectOnly(root, { rule: 'schema', file: `${EP1}/deck.json`, pointer: '/cards/2/back', message: 'is not allowed here' })
  })

  // A failed then branch drops its annotations, so without filtering every
  // field of the question would also be reported as unevaluated.
  test.each([
    { name: 'a fractional choice index', edit: (q: any) => (q.answer = 1.5), pointer: '/practiceCheck/0/answer', message: 'must be integer' },
    { name: 'a repeated choice', edit: (q: any) => (q.choices = ['Example choice A', 'Example choice A']), pointer: '/practiceCheck/0/choices', message: 'must NOT have duplicate items' },
    { name: 'an unknown kind', edit: (q: any) => (q.kind = 'essay'), pointer: '/practiceCheck/0/kind', message: 'must be equal to one of the allowed values' },
  ])('$name reports one error, not one per field', (c) => {
    const root = copyExample()
    editJson(root, `${EP1}/lecture.json`, (d) => c.edit(d.practiceCheck[0]))
    expectOnly(root, { rule: 'schema', file: `${EP1}/lecture.json`, pointer: c.pointer, message: c.message })
  })

  test('a number question without its tolerance reports one error', () => {
    const root = copyExample()
    editJson(root, `${EP1}/lecture.json`, (d) => delete d.practiceCheck[1].tolerance)
    expectOnly(root, {
      rule: 'schema',
      file: `${EP1}/lecture.json`,
      pointer: '/practiceCheck/1',
      message: "must have required property 'tolerance'",
    })
  })

  test('rejects a url that does not parse', () => {
    const root = copyExample()
    editJson(root, `${COURSE}/course.json`, (d) => (d.seasons[0].episodes[1].sources[0].url = 'not a url'))
    expectOnly(root, {
      rule: 'schema',
      file: `${COURSE}/course.json`,
      pointer: '/seasons/0/episodes/1/sources/0/url',
      message: 'must match format "uri"',
    })
  })
})
