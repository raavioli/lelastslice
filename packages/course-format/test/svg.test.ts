// The still figure checker (docs/specs/figures.md, "Validator rules"): a
// clean SVG passes, and each thing that could run, load or move is refused
// on its own, so each case is that rule's negative control.
import { describe, expect, test } from 'vitest'
import { checkSvg } from '../src/svg.ts'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
const svg = (body: string, attrs = '') => `<svg ${NS} viewBox="0 0 100 50"${attrs}>${body}</svg>`

const CLEAN = `<?xml version="1.0" encoding="UTF-8"?>
<!-- a comment may say <script> or url(http://x) -->
<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 50" width="200" height="100">
  <title>A clean figure</title>
  <desc>Two lines &amp; a dot &#65; &#x42;</desc>
  <defs>
    <marker id="tip" viewBox="0 0 10 10" refX="5" refY="5"><path d="M0 0 L10 5 L0 10 z"/></marker>
    <linearGradient id="g"><stop offset="0" stop-color="#c4472f"/><stop offset="1" stop-color="#3e7c4f"/></linearGradient>
    <filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.02"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
    <clipPath id="c"><rect width="100" height="50"/></clipPath>
  </defs>
  <style>.ink { stroke: #2b2b2b; fill: url(#g) } .soft > path { opacity: 0.5 }</style>
  <g filter="url(#wobble)" clip-path="url( '#c' )" class="ink">
    <path d="M10 10 L90 40" marker-end="url(#tip)" style="stroke-width: 3; fill: none"/>
    <line x1="0" y1="0" x2="10" y2="10"/><polyline points="0,0 5,5"/><polygon points="0,0 5,5 0,5"/>
    <circle cx="50" cy="25" r="4"/><ellipse cx="1" cy="1" rx="2" ry="1"/>
    <use href="#tip" xlink:href="#tip"/>
    <text x="5" y="45" xml:space="preserve" xml:lang="en">A <tspan>label</tspan></text>
    <g transform="translate(10 20) rotate(5) scale(1.1) matrix(1 0 0 1 0 0) skewX(2)" aria-label="The curve of f(x), drawn twice">
      <path d="M0 0" style="fill: rgb(1, 2, 3); stroke: rgba(0,0,0,0.5)"/>
    </g>
    <use href="#c"/>
  </g>
</svg>
`

describe('a clean SVG', () => {
  test('passes with no problem', () => {
    expect(checkSvg(CLEAN)).toEqual([])
  })

  test('passes with a byte order mark before its XML declaration', () => {
    expect(checkSvg(`\uFEFF<?xml version="1.0"?>${svg('<path d="M0 0"/>')}`)).toEqual([])
  })
})

type Case = [name: string, text: string, message: string]

// Not readable as an SVG at all: rule figure-file.
const notSvg: Case[] = [
  ['an empty file', '', 'no svg element'],
  ['plain text', 'just some words', 'text outside the svg element'],
  ['a root that is not svg', `<g ${NS}/>`, 'the root element is <g>, not <svg>'],
  ['an svg without the SVG namespace', '<svg viewBox="0 0 10 10"></svg>', 'xmlns="http://www.w3.org/2000/svg"'],
  ['an svg in another namespace', '<svg xmlns="http://example.com/x" viewBox="0 0 10 10"></svg>', 'xmlns="http://www.w3.org/2000/svg"'],
  ['an svg without a viewBox', `<svg ${NS}></svg>`, 'viewBox of four numbers'],
  ['a viewBox of three numbers', `<svg ${NS} viewBox="0 0 10"></svg>`, 'viewBox of four numbers'],
  ['a viewBox with no width', `<svg ${NS} viewBox="0 0 0 10"></svg>`, 'positive width and height'],
  ['a viewBox with a word in it', `<svg ${NS} viewBox="0 0 ten 10"></svg>`, 'viewBox of four numbers'],
  ['a tag left open', `<svg ${NS} viewBox="0 0 1 1"><g>`, 'not closed'],
  ['tags closed out of order', svg('<g><path></g></path>'), 'closes <path>'],
  ['a second root element', `${svg('')}<svg ${NS} viewBox="0 0 1 1"/>`, 'more than one root element'],
  ['text after the root', `${svg('')} trailing`, 'text outside the svg element'],
  ['an unknown entity', svg('<text>&nbsp;</text>'), 'character reference'],
  ['a bare ampersand', svg('<text>salt & pepper</text>'), 'character reference'],
  ['an attribute without quotes', svg('<path d=M0/>'), 'not well formed'],
  ['an attribute given twice', svg('<path d="M0" d="M1"/>'), 'attribute d twice'],
  ['an unterminated comment', svg('<!-- no end'), 'comment'],
  ['a tag cut short', `<svg ${NS} viewBox="0 0 1 1"`, 'not well formed'],
]

