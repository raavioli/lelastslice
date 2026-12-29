# Deploy runbook

How a main commit runs on this Mac as the pilot stack (LLS-74.1, decision-34
host ruling: local first). Sign in needs real mail and is out of scope until
LLS-75; the site, catalogue and cheat sheets work without it.

Everything here starts when a person starts it. No workflow runs on a push or
a merge (every workflow stays `workflow_dispatch` only).

## What is published, and why public (once made public)

`cd.yml` publishes two images, each for `linux/amd64` and `linux/arm64`, to
GitHub Container Registry:

- `ghcr.io/raavioli/lelastslice-server:SHA`
- `ghcr.io/raavioli/lelastslice-web:SHA`

Each image also carries two staging tags, `SHA-arm64` and `SHA-amd64`, which
hold the platform images that `SHA` joins. They are never deployed. A resume
(a second dispatch of the same sha, below) rewrites them until `SHA` exists.

`SHA` is the full 40 hex main commit, and one tag names both platforms: a
machine pulls its own architecture by the same tag (this Mac gets arm64, the
Ubuntu laptop gets amd64). Each platform is built natively on a hosted runner
of its own architecture (`ubuntu-24.04-arm` for arm64, `ubuntu-24.04` for
amd64), never under emulation. A sha published before LLS-186.3 is arm64 only
(for example `a064611032abc32b80c7603255377b4284f5a147`), and as its `SHA` tag
is published once and never overwritten, it stays so: a machine that needs amd64
must run a sha published after that change. The platforms of a tag are listed
by `docker buildx imagetools inspect IMAGE:SHA`.

The images are meant to be public
(founder 2026-12-18), so that `deploy/deploy-local.sh` pulls without a login.
That is acceptable because the code and the courses are already public. What
could leak is a secret that slipped into an image, so `cd.yml` runs
`deploy/secret-check.sh` on each built image, on both platforms, before any
push. Pulling a public image needs no login, so `deploy-local.sh` never runs
`docker login`.

A published package is not public by itself. GitHub's documentation (context7
`/github/docs`, 2026-12-19) says: the default visibility of a first published
package is private; a package linked to a repository inherits that
repository's access permissions "but not the visibility"; and the link only
counts if it exists before the first publish, as the Docker label
`org.opencontainers.image.source` makes it. So `cd.yml` builds each image
with `labels: org.opencontainers.image.source=https://github.com/raavioli/lelastslice`,
which links the package to the repository before its first publish. The
documentation names one way to set a package public: the package's settings
page, "Danger Zone", "Change visibility". The REST packages endpoints it lists
only list, get, delete and restore packages; none changes visibility. A
package made public cannot be made private again. The first publish therefore
has a step of its own, below.

### What the secret scan covers, and what it does not

It exports the image's final filesystem and its configured environment, and
fails on:

- a `.env` file or `.env.*` file (not `.example`, `.sample` or `.template`);
- a `*.key` file, an `id_rsa`, `id_dsa`, `id_ecdsa` or `id_ed25519` file, and
  a `.git` folder;
- any file, a `.pem` or not, whose content holds a `PRIVATE KEY` block. It
  judges content, not name or place: a `.pem` that holds only certificates
  passes, and so does a symlink such as Alpine's `/etc/ssl/cert.pem`;
- an `.npmrc` that holds an auth setting and a `.netrc` that holds a login;
- an image environment variable named like a secret (TOKEN, SECRET, PASSWORD
  or KEY) with a value.

It does not cover: files in earlier layers that a later layer deleted (the
layers are published too, so a deleted secret is still in the image);
secrets passed as build arguments, which stay in the image history; secrets
in a format it does not recognise (an API key inside an ordinary file, a
database dump, a private key in a binary file, which `grep -I` skips, or a
PGP private key block); or the repository itself.
Keep secrets out of the build context and out of build arguments; the scan
is a last guard, not a scanner of everything.

