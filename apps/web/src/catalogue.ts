export type Episode = { slug: string; title: string }
export type Season = { slug: string; title: string; episodes: Episode[] }
// prerequisites: slugs of the courses a learner should take first. Course
// slugs are unique across the whole catalogue.
export type Course = { slug: string; title: string; seasons: Season[]; prerequisites?: string[] }
export type School = { slug: string; title: string; courses: Course[] }
export type Catalogue = { schools: School[] }

// GET /api/catalogue; rejects on a network error or a non 200 answer.
export async function fetchCatalogue(): Promise<Catalogue> {
  const res = await fetch('/api/catalogue')
  if (res.status !== 200) {
    throw new Error(`Catalogue request failed with status ${res.status}`)
  }
  return (await res.json()) as Catalogue
}
