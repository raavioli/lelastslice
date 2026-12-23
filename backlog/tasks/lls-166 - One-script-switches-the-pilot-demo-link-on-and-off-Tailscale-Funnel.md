---
id: LLS-166
title: One script switches the pilot demo link on and off (Tailscale Funnel)
status: Done
assignee:
  - '@claude'
created_date: '2026-12-22T09:38:08Z'
updated_date: '2026-12-23T08:58:19Z'
labels:
  - deploy
dependencies: []
priority: high
ordinal: 174000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-12-22 (decision-48): show the pilot to friends and the pilot group through Tailscale Funnel, switched on only for a demo and off after. The pilot web port 127.0.0.1:8181 also serves /api and the videos, so one Funnel target carries the whole app. Tailscale is installed and signed in on the founder's machine; Funnel is off today. Add one script, deploy/demo-link.sh, with on, off and status, and a test with tailscale and gh stubbed on PATH. The on step refuses while the feedback address is missing (founder ruling 2026-12-22 on LLS-162, the product page: the check sits at the demo switch, never in the image build), and while the pilot fails its smoke check (deploy/smoke.sh). Facts on the CLI come from the Tailscale docs via context7 (2026-12-22): tailscale funnel --bg PORT, the same command with off appended, tailscale funnel status --json, tailscale funnel reset. Friends still cannot sign in (no real mail, LLS-75); the product page says so. Filed at the founder's request 2026-12-22; Fable writes the spec at pick up (decision-46).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 deploy/demo-link.sh on opens a Funnel to 127.0.0.1:8181 in the background and prints the https address; off closes it; status says open or closed; after off, tailscale funnel status shows no Funnel, asserted in the same run
- [x] #2 on refuses, naming the reason, when the repository variable FEEDBACK_ADDRESS is empty or the served web bundle does not contain that address, and when deploy/smoke.sh fails on the pilot
- [x] #3 deploy/demo-link.test.sh covers on, off, status and each refusal with tailscale, gh and curl stubbed on PATH, each refusal with a negative control; it runs in CI beside the other deploy tests
- [ ] #4 A walk on the real machine: on, the address opens the product page from a phone off the home network, off, the address no longer answers
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
`deploy/demo-link.sh` opens and closes the pilot demo link (decision-48).
Rulings are settled. "Measured" means run on this machine on 2026-12-22.

## Part A: what the script prints

Every line starts `demo link:`. NAME is this machine's ts.net name.

```text
on, all checks pass (exit 0)
  demo link: the feedback address is set (FEEDBACK_ADDRESS)
  demo link: the pilot serves the feedback address
  demo link: the pilot passes its smoke check
  demo link: OPEN at https://NAME/
  demo link: the product page is https://NAME/place/pizza
  demo link: anyone with the address can reach the pilot.
  demo link: it closes by itself in 120 minutes.
  demo link: run "bash deploy/demo-link.sh off" when the demo ends.

on, refused (exit 1; every failed check is named, Funnel is never called)
  demo link: REFUSED, the feedback address is not set. The repository
    variable FEEDBACK_ADDRESS is empty or missing (gh said: TEXT).
  demo link: REFUSED, the pilot does not serve the feedback address. No
    script that http://127.0.0.1:8181/ loads contains it. Publish and deploy
    a main commit built after the address was set (docs/deploy.md, "Deploy
    a main commit").
  demo link: REFUSED, the pilot does not answer at http://127.0.0.1:8181/.
  demo link: REFUSED, the pilot fails its smoke check:
    (the smoke script's own lines, indented)
  demo link: not opened. Fix what is named above, then run on again.

on, Tailscale fails after the checks pass (exit 1)
  demo link: FAILED, Tailscale did not open the Funnel: TEXT
  demo link: FAILED, Tailscale did not finish within 30 seconds. It may be
    waiting for Funnel to be allowed on this tailnet. It said: TEXT
    See docs/deploy.md, "Show the pilot: the demo link", first use.
  demo link: FAILED, Tailscale gave no ts.net name for this machine.
  demo link: FAILED, the timer that closes the link did not start.
  demo link: closed again.

off
  demo link: CLOSED. Tailscale shows no Funnel.              (exit 0)
  demo link: already closed. Tailscale shows no Funnel.      (exit 0)
  demo link: the timer is cancelled.          (added when one was running)
  demo link: off left a Funnel showing, so every Serve and Funnel
    setting on this machine was reset.        (then CLOSED, exit 0)
  demo link: STILL OPEN after off and reset. Quit Tailscale now, then
    run "bash deploy/demo-link.sh status".                   (exit 1)

status
  demo link: OPEN at https://NAME/, closes by itself in N minutes (exit 0)
  demo link: OPEN at https://NAME/, and NO timer is running. Run
    "bash deploy/demo-link.sh off" when the demo ends.       (exit 0)
  demo link: closed                                          (exit 0)
  demo link: UNKNOWN, Tailscale did not answer: TEXT         (exit 1)

usage and tools (exit 2)
  usage: demo-link.sh on|off|status
  demo link: REFUSED, TOOL is not installed
```

