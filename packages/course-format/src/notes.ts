// Notes text: the small, checked subset of Markdown that lecture notes and
// the cheat sheet are written in (README, "Notes text"). This one parser
// serves the validator and the web, so what passes the first is drawn the
// same by the second. It imports nothing, so a browser can load it.
//
// Blocks: paragraphs, a bullet list ("- "), a numbered list ("1. "), a block
// quote ("> "). Inline: **bold**, `code`, and a mark, ==name:text==, that
// names a meaning and never a colour.

/** The marks, in the order the spec gives them. `label` is the words the app writes before the marked text, null for none. */
export const MARKS = [
  { name: 'term', meaning: 'a maths term, defined here', label: null },
  { name: 'kitchen', meaning: 'a pizza picture word', label: null },
  { name: 'careful', meaning: 'a common mistake', label: 'Watch out:' },
  { name: 'takeaway', meaning: 'the line to keep', label: 'Takeaway:' },
] as const
export type MarkName = (typeof MARKS)[number]['name']

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'mark'; name: MarkName; children: Inline[] }

export type Block =
  | { kind: 'paragraph'; inlines: Inline[] }
  | { kind: 'bullets'; items: Inline[][] }
  | { kind: 'numbers'; items: Inline[][] }
  | { kind: 'quote'; paragraphs: Inline[][] }

export type NotesRule =
  | 'notes-heading'
  | 'notes-html'
  | 'notes-link'
  | 'notes-image'
  | 'notes-autolink'
  | 'notes-fence'
  | 'notes-indented-code'
  | 'notes-table'
  | 'notes-bullet'
  | 'notes-nested-list'
  | 'notes-numbering'
  | 'notes-quote'
  | 'notes-emphasis'
  | 'notes-strike'
  | 'notes-unclosed'
  | 'notes-empty'
  | 'notes-nested-mark'
  | 'notes-unknown-mark'

export type NotesProblem = { rule: NotesRule; message: string }
export type ParsedNotes = { blocks: Block[]; problems: NotesProblem[] }

const isMarkName = (name: string): name is MarkName => MARKS.some((m) => m.name === name)
const NAMES = MARKS.map((m) => m.name).join(', ')

// A short piece of the text for a message, on one line.
const quote = (s: string) => JSON.stringify(s.length > 40 ? `${s.slice(0, 40)}...` : s)

// The names markupIn gives the constructs, in words.
type Shape = 'bold' | 'inline code' | 'a mark' | 'a bullet list' | 'a numbered list' | 'a block quote'
const INLINE_SHAPES: readonly Shape[] = ['bold', 'inline code', 'a mark']

const BULLET = /^- (.*)$/
const NUMBER = /^(\d+)\. (.*)$/
const MARKER = /^(?:[-*+] |\d+\. )/

