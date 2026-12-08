# Entity relationship diagram

Status: draft for the founder, 2026-11-04. Not approved; nothing here is
built yet except the four catalogue tables named below.

## How to read it

Postgres today holds four tables, made by
`server/src/migration/m20261101_000001_catalogue.rs`: `schools`, `courses`,
`seasons` and `episodes`, keyed by slugs. Every other table here is a
proposal. The diagram keeps those slug keys and extends them.

Every row has one of five origins, and the origin decides who may write it.

| Origin | Written by | Rule |
| --- | --- | --- |
| content | the content load, from the course files in `courses/` | rebuilt on every load; never edited in the database |
| index | the indexer, from the OKF concept bundle | rebuilt on every index run; never edited in the database |
| seed | a migration | fixed lists, such as the roles |
| admin | an admin in the app, mirrored to the payment provider | the products and prices; never touched by a content load or an index run |
| user | the app, the sync, and the server for payments and access | never touched by a content load or an index run |

In the diagram a solid line is a foreign key the database enforces. A dotted
line is a reference by natural key with no foreign key and no cascade: it
runs from a user, admin or index row to a content row, or from any row to a
concept, so that a content load or an index run which deletes a row can
never delete, block or silently drop a row of another origin. The loader
reports rows whose key no longer resolves instead, and the indexer uses the
same check to mark a concept stale.

A content load runs in one transaction: it upserts every row by its natural
key and deletes the content rows the new files no longer hold. That only
keeps user data attached if slugs and ids stay stable once published; the
format already promises it for fact ids, and the same rule must hold for
course, season, episode, card and question slugs.

User rows that a device can create offline have a UUID made on the device,
so rows made on two devices never collide when they sync.

## The diagram

