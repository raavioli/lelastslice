// A video's length in words, for the lecture page (docs/specs/episode-pages.md,
// "Video first lecture"), and a reader of the WebVTT captions file: its cues
// as plain text with their times. The page draws no cue itself; the reader
// gives the preview suite (apps/web/e2e-preview) its cue times and is the
// reader the captions check of packages/course-format is held to
// (packages/course-format/test/notes.test.ts).

/** One caption cue: when it shows, in seconds, and what it says. */
export type Cue = { start: number; end: number; text: string }

// A WebVTT time as a browser reads one: minutes, seconds and thousandths, with hours of one digit or more in front
// when there are any.
const TIME = String.raw`(?:(\d+):)?([0-5]\d):([0-5]\d)\.(\d{3})`
// The timing line: two times around the arrow, with or without space beside it, then any cue settings.
const TIMING = new RegExp(String.raw`^[ \t]*${TIME}[ \t]*-->[ \t]*${TIME}(?:[ \t].*)?$`)
const REFS: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '' }

const seconds = (h: string | undefined, m: string, s: string, ms: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000

/** A cue's text without its markup (voice, class and style tags), its character references read. */
const plain = (text: string) =>
  text
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, name: string) => REFS[name]!)
    .replace(/\s+/g, ' ')
    .trim()

/**
 * The cues of a WebVTT file, in file order; null when the text is not WebVTT at all (a page of HTML, say).
 * A block is a cue when the first of its lines to hold an arrow (-->) is its first or second line and is a valid
 * timing line, whatever the line above it says, as the WebVTT parser has it. Only that first arrow line is looked
 * at: a block whose first arrow line is not a valid timing line is left out, even when a valid one follows. A NOTE,
 * STYLE or REGION block holds no arrow when it follows the format, so it is no cue. Cue names and cue settings are
 * left out. Blocks are told apart by blank lines alone.
 */
export function parseVtt(source: string): Cue[] | null {
  const blocks = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)
  if (!/^WEBVTT(?:[ \t\n]|$)/.test(blocks[0] ?? '')) return null
  const cues: Cue[] = []
  for (const block of blocks.slice(1)) {
    const lines = block.split('\n')
    // The time line is the first line, or the second under a cue name.
    const at = lines.findIndex((l) => l.includes('-->'))
    if (at < 0 || at > 1) continue
    const m = TIMING.exec(lines[at]!)
    if (!m) continue
    const text = plain(lines.slice(at + 1).join(' '))
    if (text) cues.push({ start: seconds(m[1], m[2]!, m[3]!, m[4]!), end: seconds(m[5], m[6]!, m[7]!, m[8]!), text })
  }
  return cues
}

/** A time as a player shows it: 0:06, 7:13, 1:02:03. */
export function clock(time: number): string {
  const t = Math.floor(time)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = String(t % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** A video's length in words, to the nearest second and never less than one: "Video, 7 min 13 s". */
export function videoLength(durationSeconds: number): string {
  const t = Math.max(1, Math.round(durationSeconds))
  const parts = [
    [Math.floor(t / 3600), 'h'],
    [Math.floor((t % 3600) / 60), 'min'],
    [t % 60, 's'],
  ] as const
  return `Video, ${parts
    .filter(([n]) => n > 0)
    .map(([n, unit]) => `${n} ${unit}`)
    .join(' ')}`
}
