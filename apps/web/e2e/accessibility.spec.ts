// The accessibility gate in a real browser (backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md): every page in routes-list.ts, and
// the states the spec lists under Scope, is scanned with axe and fails on a serious or critical violation; the controls prove the gate can fail.
import type { Page } from '@playwright/test'
import { PAGES } from '../src/episode/pageList'
import { ROUTE_PATHS } from '../src/routePaths'
import { ALLOWED, broad, button, expectNoSeriousViolations, gate, namesOne, scan, stillNeeded, switchedOff, TAGS, unowned, violationsFor, type Allowed } from './axe'
import { CARD, expect, map, realCatalogue, realEpisode, serveCardCourse, serveRealCourses, settled, test, ticketFile, win } from './fixtures'
import { SCANNED, type Scanned } from './routes-list'
import { realTest, serveTests } from './serveTests'

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
  await serveTests(page)
})

test.describe('the routes list', () => {
  test('covers every path in makeRoutes', () => {
    const covered = new Set(SCANNED.map((s) => s.route))
    expect(ROUTE_PATHS.filter((p) => !covered.has(p)), 'addresses in src/routePaths.ts with no page in e2e/routes-list.ts').toEqual([])
    expect([...covered].filter((p) => !ROUTE_PATHS.includes(p)), 'pages in e2e/routes-list.ts for an address that is gone').toEqual([])
    const urls = SCANNED.map((s) => s.url)
    expect(urls.filter((u, i) => urls.indexOf(u) !== i), 'pages listed twice').toEqual([])
  })

  test('holds every course on the live campus, and every episode of it', () => {
    // Worked out here from the catalogue the learner is served, with no course left out: the sample course is on the live campus too.
    const served = realCatalogue().schools.flatMap((school) =>
      school.courses.flatMap((course) => {
        const home = `/course/${school.slug}/${course.slug}`
        return [home, ...course.seasons.flatMap((season) => season.episodes.flatMap((episode) => PAGES.map((p) => `${home}/${episode.slug}/${p.page}`)))]
      }),
    )
    expect(served.length, 'the catalogue serves courses').toBeGreaterThan(0)
    const urls = new Set(SCANNED.map((s) => s.url))
    expect(served.filter((u) => !urls.has(u)), 'pages a learner can open on the live campus that e2e/routes-list.ts does not scan').toEqual([])
  })
})

test.describe('the routes list, for practice tests', () => {
  test('holds every test a learner can open: each published season\'s test and each course\'s final', () => {
    // Worked out here from the catalogue and the server's rule: a season with a published episode has a test, and a course with one has a final.
    const served = realCatalogue().schools.flatMap((school) =>
      school.courses.flatMap((course) => {
        const home = `/course/${school.slug}/${course.slug}`
        const seasons = course.seasons.filter((s) => s.episodes.length > 0)
        return [...seasons.map((s) => ({ url: `${home}/seasons/${s.slug}/test`, course: course.slug, season: s.slug as string | null })), ...(seasons.length > 0 ? [{ url: `${home}/test`, course: course.slug, season: null }] : [])]
      }),
    )
    expect(served.length, 'the catalogue serves tests').toBeGreaterThan(0)
    expect(served.filter((t) => realTest(t.course, t.season) === null).map((t) => t.url), 'published seasons and courses whose test.json is missing').toEqual([])
    const urls = new Set(SCANNED.map((s) => s.url))
    expect(served.filter((t) => !urls.has(t.url)).map((t) => t.url), 'tests a learner can open that e2e/routes-list.ts does not scan').toEqual([])
  })
})

/** Open a scanned page and wait until it shows what the learner sees. */
async function open(page: Page, s: Scanned) {
  await page.goto(s.url)
  await expect(s.ready(page)).toBeVisible()
  // A scan while the camera flies would read a moving map.
  if (s.campus) await settled(page)
}

/** A signed in learner, as /api/me answers for one: an email, a role, and two ways to sign in. */
const LEARNER = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner'], identities: [{ kind: 'email' }, { kind: 'passkey', label: 'Laptop' }] }

/** One lecture and one desk, named: the first in catalogue order changes when a course or an episode lands. */
const COURSE = 'essential-maths'
const EPISODE = 'logs-turn-products-into-sums'

/**
 * The live campus as a returning learner finds it (spec, "Scope", item 9): the cheat sheet and the flash cards of one episode,
 * bookmarked from the Roadmap window the way a learner does it, lie as two folders on the desk of that course. Gives their ids.
 */
