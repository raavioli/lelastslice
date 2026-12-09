# Rust practices

The Rust server in `server/` follows two guides:

* Canonical, [Rust best practices](https://canonical.github.io/rust-best-practices/)
* Apollo GraphQL, [Rust best practices](https://github.com/apollographql/rust-best-practices)

The lints live in the root `Cargo.toml` under `[workspace.lints]`, and
`server/Cargo.toml` opts in with `lints.workspace = true`. Test settings live
in `server/clippy.toml`. CI runs `cargo clippy --all-targets -- -D warnings`,
so every lint set to `deny` or `warn` fails the build.

## The checklist

Each source is a chapter or section of one of the two guides, or "Project
policy" for a rule neither guide states. Where a rule has no lint, the review
rule is the enforcement: a reviewer asks for it in the pull request.

| Rule | Source | Enforced by |
| --- | --- | --- |
| Minimise `unsafe`; here it is forbidden outright, which is stricter than the guide (Canonical asks for minimal `unsafe` and a SAFETY comment on each block) | Canonical, Unsafe discipline; stricter by project policy | `unsafe_code = "forbid"`, `undocumented_unsafe_blocks` |
| No `unwrap` or `expect` in production code | Canonical, Error and panic discipline; Apollo 4.2 | `unwrap_used`, `expect_used` |
| No `panic!` | Canonical, Error and panic discipline | `panic` |
| No `todo!` or `unimplemented!` (Apollo 4.1 lists them as panic alternatives, so banning them is stricter) | Project policy | `todo`, `unimplemented` |
| No `dbg!` | Project policy | `dbg_macro` |
| Errors are `Result`, with `thiserror` types in the library | Apollo 4.1, 4.3 | review |
| `# Errors` section on a public function that returns `Result` | Apollo 8.7, 8.8 (lint table), 8.9 | `missing_errors_doc`, `missing_panics_doc` |
| Fix a warning, never silence it; a silenced lint is `#[expect]` with a reason | Apollo 2.4 | `allow_attributes`, `allow_attributes_without_reason` |
| Lints are configured once, in the workspace | Apollo 2.5 | this file and `Cargo.toml` |
| No glob imports | Canonical, Import discipline | `wildcard_imports`, `enum_glob_use` |
| Import a trait used only for its methods as `use Trait as _` | Project policy | `unused_trait_names` |
| Use `Self` inside an `impl` | Canonical, Code discipline, "When to use Self" | `use_self` |
| Never omit lifetime parameters from a type | Canonical, Function discipline, "Hide generic type parameters" | `elided_lifetimes_in_paths` |
| No needless path qualification | Project policy | `unused_qualifications` |
| No indexing or slicing that can panic on external input (nearest: Canonical, Error and panic discipline, never panic on user input) | Project policy | `indexing_slicing` |
| Checked numeric casts (`try_from`) | Project policy | `cast_possible_wrap`, `cast_possible_truncation`, `cast_sign_loss` |
| Use `let else` | Apollo 4.2 | `manual_let_else` |
| Use `map_or` rather than `map` then `unwrap_or` | Apollo 2.3, 1.3 | `map_unwrap_or` |
| No closure that only calls a method | Project policy | `redundant_closure_for_method_calls` |
| A statement that returns nothing ends with a semicolon | Canonical, Function discipline, "No-information returns" | `semicolon_if_nothing_returned` |
| Every public type implements `Debug` (secrets redacted by hand) | Project policy | `missing_debug_implementations` |
| Only expose what is used | Project policy | `unreachable_pub` |
| Borrow, do not clone | Apollo 1.1 | `redundant_clone`, `needless_collect` |
| No oversized enum variants, no needless `Result` | Apollo 2.3 | `large_enum_variant`, `unnecessary_wraps` |
| Declare a module root in `mod.rs`, not in a same name file | Canonical, Structural discipline, "Use mod.rs to declare a module-root" | `self_named_module_files` |
| No `to_string` on a `&str` | Project policy | `str_to_string` |
| Never hold a lock across `.await` | Project policy | `await_holding_lock` |
| No blocking `std::fs` call on an async worker | Project policy (audit finding, 2026-11-05) | review; use `tokio::task::spawn_blocking` |
| Doc comments put code in backticks | Project policy | `doc_markdown` |
| Rustdoc links point at public items (related: Apollo 8.8, `broken_intra_doc_links`) | Project policy | `rustdoc::private_intra_doc_links` |
| Every public item is documented | Apollo 8.9 | `missing_docs` |
| A command line tool prints through one helper | Project policy | `print_stdout`, `print_stderr` |

## Deliberate deviations

The founder approved these two departures from the guides.

* SeaORM entity preludes (`use sea_orm::entity::prelude::*` in
  `server/src/entities/*.rs`) and `sea_orm_migration` preludes
  (`use sea_orm_migration::prelude::*` in `server/src/migration/*.rs`) stay as
  glob imports. Canonical, Import discipline, says not to use preludes in
  production code; they stay because SeaORM's generated entity code relies on
  them. Clippy never flags a glob from a module named `prelude`, so no
  `#[expect]` is needed; the deviation is a review rule. Outside those two
  folders, `sea_orm::prelude::*` is not used: import the names.
* The `lelastslice-server` binary returns `Box<dyn std::error::Error + Send +
  Sync>` from `main` and its helpers. Canonical allows type erased errors only
  in prototypes, and Apollo 4.4 recommends `anyhow` for binaries; Apollo 4.7
  shows this `Box<dyn std::error::Error + Send + Sync>` form in `main`, which
  is what the binary follows. The library keeps `thiserror` types.

## Judgment rules

* A lint is silenced only with `#[expect(lint, reason = "...")]`, and the
  reason says why the code is right, not what the lint is. An `expect` that
  stops firing is itself a warning, so stale ones are found.
* `NonZeroU32` limits are `const` values built with `NonZeroU32::new(n).unwrap()`.
  Clippy allows `unwrap` in code that is always evaluated at compile time
  (`allow-unwrap-in-consts`, default true), and a zero fails the build.
* A secret (password, key, token, client secret) never reaches `Debug`, logs
  or error text. A type that holds one gets a manual `Debug` that prints
  `<redacted>`, and a test in `server/tests/debug_output.rs`.
* A file read that can be large or slow, on an async path, goes through
  `tokio::task::spawn_blocking`.
* Test code may use `unwrap`, `expect`, `panic` and indexing in `#[test]`
  functions (`server/clippy.toml`). A helper function in a test crate is not
  a test function, so a test file with helpers carries a crate level
  `#![expect(..., reason = "...")]` for the lints its helpers trip.
* The `print_stdout` and `print_stderr` lints are lifted in exactly one place:
  the `output` module in `server/src/main.rs`.
* The server tests share one Postgres, reached on `localhost:55432` through
  an ssh forward into the Colima VM (`.claude/skills/ci-local/SKILL.md`).
  Now and then a connection gets a stray `0x00` byte where Postgres should
  answer: sqlx reports `unexpected response from SSLRequest: 0x00`, and
  `unknown message type: '\0'` with `sslmode=disable` (LLS-89). Measured:
  5 of about 100 runs of the six auth test binaries; 2 and 2 stray bytes in
  40 paired runs with and without `sslmode=disable`, so the sslmode is not the
  cause; Postgres's own log showed no protocol error. The ssh forward is the
  likely source, but that is an inference: its side was never captured. The
  helper that makes each test's database, `TestDb` in
  `server/tests/common/mod.rs`, retries that one class of error (a `Protocol`
  error on a connection) up to five times, once, on a fresh database name; a
  refused port, a pool timeout, a wrong password or a bad statement comes back
  at once, and the admin connect gives up after ten seconds. The retry is a
  bound on a rare failure, not a guarantee. It does not reach a connection
  that a test's own pool opens later, nor one a test opens outside `TestDb`.
  A database whose cleanup fails is named on stderr; a lost reply to
  `CREATE DATABASE` can still leave one behind (pre existing). The helper runs
  under ci-local and under the CI runner (a Postgres service container, no
  ssh), where the retry should never fire. `server/tests/test_db_connect.rs`
  puts a proxy that fakes the stray byte in front of the database and fails
  if the retry is removed, unbounded, nested, or widened to other errors.
