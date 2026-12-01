// library-facts: SubagentStop hook for the builders (lls-implementer, lls-ui-builder, lls-story-drafter). It OBSERVES, and blocks one case.
// CLAUDE.md says every claim about a library comes from context7 or the installed source. This hook
// checks the builder's own transcript for the trace of that: when a builder edited a file that imports
// an external package, did it also query context7 or read installed source? It logs one
// JSON line per invocation to $CLAUDE_PROJECT_DIR/scratch/hooks/library-facts.jsonl (gitignored) and always exits 0.
// It prints nothing, except the one block below.
// Two enforcement points act on the verdict (LLS-65), sharing one reason text (reasonFor) and one denial state file
// <git common dir>/lls-context7-gate/<agent_id>.json, so a run is refused once, at whichever point comes first:
//  1. the PreToolUse gate .claude/hooks/pre-tool-use/handback/context7-gate.mjs imports evaluate() from this file, runs the
//     same measurement at the builder's delivery (a SubagentHandback call, or a StructuredOutput call: 83 of 111 workflow
//     builder transcripts on disk end with a successful StructuredOutput call, which delivers the result before the stop)
//     and denies the first such call on a flag. Whatever it decides it leaves a mark in the state file (a record "seen"),
//     so that this hook never blocks a run that already delivered, even when the transcript's last line is not written yet;
//  2. this hook, at SubagentStop, for a run the gate never saw and whose transcript has NO SubagentHandback call. On a
//     flag verdict it prints {"decision":"block","reason":...} (context7 /websites/code_claude: a SubagentStop block keeps
//     the subagent running and delivers the reason as its next instruction), writes the state file (a record "blocked")
//     and keeps the baseline for the second stop. The next stop of that agent is allowed and logged overridden (a refusal
//     was made before: a "denied" or "blocked" record). A stop with stop_hook_active true and no earlier refusal is allowed
//     with its own block_note, not logged overridden. A run that DID hand back, or that the gate saw (a "seen" record), is
//     never blocked here: its report is already delivered. An unreadable verdict is never blocked. Any failure (state not
//     writable, log not writable, an exception) allows the stop, and the log line says why (block_note).
// evaluate() reads the baseline and never deletes it: this hook deletes the baseline and the state file when it does
// not block (the run is over), the gate leaves both. The log line gains handback, blocked, overridden and block_note.
// Importing this file runs nothing: main() starts only when the file is the entry point.
//
// Input (stdin JSON, Claude Code docs, SubagentStop): agent_transcript_path, agent_type, agent_id, cwd.
// The cwd is the PARENT session's directory, usually the primary checkout, not the lane worktree the builder
// edits. The transcript is JSON lines; an assistant line holds message.content[] blocks, a tool call being
// {"type":"tool_use","name":...,"input":{...}}. The file is written asynchronously, so the last turn may
// be missing (docs); the line records lines_read and bad_lines.
//
// Edited files are MEASURED, never parsed out of commands. The SubagentStart hook
// .claude/hooks/subagent-start/edit-baseline.mjs records, in <git common dir>/lls-edit-baseline/<agent_id>.json,
// every ref with its sha (git for-each-ref, which includes refs/stash; one list per repo, since worktrees share
// refs), the stash reflog (git log -g --format=%H refs/stash, empty when there is none) and, per checkout, its HEAD (null when unborn), its checked out ref, and the sha256 of every file git
// status --porcelain -z --untracked-files=all lists (dirty or untracked; ignored files excluded) and the index blob of
// every file whose index entry differs from HEAD (git diff --cached --name-only, git ls-files -s); a checkout whose
// directory was missing is recorded as missing. SubagentStart also deletes the gate state file of the agent_id (a start is a
// new run; an id can be reused). This hook reads the baseline file, measures again, and
// the edited set is the union of two measurements.
// 1. Working trees, per attributed checkout that exists now (a baseline record marked missing is no record, so a
//  checkout missing at the start and re-added at the same path is new, and its HEAD is measured):
//  - files dirty or untracked now whose hash differs from the baseline, or that were absent from it;
//  - baseline files that are now clean or deleted (a reverted file counts);
//  - the index: a file counted above whose index entry differs from HEAD (git diff --cached) is also read from the
//    index (git show :path, with the manifests from the index), so an import staged and then removed from the disk
//    is seen. A file staged before the start and unchanged since is not counted;
//  - a file whose index entry differs from HEAD now and whose index blob is not the one the baseline recorded counts,
//    read from the index, even when its disk copy is unchanged (dirty at the start and restored byte for byte);
//  - when the checkout's HEAD moved, every file git diff --name-only --no-renames old new names (a commit made
//    during the run still reports its files; a first commit on an unborn HEAD comes in as a new ref, below).
//  A checkout new since the baseline (detached or not) is measured against an empty baseline, and its HEAD is
//  measured like a new ref: git diff from its nearest merge base with a baseline HEAD (as for a new ref, below).
// 2. Refs, not only HEAD. Every ref whose sha now differs from the baseline:
//  - a ref that moved: git diff --name-only --no-renames old new;
//  - a new ref: that diff from its merge base with a baseline HEAD (the nearest of them, the one giving the
//    fewest files); if no baseline HEAD shares history with it, from the primary checkout's baseline HEAD, or the
//    empty tree when that is unborn;
//  - the stash reflog, every entry that is not in the baseline list (not only the newest, which is all refs/stash
//    shows): git diff from the entry's first parent, the same diff to its index commit (the second parent, whose
//    changes the stash tree may not hold), and every file of its untracked parent (stash^3) when it has
//    one. refs/stash itself is not diffed. A stash made and dropped inside the run leaves no entry, so it is not seen.
//  A ref change counts when the transcript names the checkout the ref was or is checked out in (a checkout that
//  only the baseline shows, a removed worktree, included), or the primary checkout; a ref no checkout holds counts
//  whatever the transcript names, and when the transcript names no checkout at all every ref change counts
//  (noise, never a miss). A file from a ref change is placed under the checkout that holds the ref, else under the
//  primary root.
// Reading a file that came through a ref change (a moved ref, a new ref, a moved HEAD, a new checkout's HEAD, a
// stash entry): its imports are read from that ref's commit with git show, never from the disk, together with the
// package.json and Cargo.toml above it from the same commit (the search for a manifest stops at that commit's
// tree), and the line says read_from_ref. A file that is ALSO a working tree change (dirty, untracked, or differing
// from the baseline) is read from both, and a package either one imports is listed. A file that no longer exists in
// the commit (the ref change deleted it) is read from nowhere.
// Attribution of a checkout to the builder, rule: its realpath, or a path inside it, is named in the transcript, in
// a string of any tool input. Every absolute path candidate (a leading ~ is HOME) is resolved by realpath of its
// longest existing prefix, and so is each checkout root, so a /var against /private/var spelling or a symlinked
// directory matches. A path belongs to the deepest checkout root holding it, so naming a lane worktree does not
// name the primary checkout it sits under, and <root>-old is not <root>.
// Checkouts are the ones git worktree list --porcelain shows from the input cwd now, plus the baseline ones.
// Fail closed: a missing or unreadable baseline file (or one without refs), or a git failure while measuring, makes
// the log line say the edit list is unknown (unknown_targets 1, verdict unreadable, a reason that starts "edit
// list unknown"), never clean. A baseline file without a stashes list is unreadable in the same way.
// Every git command runs with --no-optional-locks.
// Limits: an edit to a gitignored file is never seen. A file another process changes in an attributed checkout
// during the run counts as the builder's edit (noise, never a miss). A transcript that names no checkout root by
// any spelling leaves its working tree changes unattributed (its ref changes still count, as above). A ref the
// builder deleted is not measured, a stash dropped in the run is not seen, and a path with a space in it is not
// read from a transcript as one path. A file in a ref change that the commit itself no longer holds is not read. A Rust crate named
// only inside a macro body that is not parsed as code, or after a quote the scanner misreads, can be missed; one named
// in a comment or string the scanner misses, or by a local module sharing a crate's name, is listed (noise).
// More Rust limits: `use <crate> as <alias>` and then `<alias>::path` names the alias, not the crate, so a crate
// reached only through an alias path is missed (the `use` line itself is read); `..<crate>::` right after a range or
// struct update is skipped, since "." before the name is excluded; byte and C raw strings br#".."# and cr#".."#
// are not recognised as raw strings (only r#".."# is), so a quote inside one can misread the rest of the file.
//
// What it reads from the tool calls:
//  - external imports: each edited file is read (from disk when it is a working tree change that exists now, from its commit when it came through a ref change). JS and TS: from '<x>', import '<x>',
//    require('<x>'), import('<x>'); the package name is the bare name or @scope/name. Rust: use <crate>::,
//    extern crate <crate>, and <crate>:: as the start of a path anywhere in the code (attributes, derives, macros,
//    calls), meaning not preceded by "::", "." or an identifier character, so #[tokio::test] counts and a::tokio::f or
//    mytokio::g do not. The path form is read from the code with line comments, nested block comments, strings, raw
//    strings and char literals blanked; an unclosed quote blanks the rest of the file. A package is listed only when the nearest package.json (dependencies,
//    devDependencies, peerDependencies, optionalDependencies) names it with a value not starting
//    "workspace:", or the nearest Cargo.toml names it in [dependencies], [dev-dependencies],
//    [build-dependencies] or a [target.<cfg>.*dependencies] table (also the [dependencies.<name>] form),
//    not as a path dependency, with "workspace = true" resolved in the nearest ancestor Cargo.toml that
//    holds [workspace.dependencies]. "-" and "_" are alike; std, core, alloc, crate, self, super are never
//    listed. The Cargo facts are from context7 (Cargo reference: the dependency tables, "package" renames,
//    and "workspace = true" inheritance from [workspace.dependencies]).
//  - evidence (decision-31, accepted by the founder 2026-12-01): ONLY the builder's own work shows it. A successful
//    mcp__context7__query-docs call (a result that is an error, is_error true or text starting "MCP error", does not
//    count, and a call whose result is not in the transcript yet does not count either, for example one issued in the same
//    message as the hand back: the builder is refused once and the next attempt sees the result; a resolve-library-id alone
//    never counts, since a library id answers no question), or a Read whose file_path lies inside an installed
//    package, and whose result is not an error. A Grep NEVER counts, whatever its path or result says: reading Grep's
//    output text (count mode, offset paging, a real match whose first line reads "No files found") is a class of edge
//    cases, so the gate fails closed. A Glob is never evidence. A Bash command is never evidence, whatever it reads
//    (noise, never a miss); the builder agents are told to use Read (or context7).
//    Installed package: <dir>/node_modules/<name>/... or <dir>/node_modules/@scope/<name>/..., where no part of the
//    name starts with "." or holds a wildcard (so .bin, .cache, .vite and the files directly under node_modules,
//    .modules.yaml and .package-lock.json, do not count), or $HOME/.cargo/registry/src/<index>/<crate>/..., anchored
//    to the real HOME (a leading ~ is HOME, compared by realpath), so another user's registry, a path that merely
//    contains "my.cargo/registry", the registry cache folder and the bare index folder do not count. The path is
//    normalised first, so a ".." that leaves the package does not count. A Read of a package directory is an EISDIR
//    error and never counts. Limits: ~/.rustup (the Rust toolchain source) and a tool's help text are not counted, the
//    hook cannot tell a file from a directory directly under node_modules that has a plain name, and a Read of a
//    package's file never shows that the builder read the RIGHT package.
//    A node_modules path counts only when its realpath (longest existing prefix) is inside an installed package
//    too: a pnpm workspace link such as apps/web/node_modules/@lelastslice/course-format -> packages/course-format
//    is first party source and does not count, while a link into node_modules/.pnpm/<x>/node_modules/<name> does.
//    A node_modules path counts only when its realpath is also inside a checkout of the repo (the worktree of the run or
//    another checkout: every checkout git worktree list shows from the input cwd now, plus the baseline ones; not only the
//    attributed ones, which would make evidence depend on the strings of the same transcript), so a node_modules folder
//    outside any project does not count. One read counts for every edited package. ~/.cargo/registry is as above.
//    A relative path is resolved against the hook input cwd first, then the same normalised and realpath rule
//    applies. A Read whose tool_result is an error (is_error true) or begins "File does not exist" does not
//    count. A Read counts only once its result is back and shows content (rule read-needs-content): no result yet, a
//    blank result and a result starting "Warning: the file exists but" (the offset past the end notice, the empty
//    file notice) do not count. The notice is matched bare or inside a <system-reminder> wrapper, as Claude Code
//    writes the empty file notice (measured on real transcripts 2026-12-01; context7 /websites/code_claude, tools
//    reference, Read tool behavior, says both notices say the file exists but). A Read whose result has no text
//    block (an image or a PDF) reads as blank and never counts. A query-docs call
//    with no result does not count either.