// Readable, but holding something that could run, load or move: rule figure-safety.
const unsafe: Case[] = [
  ['a script element', svg('<script>alert(1)</script>'), 'element <script> is not allowed'],
  ['a script element in capitals', svg('<SCRIPT>alert(1)</SCRIPT>'), 'element <SCRIPT> is not allowed'],
  ['a foreignObject', svg('<foreignObject><p>hi</p></foreignObject>'), 'element <foreignObject> is not allowed'],
  ['an iframe', svg('<iframe/>'), 'element <iframe> is not allowed'],
  ['an image', svg('<image href="#a"/>'), 'element <image> is not allowed'],
  ['a link', svg('<a href="#a"><path d="M0"/></a>'), 'element <a> is not allowed'],
  ['an animation', svg('<path d="M0"><animate attributeName="d" to="M1"/></path>'), 'element <animate> is not allowed'],
  ['a set', svg('<path d="M0"><set attributeName="href" to="javascript:x"/></path>'), 'element <set> is not allowed'],
  ['a feImage', svg('<filter id="f"><feImage href="#a"/></filter>'), 'element <feImage> is not allowed'],
  ['an element nobody thought of', svg('<blink/>'), 'element <blink> is not allowed'],
  ['an event handler on the root', svg('', ' onload="alert(1)"'), 'event handler attribute onload'],
  ['an event handler in capitals', svg('<path d="M0" ONCLICK="x()"/>'), 'event handler attribute ONCLICK'],
  ['an href to the web', svg('<use href="http://example.com/a.svg#x"/>'), 'href must point inside the file'],
  ['an xlink:href to the web', `<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1 1"><use xlink:href="https://example.com/a.svg#x"/></svg>`, 'xlink:href must point inside the file'],
  ['an href to another file', svg('<use href="other.svg#x"/>'), 'href must point inside the file'],
  ['a data URL', svg('<use href="data:image/svg+xml;base64,PHN2Zz4="/>'), 'data: URL'],
  ['a data URL in a fill', svg('<path d="M0" fill="url(data:image/png;base64,AAAA)"/>'), 'data: URL'],
  ['a url() to the web in a style attribute', svg('<path d="M0" style="fill: url(http://example.com/x)"/>'), 'url() must point inside the file'],
  ['a url() to the web in a presentation attribute', svg('<path d="M0" filter="url(https://example.com/f.svg#w)"/>'), 'url() must point inside the file'],
  ['a quoted url() to the web', svg(`<path d="M0" fill="url('//example.com/x')"/>`), 'url() must point inside the file'],
  ['a url() to the web in a style element', svg('<style>.a { fill: url(http://example.com/x) }</style>'), 'url() must point inside the file'],
  ['an @import', svg('<style>@import "x.css";</style>'), '@import'],
  ['a CSS escape', svg('<path d="M0" style="fill: \\75 rl(http://x)"/>'), 'CSS escape'],
  ['javascript in an href', svg('<use href="javascript:alert(1)"/>'), 'javascript: URL'],
  ['javascript hidden by a decimal reference', svg('<use href="&#106;avascript:alert(1)"/>'), 'javascript: URL'],
  ['javascript hidden by a hex reference', svg('<use href="&#x6A;avascript:alert(1)"/>'), 'javascript: URL'],
  ['javascript split by a tab', svg('<use href="java&#9;script:alert(1)"/>'), 'javascript: URL'],
  ['a doctype', `<!DOCTYPE svg [<!ENTITY x "y">]>${svg('')}`, 'doctype or declaration'],
  ['a CDATA section', svg('<style><![CDATA[ .a { fill: red } ]]></style>'), 'CDATA'],
  ['a stylesheet instruction', `<?xml-stylesheet href="http://example.com/x.css"?>${svg('')}`, 'processing instruction'],
  ['a namespace of its own', svg('', ' xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"'), 'namespace xmlns:inkscape'],
  ['an element from another namespace', svg('<inkscape:grid/>'), 'element <inkscape:grid> is not allowed'],
  ['an attribute from another namespace', svg('<path d="M0" sodipodi:nodetypes="cc"/>'), 'attribute sodipodi:nodetypes'],
  ['an inner svg in another namespace', svg('<svg xmlns="http://example.com/x"/>'), 'namespace'],
  // Found by the independent review, 2026-11-05: tokens split across a style element's parts.
  ['an @import split by a comment', svg('<style>@im<!-- -->port "x.css";</style>'), 'the style element may hold only text'],
  ['a url( split by a comment', svg('<style>.a { fill: ur<!---->l(http://example.com/x) }</style>'), 'the style element may hold only text'],
  ['a url( split by a child element', svg('<style>.a { fill: ur<g/>l(http://example.com/x) }</style>'), 'the style element may hold only text'],
  ['a processing instruction in a style', svg('<style>.a { fill: red }<?x y?></style>'), 'the style element may hold only text'],
  // CSS that loads without url().
  ['an image-set in a style element', svg('<style>.a { fill: image-set("http://example.com/x.png" 1x) }</style>'), 'CSS function image-set() is not allowed'],
  ['a -webkit-image-set in a style attribute', svg(`<path d="M0" style="fill: -webkit-image-set('http://example.com/x.png' 1x)"/>`), 'CSS function -webkit-image-set() is not allowed'],
  ['a cross-fade', svg(`<path d="M0" style="fill: cross-fade('http://example.com/x.png', red)"/>`), 'CSS function cross-fade() is not allowed'],
  ['an image()', svg(`<path d="M0" style="fill: image('http://example.com/x.png')"/>`), 'CSS function image() is not allowed'],
  ['a src()', svg(`<path d="M0" style="fill: src('http://example.com/x.png')"/>`), 'CSS function src() is not allowed'],
  ['an image-set in a presentation attribute', svg(`<path d="M0" fill="image-set('http://example.com/x.png' 1x)"/>`), 'CSS function image-set() is not allowed'],
  ['a CSS comment, which can split a token', svg('<path d="M0" style="fill: ur/**/l(#a)"/>'), 'CSS comment'],
  ['an @font-face', svg('<style>@font-face { font-family: x }</style>'), 'an @ rule (@font-face)'],
  // Still means still.
  ['an @keyframes', svg('<style>@keyframes spin { to { opacity: 0 } }</style>'), 'an @ rule (@keyframes)'],
  ['an animation property', svg('<path d="M0" style="animation: spin 1s infinite"/>'), 'animation'],
  ['a -webkit-animation property', svg('<path d="M0" style="-webkit-animation: spin 1s infinite"/>'), '-webkit-animation'],
  ['a -moz-animation property', svg('<style>.a { -moz-animation-name: spin }</style>'), '-moz-animation-name'],
  ['a -webkit-transition property', svg('<path d="M0" style="-webkit-transition: fill 1s"/>'), '-webkit-transition'],
  ['an -o-transition property', svg('<path d="M0" style="-o-transition: fill 1s"/>'), '-o-transition'],
  ['a metadata element with an attribute', svg('<metadata href="http://example.com/x"/>'), 'may carry only an id, not the attribute href'],
  ['a metadata element with an event handler', svg('<metadata onload="x()"/>'), 'may carry only an id, not the attribute onload'],
  ['a metadata element holding a foreign element', svg('<metadata><script>x</script></metadata>'), 'element <script> is not allowed'],
  ['a transition property', svg('<style>.a { transition-duration: 1s }</style>'), 'transition'],
  ['an xml:base', svg('<g xml:base="http://example.com/"/>'), 'attribute xml:base is not allowed'],
  // A use that copies another use can multiply the drawing without end.
  ['a use of something that holds a use', svg('<defs><g id="a"><path d="M0"/></g><g id="b"><use href="#a"/><use href="#a"/></g></defs><use href="#b"/>'), 'points at #b, which holds another use'],
]

