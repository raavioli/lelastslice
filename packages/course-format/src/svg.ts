// The still figure checker (docs/specs/figures.md, "Validator rules"). A
// small tokenizer, not a full XML parser: it reads the elements, attributes,
// text, comments and declarations an SVG can hold, refuses whatever it
// cannot read (figure-file), and refuses anything that could run, load or
// move (figure-safety). Elements and CSS functions are checked against lists
// of what is allowed, so something nobody thought of is refused too.

export type SvgProblem = { rule: 'figure-file' | 'figure-safety'; message: string }

const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'

// Drawing elements only: nothing that runs (script, handler), embeds
// (foreignObject, iframe, image, feImage), links (a) or moves (animate, set).
const ALLOWED = new Set([
  'svg', 'g', 'defs', 'title', 'desc',
  'path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse',
  'text', 'tspan',
  'marker', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'symbol', 'use', 'style',
  'metadata', 'filter', 'feTurbulence', 'feDisplacementMap', 'feGaussianBlur', 'feOffset', 'feBlend',
  'feMerge', 'feMergeNode', 'feFlood', 'feComposite', 'feColorMatrix',
])

// CSS functions that draw and load nothing: colours, transforms, arithmetic
// and selectors. url() is allowed only to a fragment, checked on its own.
// So image-set(), cross-fade(), image(), src() and the rest are refused.
const FUNCTIONS = new Set([
  'url', 'rgb', 'rgba', 'hsl', 'hsla',
  'translate', 'translatex', 'translatey', 'translatez', 'translate3d',
  'rotate', 'rotatex', 'rotatey', 'rotatez', 'rotate3d',
  'scale', 'scalex', 'scaley', 'scalez', 'scale3d',
  'matrix', 'matrix3d', 'skew', 'skewx', 'skewy', 'perspective',
  'oklch', 'oklab', 'lch', 'lab', 'hwb', 'color-mix',
  'var', 'calc', 'min', 'max', 'clamp',
  'not', 'is', 'where', 'nth-child', 'nth-of-type', 'nth-last-child', 'nth-last-of-type',
])

// Past this many, a file's problems are counted, not listed.
const MAX_LISTED = 50
// A use copies what it points at; many of them can make a file expensive to draw.
const MAX_USES = 100

