// The video first lecture against the real server (docs/specs/episode-pages.md,
// "Video first lecture" and "Episode video, served with seeking"): no mocks.
// playwright.preview.config.ts starts deploy/preview.sh on this checkout's
// courses, with the real MP4s of the media folder, and stops it afterwards.
// Local only: the hosted CI has no media folder, so it never runs this.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { parseVtt } from '../src/episode/vtt'
import { WELCOME_KEY } from '../src/product/welcome'

const SCHOOL = 'mathematics'
const COURSE = 'math-101'
const EPISODE = 'vectors'
const FOLDER = fileURLToPath(new URL(`../../../courses/${COURSE}/episodes/${EPISODE}/`, import.meta.url))
const entry = (JSON.parse(readFileSync(join(FOLDER, 'lecture.json'), 'utf8')) as { video?: { file: string; captions: string; poster: string; durationSeconds: number } }).video
if (!entry) throw new Error(`${COURSE}/${EPISODE} should have a video entry`)
const CUES = parseVtt(readFileSync(join(FOLDER, entry.captions), 'utf8'))
if (!CUES || CUES.length === 0) throw new Error(`${COURSE}/${EPISODE} should have captions with cues`)
const MEDIA = process.env.PREVIEW_E2E_MEDIA
if (!MEDIA) throw new Error('PREVIEW_E2E_MEDIA not set: start the suite with pnpm test:e2e:preview')
const MP4 = join(MEDIA, entry.file)
const API = `/api/courses/${COURSE}/episodes/${EPISODE}/video`
const PAGE = `/course/${SCHOOL}/${COURSE}/${EPISODE}/lecture`

// The Start here pop up is not what this suite looks at (docs/specs/product-page.md).
test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => window.localStorage.setItem(key, 'seen'), WELCOME_KEY)
})

const video = (page: Page) => page.locator('.win-episode video')
/** Text as a reader sees it: spaces folded, case dropped. */
const fold = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()
// A cue of four words or more is told apart from the notes; a shorter one ("5.") is in the notes on its own account.
const TELLING = CUES.filter((c) => fold(c.text).split(' ').length >= 4)
// At least 20, so the one in ten bound below still lets the notes share a cue sentence or two.
if (TELLING.length < 20 || TELLING.length < CUES.length / 2) throw new Error(`${COURSE}/${EPISODE} should have at least 20 captions of four words or more, and mostly such cues`)

/**
 * No transcript: no region, heading or line of that name, nothing under the player but its length (so no cue of any
 * size is written there), and the cues are not written out anywhere else. The notes may say a phrase the video says
 * (the vectors notes hold one cue, "a list of numbers kept in a fixed order."), so the page may hold a few cues of
 * four words or more, under one in ten of them; a transcript holds them all.
 */
async function noTranscript(page: Page) {
  const lecture = page.locator('.win-episode')
  await expect(lecture.getByRole('region', { name: 'Transcript' })).toHaveCount(0)
  await expect(lecture.getByRole('heading', { name: /transcript/i })).toHaveCount(0)
  await expect(lecture.getByText(/transcript/i)).toHaveCount(0)
  await expect(lecture.locator('.episode-video')).toHaveText(/^(This video cannot play right now\. The notes are below\.)?\s*Video, [0-9hmins ]+$/)
  const shown = fold(await lecture.innerText())
  const written = TELLING.filter((c) => shown.includes(fold(c.text))).map((c) => c.text)
  expect(written.length, `cues written out on the page, of ${TELLING.length}: ${written.join(' | ')}`).toBeLessThan(TELLING.length / 10)
}

test('the media folder holds the episode MP4 this suite plays', () => {
  expect(existsSync(MP4), `${MP4} is missing: render the episode, or set PREVIEW_MEDIA_DIR to a folder that holds it`).toBe(true)
})

test('the server sends the MP4 by range, and the captions and the poster, through the campus address', async ({ request }) => {
  const total = readFileSync(MP4).length
  const part = await request.get(API, { headers: { range: 'bytes=0-1023' } })
  expect(part.status()).toBe(206)
  expect(part.headers()['content-type']).toBe('video/mp4')
  expect(part.headers()['accept-ranges']).toBe('bytes')
  expect(part.headers()['content-range']).toBe(`bytes 0-1023/${total}`)
  expect((await part.body()).equals(readFileSync(MP4).subarray(0, 1024))).toBe(true)
  const tail = await request.get(API, { headers: { range: 'bytes=-16' } })
  expect(tail.status()).toBe(206)
  expect(tail.headers()['content-range']).toBe(`bytes ${total - 16}-${total - 1}/${total}`)
  const past = await request.get(API, { headers: { range: `bytes=${total}-` } })
  expect(past.status()).toBe(416)
  const captions = await request.get(`${API}/captions`)
  expect(captions.status()).toBe(200)
  expect(captions.headers()['content-type']).toBe('text/vtt; charset=utf-8')
  expect(await captions.text()).toBe(readFileSync(join(FOLDER, entry.captions), 'utf8'))
  const poster = await request.get(`${API}/poster`)
  expect(poster.status()).toBe(200)
  expect(poster.headers()['content-type']).toBe('image/png')
})

test('the lecture page shows the video and its captions track, and no transcript', async ({ page }) => {
  await page.goto(PAGE)
  await expect(video(page)).toBeVisible()
  await expect(video(page)).toHaveAttribute('src', API)
  await expect(video(page)).toHaveAttribute('poster', `${API}/poster`)
  await expect(video(page)).toHaveAttribute('controls', '')
  const track = video(page).locator('track')
  await expect(track).toHaveCount(1)
  await expect(track).toHaveAttribute('kind', 'captions')
  await expect(track).toHaveAttribute('src', `${API}/captions`)
  await expect(track).toHaveAttribute('default', '')
  // The browser read the captions file, every cue of it, and shows it.
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.textTracks[0]?.cues?.length ?? 0)).toBe(CUES.length)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.textTracks[0]?.mode)).toBe('showing')
  await noTranscript(page)
  await expect(page.getByRole('group', { name: 'Read' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mark lecture finished' })).toBeVisible()
})

test('the real video loads, seeks by range and shows the caption of that moment, where the browser can decode it', async ({ page }) => {
  await page.goto(PAGE)
  await expect(video(page)).toBeVisible()
  // The real episodes are H.264 with AAC. A Chromium built without that decoder cannot play them: then the page
  // must say so in the video's place, and this test checks that and nothing about playback.
  const decodes = await video(page).evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"'))
  test.info().annotations.push({ type: 'H.264 in this browser', description: decodes === '' ? 'no: playback not checked' : `${decodes}: playback checked` })
  if (decodes === '') {
    await expect(page.locator('.win-episode .video-frame').getByRole('status')).toHaveText('This video cannot play right now. The notes are below.')
    await noTranscript(page)
    return
  }
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.duration)).toBeCloseTo(entry.durationSeconds, 0)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.error)).toBeNull()
  // Seek into the middle of a cue far from the start: only a server that answers ranges lets the browser do it.
  const cue = CUES[Math.floor(CUES.length / 2)]!
  const at = (cue.start + cue.end) / 2
  const ranged = page.waitForResponse((r) => new URL(r.url()).pathname === API && r.status() === 206)
  await video(page).evaluate((v: HTMLVideoElement, t) => {
    v.currentTime = t
  }, at)
  await ranged
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => (v.seeking ? -1 : v.currentTime))).toBeCloseTo(at, 1)
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(2)
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => [...(v.textTracks[0]?.activeCues ?? [])].map((c) => (c as VTTCue).text.replace(/\s+/g, ' ')))).toEqual([cue.text])
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
})
