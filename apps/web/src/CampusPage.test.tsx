import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoCampus, LiveCampus } from './CampusPage'
import { campusCatalogue } from './iso/campusFixture'
import { stubMapLayout } from './test-helpers'

const okFetch = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))
const map = () => screen.findByRole('group', { name: 'Campus map' })

beforeEach(stubMapLayout)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('LiveCampus', () => {
  it('shows loading text while fetching', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<LiveCampus />)
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  it('draws the isometric campus from GET /api/catalogue', async () => {
    const f = okFetch(campusCatalogue)
    vi.stubGlobal('fetch', f)
    render(<LiveCampus />)
    await map()
    expect(f).toHaveBeenCalledWith('/api/catalogue')
    expect(screen.getByRole('button', { name: 'School: Mathematics', exact: true } as never)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Campus')
  })

  it('shows an alert when the fetch fails or is not 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { unmount } = render(<LiveCampus />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    unmount()

    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })))
    render(<LiveCampus />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('shows an empty state when there are no schools', async () => {
    vi.stubGlobal('fetch', okFetch({ schools: [] }))
    render(<LiveCampus />)
    await waitFor(() => expect(screen.getByText(/no schools yet/i)).toBeInTheDocument())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('DemoCampus', () => {
  it('draws the sample campus without fetching', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    render(<DemoCampus />)
    await map()
    expect(f).not.toHaveBeenCalled()
    for (const s of campusCatalogue.schools) {
      expect(screen.getByRole('button', { name: `School: ${s.title}` })).toBeInTheDocument()
    }
  })
})
