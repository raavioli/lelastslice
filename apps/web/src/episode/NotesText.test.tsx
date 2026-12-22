// NotesText draws notes text (docs/specs/episode-pages.md, "Notes text"): the blocks and inline parts the shared
// parser gives, each mark with a cue besides its colour, and never through innerHTML.
import { MARKS, parseNotes } from '@lelastslice/course-format/notes'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NotesInline, NotesText } from './NotesText'
import source from './NotesText.tsx?raw'

const show = (text: string) => render(<NotesText text={text} />).container

describe('blocks', () => {
  it('draws each paragraph as a paragraph', () => {
    const box = show('First line\nstill the first.\n\nSecond.')
    expect([...box.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['First line still the first.', 'Second.'])
  })

  it('draws a bullet list and a numbered list as lists, each item a list item', () => {
    const box = show('- flour\n- water\n\n1. weigh\n2. mix\n3. bake')
    const [bullets, numbers] = screen.getAllByRole('list')
    expect(bullets!.tagName).toBe('UL')
    expect(numbers!.tagName).toBe('OL')
    expect(within(bullets!).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['flour', 'water'])
    expect(within(numbers!).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['weigh', 'mix', 'bake'])
    expect(box.querySelectorAll('li li')).toHaveLength(0)
  })

  it('draws a block quote as a quote that holds its paragraphs', () => {
    show('> Mise en place.\n>\n> Always.')
    const quote = screen.getByRole('blockquote')
    expect(quote.tagName).toBe('BLOCKQUOTE')
    expect([...quote.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Mise en place.', 'Always.'])
  })
})

describe('NotesInline', () => {
  it('draws inline parts, code and bold kept, with no paragraph of its own', () => {
    const { blocks } = parseNotes('A **bold** word and `code`.')
    const inlines = blocks[0]!.kind === 'paragraph' ? blocks[0]!.inlines : []
    const { container } = render(<NotesInline nodes={inlines} />)
    expect(container.querySelector('p')).toBeNull()
    expect(container.querySelector('strong')).toHaveTextContent(/^bold$/)
    expect(container.querySelector('code.note-code')).toHaveTextContent(/^code$/)
    expect(container.textContent).toBe('A bold word and code.')
  })
})

describe('inline parts', () => {
  it('draws bold as strong and inline code as code', () => {
    const box = show("A **bold** word and `'<f'`.")
    expect(box.querySelector('strong')).toHaveTextContent(/^bold$/)
    expect(box.querySelector('code')).toHaveTextContent("'<f'")
    expect(box.querySelector('p')).toHaveTextContent("A bold word and '<f'.")
  })

  it('shows the signs that are not markup as written', () => {
    const text = 'So v_1, 3 * 4, [|V| x d], x < 5 and _this_.'
    expect(show(text).querySelector('p')!.textContent).toBe(text)
  })
})

describe('marks: each has its own cue besides colour', () => {
  it('a term is a definition, in a mark, with no label', () => {
    const box = show('A ==term:vector== is a list.')
    const term = screen.getByRole('term')
    expect(term.tagName).toBe('DFN')
    expect(term).toHaveTextContent(/^vector$/)
    expect(term.closest('mark')).toHaveClass('note-mark', 'note-mark-term')
    expect(box.querySelector('.note-mark-label')).toBeNull()
    expect(box.querySelector('p')!.textContent).toBe('A vector is a list.')
  })

  it('a kitchen word is emphasised, in a mark, with no label', () => {
    const box = show('The ==kitchen:pizza cutter== does it.')
    const mark = box.querySelector('mark.note-mark-kitchen')!
    expect(mark.querySelector('em')).toHaveTextContent(/^pizza cutter$/)
    expect(box.querySelector('.note-mark-label')).toBeNull()
  })

  it.each([
    { name: 'careful', label: 'Watch out:' },
    { name: 'takeaway', label: 'Takeaway:' },
  ])('a $name mark starts with the words "$label", written by the app, and is strong', (c) => {
    const box = show(`Before. ==${c.name}:Mind the **gap**.== After.`)
    const mark = box.querySelector(`mark.note-mark-${c.name}`)!
    expect(mark).toHaveClass('note-mark')
    // The label is text in the page, not CSS: a screen reader, a copy and a grey print all carry it.
    expect(mark.textContent).toBe(`${c.label} Mind the gap.`)
    expect(mark.querySelector('.note-mark-label')).toHaveTextContent(c.label)
    expect(mark.firstElementChild!.tagName).toBe('STRONG')
    expect(box.querySelector('p')!.textContent).toBe(`Before. ${c.label} Mind the gap. After.`)
  })

  it('every mark of the format is drawn, with the label the format gives it', () => {
    const box = show(MARKS.map((m) => `==${m.name}:words==`).join(' and '))
    const drawn = [...box.querySelectorAll('mark')]
    expect(drawn).toHaveLength(MARKS.length)
    drawn.forEach((mark, i) => {
      const m = MARKS[i]!
      expect(mark).toHaveClass(`note-mark-${m.name}`)
      expect(mark.querySelector('.note-mark-label')?.textContent ?? null).toBe(m.label)
      // Each mark holds a cue element of its own: a definition, emphasis or strong.
      expect(mark.querySelector('dfn, em, strong'), m.name).not.toBeNull()
    })
  })

  it('draws marks inside list items and quotes', () => {
    show('- a ==term:vector==\n\n> a ==takeaway:line==')
    expect(within(screen.getByRole('listitem')).getByRole('term')).toHaveTextContent('vector')
    expect(within(screen.getByRole('blockquote')).getByText('Takeaway:')).toBeInTheDocument()
  })
})

describe('the lead', () => {
  it('opens the first paragraph', () => {
    const box = render(<NotesText text={'Sample answer 7.\n\nMore.'} lead={<strong>Answer:</strong>} />).container
    expect([...box.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Answer: Sample answer 7.', 'More.'])
  })

  it('stands in a paragraph of its own before a list', () => {
    const box = render(<NotesText text={'- seven'} lead={<strong>Answer:</strong>} />).container
    expect(box.firstElementChild!.tagName).toBe('P')
    expect(box.firstElementChild).toHaveTextContent(/^Answer:$/)
    expect(screen.getByRole('listitem')).toHaveTextContent('seven')
  })
})

describe('nothing in the text becomes an element by itself', () => {
  it('shows HTML in the text as text', () => {
    const text = 'A <img src=x onerror=alert(1)> and <b>bold</b> and <script>x</script>.'
    const box = show(text)
    expect(box.querySelector('img, b, script')).toBeNull()
    expect(box.querySelector('p')!.textContent).toBe(text)
  })

  it('shows text outside the subset rather than breaking the page', () => {
    const box = show('# Title\n\nA [link](https://example.com) and ==yellow:word== and *slant* and ==term:== and **open')
    expect(box.querySelector('h1, a, mark, em, strong')).toBeNull()
    // Each refused piece is on the page with the signs its author typed.
    expect([...box.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['# Title', 'A [link](https://example.com) and ==yellow:word== and *slant* and ==term:== and **open'])
  })

  it('is built from elements: the component never sets HTML', () => {
    expect(source).toContain('parseNotes')
    expect(source).not.toMatch(/innerHTML|dangerouslySet|insertAdjacentHTML|outerHTML|DOMParser|createContextualFragment/)
  })
})

// The course format's index reads files with node:fs, which no browser has. The app takes only its types and its
// notes parser, and the parser imports nothing at all.
describe('what the app takes from the course format', () => {
  const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '../../e2e/**/*.ts'], { query: '?raw', import: 'default', eager: true })
  // Every way a module names another: from '...', a bare import '...', import('...') and require('...'), in either quote.
  const taken = (code: string) => [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])(@lelastslice\/course-format[^'"]*)\1/g)].map((m) => m[2]!)

  it('is the types and the notes parser, never the index', () => {
    const all = Object.entries(sources).flatMap(([file, code]) => taken(code).map((from) => ({ file, from })))
    expect(all.some((x) => x.from === '@lelastslice/course-format/notes')).toBe(true)
    expect(all.filter((x) => !['@lelastslice/course-format/types', '@lelastslice/course-format/notes', '@lelastslice/course-format/expr'].includes(x.from))).toEqual([])
  })

  it.each([
    "import { validatePackage } from '@lelastslice/course-format'",
    'import { validatePackage } from "@lelastslice/course-format"',
    "import '@lelastslice/course-format'",
    "const x = await import('@lelastslice/course-format')",
    'const x = await import("@lelastslice/course-format")',
    "const x = require('@lelastslice/course-format')",
    "export * from '@lelastslice/course-format'",
  ])('the check sees an import of the index (negative control): %s', (line) => {
    expect(taken(line)).toEqual(['@lelastslice/course-format'])
  })
})
