---
name: lls-learning-log
description: Le Last Slice's own learning log. Use it in this repo instead of the global learning-log skill, to write a session's mistake or proven practice into docs/learning-log and get the counts. Invoke after any mistake, correction, retraction, or approach that demonstrably worked, and before compacting or ending a session that had either.
---

# Le Last Slice learning log

The log is `docs/learning-log/` in this repo, with two halves. Use this
skill here, not the global `learning-log` skill, which writes to the
isogridz wiki. The layout and fields are in `docs/learning-log/README.md`.

## The two halves

- `docs/learning-log/mistakes/` holds every break. An entry has five
  fields: 1. What happened, 2. Root cause, 3. Consequence, 4. Prevention,
  5. Cluster class.
- `docs/learning-log/practices/` holds every approach that proved good. An
  entry has five fields: 1. Type, 2. Domain, 3. Trigger, 4. Practice,
  5. Evidence.

One entry is one second level heading (two hash marks), with its five fields
as a numbered list under it. Write one shard per session per half, named
`YYYY-MM-DD-<session id first 8>.md`, and never edit another session's shard.
One writer per file means two sessions never overwrite each other.

## Where to write

In this session's own worktree, never the main checkout and never
`.claude/isogridz-wiki` (the old clone, removed by founder ruling). Get
the worktree from the lane script, run as its own command. The script
lives in the main checkout, so bring the main checkout current first: in
it, `git fetch origin`, then `git merge --ff-only origin/main`, which the
main guard hook allows. Call the script by its absolute path, so it works
from any worktree or subfolder of this repo: the repo root is the parent
of the output of `git rev-parse --path-format=absolute --git-common-dir`.

```bash
bash <repo root>/.claude/skills/lls-learning-log/lane.sh [session id first 8]
```

The id is the argument, or else the first 8 characters of
`$CLAUDE_CODE_SESSION_ID`. The script prints `lane: <absolute path>`, a
worktree at `<repo root>/.claude/worktrees/learning-log-<id>` on branch
`docs/learning-log-<id>`. A new branch starts from origin's copy of that
branch when origin has it, so earlier shards come back, and otherwise from
a freshly fetched `origin/main`. A rerun reattaches. It never resets or
deletes a branch and never prunes other worktrees. It refuses:

- an id that is not 8 hex characters;
- a lane that would be the main checkout, and a lane path that holds
  another repo's checkout;
- a branch already checked out in another worktree;
- a plain folder with content at the lane path (an empty one is used);
- a run from the old isogridz wiki clone, by repo root or by working
  directory.

Only the top level session runs `lane.sh` and writes shards. A subagent
shares its parent's session id, so it would write into the parent's shard;
it reports what to log to its parent session instead, which writes it, so
there is one writer per file.

Each Bash command is a fresh shell, so start every later step by doing
`cd` into the printed path. Write the shards there.

## Counts

Never type a total. From the lane, run:

```bash
bash <repo root>/.claude/skills/lls-learning-log/counts.sh
```

It derives the mistake entries, the practice entries, the shards, and the
mistake count per cluster class (the text of field 5) from the shards.
Pass a log folder to count somewhere else.

## Landing

Leave the shards uncommitted in the lane until the founder approves, and
name the paths. At a compaction or the end of a session without approval,
the handover memory names the lane path, so nothing is lost. On approval,
commit them and open a docs pull request. The founder never runs git:
after the founder's approval, Claude merges it.

## Tests

`bash .claude/skills/lls-learning-log/lane.test.sh` and
`bash .claude/skills/lls-learning-log/counts.test.sh` run in the
`tooling` job of CI and in `ci-local`.
