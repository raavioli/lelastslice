import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue, campusDone } from '../campusFixture'
import { frameCam } from '../camera'
import { createSeasonStore, type SeasonStore } from '../../seasonStore'
import { IsoCampus } from '../IsoCampus'
import { buildCampusLayout } from '../layout'
import { buildWorld } from '../world'

const VW = 1280
const VH = 760
let reduceMotion = true
let queue: (FrameRequestCallback | null)[] = []
let calls: string[] = []
let widths: number[] = []

beforeEach(() => {
  reduceMotion = true
  queue = []
  calls = []
  widths = []
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queue.push(cb))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => void (queue[id - 1] = null))
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduceMotion : false, media: q, addEventListener() {}, removeEventListener() {} }))
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: VW, bottom: VH, width: VW, height: VH, toJSON() {} } as DOMRect)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    widths.push(this.width)
    return new Proxy({ canvas: this } as Record<string, unknown>, {
      get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => void calls.push(`${k}(${a})`)),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const flush = () =>
  act(() => {
    const q = queue
    queue = []
    q.forEach((f) => f?.(performance.now()))
  })
const mount = (renderer: 'svg' | 'canvas', seasonStore?: SeasonStore) => {
  window.history.replaceState(null, '', `/?renderer=${renderer}`)
  return render(<IsoCampus catalogue={campusCatalogue} done={campusDone} seasonStore={seasonStore} />)
}
const map = () => screen.getByRole('group', { name: 'Campus map' })
// Visit a course the way a keyboard user does.
async function visit(user: ReturnType<typeof userEvent.setup>) {
  screen.getByRole('button', { name: 'Course: Large Course' }).focus()
  await user.keyboard('{Enter}')
}
const crumbs = () => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent
const namesIn = () => within_(map())
const within_ = (el: HTMLElement) => [...el.querySelectorAll('[role="button"], button')].map((b) => b.getAttribute('aria-label'))

describe('canvas renderer in IsoCampus', () => {
  it('is selected by ?renderer=canvas and draws on one canvas', () => {
    const { container } = mount('canvas')
    expect(container.querySelector('.iso')?.getAttribute('data-renderer')).toBe('canvas')
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(container.querySelector('svg')).toBeNull()
  })

  it('keeps SVG without the parameter or with ?renderer=svg', () => {
    const { container } = mount('svg')
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('exposes the same accessible names as the SVG renderer, in the same order', () => {
    const a = mount('svg')
    const svgNames = namesIn()
    a.unmount()
    mount('canvas')
    const canvasNames = namesIn()
    expect(svgNames.length).toBeGreaterThan(20)
    expect(canvasNames).toEqual(svgNames)
  })

  it('draws at the device pixel ratio, once per change, and stays idle at rest', () => {
    const { container } = mount('canvas')
    flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.width).toBe(VW * 2)
    expect(canvas.height).toBe(VH * 2)
    expect(canvas.style.width).toBe(`${VW}px`)
    expect(calls).toContain(`fillRect(0,0,${VW},${VH})`)
    expect(calls).toContain('setTransform(2,0,0,2,0,0)')
    expect(queue.filter(Boolean)).toHaveLength(0) // no loop
    const before = calls.length
    flush()
    expect(calls.length).toBe(before)
  })

  it('still draws under React StrictMode, which mounts, unmounts and remounts effects', () => {
    window.history.replaceState(null, '', '/?renderer=canvas')
    const { container } = render(
      <StrictMode>
        <IsoCampus catalogue={campusCatalogue} done={campusDone} />
      </StrictMode>,
    )
    flush()
    expect(container.querySelector('canvas')!.width).toBe(VW * 2)
    expect(calls).toContain(`fillRect(0,0,${VW},${VH})`)
  })

  it('redraws when the camera moves (a drag), and then goes idle again', () => {
    mount('canvas')
    flush()
    const before = calls.length
    fireEvent.pointerDown(map(), { clientX: 600, clientY: 400, buttons: 1 })
    fireEvent.pointerMove(map(), { clientX: 700, clientY: 450, buttons: 1 })
    expect(queue.filter(Boolean).length).toBeGreaterThan(0)
    flush()
    expect(calls.length).toBeGreaterThan(before)
    expect(queue.filter(Boolean)).toHaveLength(0)
  })

  it('flies from the keyboard: Enter on a named button updates the breadcrumb', async () => {
    const user = userEvent.setup()
    mount('canvas')
    const b = screen.getByRole('button', { name: 'Course: Large Course' })
    b.focus()
    await user.keyboard('{Enter}')
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course')
  })

  it('picks with hitTest when the canvas is clicked: the click lands on the building roof', () => {
    mount('canvas')
    const world = buildWorld(campusCatalogue, buildCampusLayout(campusCatalogue), {}, campusDone)
    const cam = frameCam(world.targets.get('campus')!.frame, VW, VH, 1)
    const roof = world.items.find((i) => i.id === 'ai-engineering/large-course/roof')!
    const poly = roof.shapes.find((s) => s.kind === 'poly' && s.fill !== null)!
    const pts = poly.kind === 'poly' ? poly.pts : []
    let sx = 0
    let sy = 0
    for (let i = 0; i < pts.length; i += 2) (sx += pts[i]!), (sy += pts[i + 1]!)
    const n = pts.length / 2
    const px = (sx / n - cam.cx) * cam.s + VW / 2
    const py = (sy / n - cam.cy) * cam.s + VH / 2
    fireEvent.click(map(), { clientX: px, clientY: py })
    expect(crumbs()).toBe('Campus / AI Engineering / Large Course')
  })

  it('a click on empty ground does nothing', () => {
    mount('canvas')
    fireEvent.click(map(), { clientX: 2, clientY: 2 })
    expect(crumbs()).toBe('Campus')
  })

  it('flickers the switched classroom for its 400 ms, redrawing while it lasts, unless motion is reduced', async () => {
    const user = userEvent.setup()
    const store = createSeasonStore()
    mount('canvas', store)
    await visit(user)
    reduceMotion = false
    flush()
    act(() => store.set('ai-engineering/large-course', 1))
    expect(map().getAttribute('data-switch')).toBe('ai-engineering/large-course')
    expect(queue.filter(Boolean).length).toBeGreaterThan(0)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500))
    })
    flush()
    flush()
    expect(map().getAttribute('data-switch')).toBeNull()
    expect(queue.filter(Boolean)).toHaveLength(0)
  })

  it('keeps the roof button in the accessibility tree but not clickable once the roof lifts', async () => {
    const user = userEvent.setup()
    mount('canvas')
    await visit(user)
    const roof = screen.getByRole('button', { name: 'Course: Large Course' })
    expect(roof.style.pointerEvents).toBe('var(--roofpe-0)')
    expect(map().style.getPropertyValue('--roofpe-0')).toBe('none')
  })
})
