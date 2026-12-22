// The test page in each of its states (docs/specs/practice-tests.md, "Taking it"), on its own: no campus and
// no window. windows/TestWindow.test.tsx opens it in the whole app.
import type { Test, TestQuestion } from '@lelastslice/course-format/types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import { attemptKey } from './attempt'
import { TestPage } from './TestPage'

const CATALOGUE: Catalogue = {
  schools: [
    {
      slug: 'sch',
      title: 'School of Dough',
      courses: [
        {
          slug: 'c1',
          title: 'Course One',
          seasons: [
            { slug: 's1', title: 'The Oven', episodes: [{ slug: 'e1', title: 'Episode One', lesson: 'L1' }, { slug: 'e2', title: 'Episode Two', lesson: 'L2' }] },
            { slug: 's2', title: 'The Counter', episodes: [] },
          ],
        },
      ],
    },
  ],
}

const base = { fact: 'f' }
const MC: TestQuestion = { ...base, id: 'mc', kind: 'multiple-choice', prompt: 'Which topping?', choices: ['Basil', 'Olive', 'Corn'], answer: 1, episode: 'e1' }
const SPOT: TestQuestion = { ...base, id: 'spot', kind: 'spot-the-mistake', prompt: 'Which line is wrong?', lines: ['x = 1', 'y = x +'], answer: 1, episode: 'e1' }
const NUM: TestQuestion = { ...base, id: 'num', kind: 'number', prompt: 'How many slices?', answer: 8, tolerance: 0.5, episode: 'e2' }
const OUT: TestQuestion = { ...base, id: 'out', kind: 'predict-output', prompt: 'What does this print?', code: { language: 'python', source: 'print(2 + 2)' }, answer: '4', episode: 'e2' }
const STEPS = ['Knead', 'Rest', 'Bake']
const ORDER: TestQuestion = { ...base, id: 'order', kind: 'order', prompt: 'Put the steps in order.', answer: STEPS, episode: 'e2' }
const BANK: Test = { questions: [MC, SPOT, NUM, OUT, ORDER] }
const NO_ORDER: Test = { questions: [MC, SPOT, NUM, OUT] }
const BIG: Test = { questions: Array.from({ length: 45 }, (_, i): TestQuestion => ({ ...base, id: `n${i}`, kind: 'number', prompt: `Number ${i}?`, answer: i, tolerance: 0, episode: `e${(i % 2) + 1}` })) }

type Answer = { status: number; body: unknown }
let answers: Answer[]
// Every address asked for. The tests render in StrictMode, which runs the first request twice and drops one, so they read which addresses, not how many times.
let asked: string[]
let router: ReturnType<typeof createMemoryRouter>

/** The page at a test's address; the server answers with `first`, then with each of `later` in turn, the last one for good. */
function open(first: Answer | Promise<Answer>, o: { season?: string | null; catalogue?: Catalogue | null; later?: Answer[] } = {}) {
  const season = o.season === undefined ? 's1' : o.season
  answers = o.later ?? []
  let pending: Answer | Promise<Answer> | null = first
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      asked.push(String(input))
      const a = await (pending ?? answers.shift() ?? first)
      pending = null
      return new Response(JSON.stringify(a.body), { status: a.status })
    }),
  )
  const page = <TestPage school="sch" course="c1" season={season} catalogue={o.catalogue === undefined ? CATALOGUE : o.catalogue} />
  router = createMemoryRouter([{ path: '*', element: page }], { initialEntries: ['/course/sch/c1/seasons/s1/test'] })
  return render(<RouterProvider router={router} />)
}
const ok = (bank: Test): Answer => ({ status: 200, body: bank })
const group = (n: number, of: number) => screen.findByRole('group', { name: `Question ${n} of ${of}` })
const count = () => screen.getByTestId('test-count')
const submit = () => screen.getByRole('button', { name: 'Submit' })
/** The place the blanks warning is said in: there from the start and empty until Submit finds a blank, so a screen reader hears what is put in it. */
const warning = () => screen.getByRole('alert')