async function bookmarkedCampus(page: Page): Promise<string[]> {
  const school = realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === COURSE))
  const course = school?.courses.find((c) => c.slug === COURSE)
  const season = course?.seasons.find((s) => s.episodes.some((e) => e.slug === EPISODE))
  if (!school || !course || !season) throw new Error(`the live campus should serve ${COURSE}/${EPISODE}`)
  await page.goto(`/course/${school.slug}/${COURSE}`)
  const toggles = win(page, 'Roadmap').locator(`li[data-episode="${EPISODE}"]`).getByRole('button', { name: /^Bookmark / })
  await expect(toggles, 'a cheat sheet and a deck to bookmark').toHaveCount(2)
  for (const toggle of await toggles.all()) {
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  }
  // The bookmarks are kept on this device, so the campus at its own address draws them.
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  const ids = ['sheet', 'cards'].map((kind) => `${school.slug}/${COURSE}/desks/${season.slug}/${EPISODE}/${kind}`)
  for (const id of ids) await expect(page.locator(`.iso svg g.hit[role="button"][data-id="${id}"]`), `the folder ${id} lies on the desk`).toBeAttached()
  await settled(page)
  return ids
}

test.describe('axe', () => {
  for (const s of SCANNED) {
    test(`axe: ${s.url}`, async ({ page, errors }) => {
      void errors
      await open(page, s)
      await expectNoSeriousViolations(page, { label: s.url, campus: s.campus })
    })
  }

  test('axe: Practice page after answering its practice check', async ({ page, errors }) => {
    void errors
    // Its answer is read from the course.
    const practice = SCANNED.find((s) => s.url.endsWith(`/${COURSE}/${EPISODE}/practice`))
    const q = realEpisode(COURSE, EPISODE)?.lecture.practiceCheck.find((c) => c.kind === 'number')
    if (!practice || q?.kind !== 'number') throw new Error(`the Practice page of ${COURSE}/${EPISODE} should be scanned, and hold a practice check that takes a number`)
    await open(page, practice)
    const question = page.getByRole('region', { name: 'Practice check' }).getByRole('listitem').filter({ has: page.getByLabel(q.prompt, { exact: true }) })
    const box = question.getByRole('textbox')
    const feedback = question.getByRole('status')
    // A wrong answer first, then the right one: both kinds of feedback are scanned.
    await box.fill(String(q.answer + 1000))
    await box.press('Enter')
    await expect(feedback).toHaveText('Not quite.')
    await expectNoSeriousViolations(page, { label: `${practice.url}, after a wrong answer`, campus: practice.campus })
    await box.fill(String(q.answer))
    await box.press('Enter')
    await expect(feedback).toHaveText('Right.')
    await expectNoSeriousViolations(page, { label: `${practice.url}, after the right answer`, campus: practice.campus })
  })

  test('axe: the Roadmap window with a course card', async ({ page, errors }) => {
    void errors
    // No course in the repository has a card yet, so the scan of each course page above sees none: the sample course is served with one.
    await serveCardCourse(page)
    const url = `/course/${CARD.school}/${CARD.course}`
    await page.goto(url)
    const card = page.getByRole('dialog', { name: 'Roadmap' }).locator('.course-card')
    // Found as an element, not by its name: a picture with no alt text is for the scan to report.
    const picture = card.locator('img')
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { message: 'the kitchen picture is drawn' }).toBe(true)
    await expect(card.getByText(CARD.code, { exact: true })).toBeVisible()
    await expect(card.getByRole('list', { name: 'Requires' }).getByRole('link')).toHaveCount(CARD.prerequisites.length)
    await settled(page)
    await expectNoSeriousViolations(page, { label: `${url}, with a course card`, campus: 'live' })
    // The headings of the window step down one level at a time: the window, the course, then the parts of the course.
    const levels = await page.getByRole('dialog', { name: 'Roadmap' }).getByRole('heading').evaluateAll((all) => all.map((h) => Number(h.tagName.slice(1))))
    expect(levels.slice(0, 3), 'the window title, the course title, then Requires').toEqual([2, 3, 4])
    expect(levels.every((l, i) => i === 0 || l <= levels[i - 1]! + 1), `no heading level skipped: ${levels.join(' ')}`).toBe(true)
  })

  test('axe: the campus with a cheat sheet and a deck bookmarked', async ({ page, errors }) => {
    void errors
    const ids = await bookmarkedCampus(page)
    await expectNoSeriousViolations(page, { label: '/, with two folders bookmarked', campus: 'live' })
    // A line that says it needs a bookmark names a folder this scan lays down, and no other (none today: the table is empty).
    const laid = ids.map((id) => button(id))
    expect(ALLOWED.filter((a) => a.state === 'bookmarked' && !laid.includes(a.selector)).map((a) => a.selector), 'a bookmarked exclusion names a folder bookmarked here').toEqual([])
  })

  test('axe: /registrar, signed in', async ({ page, errors }) => {
    void errors
    // Every other scan runs signed out (spec, "Scope", item 13). Here the server names a learner, so the Registration window
    // draws the Account view and the header draws the account badge. Both are asserted before the scan.
    await page.route('**/api/me', (route) => route.fulfill({ json: LEARNER })) // rule: signed-in-scan-names-a-learner
    await page.goto('/registrar')
    const account = win(page, 'Sign in')
    await expect(account.getByRole('heading', { name: 'Your account' }), 'the Account view is drawn, not the sign in form').toBeVisible()
    await expect(account.getByRole('region', { name: 'Your account' })).toContainText(LEARNER.email)
    await expect(account.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await expect(page.getByRole('banner').getByRole('link', { name: `Account: ${LEARNER.email}` }), 'the header draws the account badge').toBeVisible()
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/registrar, signed in', campus: 'live' })
  })
})

