#!/usr/bin/env node
// rule-control: run the negative control of one rule, and lint the rule lines (LLS-45).
//
// The convention. A line of code or of a test that carries a rule ends with the comment
// "// rule: <name>", the name in lower case words joined by hyphens. CLAUDE.md, Testing, asks a
// negative control of every new rule: break it, see its test fail, restore it, see it pass. The
// tag names the one line to break, so anyone can repeat the control from the repo. A name tags
// one line in a file; the same name may tag a line of the code and a line of its test.
//
// The control. Delete the tagged line, or with --with put TEXT in its place, run the check, put
// the file back byte for byte, and say whether the check failed:
//
//   node .github/scripts/rule-control.mjs FILE RULE [--with TEXT] -- COMMAND [ARG...]
//
//   exit 0  control alive: the check failed while the rule was broken
//   exit 1  control dead: the check still passed, so no test guards the rule
//   exit 2  refused: no check given, the file is missing, the rule tags no line or more than
//           one line of FILE, the file could not be put back, the check did not start, or a
//           signal killed the check (an interrupted run says nothing about the rule)
//
// The check runs in the caller's working directory and its output is passed through, so read
// it: a live control fails with the rule's own reason, an assertion of its test, and not with
// a name that is not defined or a file that no longer parses.
// Where the rule line is a declaration, or the head of an if and else chain, deleting it only
// breaks the build; give the broken line with --with instead. From apps/web, for the lane of a prerequisite road:
//
//   node ../../.github/scripts/rule-control.mjs src/iso/world.ts road-lane-by-shared-stretch \
//     --with 'const lane = i % LANES' -- pnpm exec vitest run src/iso/pick.test.ts
//
// A copy of the file as it was stays in the system temp folder until the file is back.
//
// The lint. The broken value belongs on the command line, never in the code: a rule line must
// not overwrite a value that was declared within the three lines above it and never read,
// because that first value is dead code that reads as a fallback.
//
//   node .github/scripts/rule-control.mjs lint [repo root]
//
// It reads every .ts, .tsx, .mjs, .js and .rs file under apps, packages and server (skipping
// node_modules, dist, dist-e2e, target, test-results and .venv folders, and packages/video/build),
// and fails, naming file and line, on such an overwrite and on a rule name that tags two lines
// of one file. A tree with no rule
// line at all fails too, so an empty scan never passes. Exit 0 clean, 1 otherwise.
//
// Test: bash .github/scripts/rule-control.test.sh
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const TAG = /\/\/ rule: ([a-z0-9]+(?:-[a-z0-9]+)*)(?![-\w])/
const refuse = (why) => {
  console.error(`rule-control: ${why}`)
  process.exit(2)
}

