// Notes text (README, "Notes text"): the small checked subset that lecture
// notes and the cheat sheet are written in. One case per construct, the
// characters that stay literal, one refusal per rule, and the plain prose
// rule for the text that takes no markup.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SCHEMA_DIR, validatePackage } from '../src/index.ts'
import { parseVtt } from '../../../apps/web/src/episode/vtt.ts'
import { captionCues } from '../src/captions.ts'
import { MARKS, inlineMarkupIn, isPlain, marksIn as marksOf, markupIn, parseNotes, takeawaysOf, type Block, type Inline } from '../src/notes.ts'
import type { Lecture } from '../src/types.ts'
import { checkSchema } from '../src/schemas.ts'
import { COURSE, EP1, EP2, EXAMPLE, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const LECTURE = `${EP1}/lecture.json`
const HANDOUT = `${EP1}/handout.json`
const DECK = `${EP1}/deck.json`

const t = (text: string): Inline => ({ kind: 'text', text })
const p = (...inlines: Inline[]): Block => ({ kind: 'paragraph', inlines })
const blocks = (text: string): Block[] => {
  const parsed = parseNotes(text)
  expect(parsed.problems, text).toEqual([])
  return parsed.blocks
}
const rules = (text: string): string[] => parseNotes(text).problems.map((x) => x.rule)

describe('each construct parses to its own block or inline', () => {
  test('a paragraph', () => {
    expect(blocks('One plain sentence.')).toEqual([p(t('One plain sentence.'))])
  })

  test('two paragraphs, split by a blank line; a single line break is a space', () => {
    expect(blocks('First line\nstill the first.\n\nSecond.')).toEqual([p(t('First line still the first.')), p(t('Second.'))])
  })

  test('a bullet list', () => {
    expect(blocks('- flour\n- water')).toEqual([{ kind: 'bullets', items: [[t('flour')], [t('water')]] }])
  })

  test('a numbered list', () => {
    expect(blocks('1. weigh\n2. mix\n3. bake')).toEqual([{ kind: 'numbers', items: [[t('weigh')], [t('mix')], [t('bake')]] }])
  })

  test('a block quote, its paragraphs split by a bare > line', () => {
    expect(blocks('> Mise en place.\n> Always.\n>\n> Second thought.')).toEqual([
      { kind: 'quote', paragraphs: [[t('Mise en place. Always.')], [t('Second thought.')]] },
    ])
  })

  test('blocks follow each other with or without a blank line between', () => {
    expect(blocks('Intro:\n- one\n- two\nOutro.').map((b) => b.kind)).toEqual(['paragraph', 'bullets', 'paragraph'])
    expect(blocks('Intro:\n\n1. one\n\n> said').map((b) => b.kind)).toEqual(['paragraph', 'numbers', 'quote'])
  })

  test('bold', () => {
    expect(blocks('A **bold** word.')).toEqual([p(t('A '), { kind: 'bold', children: [t('bold')] }, t(' word.'))])
  })

  test('inline code, whose inside is never read as markup', () => {
    expect(blocks("Pack with `'<f'` and test `a == b` or `2 ** 3`.")).toEqual([
      p(t('Pack with '), { kind: 'code', text: "'<f'" }, t(' and test '), { kind: 'code', text: 'a == b' }, t(' or '), { kind: 'code', text: '2 ** 3' }, t('.')),
    ])
  })

  test.each(MARKS.map((m) => m.name))('a %s mark', (name) => {
    expect(blocks(`See ==${name}:the words== here.`)).toEqual([p(t('See '), { kind: 'mark', name, children: [t('the words')] }, t(' here.'))])
  })

  test('the four mark names, in the order the spec gives them, each with a cue besides colour', () => {
    expect(MARKS.map((m) => m.name)).toEqual(['term', 'kitchen', 'careful', 'takeaway'])
    expect(MARKS.map((m) => m.label)).toEqual([null, null, 'Watch out:', 'Takeaway:'])
  })

  test('bold and code inside a mark, a mark inside bold, and inline marks inside list items and quotes', () => {
    expect(blocks('==careful:never **divide** by `0`==')).toEqual([
      p({ kind: 'mark', name: 'careful', children: [t('never '), { kind: 'bold', children: [t('divide')] }, t(' by '), { kind: 'code', text: '0' }] }),
    ])
    expect(blocks('**a ==term:vector== here**')).toEqual([p({ kind: 'bold', children: [t('a '), { kind: 'mark', name: 'term', children: [t('vector')] }, t(' here')] })])
    expect(blocks('- a **b**\n\n> a `c`')).toEqual([
      { kind: 'bullets', items: [[t('a '), { kind: 'bold', children: [t('b')] }]] },
      { kind: 'quote', paragraphs: [[t('a '), { kind: 'code', text: 'c' }]] },
    ])
  })
})

describe('characters the notes already hold stay literal', () => {
  test.each([
    { name: 'a subscript underscore', text: 'The parts v_1 and v_2 of _v_.' },
    { name: 'a lone asterisk, with a space on one side of it', text: 'So 3 * 4 * 5 is 60, and a * b* c, and 2* 3.' },
    { name: 'one asterisk between two digits, with no partner', text: 'So 2*3 is 6.' },
    { name: 'underscores around a word, a backslash and an entity', text: 'The _word_ and __word__, a \\* b and R&amp;D.' },
    { name: 'square brackets', text: 'A table of shape [|V| x d], and a[0].' },
    { name: 'a less than sign before a space or a digit', text: 'When x < y and y <3, or x <= y.' },
    { name: 'a greater than sign inside a line', text: 'When x > y and x >5.' },
    { name: 'bars at the start of a line', text: '|v| + |w| is at least |v + w|' },
    { name: 'a hyphen with no space after it, and a number with no space after its stop', text: '-5 is below zero.\n0.5 is a half.' },
    { name: 'a single equals sign and a hash inside a line', text: 'So a = b, the # of slices.' },
    { name: 'an exclamation mark before a bracket', text: 'Stop![1] and go.' },
  ])('$name', (c) => {
    expect(blocks(c.text)).toEqual([p(t(c.text.replace(/\n/g, ' ')))])
  })
})

describe('the parser refuses everything outside the subset, each under its own rule', () => {
  test.each([
    { rule: 'notes-heading', name: 'a heading', text: '# Title' },
    { rule: 'notes-heading', name: 'a deeper heading', text: 'Text.\n\n### Title' },
    { rule: 'notes-heading', name: 'an underlined heading or a rule', text: 'Title\n-----' },
    { rule: 'notes-html', name: 'a tag', text: 'Some <b>bold</b> text.' },
    { rule: 'notes-html', name: 'a closing tag alone', text: 'Stray </div> here.' },
    { rule: 'notes-html', name: 'a comment', text: 'A <!-- note --> here.' },
    { rule: 'notes-html', name: 'a less than sign before a letter', text: "The format '<f' packs it." },
    { rule: 'notes-link', name: 'a link', text: 'See [the docs](https://example.com).' },
    { rule: 'notes-link', name: 'a link definition', text: '[docs]: https://example.com' },
    { rule: 'notes-image', name: 'an image', text: 'Look ![a pizza](pizza.png) here.' },
    { rule: 'notes-autolink', name: 'an autolink', text: 'See <https://example.com>.' },
    { rule: 'notes-autolink', name: 'an email autolink', text: 'Write to <a@example.com>.' },
    { rule: 'notes-autolink', name: 'a bare address', text: 'See https://example.com for more.' },
    { rule: 'notes-fence', name: 'a fence', text: '```\ncode\n```' },
    { rule: 'notes-fence', name: 'a tilde fence', text: '~~~\ncode\n~~~' },
    { rule: 'notes-indented-code', name: 'four spaces', text: 'Text:\n\n    code' },
    { rule: 'notes-indented-code', name: 'a tab', text: 'Text:\n\n\tcode' },
    { rule: 'notes-table', name: 'a table', text: '| a | b |\n| --- | --- |\n| 1 | 2 |' },
    { rule: 'notes-table', name: 'a table with no outer bars', text: 'a | b\n--- | ---\n1 | 2' },
    { rule: 'notes-bullet', name: 'an asterisk bullet', text: '* flour\n* water' },
    { rule: 'notes-bullet', name: 'a plus bullet', text: '+ flour' },
    { rule: 'notes-nested-list', name: 'a bullet under a bullet', text: '- flour\n  - fine' },
    { rule: 'notes-nested-list', name: 'a number under a bullet', text: '- flour\n    1. fine' },
    { rule: 'notes-numbering', name: 'a list that does not start at 1', text: '2. mix\n3. bake' },
    { rule: 'notes-numbering', name: 'a list that skips', text: '1. weigh\n3. bake' },
    { rule: 'notes-quote', name: 'a quote in a quote', text: '> > deep' },
    { rule: 'notes-quote', name: 'a list in a quote', text: '> - flour' },
    { rule: 'notes-quote', name: 'a numbered list in a quote', text: '> 1. flour' },
    { rule: 'notes-unclosed', name: 'bold never closed', text: 'A **bold word.' },
    { rule: 'notes-unclosed', name: 'code never closed', text: 'A `code word.' },
    { rule: 'notes-unclosed', name: 'a mark never closed', text: 'A ==term:vector word.' },
    { rule: 'notes-unclosed', name: 'bold closed outside the mark it opened in', text: '==term:a **b== c**' },
    { rule: 'notes-unclosed', name: 'a power sign outside code', text: 'So 2 ** 3 is 8.' },
    { rule: 'notes-empty', name: 'an empty mark', text: 'An ==term:== here.' },
    { rule: 'notes-empty', name: 'a blank mark', text: 'An ==term:  == here.' },
    { rule: 'notes-emphasis', name: 'four asterisks together', text: 'An **** here.' },
    { rule: 'notes-emphasis', name: 'two bolds that touch', text: 'So **a****b** here.' },
    { rule: 'notes-unknown-mark', name: 'an unknown mark inside a mark', text: '==careful:Do not write ==yellow:foo== here==' },
    { rule: 'notes-unknown-mark', name: 'an unknown mark inside a mark, never closed', text: '==careful:Do not write ==yellow:foo' },
    { rule: 'notes-unknown-mark', name: 'a capitalised mark inside a mark', text: '==careful:Do not write ==Term:foo== here==' },
    { rule: 'notes-unknown-mark', name: 'an unknown mark right after the colon of a mark', text: '==careful:==yellow:foo====' },
    { rule: 'notes-unknown-mark', name: 'a capitalised mark right after the colon of a mark', text: '==careful:==Term:foo====' },
    { rule: 'notes-unknown-mark', name: 'an unknown mark right after bold opens in a mark', text: '==careful:**==yellow:foo==**==' },
    { rule: 'notes-unknown-mark', name: 'a mark with a very long name', text: `A ==${'x'.repeat(60)}:word== here.` },
    { rule: 'notes-unknown-mark', name: 'a mark with a very long name inside a mark', text: `==careful:a==${'x'.repeat(60)}:word== b==` },
    { rule: 'notes-nested-list', name: 'a bullet in a bullet item', text: '- - flour' },
    { rule: 'notes-nested-list', name: 'a number in a bullet item', text: '- 1. flour' },
    { rule: 'notes-nested-list', name: 'a bullet in a numbered item', text: '1. - flour' },
    { rule: 'notes-nested-list', name: 'an asterisk bullet in a bullet item', text: '- * flour' },
    { rule: 'notes-quote', name: 'a quote in a bullet item', text: '- > said the cook' },
    { rule: 'notes-heading', name: 'a heading in a bullet item', text: '- # Title' },
    { rule: 'notes-fence', name: 'a fence in a bullet item', text: '- ~~~\n- code' },
    { rule: 'notes-indented-code', name: 'indented code in a bullet item', text: '-     indented' },
    { rule: 'notes-indented-code', name: 'indented code in a numbered item', text: '1.     indented' },
    { rule: 'notes-unclosed', name: 'a power sign after a bracket', text: 'So (x + 1)**2 + (y + 1)**2 is 1.' },
    { rule: 'notes-unclosed', name: 'a power sign after a square bracket', text: 'So v[i]**2 + v[j]**2 is 1.' },
    { rule: 'notes-unclosed', name: 'a power sign before a bracket', text: 'So a**(n) + b**(m) is 1.' },
    { rule: 'notes-unclosed', name: 'a mark never closed inside bold', text: 'So **a ==term:b** here.' },
    { rule: 'notes-quote', name: 'a bare quote sign in a quote', text: '> >\n> text' },
    { rule: 'notes-heading', name: 'a rule of dashes set wide apart', text: 'Above.\n\n-  -  -\n\nBelow.' },
    { rule: 'notes-heading', name: 'a rule of underscores set wide apart', text: 'Above.\n\n_  _  _\n\nBelow.' },
    { rule: 'notes-empty', name: 'empty code', text: 'An `` here.' },
    { rule: 'notes-empty', name: 'an empty list item', text: '- flour\n- \n- water' },
    { rule: 'notes-nested-mark', name: 'a mark in a mark', text: '==takeaway:keep ==term:this== line==' },
    { rule: 'notes-unknown-mark', name: 'a colour for a name', text: 'A ==yellow:word== here.' },
    { rule: 'notes-unknown-mark', name: 'a name in capitals', text: 'A ==Term:word== here.' },
    { rule: 'notes-unknown-mark', name: 'a mark with no name', text: 'A ==word== here.' },
    { rule: 'notes-unknown-mark', name: 'a double equals sign outside code', text: 'When a == b.' },
    { rule: 'notes-unknown-mark', name: 'a line of two equals signs with no mark open', text: 'Title\n==\nText.' },
    { rule: 'notes-emphasis', name: 'a word between two asterisks', text: 'An *italic* word.' },
    { rule: 'notes-emphasis', name: 'words between two asterisks', text: 'Some *two words* here.' },
    { rule: 'notes-emphasis', name: 'a product written with no spaces', text: 'So 2*3 and 4*5.' },
    { rule: 'notes-strike', name: 'struck text', text: 'A ~~gone~~ word.' },
    { rule: 'notes-emphasis', name: 'three asterisks each side', text: 'A ***word*** here.' },
    { rule: 'notes-emphasis', name: 'three asterisks then two', text: 'A ***word** here.' },
    { rule: 'notes-emphasis', name: 'two asterisks then three', text: 'A **word*** here.' },
    { rule: 'notes-emphasis', name: 'emphasis closing with bold', text: 'A **a *b*** here.' },
    { rule: 'notes-unclosed', name: 'a power sign between a letter and a digit', text: 'So x**2 + y**2 is 1.' },
    { rule: 'notes-unclosed', name: 'bold inside a word', text: 'An in**side**r word.' },
    { rule: 'notes-link', name: 'a link whose words hold brackets', text: 'See [norm [v]](notes.html) now.' },
    { rule: 'notes-image', name: 'an image whose words hold brackets', text: 'See ![plot [1]](fig.png) now.' },
    { rule: 'notes-link', name: 'a link whose words hold a bracket in code', text: 'See [`]`](notes.html) now.' },
    { rule: 'notes-heading', name: 'two dashes under a title', text: 'Title\n--' },
    { rule: 'notes-nested-list', name: 'an asterisk bullet under a bullet', text: '- flour\n  * fine' },
    { rule: 'notes-nested-list', name: 'a plus bullet under a bullet', text: '- flour\n  + fine' },
    { rule: 'notes-quote', name: 'a bare quote sign after spaces', text: 'Text.\n\n  >\n\nMore.' },
    { rule: 'notes-html', name: 'a processing instruction', text: 'A <?xml version?> tag.' },
    { rule: 'notes-quote', name: 'a quote with no space after its sign', text: '>said the cook' },
    { rule: 'notes-quote', name: 'a quote after spaces', text: 'Text.\n\n  > said the cook' },
    { rule: 'notes-quote', name: 'an empty bullet in a quote', text: '> - \n> more' },
    { rule: 'notes-indented-code', name: 'spaces then a tab', text: 'Text:\n\n  \tcode' },
    { rule: 'notes-indented-code', name: 'four spaces inside a quote', text: '>     const x = 1' },
    { rule: 'notes-indented-code', name: 'a tab inside a quote', text: '> \tconst x = 1' },
    { rule: 'notes-nested-list', name: 'a bullet after spaces inside a quote', text: '>   - flour' },
    { rule: 'notes-heading', name: 'a heading in a quote', text: '> # Title' },
    { rule: 'notes-fence', name: 'a fence in a quote', text: '> ```\n> code' },
    { rule: 'notes-table', name: 'a table in a quote', text: '> | a |\n> | --- |' },
    { rule: 'notes-link', name: 'a link definition in a quote', text: '> [docs]: https://example.com' },
    { rule: 'notes-quote', name: 'an asterisk bullet in a quote', text: '> * flour' },
    { rule: 'notes-heading', name: 'a line of equals signs under a title', text: 'Title\n===' },
    { rule: 'notes-heading', name: 'a rule of underscores', text: 'Above.\n\n___\n\nBelow.' },
    { rule: 'notes-heading', name: 'a rule of asterisks', text: 'Above.\n\n***\n\nBelow.' },
    { rule: 'notes-heading', name: 'a rule of spaced dashes', text: 'Above.\n\n- - -\n\nBelow.' },
    { rule: 'notes-numbering', name: 'a number with a bracket', text: '1) one\n2) two' },
    { rule: 'notes-numbering', name: 'a number with a leading zero', text: '01. first' },
    { rule: 'notes-autolink', name: 'a bare address in capitals', text: 'See HTTPS://EXAMPLE.COM for more.' },
    { rule: 'notes-autolink', name: 'a bare www address', text: 'See www.example.com for more.' },
    { rule: 'notes-autolink', name: 'a bare WWW address in capitals', text: 'See WWW.EXAMPLE.COM for more.' },
    { rule: 'notes-unclosed', name: 'two power signs outside code', text: 'So 2 ** 3 and 4 ** 5.' },
    { rule: 'notes-unclosed', name: 'bold with a space before its closing sign', text: 'A **bold ** word.' },
    { rule: 'notes-empty', name: 'a quote with nothing in it', text: '>\n\nText.' },
    { rule: 'notes-empty', name: 'a list of one empty item', text: '- \n\nText.' },
  ])('$rule: $name', (c) => {
    expect(rules(c.text)).toContain(c.rule)
    // The same text through the validator, in a lecture note: the one rule, at the note.
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.notes.theCatch.text = c.text))
    const errors = validatePackage(root)
    expect(errors.length, JSON.stringify(errors)).toBeGreaterThan(0)
    expect(errors[0]).toEqual({ rule: c.rule, file: LECTURE, pointer: '/notes/theCatch/text', message: expect.any(String) })
    expect(new Set(errors.map((e) => e.pointer))).toEqual(new Set(['/notes/theCatch/text']))
  })

  test('a problem says what it found', () => {
    expect(parseNotes('A ==yellow:word== here.').problems).toEqual([{ rule: 'notes-unknown-mark', message: expect.stringContaining('yellow') }])
    expect(parseNotes('Some <b>bold</b> text.').problems[0]!.message).toContain('<b>')
  })

  // Refused text cannot pass the validator; if it reaches a page all the same, the signs of what was refused are
  // shown as written, so nothing the author typed goes missing.
  test.each([
    { name: 'an unknown mark', text: 'A ==yellow:word== and <b>this</b>.' },
    { name: 'a mark in a mark', text: '==takeaway:keep ==term:this== line==' },
    { name: 'an empty mark', text: 'An ==term:== here.' },
    { name: 'a mark never closed', text: 'A ==term:vector word.' },
    { name: 'bold never closed', text: 'A **bold word.' },
    { name: 'four asterisks', text: 'An **** here.' },
    { name: 'an unknown mark inside a mark', text: '==careful:Do not write ==yellow:foo== here==' },
    { name: 'a mark with no name', text: 'A ==word== here.' },
    { name: 'emphasis', text: 'An *italic* word.' },
    { name: 'a heading', text: '# Title' },
  ])('refused text is shown as written: $name', (c) => {
    const parsed = parseNotes(c.text)
    expect(parsed.problems.length).toBeGreaterThan(0)
    expect(parsed.blocks).toEqual([p(t(c.text))])
  })

  test('what is well formed inside a refused mark is still drawn, between the signs as written', () => {
    expect(parseNotes('==yellow:a **b** c==').blocks).toEqual([p(t('==yellow:a '), { kind: 'bold', children: [t('b')] }, t(' c=='))])
  })
})

