# Architecture

Status: approved by the founder (2026-10-31). Everything is built from
scratch; nothing is ported from earlier repos.

## What it is

Le Last Slice is a university on one app that runs on the web, desktop and
phones. It hosts many courses, each in its own folder under `courses/`.

| University | In the app |
| --- | --- |
| Campus | the home: a zoomable map of every school |
| School | a group of courses, such as AI Engineering or Mathematics |
| Course | one folder under `courses/`, such as `courses/ai-engineering` |
| Lecture | one episode: the story, notes and worked example, with a link to its practice check |
| Practice | the episode's practice check on a page of its own: each answer checked at once, nothing saved, then a link to the season test |
| Handout | the episode's cheat sheet page; prints to one page (math-101 softmax waits on LLS-139) |
| Study deck | the episode's flash cards: flip, mark known, review again |
| Formulas | the episode's formula beside code on its own page, the same block as on the cheat sheet |
| Takeaways | the episode's takeaway marks from the lecture, in beat order, each naming its beat |
| Practice test | a test per published season and a final once any episode is published: timed or untimed, scored, every wrong answer linked to the lecture that teaches it |
| Classroom | the learner's own canvas for a course: notes, sketches, pinned lectures, handouts and cards |

## One repo

Everything lives here: the app, the server, the course format, the studio
and every course. A course folder holds content only: its plan, story
guide, rules, tickets and finished episodes. A course can move to its own
repo later if outside authors or large media make that worthwhile.

## Layout

```text
apps/web                  the one front end (TypeScript)
apps/shell                Tauri 2 project that wraps apps/web for macOS,
                          Windows, Linux, iOS and Android (planned, M4;
                          not created yet)
server/                   Rust: axum API, yrs sync, SeaORM with Postgres
packages/course-format    the course contract: JSON schemas, validator, tests
packages/studio           the drafting pipeline (planned, M3; not
                          created yet)
packages/video            Python (uv): builds an episode video; the shared
                          engine, and scene code per episode
courses/<slug>            one course: plan, story guide, rules, episodes
courses/university        shared by every course: the university legend
                          (holds no course; not listed in campus.json)
concepts/<subject>        the campus wide concept bundle (OKF), by subject
brand/                    the Le Last Slice kit (to be reworked)
deploy/                   Dockerfiles, local compose; Kubernetes later
docs/
```

TypeScript packages share one pnpm workspace; Rust crates share one cargo
workspace. `packages/video` is Python with its own locked environment (uv) and
is outside the pnpm workspace.

## Episode videos

`packages/video` builds an episode's video (LLS-97, decision 38); MATH 101's
Vectors and Matrices are built with it. It is one
package with one engine for every episode; each episode keeps its scene code
and script in `packages/video/episodes/<course>/<episode>/`, and reads its
lecture from `courses/<course>/episodes/<episode>/`. A course folder stays
content only. The MP4 is large, so it lives outside git, in a media folder
(`MEDIA_DIR`: the main checkout's `media/` in a preview, `/media` in
compose and the image; LLS-99) at
`<media>/<course>/<episode>.mp4`. The video builder writes the `media/`
folder of the checkout it runs in, so an episode rendered in a lane is
previewed with `PREVIEW_MEDIA_DIR` naming that lane's folder. Captions
and the poster are small and are tracked beside the lecture, in
`courses/<course>/episodes/<episode>/video/`.
Every output path segment matches `[a-z0-9][a-z0-9._-]*` (LLS-82). The render
needs numpy and skia-python (plus ffmpeg, and node with Playwright's Chromium
for the kit step); the tests add pytest; the narration (Kokoro, torch) is a
separate dependency group. How to build an episode is in
`packages/video/README.md`.

## The course format

A course folder publishes a course package; the app loads only packages that
pass the validator in `packages/course-format`.

- `courses/campus.json`: the schools in order, each with its courses in
  order and its slot on the campus lattice, `{ i, j }`. Every school has
  one; slots (0, 0) and (1, 0) are reserved for the hub and the sports
  lawn (spec doc-14, "The slots"). In the database the slot is
  two nullable columns, empty until the first import after the migration
  (spec doc-5, "Data and server").
