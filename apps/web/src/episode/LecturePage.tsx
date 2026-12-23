// The lecture: the six beats, each with its story scenes and its notes, read
// side by side on a laptop or one track at a time; then a link to its practice
// check, which has a page of its own (docs/specs/episode-pages.md, "Practice page").
// The notes are notes text, drawn by NotesText; the story is shown as written.
// An episode with a video shows the notes, with the story's figures under them and
// none of its prose: the page puts the video first.
import type { Beats, Lecture } from '@lelastslice/course-format/types'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject, type TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import type { FigureHome } from './api'
import { CodeBlock } from './CodeBlock'
import { Figure } from './Figure'
import { Formula } from './Formula'
import type { LectureMode } from './lectureMode'
import { beatOfHash, beatSlug, firstBelow, keyTurn, swipeTurn, turn, type SwipeStart } from './lecturePaging'
import { NotesText } from './NotesText'

type Beat = keyof Beats<unknown>
export const BEATS: [Beat, string][] = [
  ['coldOpen', 'Cold open'],
  ['theTrick', 'The trick'],
  ['whatThisReallyIs', 'What this really is'],
  ['formulaBesideCode', 'Formula beside code'],
  ['theCatch', 'The catch'],
  ['next', 'Next'],
]

/** "1 question", "3 questions". */
const questionCount = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`

type View = 'story' | 'notes' | 'both'
const VIEWS: [View, string][] = [
  ['story', 'Story'],
  ['notes', 'Notes'],
  ['both', 'Side by side'],
]

/** From this width of the lecture itself, in its window, the two tracks fit side by side with a formula in each half. */
export const SIDE_BY_SIDE = 1080

function useWide(el: RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(false)
  const last = useRef(false)
  useLayoutEffect(() => {
    const node = el.current
    if (!node) return
    const measure = () => {
      const now = node.getBoundingClientRect().width >= SIDE_BY_SIDE
      // Set the state only when the answer changes. React still queues a state
      // set to the value it already held; a later route change drawn at low
      // priority skips that update, which then comes due as urgent work right
      // after the change is drawn (LLS-106).
      if (now === last.current) return
      last.current = now
      setWide(now)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(node)
    return () => ro.disconnect()
  }, [el])
  return wide
}

function Notes({ lecture, beat, home }: { lecture: Lecture; beat: Beat; home: FigureHome }) {
  const id = useId()
  const n = lecture.notes
  switch (beat) {
    case 'whatThisReallyIs': {
      const ex = n.whatThisReallyIs.workedExample
      return (
        <>
          <ol className="note-steps">
            {n.whatThisReallyIs.steps.map((s, i) => (
              <li key={i}>
                <NotesText text={s.text} />
                {s.figure && <Figure figure={s.figure} home={home} loading="lazy" />}
              </li>
            ))}
          </ol>
          <section className="worked" aria-labelledby={id}>
            <h3 id={id}>Worked example</h3>
            <NotesText text={ex.problem} />
            <ol className="note-steps">
              {ex.steps.map((s, i) => (
                <li key={i}>
                  <NotesText text={s.text} />
                  {s.figure && <Figure figure={s.figure} home={home} loading="lazy" />}
                </li>
              ))}
            </ol>
            <div className="worked-answer">
              <NotesText text={ex.answer} lead={<strong>Answer:</strong>} />
            </div>
          </section>
        </>
      )
    }
    case 'formulaBesideCode':
      return (
        <div className="formula-code">
          <Formula tex={n.formulaBesideCode.formula.tex} />
          <CodeBlock code={n.formulaBesideCode.code} />
          {n.formulaBesideCode.figure && <Figure figure={n.formulaBesideCode.figure} home={home} loading="lazy" />}
        </div>
      )
    case 'next':
      return <NotesText text={n.next.text} />
    default: {
      const note = n[beat]
      return (
        <>
          <NotesText text={note.text} />
          {note.figure && <Figure figure={note.figure} home={home} loading="lazy" />}
        </>
      )
    }
  }
}

/** The lecture; `figures` names the episode its still figures belong to, `address` is its own address and `practice` the address of its Practice page, and `mode` is how it is read: all beats in a scroll, or one beat a page (docs/specs/episode-pages.md, "Lecture page"). Paged, `intro` is what the compact header gave up, drawn at the head of page 1, and `slot` is the place in its row that takes the Read switch. */
export function LecturePage({ lecture, figures, address, practice, mode = 'scroll', intro, slot = null }: { lecture: Lecture; figures: FigureHome; address: string; practice: string; mode?: LectureMode; intro?: ReactNode; slot?: HTMLElement | null }) {
  const root = useRef<HTMLDivElement>(null)
  const wide = useWide(root)
  const [picked, setPicked] = useState<View | null>(null)
  // Side by side needs the width, and is the default where it fits; without it the story shows instead.
  const chosen = picked ?? (wide ? 'both' : 'story')
  // The video tells the story, so a lecture with one shows no story prose and offers no Read switch.
  const watched = lecture.video !== undefined
  const view: View = watched ? 'notes' : chosen === 'both' && !wide ? 'story' : chosen
  const base = useId()
  const paged = mode === 'pages'
  const location = useLocation()
  const navigate = useNavigate()
  const titles = BEATS.map(([, name]) => name)
  // The page the address names when the lecture opens; a `#` that names no beat is ignored.
  const [at, setAt] = useState(() => beatOfHash(location.hash, titles) ?? 0)
  const atNow = useRef(at)
  atNow.current = at
  // The address now, kept fresh every render: a listener or a touch handler made on an earlier render must write the
  // address as it is, not as it was when the lecture first showed pages (the Roadmap or another window may have
  // been in front since).
  const here = useRef({ pathname: location.pathname, search: location.search, hash: location.hash })
  here.current = { pathname: location.pathname, search: location.search, hash: location.hash }
  const navigateNow = useRef(navigate)
  navigateNow.current = navigate
  const pagerLine = `${base}-pager`
  const noSlash = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p) // the router matches /x/ as it does /x; so does windows/store.ts windowAt
  // The top of the window body inside its border, below the switch that stays there: where a heading is brought to. The
  // switch is stuck at the top of the scrollport (e2e/lecture-pages.spec.ts measures its rendered bottom against it).
  const topEdge = (body: Element) => body.getBoundingClientRect().top + body.clientTop + (body.querySelector('.show-switch')?.getBoundingClientRect().height ?? 0)
  // The top of a beat's heading brought to the top of the window body, which is what scrolls.
  const headingToTop = (h: HTMLElement) => {
    const body = h.closest('.win-body')
    if (body) body.scrollTop += h.getBoundingClientRect().top - topEdge(body)
    else h.scrollIntoView()
  }
  // Writes the page to the address, by replace, and only while the address is the lecture's own: another window may be
  // in front (its address is then the one showing), and the lecture must not move it.
  const writePage = (n: number) => {
    if (noSlash(here.current.pathname) !== noSlash(address)) return // rule: only-the-lectures-own-address-is-written
    const hash = `#${beatSlug(titles[n]!)}`
    here.current = { ...here.current, hash }
    void navigateNow.current({ pathname: here.current.pathname, search: here.current.search, hash }, { replace: true }) // rule: turn-replaces-the-address
  }
  // A turn (and only a turn: opening the page moves no focus, the window takes it) puts the new page's heading at the
  // top of the window body and focus on it. The focus scrolls nothing itself. The address follows by replace, so Back
  // leaves the lecture in one step and not six.
  const turned = useRef(false)
  const go = (dir: 1 | -1) => {
    const n = turn(atNow.current, dir, BEATS.length)
    if (n === atNow.current) return
    atNow.current = n
    turned.current = true
    setAt(n)
    writePage(n)
  }
  const goNow = useRef(go)
  goNow.current = go
  // The address names another page than the one shown (Back, Forward, a link), or comes back with no page while one is
  // shown past the first (the Roadmap was in front and the window returned by its plain address): the first turns the
  // page, the second writes the page to the address again.
  useEffect(() => {
    if (!paged || noSlash(location.pathname) !== noSlash(address)) return
    const named = beatOfHash(location.hash, titles)
    if (named !== null) {
      if (named !== atNow.current) {
        atNow.current = named
        turned.current = true
        setAt(named) // rule: address-hash-turns-the-page
      }
    } else if (location.hash === '' && atNow.current > 0) writePage(atNow.current) // rule: address-comes-back-with-its-page; a # that names no beat changes nothing (rule: unknown-hash-changes-nothing)
    // What else it reads is a ref (atNow, here, navigateNow), fixed (titles) or closes over those and `address` (noSlash, writePage).
  }, [paged, address, location.pathname, location.hash])
  // The beat being read in a scroll, kept as the window body scrolls: once the pages are shown the other beats are
  // hidden and cannot be measured, so the place is taken before.
  const reading = useRef(0)
  useEffect(() => {
    if (paged) return
    const body = root.current?.closest('.win-body')
    if (!body) return
    const measure = () => {
      const beats = [...(root.current?.querySelectorAll('.beat') ?? [])]
      if (beats.length > 0) reading.current = firstBelow(beats.map((b) => b.getBoundingClientRect().bottom), topEdge(body))
    }
    measure()
    body.addEventListener('scroll', measure, { passive: true })
    return () => body.removeEventListener('scroll', measure)
  }, [paged])
  // Changing the mode keeps the place: to Pages, the beat the address names, else the one being read; to Scroll, the
  // heading of the page shown. A lecture that opens in Scroll at a `#` lands on that heading.
  const was = useRef<boolean | null>(null)
  const placing = useRef<number | null>(null) // the page Pages was opened at, whose heading is brought to the top once it shows
  useLayoutEffect(() => {
    const before = was.current
    was.current = paged
    if (before === paged) return
    if (paged) {
      if (before !== null) {
        const n = beatOfHash(location.hash, titles) ?? reading.current
        atNow.current = n // the address effect below reads it: never the page of before
        placing.current = n
        setAt(n)
      }
      return
    }
    placing.current = null // a place not yet taken is no longer wanted: the lecture is read by scrolling (hardening: no test can fail it, the place is always taken in the commit that sets it)
    const h = root.current?.querySelectorAll<HTMLElement>('.beat > h2')[before === null ? (beatOfHash(location.hash, titles) ?? -1) : atNow.current] // rule: scroll-mode-lands-on-the-shown-heading
    if (h) headingToTop(h)
  }, [paged])
  // Pages opened: the page shown has its heading at the top of the window body, not at the offset the scroll had; focus
  // stays where it was (rule: pages-open-at-their-heading).
  useLayoutEffect(() => {
    if (!paged || placing.current === null || placing.current !== at) return
    placing.current = null
    const h = root.current?.querySelector<HTMLElement>('.beat-current > h2')
    const body = h?.closest('.win-body')
    if (at === 0 && body) body.scrollTop = 0 // rule: pages-open-on-page-1-at-the-top: page 1 shows its title and intro, not the heading under them
    else if (h) headingToTop(h)
  }, [paged, at])
  // The arrow keys turn pages while the lecture is in page mode, wherever in its window the key was pressed, except
  // where the key already has an owner (lecturePaging.keyTurn).
  useEffect(() => {
    if (!paged) return
    const onKey = (e: KeyboardEvent) => {
      const dir = keyTurn(e, root.current?.closest('.win') ?? null)
      if (dir === 0) return
      e.preventDefault()
      goNow.current(dir)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [paged])
  // A swipe on the shown page: left is forward, right is back (lecturePaging.swipeTurn). Touch events, because a browser
  // cancels a pointer once it starts to scroll.
  const swipeFrom = useRef<SwipeStart | null>(null)
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    swipeFrom.current = t ? { x: t.clientX, y: t.clientY, t: e.timeStamp, fingers: e.touches.length, target: e.target } : null
  }
  const onTouchEnd = (e: TouchEvent) => {
    const from = swipeFrom.current
    swipeFrom.current = null
    const t = e.changedTouches[0]
    if (!from || !t) return
    const dir = swipeTurn(from, { x: t.clientX, y: t.clientY, t: e.timeStamp })
    if (dir !== 0) go(dir)
  }
  const onTouchCancel = () => {
    swipeFrom.current = null // rule: cancelled-touch-forgets-its-start
  }
  useLayoutEffect(() => {
    if (!turned.current) return
    turned.current = false
    placing.current = null // a turn is its own place (hardening, as above)
    const h = root.current?.querySelector<HTMLElement>('.beat-current > h2')
    if (!h) return
    headingToTop(h) // rule: turned-page-starts-at-its-heading
    h.focus({ preventScroll: true })
  }, [at])
  // The Read switch: in the compact row of the header when the lecture is paged and the row has its place for it, else at the head of the lecture.
  const readSwitch = !watched && (
    <div className="read-switch no-print" role="group" aria-label="Read">
      {VIEWS.filter(([v]) => v !== 'both' || wide).map(([v, name]) => (
        <button key={v} type="button" className="read-pick" aria-pressed={view === v} onClick={() => setPicked(v)}>
          {name}
        </button>
      ))}
    </div>
  )
  return (
    <div ref={root} className={`lecture lecture-${view}${paged ? ' lecture-paged' : ''}${paged && at === 0 ? ' lecture-first' : ''}${paged && at === BEATS.length - 1 ? ' lecture-last' : ''}`}>
      {/* What the compact header gave up, at the head of page 1; hidden by the sheet on the others, never taken out of the document (docs/specs/episode-pages.md, "Compact header in Pages"). */}
      {paged && intro && <div className="lecture-intro">{intro}</div>}
      {paged && slot ? createPortal(readSwitch, slot) : readSwitch}
      {BEATS.map(([beat, name], i) => (
        <section key={beat} className={paged && i === at ? 'beat beat-current' : 'beat'} {...(paged && i === at ? { onTouchStart, onTouchEnd, onTouchCancel } : {})} aria-labelledby={`${base}-${beat}`}>
          <h2 id={`${base}-${beat}`} {...(paged && i === at ? { tabIndex: -1, 'aria-describedby': pagerLine } : {})}>
            {name}
          </h2>
          <div className="tracks">
            {view !== 'notes' && (
              <div className="track track-story">
                {view === 'both' && <h3 className="track-name">Story</h3>}
                {lecture.story[beat].map((s, i) =>
                  s.figure ? (
                    <div key={i} className="scene paper scene-figure">
                      <p>{s.text}</p>
                      <Figure figure={s.figure} home={figures} loading="lazy" />
                    </div>
                  ) : (
                    <p key={i} className="scene paper">
                      {s.text}
                    </p>
                  ),
                )}
              </div>
            )}
            {view !== 'story' && (
              <div className="track track-notes">
                {view === 'both' && <h3 className="track-name">Notes</h3>}
                <Notes lecture={lecture} beat={beat} home={figures} />
                {/* With a video the story prose is not shown, but its figures are: each stays in its beat, under the notes (founder 2026-12-14). */}
                {watched && lecture.story[beat].some((s) => s.figure) && (
                  <div className="story-figures">
                    {lecture.story[beat].map((s, i) => s.figure && <Figure key={i} figure={s.figure} home={figures} loading="lazy" />)}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ))}
      {/* Where the practice check sat: the way to it, with its size. */}
      <p className="next-step no-print">
        <Link className="go" to={practice}>{`Practice check: ${questionCount(lecture.practiceCheck.length)}`}</Link>
      </p>
      {paged && (
        <nav className="pager no-print" aria-label="Lecture pages">
          <button type="button" className="read-pick pager-btn" disabled={at === 0 /* rule: pager-ends-are-disabled */} aria-label={at > 0 ? `Back: ${BEATS[at - 1]![1]}` : 'Back'} onClick={() => go(-1)}>
            Back
          </button>
          <p className="pager-at" id={pagerLine}>{`Page ${at + 1} of ${BEATS.length}`}</p>
          <button type="button" className="read-pick pager-btn" disabled={at === BEATS.length - 1} aria-label={at < BEATS.length - 1 ? `Next: ${BEATS[at + 1]![1]}` : 'Next'} onClick={() => go(1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  )
}