describe('every text of the notes and of the cheat sheet is checked', () => {
  const BAD = 'A [link](https://example.com).'
  test.each<{ file: string; pointer: string; set: (d: any) => void }>([
    { file: LECTURE, pointer: '/notes/coldOpen/text', set: (d) => (d.notes.coldOpen.text = BAD) },
    { file: LECTURE, pointer: '/notes/theTrick/text', set: (d) => (d.notes.theTrick.text = BAD) },
    { file: LECTURE, pointer: '/notes/whatThisReallyIs/steps/1/text', set: (d) => (d.notes.whatThisReallyIs.steps[1].text = BAD) },
    { file: LECTURE, pointer: '/notes/whatThisReallyIs/workedExample/problem', set: (d) => (d.notes.whatThisReallyIs.workedExample.problem = BAD) },
    { file: LECTURE, pointer: '/notes/whatThisReallyIs/workedExample/steps/0/text', set: (d) => (d.notes.whatThisReallyIs.workedExample.steps[0].text = BAD) },
    { file: LECTURE, pointer: '/notes/whatThisReallyIs/workedExample/answer', set: (d) => (d.notes.whatThisReallyIs.workedExample.answer = BAD) },
    { file: LECTURE, pointer: '/notes/theCatch/text', set: (d) => (d.notes.theCatch.text = BAD) },
    { file: LECTURE, pointer: '/notes/next/text', set: (d) => (d.notes.next.text = BAD) },
    { file: HANDOUT, pointer: '/kitchenPicture/text', set: (d) => (d.kitchenPicture.text = BAD) },
    { file: HANDOUT, pointer: '/mechanism/steps/0/text', set: (d) => (d.mechanism.steps[0].text = BAD) },
    { file: HANDOUT, pointer: '/theCatch/text', set: (d) => (d.theCatch.text = BAD) },
  ])('$file $pointer', (c) => {
    const root = copyExample()
    editJson(root, c.file, c.set)
    expect(validatePackage(root)).toEqual([{ rule: 'notes-link', file: c.file, pointer: c.pointer, message: expect.any(String) }])
  })

  test('a note that uses every construct validates', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => {
      d.notes.theTrick.text = 'A ==term:vector== is a list.\n\n- one **bold** thing\n- one `code` thing\n\n1. first\n2. second\n\n> A ==kitchen:pizza cutter== quote.\n\n==careful:Mind the gap.== ==takeaway:Keep this.=='
    })
    expect(validatePackage(root)).toEqual([])
  })

  test('the schemas point every notes text at the notes definition, and no other text', () => {
    const schema = (name: string) => JSON.parse(readFileSync(join(SCHEMA_DIR, `${name}.json`), 'utf8'))
    const common = schema('common')
    const lecture = schema('lecture')
    const NOTES = 'urn:lelastslice:course-format:1:common#/$defs/notes'
    expect(common.$defs.notes).toMatchObject({ type: 'string', minLength: 1, pattern: common.$defs.text.pattern })
    expect(common.$defs.notes.description).toContain('==name:text==')
    expect(common.$defs.cited.properties.text).toEqual({ $ref: '#/$defs/notes' })
    expect(lecture.properties.notes.properties.next.properties.text).toEqual({ $ref: NOTES })
    expect(lecture.$defs.workedExample.properties.problem).toEqual({ $ref: NOTES })
    expect(lecture.$defs.workedExample.properties.answer).toEqual({ $ref: NOTES })
    // The story and the summary stay plain text.
    expect(lecture.$defs.scene.properties.text.$ref).toMatch(/\/text$/)
    expect(lecture.properties.summary.$ref).toMatch(/\/text$/)
    // Nothing else in any schema names it: a card, a question and a ticket hold plain text.
    const uses = (name: string) => JSON.stringify(schema(name)).split('$defs/notes"').length - 1
    expect(['campus', 'course', 'roadmap', 'ticket', 'deck', 'test', 'handout'].map(uses)).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(uses('lecture')).toBe(3)
    expect(uses('common')).toBe(1)
  })

  test('the schema names notes text, and still refuses a blank one', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.notes.theCatch.text = ' '))
    expect(validatePackage(root)).toEqual([{ rule: 'schema', file: LECTURE, pointer: '/notes/theCatch/text', message: expect.any(String) }])
    expect(checkSchema('handout', { kitchenPicture: { text: 7, facts: ['fact-1'] } }).map((x) => x.pointer)).toContain('/kitchenPicture/text')
  })
})