## Part B: the build

Lane `lls-166-demo-link`, branch `feat/lls-166-demo-link`, by pull request.

### Files

1. `deploy/demo-link.test.sh`, new, written and seen failing first.
2. `deploy/demo-link.sh`, new, `set -u`, with a comment header in the style
   of `deploy/deploy-local.sh`: commands, refusals, exit codes, test file.
3. `.github/workflows/ci.yml`, job `tooling`: add
   `- run: bash deploy/demo-link.test.sh` after the
   `deploy/deploy-local.test.sh` step.
4. `.claude/skills/ci-local/ci-local.sh`: the same step in the step list
   and in the case that maps deploy tests to `tooling`;
   `bash .claude/skills/ci-local/ci-local.test.sh` fails while they differ.
5. Docs, last section of this part.

### The script, exactly

Settings: `ROOT=${LLS_REPO_ROOT:-...}` and `smoke=${LLS_SMOKE:-$ROOT/deploy/smoke.sh}`
as in `deploy/deploy-local.sh`. Constants: web `http://127.0.0.1:8181`,
health `http://127.0.0.1:8180/healthz`, Funnel target `8181`. Needs
`tailscale`, `jq` always; `gh`, `curl` for on. Read only standard output of
`tailscale` as JSON: it prints a version warning on standard error (measured).

- `is_open`: `tailscale funnel status --json`, then
  `jq -e '[.AllowFunnel // {} | .[]] | any'`. No parse means UNKNOWN.
- `is_shut`: not open, and
  `jq -e 'tostring | contains("127.0.0.1:8181") | not'` on the same JSON. A
  closed machine prints `{}` (measured).
- `address`: `tailscale status --json | jq -r '.Self.DNSName // ""'`, with
  the trailing dot removed, printed as `https://NAME/`. Empty is a failure.

`on` runs all three checks, prints every failed one, and calls
`tailscale funnel` only when none failed:

1. Variable: `value=$(cd "$ROOT" && gh variable get FEEDBACK_ADDRESS 2>&1)`.
   Refuse when gh exits non zero (an unset variable exits 1 with
   `variable FEEDBACK_ADDRESS was not found`, measured) or when the value,
   trimmed of spaces, is empty. Quote gh's text in the refusal.
2. Bundle, skipped with the variable refusal standing when 1 failed: fetch
   `http://127.0.0.1:8181/` with `curl -fsS --max-time 10`; a failure is the
   "does not answer" refusal. Collect every `/assets/NAME.js` the page names
   (`grep -oE '/assets/[A-Za-z0-9_.-]+\.js'`). Fetch each; pass on the
   first file where `grep -qF -- "$value"` matches. Add each
   `assets/NAME.js` a fetched file names to the queue once (Vite names its
   lazy chunks that way, measured in a built bundle); stop at 200 files.
   Never look for `mailto:`.
3. Smoke: `bash "$smoke" http://127.0.0.1:8181 http://127.0.0.1:8180/healthz`,
   run with `bash`, never as an executable. Non zero refuses, with its output.

Then open, with a time limit so a first use approval prompt cannot hang
it: run `tailscale funnel --bg 8181 </dev/null >"$tmp" 2>&1 &`, then poll
`kill -0` once a second for at most `${LLS_DEMO_OPEN_WAIT:-30}` seconds. No
`timeout` command: stock macOS has none. Still running at the limit: kill
it, run the off steps, print the "did not finish" line with its output
(which may hold the approval link) and exit 1. Postcondition in the same
run: `is_open` holds and `address` is not empty; otherwise run the off
steps, print the FAILED lines and exit 1.

