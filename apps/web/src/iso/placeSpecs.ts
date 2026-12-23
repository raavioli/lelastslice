// The campus amenities: landmarks that belong to no school. Pure data; the
// layout gives each a spot, places.ts draws it, and the place window reads its
// blurb. They open a small window; the Meditation Room's holds a guided breath.
export type PlaceSpec = {
  id: string
  title: string
  w: number // footprint along x, world units
  d: number // footprint along y
  blurb: string // what the place will become (ASCII, brand voice)
  picture?: string // a closed place: the kit picture shown in its window, by file name without .svg (windows/place-art)
  next?: 'lecture' | 'test' | 'meditation' | 'notes' | 'pizza' // a closed place: its one next step (windows/placeNext.ts)
}

export const PLACES: PlaceSpec[] = [
  { id: 'library', title: 'Library', w: 20, d: 14, blurb: 'Every lecture, cheat sheet and flash card will sit on these shelves.', picture: 'pantry-ledger', next: 'lecture' },
  { id: 'stadium', title: 'Stadium', w: 26, d: 18, blurb: 'The whole campus will meet here for big matches. The turf is still being rolled.', picture: 'tally-board', next: 'test' },
  { id: 'pool', title: 'Swimming Pool', w: 18, d: 12, blurb: 'Laps between lectures. The tiles are down and the water is still filling.', picture: 'olive', next: 'meditation' },
  { id: 'hangout', title: 'Hang Out', w: 16, d: 12, blurb: 'Sit about, swap notes and share the last slice. The benches are on order.', picture: 'pizza-margherita-family', next: 'notes' },
  { id: 'pizza', title: 'Pizza Center', w: 12, d: 10, blurb: 'Le Last Slice is a university in one app that teaches the maths behind AI through stories from a pizza business.' },
  { id: 'coffee', title: 'Coffee Shop', w: 10, d: 8, blurb: 'Fuel for a late study session. The kettle is still on.', picture: 'oven', next: 'pizza' },
  { id: 'meditation', title: 'Meditation Room', w: 14, d: 14, blurb: 'A quiet pavilion by the pond. Sit down, breathe slowly, and let the day go for a few minutes.' },
]

export const placeById = (id: string | null | undefined): PlaceSpec | undefined => PLACES.find((p) => p.id === id)