beforeEach(() => {
  sessionStorage.clear()
  asked = []
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Answer the five questions of BANK: every one right, but for what `wrong` names. */
async function answerAll(user: ReturnType<typeof userEvent.setup>, wrong: { mc?: boolean; num?: string | null } = {}) {
  await user.click(within(await group(1, 5)).getByRole('radio', { name: wrong.mc ? 'Basil' : 'Olive' }))
  await user.click(within(await group(2, 5)).getByRole('radio', { name: 'Line 2: y = x +' }))
  if (wrong.num !== null) await user.type(screen.getByRole('textbox', { name: 'How many slices?' }), wrong.num ?? '8.4')
  await user.type(screen.getByRole('textbox', { name: 'What it prints' }), '4')
  // The steps start in another order than the right one; move them until they read Knead, Rest, Bake.
  const steps = () => within(screen.getByRole('list', { name: 'Steps, in your order' })).getAllByRole('listitem').map((li) => li.getAttribute('data-step'))
  for (const [i, step] of STEPS.entries()) {
    while (steps().indexOf(step) > i) await user.click(screen.getByRole('button', { name: `Move up: ${step}` }))
  }
  expect(steps()).toEqual(STEPS)
}

describe('before the test shows', () => {
  it('says it is loading, in a status line', async () => {
    let release!: (a: Answer) => void
    open(new Promise<Answer>((r) => (release = r)))
    expect(screen.getByRole('status')).toHaveTextContent('Loading the test...')
    release(ok(BANK))
    expect(await group(1, 5)).toBeInTheDocument()
    expect([...new Set(asked)]).toEqual(['/api/courses/c1/seasons/s1/test'])
  })

  it('asks for the final exam at the course address', async () => {
    open(ok(BANK), { season: null })
    expect(await screen.findByRole('heading', { level: 1, name: 'Final exam: Course One' })).toBeInTheDocument()
    expect([...new Set(asked)]).toEqual(['/api/courses/c1/test'])
  })

  it('says the test is not on the menu when the server has none', async () => {
    open({ status: 404, body: { error: 'test' } })
    expect(await screen.findByRole('heading', { level: 1, name: 'This is not on the menu' })).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('says the same when the catalogue does not list the course in that school, whatever the server sent', async () => {
    const elsewhere: Catalogue = { schools: [{ ...CATALOGUE.schools[0]!, slug: 'other' }] }
    open(ok(BANK), { catalogue: elsewhere })
    expect(await screen.findByRole('heading', { level: 1, name: 'This is not on the menu' })).toBeInTheDocument()
  })

  it('shows an alert with the reason when the test cannot load, and Try again asks again', async () => {
    const user = userEvent.setup()
    open({ status: 500, body: { error: 'boom' } }, { later: [ok(BANK)] })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not load this test: Test request failed with status 500')
    expect(screen.queryByRole('group')).toBeNull()
    const before = asked.length
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await group(1, 5)).toBeInTheDocument()
    expect(screen.queryByText(/Could not load this test/)).toBeNull()
    expect(warning()).toBeEmptyDOMElement()
    expect(asked).toHaveLength(before + 1)
  })
})

describe('a test not started', () => {
  it('is named for its season in one h1, with the course above it, and names the browser tab', async () => {
    const { unmount } = open(ok(BANK))
    await group(1, 5)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Season test: The Oven')
    expect(screen.getByText('Course One. Season 1.')).toBeInTheDocument()
    expect(document.title).toBe('Season test: The Oven')
    unmount()
    expect(document.title).not.toBe('Season test: The Oven')
  })

  it('is named "Season test" alone until the catalogue has loaded', async () => {
    open(ok(BANK), { catalogue: null })
    await group(1, 5)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Season test$/)
  })

  it('shows every question as a numbered group, with the inputs of its kind', async () => {
    open(ok(BANK))
    const q1 = await group(1, 5)
    expect(within(q1).getByRole('group', { name: 'Which topping?' })).toBeInTheDocument()
    expect(within(q1).getAllByRole('radio').map((r) => (r as HTMLInputElement).checked)).toEqual([false, false, false])
    expect(within(await group(2, 5)).getByRole('radio', { name: 'Line 1: x = 1' })).toBeInTheDocument()
    expect(within(await group(3, 5)).getByRole('textbox', { name: 'How many slices?' })).toHaveValue('')
    const q4 = await group(4, 5)
    expect(within(q4).getByText('print(2 + 2)')).toBeInTheDocument()
    expect(within(q4).getByRole('textbox', { name: 'What it prints' })).toHaveValue('')
    const q5 = await group(5, 5)
    expect(within(q5).getByRole('list', { name: 'Steps, in your order' })).toBeInTheDocument()
    expect(within(q5).getAllByRole('button', { name: /^Move (up|down): / })).toHaveLength(6)
    // Nothing is checked before the learner submits: no Check button, no verdict.
    expect(screen.queryByRole('button', { name: 'Check' })).toBeNull()
    expect(screen.queryByText('Right.')).toBeNull()
  })

  it('says where it is in a breadcrumb: the campus, the course roadmap, and the kind of test as the current page', async () => {
    open(ok(BANK))
    await group(1, 5)
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Campus', 'Course One', 'Season test'])
    expect(crumbs.getByRole('link', { name: 'Campus' })).toHaveAttribute('href', '/')
    expect(crumbs.getByRole('link', { name: 'Course One' })).toHaveAttribute('href', '/course/sch/c1')
    expect(crumbs.getAllByRole('link')).toHaveLength(2)
    expect(crumbs.getByText('Season test')).toHaveAttribute('aria-current', 'page')
  })

  it('names the roadmap crumb "Roadmap" until the catalogue has loaded, and the final exam "Final exam"', async () => {
    open(ok(BANK), { catalogue: null, season: null })
    await group(1, 5)
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getByRole('link', { name: 'Roadmap' })).toHaveAttribute('href', '/course/sch/c1')
    expect(crumbs.getByText('Final exam')).toHaveAttribute('aria-current', 'page')
  })

  it('says how many questions it holds when the whole bank is given: no count of a draw', async () => {
    open(ok(BANK))
    await group(1, 5)
    expect(screen.getByText('5 questions. No clock. Nothing is checked until you submit.')).toBeInTheDocument()
    expect(screen.queryByText(/drawn from/)).toBeNull()
  })

  it('says "1 question" of a bank of one', async () => {
    open(ok({ questions: [MC] }))
    await group(1, 1)
    expect(screen.getByText('1 question. No clock. Nothing is checked until you submit.')).toBeInTheDocument()
  })

  it('counts the answers beside Submit: none at first, and an order question from the start', async () => {
    open(ok(NO_ORDER))
    await group(1, 4)
    expect(count()).toHaveTextContent('0 of 4 answered')
    expect(submit()).toBeInTheDocument()
  })

  it('counts an order question as answered before it is touched', async () => {
    open(ok(BANK))
    await group(1, 5)
    expect(count()).toHaveTextContent('1 of 5 answered')
  })

  it('draws 20 questions from a larger bank, and says how many the bank holds', async () => {
    open(ok(BIG))
    expect(await group(20, 20)).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /^Question \d+ of 20$/ })).toHaveLength(20)
    expect(count()).toHaveTextContent('0 of 20 answered')
    expect(screen.getByText(/^20 questions, drawn from the 45 of this test\./)).toBeInTheDocument()
  })
})