const DECL = /^<\?xml\s[^]*?\?>/
const NAME = /<([A-Za-z_][\w.:-]*)/y
const CLOSE = /<\/([A-Za-z_][\w.:-]*)\s*>/y
const WS = /\s*/y
const ATTR = /([^\s=/>"'<]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y
const TAG_END = /\s*(\/?)>/y
const REF = /&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/y
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/

/** Text with its character references decoded; undefined if an & starts none. */
function decode(raw: string): string | undefined {
  let out = ''
  let i = 0
  for (;;) {
    const amp = raw.indexOf('&', i)
    if (amp < 0) return out + raw.slice(i)
    out += raw.slice(i, amp)
    REF.lastIndex = amp
    const m = REF.exec(raw)
    if (!m) return undefined
    if (m[3] !== undefined) out += NAMED[m[3]]
    else {
      const cp = m[1] !== undefined ? Number.parseInt(m[1], 10) : Number.parseInt(m[2]!, 16)
      if (cp === 0 || cp > 0x10ffff) return undefined
      out += String.fromCodePoint(cp)
    }
    i = REF.lastIndex
  }
}

/** What is unsafe in an attribute value or style text, already decoded. */
function valueProblems(where: string, value: string, o: { href?: boolean; css?: boolean; functions?: boolean }): string[] {
  // Browsers ignore spaces and control characters inside a scheme, so
  // "java&#9;script:" is still javascript.
  const compact = value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase()
  if (/(?:java|vb)script:/.test(compact)) return [`${where} holds a javascript: URL`]
  if (compact.includes('data:')) return [`${where} holds a data: URL`]
  const out: string[] = []
  if (value.includes('\\')) out.push(`${where} holds a CSS escape (a backslash), which can hide a url()`)
  if (o.css) {
    if (value.includes('/*')) out.push(`${where} holds a CSS comment, which can split a token`)
    const at = /@([a-z-]*)/i.exec(value)
    if (at) out.push(`${where} holds an @ rule (@${at[1]}), which can load or animate`)
    const moving = /(?:^|[^a-z-])((?:-(?:webkit|moz|o|ms)-)?(?:animation|transition)[a-z-]*)\s*:/i.exec(value)
    if (moving) out.push(`${where} sets ${moving[1]}, but a still figure must not move`)
  }
  if (o.functions) {
    for (const m of value.matchAll(/(-?[a-z][a-z0-9-]*)\(/gi)) {
      const name = m[1]!.toLowerCase()
      if (!FUNCTIONS.has(name)) out.push(`${where}: CSS function ${name}() is not allowed`)
    }
  }
  for (const m of compact.matchAll(/url\((['"]?)([^'")]*)/g)) {
    if (!m[2]!.startsWith('#')) out.push(`${where}: url() must point inside the file, as url(#name), not to ${m[2]}`)
  }
  if (o.href && !/^#[^\s#]+$/.test(value.trim())) out.push(`${where} must point inside the file, as #name, not to ${value}`)
  return out
}

function attributeProblems(name: string, value: string): string[] {
  if (name.toLowerCase().startsWith('on')) return [`event handler attribute ${name} is not allowed`]
  if (name === 'xmlns') return value === SVG_NS ? [] : [`namespace ${value} is not allowed`]
  if (name.startsWith('xmlns:')) return name === 'xmlns:xlink' && value === XLINK_NS ? [] : [`namespace ${name} is not allowed`]
  // xml:base would change what every relative address points at.
  if (name.startsWith('xml:')) return name === 'xml:space' || name === 'xml:lang' ? [] : [`attribute ${name} is not allowed`]
  if (name.includes(':') && !name.startsWith('xlink:')) return [`attribute ${name} is from another namespace`]
  const href = name === 'href' || name === 'xlink:href'
  // Text meant for people may hold brackets; it is never read as CSS.
  // A class is a list of names, not CSS, so it is not read for functions.
  const prose = name.startsWith('aria-') || name === 'class'
  return valueProblems(href ? name : `attribute ${name}`, value, { href, css: name === 'style', functions: !prose })
}

function viewBoxProblem(viewBox: string | undefined): string | undefined {
  if (viewBox === undefined) return 'the svg element needs a viewBox of four numbers, so it scales to any width'
  const parts = viewBox.trim().split(/[\s,]+/)
  if (parts.length !== 4 || !parts.every((p) => NUMBER.test(p))) return `the svg element needs a viewBox of four numbers, not "${viewBox}"`
  if (!(Number(parts[2]) > 0 && Number(parts[3]) > 0)) return 'the viewBox needs a positive width and height'
  return undefined
}

type Open = { name: string; refused: boolean; id: string | undefined; css: string; at: number }

/** Every problem in an SVG file's text; none means it is safe to show as an image. */
export function checkSvg(input: string): SvgProblem[] {
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input

  // Line numbers from a table built once, so a file full of problems is
  // still checked in linear time.
  const breaks: number[] = []
  for (let n = text.indexOf('\n'); n >= 0; n = text.indexOf('\n', n + 1)) breaks.push(n)
  const line = (i: number) => {
    let lo = 0
    let hi = breaks.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (breaks[mid]! < i) lo = mid + 1
      else hi = mid
    }
    return `line ${lo + 1}`
  }

  const problems: SvgProblem[] = []
  let found = 0
  const add = (rule: SvgProblem['rule'], i: number, message: string) => {
    found++
    if (problems.length < MAX_LISTED) problems.push({ rule, message: `${line(i)}: ${message}` })
  }
  const finish = () => {
    if (found > problems.length) problems.push({ rule: 'figure-safety', message: `and ${found - problems.length} more problems` })
    return problems
  }
  const unsafe = (i: number, message: string) => add('figure-safety', i, message)
  // Past a structural fault the rest cannot be read reliably, so checking stops.
  const broken = (i: number, message: string) => {
    add('figure-file', i, message)
    return finish()
  }

  // Open elements; refused marks an element already reported, whose
  // contents are not reported again.
  const stack: Open[] = []
  const inStyle = () => {
    const top = stack.at(-1)
    return top?.name === 'style' && !top.refused
  }
  // Ids of elements that are, or hold, a use; and where each use points.
  const holdsUse = new Set<string>()
  const uses: { target: string; at: number }[] = []
  let roots = 0
  let i = DECL.exec(text)?.[0].length ?? 0
  while (i < text.length) {
    const lt = text.indexOf('<', i)
    const chunk = text.slice(i, lt < 0 ? text.length : lt)
    if (chunk.trim() !== '') {
      const top = stack.at(-1)
      if (!top) return broken(i, 'not well formed: text outside the svg element')
      const decoded = decode(chunk)
      if (decoded === undefined) return broken(i, 'not well formed: an & that starts no character reference')
      if (inStyle()) top.css += decoded
    }
    if (lt < 0) break
    i = lt

    // A style element holds text alone, so no comment, element or
    // instruction can split a token the checks below look for.
    const styleOnly = () => unsafe(i, 'the style element may hold only text, with no comment, element or instruction inside it')
    if (text.startsWith('<!--', i)) {
      if (inStyle()) styleOnly()
      const close = text.indexOf('-->', i + 4)
      if (close < 0) return broken(i, 'not well formed: a comment that never ends')
      i = close + 3
      continue
    }
    if (text.startsWith('<![CDATA[', i)) {
      unsafe(i, 'a CDATA section is not allowed')
      const close = text.indexOf(']]>', i)
      if (close < 0) return broken(i, 'not well formed: a CDATA section that never ends')
      i = close + 3
      continue
    }
    if (text.startsWith('<!', i)) {
      unsafe(i, 'a doctype or declaration is not allowed')
      return finish()
    }
    if (text.startsWith('<?', i)) {
      unsafe(i, inStyle() ? 'the style element may hold only text, with no comment, element or instruction inside it' : 'a processing instruction is not allowed')
      const close = text.indexOf('?>', i)
      if (close < 0) return broken(i, 'not well formed: a processing instruction that never ends')
      i = close + 2
      continue
    }

    CLOSE.lastIndex = i
    const closing = CLOSE.exec(text)
    if (closing) {
      const name = closing[1]!
      const top = stack.pop()
      if (!top) return broken(i, `not well formed: </${name}> closes nothing`)
      if (top.name !== name) return broken(i, `not well formed: </${name}> closes <${top.name}>`)
      // The style's whole text, checked once.
      if (top.name === 'style' && !top.refused) for (const m of valueProblems('the style element', top.css, { css: true, functions: true })) unsafe(top.at, m)
      i = CLOSE.lastIndex
      continue
    }

    NAME.lastIndex = i
    const opening = NAME.exec(text)
    if (!opening) return broken(i, 'not well formed: a < that starts no tag')
    const name = opening[1]!
    if (inStyle()) styleOnly()
    let j = NAME.lastIndex
    const attrs = new Map<string, string>()
    let selfClosing = false
    for (;;) {
      TAG_END.lastIndex = j
      const end = TAG_END.exec(text)
      if (end) {
        selfClosing = end[1] === '/'
        j = TAG_END.lastIndex
        break
      }
      WS.lastIndex = j
      WS.exec(text)
      ATTR.lastIndex = WS.lastIndex
      const a = WS.lastIndex > j ? ATTR.exec(text) : null
      if (!a) return broken(i, `not well formed: the <${name}> tag cannot be read`)
      if (attrs.has(a[1]!)) return broken(i, `not well formed: <${name}> has the attribute ${a[1]} twice`)
      const value = decode(a[2] ?? a[3] ?? '')
      if (value === undefined) return broken(i, 'not well formed: an & that starts no character reference')
      attrs.set(a[1]!, value)
      j = ATTR.lastIndex
    }

    if (stack.length === 0) {
      roots++
      if (roots > 1) return broken(i, 'not well formed: more than one root element')
      if (name !== 'svg') return broken(i, `the root element is <${name}>, not <svg>`)
      if (attrs.get('xmlns') !== SVG_NS) return broken(i, `the svg element must declare xmlns="${SVG_NS}"`)
      const vb = viewBoxProblem(attrs.get('viewBox'))
      if (vb) return broken(i, vb)
    }

    let refused = stack.at(-1)?.refused ?? false
    if (!refused) {
      if (!ALLOWED.has(name)) {
        unsafe(i, `element <${name}> is not allowed`)
        refused = true
      } else {
        for (const [an, av] of attrs) {
          // A metadata element is not drawn; it may carry an id and text, nothing else.
          if (name === 'metadata' && an !== 'id') unsafe(i, `the metadata element may carry only an id, not the attribute ${an}`)
          else for (const m of attributeProblems(an, av)) unsafe(i, m)
        }
      }
    }
    const id = attrs.get('id')
    if (name === 'use') {
      if (uses.length === MAX_USES) unsafe(i, `more than ${MAX_USES} use elements`)
      const target = (attrs.get('href') ?? attrs.get('xlink:href') ?? '').trim()
      uses.push({ target: target.slice(1), at: i })
      if (id !== undefined) holdsUse.add(id)
      for (const o of stack) if (o.id !== undefined) holdsUse.add(o.id)
    }
    if (!selfClosing) stack.push({ name, refused, id, css: '', at: i })
    i = j
  }

  const open = stack.at(-1)
  if (open) return broken(text.length, `not well formed: <${open.name}> is not closed`)
  if (roots === 0) return broken(0, 'there is no svg element')
  // A use may copy plain drawing only, never another use, so nothing multiplies.
  for (const u of uses) {
    if (holdsUse.has(u.target)) unsafe(u.at, `a use element points at #${u.target}, which holds another use`)
  }
  return finish()
}
