// The layer the windows float in, over the campus: the windows themselves,
// the tray of minimised ones, the phone tab bar, and the keys that work
// across windows (Escape leaves a field, then closes the window focus is in; F6 switches).
// The rules are in docs/specs/episode-pages.md, "Keys".
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '../design'
import { placeById } from '../iso/placeSpecs'
import { PARTS } from '../progress/parts'
import { CourseWindow } from './CourseWindow'
import { findCourse } from './courses'
import { isField } from './field'
import { EpisodeWindow } from './EpisodeWindow'
import { NotesWindow } from './NotesWindow'
import { PlaceWindow } from './PlaceWindow'
import { RegistrationWindow } from './RegistrationWindow'
import { TestWindow } from './TestWindow'
import { testTitle } from '../testpage/api'
import { TITLES, WIN_IDS, type WinId } from './store'
import { Window, TAB_H } from './Window'
import { useWindows } from './WindowsProvider'
import './windows.css'

/** The open window an element sits in, and which one it is. */
function windowOf(el: EventTarget | null): { id: WinId; node: HTMLElement } | null {
  const node = el instanceof HTMLElement ? el.closest<HTMLElement>('.win[data-win]') : null
  const id = node?.dataset.win as WinId | undefined
  return node && id && WIN_IDS.includes(id) ? { id, node } : null
}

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
      if (e.key === 'Escape') {
        // Already spent (a desk folder tooltip took it), or cancelling text still being composed: not ours.
        if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return
        // Escape acts on the window focus is in; with focus in no window, on the front one. Focus can for a moment
        // still be in a window behind: a window is drawn in front one step before focus moves into it, and a key can
        // land in between. That counts as focus in no window: the covered window is left alone, field or not, and
        // the window the learner sees is the one that closes.
        let held = windowOf(e.target)
        if (held && held.id !== cur.frontNow()) held = null // rule: escape-acts-on-front
        const id = held?.id ?? cur.frontNow()
        if (!id) return
        e.preventDefault()
        // From a field, the first Escape only leaves the field: focus goes to its window, and what was typed stays.
        if (held && isField(e.target as Element)) held.node.focus({ preventScroll: true })
        else cur.close(id)
      } else if (e.key === 'F6' && cur.openCount() > 1) {
        e.preventDefault()
        cur.cycle(e.shiftKey ? -1 : 1)
      }
    }
    // An open list is drawn by the browser, and some browsers keep the Escape press that shuts it: Chromium on Linux
    // sends the page the release alone, still aimed at the list (measured, LLS-96). So an Escape that comes up on a
    // list with no press seen here is the one that shut the list, and it leaves the list for its window, as the press
    // does where the page gets it. The press is noted on its way down, before a listener on the page can stop it,
    // whoever then takes it. A press covers one release, wherever focus is by then: the press that closes a window
    // hands focus back to its opener, which can be a list, before the key comes up. It is forgotten only when the
    // page loses the keyboard, since its release may never arrive here.
    let pressed = false
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pressed = true
    }
    const forget = () => {
      pressed = false
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const seen = pressed
      pressed = false
      if (seen || e.defaultPrevented || e.isComposing || !(e.target instanceof HTMLSelectElement)) return // rule: escape-release-leaves-list
      const held = windowOf(e.target)
      if (held && held.id === wRef.current.frontNow()) held.node.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('blur', forget)
    document.addEventListener('keyup', onUp)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('blur', forget)
      document.removeEventListener('keyup', onUp)
    }
  }, [])

  const windowKey = (id: WinId) => {
    const e = w.state.episode
    const t = w.state.test
    // Another test is another page with answers of its own: it gets a fresh window too.
    if (id === 'test' && t) return `test:${t.school}/${t.course}/${t.season ?? ''}`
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
    // "Season test: The Pantry Scales" or "Final exam: MATH 101"; the kind alone until the catalogue names it.
    if (id === 'test') return w.state.test ? testTitle(w.catalogue, w.state.test) : TITLES.test
    if (id !== 'course') return TITLES[id]
    const c = findCourse(w.catalogue, w.state.course)
    return c ? `Roadmap: ${c.course.title}` : TITLES.course
  }
  return (
    <div ref={layer} className="win-layer">
      {open.map((id) => (
        // A new place gets a fresh window, so the window remembers the building that opened this place, not the first one.
        // A new episode gets a fresh window too, and remembers the link that opened it; another part of the same episode
        // shows in the same window. Closing gives focus back to what the window remembers only under the close rule in
        // Window.tsx: a building when no other window is left in front, a link when its window is the one now in front.
        // Otherwise focus goes to the window now in front.
        <Window key={windowKey(id)} id={id} title={title(id)} describedBy={id === 'episode' ? 'episode-lesson' : undefined}>
          {id === 'registration' ? <RegistrationWindow /> : id === 'notes' ? <NotesWindow /> : id === 'place' ? <PlaceWindow /> : id === 'episode' ? <EpisodeWindow /> : id === 'test' ? <TestWindow /> : <CourseWindow />}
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
