// edit-baseline: SubagentStart hook for the builders (lls-implementer, lls-ui-builder, lls-story-drafter). It observes: it
// records a baseline and deletes the stale gate state file of the agent id (below), and it blocks nothing.
// It is the first half of the pair whose second half is .claude/hooks/subagent-stop/library-facts.mjs: that hook
// finds the files a builder edited by MEASURING the checkouts, not by parsing the builder's shell commands, and
// the measurement needs a "before". This hook records it.
//
// Input (stdin JSON, Claude Code docs, SubagentStart): agent_id, agent_type, cwd. The cwd is the PARENT
// session's directory, usually the primary checkout, not the lane worktree the builder edits.
//
// What it records, from the repo that cwd belongs to:
//  - every ref and its sha (git for-each-ref --format='%(refname) %(objectname)', which includes refs/stash), one
//    list per repo because worktrees share their refs;
//  - the stash reflog, newest first (git log -g --format=%H refs/stash; an empty list when there is no refs/stash).
//    refs/stash holds only the newest stash, so the older entries need their own record: the stop hook measures
//    every entry that is new since this list;
//  - every checkout (git worktree list --porcelain, run from cwd): its root, its HEAD sha (null when HEAD is
//    unborn), the ref it has checked out (null when detached) and the sha256 of every file that git status
//    --porcelain -z --untracked-files=all lists (a dirty or an untracked file; ignored files are not listed). A
//    listed file that does not exist (deleted, or the old name of a rename) is recorded with the hash "-". A
//    checkout whose directory is missing (prunable) is recorded as {"root": ..., "missing": true} and skipped:
//    it never stops the baseline from being written.
// Per checkout it also records "index": the index blob (git ls-files -s) of every file whose index entry differs from
// HEAD (git diff --cached --name-only, no renames), so the stop hook can see a staged change that the disk hash hides.
// The record is JSON,
//   {"agent_id": ..., "refs": {<refname>: <sha>},
//    "stashes": [<sha>, ...],
//    "checkouts": [{"root": <absolute path>, "head": <sha or null>, "branch": <refname or null>, "files": {<path from root>: <sha256>},
//                   "index": {<path from root>: <index blob sha>}}]},
// written to <git common dir>/lls-edit-baseline/<agent_id>.json (git rev-parse --git-common-dir, made absolute).
// library-facts.mjs reads it at SubagentStop and deletes it, and the PreToolUse gate (context7-gate.mjs) reads it at a hand back.
// It also deletes <git common dir>/lls-context7-gate/<agent_id>.json (the gate's state of an earlier run with this agent id),
// after the baseline is written and in its own try, so a failed delete never loses the baseline.
//
// Every git command runs with --no-optional-locks, so this observer never takes the index lock a builder needs.
// It never fails the spawn: on any error (stdin not JSON, no cwd, a cwd that is no git repo, an agent_id that
// is not a plain name, a git failure, a write failure) it writes nothing, prints nothing and exits 0. A missing
// baseline makes the stop hook report the edit list as unknown, never clean.
// Limits: a stash dropped before the stop is not seen by the stop measurement. An edit to a gitignored file is never seen, because git status does not list it. A file hashed here is
// read whole, so a very large dirty file costs time; the hooks list git status the same way (the listing code is
// repeated in library-facts.mjs because a shared module would be a guard of its own).
// Registered in .claude/settings.json as a SubagentStart entry, matcher lls-implementer|lls-ui-builder|lls-story-drafter (the
// same matcher as the SubagentStop entry).
// Test: bash .claude/hooks/subagent-start/edit-baseline.test.sh
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { isAbsolute, join, resolve } from 'node:path'

