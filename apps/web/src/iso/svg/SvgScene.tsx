// The SVG renderer: paints a draw list. Items are memoised one by one, so a
// camera move re-renders nothing here and a channel switch or a new selection
// re-renders only the items that changed.
import { memo, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { patternId, type DrawItem, type Paint, type Shape, type Stroke } from '../drawlist'
import { runOffset, type Mover } from '../pieces/movers/mover'

const n3 = (v: number) => Math.round(v * 1000) / 1000
const pointsOf = (pts: number[]) => {
  let s = ''
  for (let i = 0; i < pts.length; i += 2) s += `${i ? ' ' : ''}${n3(pts[i]!)},${n3(pts[i + 1]!)}`
  return s
}

export { patternId }
const fillOf = (p: Paint | null) => (p === null ? 'none' : typeof p === 'string' ? p : `url(#${patternId(p)})`)

function strokeProps(s: Stroke | null) {
  if (!s) return { stroke: 'none' }
  return {
    stroke: s.color,
    strokeWidth: s.width,
    strokeLinejoin: s.join ?? 'round',
    strokeLinecap: s.cap ?? 'butt',
    ...(s.dash ? { strokeDasharray: s.dash.join(' ') } : {}),
    ...(s.unit === 'px' ? { vectorEffect: 'non-scaling-stroke' as const } : {}),
    ...(s.join === 'miter' ? { strokeMiterlimit: 10 } : {}),
  }
}

const jointOf = (p: { cell: number; joint?: number }) => p.joint ?? p.cell * 0.02 // rule: grid-joint-width

const alphaOf = (alpha: number | undefined) => (alpha === undefined ? {} : { fillOpacity: alpha }) // rule: poly-alpha-is-fill-opacity

function ShapeEl({ s }: { s: Shape }) {
  if (s.kind === 'poly') {
    const points = pointsOf(s.pts)
    return (
      <>
        <polygon points={points} fill={fillOf(s.fill)} {...strokeProps(s.stroke)} {...alphaOf(s.alpha)} />
        {s.hatch && <polygon points={points} fill="url(#hatch)" stroke="none" />}
      </>
    )
  }
  // A picture is shown as it was exported: no preserveAspectRatio, style, filter, opacity or class, so the default aspect rule (xMidYMid meet)
  // cannot stretch it even if its box were wrong (picture-never-restyled). It takes no pointer; the area of its item does.
  if (s.kind === 'image') {
    const [l, t, r, b] = s.pts
    return <image href={s.href} x={n3(l!)} y={n3(t!)} width={n3(r! - l!)} height={n3(b! - t!)} pointerEvents="none" /> // rule: picture-never-restyled
  }
  // The click and focus area of a picture: it paints nothing, and the inside takes the pointer whatever the fill.
  if (s.kind === 'area') return <polygon points={pointsOf(s.pts)} fill="none" stroke="none" pointerEvents="fill" /> // rule: picture-area-takes-the-pointer
  if (s.kind === 'line') return <polyline points={pointsOf(s.pts)} fill="none" {...strokeProps(s.stroke)} />
  // Painted words are part of the picture: the accessible names carry them, so assistive technology skips the paint.
  return (
    <text aria-hidden="true" transform={`matrix(${s.m.map(n3).join(' ')})`} fontSize={s.size} fill={s.fill} className={`t-${s.font}`}>
      {s.text}
    </text>
  )
}

// A mover that runs: its own element is moved by a CSS animation (iso.css), from its still frame to the end of its run.
export function runStyle(item: DrawItem): CSSProperties | undefined {
  const run = (item as Mover).run
  if (!run) return undefined
  const by = runOffset(run)
  return {
    '--run-x': `${n3(by.x)}px`,
    '--run-y': `${n3(by.y)}px`,
    '--run-s': `${n3(run.seconds)}s`,
    '--run-d': `${n3(-(run.phase ?? 0) * run.seconds)}s`, // rule: mover-phase-is-a-head-start
  } as CSSProperties
}

// onTip: a target was hovered or focused (the element it sits on), or left (null).
export type TipHandler = (id: string, el: Element | null, via: 'pointer' | 'focus', pointerType?: string) => void

type ItemProps = { item: DrawItem; name: string | undefined; sel: boolean; onPick: (id: string) => void; onTip?: TipHandler }

const Item = memo(function Item({ item, name, sel, onPick, onTip }: ItemProps) {
  const f = item.fade
  const style: CSSProperties | undefined = f
    ? f.part === 'roof'
      ? ({
          opacity: `var(--roof-${f.building})`,
          transform: `translateY(var(--lift-${f.building}))`,
          pointerEvents: `var(--roofpe-${f.building})`,
        } as unknown as CSSProperties)
      : ({ opacity: `var(--wall-${f.building})`, pointerEvents: `var(--wallpe-${f.building})` } as unknown as CSSProperties)
    : undefined
  const chProps = item.channel !== undefined ? { 'data-ch': String(item.channel) } : {}
  if (!item.hit) {
    const run = runStyle(item)
    return (
      <g data-id={item.id} {...(run ? { className: 'mover' } : {})} style={item.inert ? { ...style, ...run, pointerEvents: 'none' } : style} {...chProps}>
        {item.shapes.map((s, i) => (
          <ShapeEl key={i} s={s} />
        ))}
      </g>
    )
  }
  // A named button holds no painted words (WCAG 2.5.3, Label in Name): they are drawn in a group of their own right after it,
  // which fades and flickers with it and lets a click through to it. A picture's image goes there too, so the button holds only its
  // area and its bounding box, which the focus ring frames, is the footprint hexagon (picture-outside-the-button).
  const named = item.primary === true && name !== undefined
  let words: Shape[] = []
  if (named) words = item.shapes.filter((s) => s.kind === 'text') // rule: no-words-inside-a-button
  if (named) words = [...words, ...item.shapes.filter((s) => s.kind === 'image')] // rule: picture-outside-the-button
  const shapes = item.shapes.filter((s) => !words.includes(s)).map((s, i) => <ShapeEl key={i} s={s} />)
  const hit = item.hit
  const click = (e: MouseEvent) => {
    e.stopPropagation()
    onPick(hit)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onPick(hit)
    }
  }
  const cls = `hit${sel ? ' sel' : ''}`
  if (named) {
    const button = (
      <g
        data-id={item.id}
        className={cls}
        style={style}
        role="button"
        tabIndex={0}
        aria-label={name}
        onClick={click}
        onKeyDown={key}
        {...(onTip
          ? {
              onPointerEnter: (e: PointerEvent<SVGGElement>) => onTip(hit, e.currentTarget, 'pointer', e.pointerType),
              onPointerLeave: () => onTip(hit, null, 'pointer'),
              onFocus: (e: FocusEvent<SVGGElement>) => onTip(hit, e.currentTarget, 'focus'),
              onBlur: () => onTip(hit, null, 'focus'),
            }
          : {})}
        {...chProps}
      >
        {shapes}
      </g>
    )
    if (words.length === 0) return button
    return (
      <>
        {button}
        <g data-words={item.id} aria-hidden="true" style={{ ...style, pointerEvents: 'none' }} {...chProps}>
          {words.map((s, i) => (
            <ShapeEl key={i} s={s} />
          ))}
        </g>
      </>
    )
  }
  return (
    <g data-id={item.id} className={cls} style={style} onClick={click} {...chProps}>
      {shapes}
    </g>
  )
})

