// The cheat sheet: four blocks on one sheet that prints to one page.
import type { Handout } from '@lelastslice/course-format/types'
import { useId, type ReactNode } from 'react'
import { Button } from '../design'
import { CodeBlock } from './CodeBlock'
import { Formula } from './Formula'

function Block({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="sheet-block" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  )
}

export function HandoutPage({ handout }: { handout: Handout }) {
  return (
    <div className="handout">
      <div className="sheet paper">
        <Block title="The kitchen picture">
          <p>{handout.kitchenPicture.text}</p>
        </Block>
        <Block title="The mechanism">
          <ol className="note-steps">
            {handout.mechanism.steps.map((s, i) => (
              <li key={i}>{s.text}</li>
            ))}
          </ol>
        </Block>
        <Block title="Formula and code">
          <div className="formula-code">
            <Formula tex={handout.formulaAndCode.formula.tex} />
            <CodeBlock code={handout.formulaAndCode.code} />
          </div>
        </Block>
        <Block title="The catch">
          <p>{handout.theCatch.text}</p>
        </Block>
      </div>
      <p className="no-print">
        <Button onClick={() => window.print()}>Print this sheet</Button>
      </p>
    </div>
  )
}
