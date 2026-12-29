# RETIRED 2026-12-09 (decision-39, LLS-95). Kept by founder ruling 2026-12-09.
# Using it again needs the repository made private, or require_private
# changed, with the public repo risk decision-39 describes. require_private
# refuses to register on a public repository, and this repository is public.
# CI runs on the GitHub hosted ubuntu-24.04-arm runner (the images amd64 leg
# on ubuntu-24.04, LLS-186.3). This file stays so a revived runner can still
# be built.
# The runner image for .github/workflows/ci.yml (LLS-17): the official
# actions/runner image, plus what GitHub's ubuntu image has and the jobs of
# ci.yml need. runner.sh builds it in the Colima VM from this file alone, with
# no context folder. Tests: bash deploy/ci-runner/image.test.sh
FROM ghcr.io/actions/actions-runner:2.338.2

USER root

# build-essential: cc, the linker cargo calls for build scripts and the
#   server's crates (the server job).
# libatomic1: the node that actions/setup-node installs and the pnpm that
#   pnpm/action-setup installs exit 127 without it on arm64.
# xz-utils: to unpack the node below.
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential libatomic1 xz-utils \
 && rm -rf /var/lib/apt/lists/*

# Node on the PATH before any setup-node, as on GitHub's ubuntu-26.04 image
# (24.22.2, its default): deploy/preview.test.sh in the server job runs node.
ARG NODE_VERSION=24.22.2
ARG NODE_SHA256=eb187837a2230d4047161ac0be008584e16b46f726e9c9490ee35dc6b17d9ba8
RUN curl -fsSLo /tmp/node.tar.xz "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-linux-arm64.tar.xz" \
 && echo "$NODE_SHA256  /tmp/node.tar.xz" | sha256sum -c - \
 && tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 --no-same-owner --exclude='*.md' --exclude=LICENSE \
 && rm /tmp/node.tar.xz

# yq, as on GitHub's ubuntu image (4.54.1): ci-local.test.sh in the tooling
# job reads ci.yml with it, and deploy/compose.test.sh reads compose.yaml
# with it.
ARG YQ_VERSION=v4.54.1
ARG YQ_SHA256=189088da0c6429ec5178dfaab1a114805f6cab0b61b165ab236efedf1d57a71b
RUN curl -fsSLo /usr/local/bin/yq "https://github.com/mikefarah/yq/releases/download/$YQ_VERSION/yq_linux_arm64" \
 && echo "$YQ_SHA256  /usr/local/bin/yq" | sha256sum -c - \
 && chmod 755 /usr/local/bin/yq

USER runner