The deploy rule `deploy/image-check.sh` (the server reads `/courses` and
`/media` and owns and writes neither) runs on the server image only. The
secret scan runs on both images in `cd.yml` and in the CI `images` job, so a
web image problem shows on a pull request, not first in `cd.yml`.

## Deploy a main commit

1. Land the change on main. Pick its full commit sha (`git rev-parse origin/main`
   after a fetch, or the merge commit shown on the pull request).
2. Dispatch `ci.yml` on `main`. Decision-41: CI runs on pull request heads, so
   a merge commit has a CI run only when someone dispatches `ci.yml` on main
   at it. Wait until every job is green. The run's head sha must equal the sha
   you are deploying, so dispatch it before anything else lands on main.
3. Dispatch `cd.yml` from `main` with the input `sha`. All three jobs (`gate`,
   `build` and `publish`) name the GitHub environment `pilot`, whose
   deployment branch policy allows `main` only, and carry
   `if: github.ref == 'refs/heads/main'` as a second line. Both stop an
   accidental dispatch from a branch. They are not a control against a
   collaborator with write access: a branch runs its own copy of `cd.yml`,
   which can drop both. The real bound is who has write access to
   the repository (1 collaborator today). Two dispatches of one sha cannot run
   at once: a `concurrency` group keyed on the sha queues the second behind
   the first and never cancels a running one. The `gate` job runs
   `deploy/cd-gate.sh` and refuses, publishing nothing, unless the input is 40
   hex, the commit is an ancestor of `origin/main`, and a `ci.yml` run with
   exactly that head sha concluded success. Then the `build` job runs
   one leg per platform, `linux/arm64` on `ubuntu-24.04-arm` and
   `linux/amd64` on `ubuntu-24.04`, both native, with no QEMU. Each leg checks
   out main at `tools/` (the scripts that check come from main, never from the
   commit) and the commit at `src/` (the build context only), builds both
   images for its platform, runs the deploy rule (`deploy/image-check.sh`) on
   its server image and the secret check on both images, and hands the checked
   images to `publish` as an artifact. A leg never logs in or pushes, and its
   token has `contents: read` only (the artifact upload uses the run's own
   runtime token). A failing leg does not cancel the other (it sets
   `fail-fast: false`), so both platforms report. The `publish` job needs
   every leg, so a failed check on either platform stops the run before any
   push; it builds nothing, so what is pushed is the same bytes that were
   checked. It loads both platforms' images, logs in to ghcr.io with the job
   token, and skips any tag that already exists in the registry, never
   overwriting it (`deploy/tag-free.sh` runs on the final tag `SHA` of both
   images, before any push: the `SHA` tag is published once, so the digest
   recorded for it stays true; only the staging tags can be rewritten). For
   each image whose tag is free it pushes both platform images under the
   staging tags `SHA-arm64` and `SHA-amd64`, then joins them
   under the one tag `SHA` with `docker buildx imagetools create`, last. The
   staging tags are only a way to hold the two platform images in the
   registry; deploys pull `SHA`. Nothing is pushed unless every check passed on
   both platforms. If a push fails after the other image was joined (a
   registry error), dispatch `cd.yml` again with the same sha: the image
   already published is skipped, never moved, and only the missing one is
   pushed (its staging tags are written again, its `SHA` tag is created once);
   with both published the run fails at the tag step. The builds and checks of
   both platforms run again each time. The publish job's token has
   `contents: read`, `packages: write` and `actions: read`, nothing else.
   The `ci.yml` `images` job builds and checks both images on both platforms
   the same way, so an amd64 only failure shows on a pull request.
4. On this Mac, once: create the Colima profile for the pilot (the founder
   does this; the script refuses and prints the same command if it is
   missing):

   ```text
   colima start --profile pilot --activate=false
   ```

   This makes the docker context `colima-pilot` and leaves the active context
   alone. The profile is separate from `testdb`, which the tests own.