// Not evidence: a context7 id cited in the brief, a file the brief names, or anything the builder was handed (decision-31,
// proposed: four review rounds showed per package id matching cannot work, for example @playwright/test comes from
// /microsoft/playwright and /websites/rs_sea-orm names no package). The agent files tell a builder to query context7 itself
// and to use the brief's answers as a starting point only. Not covered: a query-docs call or an installed source read is not
// checked against the packages edited (it counts for every package), and a Bash read of installed source is not seen.
// Evidence is a trace, not a proof.
// Limits of the enforcement (LLS-65): a direct run (started by the Agent tool) that is resumed is refused once per leg,
// because SubagentStart fires again on a resume and clears the state file of the agent id (edit-baseline.mjs); and a hand
// back of an EARLIER leg stays in the transcript, so this hook counts it for the later leg (handback true: no stop block).
// Both are as measured, not changed.
// If pnpm's global virtual store is turned on (virtualStoreType: global, context7 /websites/pnpm_io), the node_modules symlinks resolve
// outside every checkout and no installed source read counts; this repo does not use it (pnpm-workspace.yaml, no .npmrc).
// A builder run as the TOP LEVEL session (claude -p --agent <builder>, for example the run-agent.sh of LLS-61) is not gated
// or observed: its PreToolUse input has no agent_id (context7 /websites/code_claude, common input fields) and the gate allows
// it as "no usable agent_id". SubagentStart is a subagent event and does not fire for it, so it has no baseline and no stop
// block. SubagentStop can still fire for the internal agents of such a session (prompt suggestions, /btw side questions) with
// agent_type set to the session's --agent name (context7 /websites/code_claude, hooks, SubagentStop input), so the observer
// may log a line for them: unreadable (no baseline), never a block. Not changed.
//
// Verdict: flag (packages listed and neither a successful query-docs call nor an installed source read), clean, or unreadable (stdin not JSON, no
// transcript path, transcript missing or empty, no line of it parses, or the edit list unknown as above).
//
// Registered in .claude/settings.json as a SubagentStop entry, matcher lls-implementer|lls-ui-builder|lls-story-drafter.
// Test: bash .claude/hooks/subagent-stop/library-facts.test.sh (the gate has its own: pre-tool-use/handback/context7-gate.test.sh)
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, normalize, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const EXT_JS = /\.(?:[cm]?[jt]sx?)$/
const NON_CRATES = new Set(['std', 'core', 'alloc', 'crate', 'self', 'super'])
const DEP_TABLE = /^(?:target\..+\.)?(?:dev-|build-)?dependencies$/

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