describe('a term is marked where it is first defined, once (notes-term-repeated)', () => {
  test('the same term marked in two notes of a lecture is refused at the second', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => {
      d.notes.coldOpen.text = 'A ==term:vector== is a list.'
      d.notes.theCatch.text = 'A ==term:Vector==  again, and a ==term:matrix==.'
    })
    expect(validatePackage(root)).toEqual([
      { rule: 'notes-term-repeated', file: LECTURE, pointer: '/notes/theCatch/text', message: expect.stringContaining('/notes/coldOpen/text') },
    ])
  })

  test('twice inside one note is refused too, and the cheat sheet is checked by itself', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.notes.coldOpen.text = 'A ==term:vector== is a list.'))
    editJson(root, HANDOUT, (d) => {
      d.kitchenPicture.text = 'A ==term:vector== and a ==term:vector==.'
    })
    expect(validatePackage(root)).toEqual([{ rule: 'notes-term-repeated', file: HANDOUT, pointer: '/kitchenPicture/text', message: expect.stringContaining('vector') }])
  })

  test('other marks may repeat', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.notes.coldOpen.text = 'A ==kitchen:slice== and a ==kitchen:slice==, ==careful:mind it== and ==careful:mind it==.'))
    expect(validatePackage(root)).toEqual([])
  })
})

describe('a beat keeps at most one takeaway (notes-takeaway)', () => {
  test('two in one note', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.notes.theTrick.text = '==takeaway:One.== ==takeaway:Two.=='))
    expect(validatePackage(root)).toEqual([{ rule: 'notes-takeaway', file: LECTURE, pointer: '/notes/theTrick/text', message: expect.any(String) }])
  })

  test('two across the steps and the worked example of one beat, refused at the second', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => {
      d.notes.whatThisReallyIs.steps[0].text = '==takeaway:One.=='
      d.notes.whatThisReallyIs.workedExample.answer = '==takeaway:Two.=='
    })
    expect(validatePackage(root)).toEqual([
      { rule: 'notes-takeaway', file: LECTURE, pointer: '/notes/whatThisReallyIs/workedExample/answer', message: expect.stringContaining('/notes/whatThisReallyIs/steps/0/text') },
    ])
  })

  test('two across the steps of one cheat sheet block', () => {
    const root = copyExample()
    editJson(root, HANDOUT, (d) => {
      d.mechanism.steps = [
        { text: '==takeaway:One.==', facts: ['fact-1'] },
        { text: '==takeaway:Two.==', facts: ['fact-1'] },
      ]
    })
    expect(validatePackage(root)).toEqual([{ rule: 'notes-takeaway', file: HANDOUT, pointer: '/mechanism/steps/1/text', message: expect.any(String) }])
  })

  test('one in each beat and one in each block is fine', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => {
      d.notes.coldOpen.text = '==takeaway:One.=='
      d.notes.theTrick.text = '==takeaway:Two.=='
      d.notes.whatThisReallyIs.steps[0].text = '==takeaway:Three.=='
      d.notes.theCatch.text = '==takeaway:Four.=='
    })
    editJson(root, HANDOUT, (d) => {
      d.kitchenPicture.text = '==takeaway:One.=='
      d.theCatch.text = '==takeaway:Two.=='
    })
    expect(validatePackage(root)).toEqual([])
  })
})

