#!/usr/bin/env node
// The resume record of a lane run (Claude Code workflows cannot write files, so the parent does).
// Spec: a lane that stops at a usage limit is relaunched with resumeFromRunId; the run id and the
// args live nowhere else, so each launch writes one record and each finish marks it.
// Limit (Claude Code docs, Agent SDK Workflow tool, resumeFromRunId: "Same session only"): a run id resumes only
// in the session that launched it (claude --resume brings that session back). In any other session, or when
// `open` shows "-" for the session, relaunch the lane fresh from the recorded args; never pass that run id.
//
//   lane-record.mjs start <key> <runId> <argsFile> [session]   write <root>/<key>.json (session: the id of the launching session), read it back, exit 1 on any difference
//   lane-record.mjs done <key> <stage>               mark the record finished
//   lane-record.mjs open                             print "<key> TAB <runId> TAB <launched> TAB <script> TAB <session or ->" for each record not done
//
// <root> is $LANE_RECORD_ROOT, default /Users/luceferin/dev/lelastslice/scratch/lanes. A record file
// that cannot be read is printed as "corrupt: <file>: <why>" and makes `open` exit 1, never skipped.
// Tested by .claude/workflows/test/lane-record.test.mjs.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const root = process.env.LANE_RECORD_ROOT || '/Users/luceferin/dev/lelastslice/scratch/lanes'
const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'lane-continue.js')
const die = (msg) => { console.error(`lane-record: ${msg}`); process.exit(1) }
const file = (key) => path.join(root, `${key}.json`)
const KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const [cmd, ...rest] = process.argv.slice(2)

if (cmd === 'start') {
  const [key, runId, argsFile, session] = rest
  if (!key || !KEY.test(key) || !runId || !argsFile) die('start needs <key> <runId> <argsFile>') // rule: record needs key, run and args
  if (session !== undefined && !/^[^\s]+$/.test(session)) die('the session id must be one word') // rule: record keeps the launching session
  let args
  try { args = JSON.parse(readFileSync(argsFile, 'utf8')) } catch (e) { die(`args file is not readable JSON: ${e.message}`) } // rule: record needs key, run and args
  const rec = { key, runId, session: session || '', args, script, launched: new Date().toISOString(), done: false }
  mkdirSync(root, { recursive: true })
  writeFileSync(file(key), JSON.stringify(rec, null, 2) + '\n')
  let back = null
  try { back = JSON.parse(readFileSync(file(key), 'utf8')) } catch { back = null }
  if (!isDeepStrictEqual(back, rec)) die(`record did not read back as written: ${file(key)}`) // rule: record verified
  console.log(`recorded ${key} run ${runId}`)
} else if (cmd === 'done') {
  const [key, stage] = rest
  if (!key || !KEY.test(key) || !stage) die('done needs <key> <stage>')
  if (!existsSync(file(key))) die(`no record for ${key}`)
  const rec = JSON.parse(readFileSync(file(key), 'utf8'))
  rec.done = true
  rec.stage = stage
  writeFileSync(file(key), JSON.stringify(rec, null, 2) + '\n')
  console.log(`${key} marked done at ${stage}`)
} else if (cmd === 'open') {
  let bad = 0
  const names = existsSync(root) ? readdirSync(root).filter((n) => n.endsWith('.json')).sort() : []
  for (const n of names) {
    try {
      const rec = JSON.parse(readFileSync(path.join(root, n), 'utf8'))
      if (typeof rec.key !== 'string' || typeof rec.runId !== 'string' || typeof rec.done !== 'boolean') throw new Error('fields missing')
      if (!rec.done) console.log([rec.key, rec.runId, rec.launched, rec.script, rec.session || '-'].join('\t'))
    } catch (e) { bad++; console.log(`corrupt: ${path.join(root, n)}: ${e.message}`) }
  }
  process.exit(bad ? 1 : 0)
} else {
  die('usage: lane-record.mjs start <key> <runId> <argsFile> [session] | done <key> <stage> | open')
}
