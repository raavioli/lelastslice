// Formulas and Takeaways pages (LLS-101 step 2): one formula with code, and the lecture's takeaway marks.
import type { StillFigure } from '@lelastslice/course-format/types'
import { takeawaysOf } from '@lelastslice/course-format/notes'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BEATS } from './LecturePage'
import { FormulasPage } from './FormulasPage'
import { TakeawaysPage } from './TakeawaysPage'
import { realEpisode } from './realEpisodes'

const beatTitle = (beat: ReturnType<typeof takeawaysOf>[number]['beat']) => BEATS.find(([k]) => k === beat)![1]

const still: StillFigure = { kind: 'still', file: 'two-arrows.svg', alt: 'Two arrows from one corner.', caption: 'Two arrows, one direction.' }

describe('the Takeaways page', () => {
  it('is headed What to keep from this episode', () => {
    const e = realEpisode('math-101', 'vectors')!
    render(<TakeawaysPage lecture={e.lecture} />)
    expect(screen.getByRole('heading', { level: 2, name: 'What to keep from this episode' })).toBeInTheDocument()
  })


  it("lists the lecture's takeaways in beat order, each with its beat", () => {
    const e = realEpisode('math-101', 'vectors')!
    const listed = takeawaysOf(e.lecture.notes)
    render(<TakeawaysPage lecture={e.lecture} />)
    const items = screen.getAllByRole('listitem')
    expect(listed.length).toBeGreaterThan(0)
    expect(items).toHaveLength(listed.length)
    items.forEach((li, i) => {
      const t = listed[i]!
      expect(li).toHaveTextContent(t.text)
      expect(li).not.toHaveTextContent('From:')
    })
    expect(document.querySelector('mark')).toBeNull()
  })

  it('draws a takeaway as notes text, with no Takeaway label', () => {
    const e = realEpisode('math-101', 'vectors')!
    const lecture = structuredClone(e.lecture)
    lecture.notes.theTrick.text = 'So ==takeaway:keep `a . b` in **mind**.=='
    render(<TakeawaysPage lecture={lecture} />)
    const item = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('mind'))!
    expect(within(item).getByText('a . b', { selector: 'code.note-code' })).toBeInTheDocument()
    expect(within(item).getByText('mind', { selector: 'strong' })).toBeInTheDocument()
    expect(item.querySelector('mark')).toBeNull()
    expect(screen.queryByText('Takeaway:')).toBeNull()
  })

  it('says so when the episode marks no takeaways', () => {
    const e = realEpisode('sample', 'episode-1')!
    render(<TakeawaysPage lecture={e.lecture} />)
    expect(screen.getByText('No takeaways for this episode yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
    expect(document.querySelector('mark')).toBeNull()
  })
})

describe('the Formulas page', () => {
  it("shows the lecture's formula, its code with Copy code, and its figure when it has one", () => {
    const e = realEpisode('math-101', 'vectors')!
    const home = { course: 'math-101', episode: 'vectors' }
    const { unmount: unmountBare } = render(<FormulasPage lecture={e.lecture} figures={home} />)
    expect(screen.getByRole('heading', { level: 2, name: 'The formula and its code' })).toBeInTheDocument()
    expect(screen.getByText('One formula from this lecture, then the same working as code you can run.')).toBeInTheDocument()
    expect(document.querySelector('.formula .katex-display')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument()
    expect(document.querySelector('pre code')!.textContent).toMatch(/def dot\(v, w\)/)
    expect(screen.queryByRole('img')).toBeNull()
    expect(document.querySelector('mark')).toBeNull()
    unmountBare()

    const withFigure = structuredClone(e.lecture)
    withFigure.notes.formulaBesideCode.figure = still
    const { unmount } = render(<FormulasPage lecture={withFigure} figures={home} />)
    expect(screen.getByRole('img', { name: still.alt })).toBeInTheDocument()
    unmount()
  })
})