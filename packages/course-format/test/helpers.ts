import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const EXAMPLE = join(import.meta.dirname, '..', 'examples', 'minimal')
export const COURSE = 'example-course'
export const EP1 = `${COURSE}/episodes/episode-1`
export const EP2 = `${COURSE}/episodes/episode-2`
export const SEASON_TEST = `${COURSE}/seasons/season-1/test.json`
export const FINAL_TEST = `${COURSE}/test.json`

const made: string[] = []

// A fresh copy of the minimal example that a test may break freely.
export function copyExample(): string {
  const dir = mkdtempSync(join(tmpdir(), 'course-format-'))
  cpSync(EXAMPLE, dir, { recursive: true })
  made.push(dir)
  return dir
}

export function removeCopies(): void {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
}

// Read a JSON file under root, let edit change it in place, write it back.
// Typed loosely on purpose: tests reach into any file shape.
export function editJson(root: string, rel: string, edit: (doc: any) => void): void {
  const path = join(root, rel)
  const doc: unknown = JSON.parse(readFileSync(path, 'utf8'))
  edit(doc)
  writeFileSync(path, JSON.stringify(doc, null, 2))
}

// Move episode 2 into a second season of its own (slug given; title
// "Example season 2"), in course.json and in roadmap.json alike, so a test
// of another rule does not also trip roadmap-mismatch.
export function moveEpisode2ToSeason2(root: string, slug = 'season-2'): void {
  editJson(root, `${COURSE}/course.json`, (d) => {
    const ep2 = d.seasons[0].episodes.pop()
    d.seasons.push({ slug, title: 'Example season 2', episodes: [ep2] })
  })
  editJson(root, `${COURSE}/roadmap.json`, (d) => d.seasons[1].stops.unshift(d.seasons[0].stops.pop()))
}
