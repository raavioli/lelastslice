// The inputs of one question, for every question kind of the format: the
// choices, the box or the steps to order. It holds no answer of its own and
// checks nothing; the practice check on an episode's Practice page (PracticeCheck.tsx)
// and the test page (testpage/TestPage.tsx) each keep the reply and decide when to mark it.
import type { Question } from '@lelastslice/course-format/types'
import { useId } from 'react'
import type { Reply } from './check'
import { CodeBlock } from './CodeBlock'
import { OrderList } from './OrderList'

export function QuestionInput({ q, reply, onChange }: { q: Question; reply: Reply; onChange: (r: Reply) => void }) {
  const id = useId()
  const prompt = `${id}-prompt`
  switch (q.kind) {
    case 'multiple-choice':
    case 'spot-the-mistake': {
      const options = q.kind === 'multiple-choice' ? q.choices : q.lines
      return (
        <fieldset className="choices">
          <legend>{q.prompt}</legend>
          {options.map((o, i) => (
            <label key={i} className="choice">
              <input type="radio" name={id} checked={reply === i} onChange={() => onChange(i)} /> {q.kind === 'spot-the-mistake' ? (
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
    }
    case 'number':
      // The standard keyboard, not a number keypad: a keypad need not carry a minus key, and answers can be negative
      // (docs/specs/episode-pages.md, "Practice page", "Typing a number"). The reply is read by check.ts: a point for
      // decimals, and a reply with a comma is refused.
      return (
        <>
          <label className="q-prompt" htmlFor={`${id}-in`}>
            {q.prompt}
          </label>
          <input id={`${id}-in`} className="q-input" type="text" inputMode="text" autoComplete="off" spellCheck={false} value={typeof reply === 'string' ? reply : ''} onChange={(e) => onChange(e.target.value)} />
        </>
      )
    case 'predict-output':
      return (
        <>
          <p id={prompt} className="q-prompt">
            {q.prompt}
          </p>
          <CodeBlock code={q.code} copy={false} />
          <label className="q-label" htmlFor={`${id}-in`}>
            What it prints
          </label>
          <textarea id={`${id}-in`} className="q-input q-output" rows={2} autoComplete="off" spellCheck={false} aria-describedby={prompt} value={typeof reply === 'string' ? reply : ''} onChange={(e) => onChange(e.target.value)} />
        </>
      )
    case 'order':
      return (
        <>
          <p className="q-prompt">{q.prompt}</p>
          <OrderList label="Steps, in your order" steps={Array.isArray(reply) ? reply : q.answer} onChange={onChange} />
        </>
      )
  }
}