/** Why a whole line is outside the subset, if it is. Such a line is kept as written, and none of it is read as markup. */
function lineProblem(line: string): NotesProblem | undefined {
  if (/^\s+(?:[-*+] |\d+\. )/.test(line)) return { rule: 'notes-nested-list', message: `a list inside a list, ${quote(line)}: lists have one level, with no space before the marker` } // rule: notes-nested-list
  if (/^(?: {0,3}\t| {4})/.test(line)) return { rule: 'notes-indented-code', message: `an indented code block, ${quote(line)}: a line starts with no tab and fewer than four spaces` } // rule: notes-indented-code
  if (/^\s+>(?: |$)/.test(line)) return { rule: 'notes-quote', message: `a quote after spaces, ${quote(line)}: a quote starts at the start of its line` } // rule: notes-quote-indented
  const body = line.trimStart()
  if (/^(?:```|~~~)/.test(body)) return { rule: 'notes-fence', message: `a code fence, ${quote(line)}: code goes in the beat's own listing, or inline between two backticks` } // rule: notes-fence
  if (/^#{1,6}(?:\s|$)/.test(body)) return { rule: 'notes-heading', message: `a heading, ${quote(line)}: the page writes the headings` } // rule: notes-heading
  // A row of bars and dashes. A line that starts with a dash and a space is a bullet, whatever it holds.
  if (/^[\s|:-]+$/.test(body) && body.includes('|') && body.includes('-') && !body.startsWith('- ')) return { rule: 'notes-table', message: `a table, ${quote(line)}` } // rule: notes-table
  // Two equals signs alone may close a mark, so they are read with the text; three or more underline a heading.
  if (/^(?:={3,}|-{2,})\s*$/.test(body)) return { rule: 'notes-heading', message: `an underlined heading or a rule, ${quote(line)}: the page writes the headings` } // rule: notes-heading-underline
  if (/^([-*_])(?:[ \t]*\1){2,}\s*$/.test(body)) return { rule: 'notes-heading', message: `a rule across the page, ${quote(line)}: the page draws its own` } // rule: notes-rule-line
  if (/^\[[^\]]+\]:\s/.test(body)) return { rule: 'notes-link', message: `a link definition, ${quote(line)}: notes hold no links` } // rule: notes-link-definition
  if (/^[*+] /.test(body)) return { rule: 'notes-bullet', message: `a bullet written with ${body[0]}, ${quote(line)}: a bullet is a dash and a space` } // rule: notes-bullet
  if (/^\d+\) /.test(body)) return { rule: 'notes-numbering', message: `a number with a bracket, ${quote(line)}: a numbered item is a number, a full stop and a space` } // rule: notes-numbering-bracket
  if (/^>[^ ]/.test(body)) return { rule: 'notes-quote', message: `a quote with no space after its sign, ${quote(line)}: a quote is > and a space, and a lone > sits inside a line` } // rule: notes-quote-space
  return undefined
}

const isSpace = (c: string | undefined) => c === undefined || c === ' ' || c === '\t' || c === '\n'
const blank = (nodes: Inline[]) => nodes.every((n) => n.kind === 'text' && n.text.trim() === '')

// Bold or a mark that has opened and not yet closed. `refused` marks one that will be shown as written when it closes.
// `inner` counts the marks opened inside a mark and not yet closed: each takes the next closing sign for itself.
type Frame = { kind: 'bold' | 'mark'; name: string; open: string; nodes: Inline[]; refused: boolean; inner: number; at: number }

// A name of any length: it holds no equals sign, so each is read once.
const MARK_OPEN = /==([A-Za-z][A-Za-z0-9_-]*):/y
const AUTOLINK = /<(?:[A-Za-z][A-Za-z0-9+.-]{0,31}:[^\s<>]*|[^\s<>@]+@[^\s<>]+)>/y
const ADDRESS = /(?:https?:\/\/|www\.)\S/iy
const REST = /\S+/y
// The address of a link: any spaces after its bracket, then all up to the next space or closing bracket.
const LINK_ADDRESS = /[ \t]*[^\s)]*\)?/y

/**
 * The inline parts of one paragraph, list item or quote paragraph. One pass, with no recursion: at most one bold and
 * one mark are open at a time, so the work grows with the length of the text and nothing an author types can exhaust
 * the stack. What is refused stays in the text as written.
 */