describe('harmless CSS and markup is allowed', () => {
  const fine: [string, string][] = [
    ['skew and 3d transforms', svg('<g transform="skew(1) translate3d(1px,2px,3px) rotate3d(1,0,0,5deg) scale3d(1,1,1) matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1) translateZ(1px) rotateX(1deg) rotateY(1deg) rotateZ(1deg) scaleZ(1)" style="perspective: perspective(10px)"/>')],
    ['modern colour functions', svg('<path d="M0" style="fill: oklch(0.5 0.1 20); stroke: oklab(0.5 0 0); color: lch(50 10 20); background: lab(50 1 2); outline-color: hwb(120 0% 0%); border-color: color-mix(in srgb, red, blue)"/>')],
    ['a class that looks like a function', svg('<path d="M0" class="image-set(x) foo(bar)"/>')],
    ['an empty metadata element', svg('<metadata/>')],
    ['a metadata element with an id and text', svg('<metadata id="metadata7">Made with a pen &amp; paper</metadata>')],
    ['a metadata element with allowed children', svg('<metadata id="m"><title>t</title></metadata>')],
  ]
  test.each(fine)('%s', (_, text) => {
    expect(checkSvg(text)).toEqual([])
  })
})

describe('a file that is not an SVG is refused (figure-file)', () => {
  test.each(notSvg)('%s', (_, text, message) => {
    const problems = checkSvg(text)
    expect(problems.length).toBeGreaterThan(0)
    expect(problems[0]).toEqual({ rule: 'figure-file', message: expect.stringContaining(message) })
  })
})