```mermaid
erDiagram
    %% Identity and access
    app_user {
        uuid id PK
        text email UK
        text display_name
        timestamptz created_at
        timestamptz deleted_at
    }
    auth_identity {
        uuid id PK
        uuid user_id FK
        text provider "unique with subject"
        text subject "the provider's id for the user"
        text secret_hash "null unless a password"
        timestamptz last_used_at
    }
    role {
        text name PK "learner, ta, instructor, admin"
    }
    user_role {
        uuid id PK
        uuid user_id FK
        text role FK
        text course_slug "null means campus wide"
        uuid granted_by FK "the admin; null only for the first admin"
        timestamptz granted_at
        uuid revoked_by FK "the admin"
        timestamptz revoked_at "null while the role holds"
    }
    app_user ||--o{ auth_identity : "signs in with"
    app_user ||--o{ user_role : holds
    app_user |o--o{ user_role : "granted by"
    app_user |o--o{ user_role : "revoked by"
    role ||--o{ user_role : grants
    course |o..o{ user_role : scopes

    %% Catalogue
    school {
        text slug PK
        text title
        int position "order in campus.json"
        int slot_i "lattice slot, null until imported"
        int slot_j "lattice slot, null until imported"
    }
    course {
        text slug PK
        text school_slug FK
        text title
        int position "order in its school"
        int format_version
        text code "course card code, null if absent"
        text summary "course card summary, null if absent"
        text kitchen_picture "card picture file name, null if absent"
        text kitchen_picture_alt "card picture alt text, null if absent"
        text content_rev "git commit it was loaded from"
    }
    course_prerequisite {
        text course_slug PK, FK
        text requires_slug PK, FK
    }
    season {
        text course_slug PK, FK
        text slug PK
        text title
        int position
    }
    episode {
        text course_slug PK, FK
        text slug PK
        text season_slug FK
        text title
        text lesson "maths lesson name"
        int position
    }
    source {
        text course_slug PK, FK
        text episode_slug PK, FK
        text id PK
        text kind "course-article or primary-source"
        text title
        text url
        text citation
    }
    fact {
        text course_slug PK, FK
        text episode_slug PK, FK
        text id PK "stable, never reused"
        text statement
    }
    fact_source {
        text course_slug PK, FK
        text episode_slug PK, FK
        text fact_id PK, FK
        text source_id PK, FK
    }
    school ||--o{ course : lists
    course ||--o{ course_prerequisite : requires
    course ||--o{ course_prerequisite : "is required by"
    course ||--|{ season : has
    season ||--|{ episode : has
    episode ||--|{ source : lists
    episode ||--|{ fact : "ticket holds"
    fact ||--|{ fact_source : "backed by"
    source ||--o{ fact_source : backs

    %% Content
    lecture {
        text course_slug PK, FK
        text episode_slug PK, FK
        text summary
        jsonb story "six beats of scenes, each with fact ids"
        jsonb notes "six beats, cited, with the worked example"
    }
    lecture_need {
        text course_slug PK, FK
        text episode_slug PK, FK
        text need_course_slug PK, FK
        text need_episode_slug PK, FK
    }
    handout {
        text course_slug PK, FK
        text episode_slug PK, FK
        jsonb blocks "kitchenPicture, mechanism, formulaAndCode, theCatch"
    }
    deck {
        text course_slug PK, FK
        text episode_slug PK, FK
    }
    card {
        text course_slug PK, FK
        text episode_slug PK, FK
        text id PK
        int position
        text kind "what, why, order, spot-the-mistake"
        text front
        text back "null for an order card"
        jsonb steps "order cards only"
        jsonb fact_ids
    }
    test {
        text course_slug PK, FK
        text key PK "final, season/slug or check/episode"
        text kind "final, season, practice_check"
        text season_slug FK "season tests only"
        text episode_slug FK "practice checks only"
        int time_limit_minutes "null means untimed only"
    }
    question {
        text course_slug PK, FK
        text test_key PK, FK
        text id PK
        int position
        text kind "one of the five kinds"
        text prompt
        jsonb answer
        jsonb shape "choices, tolerance, lines or code"
        text episode_slug FK
        text fact_id FK
    }
    episode ||--|| lecture : has
    episode ||--|| handout : has
    episode ||--|| deck : has
    deck ||--|{ card : holds
    lecture ||--o{ lecture_need : needs
    episode ||--o{ lecture_need : "is needed by"
    course ||--o| test : "final"
    season ||--o| test : "season test"
    lecture ||--|| test : "practice check"
    test ||--|{ question : holds
    episode ||--o{ question : "comes from"
    fact ||--o{ question : "rests on"

    %% Learning records
    enrolment {
        uuid id PK
        uuid user_id FK
        text course_slug "unique with user_id"
        text status "active, finished, left"
        timestamptz enrolled_at
    }
    episode_progress {
        uuid user_id PK, FK
        text course_slug PK
        text episode_slug PK
        timestamptz lecture_done_at
        timestamptz handout_seen_at
        timestamptz deck_done_at
        timestamptz updated_at
    }
    card_review {
        uuid user_id PK, FK
        text course_slug PK
        text episode_slug PK
        text card_id PK
        bool known
        int reviews
        timestamptz last_reviewed_at
    }
    test_attempt {
        uuid id PK "made on the device"
        uuid user_id FK
        text course_slug
        text test_key
        text content_rev "content it was scored against"
        bool timed
        timestamptz started_at
        timestamptz finished_at
        int correct
        int total
    }
    answer {
        uuid attempt_id PK, FK
        text question_id PK
        jsonb reply
        bool correct
        timestamptz answered_at
    }
    test_score {
        uuid user_id PK, FK
        text course_slug PK
        text test_key PK
        int attempts
        int best_correct
        int last_correct
        int total
        timestamptz last_at
    }
    app_user ||--o{ enrolment : has
    course ||..o{ enrolment : "named by"
    app_user ||--o{ episode_progress : has
    episode ||..o{ episode_progress : "named by"
    app_user ||--o{ card_review : has
    card ||..o{ card_review : "named by"
    app_user ||--o{ test_attempt : takes
    test ||..o{ test_attempt : "named by"
    test_attempt ||--o{ answer : records
    question ||..o{ answer : "named by"
    app_user ||--o{ test_score : has
    test ||..o{ test_score : "named by"

    %% Whiteboard
    note {
        text id PK "client id, not a UUID"
        uuid user_id PK, FK
        text course_key PK "school/course"
        text text "blank while deleted"
        text at "when made, as sent"
        timestamptz updated_at
        timestamptz deleted_at "tombstone"
    }
    bookmark {
        uuid id PK
        uuid user_id FK
        text course_slug
        text episode_slug "optional"
        text target "lecture, handout, card or question"
        text target_id "card or question id"
        timestamptz created_at
        timestamptz deleted_at
    }
    reminder {
        uuid id PK
        uuid user_id FK
        text course_slug
        text episode_slug "optional"
        text body
        timestamptz due_at
        timestamptz done_at
        timestamptz deleted_at
    }
    app_user ||--o{ note : writes
    app_user ||--o{ bookmark : keeps
    app_user ||--o{ reminder : sets
    course ||..o{ bookmark : "named by"
    course ||..o{ reminder : "named by"
    episode |o..o{ bookmark : "named by"
    episode |o..o{ reminder : "named by"

    %% Knowledge graph
    trust_tier {
        text tier PK
        int rank "lower is more trusted"
        text meaning
    }
    concept {
        text id PK "bundle path without .md, folder included"
        text slug "file name alone, unique, generated"
        text type "frontmatter type"
        text title
        text body
        text trust_tier FK
        text status "current, stale, superseded"
        text superseded_by FK
        text stale_reason
        text bundle_rev "git commit it was indexed from"
        text content_hash
        tsvector search "full text"
        real_array embedding "null until embeddings exist; real[] until pgvector"
    }
    concept_link {
        text from_id PK, FK
        text predicate PK "the link's type"
        text to_id PK "may name a concept not yet written"
        bool resolved
    }
    concept_episode {
        text concept_id PK, FK
        text course_slug PK
        text episode_slug PK
        text relation "how the episode uses it"
    }
    concept_citation {
        text concept_id PK, FK
        int n PK "number in the Citations section"
        text title
        text url
        text course_slug "set for a ticket fact or source"
        text episode_slug
        text fact_id
        text source_id
    }
    trust_tier ||--o{ concept : ranks
    concept |o--o{ concept : "superseded by"
    concept ||--o{ concept_link : "links from"
    concept |o..o{ concept_link : "links to"
    concept ||--o{ concept_episode : "taught in"
    episode ||..o{ concept_episode : covers
    concept ||--o{ concept_citation : cites
    fact |o..o{ concept_citation : "cited as"
    source |o..o{ concept_citation : "cited as"

    %% TA
    ta_conversation {
        uuid id PK
        uuid user_id FK
        text course_slug
        text episode_slug "optional"
        timestamptz started_at
    }
    ta_message {
        uuid id PK
        uuid conversation_id FK
        text author "learner or ta"
        text body
        text bundle_rev "graph version it read"
        timestamptz created_at
    }
    ta_context {
        uuid message_id PK, FK
        text concept_id PK
        int hop "0, 1 or 2 from the seed concept"
        real score
        bool used "cited in the reply"
    }
    ta_citation {
        uuid message_id PK, FK
        int n PK "number in the reply"
        text concept_id
        int citation_n "the concept's citation number"
        text course_slug
        text episode_slug
        text fact_id
    }
    app_user ||--o{ ta_conversation : asks
    course ||..o{ ta_conversation : "named by"
    ta_conversation ||--|{ ta_message : holds
    ta_message ||--o{ ta_context : retrieved
    ta_message ||--o{ ta_citation : cites
    concept ||..o{ ta_context : "named by"
    concept_citation ||..o{ ta_citation : "named by"
    fact ||..o{ ta_citation : "named by"

    %% Sync
    device {
        uuid id PK "made on the device"
        uuid user_id FK
        text platform "web, macos, windows, linux, ios, android"
        text label
        text token_hash "its refresh token"
        timestamptz last_seen_at
        timestamptz revoked_at
    }
    change_log {
        bigint seq PK "server order"
        uuid user_id FK
        uuid device_id FK "where the change was made; null once that device is removed"
        text entity "table name"
        jsonb row_key
        text op "upsert or delete"
        jsonb row_after "the row after the change"
        timestamptz at
    }
    sync_cursor {
        uuid device_id PK, FK
        text stream PK "records, note, or a classroom doc id"
        bigint last_seq
    }
    classroom_doc {
        uuid id PK
        uuid user_id FK
        text course_slug "unique with user_id"
        timestamptz created_at
    }
    doc_update {
        uuid doc_id PK, FK
        bigint seq PK
        bytea yjs_update
        uuid device_id FK
        timestamptz at
    }
    app_user ||--o{ device : uses
    app_user ||--o{ change_log : owns
    device ||--o{ change_log : made
    device ||--o{ sync_cursor : tracks
    app_user ||--o{ classroom_doc : owns
    course ||..o{ classroom_doc : "named by"
    classroom_doc ||--o{ doc_update : "built from"
    device ||--o{ doc_update : made

    %% Payments and access
    product {
        uuid id PK
        text kind "course or subscription"
        text course_slug "course products only"
        text name
        bool active
        text provider_product_id
    }
    price {
        uuid id PK
        uuid product_id FK
        text currency "ISO 4217 code"
        bigint amount_minor "in the currency's smallest unit"
        text interval "null for one time, month or year"
        bool active
        text provider_price_id
    }
    provider_customer {
        uuid user_id PK, FK
        text provider PK
        text customer_id "unique with provider"
        timestamptz created_at
    }
    provider_event {
        text provider PK
        text event_id PK "unique, so a repeat is ignored"
        text type
        jsonb payload
        timestamptz received_at
        timestamptz processed_at "null until applied"
        text error
    }
    purchase {
        uuid id PK
        uuid user_id FK
        text status "pending, paid, failed, refunded, part_refunded"
        text currency
        bigint total_minor
        text provider_checkout_id
        timestamptz created_at
        timestamptz paid_at
    }
    purchase_item {
        uuid purchase_id PK, FK
        int line PK
        uuid price_id FK
        text course_slug
        bigint amount_minor
    }
    subscription {
        uuid id PK
        uuid user_id FK
        uuid price_id FK "the plan and its interval"
        text status "active, past_due, canceled, ended"
        timestamptz current_period_start
        timestamptz current_period_end
        bool cancel_at_period_end
        timestamptz canceled_at
        text provider
        text provider_subscription_id "unique with provider"
    }
    payment {
        uuid id PK
        uuid user_id FK
        uuid purchase_id FK "set for a course purchase"
        uuid subscription_id FK "set for a renewal"
        text status "succeeded, failed, refunded, part_refunded"
        bigint amount_minor
        text currency
        text failure_reason
        text provider
        text provider_payment_id "unique with provider"
        timestamptz at
    }
    refund {
        uuid id PK
        uuid payment_id FK
        uuid purchase_id FK "with purchase_line, for one item"
        int purchase_line FK
        bigint amount_minor
        text reason "requested, dispute, other"
        text provider_refund_id
        timestamptz at
    }
    entitlement {
        uuid id PK
        uuid user_id FK
        text scope "course or campus"
        text course_slug "course scope only"
        text source "purchase, subscription, grant"
        uuid purchase_id FK "with purchase_line"
        int purchase_line FK
        uuid subscription_id FK
        uuid granted_by FK "the admin, for a grant"
        timestamptz valid_from
        timestamptz valid_until "null means no end"
        timestamptz revoked_at
        text revoke_reason "refund, dispute, failed renewal, admin"
    }
    product ||--|{ price : "sold at"
    course |o..o{ product : "named by"
    app_user ||--o{ provider_customer : "known to providers as"
    app_user ||--o{ purchase : makes
    purchase ||--|{ purchase_item : holds
    price ||--o{ purchase_item : "charged at"
    course ||..o{ purchase_item : "named by"
    app_user ||--o{ subscription : holds
    price ||--o{ subscription : "billed at"
    purchase |o--o{ payment : "paid by"
    subscription |o--o{ payment : "renewed by"
    payment ||--o{ refund : "reversed by"
    purchase_item |o--o{ refund : "refunded by"
    app_user ||--o{ entitlement : holds
    app_user |o--o{ entitlement : "granted by"
    purchase_item |o--o| entitlement : grants
    subscription |o--o| entitlement : grants
    course |o..o{ entitlement : "named by"
```

