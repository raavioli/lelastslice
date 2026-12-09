// The optional episode video entry in lecture.json (docs/specs/episode-video.md).
// The minimal example has none; each case adds one and breaks one thing.
import { chmodSync, mkdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { validatePackage } from '../src/index.ts'
import { EP1, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const LECTURE = `${EP1}/lecture.json`
const GOOD = { file: 'math-101/vectors.mp4', captions: 'video/captions.vtt', poster: 'video/poster.png', durationSeconds: 433 }
const VTT = 'WEBVTT\n\n00:00.000 --> 00:02.000\nHello\n'

// A copy of the example whose episode 1 has the video entry (edited by
// change) and its two files on disk. The MP4 is deliberately not written.
function withVideo(change: (v: any) => void = () => {}, vtt: string | Buffer = VTT): string {
  const root = copyExample()
  mkdirSync(join(root, EP1, 'video'), { recursive: true })
  writeFileSync(join(root, EP1, 'video', 'captions.vtt'), vtt)
  writeFileSync(join(root, EP1, 'video', 'poster.png'), 'png')
  editJson(root, LECTURE, (d) => {
    d.video = structuredClone(GOOD)
    change(d.video)
  })
  return root
}

const only = (root: string) => validatePackage(root).map((e) => ({ rule: e.rule, file: e.file, pointer: e.pointer }))

describe('a valid video entry', () => {
  test('passes, and the MP4 need not exist', () => {
    expect(validatePackage(withVideo())).toEqual([])
  })
  test('a lecture with no video still passes', () => {
    expect(validatePackage(copyExample())).toEqual([])
  })
  test.each(['.jpg', '.jpeg', '.webp'])('a %s poster passes', (ext) => {
    const root = withVideo((v) => (v.poster = `video/poster${ext}`))
    writeFileSync(join(root, EP1, 'video', `poster${ext}`), 'x')
    expect(validatePackage(root)).toEqual([])
  })
  test('a fractional duration passes', () => {
    expect(validatePackage(withVideo((v) => (v.durationSeconds = 0.5)))).toEqual([])
  })
})

describe('the shape of the entry (schema)', () => {
  const bad = (pointer: string) => [{ rule: 'schema', file: LECTURE, pointer }]
  test.each(['file', 'captions', 'poster', 'durationSeconds'])('%s is required', (key) => {
    const root = withVideo((v) => delete v[key])
    expect(only(root)).toEqual([{ rule: 'schema', file: LECTURE, pointer: '/video' }])
  })
  test('no other key', () => {
    expect(only(withVideo((v) => (v.url = 'x')))).toEqual(bad('/video'))
  })
  // Every path of the entry is plain lowercase ASCII: each segment starts
  // with a letter or digit and holds only a-z, 0-9, dot, underscore, hyphen.
  const odd = [
    '%2e%2e/a', 'a%2Fb', '\uFF0E\uFF0E/a', 'a?', 'a#x', 'a b', 'a\0b', 'a\nb', 'a\tb', '~/a', 'a:b', 'C:/a', 'a\\b',
    'https://cdn.example/a', '/a', '../a', './a', 'a/./b', 'a/../b', 'a//b', '.hidden/a', 'a/.b', '\u00e9/a', 'UPPER/a', 'Dir/a', 'a/B',
  ]
  const tails = (ext: string) => [`a%b${ext}`, `a~b${ext}`, `caf\u00e9${ext}`, `a/b%c${ext}`, `a/b~c${ext}`, `a/caf\u00e9${ext}`]
  const ends = (ext: string) => [...odd.map((x) => x + ext), ext, `a${ext}/`, `a${ext}\n`, 'a.bad', ...tails(ext)]
  test.each([...ends('.mp4'), 'a.webm', 'a.mov', 'a.mp4x'])('media key %j is refused', (file) => {
    expect(only(withVideo((v) => (v.file = file)))).toEqual(bad('/video/file'))
  })
  test.each([...ends('.vtt'), 'CAPTIONS.vtt', 'a.VTT', 'a.srt'])('captions path %j is refused', (captions) => {
    expect(only(withVideo((v) => (v.captions = captions)))).toEqual(bad('/video/captions'))
  })
  test.each([...ends('.png'), 'Poster.PNG', 'a.PNG', 'a.gif', 'a.svg', 'a.JPG', 'a.Webp'])('poster path %j is refused', (poster) => {
    expect(only(withVideo((v) => (v.poster = poster)))).toEqual(bad('/video/poster'))
  })
  test.each(['math-101/vectors.mp4', 'a.b_c-d/0.mp4', 'a..mp4'])('media key %j passes the shape rule', (file) => {
    expect(only(withVideo((v) => (v.file = file)))).toEqual([])
  })
  test.each([0, -1, '433', null])('duration %j is refused', (n) => {
    expect(only(withVideo((v) => (v.durationSeconds = n)))).toEqual(bad('/video/durationSeconds'))
  })
})

describe('the files of the entry', () => {
  test('a missing captions file is reported, naming the episode and field', () => {
    const root = withVideo((v) => (v.captions = 'video/none.vtt'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({
        rule: 'video-file',
        file: LECTURE,
        pointer: '/video/captions',
        message: expect.stringMatching(/episode episode-1.*captions.*video\/none\.vtt/),
      }),
    ])
  })
  test('a missing poster file is reported', () => {
    const root = withVideo((v) => (v.poster = 'video/none.png'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'video-file', pointer: '/video/poster', message: expect.stringMatching(/episode episode-1.*poster/) }),
    ])
  })
  test('a folder is named as a folder, not as outside', () => {
    const root = withVideo((v) => (v.captions = 'video/dir.vtt'))
    mkdirSync(join(root, EP1, 'video', 'dir.vtt'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'video-file', pointer: '/video/captions', message: expect.stringMatching(/episode episode-1.*captions.*folder/) }),
    ])
    expect(validatePackage(root)[0]?.message).not.toMatch(/outside/)
  })
  test.each(['captions', 'poster'] as const)('a link inside the folder is refused as the %s', (field) => {
    const ext = field === 'captions' ? 'vtt' : 'png'
    const root = withVideo((v) => (v[field] = `video/alias.${ext}`))
    symlinkSync(join(root, EP1, 'video', `${field}.${ext}`), join(root, EP1, 'video', `alias.${ext}`))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'video-file', pointer: `/video/${field}`, message: expect.stringMatching(new RegExp(`episode episode-1.*${field}.*(is a link|through a link)`)) }),
    ])
  })
  test.each(['captions', 'poster'] as const)('a link out of the episode folder is refused as the %s', (field) => {
    const ext = field === 'captions' ? 'vtt' : 'png'
    const root = withVideo((v) => (v[field] = `video/alias.${ext}`))
    symlinkSync(join(root, 'example-course', 'course.json'), join(root, EP1, 'video', `alias.${ext}`))
    expect(only(root)).toEqual([{ rule: 'video-file', file: LECTURE, pointer: `/video/${field}` }])
  })
  test('a linked folder on the path is refused', () => {
    const root = withVideo((v) => (v.poster = 'linked/poster.png'))
    symlinkSync(join(root, EP1, 'video'), join(root, EP1, 'linked'))
    expect(only(root)).toEqual([{ rule: 'video-file', file: LECTURE, pointer: '/video/poster' }])
  })
  test('a file saved in another case is not found, on any disk', () => {
    const root = withVideo()
    renameSync(join(root, EP1, 'video', 'captions.vtt'), join(root, EP1, 'video', 'Captions.vtt'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'video-file', pointer: '/video/captions', message: expect.stringMatching(/episode episode-1.*captions.*does not exist/) }),
    ])
  })
  test('a folder in another case on the path is not found', () => {
    const root = withVideo()
    renameSync(join(root, EP1, 'video'), join(root, EP1, 'Video'))
    expect(only(root)).toEqual([
      { rule: 'video-file', file: LECTURE, pointer: '/video/captions' },
      { rule: 'video-file', file: LECTURE, pointer: '/video/poster' },
    ])
  })
})

