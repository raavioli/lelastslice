// The Place window: what a campus amenity will become. Most have no features
// behind them yet; the Meditation Room already holds a guided breath.
import { Highlight } from '../design'
import { placeById } from '../iso/placeSpecs'
import { MeditationWindow } from './MeditationWindow'
import { ProductPage } from '../product/ProductPage'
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
  return (
    <div className="place-win">
      <h3 className="win-heading">
        <Highlight>Coming soon</Highlight>
      </h3>
      <p>{place.blurb}</p>
    </div>
  )
}
