// The layer the windows float in, over the campus: the windows themselves,
// the tray of minimised ones, the phone tab bar, and the keys that work
// across windows (Escape closes the front one, F6 switches).
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '../design'
import { placeById } from '../iso/placeSpecs'
import { PARTS } from '../progress/parts'
import { CourseWindow } from './CourseWindow'
import { findCourse } from './courses'
import { EpisodeWindow } from './EpisodeWindow'
import { NotesWindow } from './NotesWindow'
import { PlaceWindow } from './PlaceWindow'
import { RegistrationWindow } from './RegistrationWindow'
import { TITLES, WIN_IDS, type WinId } from './store'
import { Window, TAB_H } from './Window'
import { useWindows } from './WindowsProvider'
import './windows.css'

export function WindowHost() {
  const w = useWindows()
  const layer = useRef<HTMLDivElement>(null)
  const { setBounds } = w

  useLayoutEffect(() => {
    const el = layer.current
    if (!el) return
    const measure = () => {
      const b = el.getBoundingClientRect()
      if (b.width > 0 && b.height > 0) setBounds({ w: Math.round(b.width), h: Math.round(b.height) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [setBounds])

  const wRef = useRef(w)
  wRef.current = w
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cur = wRef.current
      const front = cur.frontNow()
      if (e.key === 'Escape' && !e.defaultPrevented && front) {
        e.preventDefault()
        cur.close(front)
      } else if (e.key === 'F6' && cur.openCount() > 1) {
        e.preventDefault()
        cur.cycle(e.shiftKey ? -1 : 1)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const windowKey = (id: WinId) => {
    const e = w.state.episode
    return id === 'place' ? `place:${w.state.place}` : id === 'episode' && e ? `episode:${e.school}/${e.course}/${e.episode}` : id
  }
  const open = WIN_IDS.filter((id) => w.state.wins[id].open)
  const minimised = open.filter((id) => w.state.wins[id].minimised)
  const title = (id: WinId) => {
    if (id === 'place') return placeById(w.state.place)?.title ?? TITLES.place
    if (id === 'episode') {
      // The part and the episode, as "Lecture: The Order Book That Ran Out of Zeros"; the part alone until the catalogue names it.
      const e = w.state.episode
      const part = PARTS.find((p) => p.part === e?.part)?.name ?? TITLES.episode
      const listed = e ? findCourse(w.catalogue, `${e.school}/${e.course}`)?.course.seasons.flatMap((s) => s.episodes).find((x) => x.slug === e.episode) : undefined
      return listed ? `${part}: ${listed.title}` : part
    }
    if (id !== 'course') return TITLES[id]
    const c = findCourse(w.catalogue, w.state.course)
    return c ? `Roadmap: ${c.course.title}` : TITLES.course
  }
  return (
    <div ref={layer} className="win-layer">
      {open.map((id) => (
        // A new place gets a fresh window, so Escape returns focus to the building that opened this place, not the first one;
        // so does a new episode, while another part of the same episode shows in the same window.
        <Window key={windowKey(id)} id={id} title={title(id)} describedBy={id === 'episode' ? 'episode-lesson' : undefined}>
          {id === 'registration' ? <RegistrationWindow /> : id === 'notes' ? <NotesWindow /> : id === 'place' ? <PlaceWindow /> : id === 'episode' ? <EpisodeWindow /> : <CourseWindow />}
        </Window>
      ))}
      {w.sheet && open.length > 0 && (
        <nav className="win-tabs" aria-label="Open windows" style={{ height: TAB_H }}>
          {open.map((id) => (
            <Button key={id} className="win-tab" aria-current={w.front === id ? 'true' : undefined} onClick={() => w.focus(id)}>
              {title(id)}
            </Button>
          ))}
        </nav>
      )}
      {!w.sheet && minimised.length > 0 && (
        <div className="win-tray" role="toolbar" aria-label="Minimised windows">
          {minimised.map((id) => (
            <Button key={id} className="win-tab" onClick={() => w.focus(id)}>
              {title(id)}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
