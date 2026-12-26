import '@fontsource/patrick-hand/400.css'
import '@fontsource/gochi-hand/400.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './design/tokens.css'
import './design/sketch.css'
import './styles.css'
import { loadArt } from './art/load'
import { setArt } from './art/store'
import { routes } from './routes'

const router = createBrowserRouter(routes)

// The art is asked for before the first render, so the page never shows the drawn stadium and then swaps it (doc-19 section 2,
// art-before-first-render). loadArt gives up after 800 ms and never rejects.
async function start() {
  setArt(await loadArt()) // rule: art-before-first-render
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
}
void start()
