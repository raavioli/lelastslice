---
id: LLS-71
title: Timed tests and score history on the device
status: To Do
assignee: []
created_date: '2026-12-07T09:38:53Z'
updated_date: '2026-12-21T09:06:18Z'
labels:
  - web
milestone: m-1
dependencies:
  - LLS-70
priority: medium
type: feature
ordinal: 84000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 4c (docs/m1-plan.md). Architecture: scores and history stay on the device (Dexie).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A test with timeLimitMinutes shows a timer and submits when it runs out
- [ ] #2 Past scores are stored in Dexie, survive a reload and are listed on the test page
- [ ] #3 Playwright covers the timer and the history
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Spec by Fable 5.2, 2026-12-21, under decision-46, read at origin/main 647e0c7. It replaces the Opus draft at scratch/LLS-71/plan.md in the main checkout. The builder has this text and the repo; paths are from the repo root, commands run from `apps/web` unless they say otherwise.

**Goal.** A test whose bank carries `timeLimitMinutes` can be taken against a clock that submits the test when it runs out. A signed in learner's scores are kept on the device in Dexie and listed on the test page.

**Founder questions.** Build to the defaults.

1. Scores made while signed out. Default until the founder rules: nothing is saved while signed out and the page says "Sign in to keep your scores.", as decision-7 rules for progress; scores are cleared at sign out and at a change of account. The other answer (keep them for the next account, as decision-10) would hand a stranger's score to the next account on a shared device.
2. A bank with a limit. Default until the founder rules: the learner picks "Start timed: 20 minutes" or "Start untimed", as `packages/course-format/schemas/test.json` words the field; a way to take the test with no limit also serves WCAG 2.2.1 (inference).
3. Limits for real courses. Default until the founder rules: this ticket only reads the field. Measured 2026-12-21: `courses/sample/test.json` (20 minutes, 3 questions) is the only bank under `courses/` with a limit, so MATH 101 shows no clock until a curriculum ticket sets minutes; the demo uses the sample final.

**Design, fixed here.**

- The attempt in `sessionStorage` keeps its key (`lls.test.v1:...`) and its entry becomes `v: 2`: `{ id, seed, replies, submitted, mode, startedAt, deadline, finishedAt, keep }`. `id` is `crypto.randomUUID()` (docs/erd.md, `test_attempt.id`). `mode` is `'timed'`, `'untimed'` or `null` (not started; only a bank with a limit starts at `null`). `startedAt` and `finishedAt` are ISO strings or `null`; `deadline` is epoch milliseconds or `null`. `keep` is false exactly when the test was submitted while the auth state was `out`, so a score made signed out is never saved by a later sign in.
- The time left is always `deadline - Date.now()`, never a count of ticks, so a reload, a hidden tab or a closed Test window keep true time. A time out sets `finishedAt` to the deadline; "timed out" is derived as `mode === 'timed'` and `finishedAt` at or after the deadline.
- A score row is `{ id, courseSlug, testKey, timed, startedAt, finishedAt, correct, total }` in a new `scores` table of the `lls-progress` database; `id` is the attempt's id, and a second save of the same id changes nothing. `testKey` is `final` or `season/<season slug>`. Nothing goes to the server.
- The clock stays in view: it is the first child of the form, `position: sticky; top: 0`, not beside Submit as the draft had it, because a clock at the foot of 20 questions is never seen.

**Steps.** Each starts with its failing tests, run and seen to fail for the stated reason. Each rule line carries `// rule: <name>` and its control runs with `node ../../.github/scripts/rule-control.mjs FILE RULE [--with TEXT] -- COMMAND`, which must exit 0.