describe('an SVG that could run, load or move is refused (figure-safety)', () => {
  test.each(unsafe)('%s', (_, text, message) => {
    expect(checkSvg(text)).toContainEqual({ rule: 'figure-safety', message: expect.stringContaining(message) })
  })
})

describe('limits', () => {
  test('more than 100 use elements are refused, and 100 are fine', () => {
    const use = '<use href="#p"/>'
    expect(checkSvg(svg(`<path id="p" d="M0"/>${use.repeat(101)}`))).toContainEqual({ rule: 'figure-safety', message: expect.stringContaining('more than 100 use elements') })
    expect(checkSvg(svg(`<path id="p" d="M0"/>${use.repeat(100)}`))).toEqual([])
  })

  test('a file full of problems is checked in linear time and lists 50, then a count', () => {
    // About 512 KiB, one handler per element on its own line: this took 15.6 s before.
    const body = Array.from({ length: 30000 }, () => '<g onx="1"/>').join('\n')
    const started = performance.now()
    const problems = checkSvg(svg(body))
    expect(performance.now() - started).toBeLessThan(2000)
    expect(problems).toHaveLength(51)
    expect(problems[49]!.message).toMatch(/^line 50: event handler attribute onx/)
    expect(problems[50]).toEqual({ rule: 'figure-safety', message: 'and 29950 more problems' })
  })
})

describe('where a problem is', () => {
  test('each problem names its line', () => {
    const text = `<svg ${NS} viewBox="0 0 1 1">\n<g>\n<script/>\n</g>\n</svg>`
    expect(checkSvg(text)).toEqual([{ rule: 'figure-safety', message: 'line 3: element <script> is not allowed' }])
  })

  test('every problem in a readable file is listed, not only the first', () => {
    const text = svg('<script/><path d="M0" onclick="x"/><use href="http://x/a"/>')
    expect(checkSvg(text).map((p) => p.rule)).toEqual(['figure-safety', 'figure-safety', 'figure-safety'])
  })
})
