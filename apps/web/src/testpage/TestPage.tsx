// A practice test, untimed: a season's test at
// /course/:school/:course/seasons/:season/test, or the course's final exam at
// /course/:school/:course/test (docs/specs/practice-tests.md, "The test
// page"). The Test window loads this module on demand. The learner's device
// draws the test from the bank, checks the answers and keeps the test in
// progress for the browser tab; nothing is sent to the server.
import type { Test, TestQuestion } from '@lelastslice/course-format/types'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import type { Catalogue } from '../catalogue'
import { Button, Highlight } from '../design'
import { pageUrl } from '../episode/api'
import { answerText, COMMA_MESSAGE, replyText, type Reply } from '../episode/check'
import { QuestionInput } from '../episode/QuestionInput'
import { NotFound } from '../pages'
import { findCourse } from '../windows/courses'
import { fetchTest, testTitle, type TestAt } from './api'
import { loadAttempt, newSeed, saveAttempt, sessionStore, type Attempt } from './attempt'
import { draw } from './draw'
import { answered, heldReplies, isBlank, score, unread, type Scored } from './score'
import '../episode/episode.css'
import './testpage.css'

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ready'; bank: Test }

/** While the test page and its bank load. */
export function TestLoading() {
  return (
    <p role="status" className="status">
      Loading the test...
    </p>
  )
}

export function TestPage({ school, course, season, catalogue }: TestAt & { catalogue: Catalogue | null }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [tries, setTries] = useState(0)

  useEffect(() => {
    const ac = new AbortController()
    setLoad({ state: 'loading' })
    fetchTest(course, season, ac.signal).then(
      (bank) => !ac.signal.aborted && setLoad(bank ? { state: 'ready', bank } : { state: 'missing' }),
      (err: unknown) => !ac.signal.aborted && setLoad({ state: 'error', message: err instanceof Error ? err.message : 'Unknown error' }),
    )
    return () => ac.abort()
  }, [course, season, tries])

  const at: TestAt = { school, course, season }
  const title = testTitle(catalogue, at)
  const ready = load.state === 'ready'
  useEffect(() => {
    if (!ready) return
    const before = document.title
    document.title = title
    return () => {
      document.title = before
    }
  }, [title, ready])

  // The address names the school too: a course the catalogue does not list there is not on the menu, whatever the server holds for its slug.
  const unlisted = catalogue !== null && !findCourse(catalogue, `${school}/${course}`) // rule: test-needs-its-school
  if (load.state === 'missing' || unlisted) return <NotFound />
  if (load.state === 'loading') return <TestLoading />
  if (load.state === 'error') {
    return (
      <div className="test-failed">
        <p role="alert" className="status error">
          Could not load this test: {load.message}
        </p>
        <Button onClick={() => setTries((n) => n + 1)}>Try again</Button>
      </div>
    )
  }
  return <Taking key={`${course}/${season ?? ''}`} at={at} bank={load.bank} catalogue={catalogue} title={title} />
}

const fresh = (): Attempt => ({ seed: newSeed(), replies: {}, submitted: false })
const VERDICT = { right: 'Right.', wrong: 'Not quite.', blank: 'Not answered.', words: 'Not a number.', comma: 'Has a comma, so not marked.' }
const WORDS_MESSAGE = 'Words in a number box do not count: type a number, like 12 or -0.5.'