## Identity and access

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `app_user` | one person: email, display name, soft delete time | `id` UUID; `email` unique | user |
| `auth_identity` | one way that person signs in: a provider and the provider's id for them, and a password hash only if passwords exist | `id`; unique (`provider`, `subject`); `user_id` to `app_user` | user |
| `role` | the four roles: learner, ta, instructor, admin | `name` | seed |
| `user_role` | a role granted to a user, campus wide or for one course, with who granted it and when, and who revoked it and when | `id`; `user_id`, `role`; `course_slug` optional; `granted_by` and `revoked_by` to `app_user` | user |

Everyone who signs in is a learner, so slice one needs no `user_role` rows.
The `ta` role is for a person; the TA agent is not a user and needs no row.
Only an admin grants or revokes instructor, ta and admin, and there is no
self service path. `user_role` is its own audit log, so there is no
separate grant table: a row is never deleted or edited, except that a
revocation fills `revoked_by` and `revoked_at` once; granting the role
again adds a new row. A role holds while `revoked_at` is empty. The first
admin, the founder, is granted by a one time server command, which is the
only row with no `granted_by`.
On the device: only the signed in user's id and the device's refresh token.

## Catalogue

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `school` | slug, title, order and `slot` (`slot_i`, `slot_j`, its place on the campus lattice) from `campus.json` | `slug` | content |
| `course` | slug, title, school, order, `formatVersion`, the optional card `code`, `summary`, `kitchen_picture` and `kitchen_picture_alt`, and the git commit it was loaded from | `slug`; `school_slug` to `school` | content |
| `course_prerequisite` | a course a learner should take first | (`course_slug`, `requires_slug`), both to `course` | content |
| `season` | slug, title, order in its course | (`course_slug`, `slug`) | content |
| `episode` | slug, title, lesson, season, order in its season | (`course_slug`, `slug`); (`course_slug`, `season_slug`) to `season` | content |
| `source` | an episode's source: kind, title, url, citation | (`course_slug`, `episode_slug`, `id`) | content |
| `fact` | a verified statement from the episode's `ticket.json` | (`course_slug`, `episode_slug`, `id`) | content |
| `fact_source` | which sources back which fact | the fact key plus `source_id` | content |