describe('where the episode folder itself is a link', () => {
  const found = (root: string) => validatePackage(root).filter((e) => e.rule === 'video-file')
  const rules = (root: string) => {
    const errors = found(root)
    for (const e of errors) expect(e.message).toContain('lies outside the course folder')
    return errors.map((e) => e.pointer)
  }
  test('a linked episode folder is refused, though the walk starts inside it', () => {
    const root = withVideo()
    const ep = join(root, EP1)
    renameSync(ep, join(root, 'moved'))
    symlinkSync(join(root, 'moved'), ep)
    expect(rules(root)).toEqual(['/video/captions', '/video/poster'])
  })
  test('a linked episodes folder is refused', () => {
    const root = withVideo()
    const episodes = dirname(join(root, EP1))
    renameSync(episodes, join(root, 'moved'))
    symlinkSync(join(root, 'moved'), episodes)
    expect(rules(root)).toEqual(['/video/captions', '/video/poster'])
  })
  test('a sibling folder whose name starts like the course folder does not count as inside', () => {
    const root = withVideo()
    const ep = join(root, EP1)
    mkdirSync(join(root, 'example-course-x'))
    renameSync(ep, join(root, 'example-course-x', 'episode-1'))
    symlinkSync(join(root, 'example-course-x', 'episode-1'), ep)
    expect(rules(root)).toEqual(['/video/captions', '/video/poster'])
  })
})