describe('answering', () => {
  it('counts each answer as it is given, and takes one back when its box is emptied', async () => {
    const user = userEvent.setup()
    open(ok(NO_ORDER))
    await user.click(within(await group(1, 4)).getByRole('radio', { name: 'Corn' }))
    expect(count()).toHaveTextContent('1 of 4 answered')
    const box = screen.getByRole('textbox', { name: 'How many slices?' })
    await user.type(box, '8')
    expect(count()).toHaveTextContent('2 of 4 answered')
    await user.clear(box)
    expect(count()).toHaveTextContent('1 of 4 answered')
  })

  it('does not submit on Enter in a number box or on a choice: the test goes on', async () => {
    const user = userEvent.setup()
    open(ok(NO_ORDER))
    await group(1, 4)
    const box = screen.getByRole('textbox', { name: 'How many slices?' })
    await user.type(box, '8{Enter}')
    await user.click(within(await group(1, 4)).getByRole('radio', { name: 'Olive' }))
    await user.keyboard('{Enter}')
    expect(warning()).toBeEmptyDOMElement()
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    expect(box).toBeEnabled()
    expect(count()).toHaveTextContent('2 of 4 answered')
  })

  it('takes Enter as a new line in the box for what a program prints', async () => {
    const user = userEvent.setup()
    open(ok(NO_ORDER))
    await group(1, 4)
    const out = screen.getByRole('textbox', { name: 'What it prints' })
    await user.type(out, 'a{Enter}b')
    expect(out).toHaveValue('a\nb')
    expect(screen.queryByText(/^Your score:/)).toBeNull()
  })
})