// States a learner reaches inside a page, by pressing its own buttons (spec, "Scope", item 12): the back of a flash card, an order
// card on both sides, the screen that ends a deck, and the Meditation Room while a session runs. Each state is asserted before
// its scan, so a scan can never pass on the face the page loads with.
test.describe('axe: states inside a page', () => {
  test('axe: the flash cards turned over, an order card, and the end of the deck', async ({ page, errors }) => {
    void errors
    const deck = SCANNED.find((s) => s.url.endsWith(`/${COURSE}/${EPISODE}/deck`))
    const cards = realEpisode(COURSE, EPISODE)?.deck.cards ?? []
    const first = cards[0]
    const at = cards.findIndex((c) => c.kind === 'order')
    const order = cards[at]
    if (!deck || !first || first.kind === 'order' || order?.kind !== 'order') throw new Error(`the deck of ${COURSE}/${EPISODE} should be scanned, open on a card with a written back, and hold an order card`)
    await open(page, deck)
    const n = cards.length
    const card = (side: string, i = 1) => page.getByRole('group', { name: `Card ${i} of ${n}, ${side}`, exact: true })
    const flip = page.getByRole('button', { name: 'Flip card' })

    // The back of the first card: its answer, on the tint of the turned card.
    await flip.click() // rule: scan-card-back
    await expect(card('back')).toBeVisible()
    await expect(card('back').getByText(first.back, { exact: true })).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${deck.url}, the first card turned over`, campus: deck.campus })

    // The order card, front: the steps and the buttons that move them.
    for (let i = 0; i < at; i++) await page.getByRole('button', { name: 'Next card' }).click() // rule: scan-order-card
    await expect(card('front', at + 1).getByRole('list', { name: 'Steps, in your order' })).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${deck.url}, the order card`, campus: deck.campus })
    // And back: the verdict and the right order.
    await flip.click() // rule: scan-order-card-back
    await expect(card('back', at + 1).getByRole('list', { name: 'The right order' })).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${deck.url}, the order card turned over`, campus: deck.campus })

    // The end of the deck, once every card is known.
    for (let i = 0; i < n; i++) await page.getByRole('button', { name: 'I knew it' }).click() // rule: scan-deck-done
    await expect(page.getByText('Every card is known.', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start again' })).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${deck.url}, with every card known`, campus: deck.campus })
  })

  test('axe: the Meditation Room while a session runs', async ({ page, errors }) => {
    void errors
    const room = SCANNED.find((s) => s.url === '/place/meditation')
    if (!room) throw new Error('the Meditation Room should be scanned')
    await open(page, room)
    const w = win(page, 'Meditation Room')
    // Running: the lengths are locked, Stop is live, and the breath is spoken.
    await w.getByRole('button', { name: 'Start' }).click() // rule: scan-meditation-running
    await expect(w.getByRole('button', { name: 'Stop' })).toBeEnabled()
    const lengths = w.getByRole('group', { name: 'Session length' }).getByRole('radio')
    await expect(lengths.first()).toBeDisabled()
    await expect(lengths.and(w.locator(':enabled'))).toHaveCount(0)
    await expect(w.getByRole('status')).toHaveText(/^(Breathe in|Hold|Breathe out)$/)
    await expectNoSeriousViolations(page, { label: `${room.url}, while a session runs`, campus: room.campus })
  })
})