// The floor is 1,500 characters of notes text in a file: below it a text may
// be plain, at or above it a lecture needs a mark and a list or quote, and a
// cheat sheet a mark. The copy is validated as one course under a slug the
// exemption does not hold, so every other course is checked.
describe('long notes are formatted (notes-unformatted)', () => {
  const EP1_LECTURE = 'episodes/episode-1/lecture.json'
  const EP1_HANDOUT = 'episodes/episode-1/handout.json'
  // Plain sentences, exactly n characters, ending on a visible one. A text
  // needs one visible character, so fewer than one is a broken test.
  const filler = (n: number) => {
    if (n < 1) throw new Error(`filler asked for ${n} characters`)
    let s = 'Dough'
    while (s.length < n) s += ' rests'
    return s.slice(0, n).trimEnd().padEnd(n, '.')
  }
  // Every notes text of a lecture, and of a cheat sheet, as the validator joins them.
  const lectureTexts = (n: any): string[] => [
    n.coldOpen.text,
    n.theTrick.text,
    ...n.whatThisReallyIs.steps.map((s: any) => s.text),
    n.whatThisReallyIs.workedExample.problem,
    ...n.whatThisReallyIs.workedExample.steps.map((s: any) => s.text),
    n.whatThisReallyIs.workedExample.answer,
    n.theCatch.text,
    n.next.text,
  ]
  const handoutTexts = (d: any): string[] => [d.kitchenPicture.text, ...d.mechanism.steps.map((s: any) => s.text), d.theCatch.text]
  const codePoints = (texts: string[]) => texts.reduce((sum, t) => sum + [...t].length, 0)
  const read = (dir: string, rel: string): any => JSON.parse(readFileSync(join(dir, rel), 'utf8'))
  // A copy of the example under slug, with the lecture's notes and the cheat sheet edited.
  const course = (slug: string, notes: (n: any) => void = () => {}, handout: (d: any) => void = () => {}) => {
    const root = copyExample()
    editJson(root, `${COURSE}/course.json`, (d) => (d.slug = slug))
    editJson(root, `${EP1}/lecture.json`, (d) => notes(d.notes))
    editJson(root, `${EP1}/handout.json`, handout)
    return join(root, COURSE)
  }
  const plainLecture = (n: any) => (n.coldOpen.text = filler(2000))
  const withTrick = (text: string) => (n: any) => {
    plainLecture(n)
    n.theTrick.text = text
  }
  const BOTH = 'no mark and no list or quote'
  // The exact refusals, the length read back from the copy.
  const message = (length: number, missing: string, needs: string) => `the notes text runs to ${length} characters with ${missing}: from 1500 characters it needs ${needs}`
  const refusedLecture = (dir: string, missing: string, file = EP1_LECTURE) => [
    { rule: 'notes-unformatted', file, pointer: '/notes', message: message(codePoints(lectureTexts(read(dir, file).notes)), missing, 'at least one mark and one bullet list, numbered list or block quote') },
  ]
  const refusedHandout = (dir: string, file = EP1_HANDOUT) => [
    { rule: 'notes-unformatted', file, pointer: '', message: message(codePoints(handoutTexts(read(dir, file))), 'no mark', 'at least one mark') },
  ]

  test('the copy is valid as it stands under a checked slug', () => {
    expect(validatePackage(course('checked-course'))).toEqual([])
  })

  // Every case below edits one field and counts on the rest being plain and
  // short. Measured 2026-12-17: lecture notes 279 and 235 characters,
  // cheat sheet texts 61 and 61, episodes 1 and 2.
  test.each(['episode-1', 'episode-2'])('the untouched example %s holds plain, short notes', (ep) => {
    const at = join(EXAMPLE, COURSE, 'episodes', ep)
    const groups = [lectureTexts(read(at, 'lecture.json').notes), handoutTexts(read(at, 'handout.json'))]
    for (const texts of groups) {
      for (const text of texts) {
        const { blocks, problems } = parseNotes(text)
        expect({ text, kinds: blocks.map((b) => b.kind), marks: marksOf(blocks), problems }).toEqual({ text, kinds: ['paragraph'], marks: [], problems: [] })
      }
      expect(codePoints(texts)).toBeLessThan(500)
    }
  })

  test.each([
    { name: 'a plain 2,000 character lecture', notes: plainLecture, missing: BOTH },
    { name: 'a lecture with a list and no mark', notes: withTrick('Two cases:\n- one oven\n- two ovens'), missing: 'no mark' },
    { name: 'a lecture with a mark and no list or quote', notes: withTrick('The ==kitchen:oven== runs hot.'), missing: 'no list or quote' },
    { name: 'a lecture with bold, inline code and a mark, and no list', notes: withTrick('The **oven** runs at `250` and ==kitchen:hot==.'), missing: 'no list or quote' },
    { name: 'a lecture with a list, bold and inline code, and no mark', notes: withTrick('The **oven** runs at `250`:\n- top rack\n- bottom rack'), missing: 'no mark' },
    { name: 'a lecture with a list and a mark only inside inline code', notes: withTrick('Compare `a == b` and `==kitchen:oven==`:\n- top rack\n- bottom rack'), missing: 'no mark' },
    { name: 'a lecture with a numbered list and no mark', notes: withTrick('Steps:\n1. slice\n2. serve'), missing: 'no mark' },
    { name: 'a lecture with a quote and no mark', notes: withTrick('> The oven runs hot.'), missing: 'no mark' },
    { name: 'a lecture with a mark, and a list and a quote only inside inline code', notes: withTrick('The ==kitchen:oven== shows `- item` and `> quote` and `1. step`.'), missing: 'no list or quote' },
  ])('refused: $name', ({ notes, missing }) => {
    const dir = course('checked-course', notes)
    expect(validatePackage(dir)).toEqual(refusedLecture(dir, missing))
  })

  test('refused: a mark with an unknown name is no mark', () => {
    const dir = course('checked-course', withTrick('The ==sauce:tomato== tray:\n- top rack\n- bottom rack'))
    expect(validatePackage(dir)).toEqual([
      { rule: 'notes-unknown-mark', file: EP1_LECTURE, pointer: '/notes/theTrick/text', message: expect.any(String) },
      ...refusedLecture(dir, 'no mark'),
    ])
  })

  // A line that opens a quote and holds nothing draws no quote: the parser
  // says so, and a search of the raw lines would not.
  test('refused: a mark and an empty quote line is no quote', () => {
    const dir = course('checked-course', withTrick('The ==kitchen:oven== runs hot.\n> \nIt cools.'))
    expect(validatePackage(dir)).toEqual([
      { rule: 'notes-empty', file: EP1_LECTURE, pointer: '/notes/theTrick/text', message: expect.any(String) },
      ...refusedLecture(dir, 'no list or quote'),
    ])
  })

  test.each([
    { name: 'a list and a mark', text: 'The ==kitchen:oven== has two racks:\n- top\n- bottom' },
    { name: 'a numbered list and a mark', text: 'Steps:\n1. ==kitchen:Proof== the dough\n2. Bake it' },
    { name: 'a quote and a mark', text: '> The ==kitchen:oven== runs hot.' },
    { name: 'a list whose item holds the only mark', text: 'Two racks:\n- the ==kitchen:top== rack\n- the bottom rack' },
  ])('accepted: a plain 2,000 character lecture with $name', ({ text }) => {
    expect(validatePackage(course('checked-course', withTrick(text)))).toEqual([])
  })

  test('accepted: a lecture whose only list is in a later text of its beat, the worked example steps', () => {
    const notes = (n: any) => {
      withTrick('The ==kitchen:oven== runs hot.')(n)
      n.whatThisReallyIs.workedExample.steps[1].text = 'Two moves:\n1. slice\n2. serve'
    }
    expect(validatePackage(course('checked-course', notes))).toEqual([])
  })

  test('accepted: a lecture whose only mark is in a later beat, the catch', () => {
    const notes = (n: any) => {
      withTrick('Two racks:\n- top\n- bottom')(n)
      n.theCatch.text = 'The ==careful:oven== runs hot.'
    }
    expect(validatePackage(course('checked-course', notes))).toEqual([])
  })

  // Fill the cold open so the lecture's notes total exactly `total` characters, the last `tail` of them given.
  const fill = (total: number, tail = '') => (n: any) => {
    n.coldOpen.text = 'x'
    const rest = codePoints(lectureTexts(n)) - 1
    n.coldOpen.text = filler(total - rest - [...tail].length) + tail
  }

  test('the floor is 1,500 characters: one under passes, at the floor is refused', () => {
    expect(validatePackage(course('checked-course', fill(1499)))).toEqual([])
    const at = course('checked-course', fill(1500))
    expect(validatePackage(at)).toEqual(refusedLecture(at, BOTH))
  })

  // An e and a combining acute accent: two code points, one grapheme, one
  // after NFC. Ten of them put the code points at the floor and the
  // graphemes and the NFC form ten under it.
  test('characters are code points, not graphemes or NFC: 1,500 of them, 1,490 after either, are refused', () => {
    const dir = course('checked-course', fill(1500, ' ' + 'e\u0301'.repeat(10)))
    const text = lectureTexts(read(dir, EP1_LECTURE).notes).join('')
    const graphemes = [...new Intl.Segmenter().segment(text)].length
    expect([codePoints([text]), graphemes, [...text.normalize('NFC')].length]).toEqual([1500, 1490, 1490])
    expect(validatePackage(dir)).toEqual(refusedLecture(dir, BOTH))
  })

  test('characters are code points: 1,499 of them, 1,509 UTF-16 units, pass', () => {
    const dir = course('checked-course', fill(1499, ' ' + '\u{1F355}'.repeat(10)))
    const texts = lectureTexts(read(dir, EP1_LECTURE).notes)
    expect([codePoints(texts), texts.join('').length]).toEqual([1499, 1509])
    expect(validatePackage(dir)).toEqual([])
  })

  test('a stub lecture under the floor may be plain', () => {
    expect(validatePackage(course('checked-course', (n) => (n.coldOpen.text = filler(500))))).toEqual([])
  })

  test('a plain cheat sheet over the floor is refused, once, at the whole file', () => {
    const dir = course('checked-course', undefined, (d) => (d.kitchenPicture.text = filler(1600)))
    expect(validatePackage(dir)).toEqual(refusedHandout(dir))
  })

  // Fill the kitchen picture so the cheat sheet's texts total exactly `total` characters.
  const fillHandout = (total: number) => (d: any) => {
    d.kitchenPicture.text = 'x'
    d.kitchenPicture.text = filler(total - (codePoints(handoutTexts(d)) - 1))
  }

  test('the cheat sheet floor is 1,500 characters over all its blocks: one under passes, at the floor is refused', () => {
    expect(validatePackage(course('checked-course', undefined, fillHandout(1499)))).toEqual([])
    const at = course('checked-course', undefined, fillHandout(1500))
    expect(codePoints(handoutTexts(read(at, EP1_HANDOUT)))).toBe(1500)
    expect(validatePackage(at)).toEqual(refusedHandout(at))
  })

  test('a cheat sheet whose only mark is in its second mechanism step passes', () => {
    const handout = (d: any) => {
      d.kitchenPicture.text = filler(1600)
      d.mechanism.steps.push({ text: 'The ==kitchen:oven== runs hot.', facts: ['fact-1'] })
    }
    expect(validatePackage(course('checked-course', undefined, handout))).toEqual([])
  })

  test('a cheat sheet over the floor with one mark and no list passes', () => {
    const handout = (d: any) => (d.kitchenPicture.text = `${filler(1600)} The ==kitchen:oven== runs hot.`)
    expect(validatePackage(course('checked-course', undefined, handout))).toEqual([])
  })

  // No one block reaches the floor; the three together do.
  const split = (catchText: string) => (d: any) => {
    d.kitchenPicture.text = filler(600)
    d.mechanism.steps[0].text = filler(600)
    d.theCatch.text = catchText
  }

  test('a cheat sheet over the floor only across its three blocks, with no mark, is refused', () => {
    const dir = course('checked-course', undefined, split(filler(400)))
    expect(handoutTexts(read(dir, EP1_HANDOUT)).every((t) => t.length < 1500)).toBe(true)
    expect(validatePackage(dir)).toEqual(refusedHandout(dir))
  })

  test('a cheat sheet over the floor across its blocks, whose only mark is in the catch, passes', () => {
    expect(validatePackage(course('checked-course', undefined, split(`${filler(400)} The ==kitchen:oven== runs hot.`)))).toEqual([])
  })

  test('a cheat sheet over the floor with a bullet list and a quote but no mark is refused', () => {
    const handout = (d: any) => {
      d.kitchenPicture.text = filler(1600)
      d.theCatch.text = 'Two racks:\n- top\n- bottom\n\n> The oven runs hot.'
    }
    const dir = course('checked-course', undefined, handout)
    expect(validatePackage(dir)).toEqual(refusedHandout(dir))
  })

  test('every episode is checked: episode 1 formatted, episode 2 plain, refused at episode 2 alone', () => {
    const handout = (d: any) => (d.kitchenPicture.text = `${filler(1600)} The ==kitchen:oven== runs hot.`)
    const dir = course('checked-course', withTrick('The ==kitchen:oven== has two racks:\n- top\n- bottom'), handout)
    const root = join(dir, '..')
    editJson(root, `${EP2}/lecture.json`, (d) => plainLecture(d.notes))
    editJson(root, `${EP2}/handout.json`, (d) => (d.kitchenPicture.text = filler(1600)))
    expect(validatePackage(dir)).toEqual([
      ...refusedLecture(dir, BOTH, 'episodes/episode-2/lecture.json'),
      ...refusedHandout(dir, 'episodes/episode-2/handout.json'),
    ])
  })

  test('every episode is checked: episode 1 plain, episode 2 formatted, refused at episode 1 alone', () => {
    const dir = course('checked-course', plainLecture, (d: any) => (d.kitchenPicture.text = filler(1600)))
    const root = join(dir, '..')
    editJson(root, `${EP2}/lecture.json`, (d) => withTrick('The ==kitchen:oven== has two racks:\n- top\n- bottom')(d.notes))
    editJson(root, `${EP2}/handout.json`, (d) => (d.kitchenPicture.text = `${filler(1600)} The ==kitchen:oven== runs hot.`))
    expect(validatePackage(dir)).toEqual([...refusedLecture(dir, BOTH), ...refusedHandout(dir)])
  })

  test.each(['sample', 'example-course'])('the fixture course %s is exempt', (slug) => {
    const handout = (d: any) => (d.kitchenPicture.text = filler(1600))
    expect(validatePackage(course(slug, plainLecture, handout))).toEqual([])
  })
})

