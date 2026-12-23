// A figure under a passage (docs/specs/figures.md, "Web"). A still figure is
// an image from the figure route, so nothing in its SVG ever touches the
// page; a vector plot and a function plot are drawn here from their data.
import type { Figure as FigureData } from '@lelastslice/course-format/types'
import { useId, useState } from 'react'
import { figureUrl, type FigureHome } from './api'
import { FunctionPlotFigure } from './FunctionPlot'
import { VectorPlotFigure } from './VectorPlot'

/**
 * A figure. `loading` is for a still figure: lazy on the lecture, which is
 * long; eager, the default, on the cheat sheet, which must have every image
 * in hand when it prints.
 */
export function Figure({ figure, home, loading = 'eager' }: { figure: FigureData; home: FigureHome; loading?: 'lazy' | 'eager' }) {
  switch (figure.kind) {
    case 'vectorPlot':
      return <VectorPlotFigure plot={figure} />
    case 'still':
      return <StillFigure file={figureUrl(home, figure.file)} alt={figure.alt} caption={figure.caption} loading={loading} />
    case 'functionPlot':
      return <FunctionPlotFigure plot={figure} />
    default: {
      const _exhaustive: never = figure
      void _exhaustive
      return null
    }
  }
}

function StillFigure({ file, alt, caption, loading }: { file: string; alt: string; caption: string | undefined; loading: 'lazy' | 'eager' }) {
  const id = useId()
  // On a phone a picture is small; Larger shows it at a readable size in a box that scrolls (LLS-163). Never printed.
  const [large, setLarge] = useState(false)
  const cls = large ? 'figure figure-still figure-large' : 'figure figure-still' // rule: larger-sets-figure-large
  return (
    <figure className={cls} aria-labelledby={caption ? id : undefined}>
      <button type="button" className="figure-larger no-print" aria-pressed={large} aria-describedby={caption ? id : undefined} onClick={() => setLarge(!large)}>
        Larger
      </button>
      {/* Only the picture scrolls sideways, in a box the keyboard can reach, so the button and the caption stay in view. */}
      <div className="figure-scroll" {...(large ? { tabIndex: 0, role: 'group', 'aria-label': `Larger picture: ${caption || alt}` } : {})}>
        <img src={file} alt={alt} loading={loading} decoding="async" />
      </div>
      {caption && <figcaption id={id}>{caption}</figcaption>}
    </figure>
  )
}