// The two layouts of the window layer that the other scans never draw (spec, "Scope", item 10): the tray of minimised windows
// on a wide screen, and the sheets and their tabs on a phone.
const NOTES = 'Notes'

test.describe('axe: a minimised window', () => {
  test('axe: /notes, with the window minimised to the tray', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await win(page, NOTES).getByRole('button', { name: `Minimise ${NOTES}` }).click()
    await expect(page.getByRole('toolbar', { name: 'Minimised windows' }).getByRole('button', { name: NOTES })).toBeVisible()
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/notes, with the window minimised', campus: 'live' })
  })
})

test.describe('axe: a 390x844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  const tabs = (page: Page) => page.getByRole('navigation', { name: 'Open windows' })

  test('axe: / on a phone', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/, on a phone', campus: 'live' })
  })

  test('axe: /notes on a phone, as a sheet with its tab', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await expect(tabs(page).getByRole('button')).toHaveCount(1)
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/notes, on a phone', campus: 'live' })
  })

  test('axe: two windows open on a phone, switched with tabs', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Sign in')).toBeVisible()
    await expect(tabs(page).getByRole('button')).toHaveCount(2)
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/registrar on a phone, with two windows open', campus: 'live' })
    // The other sheet in front: the tab that was current is now the plain one.
    await tabs(page).getByRole('button', { name: NOTES }).click()
    await expect(win(page, NOTES)).toBeVisible()
    await settled(page)
    await expectNoSeriousViolations(page, { label: '/notes on a phone, with two windows open', campus: 'live' })
  })
})

// Pages with no address of their own (spec, "Scope", item 8): what the learner sees while the campus loads, when it cannot load,
// when it holds no school, and when a page breaks. Each is reached the way a learner would reach it, by what the server answers
// for the catalogue; the shipped app has no route that exists only to break. None of them draws a campus, so no exclusion applies.
test.describe('axe: states', () => {
  const HOME = '/'

  test('axe: the campus while it loads', async ({ page, errors }) => {
    void errors
    // The catalogue answer is held back until the scan is done.
    let release = () => {}
    const held = new Promise<void>((done) => (release = done))
    await page.route('**/api/catalogue', async (route) => {
      await held
      await route.fulfill({ json: realCatalogue() })
    })
    await page.goto(HOME)
    await expect(page.getByText('Loading the campus...')).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${HOME}, while the campus loads`, campus: null })
    release()
    await expect(map(page)).toBeVisible()
  })

  // No errors fixture: the browser logs the 503 itself.
  test('axe: the campus when it cannot load', async ({ page }) => {
    await page.route('**/api/catalogue', (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
    await page.goto(HOME)
    await expect(page.getByRole('alert')).toHaveText('Could not load the campus: Catalogue request failed with status 503. Check your connection, then reload the page.')
    await expectNoSeriousViolations(page, { label: `${HOME}, when the campus cannot load`, campus: null })
  })

  test('axe: the campus with no school', async ({ page, errors }) => {
    void errors
    await page.route('**/api/catalogue', (route) => route.fulfill({ json: { schools: [] } }))
    await page.goto(HOME)
    await expect(page.getByText('No schools yet. Check back soon.')).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${HOME}, with no school`, campus: null })
  })

  // No errors fixture: the page breaks on purpose, and React logs it.
  test('axe: the error page', async ({ page }) => {
    // A catalogue with no list of schools: the campus throws while it draws, and the error page takes its place.
    await page.route('**/api/catalogue', (route) => route.fulfill({ json: {} }))
    await page.goto(HOME)
    const alert = page.getByRole('alert')
    await expect(alert.getByRole('heading', { name: 'Someone dropped the pizza' })).toBeVisible()
    await expect(alert.getByRole('button', { name: 'Try again' })).toBeVisible()
    // The header and footer stay around it: this is the error page inside the layout, as a learner gets it.
    await expect(page.getByRole('banner')).toBeVisible()
    await expectNoSeriousViolations(page, { label: `${HOME}, the error page`, campus: null })
  })
})