describe('text outside the notes stays plain (plain-prose)', () => {
  test.each([
    { name: 'bold', text: 'A **bold** scene.' },
    { name: 'a mark', text: 'A ==term:vector== scene.' },
    { name: 'inline code', text: 'A `code` scene.' },
    { name: 'a bullet list', text: 'Scene:\n- one\n- two' },
    { name: 'a numbered list', text: '1. one\n2. two' },
    { name: 'a block quote', text: '> said the cook' },
  ])('a story scene with $name', (c) => {
    expect(isPlain(c.text)).toBe(false)
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.story.theTrick[0].text = c.text))
    expect(validatePackage(root)).toEqual([{ rule: 'plain-prose', file: LECTURE, pointer: '/story/theTrick/0/text', message: expect.stringContaining(c.name) }])
  })

  // Cards stay plain on the page, and the validator leaves them alone: real cards hold signs that read as markup,
  // such as "In Python, ** means to the power. Why does 0.1 ** 400 print 0.0?", and are shown as written.
  test('a card is not checked', () => {
    const root = copyExample()
    editJson(root, DECK, (d) => {
      d.cards[0].front = 'In Python, ** means to the power. Why does 0.1 ** 400 print 0.0?'
      d.cards[0].back = '0. Two vectors at a right angle.'
    })
    expect(validatePackage(root)).toEqual([])
  })

  test('the summary of a lecture', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.summary = 'A **bold** summary.'))
    expect(validatePackage(root)).toEqual([{ rule: 'plain-prose', file: LECTURE, pointer: '/summary', message: expect.any(String) }])
  })

  test('plain text may hold what the notes subset would refuse: it is shown as written', () => {
    for (const text of ["struct.pack('<e', 65520.0) raises.", 'When a == b, 3 * 4 and v_1.', 'Two lines.\n\nOf a scene.', '-5 and 0.5 and >3']) expect(isPlain(text), text).toBe(true)
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.story.theTrick[0].text = "struct.pack('<e', 65520.0) raises, when a == b."))
    expect(validatePackage(root)).toEqual([])
  })
})

// The fixture the web draws and the browser tests scan: the sample course's episode 3 (docs/specs/episode-pages.md,
// "Notes text"). It keeps every construct, in the lecture and on the cheat sheet, so a construct cannot lose its test.
describe('the sample course keeps every construct of the subset in episode 3', () => {
  const EP3 = join(import.meta.dirname, '..', '..', '..', 'courses', 'sample', 'episodes', 'episode-3')
  const strings = (node: unknown, key: string, out: string[] = []): string[] => {
    if (Array.isArray(node)) node.forEach((n) => strings(n, key, out))
    else if (typeof node === 'object' && node !== null) for (const [k, v] of Object.entries(node)) typeof v === 'string' ? ['text', 'problem', 'answer'].includes(k) && out.push(v) : strings(v, k, out)
    return out
  }
  const kinds = (texts: string[]): Set<string> => {
    const seen = new Set<string>()
    const walk = (nodes: Inline[]) => {
      for (const n of nodes) {
        seen.add(n.kind === 'mark' ? `mark:${n.name}` : n.kind)
        if (n.kind === 'mark' || n.kind === 'bold') walk(n.children)
      }
    }
    for (const text of texts) {
      for (const b of blocks(text)) {
        seen.add(b.kind)
        if (b.kind === 'paragraph') walk(b.inlines)
        else (b.kind === 'quote' ? b.paragraphs : b.items).forEach(walk)
      }
    }
    return seen
  }
  const ALL = ['paragraph', 'bullets', 'numbers', 'quote', 'text', 'bold', 'code', ...MARKS.map((m) => `mark:${m.name}`)]

  test.each([
    { file: 'lecture.json', at: (d: any) => d.notes },
    { file: 'handout.json', at: (d: any) => d },
  ])('$file', (c) => {
    const texts = strings(c.at(JSON.parse(readFileSync(join(EP3, c.file), 'utf8'))), '')
    expect([...kinds(texts)].sort()).toEqual([...ALL].sort())
  })

  test('its lecture also holds the signs that stay literal', () => {
    const text = strings(JSON.parse(readFileSync(join(EP3, 'lecture.json'), 'utf8')).notes, '').join(' ')
    for (const sign of ['v_1', '3 * 4', '[|V| x d]', 'x < 5']) expect(text).toContain(sign)
  })
})


