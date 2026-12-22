// TypeScript shapes of format 1. The JSON Schemas in ../schemas are the
// source of truth; these types mirror them for code that reads a package
// after validatePackage has passed it.

// A slot on the campus lattice (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Lattice and slots").
export type Slot = { i: number; j: number }
export type School = { slug: string; title: string; slot?: Slot; hidden?: boolean; courses: string[] }
export type Campus = { formatVersion: number; schools: School[] }

export type Source = {
  id: string
  title: string
  kind: 'course-article' | 'primary-source'
  url?: string
  citation?: string
}
export type Episode = { slug: string; title: string; lesson: string; sources: Source[] }
export type Season = { slug: string; title: string; episodes: Episode[] }
export type Course = {
  formatVersion: number
  slug: string
  title: string
  school: string
  prerequisites: string[]
  code?: string
  summary?: string
  kitchenPicture?: { file: string; alt: string }
  seasons: Season[]
}

// roadmap.json: a published stop names its course.json episode; a coming one
// carries its own title and lesson.
export type RoadmapStop = { episode: string } | { title: string; lesson: string }
export type RoadmapSeason = { title: string; room: string; stops: RoadmapStop[] }
export type Roadmap = { formatVersion: number; seasons: RoadmapSeason[] }

export type Fact = { id: string; statement: string; sources: string[] }
export type Ticket = { facts: Fact[] }

// A figure under a passage (docs/specs/figures.md).
export type StillFigure = { kind: 'still'; file: string; alt: string; caption?: string }
export type PlotColour = 'tomato' | 'basil' | 'olive' | 'ink'
export type PlotAxis = { label: string; min: number; max: number }
export type PlotVector = { id: string; label: string; x: number; y: number; colour: PlotColour; draggable: boolean }
export type PlotReadout = { kind: 'length'; of: string } | { kind: 'angle' | 'cosine' | 'dot'; between: [string, string] }
export type VectorPlot = {
  kind: 'vectorPlot'
  alt: string
  caption?: string
  axes: { x: PlotAxis; y: PlotAxis; grid: number }
  vectors: PlotVector[]
  readouts?: PlotReadout[]
  arcs?: { between: [string, string] }[]
  snap?: boolean
}
export type FunctionAxis = { label: string; min: number; max: number; grid: number }
export type PlotFunction = { id: string; label: string; expr: string; colour: PlotColour; dashed: boolean }
export type PlotPoint = { label: string; on: string; x: number }
export type FunctionPlot = {
  kind: 'functionPlot'
  alt: string
  caption?: string
  axes: { x: FunctionAxis; y: FunctionAxis }
  functions: PlotFunction[]
  points?: PlotPoint[]
}
export type Figure = StillFigure | VectorPlot | FunctionPlot

// Notes text: prose in the notes subset (README, "Notes text"), which
// parseNotes in ./notes.ts reads. Every other text is plain, shown as written.
export type NotesText = string
export type Cited = { text: NotesText; facts: string[]; figure?: Figure }
export type Formula = { tex: string }
export type Code = { language: string; source: string }

type QuestionBase = { id: string; prompt: string; fact: string }
export type Question = QuestionBase &
  (
    | { kind: 'multiple-choice'; choices: string[]; answer: number }
    | { kind: 'number'; answer: number; tolerance: number }
    | { kind: 'order'; answer: string[] }
    | { kind: 'spot-the-mistake'; lines: string[]; answer: number }
    | { kind: 'predict-output'; code: Code; answer: string }
  )
export type TestQuestion = Question & { episode: string }
// timeLimitMinutes present: the test can be taken timed; absent: untimed only.
export type Test = { timeLimitMinutes?: number; questions: TestQuestion[] }

export type Scene = { text: string; facts: string[]; figure?: Figure }
export type Beats<T> = {
  coldOpen: T
  theTrick: T
  whatThisReallyIs: T
  formulaBesideCode: T
  theCatch: T
  next: T
}
export type WorkedExample = { problem: NotesText; steps: Cited[]; answer: NotesText }
export type Need = { course: string; episode: string }
// The optional video of an episode (docs/specs/episode-video.md). file is a
// media key into the media folder, outside git; captions and poster are paths
// inside the episode folder.
export type Video = { file: string; captions: string; poster: string; durationSeconds: number }
export type Lecture = {
  summary: string
  story: Beats<Scene[]>
  notes: {
    coldOpen: Cited
    theTrick: Cited
    whatThisReallyIs: { steps: Cited[]; workedExample: WorkedExample }
    formulaBesideCode: { formula: Formula; code: Code; facts: string[]; figure?: Figure }
    theCatch: Cited
    next: { text: NotesText }
  }
  needs: Need[]
  practiceCheck: Question[]
  video?: Video
}

export type Handout = {
  kitchenPicture: Cited
  mechanism: { steps: Cited[] }
  formulaAndCode: { formula: Formula; code: Code; facts: string[]; figure?: Figure }
  theCatch: Cited
}

export type Card = { id: string; front: string; facts: string[]; figure?: Figure } & (
  | { kind: 'what' | 'why' | 'spot-the-mistake'; back: string }
  | { kind: 'order'; steps: string[] }
)
export type Deck = { cards: Card[] }
