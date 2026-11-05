// A formula written in TeX, drawn by KaTeX (MIT) on the client. The output
// carries MathML for screen readers; a formula KaTeX cannot read shows its
// source in place of breaking the page.
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { useMemo } from 'react'

export function Formula({ tex }: { tex: string }) {
  // trust stays off (the default), so the TeX can add no links, styles or HTML.
  const html = useMemo(() => katex.renderToString(tex, { displayMode: true, throwOnError: false, output: 'htmlAndMathml' }), [tex])
  // A wide formula scrolls inside its box, which takes focus so a keyboard can scroll it.
  return <div className="formula" role="group" aria-label="Formula" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
}
