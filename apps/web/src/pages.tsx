import { Link, useRouteError } from 'react-router'
import { Button, Highlight, Paper } from './design'
import { Frame } from './AppLayout'
import { artSize, placeArt } from './windows/place-art'

function HomeLink() {
  return (
    <Link to="/" className="sketch-button sketch-button-primary">
      Back to the campus
    </Link>
  )
}

export function NotFound() {
  const picture = <img className="not-found-art" src={placeArt['order-ticket']} alt="" {...artSize('order-ticket', 144)} /> // rule: not-found-draws-its-picture
  return (
    <section className="page">
      <Paper tape>
        {picture}
        <h1>
          This is <Highlight>not on the menu</Highlight>
        </h1>
        <p>We looked everywhere on the tray, but that page is not here. The last slice may have been eaten.</p>
        <HomeLink />
      </Paper>
    </section>
  )
}

export function ErrorPage() {
  const error = useRouteError()
  const detail = error instanceof Error ? error.message : null
  return (
    <section className="page" role="alert">
      <Paper tape dough>
        <h1>
          Someone <Highlight>dropped the pizza</Highlight>
        </h1>
        <p>Something broke while drawing this page. Try again, or head back to the campus.</p>
        {detail && <p className="error-detail">{detail}</p>}
        <Button onClick={() => window.location.reload()}>Try again</Button> <HomeLink />
      </Paper>
    </section>
  )
}

/** While an episode page and its content load. */
export function EpisodeLoading() {
  return <p className="status">Loading the episode...</p>
}

/** Top level fallback when the layout itself fails: supplies its own frame. */
export function RootError() {
  return (
    <Frame>
      <ErrorPage />
    </Frame>
  )
}
