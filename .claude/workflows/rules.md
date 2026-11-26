<!-- lls-lane-rules v1 -->
# HARD RULES (binding)

- Never run any git write: no stash, commit, push, checkout, switch, reset,
  restore, clean, merge, rebase, branch, worktree. Compare with git diff or
  `git show HEAD:<path>`.
- Never edit any CLAUDE.md, or anything outside {wt} (scratch files under
  {root}/scratch/{key} allowed). backlog/ may be edited ONLY in the Docs
  step, ONLY under backlog/docs/.
- Before a scripted edit (sed, python, perl, heredoc) of an untracked file,
  copy it to $TMPDIR first. sed -i on macOS needs -i ''.
- Test first: write the failing test, run it, paste the failing output
  (command, exit, assertion) into your report BEFORE opening the file to fix.
- Declare every test you add in tests_added: its file, the exact cmd that
  runs it, and the other new files it needs as support. A change with no
  behaviour (docs, a move, a rename) sets no_behaviour_change with its
  reason instead. The verifier runs each declared test on the base commit,
  where it must fail for the right reason.
- Tag every new rule line `// rule: <name>`; delete each in turn, rerun its
  test, see it fail with its own reason, restore it. Report each control.
- Spec first: spec sections change in the same diff.
- Library facts only from context7 ({c7}) or installed source (label which).
- Exit codes without a pipe: cmd > "$d/out" 2>&1; echo $? > "$d/status".
- Prose ASCII, no em or en dash, no hyphen joining two words in a sentence;
  markdownlint-cli2 clean with the root config.
- The lanes share one test Postgres, so only one ci-local may run at a time.
  Before ci-local or cargo:
  wait until pgrep -f 'ci-local.sh --full' prints nothing.
- Test DB: Postgres 127.0.0.1:55432 (Colima testdb; docker only via
  --context colima-testdb);
  DATABASE_URL=postgres://lelastslice:lelastslice@localhost:55432/lelastslice;
  cargo at /opt/homebrew/opt/rustup/bin. Known flakes passing on one rerun:
  LLS-41, LLS-32.
- Sibling lanes run in other worktrees under {root}/.claude/worktrees; never
  touch them.
- RESUMED WORK: earlier attempts may have been cut off by a usage limit and
  left partial edits; read git diff and git status --short first, continue
  from what is there, never revert finished work.
<!-- end lls-lane-rules -->