The first five exist today. `school` has `position`, and migration 000010
gave it `slot_i` and `slot_j` in place of the four `place_` columns; both
are null only in a database not imported since that migration. `course`
has `position`, `format_version` and the nullable card fields `code`,
`summary`, `kitchen_picture` and `kitchen_picture_alt` (migration 000012,
`docs/specs/course-card.md`);
`course.content_rev`, the git commit,
is still to add. Prerequisites are in course format version 1:
`course.json` carries `prerequisites`, a list of course slugs with `[]`
for none, and the import loads them into `course_prerequisite`. `source`,
`fact` and `fact_source` are not built yet. On the device: a cached copy
of the catalogue for offline use, replaced on each fetch.

## Content

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `lecture` | the summary, the story scenes and the notes, both in the six beats, kept as JSON because the app renders them whole | episode key | content |
| `lecture_need` | a `needs` link from a lecture to an episode, in any course | episode key plus (`need_course_slug`, `need_episode_slug`) | content |
| `handout` | the four cheat sheet blocks as JSON | episode key | content |
| `deck` | one per episode; holds the cards | episode key | content |
| `card` | kind, front, back or steps, and the fact ids it cites | episode key plus `id` | content |
| `test` | the final, one per season, and one practice check per lecture; optional time limit; a planned season (no published episode) has no season test, and a course with no published episode has no final; a season has published episodes only when every earlier season has (validator rule `season-out-of-order`) | (`course_slug`, `key`) | content |
| `question` | kind, prompt, answer, the fields of its kind as JSON, its episode and the fact it rests on | test key plus `id` | content |

