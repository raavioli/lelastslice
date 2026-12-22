export type ParseExprResult =
  | { ok: true; evaluate: (x: number) => number }
  | { ok: false; position: number; message: string }

type Node =
  | { tag: 'num'; value: number }
  | { tag: 'x' }
  | { tag: 'e' }
  | { tag: 'pi' }
  | { tag: 'neg'; inner: Node }
  | { tag: 'add'; left: Node; right: Node }
  | { tag: 'sub'; left: Node; right: Node }
  | { tag: 'mul'; left: Node; right: Node }
  | { tag: 'div'; left: Node; right: Node }
  | { tag: 'pow'; left: Node; right: Node }
  | { tag: 'exp'; arg: Node }
  | { tag: 'ln'; arg: Node }
  | { tag: 'log2'; arg: Node }
  | { tag: 'log10'; arg: Node }
  | { tag: 'sqrt'; arg: Node }
  | { tag: 'abs'; arg: Node }

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

function isLower(ch: string): boolean {
  return ch >= 'a' && ch <= 'z'
}

function isIdentStart(ch: string): boolean {
  return isLower(ch)
}

function isIdentPart(ch: string): boolean {
  return isLower(ch) || isDigit(ch)
}

function makeParser(source: string) {
  const p = {
    source,
    index: 0,
    parenDepth: 0,
    fail(position: number, message: string): never {
      throw { position, message }
    },
    charAt(i: number): string {
      if (i < 0 || i >= p.source.length) return ''
      return p.source.charAt(i)
    },
    peek(): string {
      return p.charAt(p.index)
    },
    advance(): string {
      const ch = p.peek()
      if (ch) p.index += 1
      return ch
    },
    skipSpace(): void {
      while (p.peek() === ' ') {
        p.advance()
      }
    },
    parse(): Node {
      p.skipSpace()
      if (p.index >= p.source.length) {
        return p.fail(0, 'empty expression')
      }
      const node = p.parseExpr()
      p.skipSpace()
      if (p.index < p.source.length) {
        return p.fail(p.index, 'unexpected input')
      }
      return node
    },
    parseExpr(): Node {
      let left = p.parseTerm()
      for (;;) {
        p.skipSpace()
        const ch = p.peek()
        if (ch === '+') {
          p.advance()
          p.skipSpace()
          const right = p.parseTerm()
          left = { tag: 'add', left, right }
        } else if (ch === '-') {
          p.advance()
          p.skipSpace()
          const right = p.parseTerm()
          left = { tag: 'sub', left, right }
        } else {
          break
        }
      }
      return left
    },
    parseTerm(): Node {
      let left = p.parseUnary()
      for (;;) {
        p.skipSpace()
        const ch = p.peek()
        if (ch === '*') {
          p.advance()
          p.skipSpace()
          const right = p.parseUnary()
          left = { tag: 'mul', left, right }
        } else if (ch === '/') {
          p.advance()
          p.skipSpace()
          const right = p.parseUnary()
          left = { tag: 'div', left, right }
        } else {
          break
        }
      }
      return left
    },
    parseUnary(): Node {
      p.skipSpace()
      if (p.peek() === '-') {
        const start = p.index
        p.advance()
        p.skipSpace()
        try {
          const inner = p.parseUnary()
          return { tag: 'neg', inner }
        } catch (err) {
          const e = err as { position?: number; message?: string }
          if (typeof e.position === 'number') throw err
          return p.fail(start + 1, 'expected expression after minus')
        }
      }
      return p.parsePower()
    },
    parsePower(): Node {
      const left = p.parseAtom()
      p.skipSpace()
      if (p.peek() === '^') {
        p.advance()
        p.skipSpace()
        // rule: power-right-assoc
        const right = p.parseUnary()
        return { tag: 'pow', left, right }
      }
      return left
    },
    parseAtom(): Node {
      p.skipSpace()
      const ch = p.peek()
      if (ch === '(') {
        return p.parseGrouped()
      }
      if (isDigit(ch) || ch === '.') {
        return p.parseNumber()
      }
      if (isIdentStart(ch)) {
        return p.parseNameAtom()
      }
      return p.fail(p.index, 'expected expression')
    },
    parseGrouped(): Node {
      const openAt = p.index
      p.advance()
      // rule: max-parens
      p.parenDepth += 1
      if (p.parenDepth > 16) {
        return p.fail(openAt, 'too many open parentheses')
      }
      p.skipSpace()
      const inner = p.parseExpr()
      p.skipSpace()
      if (p.peek() !== ')') {
        return p.fail(p.index < p.source.length ? p.index : openAt, 'missing )')
      }
      p.advance()
      p.parenDepth -= 1
      return inner
    },
    parseNumber(): Node {
      const start = p.index
      let ch = p.peek()
      if (ch === '.') {
        return p.fail(start, 'invalid number')
      }
      while (isDigit(ch)) {
        p.advance()
        ch = p.peek()
      }
      if (p.peek() === '.') {
        p.advance()
        ch = p.peek()
        if (!isDigit(ch)) {
          return p.fail(p.index - 1, 'invalid number')
        }
        while (isDigit(ch)) {
          p.advance()
          ch = p.peek()
        }
      }
      if (p.peek() === 'e' || p.peek() === 'E') {
        return p.fail(p.index, 'invalid number')
      }
      const text = p.source.slice(start, p.index)
      const value = Number(text)
      if (!Number.isFinite(value)) {
        return p.fail(start, 'invalid number')
      }
      return { tag: 'num', value }
    },
    parseNameAtom(): Node {
      const start = p.index
      let word = p.advance()
      while (isIdentPart(p.peek())) {
        word += p.advance()
      }
      p.skipSpace()
      // rule: name-switch
      switch (word) {
        case 'e':
          if (p.peek() === '(') {
            return p.fail(start, 'unknown name')
          }
          return { tag: 'e' }
        case 'x':
          return { tag: 'x' }
        case 'pi':
          return { tag: 'pi' }
        case 'exp':
        case 'ln':
        case 'log2':
        case 'log10':
        case 'sqrt':
        case 'abs':
          return p.parseCall(word, start)
        default:
          return p.fail(start, 'unknown name')
      }
    },
    parseCall(name: string, start: number): Node {
      if (p.peek() !== '(') {
        return p.fail(start, 'expected ( after name')
      }
      p.advance()
      p.parenDepth += 1
      if (p.parenDepth > 16) {
        return p.fail(start, 'too many open parentheses')
      }
      p.skipSpace()
      const arg = p.parseExpr()
      p.skipSpace()
      if (p.peek() !== ')') {
        return p.fail(p.index < p.source.length ? p.index : start, 'missing )')
      }
      p.advance()
      p.parenDepth -= 1
      switch (name) {
        case 'exp':
          return { tag: 'exp', arg }
        case 'ln':
          return { tag: 'ln', arg }
        case 'log2':
          return { tag: 'log2', arg }
        case 'log10':
          return { tag: 'log10', arg }
        case 'sqrt':
          return { tag: 'sqrt', arg }
        case 'abs':
          return { tag: 'abs', arg }
        default:
          return p.fail(start, 'unknown name')
      }
    },
  }
  return p
}


