// The video first lecture in a real browser (docs/specs/episode-pages.md,
// "Video first lecture"), in the Episode window over the campus: the sample
// course's episode 2 is served with a video, the fixture clip of e2e/media.
// With SHOTS_DIR set, the window is saved there at each size.
import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expectNoSeriousViolations } from './axe'
import { PAGES } from '../src/episode/pageList'
import { expect, MEDIA, serveVideoEpisode, test, VIDEO_EPISODE, watchErrors, win } from './fixtures'

const CLIP_BYTES = statSync(join(MEDIA, 'clip.mp4')).size

const ADDRESS = `/course/${VIDEO_EPISODE.school}/${VIDEO_EPISODE.course}/${VIDEO_EPISODE.episode}/lecture`
const VIDEO_API = `/api/courses/${VIDEO_EPISODE.course}/episodes/${VIDEO_EPISODE.episode}/video`
const CUES = ['The oven is warming up.', 'One slice is cut,', 'and the last slice is yours.']
const SIZES = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '390x844', width: 390, height: 844 },
] as const

const lecture = (page: Page) => win(page, 'Lecture')
const video = (page: Page) => lecture(page).locator('video')
/** What to read first, the section straight under the video. */
const needs = (page: Page) => lecture(page).getByRole('region', { name: 'Before this one' })
/** No transcript: no region or heading of that name, and no caption written out on the page. */
async function noTranscript(page: Page) {
  await expect(lecture(page).getByRole('region', { name: 'Transcript' })).toHaveCount(0)
  await expect(lecture(page).getByRole('heading', { name: /transcript/i })).toHaveCount(0)
  await expect(lecture(page).getByText(/transcript/i)).toHaveCount(0)
  for (const cue of CUES) await expect(lecture(page).getByText(cue)).toHaveCount(0)
}

/** What the player is doing: its time, whether it plays, and the caption on screen. */
const playing = (page: Page) =>
  video(page).evaluate((v: HTMLVideoElement) => {
    const track = v.textTracks[0]
    return { time: v.currentTime, paused: v.paused, ended: v.ended, captions: track?.mode, caption: [...(track?.activeCues ?? [])].map((c) => (c as VTTCue).text) }
  })

async function open(page: Page) {
  await page.goto(ADDRESS)
  await expect(lecture(page).getByRole('heading', { level: 1, name: VIDEO_EPISODE.title })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The clip has loaded far enough to play and to seek, and its captions are read. */
async function ready(page: Page) {
  // First, that this browser can play the fixture at all: a test that fails below then fails for the page's own reasons.
  expect(await video(page).evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="av01.0.00M.08"')), 'the browser plays AV1 in MP4').not.toBe('')
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => (v.seekable.length ? v.seekable.end(0) : 0))).toBe(VIDEO_EPISODE.seconds)
  await expect.poll(() => video(page).evaluate((v: HTMLVideoElement) => v.textTracks[0]?.cues?.length ?? 0)).toBe(CUES.length)
}

/** Neither the page nor the window's body scrolls sideways. */
async function noSidewaysScroll(page: Page) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll).toBeLessThanOrEqual(inner)
  const [body, client] = await page.locator('.win-episode .win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
  expect(body).toBeLessThanOrEqual(client)
}

