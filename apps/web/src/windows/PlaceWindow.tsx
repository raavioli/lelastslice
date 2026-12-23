// The Place window: what a campus amenity will become. Most have no features
// behind them yet; the Meditation Room already holds a guided breath.
import { Link } from 'react-router'
import { Highlight } from '../design'
import { placeById } from '../iso/placeSpecs'
import { MeditationWindow } from './MeditationWindow'
import { ProductPage } from '../product/ProductPage'
import { artSize, placeArt } from './place-art'
import { placeNext } from './placeNext'
import { useWindows } from './WindowsProvider'

export function PlaceWindow() {
  const w = useWindows()
  const place = placeById(w.state.place)
  // Out of sight: minimised, or a phone sheet that is not the front one.
  const held = w.state.wins.place.minimised || (w.sheet && w.front !== 'place')
  if (!place) return <p className="win-empty">That place is not on the campus map yet.</p>
  if (place.id === 'meditation') {
    return (
      <div className="place-win">
        <p className="breath-intro">{place.blurb}</p>
        <MeditationWindow
          held={held}
          isBehind={() => w.frontNow() !== 'place'} // rule: meditation-asks-live-front
        />
      </div>
    )
  }
  if (place.id === 'pizza') {
    return (
      <div className="place-win">
        <ProductPage />
      </div>
    )
  }
  // The Library and the Stadium link to a course (its Roadmap, or a season test of it), so they wait for the catalogue rather than say "Back to the campus" for a moment.
  const waiting = w.catalogue === null && !w.catalogueFailed && (place.next === 'lecture' || place.next === 'test')
  const next = waiting ? null : placeNext(place, w.catalogue)
  return (
    <div className="place-win place-closed">
      {place.picture && <img className="place-art" src={placeArt[place.picture]} alt="" {...artSize(place.picture, 128)} />}
      <h3 className="win-heading">
        <Highlight>Opening soon</Highlight>
      </h3>
      <p>{place.blurb}</p>
      {next && (
        <Link className="sketch-button sketch-button-primary place-next" to={next.to}>
          {next.label}
        </Link>
      )}
    </div>
  )
}