5. Deploy: `bash deploy/deploy-local.sh SHA`. It checks the media folder
   exists, that ports 8180 and 8181 are free (or held by the pilot's own
   containers), pulls both images, runs `deploy/compose.prod.yaml` as project
   `lls-pilot` with `LLS_SHA=SHA` and waits for health, runs `deploy/smoke.sh`
   against `http://127.0.0.1:8181` and `http://127.0.0.1:8180/healthz`, and
   only then records SHA and the two image digests as the last good sha in
   `lls-pilot/last-good` under the repository's git common dir.
   Open `http://localhost:8181`; a cheat sheet prints from
   `/course/mathematics/math-101/vectors/handout`.

The smoke test checks the campus page, the catalogue (both real courses), the
cheat sheet page address and the episode API behind it (nginx answers every
client route with the page shell, so the page address alone proves nothing),
the episode video, and the server's `/healthz`. The video check reads the same
episode API answer (`math-101/vectors`; the catalogue does not list episodes),
requires its lecture to declare a `video` entry, then asks for
`/api/courses/math-101/episodes/vectors/video`: a HEAD must answer 200 with
`Content-Type: video/mp4`, and a GET with `Range: bytes=0-1023` must answer
206, the span the player seeks with. A video that is missing from the media
folder fails the smoke test, so a deploy without its video does not stand.

### First publish: make the packages public

Do this once, after the first successful `cd.yml` run, before step 5. GitHub
creates each package private (see "What is published"), and `deploy-local.sh`
pulls without a login.

1. Check as an anonymous client. An empty `DOCKER_CONFIG` has no credentials:

   ```text
   DOCKER_CONFIG=$(mktemp -d) docker manifest inspect ghcr.io/raavioli/lelastslice-server:SHA
   DOCKER_CONFIG=$(mktemp -d) docker manifest inspect ghcr.io/raavioli/lelastslice-web:SHA
   ```

   A public package answers with the manifest JSON. A private one, and a
   package that was never published, both answer `denied` (measured
   2026-12-19 against `ghcr.io/raavioli/lelastslice-server`, which does not
   exist yet), so right after a publish `denied` means private.
   With a token that has `read:packages`, `gh api
   /user/packages/container/lelastslice-server --jq .visibility` reads the
   visibility directly (`public` or `private`).
2. If either is private, make it public in the browser; there is no API call
   for it. On GitHub, open the package `lelastslice-server` from the
   Packages tab of the `raavioli` profile, then its "Package settings" (and the
   same for `lelastslice-web`), go to "Danger Zone", click "Change visibility",
   choose Public and type the package name to confirm. This
   cannot be undone. Repeat step 1 and confirm both answer with JSON.

New tags of a package that is already public stay public, so this is once per
package, not per deploy. Until it is done `deploy-local.sh` stops at the pull
and names this section.

### First deploy's check

The environment's branch rule is read back, not provoked. A branch dispatch of
`cd.yml` proves only the job level `if` (all three jobs are skipped on it
whether or not the environment policy exists), so it cannot show the policy.
Read the policy:

```text
gh api repos/raavioli/lelastslice/environments/pilot/deployment-branch-policies
```

It must list exactly one policy, `name` `main`, `type` `branch`; anything else
means the environment no longer limits deployments to main. Separately, a
dispatch of `cd.yml` from a branch should start no job (the `if`); that is a
check of the `if` only. Do both before the first real deploy.

## When a deploy fails, and the migration limit

If the compose up or the smoke test fails, the script brings the last good sha
back up, smokes it, and exits 1 saying `rolled back to SHA`. Deploying the
sha that is already the last good one keeps it as the rollback target. With no
last good sha it takes the stack down (the database volume stays) and says so;
a down that fails is reported, not hidden. A failed pull changes nothing. A failed
write of the state file (the folder, the temporary file, the write or the
move into place) does not roll back, because the new sha passed its smoke
test: it stays running, the script names the step, says the sha is NOT
recorded as the last good sha, and exits 1; the earlier last good sha stays in
the file. Until it is recorded, the next deploy names the earlier sha as the
one running and rolls back to it, so fix the cause, then run
`deploy-local.sh SHA` again with the same sha: it smokes the running stack and
records the sha.

