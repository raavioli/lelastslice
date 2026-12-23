// Formulas page (LLS-101): the lecture's formula beside code, the same block as on the cheat sheet.
import type { Lecture } from '@lelastslice/course-format/types'
import { useId } from 'react'
import type { FigureHome } from './api'
import { CodeBlock } from './CodeBlock'
import { Figure } from './Figure'
import { Formula } from './Formula'

export function FormulasPage({ lecture, figures }: { lecture: Lecture; figures: FigureHome }) {
  const id = useId()
  const fc = lecture.notes.formulaBesideCode
  return (
    <div className="formulas-page">
      <section className="formulas" aria-labelledby={id}>
        <h2 id={id}>The formula and its code</h2>
        <p className="formulas-lead">One formula from this lecture, then the same working as code you can run.</p>
        <div className="formula-code">
          <Formula tex={fc.formula.tex} />
          <CodeBlock code={fc.code} />
          {fc.figure && <Figure figure={fc.figure} home={figures} />}
        </div>
      </section>
    </div>
  )
}