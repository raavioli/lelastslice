# Work queue: Essential Maths

Course work waiting to be drafted. Since 2026-11-11 the repo board holds
code tickets only (backlog doc-1), so course content work is queued here,
in the course's own folder. Each item is drafted by the pipeline in
[pipeline.md](pipeline.md): Fable drafts the story and the kitchen
mechanisms; Opus drafts the maths and the fact ticket and runs every
correctness review. A code change an item needs is a board ticket of its
own, named in the item.

An item leaves this file when its episodes land on `main`; the pull request
that lands them deletes the item.

## 1. Redraft episodes 1.1, 1.2 and 2.1 from the story bible

Was board ticket LLS-3. The founder chose this as the next story task on
2026-11-07.

Redraft episodes 1.1, 1.2 and 2.1 from [story-bible.md](story-bible.md)
and [visual-spec.md](visual-spec.md), to the story rubric and pipeline.md
sections 3 and 4. The old 2.1 worktree
`.claude/worktrees/agent-a3e0228b152962771` (uncommitted, based on
`61972eb`) is read for its figures only, then removed.

Done when:

1. Each of the three episodes is redrafted to the story bible, with its
   lesson field.
2. Figures follow visual-spec.md, one per beat plus one per concept; new
   kit pieces go in `brand/illustrations/kit` via kit-gen.
3. 1.2 uses the chili flake, not salt, and the outline says so.
4. The old 2.1 worktree is removed once its figures are read.

Needs code first: LLS-30, a figure on flash cards in the course format
(tests stay text). It was criterion 3 of LLS-3.
