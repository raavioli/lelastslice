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

const video = (page: Page) => page.locator('.win-episode video')
const transcript = (page: Page) => page.getByRole('region', { name: 'Transcript' })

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

test('the lecture page shows the video, its captions track and the whole transcript', async ({ page }) => {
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
  // The browser read the same captions file the transcript is written from, and shows it.
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.textTracks[0]?.cues?.length ?? 0)).toBe(CUES.length)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.textTracks[0]?.mode)).toBe('showing')
  const lines = transcript(page).getByRole('listitem')
  await expect(lines).toHaveCount(CUES.length)
  await expect(lines.first()).toContainText(CUES[0]!.text)
  await expect(lines.last()).toContainText(CUES.at(-1)!.text)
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
    await expect(page.locator('.win-episode .video-frame').getByRole('status')).toHaveText(/cannot play/)
    await expect(transcript(page).getByRole('listitem')).toHaveCount(CUES.length)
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
  await expect(transcript(page).locator('li[aria-current="true"]')).toContainText(cue.text)
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
})
