// The SVG renderer: paints a draw list. Items are memoised one by one, so a
// camera move re-renders nothing here and a channel switch or a new selection
// re-renders only the items that changed.
import { memo, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { patternId, type DrawItem, type Paint, type Shape, type Stroke } from '../drawlist'
import { GRASS } from '../shapes'
import { BackdropDefs } from './Backdrop'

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

function ShapeEl({ s }: { s: Shape }) {
  if (s.kind === 'poly') {
    const points = pointsOf(s.pts)
    return (
      <>
        <polygon points={points} fill={fillOf(s.fill)} {...strokeProps(s.stroke)} />
        {s.hatch && <polygon points={points} fill="url(#hatch)" stroke="none" />}
      </>
    )
  }
  if (s.kind === 'line') return <polyline points={pointsOf(s.pts)} fill="none" {...strokeProps(s.stroke)} />
  return (
    <text transform={`matrix(${s.m.map(n3).join(' ')})`} fontSize={s.size} fill={s.fill} className={`t-${s.font}`}>
      {s.text}
    </text>
  )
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
  const shapes = item.shapes.map((s, i) => <ShapeEl key={i} s={s} />)
  const chProps = item.channel !== undefined ? { 'data-ch': String(item.channel) } : {}
  if (!item.hit) {
    return (
      <g data-id={item.id} style={item.inert ? { ...style, pointerEvents: 'none' } : style} {...chProps}>
        {shapes}
      </g>
    )
  }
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
  if (item.primary && name) {
    return (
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
  // The backdrop paints the grass whether or not the draw list holds the ground.
  const seen = new Map<string, Exclude<Paint, string>>([[patternId(GRASS), GRASS]])
  for (const it of items) {
    for (const sh of it.shapes) if (sh.kind === 'poly' && sh.fill && typeof sh.fill !== 'string') seen.set(patternId(sh.fill), sh.fill)
  }
  const iso = 'matrix(1 0.5 -1 0.5 0 0)'
  return (
    <defs>
      <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform={`scale(${n3(1 / s)}) rotate(40)`}>
        <line x1="0" y1="0" x2="0" y2="6" stroke="#2b2b2b" strokeWidth="1" opacity="0.32" />
      </pattern>
      <BackdropDefs />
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
            <path d={`M0 0 H${p.cell} M0 0 V${p.cell}`} stroke={p.b} strokeWidth={p.cell * 0.02} fill="none" />
          </pattern>
        ),
      )}
    </defs>
  )
}