describe('submitting with blanks', () => {
  it('first says how many questions have no answer, with a link to the first of them and Submit anyway', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await user.click(within(await group(1, 5)).getByRole('radio', { name: 'Olive' }))
    await user.click(submit())
    expect(screen.getByRole('alert')).toHaveTextContent('3 questions have no answer.')
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Go to question 2' }))
    expect(within(await group(2, 5)).getAllByRole('radio')[0]).toHaveFocus()
    // Submit again still only says so; the blanks are the learner's to keep or to fill.
    await user.click(submit())
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit anyway' })).toBeInTheDocument()
  })

  it('says it of one question in the singular, follows the answers as they come, and goes once none is blank', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: null })
    await user.click(submit())
    expect(screen.getByRole('alert')).toHaveTextContent(/^1 question has no answer\.$/)
    expect(screen.getByRole('link', { name: 'Go to question 3' })).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'How many slices?' }), '8')
    expect(warning()).toBeEmptyDOMElement()
    expect(screen.queryByRole('button', { name: 'Submit anyway' })).toBeNull()
    await user.click(submit())
    expect(await screen.findByText('Your score: 5 of 5')).toBeInTheDocument()
  })

  it('Submit anyway scores the test, each blank a miss', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await user.click(within(await group(1, 5)).getByRole('radio', { name: 'Olive' }))
    await user.click(submit())
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(await screen.findByText('Your score: 1 of 5')).toBeInTheDocument()
    const review = within(screen.getByRole('list', { name: 'Review' })).getAllByRole('listitem')
    expect(review[1]).toHaveTextContent('Question 2: Not answered.')
    expect(review[1]).not.toHaveTextContent('Your answer')
    expect(review[1]).toHaveTextContent('The answer: Line 2: y = x +')
  })

  it('submits at once when nothing is blank', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user)
    await user.click(submit())
    expect(screen.queryByText(/no answer/)).toBeNull()
    expect(await screen.findByText('Your score: 5 of 5')).toBeInTheDocument()
  })

  // Finding 3 of the first review: a warning already showing did nothing on Submit, and came back unasked.
  it('says it again, and brings it into view again, on every Submit with blanks left', async () => {
    const user = userEvent.setup()
    const into = vi.fn()
    vi.stubGlobal('scrollTo', vi.fn())
    Element.prototype.scrollIntoView = into
    try {
      open(ok(BANK))
      await user.click(within(await group(1, 5)).getByRole('radio', { name: 'Olive' }))
      expect(warning()).toBeEmptyDOMElement()
      await user.click(submit())
      expect(warning()).toHaveTextContent('3 questions have no answer.')
      expect(into).toHaveBeenCalledTimes(1)
      const said = warning().firstElementChild
      // The second press: the same words, put in the alert afresh so they are said again, and scrolled to again.
      await user.click(submit())
      expect(warning()).toHaveTextContent('3 questions have no answer.')
      expect(warning().firstElementChild).not.toBe(said)
      expect(said!.isConnected).toBe(false)
      expect(into).toHaveBeenCalledTimes(2)
      await user.click(submit())
      expect(into).toHaveBeenCalledTimes(3)
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    }
  })

  it('stays away once every blank is filled, until Submit finds a blank again', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: null })
    await user.click(submit())
    expect(warning()).toHaveTextContent('1 question has no answer.')
    const box = screen.getByRole('textbox', { name: 'How many slices?' })
    await user.type(box, '8')
    expect(warning()).toBeEmptyDOMElement()
    // Emptying the box to type it again is not a press of Submit: nothing is said.
    await user.clear(box)
    expect(warning()).toBeEmptyDOMElement()
    expect(screen.queryByRole('button', { name: 'Submit anyway' })).toBeNull()
    await user.click(submit())
    expect(warning()).toHaveTextContent('1 question has no answer.')
    expect(screen.queryByText(/^Your score:/)).toBeNull()
  })
})

