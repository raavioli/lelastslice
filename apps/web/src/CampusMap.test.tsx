import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CampusMap } from './CampusMap'
import { fixture } from './fixture'
import { frameBox, layoutCatalogue, viewBoxString } from './layout'

const okFetch = (body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))

afterEach(() => {
  vi.unstubAllGlobals()
})

async function mount() {
  vi.stubGlobal('fetch', okFetch(fixture))
  render(<CampusMap />)
  return screen.findByRole('img', { name: 'Campus map' })
}

const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent

describe('CampusMap', () => {
  it('shows loading text while fetching', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<CampusMap />)
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  it('renders a label for every school, course and episode', async () => {
    await mount()
    for (const s of fixture.schools) {
      expect(screen.getByText(s.title)).toBeInTheDocument()
      for (const c of s.courses) {
        expect(screen.getByText(c.title)).toBeInTheDocument()
        for (const se of c.seasons) {
          for (const e of se.episodes) expect(screen.getByText(e.title)).toBeInTheDocument()
        }
      }
    }
  })

  it('zooms to a school on click and backs out to the campus', async () => {
    const user = userEvent.setup()
    const svg = await mount()
    const root = layoutCatalogue(fixture)
    const campusView = viewBoxString(frameBox(root.box))
    expect(svg).toHaveAttribute('viewBox', campusView)
    expect(crumbs()).toBe('Campus')

    const school = root.children[1]!
    await user.click(screen.getByText('Mathematics'))
    expect(svg).toHaveAttribute('viewBox', viewBoxString(frameBox(school.box)))
    expect(svg.getAttribute('viewBox')).not.toBe(campusView)
    expect(crumbs()).toBe('Campus / Mathematics')

    await user.click(screen.getByRole('button', { name: 'Back out' }))
    expect(svg).toHaveAttribute('viewBox', campusView)
    expect(crumbs()).toBe('Campus')
  })

  it('zooms to an episode and shows all four levels', async () => {
    const user = userEvent.setup()
    const svg = await mount()
    const root = layoutCatalogue(fixture)
    const school = root.children[0]!
    const course = school.children[0]!
    const episode = course.children[0]!.children[0]!

    await user.click(screen.getByText('Sample School'))
    await user.click(screen.getByText('Sample Course'))
    expect(crumbs()).toBe('Campus / Sample School / Sample Course')
    await user.click(screen.getByText('SC1 Episode 1'))
    expect(svg).toHaveAttribute('viewBox', viewBoxString(frameBox(episode.box)))
    expect(crumbs()).toBe('Campus / Sample School / Sample Course / SC1 Episode 1')

    await user.click(screen.getByRole('button', { name: 'Back out' }))
    expect(crumbs()).toBe('Campus / Sample School / Sample Course')
    await user.click(screen.getByRole('button', { name: 'Whole campus' }))
    expect(crumbs()).toBe('Campus')
    expect(svg).toHaveAttribute('viewBox', viewBoxString(frameBox(root.box)))
  })

  it('shows an alert when the fetch fails or is not 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { unmount } = render(<CampusMap />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    unmount()

    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })))
    render(<CampusMap />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('shows an empty state when there are no schools', async () => {
    vi.stubGlobal('fetch', okFetch({ schools: [] }))
    render(<CampusMap />)
    await waitFor(() => expect(screen.getByText(/no schools yet/i)).toBeInTheDocument())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
