// The lecture's practice check: each question answers at once and stores
// nothing (docs/specs/episode-pages.md, "Lecture page").
import type { Question } from '@lelastslice/course-format/types'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../design'
import { answerText, isRight, parseNumber, shuffled, type Reply } from './check'
import { CodeBlock } from './CodeBlock'
import { OrderList } from './OrderList'

type Result = 'right' | 'wrong' | 'empty' | null

const EMPTY: Record<Question['kind'], string> = {
  'multiple-choice': 'Pick an answer first.',
  'spot-the-mistake': 'Pick a line first.',
  number: 'Type a number first.',
  'predict-output': 'Type what it prints first.',
  order: '',
}

const startReply = (q: Question): Reply => (q.kind === 'order' ? shuffled(q.id, q.answer) : q.kind === 'number' || q.kind === 'predict-output' ? '' : null)

function isEmpty(q: Question, reply: Reply): boolean {
  if (q.kind === 'number') return parseNumber(typeof reply === 'string' ? reply : '') === null
  if (q.kind === 'predict-output') return typeof reply !== 'string' || reply.trim() === ''
  if (q.kind === 'order') return false
  return reply === null
}

function QuestionForm({ q }: { q: Question }) {
  const id = useId()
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
    setResult(isEmpty(q, reply) ? 'empty' : isRight(q, reply) ? 'right' : 'wrong')
  }
  const prompt = `${id}-prompt`

  let body: ReactNode
  switch (q.kind) {
    case 'multiple-choice':
    case 'spot-the-mistake': {
      const options = q.kind === 'multiple-choice' ? q.choices : q.lines
      body = (
        <fieldset className="choices">
          <legend>{q.prompt}</legend>
          {options.map((o, i) => (
            <label key={i} className="choice">
              <input type="radio" name={id} checked={reply === i} onChange={() => setReply(i)} /> {q.kind === 'spot-the-mistake' ? (
                <>
                  {`Line ${i + 1}: `}
                  <code>{o}</code>
                </>
              ) : (
                o
              )}
            </label>
          ))}
        </fieldset>
      )
      break
    }
    case 'number':
      body = (
        <>
          <label className="q-prompt" htmlFor={`${id}-in`}>
            {q.prompt}
          </label>
          <input id={`${id}-in`} className="q-input" type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={typeof reply === 'string' ? reply : ''} onChange={(e) => setReply(e.target.value)} />
        </>
      )
      break
    case 'predict-output':
      body = (
        <>
          <p id={prompt} className="q-prompt">
            {q.prompt}
          </p>
          <CodeBlock code={q.code} copy={false} />
          <label className="q-label" htmlFor={`${id}-in`}>
            What it prints
          </label>
          <textarea id={`${id}-in`} className="q-input q-output" rows={2} autoComplete="off" spellCheck={false} aria-describedby={prompt} value={typeof reply === 'string' ? reply : ''} onChange={(e) => setReply(e.target.value)} />
        </>
      )
      break
    case 'order':
      body = (
        <>
          <p className="q-prompt">{q.prompt}</p>
          <OrderList label="Steps, in your order" steps={Array.isArray(reply) ? reply : q.answer} onChange={setReply} />
        </>
      )
      break
  }

  const message = result === 'right' ? 'Right.' : result === 'wrong' ? 'Not quite.' : result === 'empty' ? EMPTY[q.kind] : ''
  return (
    <form className="question" onSubmit={onSubmit} noValidate>
      {body}
      <div className="q-actions">
        <Button type="submit">Check</Button>
        <p role="status" className={`q-feedback${result ? ` q-${result}` : ''}`}>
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