describe('takeawaysOf lists the lines to keep of a lecture', () => {
  const SAMPLE = join(import.meta.dirname, '..', '..', '..', 'courses', 'sample', 'episodes')

  test('lists every takeaway in beat order, the worked example included', () => {
    const notes: Lecture['notes'] = {
      coldOpen: { text: '==careful:Mind the gap.==', facts: ['fact-1'] },
      theTrick: { text: '**==takeaway:keep `a . b` in mind.==**', facts: ['fact-1'] },
      whatThisReallyIs: {
        steps: [
          { text: 'First step with no takeaway.', facts: ['fact-1'] },
          { text: 'Two moves:\n- one thing\n- ==takeaway:the bullet line.==', facts: ['fact-1'] },
        ],
        workedExample: {
          problem: 'A plain problem.',
          steps: [{ text: 'One worked step.', facts: ['fact-1'] }],
          answer: 'So **7**. ==takeaway:the answer line.==',
        },
      },
      formulaBesideCode: { formula: { tex: 'a \\cdot b' }, code: { language: 'python', source: 'a @ b' }, facts: ['fact-1'] },
      theCatch: { text: 'Catch with no takeaway.', facts: ['fact-1'] },
      next: { text: '==takeaway:the next line.==' },
    }
    const listed = takeawaysOf(notes)
    expect(listed.map((t) => t.beat)).toEqual(['theTrick', 'whatThisReallyIs', 'whatThisReallyIs', 'next'])
    expect(listed.map((t) => t.text)).toEqual(['keep a . b in mind.', 'the bullet line.', 'the answer line.', 'the next line.'])
    expect(listed[0]!.inlines.some((n) => n.kind === 'code' && n.text === 'a . b')).toBe(true)
  })

  test('gives the two of sample episode 3 and none for sample episode 1', () => {
    const readNotes = (ep: string): Lecture['notes'] => JSON.parse(readFileSync(join(SAMPLE, ep, 'lecture.json'), 'utf8')).notes
    expect(takeawaysOf(readNotes('episode-3')).map((t) => t.beat)).toEqual(['theTrick', 'whatThisReallyIs'])
    expect(takeawaysOf(readNotes('episode-1'))).toEqual([])
  })
})