// The negative controls (spec, "Negative controls"). Nine of them (spec items 1 to 5, 7 to 9 and 14) plant a fault in a loaded
// page and read it back through violationsFor, the function the gate uses, asserting on the rule id. The other five do not go
// through it: "seen as stale" reads the findings of the scan (stillNeeded), "runs every rule of the standard" reads the raw axe
// run (switchedOff), and "names no element, or several" plants links and counts them (namesOne), whatever axe says of them. Two
// kinds sit outside this group and load no page: "typed wider" (broad) and the owner controls (unowned) read text alone.
test.describe('controls', () => {
  /** A fault planted in the page, in a box of its own at the end of the body. */
  const plant = (page: Page, html: string, boxId = 'lls-control') =>
    page.evaluate(
      ([h, id]) => {
        const box = document.createElement('div')
        box.id = id!
        box.innerHTML = h!
        document.body.append(box)
      },
      [html, boxId],
    )
  const IMG = '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">' // critical: image-alt
  const link = (id: string) => `<a id="${id}" href="/nowhere"></a>` // serious: link-name
  /** moderate: html-xml-lang-mismatch. The page says one language in lang and another in xml:lang. */
  const mismatchLang = (page: Page) => page.evaluate(() => document.documentElement.setAttribute('xml:lang', 'fr'))
  const OLD_ROLE = '<div role="directory">A list of rooms</div>' // minor: aria-deprecated-role
  /** The control page, the not found page, draws no campus. */
  const HERE = { label: 'control', campus: null }
  const rules = (found: { rule: string; impact: string }[]) => found.map((f) => `${f.rule} (${f.impact})`)

  test.beforeEach(async ({ page }) => {
    // The not found page: the plainest page there is, and clean on its own (its scan test above).
    await page.goto('/not-on-the-menu')
    await expect(page.getByRole('heading', { name: 'This is not on the menu' })).toBeVisible()
  })

  test('control: the gate reports an image without alt text', async ({ page }) => {
    expect(rules(await violationsFor(page, HERE)), 'the page is clean before the plant').toEqual([])
    await plant(page, IMG)
    expect(rules(await violationsFor(page, HERE)), 'a critical finding fails the gate').toEqual(['image-alt (critical)'])
    await expect(expectNoSeriousViolations(page, HERE), 'the assertion the scan tests use fails too').rejects.toThrow(/serious or critical accessibility violations on control[^]*image-alt \(critical\) at (#lls-control > )?img/)
  })

  test('control: every level of the standard is scanned', async ({ page }) => {
    // One serious or critical fault per tag of the standard (spec, "Standard"); each rule carries that tag and no other of the four
    // (installed source, axe-core 4.14.0). A tag dropped from TAGS in e2e/axe.ts leaves its fault unreported here.
    const LEVELS = [
      { tag: 'wcag2a', rule: 'image-alt (critical)', html: IMG },
      { tag: 'wcag2aa', rule: 'color-contrast (serious)', html: '<p style="color:#777;background:#888">Words that are hard to read</p>' },
      { tag: 'wcag21a', rule: 'label-content-name-mismatch (serious)', html: '<button type="button" aria-label="Close">Open lesson</button>' },
      { tag: 'wcag21aa', rule: 'autocomplete-valid (serious)', html: '<input type="text" aria-label="Your name" autocomplete="bogus">' },
    ]
    for (const l of LEVELS) await plant(page, l.html, `lls-${l.tag}`)
    const found = rules(await violationsFor(page, HERE))
    for (const l of LEVELS) expect(found, `the ${l.tag} rules are run: a planted ${l.rule} fault is reported`).toContain(l.rule)
    expect(found.length, 'each plant trips its own rule and no other').toBe(LEVELS.length)
    expect([...TAGS].sort(), 'the tags are the four the spec names, and no more').toEqual(LEVELS.map((l) => l.tag).sort())
  })

  test('control: impact boundary', async ({ page }) => {
    await plant(page, link('lls-link') + OLD_ROLE)
    await mismatchLang(page)
    // The plants all fire: axe sees the moderate and the minor one, so their absence below is the filter's doing.
    expect(rules(await scan(page)).sort(), 'what axe reports, of any impact').toEqual(['aria-deprecated-role (minor)', 'html-xml-lang-mismatch (moderate)', 'link-name (serious)'])
    expect(rules(await violationsFor(page, HERE)), 'a serious finding fails the gate; a moderate or minor one does not').toEqual(['link-name (serious)'])
    // The two lesser findings are not lost: the gate notes each on the test, under its impact.
    const noted = test.info().annotations.filter((a) => a.type.startsWith('axe ')).map((a) => `${a.type}: ${a.description}`)
    expect(noted.sort(), 'a moderate or minor finding is noted on the test as an annotation').toEqual(['axe minor: control: aria-deprecated-role at div[role="directory"]', 'axe moderate: control: html-xml-lang-mismatch at html'])
  })

  test('control: ALLOWED filters per node', async ({ page }) => {
    const table: Allowed[] = [{ rule: 'link-name', selector: '#lls-inside', ticket: 'LLS-0', campus: 'demo' }]
    await plant(page, link('lls-link-inside') + IMG, 'lls-inside')
    expect(rules(await violationsFor(page, { label: 'control', campus: 'demo' }, table)), 'inside the element, only the rule named is allowed').toEqual(['image-alt (critical)'])
    await plant(page, link('lls-link-outside'), 'lls-outside')
    const found = await violationsFor(page, { label: 'control', campus: 'demo' }, table)
    expect(found.map((f) => `${f.rule} at ${f.target}`), 'the same rule outside the element still fails').toEqual(['image-alt at #lls-inside > img', 'link-name at #lls-link-outside'])
  })

  /** A button on the live campus map, as the drawing makes one (a g.hit with a role and a data-id), painting "Open lesson" and named "Close". */
  const plantCampusButtons = (page: Page, ids: string[]) =>
    page.evaluate((all) => {
      const svg = document.querySelector('.iso svg')!
      const NS = 'http://www.w3.org/2000/svg'
      for (const id of all) {
        const g = document.createElementNS(NS, 'g')
        g.setAttribute('class', 'hit')
        g.setAttribute('role', 'button')
        g.setAttribute('tabindex', '0')
        g.setAttribute('aria-label', 'Close')
        g.setAttribute('data-id', id)
        const text = document.createElementNS(NS, 'text')
        text.textContent = 'Open lesson'
        g.append(text)
        svg.append(g)
      }
    }, ids)
  const RULE_LABEL = 'label-content-name-mismatch'
  const NAMED = 'planted/course/whiteboard/whiteboard/9'
  const planted = (id: string): Allowed => ({ rule: RULE_LABEL, selector: button(id), ticket: 'LLS-0', campus: 'live' })
  const dataIds = (page: Page, found: { target: string }[]) => Promise.all(found.map((f) => page.evaluate((t) => document.querySelector(t)?.getAttribute('data-id') ?? t, f.target)))

  test('control: a planted ALLOWED line excuses the one campus button it names, and a button outside the drawing still fails', async ({ page }) => {
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await settled(page)
    await plantCampusButtons(page, [NAMED])
    await plant(page, '<button id="lls-button" type="button" aria-label="Close">Open lesson</button>')
    const found = await violationsFor(page, { label: 'control', campus: 'live' }, [planted(NAMED)])
    expect(found.map((f) => `${f.rule} at ${f.target}`), 'the planted button outside the drawing fails, and the campus button the line names does not').toEqual([`${RULE_LABEL} at #lls-button`])
    expect((await violationsFor(page, { label: 'control', campus: 'live' }, [])).length, 'with no line, the named campus button fails too').toBe(2)
  })

  test('control: a campus button a planted ALLOWED line does not name still fails', async ({ page }) => {
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await settled(page)
    // Copies of the excused button: same paint and name, another id. One id shares nothing with the excused one; one is the
    // excused id with words in front, one is the excused id with words behind. A selector that compared a part of the id would excuse one.
    const copies = ['other-school/other/whiteboard/whiteboard/9', `x-${NAMED}`, `${NAMED}-2`]
    await plantCampusButtons(page, [NAMED, ...copies])
    const found = await violationsFor(page, { label: 'control', campus: 'live' }, [planted(NAMED)])
    expect((await dataIds(page, found)).sort(), 'an exclusion names one button by its whole id, so every copy fails and the button named does not').toEqual([...copies].sort())
  })

  test('control: an exclusion for one campus excuses nothing on another', async ({ page }) => {
    const table: Allowed[] = [{ rule: 'link-name', selector: '#lls-inside', ticket: 'LLS-0', campus: 'demo' }]
    await plant(page, link('lls-link-inside'), 'lls-inside')
    expect(rules(await violationsFor(page, { label: 'control', campus: null }, table)), 'a page that draws no campus is not excused').toEqual(['link-name (serious)'])
    expect(rules(await violationsFor(page, { label: 'control', campus: 'live' }, table)), 'a page that draws the live campus is not excused by a sample campus line').toEqual(['link-name (serious)'])
    expect(rules(await violationsFor(page, { label: 'control', campus: 'demo' }, table)), 'the campus named is excused').toEqual([])
  })

  test('control: the gate runs every rule of the standard', async ({ page }) => {
    const run = await switchedOff(page)
    expect(run.standard.length, 'the standard holds rules to run').toBeGreaterThan(50)
    expect(run.standard, 'the rule this control switches off below is one of them').toContain('button-name')
    expect(run.off, 'rules of the standard that the gate in e2e/axe.ts does not run').toEqual([])
    // The same run with one rule switched off, as a disableRules call on the gate would do it.
    expect((await switchedOff(page, gate(page).disableRules(['button-name']))).off, 'a rule switched off is seen').toEqual(['button-name'])
  })

  test('control: the gate scans inside a window', async ({ page }) => {
    // The run covers the whole document (spec, "Gate"): an include or exclude call on the gate in e2e/axe.ts would narrow every
    // scan at once (installed source, @axe-core/playwright 4.14.0, dist/index.mjs). Every other control plants at the end of the
    // body, so only this one sees a gate that leaves the windows out.
    const THERE = { label: 'control', campus: 'live' as const }
    await page.goto('/notes')
    const w = win(page, NOTES)
    await expect(w).toBeVisible()
    await settled(page)
    expect(rules(await violationsFor(page, THERE)), 'the page is clean before the plant').toEqual([])
    await w.evaluate((el, html) => el.insertAdjacentHTML('beforeend', html), IMG) // rule: gate-scans-whole-page
    const found = await violationsFor(page, THERE)
    expect(rules(found), 'a fault inside a window fails the gate').toEqual(['image-alt (critical)'])
    expect(await page.evaluate((t) => document.querySelector(t)?.closest('[role="dialog"]') != null, found[0]!.target), 'the fault reported is the one inside the window').toBe(true)
  })

  test('control: an exclusion that names no element, or several, is seen', async ({ page }) => {
    const line = (selector: string): Allowed => ({ rule: 'link-name', selector, ticket: 'LLS-0', campus: 'demo' })
    await plant(page, '<a class="lls-twin" href="/a"></a><a class="lls-twin" id="lls-one" href="/b"></a>')
    expect(await namesOne(page, line('.lls-twin')), 'a selector that names two elements is not one element').toBe(false)
    expect(await namesOne(page, line('#lls-none')), 'a selector that names nothing is not one element').toBe(false)
    expect(await namesOne(page, line('#lls-one')), 'a selector that names one element is').toBe(true)
  })

  test('control: an exclusion that matches nothing is seen as stale', async ({ page }) => {
    const entry: Allowed = { rule: 'image-alt', selector: 'body', ticket: 'LLS-0', campus: 'demo' }
    expect(await stillNeeded(page, entry), 'nothing on the page trips the rule, so the exclusion is stale').toBe(false)
    await plant(page, IMG)
    expect(await stillNeeded(page, entry), 'with the fault planted the exclusion is needed').toBe(true)
  })
})

// The control that reads text alone (spec, "Negative controls", item 12). It sits outside the group above, whose hook loads the
// not found page before each test, so a fault in that page cannot fail it.
test.describe('controls on text alone', () => {
  test('control: an exclusion typed wider than one campus button is refused', ({ page }) => {
    expect(page.url(), 'this control reads the text of a selector and loads no page').toBe('about:blank')
    const line = (selector: string): Allowed => ({ rule: 'label-content-name-mismatch', selector, ticket: 'LLS-0', campus: 'demo' })
    const reason = (selector: string) => [`LLS-0: ${selector} is not one campus button named by its whole id`]
    // The whole drawing, every button of it, a part of an id, and a named button with a second selector behind it.
    const WIDE = ['.iso', '.iso svg g.hit[role="button"]', '.iso svg g.hit[role="button"][data-id$="/whiteboard/whiteboard/9"]', `${button('a/b/lecture/screen/1')}, .iso`]
    for (const selector of WIDE) expect(broad([line(selector)]), `${selector} is wider than one button`).toEqual(reason(selector))
    expect(broad([line(button('a/b/lecture/screen/1'))]), 'the selector that button makes is one button').toEqual([])
  })
})

// An exclusion needs an owner (spec, "Exclusions", item 4): a ticket that is on the board, is not Done, and names the fault it is to fix.
test.describe('the owners of exclusions', () => {
  const RULE = 'label-content-name-mismatch'
  const table: Allowed[] = [{ rule: RULE, selector: '#lls-inside', ticket: 'LLS-0', campus: 'demo' }]
  const ticket = (status: string, body: string) => `---\nid: LLS-0\nstatus: ${status}\n---\n\n${body}\n`

  // These read the table and the text of a ticket, and load no page (spec, "Negative controls").
  test.afterEach(({ page }) => {
    expect(page.url(), 'a check of who owns an exclusion loads no page').toBe('about:blank')
  })

  test('every exclusion is owned by an open ticket that names its fault', () => {
    expect(unowned(ALLOWED, ticketFile), 'exclusions in e2e/axe.ts with no open ticket that records the fault').toEqual([])
  })

  test('control: a planted exclusion whose ticket is missing from backlog/tasks is unowned', () => {
    const planted: Allowed[] = [{ rule: RULE, selector: '#lls-inside', ticket: 'LLS-99999', campus: 'demo' }]
    expect(unowned(planted, ticketFile), 'read from the real board, which holds no such ticket').toEqual(['LLS-99999: no ticket in backlog/tasks'])
  })

  test('control: an exclusion whose ticket is not on the board is unowned', () => {
    expect(unowned(table, () => null)).toEqual(['LLS-0: no ticket in backlog/tasks'])
  })

  test('control: an exclusion whose ticket is Done is unowned', () => {
    expect(unowned(table, () => ticket('Done', `The button holds its painted words (${RULE}).`))).toEqual(['LLS-0: the ticket is Done'])
  })

  test('control: an exclusion whose ticket does not name its rule is unowned', () => {
    expect(unowned(table, () => ticket('In Progress', 'Islands on water, with boats.'))).toEqual([`LLS-0: the ticket does not name ${RULE}`])
  })

  test('control: an open ticket that names the rule owns its exclusion', () => {
    expect(unowned(table, () => ticket('In Progress', `The button holds its painted words (${RULE}).`))).toEqual([])
  })
})

// An exclusion is removed when its ticket lands: once its rule no longer fires on its element, this fails.
test.describe('stale ALLOWED entries fail', () => {
  /** The first scanned page that draws the campus an exclusion names. */
  const pageOf = (a: Allowed) => SCANNED.find((s) => s.campus === a.campus)

  test('every exclusion names a campus that a scanned page draws, and no element twice', () => {
    expect(ALLOWED.filter((a) => !pageOf(a)).map((a) => `${a.ticket}: ${a.selector} on the ${a.campus} campus`)).toEqual([])
    expect(ALLOWED.filter((a) => a.state === 'bookmarked' && a.campus !== 'live').map((a) => a.selector), 'only the live campus is scanned with bookmarks a learner made').toEqual([])
    expect(broad(ALLOWED), 'lines of ALLOWED in e2e/axe.ts that are not the selector button makes').toEqual([])
    const keys = ALLOWED.map((a) => `${a.campus} ${a.rule} ${a.selector}`)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i), 'lines listed twice').toEqual([])
  })
  for (const a of ALLOWED) {
    test(`${a.ticket}: ${a.rule} still fires on ${a.selector} (${a.campus} campus${a.state ? `, ${a.state}` : ''})`, async ({ page }) => {
      // A folder lies on the desk only once it is bookmarked, so its line is checked on the campus that holds the bookmarks.
      if (a.state === 'bookmarked') await bookmarkedCampus(page)
      else await open(page, pageOf(a)!)
      expect(await namesOne(page, a), `this line of ALLOWED in e2e/axe.ts names no element of the ${a.campus} campus, or more than one`).toBe(true)
      expect(await stillNeeded(page, a), `${a.ticket} has fixed this, or the element has moved: remove or correct this line of ALLOWED in e2e/axe.ts, and its row in backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md`).toBe(true)
    })
  }
})
