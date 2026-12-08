# Le Last Slice platform

The university: one app for web, desktop and phones, hosting many courses.
The plan is [docs/architecture.md](docs/architecture.md).

## Run it

Needs Podman with a running machine and a compose provider (Docker Compose).
From the repo root:

```sh
podman compose -f deploy/compose.yaml up -d --build
```

Then open <http://localhost:8081> for the isometric campus, drawn from the live
catalogue, and <http://localhost:8081/demo> for the sample campus with several
schools. The server answers on <http://localhost:8080/api/catalogue> and
<http://localhost:8080/healthz>. Mailpit, which catches every email the server
sends, is at <http://localhost:8025>.

Stop it with:

```sh
podman compose -f deploy/compose.yaml down
```

### Moving a running stack onto the pinned network

The compose file pins its network to `172.30.81.0/24`, so the web
container's address can be the one `TRUSTED_PROXIES` trusts. A stack
started before that runs on the old `lelastslice_default` network (on one
machine, `10.89.2.0/24`), which must go. Recreate the stack:

```sh
podman compose -f deploy/compose.yaml down
podman compose -f deploy/compose.yaml up -d --build
```

`down` keeps the named volumes, `dbdata` (Postgres) and `ollamadata` (the
pulled embeddings model), so no data and no model download is lost. Do not
add `-v`, which deletes them.

`up` fails if the host already uses `172.30.81.0/24` for another network.
Then pick a free `/24` and change three lines of `deploy/compose.yaml`
together: the `subnet` under `networks.default.ipam.config`, the web
service's `ipv4_address` (an address in the new subnet, not its `.1`
gateway), and the server's `TRUSTED_PROXIES`, which must name that same
address, or every learner shares one rate limit again.

## Sign in locally

The Registrar's Office (accounts and sign in) lives under `/api/auth` and
`/api/me`. Locally, sign in by email:

1. Open the web app at <http://localhost:8081> and ask for a sign in link.
2. Open Mailpit at <http://localhost:8025> and click the link in the email. It
   opens the web app's confirm page, `/registrar/confirm#token=...`; the token
   sits after the `#`, so the browser never sends it to a server and it stays
   out of proxy logs.
3. The page posts the token to `POST /api/auth/magic-link/verify`, which
   signs you in. The link works once, for 15 minutes.

Passkeys work on `http://localhost` too, once you are signed in. Google and
Apple stay off until their credentials are set (see Configuration below).

Create the first admin once, with the stack running (any address; the account
is created if it does not exist):

```sh
podman compose -f deploy/compose.yaml exec server \
  lelastslice-server admin create --email you@example.com
```

A second run is refused. Every later role is granted by an admin in the app.

### Configuration

The server reads these from its environment; `deploy/compose.yaml` sets the
local values.

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | Postgres connection URL (required) |
| `SITE_ORIGIN` | the web app's origin as the browser sees it, such as `http://localhost:8081` (required) |
| `COOKIE_SECURE` | `true` (default) marks cookies Secure; `false` only for local plain http |
| `TRUSTED_PROXIES` | our own proxies' addresses or networks (comma separated, such as `172.30.81.10` or `10.0.0.0/8`): a request from one of them is keyed by its rightmost X-Forwarded-For hop that is not one of them; any other caller by its own address, whatever it forwards. `TRUST_FORWARDED_FOR=true` is refused |
| `INVITE_EMAILS` | the pilot invite list: comma separated addresses (trimmed, case ignored). Set, it gates every way in (link request and verify, Google, Apple, passkey login); only these addresses sign in, and an unlisted link request gets the same answer as a listed one. Unset or blank leaves sign in open. A list with a bad entry or no address stops the server at startup. Remaining differences: a failed mail send (503) or token insert (500) answers a listed address only, and an unlisted request returns faster. Open sessions are not ended; removal applies at the next sign in. `admin create` ignores it |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_TLS`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM` | the email sender; without `SMTP_HOST`, sign in by email is off. `SMTP_TLS` is `starttls` (default), `tls` or `none` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | turn on Sign in with Google |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | turn on Sign in with Apple (the Services ID, team, key id and the `.p8` key's PEM text) |
| `EMBEDDINGS` | the embeddings provider for concept search: `ollama` (default), `openai_compatible` for a third party, or `off`. Privacy: with `openai_compatible`, every learner's search question and every concept text is sent to that vendor; the default Ollama keeps them on our own hosts |
| `EMBEDDINGS_URL`, `EMBEDDINGS_MODEL` | the provider's base URL and model; default `http://ollama:11434` and `nomic-embed-text:v1.5` for Ollama, both required for `openai_compatible` (the URL is the part before `/embeddings`) |
| `EMBEDDINGS_API_KEY`, `EMBEDDINGS_DIMENSIONS`, `EMBEDDINGS_TIMEOUT_MS` | an optional bearer token (never logged), the dimensions to ask for, and the per question timeout (default 2000); past it, search runs on text alone |
| `EMBEDDINGS_INDEX_TIMEOUT_MS`, `EMBEDDINGS_CONFIDENT_COSINE` | the per batch timeout at index time (default 120000), and the cosine from which a vector match alone is confident (nomic 0.69; none for other models) |
| `EMBEDDINGS_DOCUMENT_PREFIX`, `EMBEDDINGS_QUERY_PREFIX` | override the model's task prefixes (nomic's are `search_document:` and `search_query:`, each followed by a space) |

