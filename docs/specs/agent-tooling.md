# Agent tooling

Scripts under `.claude/bin/` and PreToolUse hooks under `.claude/hooks/` guard how
lanes and Cursor runs behave in this repo.

## Lane worktrees

Besides the main checkout, this repository allows at most eight linked
worktrees: up to six Claude lanes and up to two Cursor lanes (founder
2026-12-14, raised from six). A lane folder name under
`.claude/worktrees/` must match one of:

- `lls-<ticket>-<description>`, where `<ticket>` is one or more ticket numbers
  joined with hyphens (for example `lls-112-113-lane-and-model-checks`)
- `learning-log-<8 hex>`
- `board-<id>-<word>`

The PreToolUse Bash hook `.claude/hooks/pre-tool-use/bash/lane-guard.sh` reads
`git worktree add` in an agent Bash command. When the add would create a ninth
linked worktree, or the new folder name breaks the name rule, it answers `ask`
with a reason. It never answers `deny`. When a command holds `git worktree add`
but the hook cannot work out the folder name or the repository (no path word, no
repository to count, or a lane count that fails), it answers `ask` with a reason
that starts `unknown shape:`. In the guard tests' vocabulary, "refused" means
`ask` here. Otherwise it is silent ("allowed").

The hook looks through the command prefixes `timeout [-s SIG] DURATION`,
`nice [-n N]`, `env [-u NAME] [NAME=VALUE...]`, `time`, `exec`, `command`,
`sudo` and `nohup` before `git`. `--orphan` is a plain flag of `git worktree add`
(the next word is the path), and a trailing slash on the path does not make the
folder name empty. It fails open only for a missing `jq` or a hook payload
`jq` cannot read: it prints a warning on stderr and exits 0, so it never
blocks a Bash call.

Test: `bash .claude/hooks/pre-tool-use/bash/lane-guard.test.sh`

## Cursor model smoke test

"Cursor" means the non Claude models available through the Cursor CLI binary
that `run-agent.sh` uses (`$HOME/.local/bin/agent` by default).

`.claude/bin/cursor-models.sh` lists models (`--list-models`), drops every id
that starts with `claude-`, smoke tests each remaining model with a one word
prompt in print and ask mode with JSON output, and writes the date, passing ids
and failing ids with a first error line to `lls-cursor-models.json` in the
repository git common dir. With `--cached` it prints the cached passing list when
the cache is under seven days old; otherwise it exits 3 and says the cache is
stale. `auto` is never on the passing list: it routes to a model nobody can
verify. When no model is parsed from the list it exits 1 with a message and
leaves the cache as it was. The cache is written to a temp file in the same
folder and then moved into place.

`run-agent.sh` with `--runtime cursor` refuses exit 2 before calling the CLI
when `--model` is missing (Cursor's default can route to a claude model), is
`auto` (its routing cannot be verified), names a `claude-` id, or names an id that
is not on a cache under seven days old. The message names the passing models,
joined as `a, b, c`, and the command to refresh the cache. A model id is matched
as a plain string, so a double quote in it cannot change the cache lookup.

The tests that make a scratch git repository unset `GIT_DIR` and its siblings and
refuse to write unless `git rev-parse --absolute-git-dir` lies under the scratch
folder.

Tests: `bash .claude/bin/cursor-models.test.sh`, `bash .claude/bin/run-agent.test.sh`