The episode key is (`course_slug`, `episode_slug`). A lecture's practice check
is stored as a `test` of kind `practice_check`, so every question has one
shape and one table; the loader fills in the question's episode, which the
format leaves out because it is the lecture's own. Questions keep a real
foreign key to `fact`: that is what links every wrong answer to the lecture
that teaches it. Story, notes and handout blocks cite facts inside their
JSON; only cards and questions carry fact ids as columns. On the device: the
same files, cached for offline use and replaced on each fetch.

## Learning records

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `enrolment` | a learner taking a course, and its status | `id`; unique (`user_id`, `course_slug`) | user |
| `episode_progress` | when the learner finished the lecture, saw the handout and went through the deck | (`user_id`, `course_slug`, `episode_slug`) | user |
| `card_review` | whether a card is marked known, and how often it was reviewed | user plus card key | user |
| `test_attempt` | one sitting of a test: timed or not, start, finish, score, and the content commit it was scored against | `id` UUID made on the device | user |
| `answer` | the learner's reply to one question in an attempt, and whether it was right | (`attempt_id`, `question_id`) | user |
| `test_score` | best and latest score per learner per test | (`user_id`, `course_slug`, `test_key`) | user, derived |

These are all user data. Their references to courses, episodes, cards, tests
and questions are by natural key with no foreign key, so a content load
never deletes or blocks them. `test_score` can be rebuilt from the attempts
at any time. `test_attempt.content_rev` matters because a question can
change between loads: an old attempt is still read against what it asked.
On the device: every one of these, in Dexie, written first there and
synced later; before accounts exist they live only on the device.