test.describe('with its video', () => {
  test.beforeEach(async ({ page }) => {
    await serveVideoEpisode(page)
  })

  test('the lecture starts with the video, its poster and its length, not playing', async ({ page, errors }) => {
    void errors
    const poster = page.waitForResponse((r) => new URL(r.url()).pathname === `${VIDEO_API}/poster`)
    await open(page)
    await ready(page)
    expect((await poster).status()).toBe(200)
    await expect(lecture(page).getByRole('figure', { name: 'Video, 3 s' })).toBeVisible()
    await expect(video(page)).toHaveAttribute('aria-label', `Video: ${VIDEO_EPISODE.title}`)
    expect(await playing(page)).toMatchObject({ time: 0, paused: true })
    // The browser's own picture in picture stays on offer.
    expect(await video(page).evaluate((v: HTMLVideoElement) => document.pictureInPictureEnabled && !v.disablePictureInPicture)).toBe(true)
    // The video comes before what to read first, which comes before the notes, with no transcript between them.
    const tops = await Promise.all([video(page), needs(page), lecture(page).getByRole('region', { name: 'Cold open' })].map(async (l) => (await l.boundingBox())!.y))
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    await noTranscript(page)
    // What to read first sits straight under the video's length: no box between them, and no overlap.
    const length = (await lecture(page).getByRole('figure', { name: 'Video, 3 s' }).boundingBox())!
    const gap = tops[1]! - (length.y + length.height)
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThan(48)
    await expect(lecture(page).getByRole('group', { name: 'Read' })).toHaveCount(0)
    await expect(lecture(page).locator('.track-story')).toHaveCount(0)
  })

  test('shows the captions by default, on the video and nowhere else', async ({ page, errors }) => {
    void errors
    await open(page)
    await ready(page)
    expect((await playing(page)).captions).toBe('showing')
    const track = video(page).locator('track')
    await expect(track).toHaveCount(1)
    await expect(track).toHaveAttribute('kind', 'captions')
    await expect(track).toHaveAttribute('default', '')
    expect(await video(page).evaluate((v: HTMLVideoElement) => [...(v.textTracks[0]?.cues ?? [])].map((c) => (c as VTTCue).text))).toEqual(CUES)
    await video(page).evaluate((v: HTMLVideoElement) => {
      v.currentTime = 1.5
    })
    await expect.poll(async () => (await playing(page)).caption).toEqual([CUES[1]])
    await noTranscript(page)
  })

  test('the keyboard reaches the video, plays, pauses and seeks it, then reaches the link under it', async ({ page, errors }) => {
    void errors
    await open(page)
    await ready(page)
    // Tab from the last of the episode's page links reaches the Show as switch (LLS-167: Pages, then Scroll), and Tab from
    // the switch lands on the video.
    await lecture(page).getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: PAGES[PAGES.length - 1]!.name }).focus()
    await page.keyboard.press('Tab')
    await expect(lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Scroll' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(video(page)).toBeFocused()
    await page.keyboard.press('Space')
    await expect.poll(async () => (await playing(page)).paused).toBe(false)
    await expect.poll(async () => (await playing(page)).time).toBeGreaterThan(0)
    expect((await playing(page)).caption).toHaveLength(1)
    await page.keyboard.press('Space')
    await expect.poll(async () => (await playing(page)).paused).toBe(true)
    // End seeks to the end and Home back to the start.
    await page.keyboard.press('End')
    await expect.poll(async () => (await playing(page)).time).toBe(VIDEO_EPISODE.seconds)
    await page.keyboard.press('Home')
    await expect.poll(async () => (await playing(page)).time).toBe(0)
    // Past the player's own controls, the first Tab to leave the video comes to the link of Before this one: nothing
    // stands between them.
    const link = needs(page).getByRole('link', { name: 'Episode 1' })
    const onVideo = () => video(page).evaluate((v) => v === document.activeElement)
    let tabs = 0
    do await page.keyboard.press('Tab')
    while (++tabs < 12 && (await onVideo()))
    await expect(link).toBeFocused()
    // Watching to the end marks nothing: the button is still there.
    await expect(lecture(page).getByRole('button', { name: 'Mark lecture finished' })).toBeVisible()
  })

  test('the Cheat sheet opens from the lecture, and the video goes with the page', async ({ page, errors }) => {
    void errors
    await open(page)
    await ready(page)
    await lecture(page).getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Cheat sheet' }).click()
    const sheet = win(page, 'Cheat sheet')
    await expect(sheet.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await expect(page).toHaveURL(/\/episode-2\/handout$/)
    await expect(page.locator('video')).toHaveCount(0)
    await sheet.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Flash cards' }).click()
    await expect(win(page, 'Flash cards').getByRole('group', { name: /^Card 1 of / })).toBeVisible()
  })

  test('on paper the video is left out, with no transcript in its place, and the notes are printed', async ({ page, errors }) => {
    void errors
    await open(page)
    await ready(page)
    // The length is found by its text: a figure that is not drawn has left the accessibility tree, so no role finds it.
    const length = lecture(page).getByText('Video, 3 s')
    await expect(length).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(video(page)).toBeHidden()
    await expect(length).toBeHidden()
    // The whole player is left out, wrapper and all: no empty block keeps a margin above the notes.
    await expect(lecture(page).locator('.episode-video')).toHaveCSS('display', 'none')
    await noTranscript(page)
    await expect(lecture(page).locator('.track-notes')).toHaveCount(6)
    await expect(lecture(page).locator('.track-notes').first()).toBeVisible()
  })

  test('the story figure of a beat is drawn with its notes, on screen and on paper', async ({ page, errors }) => {
    void errors
    await open(page)
    await ready(page)
    const trick = lecture(page).getByRole('region', { name: 'The trick' })
    const img = trick.locator('.track-notes').getByRole('img', { name: 'Sample figure: a long red arrow and a short green arrow leave one corner at the same angle.' })
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await expect(trick.getByText('Sample caption: two arrows, one direction.')).toBeVisible()
    await expect(lecture(page).getByText('Sample scene: the kitchen move.')).toHaveCount(0)
    await noSidewaysScroll(page)
    await page.emulateMedia({ media: 'print' })
    await expect(img).toBeVisible()
    await expect(trick.getByText('Sample caption: two arrows, one direction.')).toBeVisible()
  })

  // The browser logs each 416 itself, so this test does not ask for a clean console.
  test('the mocked video answers ranges as the server does: a span, an open span, a suffix, and 416 past the end', async ({ page }) => {
    await open(page)
    const ask = (range: string) =>
      page.evaluate(
        async ([url, r]) => {
          const res = await fetch(url!, { headers: { range: r! } })
          return { status: res.status, range: res.headers.get('content-range'), bytes: (await res.arrayBuffer()).byteLength }
        },
        [VIDEO_API, range],
      )
    const total = CLIP_BYTES
    expect(await ask('bytes=0-99')).toEqual({ status: 206, range: `bytes 0-99/${total}`, bytes: 100 })
    expect(await ask(`bytes=${total - 10}-`)).toEqual({ status: 206, range: `bytes ${total - 10}-${total - 1}/${total}`, bytes: 10 })
    expect(await ask('bytes=-16')).toEqual({ status: 206, range: `bytes ${total - 16}-${total - 1}/${total}`, bytes: 16 })
    expect(await ask(`bytes=${total}-`)).toMatchObject({ status: 416, range: `bytes */${total}` })
    // As the server: a suffix longer than the file is refused, not cut to the whole file.
    expect(await ask(`bytes=-${total + 1}`)).toMatchObject({ status: 416, range: `bytes */${total}` })
  })

  for (const size of SIZES) {
    test.describe(`at ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } })

      test('the video fits the window, with nothing to scroll sideways, and axe finds nothing serious', async ({ page, errors }) => {
        void errors
        await open(page)
        await ready(page)
        const body = (await page.locator('.win-episode .win-body').boundingBox())!
        const v = (await video(page).boundingBox())!
        expect(v.x).toBeGreaterThanOrEqual(body.x)
        expect(v.x + v.width).toBeLessThanOrEqual(body.x + body.width + 1)
        expect(v.width / v.height).toBeCloseTo(16 / 9, 1)
        await noTranscript(page)
        await noSidewaysScroll(page)
        await expectNoSeriousViolations(page, { label: `${ADDRESS} with its video, ${size.name}`, campus: 'live' })
        if (process.env.SHOTS_DIR) await lecture(page).screenshot({ path: `${process.env.SHOTS_DIR}/video-lecture-${size.name}.png` })
      })
    })
  }
})

test.describe('without its MP4', () => {
  test.beforeEach(async ({ page }) => {
    await serveVideoEpisode(page, { mp4: false })
  })

  test('the lecture says the video cannot play, and keeps the notes', async ({ page }) => {
    // The browser logs the 404 of the MP4 itself: that one message, about that one address, is expected, and nothing else.
    const seen: string[] = []
    const missing: string[] = []
    watchErrors(page, seen, { is: (text, url) => text.includes('status of 404') && new URL(url).pathname === VIDEO_API, seen: missing })
    await open(page)
    await expect(lecture(page).getByRole('figure', { name: 'Video, 3 s' }).getByRole('status')).toHaveText('This video cannot play right now. The notes are below.')
    await expect(page.locator('video')).toHaveCount(0)
    await noTranscript(page)
    await expect(lecture(page).locator('.track-notes')).toHaveCount(6)
    await noSidewaysScroll(page)
    await expectNoSeriousViolations(page, { label: `${ADDRESS} without its MP4`, campus: 'live' })
    expect(seen, 'console and page errors').toEqual([])
    expect(missing, 'the 404 of the MP4, logged once').toHaveLength(1)
    if (process.env.SHOTS_DIR) await lecture(page).screenshot({ path: `${process.env.SHOTS_DIR}/video-lecture-no-mp4.png` })
  })
})
