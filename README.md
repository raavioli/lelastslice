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
| `TRUST_FORWARDED_FOR` | `true` takes the client IP from the last `X-Forwarded-For` hop; set it only when the server is reachable through the proxy alone |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_TLS`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM` | the email sender; without `SMTP_HOST`, sign in by email is off. `SMTP_TLS` is `starttls` (default), `tls` or `none` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | turn on Sign in with Google |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | turn on Sign in with Apple (the Services ID, team, key id and the `.p8` key's PEM text) |

Setting only some of a provider's variables stops the server at startup, so a
typo cannot quietly switch a provider off.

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
The mail test sends through Mailpit and reads the message back from its API:

```sh
podman run -d --name lelastslice-test-pg -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres postgres:18
podman run -d --name lelastslice-test-mail -p 1025:1025 -p 8025:8025 \
  docker.io/axllent/mailpit:v1.33.0
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres \
  MAILPIT_SMTP=localhost:1025 MAILPIT_API=http://localhost:8025 cargo test
podman rm -f lelastslice-test-pg lelastslice-test-mail
```

## Courses

The server loads `courses/campus.json` and every `courses/*/course.json` at
startup, all of format version 1 (any other version is refused, naming the
file). `campus.json` sets the order of schools and of the courses in each, and
each school's optional tile place; a course lists its prerequisites. Check
them with:

```sh
node packages/course-format/src/cli.ts validate courses
```

`courses/sample` is placeholder data for the skeleton.
