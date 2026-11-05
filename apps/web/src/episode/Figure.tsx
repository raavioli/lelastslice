// A figure under a passage (docs/specs/figures.md, "Web"). A still figure is
// an image from the figure route, so nothing in its SVG ever touches the
// page; a vector plot is drawn here from its data.
import type { Figure as FigureData } from '@lelastslice/course-format/types'
import { useId } from 'react'
import { figureUrl, type FigureHome } from './api'
import { VectorPlotFigure } from './VectorPlot'

/**
 * A figure. `loading` is for a still figure: lazy on the lecture, which is
 * long; eager, the default, on the cheat sheet, which must have every image
 * in hand when it prints.
 */
export function Figure({ figure, home, loading = 'eager' }: { figure: FigureData; home: FigureHome; loading?: 'lazy' | 'eager' }) {
  if (figure.kind === 'vectorPlot') return <VectorPlotFigure plot={figure} />
  return <StillFigure file={figureUrl(home, figure.file)} alt={figure.alt} caption={figure.caption} loading={loading} />
}

function StillFigure({ file, alt, caption, loading }: { file: string; alt: string; caption: string | undefined; loading: 'lazy' | 'eager' }) {
  const id = useId()
  return (
    <figure className="figure figure-still" aria-labelledby={caption ? id : undefined}>
      <img src={file} alt={alt} loading={loading} decoding="async" />
      {caption && <figcaption id={id}>{caption}</figcaption>}
    </figure>
  )
}
