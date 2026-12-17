// The cheat sheet: four blocks on one sheet that prints to one page. Its text is notes text, drawn by NotesText.
import type { Handout } from '@lelastslice/course-format/types'
import { useId, type ReactNode } from 'react'
import { Button } from '../design'
import type { FigureHome } from './api'
import { CodeBlock } from './CodeBlock'
import { Figure } from './Figure'
import { Formula } from './Formula'
import { NotesText } from './NotesText'

function Block({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="sheet-block" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  )
}

/** The cheat sheet; `figures` names the episode its still figures belong to. */
export function HandoutPage({ handout, figures }: { handout: Handout; figures: FigureHome }) {
  return (
    <div className="handout">
      <div className="sheet paper">
        <Block title="The kitchen picture">
          <NotesText text={handout.kitchenPicture.text} />
          {handout.kitchenPicture.figure && <Figure figure={handout.kitchenPicture.figure} home={figures} />}
        </Block>
        <Block title="The mechanism">
          <ol className="note-steps">
            {handout.mechanism.steps.map((s, i) => (
              <li key={i}>
                <NotesText text={s.text} />
                {s.figure && <Figure figure={s.figure} home={figures} />}
              </li>
            ))}
          </ol>
        </Block>
        <Block title="Formula and code">
          <div className="formula-code">
            <Formula tex={handout.formulaAndCode.formula.tex} />
            <CodeBlock code={handout.formulaAndCode.code} />
            {handout.formulaAndCode.figure && <Figure figure={handout.formulaAndCode.figure} home={figures} />}
          </div>
        </Block>
        <Block title="The catch">
          <NotesText text={handout.theCatch.text} />
          {handout.theCatch.figure && <Figure figure={handout.theCatch.figure} home={figures} />}
        </Block>
      </div>
      <p className="no-print">
        <Button onClick={() => window.print()}>Print this sheet</Button>
      </p>
    </div>
  )
}