The timer (founder 2026-12-22: the link closes by itself after 2 hours).
State folder as in `deploy/deploy-local.sh`:
`${LLS_PILOT_STATE:-GIT_COMMON_DIR/lls-pilot}`. After the link is open, on
cancels any earlier timer, works out
`deadline=$(( $(date +%s) + ${LLS_DEMO_LIMIT_SECONDS:-7200} ))` and starts
`nohup bash "$0" timer "$deadline" >>"$state_dir/demo-link.log" 2>&1 &`,
then writes `PID DEADLINE` to `$state_dir/demo-link.timer`. `timer` is an
internal command, absent from the usage line: it loops
`sleep "${LLS_DEMO_TICK:-30}"` until `date +%s` reaches the deadline (a
loop on the clock, so a Mac that slept closes the link as it wakes), then
runs `LLS_DEMO_FROM_TIMER=1 bash "$0" off`. Postcondition in the same run:
the timer file exists and `kill -0 PID` holds; otherwise run the off steps,
print the timer FAILED line and exit 1. The link is never left open
without a timer by on.

`off`: first cancel the timer, unless `LLS_DEMO_FROM_TIMER=1`: read the
file, and kill PID only when `ps -p PID -o command=` names
`demo-link.sh timer` (a reused pid is left alone); remove the file either
way. Then, when `is_shut` already holds, print "already closed". Otherwise
run `tailscale funnel --bg 8181 off`. When `is_shut` still does not hold,
or status cannot be read, run `tailscale funnel reset` without asking
(founder 2026-12-22) and print the reset line. Assert `is_shut` in the
same run: CLOSED and exit 0, or STILL OPEN and exit 1.

`status`: `is_open` prints OPEN with the address and the minutes left,
`(deadline - now + 59) / 60`, read from the timer file while its PID is a
live timer; open with no live timer prints the NO timer line. A readable
closed state prints closed, anything else UNKNOWN.

### The failing tests first

Style of `deploy/deploy-local.test.sh`: `ok`, `fail`, `must`, `has`, `lacks`,
`fresh`, scenario functions that take the script path, a `mutant` helper,
shellcheck at the end, `all passed` or `N failed` with exit 1. Stubs in
`$TMP/bin`, first on PATH, each appending its arguments to `$STUB_DIR/calls`:

- `tailscale`: prints a warning line on standard error on every call.
  `funnel --bg 8181` creates `$STUB_DIR/funnel-on` (`STUB_FUNNEL_FAIL=yes`
  exits 1; `STUB_FUNNEL_SILENT=yes` exits 0 and creates nothing;
  `STUB_FUNNEL_HANG=yes` prints `To enable Funnel, visit: https://x.example`
  and sleeps 8 seconds, creating nothing).
  `funnel --bg 8181 off` removes it unless `STUB_OFF_STICKS=yes`.
  `funnel reset` removes it unless `STUB_RESET_STICKS=yes`.
  `funnel status --json` prints `{}` or the open fixture.
  `status --json` prints `{"Self":{"DNSName":"pilot-mac.example.ts.net."}}`
  (`STUB_NO_NAME=yes` prints `{"Self":{}}`). Anything else exits 99.
- Open fixture, from memory and NOT verified, replaced by the real output in
  Part C step 4:
  `{"TCP":{"443":{"HTTPS":true}},"Web":{"pilot-mac.example.ts.net:443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:8181"}}}},"AllowFunnel":{"pilot-mac.example.ts.net:443":true}}`
- `gh`: `variable get FEEDBACK_ADDRESS` prints `$STUB_ADDRESS`; with
  `STUB_GH_UNSET=yes` it prints `variable FEEDBACK_ADDRESS was not found`
  on standard error and exits 1.
- `curl`: takes the last argument as the address and prints the file under
  `$STUB_DIR/site` for its path (`/` is `index.html`); a missing file exits 22.
- Smoke: `$TMP/smoke.sh`, mode 644, passed through `LLS_SMOKE`; fails when
  `STUB_SMOKE_FAIL=yes`, printing `smoke: FAIL catalogue`.

`fresh` builds a healthy site: `index.html` naming `/assets/index-a.js`, and
that file holding `mailto:card@example.org`, with `STUB_ADDRESS=card@example.org`.
Every run passes `LLS_PILOT_STATE="$TMP/state"`, `LLS_DEMO_TICK=1` and
`LLS_DEMO_OPEN_WAIT=2`. The exit trap kills any timer a scenario left.

