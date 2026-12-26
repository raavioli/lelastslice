// The picture path in the DOM (doc-19 sections 2 and 5): the Stadium drawn by a picture, and the credit link. The art is passed in; the stand in
// is our own drawing, and an Icograms entry is built in memory over it, so no Icograms file is ever read.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseManifest, type ArtAsset } from '../art/manifest'
import { campusTestBudget } from '../test-campus-budget'
import { campusCatalogue, campusDone } from './campusFixture'
import { IsoCampus } from './IsoCampus'

campusTestBudget()

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {} } as DOMRect)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const own: ArtAsset = { ...parseManifest(JSON.parse(readFileSync(join(process.cwd(), 'src/art/fixture/manifest.json'), 'utf8')))[0]!, url: '/art/stand-in.svg' }
const icograms: ArtAsset = { ...own, licence: 'icograms-basic', nonCommercial: true, source: 'in memory, over the stand in', credit: { name: 'Icograms', href: 'https://icograms.com' } }
const map = () => screen.getByRole('group', { name: 'Campus map' })

describe('IsoCampus: the Stadium as a picture', () => {
  it('holds one polygon and no image in the Stadium button, and the image in the group after it, with nothing that changes it', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[own]} />)
    const button = screen.getByRole('button', { name: 'Stadium' })
    expect(button.querySelectorAll('polygon')).toHaveLength(1)
    expect(button.querySelector('image')).toBeNull()
    const after = button.nextElementSibling as SVGGElement
    expect(after.getAttribute('data-words')).toBe('stadium/picture')
    const img = after.querySelector('image')!
    expect(img.getAttribute('href')).toBe('/art/stand-in.svg')
    expect(img.getAttribute('pointer-events')).toBe('none')
    for (const a of ['style', 'filter', 'opacity', 'preserveAspectRatio', 'class']) expect(img.hasAttribute(a), a).toBe(false)
    expect(map().querySelectorAll('image')).toHaveLength(1)
    const poly = button.querySelector('polygon')!
    expect([poly.getAttribute('fill'), poly.getAttribute('stroke'), poly.getAttribute('pointer-events')]).toEqual(['none', 'none', 'fill'])
  })

  it('opens the Stadium from Enter on its button', async () => {
    const onVisit = vi.fn()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[own]} onVisit={onVisit} />)
    screen.getByRole('button', { name: 'Stadium' }).focus()
    await userEvent.setup().keyboard('{Enter}')
    expect(onVisit).toHaveBeenCalledExactlyOnceWith('/place/stadium')
  })

  it('draws the stadium from its drawing, with no image, when it is given no art, and says so on the map', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[]} />)
    expect(map().querySelectorAll('image')).toHaveLength(0)
    expect(map().getAttribute('data-art')).toBe('drawn')
  })

  it('draws from its drawing when it is given no art prop at all (the store is empty in tests)', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} />)
    expect(map().getAttribute('data-art')).toBe('drawn')
  })

  it('says picture on the map when the Stadium is a picture', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[own]} />)
    expect(map().getAttribute('data-art')).toBe('picture')
  })
})

describe('IsoCampus: the credit link', () => {
  it('shows "Isometric art by Icograms" with the link to icograms.com for an Icograms picture', () => {
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[icograms]} />)
    const link = screen.getByRole('link', { name: 'Icograms' })
    expect(link.getAttribute('href')).toBe('https://icograms.com')
    expect(link.closest('p')!.textContent).toBe('Isometric art by Icograms')
    expect(link.closest('svg')).toBeNull()
  })

  it('shows no credit for our own picture, and none without art', () => {
    const { unmount } = render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[own]} />)
    expect(screen.queryByRole('link', { name: 'Icograms' })).toBeNull()
    unmount()
    render(<IsoCampus catalogue={campusCatalogue} done={campusDone} art={[]} />)
    expect(screen.queryByRole('link', { name: 'Icograms' })).toBeNull()
  })
})

describe('the credit link style (doc-19 section 5)', () => {
  const css = readFileSync(join(process.cwd(), 'src/iso/iso.css'), 'utf8')
  const rule = (sel: string) => css.split('\n').find((l) => l.startsWith(sel))

  it('is ink on a paper light chip, at the bottom right of the stage, with a target of at least 24 by 24 pixels', () => {
    const chip = rule('.iso .art-credit {')
    expect(chip).toMatch(/background: var\(--paper-light\)/)
    expect(chip).toMatch(/color: var\(--ink\)/)
    expect(chip).toMatch(/right: /)
    expect(chip).toMatch(/bottom: /)
    expect(rule('.iso .art-credit a {')).toMatch(/min-height: 24px/)
    expect(rule('.iso .art-credit a {')).toMatch(/min-width: 24px/)
    expect(rule('.iso .art-credit a {')).toMatch(/text-decoration: underline/)
  })
})
