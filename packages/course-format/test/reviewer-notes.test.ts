// Reviewer notes in learner text (LLS-126). A note to the reviewer, such as
// "[for the check]" or "are marked for the check", must never reach a
// learner. The rule 'reviewer-note' reads every string of lecture, handout,
// deck and test JSON, and the title and desc of each figure SVG. Each case
// plants one note and asserts the one error it causes.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage, type Rule } from '../src/index.ts'
import { EP1, EXAMPLE, SEASON_TEST, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const LECTURE = `${EP1}/lecture.json`
const HANDOUT = `${EP1}/handout.json`
const DECK = `${EP1}/deck.json`
const SVG_FILE = `${EP1}/figures/example-figure.svg`
const FIG = { kind: 'still', file: 'example-figure.svg', alt: 'Example figure.' }

type Expected = { rule: Rule; file: string; pointer: string; message: string }

function expectOnly(root: string, e: Expected): void {
  expect(validatePackage(root)).toEqual([{ ...e, message: expect.stringContaining(e.message) }])
}

describe('a reviewer note in learner text (reviewer-note)', () => {
  test('a bracketed note in a lecture story string', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.story.theTrick[0].text = 'Take 20 baskets. [for the check] 10 of them hold one.'))
    expectOnly(root, { rule: 'reviewer-note', file: LECTURE, pointer: '/story/theTrick/0/text', message: 'for the check' })
  })

  test('a note in a handout figure alt', () => {
    const root = copyExample()
    editJson(root, HANDOUT, (d) => (d.kitchenPicture.figure = { ...FIG, alt: 'Two piles. The counts 10 and 4 are marked for the check.' }))
    expectOnly(root, { rule: 'reviewer-note', file: HANDOUT, pointer: '/kitchenPicture/figure/alt', message: 'for the check' })
  })

  test('a note in a deck card', () => {
    const root = copyExample()
    editJson(root, DECK, (d) => (d.cards[0].figure = { ...FIG, alt: 'The count 1 is marked for the check.' }))
    expectOnly(root, { rule: 'reviewer-note', file: DECK, pointer: '/cards/0/figure/alt', message: 'for the check' })
  })

  test('a note in a season test question', () => {
    const root = copyExample()
    editJson(root, SEASON_TEST, (d) => (d.questions[0].prompt = 'Which one? [For The Check]'))
    expectOnly(root, { rule: 'reviewer-note', file: SEASON_TEST, pointer: '/questions/0/prompt', message: 'for the check' })
  })

  test('a note in an SVG desc', () => {
    const root = copyExample()
    const svg = readFileSync(join(EXAMPLE, SVG_FILE), 'utf8')
    writeFileSync(join(root, SVG_FILE), svg.replace('</svg>', '  <desc>The counts 10 and 4 are marked for the check.</desc>\n</svg>'))
    expectOnly(root, { rule: 'reviewer-note', file: SVG_FILE, pointer: '', message: 'for the check' })
  })

  test('ordinary brackets and the word check stay clean', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.story.theTrick[0].text = 'Pick a number in [0, 1] and do a quick check of the sum.'))
    expect(validatePackage(root)).toEqual([])
  })
})
