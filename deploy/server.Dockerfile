# Build context: repo root. Migrations are Rust code (sea-orm-migration) and
# queries are built at run time by SeaORM, so no database is needed to build.
FROM rust:1.99.1-slim-trixie AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY server ./server
RUN cargo build --release -p lelastslice-server --locked

# The courses ship only once the course-format validator passes them: the
# server serves still figures and course card pictures as the files hold them and runs no SVG safety
# check of its own (docs/specs/figures.md, "Server"). A failing check fails
# the image build. The image copies its courses from this stage, so the check
# always runs.
FROM node:26-slim AS courses
RUN npm install -g pnpm@11.21.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/course-format/package.json packages/course-format/package.json
RUN pnpm install --frozen-lockfile --prod --filter @lelastslice/course-format
COPY packages/course-format packages/course-format
COPY courses courses
RUN node packages/course-format/src/cli.ts validate courses

FROM debian:trixie-slim
RUN useradd --system --uid 10001 --no-create-home app
COPY --from=build /src/target/release/lelastslice-server /usr/local/bin/lelastslice-server
COPY --from=courses /src/courses /courses
# MEDIA_DIR is absolute so the server never resolves it against its working
# folder; compose mounts the media folder there read only (LLS-99).
ENV COURSES_DIR=/courses \
    MEDIA_DIR=/media \
    BIND_ADDR=0.0.0.0:8080
USER app
EXPOSE 8080
CMD ["lelastslice-server"]