// rule: a path is installed source only inside a package: <dir>/node_modules/<name>/ or
// <dir>/node_modules/@scope/<name>/, where no part of the name starts with "." or holds a glob wildcard, or
// $HOME/.cargo/registry/src/<index>/<crate>/ anchored to the real HOME (a leading ~ is HOME). Files directly under
// node_modules (.modules.yaml, .package-lock.json) and .cache, .vite, .bin are not packages. A path is normalised
// first, so a ".." that climbs out of the package does not count. A trailing slash is added only so the
// pattern matches a path that ends at the package folder; a Read of that folder is an EISDIR error and never counts.
const NM = /(?:^|\/)node_modules\/(?:@[^/.*?{[][^/*?{[]*\/[^/.*?{[][^/*?{[]*|[^/.@*?{[][^/*?{[]*)\//
// rule: a path under node_modules counts only when its realpath (longest existing prefix) is inside an installed
// package too, so a pnpm workspace link to first party source does not count, and a link to the .pnpm store does.
// A relative path is resolved against the hook input cwd first, then the same rule applies.
// rule: a node_modules path counts only when its realpath is also inside a checkout of the repo (roots: the realpaths of
// the checkouts git worktree list shows now plus the baseline ones), so a node_modules folder outside any project does
// not count. ~/.cargo/registry is not a project and stays as it is (isCargoRegistry).
function isNodeModules(p, cwd, roots) {
  const abs = p === '~' || p.startsWith('~/') ? (process.env.HOME || homedir()) + p.slice(1) : p
  const n = normalize(isAbsolute(abs) ? abs : resolve(cwd, abs))
  if (!NM.test(`${n}/`)) return false
  const real = realOf(n)
  if (!NM.test(`${real}/`)) return false
  return roots.some((r) => real === r || real.startsWith(`${r}/`)) // rule: node-modules-inside-a-checkout
}
const CRATE = /^[^/*?{[]+\/[^/.*?{[][^/*?{[]*\//
function isCargoRegistry(p) {
  const home = process.env.HOME || homedir()
  const abs = p === '~' || p.startsWith('~/') ? home + p.slice(1) : p
  if (!isAbsolute(abs)) return false
  const root = `${realOf(home)}/.cargo/registry/src/`
  const real = `${realOf(normalize(abs))}/`
  return real.startsWith(root) && CRATE.test(real.slice(root.length))
}

function jsImports(src) {
  const names = new Set()
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g
  for (const m of src.matchAll(re)) {
    const s = m[2]
    if (s.startsWith('.') || s.startsWith('/') || s.startsWith('#') || s.startsWith('node:')) continue
    const parts = s.split('/')
    names.add(s.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0])
  }
  return names
}

// rule: Rust code with its comments and literals blanked (newlines kept): line comments, block comments (they nest),
// "..." strings with escapes, raw strings r#"..."#, and char literals, so a crate path inside one is not read. A
// quote that does not close leaves the rest of the file blanked, which can miss a crate (a limit of this scanner).
function rsCode(src) {
  let out = ''
  let i = 0
  const n = src.length
  const blank = (a, b) => src.slice(a, b).replace(/[^\n]/g, ' ')
  while (i < n) {
    const c = src[i]
    const d = src[i + 1]
    let j = -1
    if (c === '/' && d === '/') {
      j = src.indexOf('\n', i)
      if (j < 0) j = n
    } else if (c === '/' && d === '*') {
      let depth = 1
      j = i + 2
      while (j < n && depth > 0) {
        if (src[j] === '/' && src[j + 1] === '*') (depth++, (j += 2))
        else if (src[j] === '*' && src[j + 1] === '/') (depth--, (j += 2))
        else j++
      }
    } else if (c === '"' || (c === 'r' && /^r#*"/.test(src.slice(i, i + 40)) && !/[A-Za-z0-9_]/.test(src[i - 1] ?? ''))) {
      const hashes = c === 'r' ? src.slice(i + 1).match(/^#*/)[0].length : -1
      if (hashes < 0) {
        j = i + 1
        while (j < n && src[j] !== '"') j += src[j] === '\\' ? 2 : 1
        j = Math.min(j + 1, n)
      } else {
        const close = `"${'#'.repeat(hashes)}`
        j = src.indexOf(close, i + 2 + hashes)
        j = j < 0 ? n : j + close.length
      }
    } else if (c === "'") {
      const m = src.slice(i, i + 12).match(/^'(?:\\(?:u\{[0-9A-Fa-f_]+\}|x[0-9A-Fa-f]{2}|.)|[^\\'\n])'/u)
      if (m) j = i + m[0].length // a lifetime ('a) has no closing quote and is kept
    }
    if (j < 0) {
      out += c
      i++
    } else {
      out += blank(i, j)
      i = j
    }
  }
  return out
}