| Scenario | Asserts |
| --- | --- |
| `sc_on_opens` | exit 0, OPEN line with `https://pilot-mac.example.ts.net/`, calls hold `funnel --bg 8181`, smoke got both addresses |
| `sc_on_variable_unset` | exit 1, names FEEDBACK_ADDRESS and gh's text, calls lack `funnel --bg` |
| `sc_on_variable_blank` | the same with `STUB_ADDRESS='  '` |
| `sc_on_bundle_lacks` | bundle holds `mailto:other@example.org` only: exit 1, "does not serve", no Funnel call |
| `sc_on_lazy_chunk` | address only in `assets/page-b.js`, named by the entry: exit 0 |
| `sc_on_pilot_down` | no `index.html`: exit 1, "does not answer", no Funnel call |
| `sc_on_smoke_fails` | exit 1, the smoke line shown, no Funnel call |
| `sc_on_two_reasons` | bundle lacks and smoke fails: both named |
| `sc_on_funnel_fails`, `sc_on_funnel_silent`, `sc_on_no_name` | exit 1, FAILED, off was called, `funnel-on` absent |
| `sc_off_closes` | after on: exit 0, CLOSED, `funnel-on` absent |
| `sc_off_already_closed` | exit 0, "already closed", no `off` call |
| `sc_on_funnel_hangs` | `STUB_FUNNEL_HANG`: exit 1 in under 6 seconds, "did not finish within", the stub's link shown, no stub left running, no timer file |
| `sc_off_resets` | `STUB_OFF_STICKS`: calls hold `funnel reset`, the reset line, CLOSED, exit 0 |
| `sc_off_reset_sticks` | both stick: exit 1, STILL OPEN |
| `sc_off_no_reset_when_clean` | a plain off that works: calls lack `funnel reset` |
| `sc_timer_closes` | `LLS_DEMO_LIMIT_SECONDS=2`: within 10 seconds `funnel-on` and the timer file are gone, and the log holds CLOSED |
| `sc_off_cancels_timer` | on, read PID, off: "timer is cancelled", PID no longer alive, file gone; a file naming this test's own pid is removed and that pid not killed |
| `sc_on_restarts_timer` | on twice: one live timer, the first PID gone |
| `sc_on_timer_cannot_start` | `LLS_PILOT_STATE` under a plain file: exit 1, the timer FAILED line, `funnel-on` absent |
| `sc_status_time_left` | after on: "closes by itself in 120 minutes"; with `LLS_DEMO_LIMIT_SECONDS=90`, "in 2 minutes"; timer file removed by hand, the NO timer line |
| `sc_status` | closed, then OPEN after on, then UNKNOWN when status prints nothing |
| `sc_usage` | no argument and a wrong word: exit 2 |

Negative controls, each a sed broken copy whose scenario must then fail,
with `cmp` proving the edit changed the copy: the variable check
(`sc_on_variable_unset`), the bundle search swapped to `mailto:`
(`sc_on_bundle_lacks`), the smoke result ignored (`sc_on_smoke_fails`), the
on postcondition (`sc_on_funnel_silent`), the off postcondition
(`sc_off_reset_sticks`), reading standard error into the JSON (`sc_status`),
the reset fallback removed (`sc_off_resets`), the open wait made 60 seconds
(`sc_on_funnel_hangs`), the timer start removed (`sc_timer_closes` and
`sc_status_time_left`), the timer kill in off removed
(`sc_off_cancels_timer`), the timer postcondition removed
(`sc_on_timer_cannot_start`).

Run the test before the script exists and record that it fails for that
reason; build until it prints `all passed`; then run the ci-local skill.

### Docs

- `docs/deploy.md`: a new section "Show the pilot: the demo link" before
  "What the stack is", at most 30 lines for the founder: the three commands,
  what each prints, each refusal and its fix, the 2 hour limit, the reset
  that off falls back to, first use (Part C step 1), the rule that the link
  is off outside a demo, that friends cannot sign in (LLS-75). Add one line
  to "Out of scope": no link that stays on.
- `docs/architecture.md`, sections "Server" and "Shipping": where each names
  `deploy/deploy-local.sh`, add one sentence naming `deploy/demo-link.sh`
  and decision-48.

## Part C: the real machine walk (criterion 4)

The founder or the lead runs it, and the link is closed when it ends,
whatever happens. The walk WAITS for the feedback address: it is not named
yet (founder 2026-12-22), `FEEDBACK_ADDRESS` is unset (measured), and the
product page (LLS-162) is not on main. Step 1 can be done today.

