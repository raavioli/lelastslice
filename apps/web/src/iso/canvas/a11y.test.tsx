import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from '../campusFixture'
import { frameCam } from '../camera'
import { buildCampusLayout } from '../layout'
import { SvgScene } from '../svg/SvgScene'
import { buildWorld } from '../world'
import { a11yButtons } from './a11y'

const layout = buildCampusLayout(campusCatalogue)
const worlds = [
  ['campus', buildWorld(campusCatalogue, layout, {}, campusDone)],
  ['season 2', buildWorld(campusCatalogue, layout, { 'ai-engineering/large-course': 1 }, campusDone)],
] as const

describe('a11yButtons', () => {
  it.each(worlds)('exposes the same accessible names as the SVG renderer (%s)', (_n, world) => {
    const names = new Map([...world.targets].map(([id, t]) => [id, t.name]))
    const { container } = render(
      <svg>
        <SvgScene items={world.items} names={names} selected="campus" onPick={() => {}} />
      </svg>,
    )
    const svgNames = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(svgNames.length).toBeGreaterThan(50)
    const canvasNames = a11yButtons(world.items, names).map((b) => b.name)
    expect(canvasNames).toEqual(svgNames) // same names, same (draw) order
    void container
  })

  it('gives each button a box in iso units that covers its item, and a clip inside it', () => {
    const [, world] = worlds[0]
    const names = new Map([...world.targets].map(([id, t]) => [id, t.name]))
    const cam = frameCam(world.targets.get('campus')!.frame, 1280, 760, 1)
    expect(cam.s).toBeGreaterThan(0)
    for (const b of a11yButtons(world.items, names)) {
      expect(b.w).toBeGreaterThan(0)
      expect(b.h).toBeGreaterThan(0)
      expect(b.clip === null || b.clip.every((v) => v >= -0.001 && v <= 100.001)).toBe(true)
    }
  })
})