1. Pure logic. Builder: Cursor `composer-2.5` (no effort setting); enough because every function is pure and every test is named here.
   - Files: new `apps/web/src/testpage/timer.ts`, `timer.test.ts`, `history.ts`, `history.test.ts`; changed `apps/web/src/testpage/attempt.ts`, `attempt.test.ts`.
   - Tests first, `timer.test.ts`: "the deadline is the start plus the limit in minutes"; "the time left is the deadline less now, and zero once past it"; "the clock reads minutes and seconds, rounded up to the second" (`clockText`: 1 181 001 ms is "19:42", 61 000 is "1:01", 1 is "0:01", 0 is "0:00"); "a tick says 5 minutes left and 1 minute left once each, as the time left crosses them" (`crossed(before, now, limitMs)` gives 5, 1 or null; a mark is crossed when `before > mark >= now`; a mark not below the limit is never said; both crossed in one tick gives 1).
   - Tests first, `history.test.ts`: "names a test final, or season and its slug" (`testKeyOf`); "lists the newest first, 10 at most" (`recent(rows)` sorts by `finishedAt` descending); "builds the row of a finished attempt" (`rowOf(attempt, course, season, result)`; null when `finishedAt` or `startedAt` is null).
   - Tests first, `attempt.test.ts`: "a v1 entry loads as an untimed test in progress, with an id, never kept" (`mode: 'untimed'`, `deadline: null`, `finishedAt: null`, `keep: false`, a fresh id); "a v2 entry round trips its mode, deadline, times and id"; "a v2 entry with a mode, deadline or time of the wrong type reads as none". Update the existing round trip test to the new shape.
   - Change: the functions above; `loadAttempt` accepts `v` 1 or 2 and `saveAttempt` writes `v: 2`.
   - Controls: `time-left-from-deadline` in `timer.ts` with `--with` a line that returns the limit less nothing (time left test fails); `warning-said-once` deleted (crossing test fails); `v1-loads-untimed` in `attempt.ts` with `--with` a line returning null (v1 test fails); `history-newest-first` deleted (order test fails).
   - Proof: `pnpm exec vitest run src/testpage/timer.test.ts src/testpage/history.test.ts src/testpage/attempt.test.ts && pnpm typecheck`.
2. The `scores` table. Builder: Cursor `composer-2.5`; enough because three existing transactions gain one table and the two new methods copy the owner check of `mark`. Move up to Sonnet 5.5 only on a recorded failure.
   - Files: `apps/web/src/progress/store.ts`, `store.test.ts`.
   - Tests first, in `store.test.ts`: "a version 1 database opens at version 2 with its progress rows and an empty scores table" (make the database with plain `new Dexie(name).version(1).stores(...)`, put a row, close, open `ProgressDb(name)`, assert `db.verno === 2`, the row, and that a score saves); "saves a score for the signed in owner and lists it for its test only"; "the same id saved twice is one row, the first"; "saves nothing signed out" (`SignedOutError`, table empty); "refuses a score when the device belongs to another account" (`StaleSessionError`); "a change of account drops the scores"; "the same account keeps its scores"; "sign out clears the scores"; "a sign out refused for unpushed progress keeps the scores".
   - Change: keep the `version(1)` line and add `this.version(2).stores({ scores: 'id, [courseSlug+testKey]' })` (Dexie: a new version names only the changed tables; checked against the current Dexie docs, context7 holds none for 4.4.7); `scores!: Table<ScoreRow, string>`; `saveScore(row, expectOwner?: string | null): Promise<boolean>` in one `rw` transaction over `scores` and `meta` (signed out throws, owner checked, `get` then `add`); `scoresFor(course, testKey)` by the compound index; `db.scores.clear()` inside the transactions of `adoptUser` and `clearForSignOut`, which must list `db.scores`.
   - Controls: `scores-table-is-version-2` with `--with` the same table added to a second `version(1)` line (upgrade test fails on `verno`); `score-saved-once` deleted (duplicate test fails); `score-needs-owner` deleted (signed out test fails); `sign-out-clears-scores` deleted; `account-switch-clears-scores` deleted.
   - Proof: `pnpm exec vitest run src/progress && pnpm typecheck`.