- `course.json`: seasons and episodes in order, each with its sources, and
  the course's prerequisites (other course slugs; the validator rejects
  unknown slugs and cycles). A planned course has seasons but no published
  episode, and its stops show "Coming soon" (LLS-62). Three optional card
  fields feed the course card (docs/m1-plan.md, piece 3): `code` (such as
  `MATH 101`), `summary` (plain text, at most 280 characters, ASCII prose)
  and `kitchenPicture` (an SVG in the course's `figures/` folder, checked
  like any course figure, with required alt text); `/api/catalogue` serves
  them, the picture as an address and its alt, and leaves out any a course
  lacks (`docs/specs/course-card.md`). The Roadmap window shows them as
  the course card, with a "Requires" list that links each prerequisite to
  its own course window (the same spec, "The card in the Roadmap window").
- Per episode: `ticket.json` (the verified facts), the lecture (story scenes,
  notes, practice check, and an optional `video` entry), the handout, the
  deck, and their assets. The video's MP4 lives outside git, in a media
  folder the server serves (`MEDIA_DIR`), named by a media key; its WebVTT
  captions and poster image live in the episode folder. The entry is in
  `docs/specs/episode-video.md`. The notes and the handout are written in
  notes text, a small checked subset of Markdown with four named marks
  (`packages/course-format/README.md`, "Notes text"); the story, the cards
  and the captions are plain.
- Per published season, and per course once any episode is published: a
  practice test bank. Every question carries
  its answer, the episode it comes from and the ticket fact it rests on.
  Question kinds: multiple choice, a number within a tolerance, put the
  steps in order, spot the mistake, and predict the output of a short code
  snippet.
- A `formatVersion` field, so old courses keep loading as the format grows.
  Version 1 is the only one with courses today, so the server accepts only
  1; when version 2 arrives, the server must keep loading version 1.

The studio is the only writer of course packages: it drafts from the ticket
(the story on Fable, the maths on Opus), runs the fact checks and the
comprehension gate, and renders the formats. A practice test question
fails the check if its answer is not backed by a ticket fact, or if a
fresh model given only the lectures cannot answer it.

## Front end

- Campus map: one zoomable map drawn in SVG, from campus to school to
  course to lecture. The campus is one peninsula in a sea: a hub with the
  plaza, a yard for each school at its slot, roads between them, and empty
  plots where the next schools go. Adding a school or a course is a data
  change only. Spec: [LLS-171 Campus peninsula ground](../backlog/docs/specs/doc-14%20-%20LLS-171-Campus-peninsula-ground.md);
  it replaces the islands of [LLS-45 Campus on pizza islands](../backlog/docs/specs/doc-5%20-%20LLS-45-Campus-on-pizza-islands.md).