const git = (cwd, args) => execFileSync('git', ['--no-optional-locks', '-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

// The stash reflog, newest first. A git failure here throws: no baseline is written, and the stop hook reports the
// edit list unknown.
function stashes(cwd, refList) {
  if (!('refs/stash' in refList)) return []
  return git(cwd, ['log', '-g', '--format=%H', 'refs/stash']).split('\n').filter(Boolean)
}

const UNBORN = /^0+$/

// Every checkout of the repo that cwd belongs to: { root, head (null when unborn), branch (null when detached) }.
function checkouts(cwd) {
  const out = []
  let cur = null
  for (const line of git(cwd, ['worktree', 'list', '--porcelain']).split('\n')) {
    if (line.startsWith('worktree ')) out.push((cur = { root: line.slice('worktree '.length), head: null, branch: null, bare: false }))
    else if (!cur) continue
    else if (line.startsWith('HEAD ')) cur.head = UNBORN.test(line.slice(5)) ? null : line.slice(5)
    else if (line.startsWith('branch ')) cur.branch = line.slice('branch '.length)
    else if (line === 'bare') cur.bare = true // a bare repo has no files to edit
  }
  return out.filter((c) => !c.bare)
}

// { refname: sha } of every ref of the repo.
function refs(cwd) {
  const out = {}
  for (const line of git(cwd, ['for-each-ref', '--format=%(refname) %(objectname)']).split('\n')) {
    const at = line.lastIndexOf(' ')
    if (at > 0) out[line.slice(0, at)] = line.slice(at + 1)
  }
  return out
}

// { path from root: sha256 } of every file git status lists for one checkout; "-" for a file that is not there.
function listing(root) {
  const files = {}
  const entries = git(root, ['status', '--porcelain', '-z', '--untracked-files=all']).split('\0')
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    if (e.length < 4) continue
    const path = e.slice(3)
    files[path] = hashOf(join(root, path))
    if (/[RC]/.test(e.slice(0, 2))) {
      // a rename or copy entry is followed by the original path
      const old = entries[++i]
      if (old) files[old] = hashOf(join(root, old))
    }
  }
  return files
}

// { path from root: index blob sha } of every file whose index entry differs from HEAD (git diff --cached --name-only
// names them, git ls-files -s gives the blob). The stop hook counts a file whose index blob changed since, which a
// disk hash cannot show when the builder restores the disk copy byte for byte.
function indexed(root) {
  const staged = new Set(git(root, ['diff', '--cached', '--name-only', '--no-renames', '-z']).split('\0').filter(Boolean))
  const out = {}
  for (const e of git(root, ['ls-files', '-s', '-z']).split('\0')) {
    const m = e.match(/^\d+ ([0-9a-f]+) \d\t(.*)$/s)
    if (m && staged.has(m[2])) out[m[2]] = m[1]
  }
  return out
}

function hashOf(file) {
  try {
    if (!statSync(file).isFile()) return '-'
    return createHash('sha256').update(readFileSync(file)).digest('hex')
  } catch {
    return '-'
  }
}

function main() {
  const input = JSON.parse(readStdin())
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const id = input.agent_id
  if (typeof id !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(id) || id === '.' || id === '..') return
  if (typeof input.cwd !== 'string' || !input.cwd) return
  const cwd = input.cwd
  const common = git(cwd, ['rev-parse', '--git-common-dir']).trim()
  const root = isAbsolute(common) ? common : resolve(cwd, common)
  const list = checkouts(cwd).map((c) => {
    let dir = false
    try {
      dir = statSync(c.root).isDirectory()
    } catch {}
    return dir ? { root: c.root, head: c.head, branch: c.branch, files: listing(c.root), index: indexed(c.root) } : { root: c.root, missing: true }
  })
  const dir = join(root, 'lls-edit-baseline')
  mkdirSync(dir, { recursive: true })
  const refList = refs(cwd)
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ agent_id: id, refs: refList, stashes: stashes(cwd, refList), checkouts: list }))
  // A start is a new run: delete the stale gate state of this agent id, AFTER the baseline is written and in its own try,
  // so a failed delete (the state folder is a file, say) never loses the baseline.
  try {
    rmSync(join(root, 'lls-context7-gate', `${id}.json`), { force: true }) // rule: start-clears-gate-state
  } catch {}
}

try {
  main()
} catch {}
process.exit(0)