3. The page: start, clock, time out, history. Builder: Claude Sonnet 5.5, medium effort, through the `lls-ui-builder` agent with the model named `sonnet` (decision-46); enough because the wording, roles and focus are all fixed below. This is the one step with learner facing judgement; anything not fixed here comes back to Fable as a question, not a guess.
   - Files: `apps/web/src/testpage/TestPage.tsx`, `TestPage.test.tsx`, `testpage.css`; new `apps/web/src/testpage/History.tsx`, `useScores.ts`, `History.test.tsx`.
   - What the learner sees. Bank with no limit: as today, plus the history. Bank with a limit, not started: the breadcrumb, title and the count sentence, then "Take it against the clock or with no clock.", then a group named "Start the test" with a primary button "Start timed: 20 minutes" ("1 minute" for 1) and a button "Start untimed"; no question and no Submit. Either button starts the test and moves focus to the title. Timed: the summary ends "20 minutes on the clock. Nothing is checked until you submit."; the clock is a `p` with `role="timer"` and the text "Time left: 19:42"; a second `p` with `role="status"` and `data-testid="test-clock-said"`, on the page and empty from the start, takes "5 minutes left." then "1 minute left.". At zero the test submits as it stands with no blanks warning, blanks are misses, focus moves to the score, and a `p` "Time is up." sits above the score heading, which names it with `aria-describedby`; it still shows after a reload. A timed test opened after its deadline submits at once. "Take a new test" on a bank with a limit returns to the start. Tick every second with `setInterval` and again on `visibilitychange`.
   - History: `History.tsx`, the last section of the page in every state, a `section` named by its `h2` "Your past scores". Signed out: "Sign in to keep your scores." While the account or the store is not ready (`useProgressReady`): the heading alone. No row: "No scores yet for this test." Else an `ol` named "Your past scores", newest first, 10 at most, each item a `time` with `dateTime` the ISO finish and the text of `Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })`, then ": 14 of 20, timed" or "untimed". `useScores(course, testKey)` reads `useAuth`, `useProgressStore` and `useProgressReady`, never opens Dexie while signed out, saves through `saveScore` with the account id, lists again after a save, and on `StaleSessionError` calls `refresh()` and saves nothing.
   - Saving: submitting sets `finishedAt` and `keep` (false only when the auth state is `out`). An effect saves the row once `submitted`, `keep`, a `finishedAt`, a signed in account and a ready store all hold.
   - Tests first, `TestPage.test.tsx` (signed out, no Dexie; fake only the clock with `vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })`, and confirm the option in the Vitest 5 docs through context7): "a bank with a limit shows both ways to start and no question"; "a bank with no limit starts at once, with no start buttons"; "Start untimed shows the questions and no clock"; "Start timed shows the time left, counting down"; "says 5 minutes left and 1 minute left once each"; "at the deadline it submits with blanks as misses, with no warning, says Time is up and moves focus to the score"; "a timed test read back after its deadline is scored at once"; "a reload mid test keeps the deadline it started with"; "Take a new test returns to the start". Existing tests keep passing unchanged, since `BANK` has no limit.
   - Tests first, `History.test.tsx` (real timers, `import 'fake-indexeddb/auto'`, the page inside `AuthProvider` and `ProgressProvider`, the API stubbed as the signed in cases of `apps/web/src/windows/content.test.tsx` do): "signed out it says to sign in and saves nothing"; "signed in with no score it says none yet"; "a submitted test adds one row, and a second render of the same attempt adds none"; "a test submitted signed out is not saved when an account signs in afterwards"; "lists this test's scores only, timed and untimed named".
   - CSS: `.test-clock` sticky at the top of the form on the paper background, one line; `.test-q { scroll-margin-top }` so a focused question is not hidden under it; the start buttons wrap at 390 px.
   - Controls: `timed-test-submits-at-deadline` deleted (time out test fails); `time-out-skips-blanks-warning` with `--with` a call of the blanks path (time out test fails); `clock-reads-stored-deadline` with `--with` a deadline counted from now (reload test fails); `score-saved-only-when-kept` with `--with` a condition that drops `keep` (signed out then sign in test fails); `limit-offers-both-starts` deleted (start test fails).
   - Proof: `pnpm exec vitest run src/testpage src/windows && pnpm typecheck`.