- Lecture, practice, handout, deck, Formulas and Takeaways: one floating
  window per episode over the campus, with the six as tabs (founder decisions
  2026-11-05; Practice, 2026-12-19; Formulas and Takeaways, LLS-101), at
  their own addresses; a full height sheet on a phone, in the Le Last Slice
  hand drawn look. The page list (`apps/web/src/episode/pageList.ts`) is
  apart from the progress parts: Practice, Formulas and Takeaways record
  nothing, so progress keeps its three parts, lecture, handout and deck
  ([episode pages](specs/episode-pages.md), "Practice page", "Formulas
  page" and "Takeaways page").
- Practice tests: pick a published season or the final, answer, see the score, then
  review each miss with a link to its lecture. The test opens in its own
  floating window, the Test window, at an address of its own
  ([practice tests](specs/practice-tests.md), "The test page"). Scores and
  history stay on the device, beside the classroom; until that slice lands
  a test in progress is kept for the browser tab only.
- Progress and scores on the device use Dexie on IndexedDB (Dexie 4.4.7,
  Apache-2.0).
- Classroom: a canvas per course where the learner pins lectures, handouts
  and cards beside their own notes and sketches.
- Offline first: every classroom is a Yjs document saved on the device with
  y-indexeddb, so it works without a network and syncs when one returns.
- Synced progress (built; spec in `docs/specs/synced-progress.md`): marks are
  written to Dexie first and pushed to `POST /api/sync/push`, then the device
  pulls the learner's change log from `POST /api/sync/pull`. Per field the
  earliest time wins, so devices agree in any order. A signed out learner
  cannot save progress: the app tells them to sign in and keeps nothing
  (decision-7), and an explicit sign out pushes once more and, once the
  logout has succeeded, clears the device (offline, unpushed marks stay until
  that learner signs in there again).
- Browser suite: Playwright runs the built app, and scans every address
  with axe; a serious or critical accessibility violation fails it
  (`backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md`).
- A focused test (`test.only`, `it.only`) fails every runner, locally as in CI:
  both Playwright configs set `forbidOnly` and vitest sets `allowOnly: false`
  (LLS-54).

## Canvas and editor: open decision

BlockSuite (AFFiNE's editor) was the pick, but its standalone repo stopped on
2025-07-07 and its npm packages are frozen at 0.22.4 (2025-07-01). Its live
code now sits inside AFFiNE's repo (`blocksuite/`, last changed 2026-10-22),
under AFFiNE's MIT terms.

| Option | What we get | What it costs |
| --- | --- | --- |
| A. BlockSuite copied from AFFiNE | AFFiNE's edgeless canvas and docs in one, natively on Yjs | we vendor and update a large, fast moving editor ourselves |
| B. BlockSuite 0.22.4 from npm | the same editors, simple install | frozen since 2025-07; no fixes |
| C. Excalidraw plus Tiptap | Excalidraw canvas (MIT, 0.18.1, 2026-10-27) and Tiptap docs (MIT, 3.32.2, 2026-10-30), both on Yjs through bindings | two editors to join; the Excalidraw Yjs binding (y-excalidraw 2.0.12) last moved 2024-12 |

## Server

- axum for the HTTP API: the course catalogue, files, and later accounts.
- yrs, the official Rust port of Yjs, for live sync of classroom documents
  over websockets; it only matters once sync between devices is switched on.
- SeaORM on Postgres (built on sqlx), with sea-orm-migration for the schema,
  for catalogue data and stored Yjs updates.
- Files on local disk in development and on S3 compatible storage in
  production.
- Episode videos (decision-38): MP4 files kept outside git in the folder
  named by the `MEDIA_DIR` setting, default `media` (gitignored; a
  relative path, so it resolves against the server's working folder, not
  the repository root; every deployment sets it absolute, LLS-99), served
  with byte range requests
  (`docs/specs/episode-pages.md`, "Episode video,
  served with seeking"). The setting is read at startup, as `COURSES_DIR` is,
  but each file is read at its request.
- Pilot deploy (LLS-74.1, `docs/deploy.md`): `cd.yml`, started by hand with
  a main commit sha, one run per sha at a time, and kept off branches by the
  GitHub environment `pilot` and a job level `if` (these stop an accidental
  branch dispatch; a branch's own copy of `cd.yml` can drop both, so the bound
  against a person with write access is who has write access, 1 collaborator
  today), publishes the server and web images for linux/amd64 and linux/arm64
  (each built natively on a runner of its own architecture, one tag naming
  both) to `ghcr.io/raavioli/lelastslice-server:SHA` and `-web:SHA`,
  only for a commit on main with a green `ci.yml` run on it, never over a
  `SHA` tag that exists (the `SHA-arm64` and `SHA-amd64` staging tags are
  rewritten on a resume and never deployed), and only after the checks pass
  on both platforms. The deploy rule (`deploy/image-check.sh`) runs on the
  server image only; the secret scan (`deploy/secret-check.sh`) runs on both
  images, which are made public once after the first publish
  (`docs/deploy.md`, "First publish: make the packages public"). The scripts
  that check and push come from main, not from the commit.
  `deploy/deploy-local.sh` runs the images on this Mac from
  `deploy/compose.prod.yaml`: Postgres, the server and the web front end on
  127.0.0.1 ports 8180 and 8181 (the dev stack keeps 8080 and 8081), no
  Mailpit and no Ollama, no mail settings (the server then runs with sign in
  by email off) and `EMBEDDINGS=off`. `/healthz` is the server's health
  endpoint. A rollback to the last good sha cannot undo a database migration
  (`docs/deploy.md`).
  `deploy/demo-link.sh` opens and closes a Tailscale Funnel to the pilot for a
  demo, with a 2 hour timer that closes it by itself (decision-48).
- Not used: AFFiNE's server (Enterprise licence) and OctoBase (AGPL-3.0).

### The Registrar's Office: accounts and sign in

- Sign in by email magic link, passkey (WebAuthn), Google or Apple
  (OpenID Connect). Each way is a row in `auth_identity`; one user can have
  many. A Google or Apple identity joins an existing account only when the
  provider says the email is verified.
- Tables (migration `m20261104_000003_identity`): `app_user`,
  `auth_identity`, `passkey_credential`, `session`, `magic_link_token`,
  `auth_challenge`, `role` (seeded) and `user_role`. None has a foreign key
  to a content table, so a content load never touches them.
- Sessions live on the server: the HttpOnly `lls_session` cookie holds a
  random 32 byte token and the database holds its SHA-256. A session lasts
  30 days, every sign in replaces the browser's old one, and logout deletes
  it. Apple's callback is a cross site POST, which the browser sends without
  the SameSite=Lax session cookie, so it cannot replace the old session
  itself: it stores a one minute single use `oauth_apple_finish` challenge,
  puts its token in the Lax `lls_oauth` cookie, and redirects to the constant
  `GET /api/auth/oauth/apple/finish`, a top level GET navigation, which
  carries SameSite=Lax cookies including the session cookie, and starts the
  new session. Making `lls_session` SameSite=Strict would break this
  rotation. The token is never in the URL, so a link cannot log
  a victim in as someone else.
- Google and Apple discovery documents and signing keys are cached for an
  hour and served stale while one background fetch refreshes them (no
  request waits for it while the copy is under 24 hours old). A failed
  refresh backs off 60 seconds, but only while a copy under 24 hours is
  being served. With no copy, or a copy past 24 hours, which is no longer
  served, there is no back off: every sign in start or callback during an
  outage waits for one shared fetch, the background refresh if one is still
  running or else a new one, so at most one fetch per provider runs at a
  time, each for up to 10 seconds, and sign in is refused only if that
  fetch fails. Google and Apple each keep their own copy.
- The web app's email sign in requests (the provider list, the magic link
  request and its confirmation) that get no answer in about five seconds
  count as failed, and the form can be used again. Passkey requests give up
  the same way, the wait at the passkey prompt is never timed, and a finish
  that times out may still have succeeded on the server, so the next attempt
  or a reload shows the true state.
- CSRF: every POST, PUT, PATCH and DELETE needs an `Origin` equal to
  `SITE_ORIGIN` and an `X-CSRF-Token` header equal to the readable
  `lls_csrf` cookie, which any response sets when the browser lacks it. The
  exceptions are Apple's callback, a cross site form POST, which the
  OpenID Connect state, nonce and PKCE checks protect instead, and POSTs
  to payment provider webhooks under `/api/payments/webhook/`, which the
  provider's signature protects (docs/specs/payments.md).
- Magic links: a random 32 byte token, stored as a hash, valid for 15
  minutes and once. The email links to the web app's confirm page with the
  token in the URL fragment (`/registrar/confirm#token=...`), so it never
  reaches a server log or a Referer header; the page sends it in
  `POST /api/auth/magic-link/verify`, which the CSRF guard covers like any
  POST. There is no GET verify, so a mail scanner that opens the link
  spends nothing. Requests are limited to 5 an hour per address and 30 an
  hour per client IP (an IPv6 client counts by its /64); the answer is the
  same whether or not the account exists, and the user is created by the
  first verified use. The limits live in the server's memory, so they reset
  on a restart and count per server instance.
- Pilot invite list: the `INVITE_EMAILS` environment variable, a comma
  separated list of addresses, set by configuration (no database table, so a
  change needs a restart). Unset or blank, every path behaves as it always
  has and sign in is open to every valid address, as in development. Set,
  it gates every way in; an address is compared trimmed and lower cased
  (`normalise_email`), blank entries and repeats are skipped, and a list
  with an entry that is not an address or with no address at all (such as
  `,`) stops the server at startup with an error that gives the entry's
  position and never its text. Startup logs whether the list is on and its
  entry count, never an address. Path by path, with the list on:
  - Magic link request: an unlisted address is sent no link and stores no
    row, and the server answers it with the same 202 and body
    (`{"status":"sent"}`) as a listed one, after the same rate limits, so
    the response does not say whether an address is invited or has an
    account. Three differences remain: a mail failure answers 503 for a
    listed address only, a failed token insert answers 500 for a listed
    address only, and an unlisted one answers faster, so an outage or the
    timing can tell the two apart.
  - Magic link verify: the list is read again when the token is spent, so a
    link issued before the list was turned on, or for an address taken off it
    since, makes no user and no session and answers 400 `{"error":"link"}`
    like any dead link.
  - Google and Apple: an unlisted verified address neither creates an
    account nor joins one, and a user already known by the provider's subject
    whose address is off the list gets no session. Both are refused before
    any user is made, with the existing `/registrar?error=oauth` redirect: the
    person has proved they own the address, so there is no enumeration to
    hide and no separate code. Apple's finish hop checks again, so a user
    taken off the list between the callback and the finish gets no session.
  - Passkey login: a user whose address is off the list gets no session
    (400 `{"error":"passkey"}`, as any refused login), which covers people
    removed from the list. Passkey registration needs a session already, so it
    makes no account.
  - `admin create --email`: unchanged and outside the list. It is a command
    line action, once by design, and does not read it.
  - Existing sessions are not revoked: taking an address off the list takes
    effect at its next sign in, and an open session lasts out its 30 days.
- Passkeys use discoverable credentials, so login needs no username.
  Challenges are kept on the server, named by an HttpOnly cookie, single
  use, and a registration is bound to the session that began it.
- Sign in starts are limited per client IP, the same address the magic link
  limit uses: passkey login start and OAuth start each allow 120 an hour (a
  burst of 120, one more every 30 seconds), as separate budgets, because each
  start inserts an `auth_challenge` row. A passkey start past the limit
  answers 429; an OAuth start, which is a browser navigation, redirects to
  `/registrar?error=rate`. An OAuth start that arrives without the `lls_csrf`
  cookie, as a cross site image tag would send it, redirects to `/registrar`
  and spends nothing, so a web page cannot use up a shared address's starts.
  One client holds at most about 310 challenge rows, counting the up to 10
  minutes an expired row waits for the purge.
- Roles: everyone signed in is a learner. `user_role` is its own audit log
  (`granted_by`, `granted_at`, `revoked_by`, `revoked_at`); the first admin
  is made once by `lelastslice-server admin create --email`, the only grant
  with no `granted_by`, which a unique index enforces.
- Email goes out by SMTP (lettre); locally that is Mailpit in the compose
  file. No production provider is chosen yet.

| Crate | Use | Licence |
| --- | --- | --- |
| webauthn-rs 0.6.2 | passkeys | MPL-2.0 |
| openidconnect 4.1.0 | Google and Apple | MIT |
| jsonwebtoken 11.1.0 | Apple's client secret | MIT |
| lettre 0.11.23 | SMTP | MIT |
| governor 0.10.4 | rate limits | MIT |
| axum-extra 0.12.6, cookie 0.18.2 | cookies | MIT; MIT OR Apache-2.0 |
| getrandom, sha2, base64, uuid, chrono, url | tokens, hashes, ids, times | MIT OR Apache-2.0 |
| Mailpit 1.33.0 (local only) | catches email | MIT |

### The knowledge graph

Spec: [specs/knowledge-graph.md](specs/knowledge-graph.md). Tables in
[the ERD](erd.md).

- One OKF concept bundle for the whole campus lives in `concepts/` at the
  repo root, grouped by subject (14 folders today, for example
  `concepts/calculus/jacobian.md`). A concept exists once; courses point at
  it by slug, and the course structure stays in `courses/<slug>/`. The
  bundle on disk is the source of truth.
- The Postgres tables `concept`, `concept_link`, `concept_episode`,
  `concept_citation` and `trust_tier` (migration
  `m20261105_000004_knowledge_graph`) are an index of the bundle, rebuilt
  by the indexer and never edited in the database.
- Indexer: `lelastslice-server concepts index` rebuilds the tables in one
  transaction, then runs the evaluation cases as a gate; `concepts check`
  validates the bundle, its `vocabulary.yaml` included, with no database;
  `concepts reindex` writes the `index.md` file every folder needs. Lint,
  evaluate, ingest, drift and rebuild candidates are commands too.
- Search: `GET /api/concepts/search?q=...` is read only. Full text seeds
  plus exact title match, a 2 hop walk over links, weighted by trust tier
  and status, each result carrying its citations.
- Context for a model: `context_for(question)` and `concepts query` run the
  same pipeline under the OKF Graph Wiki gist's policy (predicate weights by
  question intent, supersession, a confidence gate) and print fact lines
  and cited prose inside a character budget. Audit against the gist:
  [specs/knowledge-graph-gist-gaps.md](specs/knowledge-graph-gist-gaps.md).
- Embeddings (founder decision, 2026-11-06): nomic-embed-text v1.5 through
  Ollama by default, or any OpenAI compatible embeddings API, chosen by the
  operator with `EMBEDDINGS` and friends (README, Configuration).
  `concepts index` stores each concept's vector in the `real[]` column and
  records the space that made it; questions are compared in Rust, with no
  pgvector. Another configured model, or a provider that is down or slow,
  leaves search on text alone and says so. The local stack runs Ollama
  0.40.15 (MIT) and pulls the model once. Privacy: the default keeps
  learners' questions on our hosts; a third party provider receives every
  search question. Search is rate limited per client, question vectors are
  cached, and provider calls are capped (spec, Embeddings).
- Crates added: none for embeddings (the HTTP client is the reqwest 0.12
  that openidconnect already brings, MIT OR Apache-2.0); serde_yaml_ng 0.10
  (MIT), for the frontmatter; yaml-rust2
  0.13 (MIT OR Apache-2.0), whose event parser tells a quoted scalar from a
  plain one, for the unquoted date check.

## Shipping

- Every service is a Docker image built in CI (GitHub Actions); the same
  image runs on a laptop, in staging and in production.
- Local: one compose file, `deploy/compose.yaml`, starts Postgres, the
  server, the web front end, Mailpit for mail and Ollama.
- Local pilot (LLS-74.1): `cd.yml` publishes the images to ghcr.io and
  `deploy/deploy-local.sh` runs them from `deploy/compose.prod.yaml` on this
  Mac under its own Colima profile (`docs/deploy.md`).
  `deploy/demo-link.sh` shows that pilot to people outside the tailnet for a
  demo and closes the link again (decision-48, `docs/deploy.md`).
- Pilot (M1): one small hosted staging deploy from the CI images, with
  HTTPS, a real mail provider and an invite list; host, domain and mail
  provider are an open founder decision (docs/m1-plan.md, piece 6).
- Launch: one managed container host. Kubernetes comes when there are
  several services, more than one region, or traffic that needs autoscaling;
  because everything is already an image, that is a deploy change.
- Apps: CI builds the Tauri bundles for each platform; app store
  submission comes later.
- Rust is pinned in one file, `rust-toolchain.toml`, to an exact version. CI's
  toolchain step and the rust image of `deploy/server.Dockerfile` name the
  same version, and `.github/scripts/rust-pin-check.sh` fails when the three
  disagree (LLS-55).

## Licences

| Piece | Licence |
| --- | --- |
| Tauri 2 | Apache-2.0 |
| Yjs, y-indexeddb, y-websocket, yrs, y-octo | MIT |
| axum | MIT |
| sqlx (under SeaORM) | MIT OR Apache-2.0 |
| SeaORM, sea-orm-migration | MIT OR Apache-2.0 |
| BlockSuite (standalone) | MPL-2.0 |
| AFFiNE outside `packages/backend` and `packages/common/native` | MIT |
| Excalidraw, Tiptap | MIT |
| Dexie | Apache-2.0 |

## Slices

1. Skeleton: the web app shows the campus map from a sample course package;
   the server serves the catalogue; compose starts it all; CI builds the
   images.
2. The course format and its validator; the studio.
3. Lecture, handout and deck pages.
4. Practice tests: the question bank in the format, the studio checks, the
   test page.
5. The classroom canvas, offline first.
6. Tauri shells for desktop and phones.
7. The pilot: three episodes of the AI Engineering course, for the founder
   to judge.

Status on 2026-12-07 (main c545c34): slices 1 and 3 are built; slice 2 has
the format and validator but no studio; slice 4 has the question bank but
no test page and no server route for tests; slice 5 has the desk and notes
(sync in progress, LLS-2) but no canvas; slice 6 is not started. Slice 7
is superseded by decision-33, the milestones M1 to M6, listed with M1's
plan (MATH 101 complete and a pilot launch) in docs/m1-plan.md.

Update on 2026-12-19, to the status above, which stands as it was written:
slice 4 now has the server route for tests (LLS-69, pull request 123,
merged 2026-12-07) and the untimed test page (LLS-70, which lands with
this update), both specified in
[practice tests](specs/practice-tests.md). Timed tests and score history
(LLS-71) are not built.

## Agent lanes and Cursor models

Lane worktree limits, naming and the Cursor model smoke test are specified in
[docs/specs/agent-tooling.md](specs/agent-tooling.md).

## Later

Shared classes, payments, video (M6). Accounts were built early (magic
link, passkeys, OAuth); live sync between devices has started with the
desk notes (LLS-2 slice 1).