function evaluateNode(node: Node, x: number): number {
  switch (node.tag) {
    case 'num':
      return node.value
    case 'x':
      return x
    case 'e':
      return Math.E
    case 'pi':
      return Math.PI
    case 'neg':
      return -evaluateNode(node.inner, x)
    case 'add':
      return evaluateNode(node.left, x) + evaluateNode(node.right, x)
    case 'sub':
      return evaluateNode(node.left, x) - evaluateNode(node.right, x)
    case 'mul':
      return evaluateNode(node.left, x) * evaluateNode(node.right, x)
    case 'div':
      return evaluateNode(node.left, x) / evaluateNode(node.right, x)
    case 'pow':
      return Math.pow(evaluateNode(node.left, x), evaluateNode(node.right, x))
    case 'exp':
      return Math.exp(evaluateNode(node.arg, x))
    case 'ln':
      return Math.log(evaluateNode(node.arg, x))
    case 'log2':
      return Math.log2(evaluateNode(node.arg, x))
    case 'log10':
      return Math.log10(evaluateNode(node.arg, x))
    case 'sqrt':
      return Math.sqrt(evaluateNode(node.arg, x))
    case 'abs':
      return Math.abs(evaluateNode(node.arg, x))
    default: {
      const neverNode: never = node
      return neverNode
    }
  }
}

export function parseExpr(source: string): ParseExprResult {
  // rule: max-length
  if (source.length > 120) {
    return { ok: false, position: 120, message: 'expression too long' }
  }
  const parser = makeParser(source)
  try {
    const tree = parser.parse()
    return {
      ok: true,
      evaluate: (x: number) => evaluateNode(tree, x),
    }
  } catch (err) {
    const e = err as { position?: number; message?: string }
    if (typeof e.position === 'number' && typeof e.message === 'string') {
      return { ok: false, position: e.position, message: e.message }
    }
    return { ok: false, position: 0, message: 'invalid expression' }
  }
}
