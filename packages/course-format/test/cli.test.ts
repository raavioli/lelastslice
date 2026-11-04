import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { EP1, EXAMPLE, copyExample, editJson, removeCopies } from './helpers.ts'

afterEach(removeCopies)

const CLI = join(import.meta.dirname, '..', 'src', 'cli.ts')

function run(...args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
}

test('a valid package exits 0', () => {
  const r = run('validate', EXAMPLE)
  expect(r.stderr).toBe('')
  expect(r.status).toBe(0)
  expect(r.stdout).toContain('ok')
})

test('an invalid package exits 1 and prints each error with its file and pointer', () => {
  const root = copyExample()
  editJson(root, `${EP1}/deck.json`, (d) => (d.cards[0].facts = ['fact-9']))
  const r = run('validate', root)
  expect(r.status).toBe(1)
  expect(r.stdout).toContain(`${EP1}/deck.json#/cards/0/facts/0`)
  expect(r.stdout).toContain('[unknown-fact]')
})

test('a missing directory argument exits 2 with usage', () => {
  const r = run('validate')
  expect(r.status).toBe(2)
  expect(r.stderr).toContain('usage: course-format validate <dir>')
})
