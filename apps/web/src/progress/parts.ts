// The three parts of an episode, as the Course window and the episode pages
// name them and mark them done.
import type { Part } from './merge'

export type PartInfo = { part: Part; name: string; mark: string; done: string; doneOn: string }

export const PARTS: PartInfo[] = [
  { part: 'lecture', name: 'Lecture', mark: 'Mark lecture finished', done: 'Finished', doneOn: 'Lecture finished on' },
  { part: 'handout', name: 'Cheat sheet', mark: 'Mark cheat sheet read', done: 'Read', doneOn: 'Cheat sheet read on' },
  { part: 'deck', name: 'Flash cards', mark: 'Mark flash cards done', done: 'Done', doneOn: 'Flash cards done on' },
]

export const partInfo = (part: Part): PartInfo => PARTS.find((p) => p.part === part)!

/** The learner's own calendar day for a stored UTC time. */
export const localDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