function Taking({ at, bank, catalogue, title }: { at: TestAt; bank: Test; catalogue: Catalogue | null; title: string }) {
  const uid = useId()
  // The test kept for this browser tab, or a fresh draw.
  const [attempt, setAttempt] = useState<Attempt>(() => {
    const store = sessionStore()
    return (store && loadAttempt(store, at.course, at.season)) ?? fresh()
  })
  // How many times Submit has found blanks since the last time none was left: 0 shows no warning.
  const [warnings, setWarnings] = useState(0)
  // What the number boxes held at that press of Submit: words, a comma. The warning says a sentence for each, and
  // keeps to it until the next press: a box read at every key would call "-", on its way to "-0.5", words.
  const [said, setSaid] = useState({ words: false, comma: false })
  useEffect(() => {
    const store = sessionStore()
    if (store) saveAttempt(store, at.course, at.season, attempt)
  }, [attempt, at.course, at.season])

  const questions = useMemo(() => draw(bank.questions, attempt.seed), [bank, attempt.seed])
  const replies = useMemo(() => heldReplies(questions, attempt.seed, attempt.replies), [questions, attempt.seed, attempt.replies])
  const total = questions.length
  const blanks = questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => isBlank(q, replies[q.id]))
  const result = attempt.submitted ? score(questions, replies) : null

  const found = findCourse(catalogue, `${at.school}/${at.course}`)
  const seasonAt = found && at.season !== null ? found.course.seasons.findIndex((s) => s.slug === at.season) : -1
  const kicker = !found ? null : at.season === null ? found.school.title : seasonAt >= 0 ? `${found.course.title}. Season ${seasonAt + 1}.` : found.course.title
  const episodeTitle = (slug: string) => found?.course.seasons.flatMap((s) => s.episodes).find((e) => e.slug === slug)?.title

  const heading = useRef<HTMLHeadingElement>(null)
  const scoreEl = useRef<HTMLHeadingElement>(null)
  // Focus follows what the learner just did, never a test brought back from the tab's storage: the score once
  // Submit put it there (its button is gone by then), the title once "Take a new test" cleared the page.
  const moveTo = useRef<'score' | 'title' | null>(null)
  useEffect(() => {
    const to = moveTo.current
    moveTo.current = null
    if (to === 'score') scoreEl.current?.focus() // rule: submit-moves-focus-to-score
    if (to === 'title') {
      const h = heading.current
      const body = h?.closest('.win-body')
      if (body) body.scrollTop = 0
      h?.focus({ preventScroll: true })
    }
  }, [attempt.submitted, attempt.seed])

  // The warning comes up under Submit, at the foot of a long page, where it would sit out of view: every press
  // of Submit that finds a blank brings it back into view.
  const blanksEl = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (warnings > 0) blanksEl.current?.scrollIntoView?.({ block: 'nearest' }) // rule: blanks-warning-comes-into-view
  }, [warnings])
  // Once no blank is left the warning is over: a box emptied later says nothing until Submit is pressed again.
  const none = blanks.length === 0
  useEffect(() => {
    if (none) setWarnings(0) // rule: filled-blanks-end-the-warning
  }, [none])

  const setReply = (q: TestQuestion, r: Reply) => {
    if (attempt.submitted) return // rule: scored-test-is-locked
    setAttempt((a) => ({ ...a, replies: { ...heldReplies(questions, a.seed, a.replies), [q.id]: r } }))
  }
  const finish = () => {
    moveTo.current = 'score'
    setWarnings(0)
    setAttempt((a) => ({ ...a, replies: heldReplies(questions, a.seed, a.replies), submitted: true }))
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (attempt.submitted) return
    // With blanks left, Submit only says so; "Submit anyway" is the learner's choice to leave them.
    if (blanks.length > 0) {
      setWarnings((n) => n + 1) // rule: submit-warns-of-blanks
      const why = blanks.map(({ q }) => unread(q, replies[q.id]))
      setSaid({ words: why.includes('words'), comma: why.includes('comma') }) // rule: warning-sentences-settle-at-submit
    } else finish()
  }
  // Enter in a number box or on a choice would submit the whole test half done; only the Submit button submits.
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault() // rule: enter-does-not-submit
  }
  const again = () => {
    moveTo.current = 'title'
    setWarnings(0)
    setAttempt(fresh())
  }
  const groupId = (n: number) => `${uid}-q${n}`
  const goTo = (n: number) => (e: MouseEvent) => {
    e.preventDefault()
    document.getElementById(groupId(n))?.querySelector<HTMLElement>('input, textarea, button')?.focus()
  }

  const firstBlank = blanks[0]
  const warning = warnings > 0 && firstBlank ? firstBlank : null
  return (
    <div className="episode-page test-page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Campus</Link>
          </li>
          <li>
            <Link to={`/course/${encodeURIComponent(at.school)}/${encodeURIComponent(at.course)}`}>{found?.course.title ?? 'Roadmap'}</Link>
          </li>
          <li aria-current="page">{at.season === null ? 'Final exam' : 'Season test'}</li>
        </ol>
      </nav>
      <header className="episode-head">
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 ref={heading} tabIndex={-1} className="test-title">
          <Highlight>{title}</Highlight>
        </h1>
        <p className="summary">
          {bank.questions.length > total ? `${total} questions, drawn from the ${bank.questions.length} of this test. ` : `${total} ${total === 1 ? 'question' : 'questions'}. `}
          No clock. Nothing is checked until you submit.
        </p>
      </header>

      {result && (
        <section className="test-result paper" aria-labelledby={`${uid}-score`}>
          <h2 id={`${uid}-score`} ref={scoreEl} tabIndex={-1} className="test-score">
            {`Your score: ${result.right} of ${result.total}`}
          </h2>
          <h3 id={`${uid}-review`}>Review</h3>
          <ol className="test-review" aria-labelledby={`${uid}-review`}>
            {result.items.map((item) => (
              <ReviewItem key={item.q.id} item={item} lecture={pageUrl(at.school, at.course, item.q.episode, 'lecture')} episode={episodeTitle(item.q.episode)} />
            ))}
          </ol>
          <Button primary onClick={again}>
            Take a new test
          </Button>
        </section>
      )}

      <form key={attempt.seed} className={`test-form${result ? ' test-locked' : ''}`} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate aria-label={result ? 'Your answers' : 'Questions'}>
        {result && <h2 className="test-answers">Your answers</h2>}
        {questions.map((q, i) => (
          <fieldset key={q.id} id={groupId(i + 1)} className="test-q question" disabled={!!result}>
            <legend className="test-q-number">{`Question ${i + 1} of ${total}`}</legend>
            <QuestionInput q={q} reply={replies[q.id] ?? null} onChange={(r) => setReply(q, r)} />
          </fieldset>
        ))}
        {!result && (
          <div className="test-actions">
            <div className="q-actions">
              <Button primary type="submit">
                Submit
              </Button>
              <p className="test-count" data-testid="test-count" role="status">{`${answered(questions, replies)} of ${total} answered`}</p>
            </div>
            <div className={warning ? 'test-blanks' : undefined} ref={blanksEl}>
              {/* The alert is on the page from the start and empty, so a screen reader hears what is put in it. The
                  key puts the words in afresh on every Submit, which says them again. */}
              <div role="alert">
                {warning && (
                  <p key={warnings}>
                    {blanks.length === 1 ? '1 question has no answer.' : `${blanks.length} questions have no answer.`}
                    {said.words && ` ${WORDS_MESSAGE}`}
                    {said.comma && ` ${COMMA_MESSAGE}`}
                  </p> // rule: every-submit-says-the-warning-again
                )}
              </div>
              {warning && (
                <div className="q-actions">
                  <a href={`#${groupId(warning.n)}`} onClick={goTo(warning.n)}>{`Go to question ${warning.n}`}</a>
                  <Button onClick={finish}>Submit anyway</Button>
                </div>
              )}
            </div>
          </div>
        )}
      </form>
    </div>
  )
}

function ReviewItem({ item, lecture, episode }: { item: Scored; lecture: string; episode: string | undefined }) {
  // Words or a comma typed in a number box are a blank, but the learner did type them: the review shows them and says why they did not count.
  const why = unread(item.q, item.reply)
  const verdict = item.right ? 'right' : (why ?? (item.blank ? 'blank' : 'wrong'))
  return (
    <li className={`review-item review-${why ? 'blank' : verdict}`}>
      <p className="review-q">
        <strong>{`Question ${item.number}: ${VERDICT[verdict]}`}</strong> {item.q.prompt}
      </p>
      {(!item.blank || why) && <p className="review-line">{`Your answer: ${replyText(item.q, item.reply)}`}</p>}
      {!item.right && (
        <>
          <p className="review-line">{`The answer: ${answerText(item.q)}`}</p>
          <p className="review-line">
            {/* Until the catalogue names the episode, the link says where it goes and no more. */}
            <Link to={lecture}>{episode ? `Lecture: ${episode}` : 'Lecture'}</Link>
          </p>
        </>
      )}
    </li>
  )
}