Built 2026-11-05 (migration `m20261105_000005_progress_sync`, spec in
`docs/specs/synced-progress.md`): `episode_progress` only. Its three time
fields merge per field, a value beating none and the earlier of two values
winning, so nothing is ever un set and devices agree whatever order they
push in. A push naming an episode the catalogue does not hold is skipped, not
stored. The other tables here wait for the practice tests.

## Whiteboard

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `note` | a note's text (built 2026-11-13, `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`) | (`user_id`, `course_key`, `id`); `id` is text, `course_key` is `school/course` | user |
| `bookmark` | a pinned lecture, handout, card or question | `id` UUID; user, course, optional episode | user |
| `reminder` | a reminder with a due time and a done time | `id` UUID; user, course, optional episode | user |

Each carries `deleted_at` instead of being deleted, so a delete made offline
syncs like any other change. The classroom canvas is a separate thing: a
Yjs document per learner per course, stored under Sync. Notes are kept on the
device in the `lls.notes.v2` localStorage blob and sync per
backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md; bookmarks and reminders
share that blob until
slices 2 and 3 land.

## Knowledge graph

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `concept` | one concept file: type, title, body, trust tier, status, the commit it was indexed from, a slug, a full text search column, and an empty embedding column for later | `id`, the bundle path without `.md`, folder included (`calculus/jacobian`) | index |
| `concept_link` | a typed link from one concept to another | (`from_id`, `predicate`, `to_id`) | index |
| `concept_episode` | an episode that teaches or uses a concept | concept plus episode key | index |
| `concept_citation` | one entry of the concept's Citations section, joined to a ticket fact or course source when it is one | (`concept_id`, `n`) | index |
| `trust_tier` | the tiers and their order | `tier` | seed |

Plain Postgres: a `tsvector` column with a GIN index for full text search, a
nullable `real[]` column for embeddings (written by `concepts index` with
the configured provider, nomic-embed-text v1.5 through Ollama by default,
and compared in Rust; a `vector` column would need pgvector, which the
stock `postgres:18` image lacks), and the 2 hop slice as two
joins over `concept_link` from the seed concepts. OKF tolerates links to
concepts not yet written, so `to_id` has no foreign key and `resolved` says
whether it points at a real concept. `status` marks a concept `superseded`
when the bundle names its successor in `superseded_by`, and `stale` when a
fact or source it cites changed or disappeared in a content load; until the
`fact` and `source` tables exist, `stale` is set by hand in the file.

The bundle layout is fixed, in [the spec](specs/knowledge-graph.md). It lives
in `concepts/` at the repo root, grouped by subject folders, each with an
`index.md`. The `id` carries the folder, and `slug`, the file name alone, is
generated from it and unique across the whole bundle, so a course can name a
concept by slug. The predicate (`needs`), the trust tier, the status and the
episode links are written in each file's frontmatter, under `relations`,
`trust_tier`, `status` and `episodes`; citations are numbered lines under
a `# Citations` heading. The one line `description` is frontmatter only, for
the folder's `index.md`. On the device: nothing; the TA runs on the server.

## TA

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `ta_conversation` | a learner's thread with the TA, tied to a course and optionally an episode | `id` UUID | user |
| `ta_message` | one turn, from the learner or the TA, with the graph commit it read | `id` UUID | user |
| `ta_context` | each concept retrieved for a TA turn, its hop from the seed, its score, and whether the reply used it | (`message_id`, `concept_id`) | user |
| `ta_citation` | each citation the reply shows: a concept citation or a ticket fact | (`message_id`, `n`) | user |

The retrieved context is kept with the reply, so any answer can be traced to
the concepts and citations behind it even after the graph is indexed again;
`bundle_rev` names the graph version. References to concepts and facts are
by key with no foreign key, for the same reason as the learning records. On
the device: the conversations the learner has opened, cached.

## Sync

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `device` | one signed in device: platform, label, refresh token hash, last seen, revoked | `id` UUID made on the device | user |
| `change_log` | every accepted change to a user row, in server order | `seq` | user |
| `sync_cursor` | how far each device has read each stream | (`device_id`, `stream`) | user |
| `classroom_doc` | the learner's classroom canvas for a course | `id`; unique (`user_id`, `course_slug`) | user |
| `doc_update` | the stored Yjs updates that make up a canvas | (`doc_id`, `seq`) | user |

