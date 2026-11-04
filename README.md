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
<http://localhost:8080/healthz>.

Stop it with:

```sh
podman compose -f deploy/compose.yaml down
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

Server, against a throwaway Postgres. Each test creates its own database
there, runs the migrations on it and drops it afterwards, so the role in
`DATABASE_URL` needs the right to create databases:

```sh
podman run -d --name lelastslice-test-pg -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres postgres:18
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres cargo test
podman rm -f lelastslice-test-pg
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
