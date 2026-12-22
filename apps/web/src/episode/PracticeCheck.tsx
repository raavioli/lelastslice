// An episode's practice check, on its Practice page: each question answers at
// once and stores nothing (docs/specs/episode-pages.md, "Practice page"). The
// inputs of a question are QuestionInput's, which the test page shares.
import type { Question } from '@lelastslice/course-format/types'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../design'
import { answerText, COMMA_MESSAGE, hasComma, isEmpty, isRight, shuffled, type Reply } from './check'
import { QuestionInput } from './QuestionInput'

// 'comma': a number typed with a comma, which is refused and not marked (founder ruling 2026-12-19).
type Result = 'right' | 'wrong' | 'empty' | 'comma' | null

const EMPTY: Record<Question['kind'], string> = {
  'multiple-choice': 'Pick an answer first.',
  'spot-the-mistake': 'Pick a line first.',
  number: 'Type a number first.',
  'predict-output': 'Type what it prints first.',
  order: '',
}

const startReply = (q: Question): Reply => (q.kind === 'order' ? shuffled(q.id, q.answer) : q.kind === 'number' || q.kind === 'predict-output' ? '' : null)

function QuestionForm({ q }: { q: Question }) {
  const [reply, setReplyState] = useState<Reply>(() => startReply(q))
  const [result, setResult] = useState<Result>(null)
  const [shown, setShown] = useState(false)
  const answerEl = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (shown) answerEl.current?.focus()
  }, [shown])
  // A changed answer has not been checked yet.
  const setReply = (r: Reply) => {
    setReplyState(r)
    setResult(null)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const comma = q.kind === 'number' && typeof reply === 'string' && hasComma(reply)
    setResult(comma ? 'comma' : isEmpty(q, reply) ? 'empty' : isRight(q, reply) ? 'right' : 'wrong') // rule: comma-is-refused-not-marked
  }
  const message = result === 'right' ? 'Right.' : result === 'wrong' ? 'Not quite.' : result === 'comma' ? COMMA_MESSAGE : result === 'empty' ? EMPTY[q.kind] : ''
  return (
    <form className="question" onSubmit={onSubmit} noValidate>
      <QuestionInput q={q} reply={reply} onChange={setReply} />
      <div className="q-actions">
        <Button type="submit">Check</Button>
        <p role="status" className={`q-feedback${result ? ` q-${result === 'comma' ? 'empty' : result}` : ''}`}>
          {message}
        </p>
        {result === 'wrong' && !shown && <Button onClick={() => setShown(true)}>Show the answer</Button>}
      </div>
      {/* The button that showed it is gone, so focus moves here. */}
      {shown && (
        <p className="q-answer" tabIndex={-1} ref={answerEl}>
          {`The answer: ${answerText(q)}`}
        </p>
      )}
    </form>
  )
}

export function PracticeCheck({ questions }: { questions: Question[] }) {
  return (
    <section className="practice paper" aria-labelledby="practice-check">
      <h2 id="practice-check">Practice check</h2>
      <p className="practice-note">Each answer is checked at once. Nothing is saved.</p>
      <ol className="questions">
        {questions.map((q) => (
          <li key={q.id}>
            <QuestionForm q={q} />
          </li>
        ))}
      </ol>
    </section>
  )
}