1. Is Funnel allowed on this tailnet? The Tailscale docs name four needs:
   v1.38.3 or later (1.106.4 here), MagicDNS, HTTPS certificates, and a
   `funnel` node attribute in the tailnet policy file. Run:

   ```bash
   tailscale status --json | jq '.CurrentTailnet.MagicDNSEnabled, .CertDomains, (.Self.CapMap | keys)'
   ```

   Today it prints true, null, and no key naming funnel (measured). Reading
   null as "HTTPS certificates off" and the missing key as "Funnel not
   allowed" is NOT documented; it is inference. When either is missing, the
   founder, as tailnet owner, does this once in the admin console (docs):
   - DNS page (`https://console.tailscale.com/admin/dns`): MagicDNS on;
     under HTTPS Certificates select Enable HTTPS and accept that machine
     names and the tailnet name go on a public ledger.
   - Access controls page (`https://console.tailscale.com/admin/acls`):
     expand the Funnel section and select "Add Funnel to policy".

   The docs also say `tailscale funnel` itself opens a web page asking to
   approve Funnel, and then sets both up; on a tailnet without Funnel it can
   print `Funnel is not enabled on your tailnet. Contact your administrator.`
   Whether it waits at that prompt is not documented, so on gives it 30
   seconds, then closes and prints what Tailscale said.
2. `bash deploy/demo-link.sh status` prints closed. Control: the phone, on
   mobile data with Wi-Fi off, opens the address and gets no answer. This
   proves the phone check can fail.
3. `bash deploy/demo-link.sh on`. A refusal here is a pass for criterion 2;
   fix its cause and run again. `status` then shows the minutes left.
4. Save `tailscale funnel status --json` to this folder. When its shape
   differs from the stub fixture, fix the fixture, `is_open` and `is_shut`
   before the pull request.
5. On the phone: the product page opens at `/place/pizza`, a lecture opens,
   its video plays and seeks, the feedback link names the address.
6. `bash deploy/demo-link.sh off` prints CLOSED and "timer is cancelled".
7. The phone reloads in a private tab and gets no answer.
   `tailscale funnel status` prints `No serve config` (measured off state).
8. The timer, once: `LLS_DEMO_LIMIT_SECONDS=120 bash deploy/demo-link.sh on`,
   wait three minutes, `status` prints closed with no off typed.

## Part D: criteria map

| Criterion | Met by |
| --- | --- |
| 1 on, off, status, off asserted | `sc_on_opens`, `sc_off_closes`, `sc_off_resets`, `sc_off_reset_sticks`, `sc_status`; `is_shut` in the same run |
| 2 the refusals | `sc_on_variable_unset`, `sc_on_variable_blank`, `sc_on_bundle_lacks`, `sc_on_pilot_down`, `sc_on_smoke_fails`, `sc_on_two_reasons` |
| 3 test, stubs, controls, CI | the eleven negative controls; `ci.yml` job `tooling`; `ci-local.sh` |
| 4 the walk | Part C, steps 2, 5 and 7; waits for the feedback address |
| Founder 2026-12-22: 2 hour limit | the timer; `sc_timer_closes`, `sc_off_cancels_timer`, `sc_on_restarts_timer`, `sc_status_time_left`; Part C step 8 |
| Founder 2026-12-22: on cannot hang | `sc_on_funnel_hangs` |

## Part E: founder questions, all settled 2026-12-22

1. Settled, yes: the link closes by itself after 2 hours; off cancels the
   timer and status shows the time left. Built in Part B.
2. Settled, yes: when off still sees a Funnel, it runs
   `tailscale funnel reset` without asking, asserts closed, and exits non
   zero when it is still open. Built in Part B.
3. Settled: the feedback address is not named yet. The refusal stays, and
   the walk of criterion 4 waits for the address.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed 2026-12-23 on the founder's word ("yes close LLS-166"). Merged as 74524ef (PR #184, head 34b0be0, hosted ci.yml 51286100298 green on that head). Criterion 4, the real machine walk, is NOT done: the founder dropped the demo link the same day ("I don't want the demo link ... The website is the outcome"), so deploy/demo-link.sh stays on main, unused. Repository variable FEEDBACK_ADDRESS set to `feedback@lelastslice.com`; main 74524ef built by cd.yml 51291056426 and deployed to the pilot with deploy-local.sh, smoke 5 of 5, the served bundle holds the address (control: an absent address matched nothing). Review gap: the last pass ran Fable and Gemini only; Cursor refused for weekly quota, so DoD 5 is not checked. Lane and branch removed.
<!-- SECTION:NOTES:END -->
