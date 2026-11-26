// The map's backdrop: the sea, so the map never shows bare paper whatever the
// window size or the pan. One rect in the scene's own coordinates, sized to
// the viewport and moved with the camera, and over it four deeper patches of
// sea that stay where they are in the world, around the campus. Flat colours from the palette:
// no pattern and no clip path, so the backdrop adds a handful of elements.
import { memo } from 'react'
import type { Cam } from '../camera'
import { screenBounds, type Box3 } from '../iso'
import { C } from '../shapes'

const n3 = (v: number) => Math.round(v * 1000) / 1000

// A rect as big as the viewport is in scene units, centred on the camera.
const viewBox = (cam: Cam, vw: number, vh: number) => {
  const w = vw / cam.s + 4
  const h = vh / cam.s + 4
  return { x: n3(cam.cx - w / 2), y: n3(cam.cy - h / 2), width: n3(w), height: n3(h) }
}

// Where the deeper patches lie, as the A4 stills have them: one on each side of the built campus, left, right, above
// and below the hub. Each is [middle x, middle y, half width, half height] as parts of the campus frame's screen
// rectangle, and lies whole inside it, so the first frame cuts none of them off.
const PATCHES: [number, number, number, number][] = [
  [0.117, 0.525, 0.11, 0.07],
  [0.883, 0.5, 0.11, 0.07],
  [0.5, 0.1125, 0.156, 0.0625], // rule: sea-patches-around-campus
  [0.5, 0.9125, 0.2, 0.0625],
]

// Memoised on the campus frame: a camera frame does not render it again.
const SeaDeep = memo(function SeaDeep({ frame }: { frame: Box3 }) {
  const b = screenBounds(frame)
  return (
    <g data-id="sea-deep" pointerEvents="none">
      {PATCHES.map(([fx, fy, fw, fh], k) => (
        <ellipse key={k} cx={n3(b.x + fx * b.w)} cy={n3(b.y + fy * b.h)} rx={n3(fw * b.w)} ry={n3(Math.min(fh * b.h, 0.4 * fw * b.w))} fill={C.seaDeep} />
      ))}
    </g>
  )
})

// The sea, under everything, wherever the camera looks. `frame` is the campus frame, every island shown (layout.ts).
export function Backdrop({ cam, vw, vh, frame }: { cam: Cam; vw: number; vh: number; frame: Box3 }) {
  return (
    <>
      <rect data-id="backdrop" pointerEvents="none" {...viewBox(cam, vw, vh)} fill={C.sea} />
      <SeaDeep frame={frame} />
    </>
  )
}
