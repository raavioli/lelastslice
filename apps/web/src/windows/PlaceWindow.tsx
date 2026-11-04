// The Place window: what a campus amenity will become. No features behind it yet.
import { Highlight } from '../design'
import { placeById } from '../iso/placeSpecs'
import { useWindows } from './WindowsProvider'

export function PlaceWindow() {
  const w = useWindows()
  const place = placeById(w.state.place)
  if (!place) return <p className="win-empty">That place is not on the campus map yet.</p>
  return (
    <div className="place-win">
      <h3 className="win-heading">
        <Highlight>Coming soon</Highlight>
      </h3>
      <p>{place.blurb}</p>
    </div>
  )
}
