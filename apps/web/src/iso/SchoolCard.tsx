// The school card (the campus catalogue spec, backlog/docs/specs): what a click, Enter or Space on a planned school's site, or on the slabs
// in an open school's yard, opens on the map. Plain HTML in the stage, beside the tooltip and outside the svg: the school's courses, each
// with its plan code, its title and its state word, and a way to the whole university. Not a window of windows/, and not modal: the map stays
// in reach behind it. A planned course is plain text, never a link or a stop of the tab order.
import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { LEGEND_NOTE, STATE_WORD, type Tile } from '../product/planView'

const plural = (n: number) => `${n} ${n === 1 ? 'course' : 'courses'}`

export type CardSchool = { code: string; title: string; open: boolean; n: number }

export function SchoolCard({ school, tiles, opens = 0, onVisit, onClose, onBack }: { school: CardSchool; tiles: Tile[]; opens?: number; onVisit?: (path: string) => void; onClose: () => void; onBack?: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const id = useId()
  // A card that opens takes the keyboard's place: focus goes to its heading, so a screen reader reads the school first. `opens` counts the picks of
  // a planned site, so a pick of the site whose card is already open (Enter after Shift+Tab) brings focus back too, though nothing remounts.
  useEffect(() => {
    heading.current?.focus()
  }, [school.code, opens]) // rule: card-focus-follows-every-open
  const key = (e: KeyboardEvent) => {
    // The card sits after every map button in the page, so Shift+Tab backwards from its first stop would land on the last button of the map and close the card. It goes to the site it opened from instead.
    if (e.key === 'Tab' && e.shiftKey && onBack && (e.target === heading.current || e.target === e.currentTarget.querySelector('button, a[href]'))) { // rule: card-shift-tab-returns-to-its-site
      e.preventDefault()
      onBack()
      return
    }
    // An Escape that a tooltip has just dismissed (it prevents the default first) is spent: it does not close the card as well.
    if (e.key !== 'Escape' || e.defaultPrevented) return // rule: card-escape-yields-to-a-used-key
    e.preventDefault()
    e.stopPropagation()
    onClose()
  }
  // A course not open is plain text: no link, no button, no role and no tab stop.
  const planned = (title: string) => <span className="sc-title">{title}</span> // rule: planned-tile-not-pressable
  return (
    <section role="dialog" aria-labelledby={id} className="school-card" onKeyDown={key}>
      <h2 id={id} ref={heading} tabIndex={-1}>
        {school.title}
      </h2>
      <p className="sc-line">{school.open ? `${plural(school.n)} still to come.` : 'Planned school. Not open yet.'}</p>
      <ul className="sc-tiles">
        {tiles.map((t) => (
          <li key={t.key} className={`sc-tile sc-tile-${t.state}`}>
            {t.code ? <span className="sc-code">{t.code}</span> : null}
            {t.state === 'live' && t.to !== null && onVisit ? (
              <button type="button" className="sc-open" onClick={() => onVisit(t.to!)}>
                {t.title}
              </button>
            ) : (
              planned(t.title)
            )}
            <span className={`sc-tag sc-tag-${t.state}`}>{STATE_WORD[t.state]}</span>
          </li>
        ))}
      </ul>
      <p className="sc-note">{LEGEND_NOTE}</p>
      {onVisit && (
        <a
          className="sc-all"
          href="/place/pizza"
          onClick={(e) => {
            // A new tab or window, or a download, is the browser's: only a plain primary click is the map's own flight.
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return // rule: card-link-yields-to-the-browser
            e.preventDefault()
            onVisit('/place/pizza')
          }}
        >
          The whole university
        </a>
      )}
      <button type="button" className="sc-close" onClick={onClose}>
        Close
      </button>
    </section>
  )
}