// rule: a Rust crate is imported by `use <crate>::` (also `pub use`, `use ::<crate>::`), `extern crate <crate>`, and
// by <crate>:: as the start of a path in code, attributes and macros: not preceded by "::" or an identifier
// character, so `a::tokio::f`, `mytokio::g` and `x.serde::y` name nothing. The path rule runs on rsCode (comments and
// literals blanked); the two older forms run on the raw text as well, so they never lose a match.
function rsImports(src) {
  const names = new Set()
  for (const m of src.matchAll(/^[ \t]*(?:pub(?:\([^)]*\))?[ \t]+)?use[ \t]+(?:::)?([A-Za-z_][A-Za-z0-9_]*)::/gm)) names.add(m[1])
  for (const m of src.matchAll(/^[ \t]*extern[ \t]+crate[ \t]+([A-Za-z_][A-Za-z0-9_]*)/gm)) names.add(m[1])
  for (const m of rsCode(src).matchAll(/(?<![A-Za-z0-9_:.])([A-Za-z_][A-Za-z0-9_]*)::/g)) names.add(m[1])
  return names
}

// limit: the folder a copy read from git sits in; the search stops there, so a manifest above it is never taken.
function nearest(file, name, limit) {
  let dir = dirname(file)
  for (;;) {
    const p = join(dir, name)
    if (existsSync(p)) return p
    const up = dirname(dir)
    if (up === dir || dir === limit) return null
    dir = up
  }
}

