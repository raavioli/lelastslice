// The campus amenities: landmarks that belong to no school. Pure data; the
// layout gives each a spot, places.ts draws it, and the place window reads its
// blurb. They open a small window; the Meditation Room's holds a guided breath.
export type PlaceSpec = {
  id: string
  title: string
  w: number // footprint along x, world units
  d: number // footprint along y
  blurb: string // what the place will become (ASCII, brand voice)
}

export const PLACES: PlaceSpec[] = [
  { id: 'library', title: 'Library', w: 20, d: 14, blurb: 'Where every lecture, cheat sheet and flash card will sit on shelves you can browse. The doors open soon.' },
  { id: 'stadium', title: 'Stadium', w: 26, d: 18, blurb: 'Where the whole campus will gather for big matches and bigger cheers. The turf is still being rolled.' },
  { id: 'pool', title: 'Swimming Pool', w: 18, d: 12, blurb: 'Where you will swim laps between lectures. The tiles are down and the water is still filling.' },
  { id: 'hangout', title: 'Hang Out', w: 16, d: 12, blurb: 'Where you will sit about, swap notes and share the last slice. The benches are on order.' },
  { id: 'pizza', title: 'Pizza Center', w: 12, d: 10, blurb: 'Le Last Slice is a university in one app that teaches the maths behind AI through stories from a pizza business.' },
  { id: 'coffee', title: 'Coffee Shop', w: 10, d: 8, blurb: 'Where you will fuel a late study session with a hot cup. The kettle is still on.' },
  { id: 'meditation', title: 'Meditation Room', w: 14, d: 14, blurb: 'A quiet pavilion by the pond. Sit down, breathe slowly, and let the day go for a few minutes.' },
]

export const placeById = (id: string | null | undefined): PlaceSpec | undefined => PLACES.find((p) => p.id === id)