// The web loads this parser in a browser, so it may import nothing: not node:fs, as the index does, nor anything else.
test('the parser imports nothing', () => {
  const source = readFileSync(join(import.meta.dirname, '..', 'src', 'notes.ts'), 'utf8')
  expect(source).not.toMatch(/^\s*(import|export)\b[^\n]*\bfrom\b|\brequire\(|\bimport\(/m)
})

describe('the edges the reviews found', () => {
  test('two power signs are not bold: a ** opens only before a visible character, and closes only after one', () => {
    const parsed = parseNotes('So 2 ** 3 and 4 ** 5.')
    expect(parsed.blocks).toEqual([p(t('So 2 ** 3 and 4 ** 5.'))])
    expect(markupIn('In Python, ** means to the power. Why does 0.1 ** 400 print 0.0?')).toBeUndefined()
  })

  test('a link is reported once, whatever follows its bracket', () => {
    expect(rules('See [a]( https://example.com) now.')).toEqual(['notes-link'])
    expect(rules('See ![a]( https://example.com) now.')).toEqual(['notes-image'])
    expect(rules('See <https://example.com> now.')).toEqual(['notes-autolink'])
    expect(rules('See [a [b](c) now.')).toEqual(['notes-link'])
  })

  test('an empty item does not break the count of a numbered list, and leaves no empty list behind', () => {
    expect(rules('1. one\n2. \n3. three')).toEqual(['notes-empty'])
    expect(parseNotes('- \n\nText.').blocks).toEqual([p(t('Text.'))])
    expect(parseNotes('>\n\nText.').blocks).toEqual([p(t('Text.'))])
  })

  test('a bullet may hold a bar, and is not a table', () => {
    expect(blocks('- |\n- | x |')).toEqual([{ kind: 'bullets', items: [[t('|')], [t('| x |')]] }])
  })

  test('a mark may close on a line of its own', () => {
    expect(blocks('==takeaway:Keep\nthis\n==')).toEqual([p({ kind: 'mark', name: 'takeaway', children: [t('Keep this ')] })])
  })

  test('a mark in a mark is reported once for each inner mark, with no other complaint, and none is drawn', () => {
    for (const [text, inner] of [
      ['==takeaway:keep ==term:this== line==', 1],
      ['==takeaway:a ==term:b== and ==kitchen:c====', 2],
      ['x ==takeaway:a ==term:b== and ==kitchen:c== d== y', 2],
    ] as const) {
      const parsed = parseNotes(text)
      expect(parsed.problems.map((x) => x.rule), text).toEqual(Array(inner).fill('notes-nested-mark'))
      expect(parsed.blocks, text).toEqual([p(t(text))])
    }
  })

  test('a mark may be followed at once by a letter and a colon: only a mark name opens a mark inside a mark', () => {
    expect(blocks('==kitchen:slice==s: one, two')).toEqual([p({ kind: 'mark', name: 'kitchen', children: [t('slice')] }, t('s: one, two'))])
  })

  test('x**2 + y**2 is not bold', () => {
    const parsed = parseNotes('So x**2 + y**2 is 1.')
    expect(parsed.blocks).toEqual([p(t('So x**2 + y**2 is 1.'))])
    expect(blocks('So `x**2 + y**2` is 1.')).toHaveLength(1)
  })

  test('bold italic is refused whole, with no stray asterisk drawn', () => {
    for (const text of ['A ***word*** here.', 'A ***word** here.', 'A **word*** here.']) expect(parseNotes(text).blocks, text).toEqual([p(t(text))])
  })

  test('an unclosed backtick does not hide what follows it', () => {
    expect(rules('A ` tick, then <b>this</b> and [a](b).')).toEqual(['notes-unclosed', 'notes-html', 'notes-html', 'notes-link'])
    expect(markupIn('A ` tick, then **bold**.')).toBe('bold')
  })

  test('nothing inside a refused autolink is read as markup', () => {
    const text = 'See <https://example.com/**foo**> now.'
    const parsed = parseNotes(text)
    expect(parsed.problems.map((x) => x.rule)).toEqual(['notes-autolink'])
    expect(parsed.blocks).toEqual([p(t(text))])
  })

  test('empty code is markup too, so plain text may not hold it; a row of stars is not', () => {
    expect(markupIn('An `` here.')).toBe('inline code')
    for (const stars of ['***', '****', '*****']) expect(markupIn(`The review said ${stars}.`), stars).toBeUndefined()
  })

  test('a run of asterisks gets one clear message, and two bolds that touch get their own', () => {
    for (const stars of ['***', '****', '*****']) expect(parseNotes(`The review said ${stars}.`).problems, stars).toEqual([{ rule: 'notes-emphasis', message: expect.stringContaining('asterisks together') }])
    expect(parseNotes('So **a****b** here.').problems[0]).toEqual({ rule: 'notes-emphasis', message: expect.stringContaining('two bolds touch') })
  })

  test('inside a mark an unknown name opens a mark too, when it follows a space: the outer mark is not closed by it', () => {
    for (const text of ['==careful:Do not write ==yellow:foo== here==', '==careful:Do not write ==Term:foo== here==']) {
      const parsed = parseNotes(text)
      expect(parsed.problems.map((x) => x.rule), text).toEqual(['notes-unknown-mark'])
      expect(parsed.blocks, text).toEqual([p(t(text))])
    }
    expect(rules('==careful:Do not write ==yellow:foo')).toEqual(['notes-unknown-mark', 'notes-unclosed'])
  })

  test('a power sign beside a bracket is not bold', () => {
    for (const text of ['So (x + 1)**2 + (y + 1)**2 is 1.', 'So v[i]**2 + v[j]**2 is 1.', 'So a**(n) + b**(m) is 1.']) expect(parseNotes(text).blocks, text).toEqual([p(t(text))])
    // Bold still closes before a bracket, and opens after one with a space between.
    expect(blocks('The **dot product**(a, b) and (see) **this**.').map((b) => b.kind)).toEqual(['paragraph'])
  })

  test('a mark left open inside bold is reported, and the bold still closes', () => {
    const parsed = parseNotes('So **a ==term:b** here.')
    expect(parsed.problems.map((x) => x.rule)).toEqual(['notes-unclosed'])
    expect(parsed.blocks).toEqual([p(t('So '), { kind: 'bold', children: [t('a ==term:b')] }, t(' here.'))])
  })

  test('nothing inside the address of a refused link, or of a bare address, is read as markup', () => {
    for (const [text, rule] of [
      ['See [a](http://example.com/**b**/==term:c==) now.', 'notes-link'],
      ['See ![a](pic.png?x=**b**) now.', 'notes-image'],
      ['See http://example.com/**b**/`c` now.', 'notes-autolink'],
      ['See http://example.com/www.foo now.', 'notes-autolink'],
    ] as const) {
      const parsed = parseNotes(text)
      expect(parsed.problems.map((x) => x.rule), text).toEqual([rule])
      expect(parsed.blocks, text).toEqual([p(t(text))])
    }
    expect(blocks('See [a] (b) and **c**.')).toHaveLength(1)
    expect(rules('See [a](http://example.com/x) and [b](www.example.com) now.')).toEqual(['notes-link', 'notes-link'])
  })

  test('inside a mark any name opens a mark, whatever comes before it, and the outer mark is not closed by it', () => {
    for (const text of ['==careful:==yellow:foo====', '==careful:==Term:foo====', '==careful:**==yellow:foo==**==', `==careful:a==${'x'.repeat(60)}:word== b==`]) {
      const parsed = parseNotes(text)
      expect(parsed.problems.map((x) => x.rule), text).toEqual(['notes-unknown-mark'])
      // No mark is drawn; the bold inside the third is well formed, so it still is.
      expect(marksOf(parsed.blocks), text).toEqual([])
      if (!text.includes('**')) expect(parsed.blocks, text).toEqual([p(t(text))])
    }
    expect(parseNotes('==careful:**==yellow:foo==**==').blocks).toEqual([p(t('==careful:'), { kind: 'bold', children: [t('==yellow:foo==')] }, t('=='))])
    // A word and a colon after the closing sign are text when a space follows the colon.
    expect(rules('==kitchen:slice==s: one, two')).toEqual([])
    expect(rules('==kitchen:slice==Note: one')).toEqual([])
  })

  test('an address with no closing bracket is skipped to its first space, and a later address is still reported', () => {
    const open = 'See [docs](https://example.com/**bold** and more.'
    expect(parseNotes(open).problems.map((x) => x.rule)).toEqual(['notes-link'])
    expect(parseNotes(open).blocks).toEqual([p(t(open))])
    expect(rules('See [docs](https://example.com and https://other.example.com now.')).toEqual(['notes-link', 'notes-autolink'])
    expect(rules('See [docs](a) and https://other.example.com now.')).toEqual(['notes-link', 'notes-autolink'])
    expect(rules('See [docs](a b) **bold**.')).toEqual(['notes-link'])
    expect(markupIn('See [docs](a b) **bold**.')).toBe('bold')
  })

  test('an address does not swallow the sign that closes bold or a mark around it', () => {
    expect(rules('**See http://example.com**')).toEqual(['notes-autolink'])
    expect(rules('**See http://example.com**.')).toEqual(['notes-autolink'])
    expect(rules('A ==term:http://example.com== here.')).toEqual(['notes-autolink'])
    expect(parseNotes('**See http://example.com**').blocks).toEqual([p({ kind: 'bold', children: [t('See http://example.com')] })])
  })

  test('a list item is read like any other line: it holds text only, and a bar is still text', () => {
    expect(parseNotes('- - flour').blocks).toEqual([{ kind: 'bullets', items: [[t('- flour')]] }])
    expect(parseNotes('- # **x**').blocks).toEqual([{ kind: 'bullets', items: [[t('# **x**')]] }])
    expect(blocks('- |\n- | x |\n- -5 degrees\n- 0.5 cups\n- x > y')).toHaveLength(1)
    expect(markupIn('- # **x**')).toBe('a bullet list')
    expect(inlineMarkupIn('- # **x**')).toBe('bold')
  })

  test('a line may end the Windows way, or with a lone carriage return', () => {
    expect(blocks('First\r\nline.\r\n\r\n- one\r\n- two')).toEqual([p(t('First line.')), { kind: 'bullets', items: [[t('one')], [t('two')]] }])
    expect(blocks('First\rline.\r\r- one\r- two')).toEqual([p(t('First line.')), { kind: 'bullets', items: [[t('one')], [t('two')]] }])
    expect(rules('Text.\r\r# Title')).toEqual(['notes-heading'])
  })

  test('markup inside a refused line is still markup: plain text may not hide it there', () => {
    for (const text of ['    **Speaker:** hello', '* **Important** cue', '> - **Cook:** yes', '# **x**', '>> **x**', '~~~ **x**', '1) **x**']) {
      expect(markupIn(text), text).toBeDefined()
      expect(inlineMarkupIn(text), text).toBe('bold')
    }
    expect(inlineMarkupIn('# A `code` title')).toBe('inline code')
    expect(inlineMarkupIn('    a ==term:mark==')).toBe('a mark')
    expect(inlineMarkupIn('# Title, 2 * 3 and a == b')).toBeUndefined()
    // The notes parser itself reports such a line once, under its own rule, and no more.
    expect(rules('# **x** and ==yellow:y==')).toEqual(['notes-heading'])
  })

  test('an empty mark and an empty quote are markup, so plain text may not hold them', () => {
    expect(markupIn('An ==term:== here.')).toBe('a mark')
    expect(markupIn('>\n\nText.')).toBe('a block quote')
    expect(markupIn('- \n\nText.')).toBe('a bullet list')
    expect(isPlain('When a == b.')).toBe(true)
  })

  test('inline markup alone can be asked for: a line that starts with a dash is not markup there', () => {
    expect(inlineMarkupIn('- Hello, said the cook.')).toBeUndefined()
    expect(inlineMarkupIn('> and then')).toBeUndefined()
    expect(inlineMarkupIn('A **bold** word.')).toBe('bold')
    expect(inlineMarkupIn('A ==term:word== here.')).toBe('a mark')
    expect(inlineMarkupIn('A `code` word.')).toBe('inline code')
  })
})

// The parser reads text an author typed, and the app runs it on every note it draws: it must never throw, and its
// work must grow with the length of the text, not with its square.
describe('the parser never throws and stays linear', () => {
  test('ten thousand marks opened inside each other are reported, not recursed into', () => {
    const parsed = parseNotes('==term:'.repeat(10_000))
    expect(parsed.problems.filter((x) => x.rule === 'notes-nested-mark')).toHaveLength(9_999)
    expect(parsed.problems.at(-1)!.rule).toBe('notes-unclosed')
    expect(parsed.blocks).toEqual([p(t('==term:'.repeat(10_000)))])
  })

  // Counted, not timed: the search for the bracket that would close a link is made once and kept, however many
  // brackets open before it. Searched afresh at each, 100,000 of them cost ten thousand million steps.
  test('runs of brackets, links and backticks are not searched again and again', () => {
    const spy = vi.spyOn(String.prototype, 'indexOf')
    try {
      parseNotes('['.repeat(100_000))
      parseNotes('[a]('.repeat(25_000))
      parseNotes('` '.repeat(50_000))
      expect(spy.mock.calls.filter((call) => call[0] === ']').length).toBe(0)
      expect(spy.mock.calls.filter((call) => call[0] === ')').length).toBe(0)
      // A backtick that never closes is looked for once, not from every backtick after it.
      expect(spy.mock.calls.filter((call) => call[0] === '`').length).toBeLessThanOrEqual(50_001)
    } finally {
      spy.mockRestore()
    }
  })

  test.each([
    { name: 'open brackets', unit: '[' },
    { name: 'image openers', unit: '![' },
    { name: 'links never closed', unit: '[a](' },
    { name: 'mark openers', unit: '==term:' },
    { name: 'mark closers', unit: '== ' },
    { name: 'bold signs', unit: '**a' },
    { name: 'bold inside marks never closed', unit: '==term:**a' },
    { name: 'asterisks', unit: '*a ' },
    { name: 'backticks', unit: '` ' },
    { name: 'lone backticks', unit: '`' },
    { name: 'closing brackets', unit: ']' },
    { name: 'nested brackets', unit: '[[]' },
    { name: 'runs of asterisks', unit: '*** ' },
    { name: 'refused lines', unit: '# **a** `b`\n' },
    { name: 'carriage returns', unit: 'a\r' },
    { name: 'addresses with markup', unit: 'http://a/**b** ' },
    { name: 'addresses that end in signs', unit: 'http://a**.,;** ' },
    { name: 'long mark names', unit: `==${'x'.repeat(50)}:` },
    { name: 'one mark name with no end', unit: `==${'x'.repeat(99_998)}` },
    { name: 'equals signs before a long word', unit: `==${'x'.repeat(9)}` },
    { name: 'list items that hold markers', unit: '- - a\n' },
    { name: 'angle brackets', unit: '<a:' },
    { name: 'angle brackets and at signs', unit: '<a@' },
    { name: 'addresses', unit: 'http://a ' },
    { name: 'tildes', unit: '~~' },
    { name: 'quote lines', unit: '> a\n' },
    { name: 'bullet lines', unit: '- a\n' },
    { name: 'numbered lines', unit: '1. a\n' },
    { name: 'plain letters', unit: 'a' },
  ])('100,000 characters of $name parse in well under two seconds', (c) => {
    const text = c.unit.repeat(Math.ceil(100_000 / c.unit.length))
    const start = performance.now()
    expect(() => parseNotes(text)).not.toThrow()
    expect(performance.now() - start).toBeLessThan(2_000)
  })
})

describe('plain prose reaches the text beside the notes (plain-prose)', () => {
  const FIGURE = '/notes/whatThisReallyIs/steps/0/figure'
  test.each<{ name: string; pointer: string; set: (d: any) => void }>([
    { name: 'the alt text of a figure', pointer: `${FIGURE}/alt`, set: (d) => (d.notes.whatThisReallyIs.steps[0].figure.alt = 'A **bold** arrow.') },
    { name: 'the caption of a figure', pointer: `${FIGURE}/caption`, set: (d) => (d.notes.whatThisReallyIs.steps[0].figure.caption = 'A ==term:vector== plot.') },
    { name: 'the prompt of a question', pointer: '/practiceCheck/0/prompt', set: (d) => (d.practiceCheck[0].prompt = 'What is a ==term:vector==?') },
  ])('$name', (c) => {
    const root = copyExample()
    editJson(root, LECTURE, c.set)
    expect(validatePackage(root)).toEqual([{ rule: 'plain-prose', file: LECTURE, pointer: c.pointer, message: expect.any(String) }])
  })

  // One question of each kind that shows a list of words, and one that shows code.
  const QUESTIONS = (words: string) => [
    { id: 'q-a', kind: 'multiple-choice', prompt: 'Pick one.', fact: 'fact-1', choices: [words, 'Plain.'], answer: 0 },
    { id: 'q-b', kind: 'spot-the-mistake', prompt: 'Which line is wrong?', fact: 'fact-1', lines: ['Plain.', words], answer: 1 },
    { id: 'q-c', kind: 'order', prompt: 'Put these in order.', fact: 'fact-1', answer: ['Plain.', words] },
    { id: 'q-d', kind: 'predict-output', prompt: 'What does it print?', fact: 'fact-1', code: { language: 'python', source: 'print(2 ** 3)  # **not bold**\n' }, answer: '**8**' },
  ]

  test('each list of words a question shows: choices, lines and the steps to order', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.practiceCheck = QUESTIONS('A **bold** one.')))
    expect(validatePackage(root).map((e) => ({ rule: e.rule, pointer: e.pointer }))).toEqual(
      ['/practiceCheck/0/choices/0', '/practiceCheck/1/lines/1', '/practiceCheck/2/answer/1'].map((pointer) => ({ rule: 'plain-prose', pointer })),
    )
  })

  test('the code of a question and the output it asks for are not prose, and are left alone', () => {
    const root = copyExample()
    editJson(root, LECTURE, (d) => (d.practiceCheck = QUESTIONS('Plain too.')))
    expect(validatePackage(root)).toEqual([])
  })

  test('a figure on the cheat sheet and on a card is checked too', () => {
    const root = copyExample()
    const figure = { kind: 'still', file: 'example-figure.svg', alt: 'A `code` arrow.' }
    editJson(root, HANDOUT, (d) => (d.theCatch.figure = figure))
    editJson(root, DECK, (d) => (d.cards[0].figure = figure))
    expect(validatePackage(root)).toEqual([
      { rule: 'plain-prose', file: HANDOUT, pointer: '/theCatch/figure/alt', message: expect.stringContaining('inline code') },
      { rule: 'plain-prose', file: DECK, pointer: '/cards/0/figure/alt', message: expect.stringContaining('inline code') },
    ])
  })

  describe('the captions file', () => {
    const withCaptions = (vtt: string): string => {
      const root = copyExample()
      mkdirSync(join(root, EP1, 'video'), { recursive: true })
      writeFileSync(join(root, EP1, 'video', 'captions.vtt'), vtt)
      writeFileSync(join(root, EP1, 'video', 'poster.png'), 'png')
      editJson(root, LECTURE, (d) => (d.video = { file: 'sample/episode-1.mp4', captions: 'video/captions.vtt', poster: 'video/poster.png', durationSeconds: 60 }))
      return root
    }
    const cue = (line: string) => `WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\n${line}\n\n2\n00:00:02.000 --> 00:00:03.000\nPlain words.\n`

    test.each([
      { name: 'bold', line: 'A **bold** cue.' },
      { name: 'a mark', line: 'A ==term:vector== cue.' },
      { name: 'inline code', line: 'A `code` cue.' },
    ])('a cue with $name is refused, naming its line', (c) => {
      expect(validatePackage(withCaptions(cue(c.line)))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(new RegExp(`line 5 .*${c.name}`)) },
      ])
    })

    test('a cue that starts with a dash or a greater than sign, as a change of speaker does, is fine', () => {
      expect(validatePackage(withCaptions(cue('- Who is there?\n> the cook')))).toEqual([])
    })

    test('markup that runs over two lines of one cue is refused', () => {
      expect(validatePackage(withCaptions(cue('A **bold\nphrase** here.')))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 5 .*bold/) },
      ])
    })

    test('a comment, a style and a region are not cues, whatever they hold', () => {
      const vtt = `WEBVTT\n\nNOTE\nA **bold** note, and a ==term:mark==.\n\nNOTE\nfrom a --> b, in **bold**\nand \`more\`\n\nNOTE a \`one line\` note\n\nSTYLE\n::cue { color: **red** }\n\nREGION\nid:**a**\n\n${cue('Plain.').slice(8)}`
      expect(validatePackage(withCaptions(vtt))).toEqual([])
    })

    test('a line of cue text that holds an arrow is still read', () => {
      expect(validatePackage(withCaptions(cue('So a **bold** --> b.')))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 5 .*bold/) },
      ])
    })

    test('a cue with no name before its timing line, and one with settings after it, are read', () => {
      const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nA `code` cue.\n'
      expect(validatePackage(withCaptions(vtt))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 4 .*inline code/) },
      ])
    })

    // The validator reads cues as the app's reader does (apps/web/src/episode/vtt.ts), so what it checks is what
    // that reader gives, no more and no less.
    test('a timing line with no space beside its arrow makes a cue', () => {
      expect(validatePackage(withCaptions('WEBVTT\n\n00:01.000-->00:02.000\nA **bold** cue.\n'))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 4 .*bold/) },
      ])
    })

    test('a line of spaces does not end a cue: markup that runs across it is seen', () => {
      expect(validatePackage(withCaptions(cue('A **bold\n \nphrase** here.')))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 5 .*bold/) },
      ])
    })

    test.each(['>> **Cook:** yes', '# **Title** card', '    **Speaker:** hello', '* **Important** cue', '> - **Cook:** yes'])('markup in a cue that starts like a refused line is seen: %s', (line) => {
      expect(validatePackage(withCaptions(cue(line)))).toEqual([{ rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 5 .*bold/) }])
    })

    test('the header block is never a cue, even with a timing line as its second line', () => {
      expect(validatePackage(withCaptions('WEBVTT\n00:01.000 --> 00:02.000\nA **bold** line the reader does not give.\n\n1\n00:03.000 --> 00:04.000\nPlain.\n'))).toEqual([])
    })

    test('a block named NOTE with a timing line under the name is a cue to the app\'s reader, so it is read', () => {
      expect(validatePackage(withCaptions('WEBVTT\n\nNOTE\n00:01.000 --> 00:02.000\nA **bold** cue named NOTE.\n'))).toEqual([
        { rule: 'plain-prose', file: LECTURE, pointer: '/video/captions', message: expect.stringMatching(/line 5 .*bold/) },
      ])
    })

    test('a block whose first arrow line is not a timing line is no cue, even above a valid one', () => {
      expect(validatePackage(withCaptions('WEBVTT\n\na --> b\n00:01.000 --> 00:02.000\nA **bold** line.\n'))).toEqual([])
    })

    test('a block whose timing line is its third line is no cue', () => {
      expect(validatePackage(withCaptions('WEBVTT\n\na name\nover two lines\n00:01.000 --> 00:02.000\nA **bold** line.\n'))).toEqual([])
    })

    test('a tag inside a cue is dropped before the cue is read, as the app\'s reader drops it', () => {
      expect(validatePackage(withCaptions(cue('<v Cook **the** chef>Plain words.</v> <c.a>More.</c>')))).toEqual([])
      expect(validatePackage(withCaptions(cue('<v Cook>A **bold** word.</v>'))).map((e) => e.rule)).toEqual(['plain-prose'])
    })

    test('a captions file with Windows line ends is read the same', () => {
      expect(validatePackage(withCaptions(cue('A **bold** cue.').replace(/\n/g, '\r\n'))).map((e) => e.message)).toEqual([expect.stringMatching(/line 5 .*bold/)])
    })

    test('the timing line, with its arrow, is not read as prose', () => {
      expect(validatePackage(withCaptions(cue('Plain words, 2 * 3 and a == b.')))).toEqual([])
    })
  })
})