A device pushes its changes, the server applies them to the user tables and
appends them to `change_log`, and every other device pulls the entries past
its cursor. Canvases sync as Yjs updates through `doc_update`, served live
by yrs. On the device: the outbox of changes not yet accepted, the
canvases in `y-indexeddb`, and its own cursor; nothing in Postgres is
device only.

Built 2026-11-05 for the records stream: `device`, `change_log` and
`sync_cursor`; `classroom_doc` and `doc_update` are not built.

- A device id belongs to the account that first used it; another account
  gets 403, so a browser shared by two accounts keeps one device id per
  account.
- `change_log.device_id` is nullable, ON DELETE SET NULL: removing a device
  never deletes the history other devices pull. `sync_cursor` rows go with
  their device; everything for a user goes with the account.
- `seq` order is commit order within one user, because a user's pushes
  serialise under an advisory lock.
- The cursor is what the device confirms with `after`. It only moves forward
  (an upsert keeping the greater value), and a pull without `after` reads
  from the stored cursor without advancing it.
- A request may assert the account it believes is signed in (`expectUser`);
  a mismatch is 409 and every answer names the session's user.

## Payments and access

| Table | Holds | Keys | Origin |
| --- | --- | --- | --- |
| `product` | one thing for sale: a course, or a subscription plan that unlocks the campus; active or not | `id`; `course_slug` for a course product | admin |
| `price` | a price for a product: currency, amount in the smallest unit, interval (none for a one time buy, month or year), active or not | `id`; `product_id` to `product` | admin |
| `provider_customer` | the payment provider's customer id for a user | (`user_id`, `provider`); unique (`provider`, `customer_id`) | user |
| `provider_event` | every webhook event received: type, payload, when received and when applied | (`provider`, `event_id`) | user |
| `purchase` | one order for one or more courses, and its status | `id` | user |
| `purchase_item` | one course in an order, at the price charged | (`purchase_id`, `line`) | user |
| `subscription` | a learner's plan: status, current period start and end, cancel at period end, the provider's ids | `id`; unique (`provider`, `provider_subscription_id`) | user |
| `payment` | each charge attempt for a purchase or a renewal, succeeded or failed | `id`; unique (`provider`, `provider_payment_id`) | user |
| `refund` | money returned on a payment, for one item or the whole charge | `id`; `payment_id` to `payment` | user |
| `entitlement` | the right to use a course or the whole campus: its source, valid from, valid until, revoked at | `id`; `user_id`; `course_slug` for course scope | user |

Access is decided in one place. A page or the server lets a learner into a
course when they hold an `entitlement` that is not revoked, whose
`valid_from` has passed, whose `valid_until` is empty or still ahead, and
whose scope is that course or the campus. Nothing else is checked: not
`purchase`, not `subscription`, not `enrolment`. Every other payment table
exists to write entitlements correctly.

How each event changes entitlements:

| Event | Entitlement change |
| --- | --- |
| a course purchase is paid | one course entitlement per item, from now, with no end |
| a subscription starts or renews | its campus entitlement runs until the new `current_period_end` |
| a renewal payment fails | none at once; the subscription turns `past_due` and the entitlement lapses at its `valid_until` unless a retry succeeds |
| a subscription is set to cancel at period end | none; it lapses at `valid_until` |
| a subscription is canceled at once | revoked now, reason `admin` or `refund` |
| an item or a whole purchase is refunded | that item's entitlements revoked, reason `refund` |
| a dispute is opened against a payment | its entitlements revoked, reason `dispute` |
| an admin grants access | a `grant` entitlement with `granted_by` set |

Webhooks are applied once: the handler inserts the event into
`provider_event`, does nothing if `(provider, event_id)` is already there,
and otherwise applies it and sets `processed_at` in the same transaction.
Every provider column is generic text, `provider` plus the provider's own
ids, because no provider is chosen yet. Products name courses by slug with
no foreign key, like user data, so a content load never deletes a product.
Until pricing says otherwise, a course with an active course product is
paid and every other course is free; that rule is a proposal, not a
decision. On the device: a read only copy of the learner's entitlements,
so access works offline until `valid_until`; the device never writes
them. Card details never touch our database; checkout runs on the
provider's pages.

## Decisions

- 2026-11-04, cohorts: not now. Learners are solo at first; the model
  keeps room for a cohort table and a membership table, added later
  without reshaping user data. No instructor dashboards yet.