// A line parser for the dependency tables of one Cargo.toml: { deps: Map(key -> {path, workspace}), wsdeps: Map }.
function cargoTables(text) {
  const deps = new Map()
  const wsdeps = new Map()
  let target = null // the Map the current table writes to, or null
  let sub = null // the key of a [dependencies.<name>] table
  const note = (map, key, body) => {
    const e = map.get(key) ?? { path: false, workspace: false }
    if (/\bpath\s*=/.test(body)) e.path = true
    if (/\bworkspace\s*=\s*true/.test(body)) e.workspace = true
    map.set(key, e)
  }
  for (const raw of text.split('\n')) {
    const line = raw.replace(/(^|\s)#.*$/, '').trim()
    const head = line.match(/^\[\s*([^\]]+?)\s*\]$/)
    if (head) {
      const h = head[1]
      sub = null
      target = null
      if (h === 'workspace.dependencies') target = wsdeps
      else if (DEP_TABLE.test(h)) target = deps
      else {
        const m = h.match(/^((?:target\..+\.)?(?:dev-|build-)?dependencies|workspace\.dependencies)\.(.+)$/)
        if (m) {
          target = m[1] === 'workspace.dependencies' ? wsdeps : deps
          sub = m[2].replace(/^["']|["']$/g, '')
          note(target, sub, '')
        }
      }
      continue
    }
    if (!target || !line) continue
    if (sub !== null) {
      note(target, sub, line)
      continue
    }
    const kv = line.match(/^([A-Za-z0-9_\-]+)(?:\.([A-Za-z\-]+))?\s*=\s*(.*)$/)
    if (kv) note(target, kv[1], kv[2] ? `${kv[2]} = ${kv[3]}` : kv[3])
  }
  return { deps, wsdeps }
}

const norm = (s) => s.replace(/-/g, '_')

// The packages one edited file imports that its nearest manifest names: [{ name, manifest }].
function packagesOf(file, cache, limit) {
  const out = []
  const ext = file.match(/\.[^./]+$/)?.[0] ?? ''
  if (EXT_JS.test(file)) {
    const manifest = nearest(file, 'package.json', limit)
    if (!manifest) return out
    if (!cache.has(manifest)) {
      let json = {}
      try {
        json = JSON.parse(readFileSync(manifest, 'utf8'))
      } catch {}
      const listed = new Map()
      for (const t of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
        for (const [k, v] of Object.entries(json[t] ?? {})) if (typeof v === 'string' && !v.startsWith('workspace:')) listed.set(k, true)
      }
      cache.set(manifest, listed)
    }
    const listed = cache.get(manifest)
    for (const name of jsImports(readFileSync(file, 'utf8'))) if (listed.has(name)) out.push({ name, manifest })
  } else if (ext === '.rs') {
    const manifest = nearest(file, 'Cargo.toml', limit)
    if (!manifest) return out
    if (!cache.has(manifest)) {
      const own = cargoTables(readFileSync(manifest, 'utf8'))
      let wsdeps = own.wsdeps
      if (wsdeps.size === 0) {
        // rule: workspace = true is resolved against the nearest ancestor manifest that holds [workspace.dependencies]
        // and stops at the root of a copy read from git (limit), as the package.json search does
        let dir = dirname(manifest)
        while (dir !== limit) {
          const up = dirname(dir)
          if (up === dir) break
          dir = up
          const p = join(dir, 'Cargo.toml')
          if (existsSync(p)) {
            const t = cargoTables(readFileSync(p, 'utf8'))
            if (t.wsdeps.size) {
              wsdeps = t.wsdeps
              break
            }
          }
        }
      }
      const listed = new Map()
      for (const [k, e] of own.deps) {
        const viaWorkspace = e.workspace ? wsdeps.get(k) : null
        if (e.path || viaWorkspace?.path) continue
        listed.set(norm(k), k)
      }
      cache.set(manifest, listed)
    }
    const listed = cache.get(manifest)
    for (const name of rsImports(readFileSync(file, 'utf8'))) {
      if (NON_CRATES.has(name)) continue
      if (listed.has(norm(name))) out.push({ name: listed.get(norm(name)), manifest })
    }
  }
  return out
}

// The measurement. listing() and hashOf() repeat the code of edit-baseline.mjs on purpose: a shared module would
// be a guard of its own.
const git = (cwd, args) => execFileSync('git', ['--no-optional-locks', '-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })

function hashOf(file) {
  try {
    if (!statSync(file).isFile()) return '-'
    return createHash('sha256').update(readFileSync(file)).digest('hex')
  } catch {
    return '-'
  }
}

function listing(root) {
  const files = {}
  const entries = git(root, ['status', '--porcelain', '-z', '--untracked-files=all']).split('\0')
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]
    if (e.length < 4) continue
    const path = e.slice(3)
    files[path] = hashOf(join(root, path))
    if (/[RC]/.test(e.slice(0, 2))) {
      const old = entries[++i]
      if (old) files[old] = hashOf(join(root, old))
    }
  }
  return files
}

// { path: index blob sha } of the files in `staged` (index differs from HEAD), from git ls-files -s.
function indexBlobs(root, staged) {
  const out = {}
  for (const e of git(root, ['ls-files', '-s', '-z']).split('\0')) {
    const m = e.match(/^\d+ ([0-9a-f]+) \d\t(.*)$/s)
    if (m && staged.has(m[2])) out[m[2]] = m[1]
  }
  return out
}

const UNBORN = /^0+$/

// Every checkout of the repo: { root, head (null when unborn), branch (null when detached) }.
function checkouts(cwd) {
  const out = []
  let cur = null
  for (const line of git(cwd, ['worktree', 'list', '--porcelain']).split('\n')) {
    if (line.startsWith('worktree ')) out.push((cur = { root: line.slice('worktree '.length), head: null, branch: null, bare: false }))
    else if (!cur) continue
    else if (line.startsWith('HEAD ')) cur.head = UNBORN.test(line.slice(5)) ? null : line.slice(5)
    else if (line.startsWith('branch ')) cur.branch = line.slice('branch '.length)
    else if (line === 'bare') cur.bare = true
  }
  return out.filter((c) => !c.bare)
}

function refs(cwd) {
  const out = {}
  for (const line of git(cwd, ['for-each-ref', '--format=%(refname) %(objectname)']).split('\n')) {
    const at = line.lastIndexOf(' ')
    if (at > 0) out[line.slice(0, at)] = line.slice(at + 1)
  }
  return out
}

const diffNames = (cwd, a, b) => git(cwd, ['diff', '--name-only', '--no-renames', '-z', a, b]).split('\0').filter(Boolean)

// The path of a per agent file (<git common dir>/<folder>/<agent_id>.json), null for an agent_id that is no file name;
// throws when cwd is not in a git repo.
function agentFileAt(cwd, id, folder) {
  if (!/^[A-Za-z0-9_.-]+$/.test(id) || id === '.' || id === '..') return null
  const common = git(cwd, ['rev-parse', '--git-common-dir']).trim()
  return join(isAbsolute(common) ? common : resolve(cwd, common), folder, `${id}.json`) // rule: state-per-agent
}

// Reads the baseline file; it never deletes it (the stop hook does, unless it blocks; the gate leaves it).
function loadBaseline(cwd, id) {
  if (!/^[A-Za-z0-9_.-]+$/.test(id) || id === '.' || id === '..') return { error: 'no usable agent_id' }
  let file
  try {
    file = agentFileAt(cwd, id, 'lls-edit-baseline')
  } catch {
    return { error: 'the input cwd is not in a git repo' }
  }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    if (!data || !Array.isArray(data.checkouts)) return { error: 'the baseline file has no checkouts' }
    if (!data.refs || typeof data.refs !== 'object' || Array.isArray(data.refs)) return { error: 'the baseline file has no refs' }
    if (!Array.isArray(data.stashes)) return { error: 'the baseline file has no stashes' }
    return { data }
  } catch {
    return { error: 'the baseline file is missing or unreadable' }
  }
}

// rule: paths are compared by realpath. realOf resolves the longest existing prefix of a path with realpath and
// appends the rest, so a path that does not exist (a removed worktree, a file not yet written) still resolves.
function realOf(p) {
  let rest = ''
  let cur = p
  for (;;) {
    try {
      return rest ? join(realpathSync(cur), rest) : realpathSync(cur)
    } catch {}
    const up = dirname(cur)
    if (up === cur) return p
    rest = rest ? join(basename(cur), rest) : basename(cur)
    cur = up
  }
}

// rule: a leading ~ is HOME. Every absolute path candidate in the strings of the tool inputs, resolved by realOf.
function candidates(strings) {
  const home = process.env.HOME || homedir()
  const out = new Set()
  for (const str of strings) {
    for (const m of str.matchAll(/(?<![\w.~/-])(?:~?\/[^\s"'`<>|;&()$*?]*|~(?![\w-]))/g)) {
      const raw = m[0].replace(/[.,:]+$/, '')
      out.add(realOf(raw.startsWith('~') ? home + raw.slice(1) : raw))
    }
  }
  return out
}

// rule: a checkout is attributed only when the transcript names a path inside it, whatever the spelling. A path
// belongs to the deepest checkout root that holds it, so a path inside a nested lane worktree does not name the
// primary checkout it sits under.
function namedRoots(reals, strings) {
  const named = new Set()
  const deepFirst = [...reals].sort((x, y) => y.length - x.length)
  for (const c of candidates(strings)) {
    const root = deepFirst.find((r) => c === r || c.startsWith(`${r}/`))
    if (root) named.add(root)
  }
  return named
}

const isDir = (p) => {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

// The absolute paths the builder edited, measured against the baseline: { files: [path], info: Map(path -> { disk, refs }) }.
// disk: the path came from a working tree measurement, so the file on disk is read. refs: the commits the path came
// from through a ref change ({ sha, alt, rel }: the file is read from sha, its manifests from alt); such a file is
// read from the commit, never from the disk, and from both when both are set.
function measure(baseline, cwd, strings) {
  const info = new Map()
  const now = checkouts(cwd).map((c) => ({ ...c, real: realOf(c.root) }))
  const was = baseline.checkouts.filter((c) => c && typeof c.root === 'string').map((c) => ({ ...c, real: realOf(c.root) }))
  const named = namedRoots(new Set([...now, ...was].map((c) => c.real)), strings)
  const add = (root, rel, from, alt = from, at) => {
    const abs = join(root, rel)
    if (!info.has(abs)) info.set(abs, { disk: false, refs: [] })
    const e = info.get(abs)
    if (!from) e.disk = true
    else if (!e.refs.some((r) => r.sha === from && r.alt === alt)) e.refs.push({ sha: from, alt, rel, at })
  }
  const EMPTY = git(cwd, ['hash-object', '-t', 'tree', '/dev/null']).trim()
  const heads = [...new Set(was.map((w) => w.head).filter((h) => typeof h === 'string'))]
  // rule: a new commit is diffed from its nearest merge base with a baseline HEAD (the one giving the fewest
  // files); with no shared history, from the primary checkout's baseline HEAD, or the empty tree when unborn
  const base = (sha) => {
    const bases = []
    for (const h of heads) {
      try {
        bases.push(git(cwd, ['merge-base', sha, h]).trim())
      } catch {} // exit 1: no common ancestor
    }
    if (bases.length === 0) return typeof was[0]?.head === 'string' ? was[0].head : EMPTY
    return bases.map((b) => ({ b, n: diffNames(cwd, b, sha).length })).sort((x, y) => x.n - y.n)[0].b
  }

  // the working trees and HEADs of the attributed checkouts that exist now
  for (const c of now) {
    if (!named.has(c.real) || !isDir(c.root)) continue
    // rule: a baseline record marked missing is no record: the checkout is new since the baseline
    const rec = was.find((w) => w.real === c.real)
    const before = rec && !rec.missing ? rec : undefined
    const old = before && typeof before.files === 'object' && before.files ? before.files : {}
    const nowFiles = listing(c.root)
    const staged = new Set(git(c.root, ['diff', '--cached', '--name-only', '--no-renames', '-z']).split('\0').filter(Boolean))
    const blobs = indexBlobs(c.root, staged)
    const oldBlobs = before && typeof before.index === 'object' && before.index ? before.index : {}
    for (const [f, h] of Object.entries(nowFiles)) {
      if (old[f] === h) continue
      add(c.root, f)
      // rule: the index is read too: a file whose index differs from HEAD is also read from the index (git show :path)
      if (staged.has(f)) add(c.root, f, ':', ':', c.root)
    }
    // rule: a file whose index entry differs from HEAD and whose index blob is not the one the baseline recorded
    // counts, read from the index, even when its disk copy is unchanged (restored byte for byte, or never touched)
    for (const [f, b] of Object.entries(blobs)) if (oldBlobs[f] !== b) add(c.root, f, ':', ':', c.root)
    for (const f of Object.keys(old)) if (!(f in nowFiles)) add(c.root, f)
    if (c.head && before && typeof before.head === 'string' && before.head !== c.head) {
      for (const f of diffNames(cwd, before.head, c.head)) add(c.root, f, c.head)
    }
    // rule: a checkout absent from the baseline (detached or not) has its HEAD measured like a new ref
    if (c.head && !before) for (const f of diffNames(cwd, base(c.head), c.head)) add(c.root, f, c.head)
  }

  // rule: refs, not only HEAD
  const refsNow = refs(cwd)
  const primary = now[0]
  const anyNamed = named.size > 0
  for (const [ref, sha] of Object.entries(refsNow)) {
    const old = baseline.refs[ref]
    if (old === sha || ref === 'refs/stash') continue // the stash reflog is measured entry by entry, below
    const holders = [...now, ...was].filter((c) => c.branch === ref)
    const attributed = !anyNamed || holders.length === 0 || holders.some((c) => named.has(c.real)) || (primary && named.has(primary.real))
    if (!attributed) continue
    const root = (holders.find((c) => isDir(c.root)) ?? holders[0] ?? primary)?.root ?? cwd
    for (const f of diffNames(cwd, typeof old === 'string' ? old : base(sha), sha)) add(root, f, sha)
  }
  // rule: every stash entry new since the baseline (not only the newest), measured like a moved ref: the diff from
  // its first parent, and every file of its untracked parent (the third parent) when it has one. No checkout holds
  // refs/stash, so these count whatever the transcript names.
  const stashRoot = primary?.root ?? cwd
  const stashesNow = 'refs/stash' in refsNow ? git(cwd, ['log', '-g', '--format=%H', 'refs/stash']).split('\n').filter(Boolean) : []
  for (const sha of stashesNow) {
    if (baseline.stashes.includes(sha)) continue
    const parents = git(cwd, ['rev-list', '--parents', '-n', '1', sha]).trim().split(' ')
    for (const f of diffNames(cwd, parents[1], sha)) add(stashRoot, f, sha)
    if (parents.length >= 3) for (const f of diffNames(cwd, parents[1], parents[2])) add(stashRoot, f, parents[2], sha) // the index commit
    if (parents.length >= 4) for (const f of git(cwd, ['ls-tree', '-r', '--name-only', '-z', parents[3]]).split('\0').filter(Boolean)) add(stashRoot, f, parents[3], sha) // the untracked parent holds no manifest, the stash does
  }
  return { files: [...info.keys()], info }
}

// Writes the file as it is at a commit, with the package.json and Cargo.toml of every directory above it, under a
// fresh folder of tmp, so the importing check can run on a file that is no longer on disk. Returns the path or null.
// A sha of ":" means the index of the checkout at `at` (git ls-files and git show :path, run there).
function fromGit(cwd, tmp, n, { sha, alt, rel, at: where }) {
  const dir = join(tmp, String(n))
  const put = (r, at) => {
    const index = at === ':'
    const found = index ? git(where, ['ls-files', '-z', '--', r]) : git(cwd, ['ls-tree', '-z', '--name-only', at, '--', r])
    if (found.split('\0')[0] !== r) return false
    mkdirSync(dirname(join(dir, r)), { recursive: true })
    writeFileSync(join(dir, r), git(index ? where : cwd, ['show', index ? `:${r}` : `${at}:${r}`]))
    return true
  }
  if (!put(rel, sha)) return null
  const parts = dirname(rel) === '.' ? [] : dirname(rel).split('/')
  for (let i = 0; i <= parts.length; i++) for (const m of ['package.json', 'Cargo.toml']) put(join(...parts.slice(0, i), m), alt)
  return { path: join(dir, rel), dir, rel }
}

function strings(v, out = []) {
  if (typeof v === 'string') out.push(v)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out)
  return out
}

// rule: evidence is only a successful context7 query-docs call, or a Read whose file_path lies
// inside an installed package (decision-31: a context7 id cited in the brief, or in a file the brief names, is
// not evidence). A Grep is never evidence (fail closed), a Glob is never evidence, and a Bash command
// is never evidence.
const MCP_ERR = /^\s*MCP error\b/i
const NO_FILE = /^\s*(?:<tool_use_error>\s*)?(?:Error:\s*)?(?:File does not exist|ENOENT|No such file or directory)/i
const NO_CONTENT = /^\s*(?:<system-reminder>\s*)?(?:Warning:\s*the file exists but\b|$)/i // the Read notices (offset past the end, empty file), bare or inside <system-reminder> as Claude Code writes the empty file one (measured on real transcripts 2026-12-01), and a blank result
const resultText = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => (typeof x?.text === 'string' ? x.text : '')).join('\n') : '')
const TARGETS = { Read: ['file_path'] } // rule: grep-never-evidence (a Grep is not a target, so it never becomes a call)

function analyse(lines, cwd, roots) {
  const evidence = { context7: 0, node_modules: 0, cargo_registry: 0 }
  let handback = false // the run called SubagentHandback, so its report was delivered
  const inputs = [] // every string of every tool input, for the checkout attribution
  const calls = [] // { id, kind } of every evidence candidate
  const failed = new Set() // tool_use ids whose tool_result is an error
  const results = new Map() // tool_use id -> text of its tool_result (a tool_use id with no entry has no result yet)
  let read = 0
  let bad = 0
  for (const line of lines) {
    if (!line.trim()) continue
    let obj
    try {
      obj = JSON.parse(line)
    } catch {
      bad++
      continue
    }
    read++
    const content = obj?.message?.content
    if (obj?.type === 'user' && Array.isArray(content)) {
      for (const b of content) if (b?.type === 'tool_result' && typeof b.tool_use_id === 'string' && (b.is_error === true || NO_FILE.test(resultText(b.content)))) failed.add(b.tool_use_id) // rule: errored-result-not-evidence
      for (const b of content) if (b?.type === 'tool_result' && typeof b.tool_use_id === 'string' && MCP_ERR.test(resultText(b.content))) failed.add(b.tool_use_id) // rule: mcp-error-text-not-evidence
      for (const b of content) if (b?.type === 'tool_result' && typeof b.tool_use_id === 'string') results.set(b.tool_use_id, resultText(b.content))
    }
    if (obj?.type !== 'assistant') continue
    if (!Array.isArray(content)) continue
    for (const b of content) {
      if (b?.type !== 'tool_use') continue
      const name = typeof b.name === 'string' ? b.name : ''
      const input = b.input && typeof b.input === 'object' ? b.input : {}
      strings(input, inputs)
      if (name === 'SubagentHandback') handback = true // rule: handback-in-transcript
      if (name === 'mcp__context7__query-docs') calls.push({ id: b.id, name, kind: 'context7' }) // rule: query-docs-only
      if (Object.hasOwn(TARGETS, name)) {
        const targets = TARGETS[name].map((k) => input[k]).filter((t) => typeof t === 'string' && t)
        if (targets.some(isCargoRegistry)) calls.push({ id: b.id, name, kind: 'cargo_registry' })
        else if (targets.some((t) => isNodeModules(t, cwd, roots))) calls.push({ id: b.id, name, kind: 'node_modules' })
      }
    }
  }
  // rule: a Read whose tool_result is an error, or says the file does not exist, is not evidence.
  // rule: a query-docs call counts only with a result in the transcript that is not an error (no result yet: not evidence)
  // The read-needs-content rule below: a Read counts only once its result is back and shows content: no result yet, a blank result
  // and the notices that start "Warning: the file exists but" (offset past the end, empty file) are not evidence.
  for (const c of calls) {
    if (typeof c.id === 'string' && failed.has(c.id)) continue
    const has = typeof c.id === 'string' && results.has(c.id)
    if (c.name === 'mcp__context7__query-docs' && !has) continue // rule: query-docs-needs-result
    if (c.name === 'Read' && (!has || NO_CONTENT.test(results.get(c.id)))) continue // rule: read-needs-content
    evidence[c.kind]++
  }
  return { evidence, strings: inputs, read, bad, handback }
}

// The measurement and the verdict of one run, as a record. input is the parsed hook input (or null);
// opts.transcript overrides input.agent_transcript_path. It reads the baseline and never deletes it: the SubagentStop
// hook (main below) deletes it unless it blocks, the handback gate leaves it, since the run is not over. Never throws.
export function evaluate(input, opts = {}) {
  const base = process.env.CLAUDE_PROJECT_DIR || process.cwd()
  const record = { date: new Date().toISOString(), agent_type: '', agent_id: '', lines_read: 0, bad_lines: 0, edited: [], unknown_targets: 0, packages: [], evidence: { context7: 0, node_modules: 0, cargo_registry: 0 }, handback: false, blocked: false, overridden: false, block_note: '', verdict: 'unreadable', reason: '' }
  try {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      record.reason = 'stdin is not a JSON object'
    } else {
      record.agent_type = typeof input.agent_type === 'string' ? input.agent_type : ''
      record.agent_id = typeof input.agent_id === 'string' ? input.agent_id : ''
      const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : base
      const baseline = loadBaseline(cwd, record.agent_id)
      const tp = opts.transcript ?? input.agent_transcript_path
      if (typeof tp !== 'string' || !tp) record.reason = 'no agent_transcript_path in the input'
      else if (!existsSync(tp) || !statSync(tp).isFile()) record.reason = 'the transcript file does not exist'
      else {
        let roots = []
        try {
          roots = [...checkouts(cwd), ...(baseline.data?.checkouts ?? []).filter((c) => c && typeof c.root === 'string')].map((c) => realOf(c.root))
        } catch {} // no git repo here: no root, no node_modules evidence; the edit list is unknown below anyway
        const r = analyse(readFileSync(tp, 'utf8').split('\n'), cwd, roots)
        record.lines_read = r.read
        record.bad_lines = r.bad
        record.evidence = r.evidence
        record.handback = r.handback
        if (r.read === 0) record.reason = 'no line of the transcript parses as JSON'
        else {
          let files = null
          let measured = null
          let why = baseline.error
          if (baseline.data) {
            try {
              measured = measure(baseline.data, cwd, r.strings)
              files = measured.files
            } catch (e) {
              why = `git failed while measuring: ${e?.message ?? e}`
            }
          }
          if (!files) {
            // rule: fail closed, an unknown edit list is never clean
            record.unknown_targets = 1
            record.reason = `edit list unknown: ${why}`
          } else {
            const cache = new Map()
            const seen = new Set()
            let tmp = null
            try {
              let n = 0
              for (const file of files) {
                const { disk, refs: from } = measured.info.get(file)
                const exists = existsSync(file) && statSync(file).isFile()
                // rule: a file from a ref change is read from its commit, never from disk; one that is also a
                // working tree change is read from both
                const reads = []
                if (disk && exists) reads.push({ readAs: file, limit: undefined, dir: null })
                for (const r of from) {
                  tmp ??= mkdtempSync(join(tmpdir(), 'lls-library-facts-'))
                  const g = fromGit(cwd, tmp, n++, r)
                  if (g) reads.push({ readAs: g.path, limit: g.dir, dir: g.dir, rel: g.rel })
                }
                record.edited.push({ file, source: 'measured', exists, ...(reads.some((x) => x.dir) ? { read_from_ref: true } : {}) })
                for (const rd of reads) {
                  let pk = []
                  try {
                    pk = packagesOf(rd.readAs, cache, rd.limit)
                  } catch {}
                  for (const p of pk) {
                    const manifest = rd.dir ? p.manifest.replace(rd.dir, file.slice(0, -(rd.rel.length + 1))) : p.manifest // a temp copy reports under its checkout root
                    const key = `${p.name}\0${manifest}`
                    if (!seen.has(key)) {
                      seen.add(key)
                      record.packages.push({ name: p.name, manifest, file })
                    }
                  }
                }
              }
            } finally {
              if (tmp) rmSync(tmp, { recursive: true, force: true })
            }
            // A successful query-docs call or an installed source read is the evidence (decision-31); a run with edited
            // package imports and neither is flag. A flag is a log line here; the block, if any, is the gate's at hand back or
            // this hook's at stop (main).
            const own = r.evidence.context7 + r.evidence.node_modules + r.evidence.cargo_registry // rule: own-query-or-source-read-is-evidence
            record.verdict = record.packages.length > 0 && own === 0 ? 'flag' : 'clean'
            record.reason = record.verdict === 'flag' ? `edited files import ${[...new Set(record.packages.map((p) => p.name))].join(', ')} and the transcript shows no successful context7 query-docs call and no installed source read` : ''
          }
        }
      }
    }
  } catch (e) {
    record.verdict = 'unreadable'
    record.reason = `the hook failed: ${e?.message ?? e}`
  }
  return record
}

// The deny and block reason: the same text at the hand back and at the structured output (the PreToolUse gate) and at
// the stop (below), except the point it names and the step the agent takes next: hand back again, call StructuredOutput
// again, or (a workflow builder, which has no hand back step) query context7 and finish again.
const STEPS = {
  SubagentHandback: { lead: 'Hand back denied once', step: 'hand back again', again: 'A second hand back is allowed.' },
  StructuredOutput: { lead: 'StructuredOutput call denied once', step: 'call StructuredOutput again', again: 'A second call is allowed.' },
  stop: { lead: 'Stop blocked once', step: 'finish again', again: 'A second stop is allowed.' },
}
export function reasonFor(names, point = 'SubagentHandback') {
  const list = names.join(', ')
  const { lead, step, again } = STEPS[point] ?? STEPS.SubagentHandback // rule: reason-names-the-step
  return `${lead}: the files you edited import ${list}, and this run shows no successful context7 query-docs call and no installed source read. CLAUDE.md requires every library or tool fact to come from context7 or the installed source. Query context7 now (mcp__context7__resolve-library-id, then mcp__context7__query-docs) for the facts you relied on about ${list}, label each fact in your report with its source (the context7 library id, or the installed source file), then ${step}. ${again}`
}

// The state file of a run (<git common dir>/lls-context7-gate/<agent_id>.json) holds one of three records: the gate's
// mark that it saw a hand back (seen), its denial (denied) or this hook's stop block (blocked). A run is refused once in
// total: only a denied or blocked record means a refusal was made. A file that cannot be read as JSON counts as a refusal
// (never trap a run).
export function refusedBefore(state) {
  try {
    const d = JSON.parse(readFileSync(state, 'utf8'))
    return Boolean(d && (d.denied || d.blocked))
  } catch {
    return true
  }
}

// The input's cwd, else the project dir: where the per agent files are looked up.
const cwdOf = (input) => (typeof input?.cwd === 'string' && input.cwd ? input.cwd : process.env.CLAUDE_PROJECT_DIR || process.cwd())

// The per agent file in <git common dir>/<folder>, or null when the agent_id is no file name or cwd is no git repo.
function agentFile(input, folder) {
  try {
    return agentFileAt(cwdOf(input), typeof input?.agent_id === 'string' ? input.agent_id : '', folder)
  } catch {
    return null
  }
}

// The run is over (or its stop is allowed): delete the baseline and the gate's denial state of this agent. Never throws.
function cleanUp(input) {
  try {
    const baseline = agentFile(input, 'lls-edit-baseline')
    if (baseline) rmSync(baseline, { force: true }) // rule: delete-baseline
    const state = agentFile(input, 'lls-context7-gate')
    if (state) rmSync(state, { force: true }) // rule: delete-gate-state
  } catch {}
}

// The stop block (LLS-65). A builder that delivers at its stop never goes through the PreToolUse gate: a run outside auto
// mode (SubagentHandback exists only in auto mode, context7 /websites/code_claude, tools reference) or one that never calls
// SubagentHandback or StructuredOutput. A run whose transcript has NO SubagentHandback call and whose verdict is flag is
// blocked ONCE: the denial
// state <git common dir>/lls-context7-gate/<agent_id>.json (the gate's own file) is written, and the next stop of
// that agent is allowed. stop_hook_active true allows too. A run that did hand back is never blocked: its report is
// already delivered. Returns the reason to block with, or null to allow; fills record.blocked, overridden, block_note.
function stopDecision(input, record) {
  if (record.verdict !== 'flag') return null // rule: block-only-on-flag
  if (record.handback) return null // rule: handback-never-blocked
  const state = agentFile(input, 'lls-context7-gate')
  if (!state) return (record.block_note = 'no usable agent_id or git dir for the state, so the stop is allowed'), null
  const marked = existsSync(state)
  if (marked && refusedBefore(state)) return (record.overridden = true), null // rule: second-stop-allowed
  if (marked) return (record.block_note = 'the gate saw this run hand back or deliver its output, so the stop is allowed'), null // rule: gate-delivery-allows-stop
  if (input.stop_hook_active === true) return (record.block_note = 'stop_hook_active is true with no earlier block of this run, so the stop is allowed'), null // rule: stop-hook-active-allows
  const names = [...new Set(record.packages.map((p) => p.name))]
  try {
    mkdirSync(dirname(state), { recursive: true })
    writeFileSync(state, `${JSON.stringify({ agent_id: record.agent_id, blocked: new Date().toISOString(), packages: names })}\n`)
  } catch (e) {
    return (record.block_note = `the block could not be recorded, so the stop is allowed: ${e?.message ?? e}`), null // rule: record-block-or-allow
  }
  record.blocked = true
  return reasonFor(names, 'stop') // rule: block-on-flag
}

function writeLog(base, record) {
  const dir = join(base, 'scratch', 'hooks')
  mkdirSync(dir, { recursive: true })
  appendFileSync(join(dir, 'library-facts.jsonl'), `${JSON.stringify(record)}\n`)
}

function main() {
  const base = process.env.CLAUDE_PROJECT_DIR || process.cwd()
  let input
  try {
    input = JSON.parse(readStdin())
  } catch {
    input = null
  }
  const record = evaluate(input)
  let reason = null
  try {
    reason = stopDecision(input, record)
    if (!reason) cleanUp(input) // rule: keep-state-while-blocked
    writeLog(base, record)
  } catch (e) {
    reason = null // rule: stop-fail-open
    record.blocked = false
    record.block_note = `the stop block failed, so the stop is allowed: ${e?.message ?? e}`
    cleanUp(input)
    try {
      writeLog(base, record)
    } catch {}
  }
  if (reason) process.stdout.write(`${JSON.stringify({ decision: 'block', reason })}\n`)
}

// Run as the SubagentStop hook only when started as a script; context7-gate.mjs imports evaluate and must not
// run it or exit.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) { // rule: run-only-as-script
  try {
    main()
  } catch {}
  process.exit(0)
}
