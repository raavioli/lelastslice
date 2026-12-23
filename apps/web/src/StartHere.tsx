// The Start here pop up a first time visitor sees over the campus (docs/specs/product-page.md, "3. The \"Start here\" pop up").
// A modal dialog at "/" with no window open, while the browser has not kept the welcome key (product/welcome.ts). "Start the first lesson",
// "See what is inside", "Close" and Escape keep it; so does any render of the product page. Never on /demo, which does
// not render it.
import { useEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { Button, Paper } from './design'
import { startPath, type Live } from './product/live'
import { WELCOME_KEY } from './product/welcome'
import { safeLocalStorage } from './storage'
import { useWindows } from './windows/WindowsProvider'
import './product/product.css'

const PRODUCT_PATH = '/place/pizza'
const seen = () => safeLocalStorage().getItem(WELCOME_KEY) !== null
const keep = () => safeLocalStorage().setItem(WELCOME_KEY, 'seen')

/**
 * Focus was on the control that goes; it moves to the campus, not to the top of the page behind. The map takes
 * focus only now, and gives the right up on blur: a map that could always take focus would keep a press on it
 * (a drag), and a window's Escape would then have no opener to hand focus back to.
 */
export function focusCampusMap() {
  const map = document.querySelector<SVGElement>('svg[aria-label="Campus map"]')
  if (!map) return
  map.setAttribute('tabindex', '-1')
  // A blur while the map is still the active element is the browser window losing focus (an app switch), not
  // focus moving on: keep the right, and give it up at the blur that follows when focus does move.
  const giveUp = () => {
    if (document.activeElement === map) return
    map.removeAttribute('tabindex')
    map.removeEventListener('blur', giveUp)
  }
  map.addEventListener('blur', giveUp)
  map.focus()
}

export function StartHere({ live }: { live: Live | null }) {
  const [shown, setShown] = useState(() => !seen())
  const { pathname } = useLocation()
  // A window restored from storage counts as open: the pop up is for a bare campus only.
  const { front } = useWindows()
  const dialog = useRef<HTMLDialogElement>(null)
  const primary = useRef<HTMLAnchorElement>(null)
  // Seen by any way (the page opened from its building, another tab), or open now: the pop up has done its work.
  const visible = shown && live !== null && pathname === '/' && front === null && !seen()
  useEffect(() => {
    const d = dialog.current
    if (!visible || !d) return
    if (!d.hasAttribute('open')) d.showModal()
    primary.current?.focus()
    return () => {
      if (d.hasAttribute('open')) d.close()
    }
  }, [visible])
  if (!visible || !live) return null
  const act = () => {
    keep()
    setShown(false)
  }
  const dismiss = () => {
    const d = dialog.current
    if (!d || !d.hasAttribute('open')) return
    act()
    d.close()
    focusCampusMap()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault() // spent here, so WindowHost's Escape leaves the windows alone
    dismiss()
  }
  const onCancel = (e: SyntheticEvent) => {
    e.preventDefault()
    dismiss()
  }
  return (
    <dialog ref={dialog} className="start-here" aria-labelledby="start-here-title" aria-describedby="start-here-intro" onKeyDown={onKeyDown} onCancel={onCancel}>
      <Paper tape>
        <h2 id="start-here-title">Start here</h2>
        <p id="start-here-intro">
          Le Last Slice teaches the maths behind AI through stories from a pizza business. The first lesson is &quot;{live.firstEpisode.title}&quot;. You need no account.
        </p>
        <div className="start-here-actions">
          <Link ref={primary} to={startPath(live)} className="sketch-button sketch-button-primary" onClick={act}>
            Start the first lesson
          </Link>
          <Link to={PRODUCT_PATH} onClick={act}>
            See what is inside
          </Link>
          <Button onClick={dismiss}>Close</Button>
        </div>
      </Paper>
    </dialog>
  )
}