function parseInline(src: string, problems: NotesProblem[], seen: Set<Shape>): Inline[] {
  const n = src.length
  const root: Inline[] = []
  const stack: Frame[] = []
  const report = (rule: NotesRule, message: string) => problems.push({ rule, message })
  const near = (at: number) => quote(src.slice(at, at + 41))
  const into = () => stack[stack.length - 1]?.nodes ?? root
  const push = (nodes: Inline[], node: Inline) => {
    const last = nodes[nodes.length - 1]
    if (node.kind === 'text' && last?.kind === 'text') last.text += node.text
    else if (node.kind !== 'text' || node.text !== '') nodes.push(node)
  }
  // Plain text gathers from `from` and is cut out in one piece when something else starts.
  let from = 0
  let i = 0
  const flush = () => {
    if (i > from) push(into(), { kind: 'text', text: src.slice(from, i) })
  }
  // Take the top frame off and write it into its parent as written: its opening sign, what it holds, `close`.
  const literal = (close: string) => {
    const frame = stack.pop()!
    const parent = into()
    push(parent, { kind: 'text', text: frame.open })
    for (const node of frame.nodes) push(parent, node)
    push(parent, { kind: 'text', text: close })
  }
  // Close every frame above `depth`: each opened inside the frame at `depth` and did not close before it.
  const unclose = (depth: number) => {
    while (stack.length > depth + 1) {
      const frame = stack[stack.length - 1]!
      if (frame.kind === 'bold') report('notes-unclosed', `bold that never closes, ${near(frame.at)}: a lone ** belongs in inline code`) // rule: notes-unclosed-bold
      else report('notes-unclosed', `a mark that never closes, ${near(frame.at)}`) // rule: notes-unclosed-mark
      literal('')
    }
  }
  const depthOf = (kind: Frame['kind']) => stack.findIndex((f) => f.kind === kind)
  // The "[" signs still open, so the "]" that closes one is matched to it however many brackets its words hold.
  const brackets: number[] = []
  // A lone asterisk with a visible character after it: where emphasis would open.
  let emphasis = -1

  while (i < n) {
    const c = src[i]
    if (c === '`') {
      // Searched once for each backtick: a pair is stepped over together, and after one with no partner there is no other.
      const end = src.indexOf('`', i + 1)
      if (end === -1) {
        // The sign stays as written, and the text after it is still read.
        report('notes-unclosed', `inline code that never closes, ${near(i)}`) // rule: notes-unclosed-code
        i += 1
      } else if (src.slice(i + 1, end).trim() === '') {
        report('notes-empty', `inline code with nothing in it, ${quote(src.slice(i, end + 1))}`) // rule: notes-empty-code
        seen.add('inline code')
        i = end + 1
      } else {
        flush()
        push(into(), { kind: 'code', text: src.slice(i + 1, end) })
        seen.add('inline code')
        from = i = end + 1
      }
    } else if (c === '*') {
      let run = 1
      while (src[i + run] === '*') run += 1
      const depth = depthOf('bold')
      // A power sign has a value before it and one after: x**2, (x + 1)**2, v[i]**2, a**(n). Bold that is open
      // still closes before a bracket, as in **dot product**(a, b).
      const power = /[A-Za-z0-9)\]]/.test(src[i - 1] ?? '') && /[A-Za-z0-9(]/.test(src[i + 2] ?? '') && !(depth !== -1 && src[i + 2] === '(') // rule: notes-power-beside-bracket
      if (run === 4 && !isSpace(src[i - 1]) && !isSpace(src[i + 4])) {
        report('notes-emphasis', `two bolds touch, ${near(i - 1)}: put a space or a word between them`) // rule: notes-bolds-touch
        i += run
      } else if (run >= 3) {
        // A row of stars is not markup, and plain text may hold one; in notes it is refused, with one message.
        report('notes-emphasis', `three or more asterisks together, ${near(i)}: bold is two, nothing is bold and slanted at once, and a row of stars belongs in inline code`) // rule: notes-emphasis-run
        i += run
      } else if (run === 2 && power) {
        report('notes-unclosed', `a ** between two values, ${near(i - 1)}: a power sign belongs in inline code, and bold takes whole words`) // rule: notes-bold-inside-word
        i += 2
      } else if (run === 2 && depth !== -1 && !isSpace(src[i - 1])) {
        flush()
        unclose(depth)
        const frame = stack.pop()!
        push(into(), { kind: 'bold', children: frame.nodes })
        seen.add('bold')
        from = i = i + 2
      } else if (run === 2 && depth === -1 && !isSpace(src[i + 2])) {
        flush()
        stack.push({ kind: 'bold', name: '', open: '**', nodes: [], refused: false, inner: 0, at: i })
        from = i = i + 2
      } else if (run === 2) {
        // Bold opens only before a visible character and closes only after one, so 2 ** 3 is never bold.
        report('notes-unclosed', `a ** that opens or closes nothing, ${near(i)}: a lone ** belongs in inline code`) // rule: notes-stray-bold
        i += 2
      } else {
        const inside = (at: number) => !isSpace(src[at]) && src[at] !== '*'
        if (emphasis !== -1 && i > 0 && inside(i - 1)) {
          report('notes-emphasis', `emphasis between single asterisks, ${quote(src.slice(emphasis, Math.min(i + 1, emphasis + 41)))}: write **bold**, or put a space beside a * that multiplies`) // rule: notes-emphasis
          emphasis = -1
        } else if (i + 1 < n && inside(i + 1)) emphasis = i
        i += 1
      }
    } else if (c === '~' && src[i + 1] === '~') {
      report('notes-strike', `struck text, ${near(i)}: notes do not strike words out`) // rule: notes-strike
      i += 2
    } else if (c === '=' && src[i + 1] === '=') {
      MARK_OPEN.lastIndex = i
      const open = MARK_OPEN.exec(src)
      const depth = depthOf('mark')
      // Inside a mark, "==name:" opens another mark whatever comes before it, with one way out: a name that is not
      // a mark's, hard against the text before it and with a space after its colon, is text after the closing
      // sign, so "==kitchen:slice==s: two" closes where it should.
      const apart = i === 0 || /[\s([{"']/.test(src[i - 1]!)
      const text = open !== null && !isMarkName(open[1]!) && !apart && isSpace(src[i + open[0].length])
      const nested = open !== null && depth !== -1 && !text // rule: notes-nested-needs-name
      if (nested) {
        if (isMarkName(open[1]!)) report('notes-nested-mark', `a mark inside a mark, ${near(i)}`) // rule: notes-nested-mark
        else report('notes-unknown-mark', `no mark is named ${quote(open[1]!)}, and a mark does not sit inside a mark: the marks are ${NAMES}`) // rule: notes-nested-unknown
        const outer = stack[depth]!
        outer.refused = true
        outer.inner += 1
        i += open[0].length
      } else if (depth !== -1 && stack[depth]!.inner > 0) {
        // The closing sign of a mark that was opened inside this one: it stays as written.
        stack[depth]!.inner -= 1 // rule: notes-nested-closes-itself
        i += 2
      } else if (open && depth === -1) {
        const name = open[1]!
        if (!isMarkName(name)) report('notes-unknown-mark', `no mark is named ${quote(name)}: the marks are ${NAMES}`) // rule: notes-unknown-mark
        flush()
        stack.push({ kind: 'mark', name, open: open[0], nodes: [], refused: !isMarkName(name), inner: 0, at: i })
        from = i = i + open[0].length
      } else if (depth !== -1) {
        flush()
        unclose(depth)
        const frame = stack[depth]!
        if (frame.refused) literal('==')
        else if (blank(frame.nodes)) {
          report('notes-empty', `a mark with nothing in it, ${near(frame.at)}`) // rule: notes-empty-mark
          seen.add('a mark')
          literal('==')
        } else {
          stack.pop()
          push(into(), { kind: 'mark', name: frame.name as MarkName, children: frame.nodes })
          seen.add('a mark')
        }
        from = i = i + 2
      } else {
        report('notes-unknown-mark', `a mark with no name, ${near(i)}: a mark is ==name:text==, and a lone == belongs in inline code`) // rule: notes-mark-needs-name
        i += 2
      }
    } else if (c === '<') {
      AUTOLINK.lastIndex = i
      const auto = AUTOLINK.exec(src)
      if (auto) {
        report('notes-autolink', `an autolink, ${quote(auto[0])}: notes hold no links`) // rule: notes-autolink
        // Nothing between its brackets is read: it stays as written, whole.
        i += auto[0].length // rule: notes-autolink-whole
      } else {
        if (/[A-Za-z/!?]/.test(src[i + 1] ?? '')) report('notes-html', `raw HTML, ${near(i)}: a < before a letter belongs in inline code, or takes a space after it`) // rule: notes-html
        i += 1
      }
    } else if (c === '[') {
      brackets.push(i)
      i += 1
    } else if (c === ']') {
      const opened = brackets.pop()
      if (opened !== undefined && src[i + 1] === '(') {
        if (src[opened - 1] === '!') report('notes-image', `an image, ${near(opened - 1)}: a picture is a figure of its own`) // rule: notes-image
        else report('notes-link', `a link, ${near(opened)}: notes hold no links`) // rule: notes-link
        // Nothing in its address is read: it stays as written, up to its closing bracket or, with none, its first
        // space, so what follows an address left open is still read.
        LINK_ADDRESS.lastIndex = i + 2
        i += 1 + LINK_ADDRESS.exec(src)![0].length // rule: notes-link-address-whole
      }
      i += 1
    } else {
      if ((c === 'h' || c === 'H' || c === 'w' || c === 'W') && !/[A-Za-z0-9]/.test(src[i - 1] ?? '')) {
        ADDRESS.lastIndex = i
        if (ADDRESS.test(src)) {
          report('notes-autolink', `a web address, ${near(i)}: notes hold no links`) // rule: notes-bare-address
          // Nothing up to the next space is read: the address stays as written, whole. A ** or == at its end, with
          // any stops after it, is not part of it: that sign closes the bold or the mark the address sits in.
          REST.lastIndex = i
          let end = i + REST.exec(src)![0].length // rule: notes-address-whole
          let tail = end
          while (tail > i && /[.,;:!?)\]]/.test(src[tail - 1]!)) tail -= 1
          const sign = src.slice(tail - 2, tail)
          if (sign === '**' || sign === '==') end = tail - 2 // rule: notes-address-leaves-closing-sign
          i = end - 1
        }
      }
      i += 1
    }
  }
  flush()
  unclose(-1)
  return root
}

type List = Extract<Block, { kind: 'bullets' | 'numbers' }>
type Line = { text: string; literal: boolean }

function parse(source: string): ParsedNotes & { seen: Set<Shape> } {
  const problems: NotesProblem[] = []
  const blocks: Block[] = []
  const seen = new Set<Shape>()
  // The block being gathered: its lines, joined by a space once it ends. `literal` lines were refused, and are kept as written.
  let para: Line[] = []
  // The list being gathered. Its block joins the page with its first item that holds something; `count` is the
  // number of item lines read, empty ones too, so one empty item does not put the numbers after it out.
  let list: { block: List; count: number; shown: boolean; misnumbered: boolean } | undefined
  let quoted: Line[][] | undefined

  const inlines = (lines: Line[]): Inline[] => {
    const out: Inline[] = []
    // Runs of lines that are read as markup are parsed together, so bold or a mark may cross a line break.
    let pending: string[] = []
    const push = (node: Inline) => {
      const last = out[out.length - 1]
      if (node.kind === 'text' && last?.kind === 'text') last.text += node.text
      else out.push(node)
    }
    const flush = () => {
      if (pending.length === 0) return
      if (out.length > 0) push({ kind: 'text', text: ' ' })
      for (const node of parseInline(pending.join(' '), problems, seen)) push(node)
      pending = []
    }
    for (const line of lines) {
      if (!line.literal) pending.push(line.text)
      else {
        // A refused line is kept as written, but bold, code or a mark inside it is still markup to markupIn,
        // so plain text cannot hide one behind a heading sign or an indent.
        parseInline(line.text, [], seen) // rule: notes-markup-in-refused-line
        flush()
        push({ kind: 'text', text: out.length > 0 ? ` ${line.text}` : line.text })
      }
    }
    flush()
    return out
  }
  const endPara = () => {
    if (para.length > 0) blocks.push({ kind: 'paragraph', inlines: inlines(para) })
    para = []
  }
  const endQuote = () => {
    if (quoted) {
      const paragraphs = quoted.filter((q) => q.length > 0).map(inlines)
      if (paragraphs.length > 0) blocks.push({ kind: 'quote', paragraphs })
      else problems.push({ rule: 'notes-empty', message: 'a quote with nothing in it' }) // rule: notes-empty-quote
    }
    quoted = undefined
  }
  const endAll = () => {
    endPara()
    endQuote()
    list = undefined
  }
  // One item line of a list; gives the list, so the caller can check the number the line carries.
  const item = (kind: List['kind'], body: string, line: string) => {
    if (list === undefined || list.block.kind !== kind) {
      endAll()
      list = { block: { kind, items: [] }, count: 0, shown: false, misnumbered: false }
    }
    const into = list
    seen.add(kind === 'bullets' ? 'a bullet list' : 'a numbered list')
    into.count += 1
    if (body.trim() === '') problems.push({ rule: 'notes-empty', message: `a list item with nothing in it, ${quote(line)}` }) // rule: notes-empty-item
    else {
      if (!into.shown) blocks.push(into.block)
      into.shown = true
      // An item holds text only: a marker, a quote sign, a heading or code at its start is refused as on any line,
      // and the item is then kept as written.
      const inner = body.trimStart()
      let refused: NotesProblem | undefined
      if (body === inner && MARKER.test(inner)) refused = { rule: 'notes-nested-list', message: `a list inside a list item, ${quote(line)}: lists have one level` } // rule: notes-item-holds-list
      else if (inner === '>' || inner.startsWith('> ')) refused = { rule: 'notes-quote', message: `a quote inside a list item, ${quote(line)}: an item holds text only` } // rule: notes-item-holds-quote
      else refused = lineProblem(body) // rule: notes-item-body
      if (refused) {
        problems.push(refused)
        parseInline(inner, [], seen) // rule: notes-markup-in-refused-item
        into.block.items.push([{ kind: 'text', text: inner.trim() }])
      } else into.block.items.push(parseInline(inner, problems, seen))
    }
    return into
  }

  for (const raw of source.split(/\r\n|\r|\n/)) { // rule: notes-line-ends
    if (raw.trim() === '') {
      endAll()
      continue
    }
    const quoting = raw === '>' || raw.startsWith('> ')
    const problem = quoting ? undefined : lineProblem(raw)
    if (problem) {
      problems.push(problem)
      endQuote()
      list = undefined
      para.push({ text: raw.trim(), literal: true })
      continue
    }
    const line = raw.trimStart()
    const bullet = BULLET.exec(line)
    const number = NUMBER.exec(line)
    if (quoting) {
      if (!quoted) {
        endAll()
        quoted = [[]]
        seen.add('a block quote')
      }
      // What follows the sign and its one space, with any more spaces kept: four of them are indented code here too.
      const body = raw.slice(2)
      const inner = body.trimStart()
      if (inner === '') quoted.push([])
      else if (inner === '>' || inner.startsWith('> ') || (body === inner && MARKER.test(inner))) {
        problems.push({ rule: 'notes-quote', message: `a quote holds paragraphs only, one level deep: ${quote(raw)}` }) // rule: notes-quote
        quoted[quoted.length - 1]!.push({ text: inner.trim(), literal: true })
      } else {
        const within = lineProblem(body) // rule: notes-quote-body
        if (within) problems.push(within)
        quoted[quoted.length - 1]!.push({ text: inner.trim(), literal: within !== undefined })
      }
    } else if (bullet) item('bullets', bullet[1]!, line)
    else if (number) {
      const into = item('numbers', number[2]!, line)
      // Each list is reported once. The number is compared as written, so 01 is not 1.
      if (number[1] !== String(into.count) && !into.misnumbered) {
        problems.push({ rule: 'notes-numbering', message: `a numbered list counts 1, 2, 3: ${quote(line)} should be number ${into.count}` }) // rule: notes-numbering
        into.misnumbered = true
      }
    } else {
      if (list || quoted) endAll()
      para.push({ text: line, literal: false })
    }
  }
  endAll()
  return { blocks, problems, seen }
}

/** Parse notes text. `problems` is empty for text inside the subset; `blocks` is always something a page can show, and what was refused is in it as written. It never throws. */
export function parseNotes(source: string): ParsedNotes {
  const { blocks, problems } = parse(source)
  return { blocks, problems }
}

/**
 * The first piece of notes markup in a text, in words, or undefined for plain text. An empty mark, quote or list
 * counts: it is markup that draws nothing. What the subset refuses is not markup: plain text shows it as written.
 */
export function markupIn(text: string): string | undefined {
  const [first] = parse(text).seen
  return first
}

/** As markupIn, for text whose lines may start with a dash or a greater than sign, as a cue of a captions file does: bold, inline code and marks only. */
export function inlineMarkupIn(text: string): string | undefined {
  for (const shape of parse(text).seen) if (INLINE_SHAPES.includes(shape)) return shape
  return undefined
}

/** Is this text free of notes markup? */
export const isPlain = (text: string): boolean => markupIn(text) === undefined

/** Every mark in parsed notes, outermost first, with its text. */
export function marksIn(blocks: Block[]): { name: MarkName; text: string }[] {
  const out: { name: MarkName; text: string }[] = []
  const textOf = (nodes: Inline[]): string => nodes.map((n) => (n.kind === 'text' || n.kind === 'code' ? n.text : textOf(n.children))).join('')
  const walk = (nodes: Inline[]) => {
    for (const n of nodes) {
      if (n.kind === 'mark') out.push({ name: n.name, text: textOf(n.children) })
      if (n.kind === 'mark' || n.kind === 'bold') walk(n.children)
    }
  }
  for (const b of blocks) {
    if (b.kind === 'paragraph') walk(b.inlines)
    else for (const part of b.kind === 'quote' ? b.paragraphs : b.items) walk(part)
  }
  return out
}

export type TakeawayBeat = 'coldOpen' | 'theTrick' | 'whatThisReallyIs' | 'theCatch' | 'next'

export type Takeaway = { beat: TakeawayBeat; inlines: Inline[]; text: string }

/** Every `takeaway` mark in one lecture's notes, in beat order. */
export function takeawaysOf(notes: {
  coldOpen: { text: string }
  theTrick: { text: string }
  whatThisReallyIs: { steps: { text: string }[]; workedExample: { problem: string; steps: { text: string }[]; answer: string } }
  theCatch: { text: string }
  next: { text: string }
}): Takeaway[] {
  const out: Takeaway[] = []
  const textOf = (nodes: Inline[]): string => nodes.map((n) => (n.kind === 'text' || n.kind === 'code' ? n.text : textOf(n.children))).join('')
  const fromBlocks = (blocks: Block[]): { inlines: Inline[]; text: string }[] => {
    const found: { inlines: Inline[]; text: string }[] = []
    const walk = (nodes: Inline[]) => {
      for (const n of nodes) {
        if (n.kind === 'mark') {
          if (n.name === 'takeaway') found.push({ inlines: n.children, text: textOf(n.children) }) // rule: takeaways-no-nest
          else walk(n.children)
        } else if (n.kind === 'bold') walk(n.children)
      }
    }
    for (const b of blocks) {
      if (b.kind === 'paragraph') walk(b.inlines)
      else for (const part of b.kind === 'quote' ? b.paragraphs : b.items) walk(part)
    }
    return found
  }
  const add = (beat: TakeawayBeat, source: string) => {
    for (const t of fromBlocks(parseNotes(source).blocks)) out.push({ beat, inlines: t.inlines, text: t.text })
  }
  add('coldOpen', notes.coldOpen.text)
  add('theTrick', notes.theTrick.text)
  for (const step of notes.whatThisReallyIs.steps) add('whatThisReallyIs', step.text)
  add('whatThisReallyIs', notes.whatThisReallyIs.workedExample.problem)
  for (const step of notes.whatThisReallyIs.workedExample.steps) add('whatThisReallyIs', step.text)
  add('whatThisReallyIs', notes.whatThisReallyIs.workedExample.answer) // rule: takeaways-worked-answer
  add('theCatch', notes.theCatch.text)
  add('next', notes.next.text)
  return out
}
