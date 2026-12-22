// The note a first time visitor sees over the campus (docs/specs/product-page.md, "The note a first time visitor sees").
// It shows while the browser has not kept 'lls.welcome.v1'; "Not now", "Take me there" and any render of the product
// page keep it. Never on /demo, which does not render it.
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button, Paper } from './design'
import { safeLocalStorage } from './storage'
import { WELCOME_KEY } from './product/welcome'
import './product/product.css'

const PRODUCT_PATH = '/place/pizza'

const seen = () => safeLocalStorage().getItem(WELCOME_KEY) !== null
const keep = () => safeLocalStorage().setItem(WELCOME_KEY, 'seen')

export function FirstVisitNote() {
  const [shown, setShown] = useState(() => !seen())
  const { pathname } = useLocation()
  // Seen by any way (the page opened from its building, another tab), or open now: the note has done its work.
  if (!shown || seen() || pathname === PRODUCT_PATH) return null
  const close = () => {
    keep()
    setShown(false)
  }
  // Focus was on the button that goes; it moves to the campus, not to the top of the page behind. The map takes
  // focus only now, and gives the right up on blur: a map that could always take focus would keep a press on it
  // (a drag), and a window's Escape would then have no opener to hand focus back to.
  const notNow = () => {
    close()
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
  return (
    <aside className="first-visit" aria-label="Welcome">
      <Paper tape>
        <p>New here? Start at the Pizza Center. It is our shop window: what this place is, what is ready today and what is still in the oven.</p>
        <div className="first-visit-actions">
          <Link to={PRODUCT_PATH} className="sketch-button sketch-button-primary" onClick={close}>
            Take me there
          </Link>
          <Button onClick={notNow}>Not now</Button>
        </div>
      </Paper>
    </aside>
  )
}