const COMMA = 'Use a point for decimals, like 0.5, and no commas in big numbers, like 2048.'
const WORDS = 'Words in a number box do not count: type a number, like 12 or -0.5.'

describe('a number box', () => {
  it('takes a minus and a point: the standard keyboard is asked for, not a keypad that may lack them', async () => {
    const user = userEvent.setup()
    open(ok(NO_ORDER))
    await group(1, 4)
    const box = screen.getByRole('textbox', { name: 'How many slices?' })
    expect(box).toHaveAttribute('inputmode', 'text')
    expect(box).toHaveAttribute('type', 'text')
    await user.type(box, '-0.5')
    expect(box).toHaveValue('-0.5')
    expect(count()).toHaveTextContent('1 of 4 answered')
    // The minus sign a typographic keyboard types is a minus.
    await user.clear(box)
    await user.type(box, '−0.5')
    expect(count()).toHaveTextContent('1 of 4 answered')
  })

  // Founder ruling 2026-12-19: a point for decimals; a reply with a comma is refused, not graded.
  it.each(['8,4', '8,000', '0,008'])('refuses %s for its comma: not counted, said at Submit, never right, and named in the review', async (reply) => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: reply })
    expect(count()).toHaveTextContent('4 of 5 answered')
    await user.click(submit())
    expect(warning()).toHaveTextContent(`1 question has no answer. ${COMMA}`)
    expect(warning()).not.toHaveTextContent('Words in a number box')
    expect(screen.getByRole('link', { name: 'Go to question 3' })).toBeInTheDocument()
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(await screen.findByText('Your score: 4 of 5')).toBeInTheDocument()
    const item = within(screen.getByRole('list', { name: 'Review' })).getAllByRole('listitem')[2]!
    expect(item).toHaveTextContent('Question 3: Has a comma, so not marked.')
    expect(item).toHaveTextContent(`Your answer: ${reply}`)
    expect(item).toHaveTextContent('The answer: 8, give or take 0.5')
  })

  it('does not count words typed in it as an answer, says so at Submit as the practice check does, and shows them in the review', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: '8 slices' })
    expect(count()).toHaveTextContent('4 of 5 answered')
    await user.click(submit())
    expect(warning()).toHaveTextContent(`1 question has no answer. ${WORDS}`)
    expect(warning()).not.toHaveTextContent('Use a point')
    expect(screen.getByRole('link', { name: 'Go to question 3' })).toBeInTheDocument()
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(await screen.findByText('Your score: 4 of 5')).toBeInTheDocument()
    const item = within(screen.getByRole('list', { name: 'Review' })).getAllByRole('listitem')[2]!
    expect(item).toHaveTextContent('Question 3: Not a number.')
    expect(item).toHaveTextContent('Your answer: 8 slices')
    expect(item).toHaveTextContent('The answer: 8, give or take 0.5')
  })

  it('says both sentences when one box holds words and another a comma', async () => {
    const user = userEvent.setup()
    open(ok({ questions: BIG.questions.slice(0, 3) }))
    await group(1, 3)
    await user.type(screen.getByRole('textbox', { name: 'Number 0?' }), 'none')
    await user.type(screen.getByRole('textbox', { name: 'Number 1?' }), '1,0')
    await user.type(screen.getByRole('textbox', { name: 'Number 2?' }), '2')
    await user.click(submit())
    expect(warning()).toHaveTextContent(`2 questions have no answer. ${WORDS} ${COMMA}`)
  })

  it('says nothing of words or commas when the blank boxes are simply empty', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: null })
    await user.click(submit())
    expect(warning()).toHaveTextContent(/^1 question has no answer\.$/)
  })

  // Finding 3 of the second review (Opus): "-" on the way to "-0.5" is text that is not a number yet, and the warning said so and took it back a key later.
  it('settles what the warning says at Submit: a number half typed adds no sentence to it', async () => {
    const user = userEvent.setup()
    open(ok(BANK))
    await answerAll(user, { num: null })
    await user.click(submit())
    const box = screen.getByRole('textbox', { name: 'How many slices?' })
    const said = warning().firstElementChild
    for (const partial of ['-', '.', '+', '-.', ',5', 'eight']) {
      await user.clear(box)
      await user.type(box, partial)
      expect(box).toHaveValue(partial)
      expect(warning(), partial).toHaveTextContent(/^1 question has no answer\.$/)
      // The same words in the same place: nothing for a screen reader to say again.
      expect(warning().firstElementChild, partial).toBe(said)
    }
    // The next press of Submit reads the box as it stands then.
    await user.click(submit())
    expect(warning()).toHaveTextContent(`1 question has no answer. ${WORDS}`)
    await user.clear(box)
    await user.type(box, ',5')
    expect(warning()).toHaveTextContent(`1 question has no answer. ${WORDS}`)
    await user.click(submit())
    expect(warning().textContent).toBe(`1 question has no answer. ${COMMA}`)
    // "1e" on the way to "1e-3" passes "1", an answer, which ends the warning: the "e" after it brings nothing back.
    await user.clear(box)
    await user.type(box, '1e')
    expect(warning()).toBeEmptyDOMElement()
  })

  it('keeps the count in the warning following the answers, with the sentences as Submit left them', async () => {
    const user = userEvent.setup()
    open(ok({ questions: BIG.questions.slice(0, 3) }))
    await group(1, 3)
    await user.type(screen.getByRole('textbox', { name: 'Number 0?' }), 'none')
    await user.click(submit())
    expect(warning()).toHaveTextContent(`3 questions have no answer. ${WORDS}`)
    await user.type(screen.getByRole('textbox', { name: 'Number 2?' }), '2')
    expect(warning()).toHaveTextContent(`2 questions have no answer. ${WORDS}`)
  })
})

