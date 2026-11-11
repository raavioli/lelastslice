# Learning log

The Le Last Slice learning log: every break, and every approach that proved
good, written by the session that saw it. The founder chose this folder on
2026-11-10 (LLS-14), in place of the isogridz wiki clone this repo no longer
carries.

## Layout

- `mistakes/` holds the breaks.
- `practices/` holds the approaches that proved good.

Each session writes its own shard in each folder, named
`YYYY-MM-DD-<first 8 characters of the session id>.md`, and never edits
another session's shard. One writer per file means two sessions never
overwrite each other.

## Fields

A mistake entry has five fields:

1. What happened
2. Root cause
3. Consequence
4. Prevention
5. Cluster class

A practice entry has five fields:

1. Type
2. Domain
3. Trigger
4. Practice
5. Evidence

Counts across entries are never typed by hand; derive them with
`bash .claude/skills/lls-learning-log/counts.sh`.

## Writing an entry

Use the `lls-learning-log` skill. Its `lane.sh` gives each session its own
worktree for its shards. It refuses a lane that would be the main checkout
and a run from the old isogridz wiki clone (by repo root or working
directory). Only the top level session runs it and writes shards; a
subagent reports what to log to its parent session, which writes the shard.
Call it by its absolute path, so it works from any subfolder; the repo root
is the parent of the output of
`git rev-parse --path-format=absolute --git-common-dir`.
