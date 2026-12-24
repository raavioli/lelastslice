import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Every fetch in the web app, by file. The tripwire for the class, not proof that each is bounded.
// The proof that each gives up: auth/client.test.ts (auth/client.ts, including ensureCsrf), catalogue.test.ts,
// roadmap.test.ts, episode/api.test.ts and testpage/api.test.ts (the answer, then the body), and
// auth/webauthn.test.ts (the four passkey POSTs, via postJson in auth/webauthn.ts).
// A fetch count cannot see a caller of postJson, so KNOWN_POSTS counts those calls per file as well.
const KNOWN: Record<string, number> = {
  'auth/client.ts': 4,
  'catalogue.ts': 1,
  'roadmap.ts': 1,
  'testpage/api.ts': 1,
  'episode/api.ts': 1,
}

// Every postJson call by file (the definition in auth/client.ts is not a call). Counted, not checked for a signal: logout and the
// two sync POSTs pass their own AbortController's signal, the others one from withTimeout.
const KNOWN_POSTS: Record<string, number> = {
  'auth/client.ts': 3,
  'auth/webauthn.ts': 4,
  'progress/sync.ts': 1,
  'notes-sync/sync.ts': 1,
}

const root = __dirname
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return sources(path)
    return /\.tsx?$/.test(e.name) && !e.name.includes('.test.') ? [path] : []
  })

describe('every fetch in apps/web/src is a known one', () => {
  it('lists each file with a fetch call and its count', () => {
    const found: Record<string, number> = {}
    for (const path of sources(root)) {
      const n = (readFileSync(path, 'utf8').match(/\bfetch\(/g) ?? []).length
      if (n > 0) found[relative(root, path)] = n
    }
    expect(found, 'A new fetch: give it a timeout (withTimeout in auth/client.ts) and a hung request test before adding it to KNOWN').toEqual(KNOWN) // rule: every-fetch-is-listed
  })
  it('lists each file with a postJson call and its count', () => {
    const found: Record<string, number> = {}
    for (const path of sources(root)) {
      const n = (readFileSync(path, 'utf8').match(/(?<!function )\bpostJson\(/g) ?? []).length
      if (n > 0) found[relative(root, path)] = n
    }
    expect(found, 'a new postJson: pass it a signal from withTimeout').toEqual(KNOWN_POSTS)
  })
})
