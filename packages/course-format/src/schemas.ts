import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Ajv2020, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js'

export const SCHEMA_DIR = join(import.meta.dirname, '..', 'schemas')

export type FileKind = 'campus' | 'course' | 'roadmap' | 'ticket' | 'lecture' | 'handout' | 'deck' | 'test'
// roadmap comes after course: it borrows course's lesson rule by $ref.
const KINDS: FileKind[] = ['campus', 'course', 'roadmap', 'ticket', 'lecture', 'handout', 'deck', 'test']

function load(name: string): object {
  return JSON.parse(readFileSync(join(SCHEMA_DIR, `${name}.json`), 'utf8')) as object
}

// Strict mode turns a mistake in a schema into a thrown error at load time.
// strictRequired is off because it rejects the standard anyOf of required
// lists that course.json uses for "a url, a citation, or both".
// "uri" is checked with the WHATWG URL parser, so no formats plugin is needed.
const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictRequired: false,
  formats: { uri: (s: string) => URL.canParse(s) },
})
ajv.addSchema(load('common'))

const validators = Object.fromEntries(KINDS.map((k) => [k, ajv.compile(load(k))])) as Record<
  FileKind,
  ValidateFunction
>

export type SchemaProblem = { pointer: string; message: string }

// Validate one parsed file against the schema for its kind.
export function checkSchema(kind: FileKind, doc: unknown): SchemaProblem[] {
  const validate = validators[kind]
  if (validate(doc)) return []
  // An "if" error only says a then or else branch failed; that branch's own
  // errors say why, so the summary is noise.
  const errors = (validate.errors ?? []).filter((e) => e.keyword !== 'if')
  // An anyOf whose branches are all required lists fails with one error per
  // branch plus a summary; fold them into one error that names the fields.
  const folded = new Set<ErrorObject>()
  const problems: SchemaProblem[] = []
  for (const e of errors) {
    if (e.keyword !== 'anyOf') continue
    const branches = errors.filter(
      (b) => b !== e && b.instancePath === e.instancePath && b.schemaPath.startsWith(`${e.schemaPath}/`),
    )
    if (branches.length === 0 || !branches.every((b) => b.keyword === 'required')) continue
    for (const b of [e, ...branches]) folded.add(b)
    const fields = branches.map((b) => String((b.params as Record<string, unknown>).missingProperty))
    problems.push({ pointer: e.instancePath, message: `must have at least one of: ${fields.join(', ')}` })
  }
  for (const e of errors) {
    if (!folded.has(e)) problems.push({ pointer: e.instancePath, message: describe(e) })
  }
  return problems
}

function describe(e: ErrorObject): string {
  const message = e.message ?? `fails ${e.keyword}`
  const p = e.params as Record<string, unknown>
  if (e.keyword === 'additionalProperties') return `${message}: ${String(p.additionalProperty)}`
  // A field another kind of question or card uses is forbidden with a false
  // schema; Ajv's own message, "boolean schema is false", says too little.
  if (e.keyword === 'false schema') return 'is not allowed here for this kind'
  if (e.keyword === 'enum') return `${message}: ${JSON.stringify(p.allowedValues)}`
  return message
}