A rollback cannot undo a database migration. The server runs its migrations
when it starts and exits when the database holds a migration its binary does
not have (`Migrator::up`, sea-orm-migration). So if the new sha ran a
migration and then failed, the old sha will not come back healthy. When the
rollback fails, the script reads the server log: if it shows the migration
error (`this migration has been applied but its file is missing`), it says
plainly `rollback failed; the database has migrations newer than SHA; restore
from backup (LLS-77)`. Until backups exist (LLS-77) there is nothing to
restore from: treat a deploy that adds a migration as one way. If the log
shows no migration error, it names the step that failed (the compose up or the
smoke test of the last good sha) and says the database is not the cause it can
see; a port taken, an image pruned or a slow smoke can fail a rollback too.

## Show the pilot: the demo link

`deploy/demo-link.sh` opens the pilot (`http://127.0.0.1:8181`) to anyone with
its address, through a Tailscale Funnel (decision-48), off except during a
demo. Friends cannot sign in yet (LLS-75), so they can only look.

- `bash deploy/demo-link.sh on` checks, then opens. It prints `OPEN at
  https://NAME/`, the product page `/place/pizza` and the minutes left.
- `bash deploy/demo-link.sh status` prints `closed`, `OPEN` with the minutes
  left, or `UNKNOWN` when Tailscale does not answer (exit 1).
- `bash deploy/demo-link.sh off` prints `CLOSED` and ends the process that
  holds the link, so the timer ends with it.

The link closes by itself after 2 hours, the most `on` allows. When `off` still
sees a Funnel, it runs `tailscale funnel reset` without asking (clearing every
Serve and Funnel setting on this machine) and says so. `STILL OPEN` means that
failed too: quit Tailscale, then run `status`.

`on` opens nothing while a check fails, and names every failed check:

- The feedback address is not set: set the repository variable
  `FEEDBACK_ADDRESS`.
- The pilot does not serve the feedback address: publish and deploy a main
  commit built after the address was set ("Deploy a main commit").
- The pilot does not answer, or fails its smoke check: deploy it first.
- A missing tool, state folder or invalid time limit exits 2, naming it.

A reboot or Tailscale restart ends the link and nothing brings it back: a
process holds it, and only a `--bg` Funnel resumes (Tailscale docs, "Effects of
rebooting and restarting"). Any command closes a Funnel found past its limit or
unwatched. After a restart, run `on`.

First use: the tailnet owner allows Funnel once (MagicDNS, HTTPS certificates
and a `funnel` attribute in the policy file, in the Tailscale admin console).
`on` waits 30 seconds, then closes and prints what Tailscale said (maybe a link).

## What the stack is

`deploy/compose.prod.yaml`: Postgres 18 with the named volume `dbdata`, the
server and the web front end from the two images, every published port on
`127.0.0.1` only: 8180 for the server and 8181 for the web front end, not the
dev stack's 8080 and 8081, so the smoke test cannot answer from the wrong
stack. No Mailpit and no Ollama. The server gets the settings
`deploy/compose.yaml` gives it, minus mail and Ollama, with `EMBEDDINGS=off`.
With no `SMTP_HOST` the server starts and logs "sign in by email is off"
(`server/src/main.rs`): nobody can sign in. Episode video is read from
`LLS_MEDIA_DIR`, an absolute path that `deploy-local.sh` defaults to `media`
in the main checkout (the parent of the git common dir), so a run from a lane
worktree finds the same files; the folder is mounted read only.

## Out of scope

- Sign in on the pilot (needs real mail, LLS-75), a domain and HTTPS
  (decision-34, items 2 to 6).
- Backups of the database volume (LLS-77), and with them any way back past a
  migration.
- A demo link that stays on: it is off outside a demo (decision-48).
- Deploy on merge: a workflow that starts itself would need a new decision on
  the dispatch only rule.
- Concept vectors: `lelastslice-server concepts index` is not run by the
  deploy, and `EMBEDDINGS` is off.
