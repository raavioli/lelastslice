// A short listing in plain monospace, its language named, with a copy
// button. No highlighter: the listings are short and their comments carry
// the explanation (docs/specs/episode-pages.md, "Lecture page").
import type { Code } from '@lelastslice/course-format/types'
import { useEffect, useState } from 'react'

export function CodeBlock({ code, copy = true }: { code: Code; copy?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(t)
  }, [state])
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(code.source)
      setState('copied')
    } catch {
      setState('failed')
    }
  }
  return (
    <figure className="code-block">
      <figcaption>
        <span className="code-lang">{code.language}</span>
        {copy && (
          <button type="button" className="code-copy no-print" onClick={() => void onCopy()}>
            {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy code'}
          </button>
        )}
        <span className="sr-only" aria-live="polite">
          {state === 'copied' ? 'Code copied' : state === 'failed' ? 'The code could not be copied' : ''}
        </span>
      </figcaption>
      {/* A long line scrolls inside the block, which takes focus so a keyboard can scroll it. */}
      <pre tabIndex={0} role="group" aria-label={`Code in ${code.language}`}>
        <code>{code.source.trimEnd()}</code>
      </pre>
    </figure>
  )
}
