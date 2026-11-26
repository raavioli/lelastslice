// Tests for .claude/workflows/bin/lane-record.mjs, the resume record of a lane run.
// Run: node --test .claude/workflows/test/lane-record.test.mjs
// Every block case sits beside a permit case. The record folder is a temp folder.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const CLI = path.resolve(here, '..', 'bin', 'lane-record.mjs')

function setup() {
  const root = mkdtempSync(path.join(tmpdir(), 'lane-record-'))
  const argsFile = path.join(root, 'args.json')
  writeFileSync(argsFile, JSON.stringify({ key: 'K-1', wt: '/wt/k1', base: 'a3b93f5' }))
  const cli = (...a) => spawnSync('node', [CLI, ...a], { env: { ...process.env, LANE_RECORD_ROOT: path.join(root, 'lanes') }, encoding: 'utf8' })
  return { root, argsFile, cli, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

describe('refusals', () => {
  test('start needs a key, a run id and args that are JSON', () => { // rule: record needs key, run and args
    const s = setup()
    try {
      const notJson = path.join(s.root, 'bad.json')
      writeFileSync(notJson, '{not json')
      for (const argv of [['start'], ['start', 'K-1'], ['start', 'K-1', 'run-1'], ['start', '', 'run-1', s.argsFile],
        ['start', 'K-1', '', s.argsFile], ['start', 'K-1', 'run-1', notJson], ['start', 'K-1', 'run-1', path.join(s.root, 'missing.json')],
        ['start', '../escape', 'run-1', s.argsFile]]) {
        const r = s.cli(...argv)
        assert.notEqual(r.status, 0, JSON.stringify(argv))
      }
      const open = s.cli('open')
      assert.equal(open.status, 0)
      assert.equal(open.stdout.trim(), '', 'a refused start leaves no record')
    } finally { s.cleanup() }
  })
  test('a record that does not read back as written fails the start', () => { // rule: record verified
    const s = setup()
    try {
      mkdirSync(path.join(s.root, 'lanes'))
      symlinkSync('/dev/null', path.join(s.root, 'lanes', 'K-1.json')) // the write lands nowhere, the read back is empty
      const r = s.cli('start', 'K-1', 'run-1', s.argsFile)
      assert.notEqual(r.status, 0)
      assert.match(r.stderr, /read back/)
    } finally { s.cleanup() }
  })
  test('done needs a key and a stage, and a record that exists', () => {
    const s = setup()
    try {
      assert.notEqual(s.cli('done').status, 0)
      assert.notEqual(s.cli('done', 'K-1').status, 0)
      assert.notEqual(s.cli('done', 'K-1', 'complete').status, 0, 'no such record')
    } finally { s.cleanup() }
  })
  test('an unknown command is refused', () => {
    const s = setup()
    try { assert.notEqual(s.cli('frobnicate').status, 0) } finally { s.cleanup() }
  })
  test('a corrupt record file is reported, not skipped, and the good ones are still listed', () => {
    const s = setup()
    try {
      assert.equal(s.cli('start', 'K-1', 'run-1', s.argsFile).status, 0)
      writeFileSync(path.join(s.root, 'lanes', 'K-2.json'), '{truncated')
      const r = s.cli('open')
      assert.notEqual(r.status, 0)
      assert.match(r.stdout, /corrupt.*K-2\.json/)
      assert.match(r.stdout, /K-1\trun-1/)
    } finally { s.cleanup() }
  })
})

describe('permitted', () => {
  test('start then open lists the lane with its run id', () => {
    const s = setup()
    try {
      const st = s.cli('start', 'K-1', 'run-1', s.argsFile)
      assert.equal(st.status, 0, st.stderr)
      const rec = JSON.parse(readFileSync(path.join(s.root, 'lanes', 'K-1.json'), 'utf8'))
      assert.equal(rec.key, 'K-1')
      assert.equal(rec.runId, 'run-1')
      assert.deepEqual(rec.args, { key: 'K-1', wt: '/wt/k1', base: 'a3b93f5' })
      assert.match(rec.script, /\.claude\/workflows\/lane-continue\.js$/)
      assert.match(rec.launched, /^\d{4}-\d{2}-\d{2}T/)
      assert.equal(rec.done, false)
      const open = s.cli('open')
      assert.equal(open.status, 0)
      assert.match(open.stdout, /^K-1\trun-1\t/)
    } finally { s.cleanup() }
  })
  test('the session id is stored and open shows it, a missing one shows a dash', () => { // rule: record keeps the launching session
    const s = setup()
    try {
      assert.equal(s.cli('start', 'K-1', 'run-1', s.argsFile, 'sess-A').status, 0)
      assert.equal(s.cli('start', 'K-2', 'run-2', s.argsFile).status, 0)
      assert.equal(JSON.parse(readFileSync(path.join(s.root, 'lanes', 'K-1.json'), 'utf8')).session, 'sess-A')
      const lines = s.cli('open').stdout.trim().split('\n')
      assert.match(lines[0], /^K-1\trun-1\t.*\tsess-A$/)
      assert.match(lines[1], /^K-2\trun-2\t.*\t-$/)
      assert.notEqual(s.cli('start', 'K-3', 'run-3', s.argsFile, 'two words').status, 0)
    } finally { s.cleanup() }
  })
  test('done then open does not list it', () => {
    const s = setup()
    try {
      s.cli('start', 'K-1', 'run-1', s.argsFile)
      assert.equal(s.cli('done', 'K-1', 'complete').status, 0)
      assert.equal(s.cli('open').stdout.trim(), '')
      const rec = JSON.parse(readFileSync(path.join(s.root, 'lanes', 'K-1.json'), 'utf8'))
      assert.equal(rec.done, true)
      assert.equal(rec.stage, 'complete')
    } finally { s.cleanup() }
  })
  test('a second start for the same key replaces the record', () => {
    const s = setup()
    try {
      s.cli('start', 'K-1', 'run-1', s.argsFile)
      s.cli('start', 'K-1', 'run-2', s.argsFile)
      assert.deepEqual(readdirSync(path.join(s.root, 'lanes')), ['K-1.json'])
      const lines = s.cli('open').stdout.trim().split('\n')
      assert.equal(lines.length, 1)
      assert.match(lines[0], /^K-1\trun-2\t/)
    } finally { s.cleanup() }
  })
  test('open on a missing record folder lists nothing and exits 0', () => {
    const s = setup()
    try {
      const r = s.cli('open')
      assert.equal(r.status, 0)
      assert.equal(r.stdout.trim(), '')
    } finally { s.cleanup() }
  })
})