4. Playwright and axe. Builder: Claude Sonnet 5.5, medium effort, `lls-implementer`; enough because the specs follow patterns already in `apps/web/e2e`.
   - Files: `apps/web/e2e/testpage.spec.ts`.
   - First: the two existing specs that open the sample final ("the final exam, by keyboard alone" and the comma spec) now meet the start; reach "Start untimed" (by keyboard in the first) and go on. Run them red before the change, green after.
   - New specs: "a timed final counts down, keeps its time over a reload and submits itself" (`page.clock.install({ time })` before `goto`, as `e2e/sky.spec.ts`; start timed; answer one question right; `runFor('05:00')`, clock near 15:00; reload, clock at or under 15:00; `runFor('15:00')`; "Time is up." shows, the score is focused, no "Submit anyway"; Playwright 1.64.1 docs: `runFor` takes "mm:ss" and fires every timer); "signed in, a score is listed, survives a reload and is not saved twice" (`/api/me` answered as in `e2e/episodes.spec.ts`; none yet; submit; one row "0 of 3, untimed"; reload, still one; a new test, two rows, newest first); "signed out, the page says to sign in and keeps nothing". Inside the 390 and 1280 loop: axe with `expectNoSeriousViolations` on the start, on a timed test with the clock, and on a scored test with history signed in; no sideways scroll in each; the clock is in the viewport after scrolling to the last question of the sample final.
   - Control: in `TestPage.tsx`, `timed-test-submits-at-deadline` deleted, with `-- pnpm exec playwright test e2e/testpage.spec.ts -g "timed final"` (must fail).
   - Proof: `pnpm exec playwright test e2e/testpage.spec.ts e2e/accessibility.spec.ts`.
5. Docs. Builder: Claude Haiku 5.5; enough because each edit is named here. Fable checks the wording.
   - `docs/specs/practice-tests.md`: the status line and the opening of "The test page" name LLS-71; "Taking it" gains the start, the two summaries, the clock, the two status lines and the time out; a new "Past scores" section; "What is kept" gives the v2 entry, the `scores` table, the signed out rule with decision-7, and that nothing is sent to the server.
   - `docs/specs/synced-progress.md`: the out of scope bullet says attempts are kept on the device as `scores` and not synced; the local store line names the table and version 2.
   - `docs/architecture.md`: the practice tests bullet drops "until that slice lands"; a dated update line says LLS-71 landed, as the 2026-12-19 update does.
   - Proof, from the repo root: `markdownlint-cli2 docs/specs/practice-tests.md docs/specs/synced-progress.md docs/architecture.md`; no dash glyph and no hyphen joining two words in prose.

**Done when.**

- `pnpm test`, `pnpm typecheck`, `pnpm build`, and `pnpm exec playwright test e2e/testpage.spec.ts e2e/accessibility.spec.ts` pass; `node .github/scripts/rule-control.mjs lint` from the repo root is clean; every control above exited 0 and its output shows the named test failing on its own assertion; then the ci-local skill passes for the changed paths.
- Exercised by hand on the sample final at 390 and 1280 px: timed to a time out, untimed, a reload mid test, signed in and signed out.
- Review: Fable reviews all the work against this spec (decision-46), beside a cross family pass on Cursor `grok-4.7` at high, a family that built nothing here; repeat until a pass has no high or medium finding (decision-32). Then one PR; the founder merges.
- Left out, each a follow up: syncing scores to the server (`test_attempt`, `test_score`), per question `answer` rows, `content_rev`, a best score on the Roadmap, limits on MATH 101 banks (question 3), pausing a timed test. A version 2 database cannot be opened by an older build, so roll forward only.

**Acceptance criteria, proposed wording** (out of date against the schema and decision-7; the list above is not edited until the founder agrees):

1. A test whose bank has `timeLimitMinutes` offers a timed start and an untimed start; taken timed it shows the time left and submits itself when the time runs out, blanks counted as misses.
2. A signed in learner's past scores are stored in Dexie, survive a reload and are listed on the test page, newest first; signed out, nothing is kept and the page says so (decision-7).
3. Playwright covers the timer on the sample final with a fake clock, and the history signed in and signed out, with axe on the start, the clock and the history.
<!-- SECTION:PLAN:END -->
