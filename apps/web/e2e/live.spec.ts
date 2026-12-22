import { roadmapOf } from '../src/roadmap'
import { crumbs, expect, map, test } from './fixtures'

// "/" draws the live catalogue; here /api/catalogue is mocked.
const catalogue = {
  schools: [
    {
      slug: 'mock',
      title: 'Mock School',
      slot: { i: -1, j: 0 },
      courses: [
        {
          slug: 'mock-course',
          title: 'Mock Course',
          seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'Episode 1', lesson: 'A mock lesson' }] }],
        },
      ],
    },
  ],
}

test('/ draws the campus from GET /api/catalogue', async ({ page, errors }) => {
  void errors
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: catalogue }))
  // The server answers a course with no roadmap.json with its published seasons.
  await page.route('**/api/courses/mock-course/roadmap', (route) => route.fulfill({ json: roadmapOf(catalogue.schools[0]!.courses[0]!) }))
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'School: Mock School', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Course: Mock Course', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'School: Mathematics', exact: true })).toHaveCount(0)
  await expect(crumbs(page)).toHaveCount(0) // at the whole campus the trail is one word, so none is drawn (LLS-163)
})