describe('a scored test', () => {
  async function scored(wrong: Parameters<typeof answerAll>[1] = { mc: true, num: '12' }, catalogue: Catalogue | null = CATALOGUE) {
    const user = userEvent.setup()
    const view = open(ok(BANK), { catalogue })
    await answerAll(user, wrong)
    await user.click(submit())
    return { user, view }
  }
  const review = () => within(screen.getByRole('list', { name: 'Review' })).getAllByRole('listitem')

  it('moves focus to the score, which is a heading', async () => {
    await scored()
    const score = screen.getByRole('heading', { level: 2, name: 'Your score: 3 of 5' })
    expect(score).toHaveFocus()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('locks every input, and offers no Submit', async () => {
    await scored()
    for (const n of [1, 2, 3, 4, 5]) expect(await group(n, 5)).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'How many slices?' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Basil' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move up: Rest' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull()
    expect(screen.queryByTestId('test-count')).toBeNull()
  })

  it('reviews every question in text: its prompt, the verdict, the answer given, and for a miss the right answer', async () => {
    await scored()
    const items = review()
    expect(items).toHaveLength(5)
    expect(items[0]).toHaveTextContent('Question 1: Not quite.')
    expect(items[0]).toHaveTextContent('Which topping?')
    expect(items[0]).toHaveTextContent('Your answer: Basil')
    expect(items[0]).toHaveTextContent('The answer: Olive')
    expect(items[1]).toHaveTextContent('Question 2: Right.')
    expect(items[1]).toHaveTextContent('Your answer: Line 2: y = x +')
    expect(items[1]).not.toHaveTextContent('The answer:')
    // A number is shown with its tolerance, as "Show the answer" words it.
    expect(items[2]).toHaveTextContent('Your answer: 12')
    expect(items[2]).toHaveTextContent('The answer: 8, give or take 0.5')
    expect(items[3]).toHaveTextContent('Question 4: Right.')
    expect(items[4]).toHaveTextContent('Your answer: 1. Knead; 2. Rest; 3. Bake')
  })

  it('links each miss, and only a miss, to the lecture of the episode its question comes from', async () => {
    await scored()
    const items = review()
    expect(within(items[0]!).getByRole('link', { name: 'Lecture: Episode One' })).toHaveAttribute('href', '/course/sch/c1/e1/lecture')
    expect(within(items[2]!).getByRole('link', { name: 'Lecture: Episode Two' })).toHaveAttribute('href', '/course/sch/c1/e2/lecture')
    for (const right of [items[1]!, items[3]!, items[4]!]) expect(within(right).queryByRole('link')).toBeNull()
  })

  it('names the link "Lecture" alone until the catalogue names the episode', async () => {
    await scored({ mc: true }, null)
    expect(within(review()[0]!).getByRole('link', { name: 'Lecture' })).toHaveAttribute('href', '/course/sch/c1/e1/lecture')
  })

  it('Take a new test draws again: the answers are cleared, the inputs open, and focus goes to the title', async () => {
    const { user } = await scored()
    const before = JSON.parse(sessionStorage.getItem(attemptKey('c1', 's1'))!) as { seed: string; submitted: boolean }
    expect(before.submitted).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Take a new test' }))
    expect(screen.queryByText(/^Your score:/)).toBeNull()
    expect(screen.queryByRole('list', { name: 'Review' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(count()).toHaveTextContent('1 of 5 answered')
    expect(screen.getByRole('textbox', { name: 'How many slices?' })).toBeEnabled()
    expect(screen.getByRole('textbox', { name: 'How many slices?' })).toHaveValue('')
    const after = JSON.parse(sessionStorage.getItem(attemptKey('c1', 's1'))!) as { seed: string; submitted: boolean }
    expect(after.seed).not.toBe(before.seed)
    expect(after.submitted).toBe(false)
  })
})

describe('what is kept for the browser tab', () => {
  it('brings the answers back when the page is opened again, and the same draw', async () => {
    const user = userEvent.setup()
    const first = open(ok(BIG))
    await group(20, 20)
    const prompts = () => screen.getAllByRole('textbox').map((b) => b.getAttribute('aria-label') ?? (b as HTMLInputElement).labels?.[0]?.textContent)
    const drawn = prompts()
    await user.type(screen.getAllByRole('textbox')[2]!, '41')
    first.unmount()
    open(ok(BIG))
    await group(20, 20)
    expect(prompts()).toEqual(drawn)
    expect(screen.getAllByRole('textbox')[2]).toHaveValue('41')
    expect(count()).toHaveTextContent('1 of 20 answered')
  })

  it('brings the score back too, and leaves focus where it was', async () => {
    const user = userEvent.setup()
    const first = open(ok(BANK))
    await answerAll(user, { mc: true })
    await user.click(submit())
    await screen.findByText('Your score: 4 of 5')
    first.unmount()
    open(ok(BANK))
    const score = await screen.findByRole('heading', { level: 2, name: 'Your score: 4 of 5' })
    expect(score).not.toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Basil' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Basil' })).toBeDisabled()
  })

  it('keeps each test apart: the final starts fresh beside a season test in progress', async () => {
    const user = userEvent.setup()
    const first = open(ok(NO_ORDER))
    await user.click(within(await group(1, 4)).getByRole('radio', { name: 'Corn' }))
    first.unmount()
    open(ok(NO_ORDER), { season: null })
    await group(1, 4)
    expect(count()).toHaveTextContent('0 of 4 answered')
    await waitFor(() => expect(sessionStorage.getItem(attemptKey('c1', null))).not.toBeNull())
  })
})