function lint(root) {
  const SKIP = new Set(['node_modules', 'dist', 'dist-e2e', 'target', 'test-results', '.venv'])
  const SKIP_PATH = 'packages/video/build'   // the video builder's generated kit and sprites
  const files = []
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory() && !SKIP.has(e.name) && relative(root, join(dir, e.name)).split(sep).join('/') !== SKIP_PATH) walk(join(dir, e.name))
      else if (e.isFile() && /\.(tsx?|mjs|js|rs)$/.test(e.name)) files.push(join(dir, e.name))
    }
  }
  for (const top of ['apps', 'packages', 'server']) if (existsSync(join(root, top))) walk(join(root, top))
  const problems = []
  let tagged = 0
  for (const file of files.sort()) {
    const lines = readFileSync(file, 'utf8').split('\n')
    const seen = new Map()
    lines.forEach((line, k) => {
      const name = TAG.exec(line)?.[1]
      if (!name) return
      tagged += 1
      const at = `${relative(root, file)}:${k + 1}`
      if (seen.has(name)) problems.push(`${at}: the rule ${name} already tags line ${seen.get(name)} of this file`)
      else seen.set(name, k + 1)
      // "name = value" or ";[a, b] = value", with nothing before it on the line: no condition, no declaration.
      const write = /^\s*;?\s*(\[[\w\s,]+\]|\w+)\s*=(?!=)(.*)$/.exec(line.slice(0, line.indexOf('// rule:')))
      if (!write) return
      for (const v of write[1].replace(/[[\]\s]/g, '').split(',')) {
        const word = new RegExp(`(?<![.\\w])${v}\\b`) // the name itself, not a property called the same
        if (word.test(write[2])) continue // it reads the old value
        const above = lines.slice(Math.max(0, k - 3), k)
        const decl = above.findLastIndex((l) => new RegExp(`\\blet\\b[^=]*\\b${v}\\b[^=]*=`).test(l))
        if (decl === -1) continue
        const read = above.slice(decl + 1).some((l) => word.test(l.replace(new RegExp(`^\\s*;?\\s*(\\[[\\w\\s,]+\\]|${v})\\s*=(?!=)`), '')))
        if (!read) problems.push(`${at}: the rule ${name} overwrites ${v}, declared just above and never read; declare ${v} once, with the rule's value`) // rule: lint-no-dead-store
      }
    })
  }
  if (tagged === 0) problems.push(`no rule lines under ${root}`) // rule: lint-empty-scan-fails
  for (const p of problems) console.error(`rule-control: ${p}`)
  if (problems.length === 0) console.log(`rule-control: ${tagged} rule lines, none overwrites a value never read`)
  process.exit(problems.length > 0 ? 1 : 0)
}

function control(argv) {
  const cut = argv.indexOf('--')
  const [head, check] = cut === -1 ? [argv, []] : [argv.slice(0, cut), argv.slice(cut + 1)]
  const [file, rule, ...rest] = head
  const usage = 'usage: rule-control.mjs FILE RULE [--with TEXT] -- COMMAND [ARG...]'
  if (!file || !rule || check.length === 0) refuse(usage)
  if (rest.length > 0 && !(rest.length === 2 && rest[0] === '--with')) refuse(usage)
  const path = resolve(file)
  if (!existsSync(path)) refuse(`${file} does not exist`)
  const lines = readFileSync(path, 'utf8').split('\n')
  const hits = lines.flatMap((l, k) => (TAG.exec(l)?.[1] === rule ? [k] : []))
  if (hits.length !== 1) refuse(`the rule ${rule} tags ${hits.length} lines of ${file}; a control needs exactly one`) // rule: control-needs-one-line

  const keep = join(mkdtempSync(join(tmpdir(), 'rule-control-')), basename(path))
  copyFileSync(path, keep)
  const restore = () => {
    copyFileSync(keep, path) // rule: control-restores-the-file
    if (!readFileSync(path).equals(readFileSync(keep))) refuse(`${file} was not put back; its copy is ${keep}`)
    rmSync(dirname(keep), { recursive: true })
  }
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
  const broken = rest.length === 2 ? [rest[1]] : []
  let run
  try {
    writeFileSync(path, [...lines.slice(0, hits[0]), ...broken, ...lines.slice(hits[0] + 1)].join('\n'))
    run = spawnSync(check[0], check.slice(1), { stdio: 'inherit' })
  } finally {
    restore()
  }
  if (run.error) refuse(`the check did not start: ${run.error.message}`)
  if (run.status === null) refuse(`the check was killed by ${run.signal}, so it says nothing about ${rule}; file restored`) // rule: control-refused-when-check-killed
  const how = broken.length > 0 ? 'replaced' : 'deleted'
  if (run.status === 0) {
    console.log(`rule-control: control dead: ${rule} (${file}:${hits[0] + 1} ${how}), the check still passed; file restored`)
    process.exit(1) // rule: control-dead-when-check-passes
  }
  console.log(`rule-control: control alive: ${rule} (${file}:${hits[0] + 1} ${how}), the check failed with exit ${run.status}; file restored`)
  process.exit(0)
}

const args = process.argv.slice(2)
if (args[0] === 'lint') lint(resolve(args[1] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..')))
else control(args)