// The captions check and the app's reader must agree on what a cue is: the README and the spec say the two read a
// captions file alike. The app's reader is apps/web/src/episode/vtt.ts; it imports nothing, so this test reads the
// same files through both and compares the text of every cue.
describe('the captions check reads cues as the app\'s reader does', () => {
  const FILES = [
    'WEBVTT\n\n1\n00:00:06.125 --> 00:00:07.500\nTonight\'s question:\n\n2\n00:00:07.500 --> 00:00:10.850\nwhich other pizza\nis most like it?\n',
    'WEBVTT - a title\n\nNOTE made by the builder\nover two lines\n\nSTYLE\n::cue { color: red }\n\nREGION\nid:r1\n\nNOTE\n\n00:01.000 --> 00:02.000\nOnly this.\n',
    'WEBVTT\n\nNOTE\n00:00:01.000 --> 00:00:02.000\nNamed NOTE\n\nSTYLE\n00:00:05.000 --> 00:00:06.000\nNamed STYLE\n',
    'WEBVTT\n00:01.000 --> 00:02.000\nIn the header block.\n\n00:03.000 --> 00:04.000\nA cue.\n',
    'WEBVTT\n\na --> b\n00:01.000 --> 00:02.000\nBelow a bad arrow.\n\nname\nmore\n00:01.000 --> 00:02.000\nThird line.\n\n00:01.000 --> 00:02.000\nGood.\n',
    'WEBVTT\n\n1:02:03.000-->1:02:04.000 align:start line:0\nNo space by the arrow.\n\n00:61.000 --> 00:62.000\nBad seconds.\n',
    'WEBVTT\r\n\r\n00:01.000 --> 00:02.000\r\nWindows lines,\r\nover two.\r\n\r\n00:03.000 --> 00:04.000\rOld Mac line.\r',
    'WEBVTT\n\n00:01.000 --> 00:02.000\n<v Cook>A <b>tagged</b> cue</v> with R&amp;D, 1 &lt; 2 &gt; 0 and a&nbsp;space.\n\n00:03.000 --> 00:04.000\n<c.a></c>\n',
    'WEBVTT\n\n00:01.000 --> 00:02.000\nA line,\n \nthen spaces, then more.\n\n\n\n00:03.000 --> 00:04.000\n- Who is there?\n> the cook\n',
    'WEBVTT\n\n00:01.000 --> 00:02.000\n\n00:03.000 --> 00:04.000\nAfter an empty cue.\n',
    'WEBVTT',
  ]

  test.each(FILES.map((vtt, i) => ({ i, vtt })))('file $i', ({ vtt }) => {
    const shown = parseVtt(vtt)
    expect(shown).not.toBeNull()
    expect(captionCues(vtt).map((c) => c.text)).toEqual(shown!.map((c) => c.text))
  })

  test('the files between them hold cues, and blocks that are no cue', () => {
    expect(FILES.flatMap((vtt) => captionCues(vtt)).length).toBeGreaterThan(10)
    expect(captionCues(FILES[1]!)).toEqual([{ line: 15, text: 'Only this.' }])
    expect(captionCues(FILES[3]!).map((c) => c.text)).toEqual(['A cue.'])
  })
})