- 2026-11-04, payments: in scope, both models. A learner can buy a
  single course, or subscribe to a plan that unlocks the whole campus.
  Access is decided only by `entitlement`; the payment provider is not
  chosen yet (question 9).
- 2026-11-04, roles: instructor and human TA roles exist, and only an
  admin grants or revokes them, the founder at first. There are no self
  service applications. Every grant and revocation records who did it and
  when, on `user_role` itself (see Identity and access).
- 2026-11-04, concepts: one concept bundle for the whole campus. A concept
  such as softmax exists once and every course points at it by concept id,
  so the TA can follow links across courses.
- 2026-11-04, whiteboard: notes, bookmarks and reminders are their own
  rows (`note`, `bookmark`, `reminder`), so they can be listed, searched,
  synced and fired; the classroom canvas may show them pinned, but it does
  not own them.
- 2026-11-04, sign in: email magic link, Google, Apple and passkeys, all
  in the first accounts build. Each method is a row in `auth_identity`
  (one user, many identities); passkeys also need a credential table.
- 2026-11-04, prerequisites: advice only. The campus draws the road and
  the registrar suggests the earlier course, but any learner may start any
  course; `course_prerequisite` never gates enrolment or access.
- 2026-11-04, retention: attempts and TA conversations are kept while the
  account exists. Deleting an account erases all personal data (progress,
  attempts, notes, bookmarks, reminders, TA conversations, sign in
  identities, sessions, devices) within 30 days. Payment records are kept
  as long as tax law requires, with personal details removed where the law
  allows.
- 2026-11-04, payment provider: decided when the payments slice starts,
  after a researched comparison of fees, sales tax handling, payouts and
  subscriptions; the model stays provider neutral until then.

## Open questions for the founder

1. Answered 2026-11-04: cohorts not now, room kept (see Decisions).
2. Answered 2026-11-04: payments in scope, per course purchases and a
   campus subscription (see Decisions).
3. Answered 2026-11-04: only an admin grants instructor and human TA,
   every grant recorded (see Decisions).
4. Answered 2026-11-04: one concept bundle for the whole campus (see
   Decisions).
5. Answered 2026-11-04: whiteboard items are their own rows (see
   Decisions).
6. Answered 2026-11-04: email magic link, Google, Apple and passkeys (see
   Decisions).
7. Answered 2026-11-04: prerequisites are advice only (see Decisions).
8. Answered 2026-11-04: keep while the account is active, full erase
   within 30 days of deletion (see Decisions).
9. Answered 2026-11-04: decided at the payments slice, after a researched
   comparison (see Decisions).

## What we build first

The smallest slice for accounts plus synced progress adds six tables to the
four catalogue tables that exist today:

1. `app_user`
2. `auth_identity`
3. `device`
4. `episode_progress`
5. `change_log`
6. `sync_cursor`

Progress already lives on the device in this plan, so this slice signs a
learner in, saves their marks only while signed in (a signed out learner is
told to sign in and nothing is kept; decision-7), and keeps them the same on
every device they use. Built 2026-11-05; sign out pushes once more and then
clears the device, except that offline it keeps unpushed marks until that
learner signs in there again (founder decision, in the spec).

Payments come second: after accounts and synced progress, and before any
paid content goes live. That slice adds twelve tables:

1. `product` and `price`, the catalogue of what is for sale
2. `provider_customer` and `provider_event`, the provider mapping and the
   webhook log
3. `purchase` and `purchase_item`, for per course buys
4. `subscription`, for the campus plan
5. `payment` and `refund`, because failed renewals and refunds change
   access
6. `entitlement`, the one place access is decided
7. `role` and `user_role`, because only an admin may create products,
   set prices and grant access by hand

The pages check `entitlement` from this slice on, so no paid course can
open without one.

With the practice tests, whenever that slice lands: `test_attempt`,
`answer`, `test_score` and `card_review`, which need the content tables
`deck`, `card`, `test` and `question` loaded first.

Everything else waits: `enrolment` until a page lists a learner's own
courses, since it never decides access; the rest of the content tables,
`source`, `fact` and `course_prerequisite` until a page or the TA reads them
from the server; the whiteboard tables and `classroom_doc` with `doc_update`
until the classroom canvas is built; and the knowledge graph and TA tables
until the TA is built.