export const SvgScene = memo(function SvgScene({
  items,
  names,
  selected,
  onPick,
  onTip,
}: {
  items: DrawItem[]
  names: Map<string, string>
  selected: string
  onPick: (id: string) => void
  onTip?: TipHandler
}) {
  return (
    <>
      {items.map((it) => (
        <Item key={it.id} item={it} name={it.hit ? names.get(it.hit) : undefined} sel={it.primary === true && it.hit === selected} onPick={onPick} {...(onTip ? { onTip } : {})} />
      ))}
    </>
  )
})

// Patterns used by the draw list, and the hatch, which stays a fixed screen density.
export function SvgDefs({ items, s }: { items: DrawItem[]; s: number }) {
  const seen = new Map<string, Exclude<Paint, string>>()
  for (const it of items) {
    for (const sh of it.shapes) if (sh.kind === 'poly' && sh.fill && typeof sh.fill !== 'string') seen.set(patternId(sh.fill), sh.fill)
  }
  const iso = 'matrix(1 0.5 -1 0.5 0 0)'
  return (
    <defs>
      <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform={`scale(${n3(1 / s)}) rotate(40)`}>
        <line x1="0" y1="0" x2="0" y2="6" stroke="#2b2b2b" strokeWidth="1" opacity="0.32" />
      </pattern>
      {[...seen].map(([id, p]) =>
        p.pattern === 'checker' ? (
          <pattern key={id} id={id} patternUnits="userSpaceOnUse" width={2 * p.cell} height={2 * p.cell} patternTransform={iso}>
            <rect width={2 * p.cell} height={2 * p.cell} fill={p.a} />
            <rect width={p.cell} height={p.cell} fill={p.b} />
            <rect x={p.cell} y={p.cell} width={p.cell} height={p.cell} fill={p.b} />
          </pattern>
        ) : (
          <pattern key={id} id={id} patternUnits="userSpaceOnUse" width={p.cell} height={p.cell} patternTransform={iso}>
            <rect width={p.cell} height={p.cell} fill={p.a} />
            <path d={`M0 0 H${p.cell} M0 0 V${p.cell}`} stroke={p.b} strokeWidth={jointOf(p)} fill="none" />
          </pattern>
        ),
      )}
    </defs>
  )
}
