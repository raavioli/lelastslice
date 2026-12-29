# RETIRED 2026-12-09: the CI runner on this Mac

This self hosted runner is retired (decision-39, LLS-95). The files are
kept by founder ruling 2026-12-09. Using them again needs the repository
made private, or `require_private` changed, with the public repo risk
decision-39 describes. `require_private` refuses to register on a public
repository, and this repository is public. CI runs on the GitHub hosted
`ubuntu-24.04-arm` runner, and `ci.yml` starts only by `workflow_dispatch`.

GitHub hosted Actions were switched off for cost (LLS-17), so
`.github/workflows/ci.yml` ran on this self hosted runner: the official
[actions/runner](https://github.com/actions/runner) image
`ghcr.io/actions/actions-runner`, with what the jobs need added, in a Colima
Linux VM named `ci`. Every job then asked for
`runs-on: [self-hosted, linux, arm64]`. Every job now asks for
`ubuntu-24.04-arm`, except the `images` amd64 leg, which runs on
`ubuntu-24.04` (LLS-186.3).

How it works:

1. `up` starts the VM if it is stopped: 4 CPUs, 8 GiB of memory, a 60 GiB
   disk, the vz driver, Docker inside. It then builds the runner image in
   the VM from `deploy/ci-runner/Dockerfile`, unless the VM already has it.
2. A supervisor process on the Mac fetches a registration token with `gh`
   and starts one runner container in the VM. The container registers as
   `lls-<this host>`, ephemeral, takes one job, deregisters itself and exits.
3. The supervisor then clears the VM of every container and unused network,
   and starts a fresh container with a fresh token. Every job starts from a
   clean image, and nothing a killed job left behind holds its ports. The VM
   is the runner's alone: put nothing else in it.
4. The container uses the VM's network, so the `services:` of a job
   (Postgres, Mailpit) answer on `localhost`. It reaches the VM's Docker
   daemon through its socket, which is how jobs start service containers and
   run `docker buildx`.

## Use

The commands below apply only if the runner is revived. Reviving it needs
the repository made private, or `require_private` changed, with the public
repo risk decision-39 describes.

```sh
bash deploy/ci-runner/runner.sh up      # start the VM if needed, then the runner
bash deploy/ci-runner/runner.sh status  # VM, supervisor, container, GitHub state
bash deploy/ci-runner/runner.sh down    # stop the runner and deregister it
```

`up` is safe to repeat: it starts nothing that is already running. `down`
removes every container in the VM and leaves the VM running; stop it with
`colima stop --profile ci`. A job that is running when `down` is called
fails. There is one runner, so the jobs of a run take turns. The supervisor
does not survive a reboot or logout of this Mac: run `up` again.

The supervisor's log is `$TMPDIR/lls-ci-runner-ci.log`. The last runner
container's own log:

```sh
DOCKER_HOST=unix://$HOME/.colima/ci/docker.sock docker logs lls-runner-ci
```

The tests use stand in `gh`, `colima` and `docker`, and break each rule in a
copy of the script to prove its test can fail:

```sh
bash deploy/ci-runner/runner.test.sh
```

## The image

The official image is the runner alone. GitHub's ubuntu image, which ci.yml
was written against, also has what its jobs take for granted, so
`deploy/ci-runner/Dockerfile` adds that and no more:

| Added | Needed by |
| --- | --- |
| `build-essential` | `cc`, the linker cargo calls: the server job |
| `libatomic1` | the node of `actions/setup-node` and the pnpm of `pnpm/action-setup`, which exit 127 without it on arm64 |
| node 24.22.2, the default on GitHub's ubuntu-26.04 image | `deploy/preview.test.sh` in the server job. Hosted CI pins Node with `actions/setup-node`; this copy stays in the image so a revived runner can still build |
| yq 4.54.1, as on GitHub's image | `ci-local.test.sh` in the tooling job |

The base and each download are pinned, and each download is checked against
its sha256. The image is built from the Dockerfile alone, with no folder of
the Mac as context, and tagged `lls-ci-runner:` and the first 12 digits of
the Dockerfile's sha256, so a changed Dockerfile is a new image: run `down`
and then `up` to start using it. The runner never pulls an image of that
name. To check the image in the VM, with a control for each check:

```sh
bash deploy/ci-runner/image.test.sh
```

## Security

A runner executes the code of every pull request it picks up, on this Mac.

1. It registers only to `raavioli/lelastslice`, and only while that
   repository is private: `up` refuses otherwise. The supervisor asks again
   before every launch and every five minutes while a runner waits, and if
   the repository is no longer private it removes the runner container and
   stops; its registration stays, offline, until `down`. When
   `gh` cannot tell, say while the Mac is offline, it launches nothing and
   asks again later. On a public repository anyone could open a pull request
   and run code here.
2. Job code has root in the VM, through the Docker socket. The VM mounts no
   folder of the Mac and forwards no port to it, but it has the network, and
   that includes this Mac: through the VM's gateway, `192.168.5.2`, job code
   reaches services on the Mac, even ones that listen only on `127.0.0.1`.
3. Registration tokens are never written to a file or passed as an
   argument: each is fetched fresh and handed to the container on its
   standard input.

The base image is pinned in the Dockerfile. The runner updates itself when
GitHub requires a newer version, which costs time on every launch until the
pin is moved to the latest
[release](https://github.com/actions/runner/releases).