Setting only some of a provider's variables stops the server at startup, so a
typo cannot quietly switch a provider off.

Concept search is limited per client to 60 searches a minute after a burst
of 20 (then 429 with `Retry-After`). Question vectors are cached (1024 most
recent) and at most 4 provider calls run at once; past that a question runs
on text alone rather than waiting.

Concept vectors are written by `concepts index`, run with the same
`EMBEDDINGS` settings as the server; `concepts drift` exits 1 when the
configured model is not the one the index was built with. The local stack
mounts `concepts/` read only into the server, so with it up:

```sh
podman compose -f deploy/compose.yaml exec server lelastslice-server concepts index
podman compose -f deploy/compose.yaml exec server lelastslice-server concepts drift
```

## Test it

Web, from the repo root:

```sh
pnpm install
pnpm --filter @lelastslice/web test
```

The browser suite (Playwright, both renderers) starts its own dev server:

```sh
pnpm --filter @lelastslice/web exec playwright install chromium
pnpm --filter @lelastslice/web test:e2e
```

The full stack suite has no mocks. It drives the running compose stack (web on
8081 through nginx, the real server and database, Mailpit on 8025): magic link,
link reuse, passkey with a Chromium virtual authenticator, CSRF and the admin
command. Bring the stack up first. Every run uses fresh email addresses; the
admin test removes the first admin grant it makes, and skips itself if the
stack already has an admin:

```sh
podman compose -f deploy/compose.yaml up -d --build
pnpm --filter @lelastslice/web test:e2e:stack
```

Server, against a throwaway Postgres and a throwaway Mailpit. Each test
creates its own database there, runs the migrations on it and drops it
afterwards, so the role in `DATABASE_URL` needs the right to create databases.
The mail test sends through Mailpit and reads the message back from its API.
The block starts Postgres and Mailpit, both reachable from this machine only:

```sh
podman run -d --name lelastslice-test-pg -p 127.0.0.1:5432:5432 \
  -e POSTGRES_PASSWORD=postgres postgres:18
podman run -d --name lelastslice-test-mail -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 \
  docker.io/axllent/mailpit:v1.33.0
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres \
  MAILPIT_SMTP=localhost:1025 MAILPIT_API=http://localhost:8025 cargo test
podman rm -f lelastslice-test-pg lelastslice-test-mail
```

## Courses

The server loads `courses/campus.json` and every `courses/*/course.json` at
startup, all of format version 1 (any other version is refused, naming the
file). `campus.json` sets the order of schools and of the courses in each, and
each school's slot on the campus lattice; a course lists its prerequisites. Check
them with:

```sh
node packages/course-format/src/cli.ts validate courses
```

`courses/sample` is placeholder data for the skeleton.
