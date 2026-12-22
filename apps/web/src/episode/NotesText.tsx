// Notes text, drawn (docs/specs/episode-pages.md, "Notes text"): paragraphs, lists, quotes, bold, inline code and the
// four marks. It reads the text with the parser the validator uses, so a note that passed the validator is drawn as its
// author checked it, and it builds elements from the result: nothing in a note is ever handed to the browser as HTML.
import { MARKS, parseNotes, type Inline, type MarkName } from '@lelastslice/course-format/notes'
import type { ReactNode } from 'react'

const LABELS = Object.fromEntries(MARKS.map((m) => [m.name, m.label])) as Record<MarkName, string | null>

/**
 * One mark. A fill alone is too faint to tell from the page, and says nothing in grey or to a screen reader, so each
 * mark carries a cue of its own: a term is a definition, a kitchen word is emphasised, and a mistake or a takeaway is
 * strong and starts with its label, which is text in the page.
 */
function Mark({ name, children }: { name: MarkName; children: ReactNode }) {
  const label = LABELS[name]
  return (
    <mark className={`note-mark note-mark-${name}`}>
      {name === 'term' ? (
        <dfn>{children}</dfn>
      ) : name === 'kitchen' ? (
        <em>{children}</em>
      ) : (
        <strong>
          {label !== null && <span className="note-mark-label">{label}</span>} {children}
        </strong>
      )}
    </mark>
  )
}

/** Inline parts only, with no paragraph wrapper. */
export function NotesInline({ nodes }: { nodes: Inline[] }) {
  return <>{inline(nodes)}</>
}

// The parts are numbered by where they stand: the text of a note never changes while it is shown.
function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.kind) {
      case 'text':
        return n.text
      case 'bold':
        return <strong key={i}>{inline(n.children)}</strong>
      case 'code':
        return (
          <code key={i} className="note-code">
            {n.text}
          </code>
        )
      case 'mark':
        return (
          <Mark key={i} name={n.name}>
            {inline(n.children)}
          </Mark>
        )
    }
  })
}

/** Notes text as blocks. `lead` opens the first paragraph, as "Answer:" does; before a list or a quote it stands alone. */
export function NotesText({ text, lead }: { text: string; lead?: ReactNode }) {
  const { blocks } = parseNotes(text)
  const alone = lead !== undefined && blocks[0]?.kind !== 'paragraph'
  return (
    <>
      {alone && <p>{lead}</p>}
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'paragraph':
            return (
              <p key={i}>
                {i === 0 && lead !== undefined && <>{lead} </>}
                {inline(b.inlines)}
              </p>
            )
          case 'bullets':
            return (
              <ul key={i} className="note-list">
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            )
          case 'numbers':
            return (
              <ol key={i} className="note-list">
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ol>
            )
          case 'quote':
            return (
              <blockquote key={i} className="note-quote">
                {b.paragraphs.map((para, j) => (
                  <p key={j}>{inline(para)}</p>
                ))}
              </blockquote>
            )
        }
      })}
    </>
  )
}