// Mode bits do nothing for root, so these are skipped when running as root.
describe.skipIf(process.getuid?.() === 0)('files the validator may not read', () => {
  const locked = (path: string, mode: number, run: () => void) => {
    chmodSync(path, mode)
    try {
      run()
    } finally {
      chmodSync(path, 0o755)
    }
  }
  test.each([0o444, 0o000])('a video folder with mode %o is reported, not thrown', (mode) => {
    const root = withVideo()
    locked(join(root, EP1, 'video'), mode, () => {
      expect(validatePackage(root)).toEqual([
        expect.objectContaining({ rule: 'video-file', pointer: '/video/captions', message: expect.stringMatching(/episode episode-1.*captions.*EACCES/) }),
        expect.objectContaining({ rule: 'video-file', pointer: '/video/poster', message: expect.stringMatching(/episode episode-1.*poster.*EACCES/) }),
      ])
    })
  })
  test('an unreadable captions file is a read error, not "not UTF 8"', () => {
    const root = withVideo()
    locked(join(root, EP1, 'video', 'captions.vtt'), 0o000, () => {
      const found = validatePackage(root)
      expect(found).toEqual([
        expect.objectContaining({ rule: 'video-captions', pointer: '/video/captions', message: expect.stringMatching(/episode episode-1.*captions.*cannot be read.*EACCES/) }),
      ])
      expect(found[0]?.message).not.toMatch(/UTF/)
    })
  })
})

describe('a file used as a folder', () => {
  test('is named as a file, not a folder', () => {
    const root = withVideo((v) => (v.captions = 'video/poster.png/c.vtt'))
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({ rule: 'video-file', pointer: '/video/captions', message: expect.stringMatching(/episode episode-1.*captions.*poster\.png is a file, not a folder/) }),
    ])
  })
})

describe('the captions are WebVTT', () => {
  const rule = (root: string) => only(root).map((e) => e.rule)
  test.each([
    ['a bare header', 'WEBVTT'],
    ['a space then a title', 'WEBVTT - title\n\ncue'],
    ['a tab', 'WEBVTT\tx\n'],
    ['a CRLF', 'WEBVTT\r\n\r\n'],
    ['a lone CR', 'WEBVTT\r\r'],
    ['a BOM before it', '\uFEFFWEBVTT\n\n'],
  ])('%s passes', (_name, text) => {
    expect(rule(withVideo(() => {}, text))).toEqual([])
  })
  test.each([
    ['SubRip text', '1\n00:00:01,000 --> 00:00:02,000\nHi\n'],
    ['a lower case header', 'webvtt\n'],
    ['a header with trailing letters', 'WEBVTTX\n'],
    ['text before the header', '\nWEBVTT\n'],
    ['an empty file', ''],
    ['two BOMs', '\uFEFF\uFEFFWEBVTT\n'],
  ])('%s is refused', (_name, text) => {
    const root = withVideo(() => {}, text)
    expect(validatePackage(root)).toEqual([
      expect.objectContaining({
        rule: 'video-captions',
        file: LECTURE,
        pointer: '/video/captions',
        message: expect.stringMatching(/episode episode-1.*captions.*WEBVTT followed by the end of the file, a space, a tab or a line break/),
      }),
    ])
  })
  test('bytes that are not UTF 8 are refused', () => {
    expect(rule(withVideo(() => {}, Buffer.from([0x57, 0x45, 0x42, 0x56, 0x54, 0x54, 0x0a, 0xff])))).toEqual(['video-captions'])
  })
})
