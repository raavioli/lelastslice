// The cues of a WebVTT captions file, as the app's transcript reads them
// (apps/web/src/episode/vtt.ts, parseVtt), so that the validator checks the
// text a learner is shown, no more and no less. test/notes.test.ts runs both
// readers over the same files and fails when they part.
//
// Blocks are told apart by empty lines alone, and the header block is no
// cue. A block is a cue when its first line to hold an arrow is its first or
// second line and is a timing line, whatever the line above it says. A NOTE,
// STYLE or REGION that follows the format holds no arrow. The lines after the
// timing line are read together: tags dropped, character references read,
// spaces folded. A cue with no text is left out.

const TIME = String.raw`(?:\d+:)?[0-5]\d:[0-5]\d\.\d{3}`
const TIMING = new RegExp(String.raw`^[ \t]*${TIME}[ \t]*-->[ \t]*${TIME}(?:[ \t].*)?$`)
const REFS: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '' }

/** Each cue's text, and the line of the file its text starts on, counting from 1. */
export function captionCues(source: string): { line: number; text: string }[] {
  // The split keeps each gap, so the line a block starts on can be counted.
  const parts = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/(\n{2,})/)
  const cues: { line: number; text: string }[] = []
  let line = 1
  parts.forEach((block, k) => {
    const at = line
    line += block.split('\n').length - 1
    if (k % 2 === 1 || k === 0) return // rule: captions-header-is-no-cue
    const lines = block.split('\n')
    const arrow = lines.findIndex((l) => l.includes('-->'))
    if (arrow < 0 || arrow > 1 || !TIMING.test(lines[arrow]!)) return // rule: captions-cue-by-first-arrow
    const text = lines
      .slice(arrow + 1)
      .join(' ') // rule: captions-cue-lines-together
      .replace(/<[^>]*>/g, '') // rule: captions-tags-dropped
      .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, name: string) => REFS[name]!)
      .replace(/\s+/g, ' ')
      .trim()
    if (text) cues.push({ line: at + arrow + 1, text })
  })
  return cues
}
