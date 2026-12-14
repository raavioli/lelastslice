import { describe, expect, it } from 'vitest'
import { clock, parseVtt, videoLength } from './vtt'

describe('parseVtt', () => {
  it('reads each cue with its start, its end and its text', () => {
    const cues = parseVtt('WEBVTT\n\n1\n00:00:06.125 --> 00:00:07.500\nTonight\'s question:\n\n2\n00:00:07.500 --> 00:00:10.850\nwhich other pizza is most like the margherita?\n')
    expect(cues).toEqual([
      { start: 6.125, end: 7.5, text: "Tonight's question:" },
      { start: 7.5, end: 10.85, text: 'which other pizza is most like the margherita?' },
    ])
  })

  it('skips a byte order mark, the header text and Windows line ends', () => {
    expect(parseVtt('\uFEFFWEBVTT Episode 1\r\nKind: captions\r\n\r\n00:00:01.000 --> 00:00:02.000\r\nHello\r\n')).toEqual([{ start: 1, end: 2, text: 'Hello' }])
  })

  it('leaves out NOTE, STYLE and REGION blocks', () => {
    const text = 'WEBVTT\n\nNOTE made by the builder\nover two lines\n\nSTYLE\n::cue { color: red }\n\nREGION\nid:r1\n\nNOTE\n\n00:00:01.000 --> 00:00:02.000\nOnly this\n'
    expect(parseVtt(text)).toEqual([{ start: 1, end: 2, text: 'Only this' }])
  })

  it('reads a block as a cue when a timing line is its first or second line, whatever the line above it says, as the WebVTT parser does', () => {
    // The parser looks for the arrow before it looks at STYLE or REGION, and has no rule for NOTE: the line above is the cue's name.
    const text = 'WEBVTT\n\nNOTE\n00:00:01.000 --> 00:00:02.000\nNamed NOTE\n\nNOTE 1\n00:00:03.000 --> 00:00:04.000\nNamed NOTE 1\n\nSTYLE\n00:00:05.000 --> 00:00:06.000\nNamed STYLE\n\nREGION\n00:00:07.000 --> 00:00:08.000\nNamed REGION\n'
    expect(parseVtt(text)).toEqual([
      { start: 1, end: 2, text: 'Named NOTE' },
      { start: 3, end: 4, text: 'Named NOTE 1' },
      { start: 5, end: 6, text: 'Named STYLE' },
      { start: 7, end: 8, text: 'Named REGION' },
    ])
  })

  it('reads nothing from a real NOTE, STYLE or REGION block, which holds no arrow', () => {
    const text = 'WEBVTT\n\nNOTE\n\nNOTE one line\n\nNOTE\nover\nthree lines\n\nSTYLE\n::cue { color: red }\n\nREGION\nid:r1\nlines:3\n'
    expect(parseVtt(text)).toEqual([])
  })

  it('looks only at the first line of a block that holds an arrow: a bad one leaves the block out, even above a valid one', () => {
    expect(parseVtt('WEBVTT\n\n00:01 --> 00:02.000\n00:00:03.000 --> 00:00:04.000\nNot read\n')).toEqual([])
  })

  it('tells blocks apart by blank lines alone: this is not a full WebVTT parser', () => {
    // Two cues with no blank line between them read as one, and a cue straight under the header is not read.
    expect(parseVtt('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nA\n00:00:03.000 --> 00:00:04.000\nB\n')).toEqual([{ start: 1, end: 2, text: 'A 00:00:03.000 --> 00:00:04.000 B' }])
    expect(parseVtt('WEBVTT\n00:00:01.000 --> 00:00:02.000\nUnder the header\n')).toEqual([])
  })

  it('reads hours of one digit, and a timing line with no space around its arrow, as a browser does', () => {
    expect(parseVtt('WEBVTT\n\n0:00:01.000 --> 0:00:02.000\nOne digit\n')).toEqual([{ start: 1, end: 2, text: 'One digit' }])
    expect(parseVtt('WEBVTT\n\n00:01.000-->00:02.000\nNo space\n')).toEqual([{ start: 1, end: 2, text: 'No space' }])
    expect(parseVtt('WEBVTT\n\n00:01.000-->00:02.000 line:0\nSettings after\n')).toEqual([{ start: 1, end: 2, text: 'Settings after' }])
  })

  it('joins the lines of a cue with a space', () => {
    expect(parseVtt('WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nFirst line\nsecond line\n')).toEqual([{ start: 1, end: 4, text: 'First line second line' }])
  })

  it('reads times with and without hours, and ignores the cue settings after them', () => {
    const cues = parseVtt('WEBVTT\n\n00:59.900 --> 01:00.100 line:0 position:20%\nShort\n\n01:02:03.004 --> 100:00:00.000 align:start\nLong\n')
    expect(cues?.map((c) => [c.start, c.end])).toEqual([
      [59.9, 60.1],
      [3723.004, 360000],
    ])
  })

  it('drops the markup inside a cue and reads its character references', () => {
    expect(parseVtt('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v Rina>Salt &amp; <i>pepper</i> &lt;3 a&nbsp;b</v>\n')).toEqual([{ start: 1, end: 2, text: 'Salt & pepper <3 a b' }])
  })

  it('skips a block with no time line, a bad time line, and a cue with no text', () => {
    const text = 'WEBVTT\n\njust words\n\n00:00:01 --> 00:00:02.000\nBad start\n\n00:00:03.000 --> 00:00:04.000\n\n00:00:05.000 --> 00:00:06.000\nKept\n'
    expect(parseVtt(text)).toEqual([{ start: 5, end: 6, text: 'Kept' }])
  })

  it('is null for a file that is not WebVTT, such as a page of HTML', () => {
    expect(parseVtt('<!doctype html><title>x</title>')).toBeNull()
    expect(parseVtt('')).toBeNull()
    expect(parseVtt('WEBVTTX\n\n00:00:01.000 --> 00:00:02.000\nNo\n')).toBeNull()
  })

  it('is an empty list for a WebVTT file with no cue', () => {
    expect(parseVtt('WEBVTT')).toEqual([])
  })
})

describe('clock', () => {
  it.each([
    [0, '0:00'],
    [6.125, '0:06'],
    [59.9, '0:59'],
    [433, '7:13'],
    [3723.004, '1:02:03'],
  ])('writes %s seconds as %s', (seconds, text) => {
    expect(clock(seconds)).toBe(text)
  })
})

describe('videoLength', () => {
  it.each([
    [433, 'Video, 7 min 13 s'],
    [435.23, 'Video, 7 min 15 s'],
    [392.7, 'Video, 6 min 33 s'],
    [45, 'Video, 45 s'],
    [420, 'Video, 7 min'],
    [59.6, 'Video, 1 min'],
    [3723, 'Video, 1 h 2 min 3 s'],
    [0.2, 'Video, 1 s'],
  ])('writes %s seconds as %s', (seconds, text) => {
    expect(videoLength(seconds)).toBe(text)
  })
})
